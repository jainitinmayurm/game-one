import type { LevelDefinition } from '../game/types';

export const EDITOR_MIN_COLS = 16;
export const EDITOR_MAX_COLS = 64;
export const EDITOR_MIN_ROWS = 10;
export const EDITOR_MAX_ROWS = 28;

const VALID_CHARS = new Set([
  '.',
  '#',
  '=',
  'K',
  'M',
  'B',
  '^',
  'v',
  'W',
  '+',
  '-',
  '<',
  '>',
  'U',
  'R',
  'L',
  'O',
  'H',
  'C',
  'S',
  'E',
  '1',
  '2',
  '3',
]);

function toWireChar(ch: string): string {
  if (ch === '1') return 'a';
  if (ch === '2') return 'b';
  if (ch === '3') return 'c';
  return ch;
}

function fromWireChar(ch: string): string {
  if (ch === 'a') return '1';
  if (ch === 'b') return '2';
  if (ch === 'c') return '3';
  return ch;
}

function toBase64Url(str: string): string {
  const bytes = new TextEncoder().encode(str);
  let bin = '';
  for (const b of bytes) {
    bin += String.fromCharCode(b);
  }
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(token: string): string {
  const norm = token.replace(/-/g, '+').replace(/_/g, '/');
  const padLen = (4 - (norm.length % 4)) % 4;
  const padded = norm + '='.repeat(padLen);
  const bin = atob(padded);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) {
    bytes[i] = bin.charCodeAt(i);
  }
  return new TextDecoder().decode(bytes);
}

export function encodeMapToParam(map: string[]): string {
  const rows = map.length;
  const cols = map[0]?.length ?? 0;
  const flat = map.join('');
  let rle = '';
  let i = 0;
  while (i < flat.length) {
    const ch = flat[i];
    let run = 1;
    while (i + run < flat.length && flat[i + run] === ch) {
      run++;
    }
    const wire = toWireChar(ch);
    rle += run > 1 ? `${run}${wire}` : wire;
    i += run;
  }
  return toBase64Url(`${cols}x${rows}:${rle}`);
}

export type DecodeMapResult =
  | { ok: true; level: LevelDefinition }
  | { ok: false; error: string };

export function decodeMapFromParam(param: string): DecodeMapResult {
  try {
    if (!param || param.length > 4096) {
      return { ok: false, error: 'Shared map link is empty or exceeds maximum length.' };
    }
    const raw = fromBase64Url(param.trim());
    const colonIdx = raw.indexOf(':');
    if (colonIdx <= 0) {
      return { ok: false, error: 'Invalid shared map header format.' };
    }
    const dims = raw.slice(0, colonIdx).split('x');
    if (dims.length !== 2) {
      return { ok: false, error: 'Invalid shared map dimensions.' };
    }
    const cols = Number(dims[0]);
    const rows = Number(dims[1]);
    if (
      !Number.isInteger(cols) ||
      !Number.isInteger(rows) ||
      cols < EDITOR_MIN_COLS ||
      cols > EDITOR_MAX_COLS ||
      rows < EDITOR_MIN_ROWS ||
      rows > EDITOR_MAX_ROWS
    ) {
      return { ok: false, error: `Map size out of bounds (${cols}x${rows}).` };
    }

    const rle = raw.slice(colonIdx + 1);
    let expanded = '';
    let countBuf = '';
    const maxLen = cols * rows;

    for (let i = 0; i < rle.length; i++) {
      const c = rle[i];
      if (c >= '0' && c <= '9') {
        countBuf += c;
        if (countBuf.length > 4) {
          return { ok: false, error: 'Corrupted run-length count in shared map.' };
        }
        continue;
      }
      const tileChar = fromWireChar(c);
      if (!VALID_CHARS.has(tileChar)) {
        return { ok: false, error: `Unsupported tile symbol "${c}" in shared map.` };
      }
      const repeat = countBuf ? Number(countBuf) : 1;
      countBuf = '';
      if (repeat <= 0 || expanded.length + repeat > maxLen) {
        return { ok: false, error: 'Shared map payload size mismatch.' };
      }
      expanded += tileChar.repeat(repeat);
    }

    if (countBuf || expanded.length !== maxLen) {
      return { ok: false, error: 'Shared map grid length does not match dimensions.' };
    }

    let spawnCount = 0;
    let hoopCount = 0;
    let exitCount = 0;
    for (const ch of expanded) {
      if (ch === 'S') spawnCount++;
      if (ch === 'O' || ch === 'H') hoopCount++;
      if (ch === 'E') exitCount++;
    }

    if (spawnCount !== 1 || hoopCount < 1 || exitCount < 1) {
      return {
        ok: false,
        error: 'Shared map must contain 1 Spawn, at least 1 Hoop, and at least 1 Exit Portal.',
      };
    }

    const map: string[] = [];
    for (let r = 0; r < rows; r++) {
      map.push(expanded.slice(r * cols, (r + 1) * cols));
    }

    return {
      ok: true,
      level: {
        id: 99,
        title: 'Custom Shared Stage',
        subtitle: 'Community Creation',
        hint: 'Collect all golden hoops and reach the Exit Portal!',
        parTimeSec: Math.max(30, Math.round(cols * 1.1)),
        targetScore: Math.max(2000, hoopCount * 750 + 1000),
        themeColor: '#ffba27',
        map,
      },
    };
  } catch {
    return { ok: false, error: 'Could not decode shared ?map= link.' };
  }
}

export function validateEditorMap(map: string[]): string | null {
  let spawns = 0;
  let hoops = 0;
  let exits = 0;
  for (const row of map) {
    for (const ch of row) {
      if (ch === 'S') spawns++;
      if (ch === 'O' || ch === 'H') hoops++;
      if (ch === 'E') exits++;
    }
  }
  if (spawns !== 1) return 'Stage needs exactly 1 Spawn (S).';
  if (hoops < 1) return 'Place at least 1 Golden Hoop (O).';
  if (exits < 1) return 'Place at least 1 Exit Portal (E).';
  return null;
}
