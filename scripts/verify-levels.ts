import { MATERIAL_PROFILES } from '../src/game/constants.ts';
import { LEVELS } from '../src/game/levels.ts';
import type { LevelDefinition, MaterialForm } from '../src/game/types.ts';

interface AuditState {
  c: number;
  r: number;
  form: MaterialForm;
  isBig: boolean;
  channelsMask: number;
}

function encodeState(s: AuditState): string {
  return `${s.c},${s.r},${s.form},${s.isBig ? 1 : 0},${s.channelsMask}`;
}

function isSolidChar(ch: string): boolean {
  return ['#', '=', 'K', 'M', 'B', '+', '-', '<', '>', 'U', 'R', 'L'].includes(ch);
}

function isBlockingTile(
  lvl: LevelDefinition,
  c: number,
  r: number,
  channelsMask: number,
  form: MaterialForm
): boolean {
  if (r < 0 || r >= lvl.map.length || c < 0 || c >= lvl.map[0].length) return true;
  const ch = lvl.map[r][c];
  if (ch === 'K' && form === 'stone') return false;
  if (isSolidChar(ch)) return true;
  for (const g of lvl.gates ?? []) {
    const unlocked = (channelsMask & (1 << g.channelId)) !== 0;
    if (!unlocked && c === g.col && r >= g.row && r < g.row + g.heightTiles) {
      return true;
    }
  }
  return false;
}

function hasSupport(
  lvl: LevelDefinition,
  c: number,
  r: number,
  channelsMask: number,
  form: MaterialForm
): boolean {
  const belowR = r + 1;
  if (belowR >= lvl.map.length) return true;
  const chBelow = lvl.map[belowR][c];
  if (isSolidChar(chBelow)) return true;
  for (const mp of lvl.movingPlatforms ?? []) {
    const active = mp.channelId === undefined || (channelsMask & (1 << mp.channelId)) !== 0;
    if (!active) continue;
    const minC = Math.min(mp.startCol, mp.endCol);
    const maxC = Math.max(mp.startCol, mp.endCol) + mp.widthTiles - 1;
    const minR = Math.min(mp.startRow, mp.endRow);
    const maxR = Math.max(mp.startRow, mp.endRow);
    if (c >= minC && c <= maxC && belowR >= minR && belowR <= maxR) {
      return true;
    }
  }
  for (const g of lvl.gates ?? []) {
    const unlocked = (channelsMask & (1 << g.channelId)) !== 0;
    if (!unlocked && c === g.col && belowR === g.row) return true;
  }
  if (chBelow === 'W' && form === 'stone') return false;
  return false;
}

function buildWindMap(lvl: LevelDefinition): Map<string, { dx: number; dy: number }> {
  const rows = lvl.map.length;
  const cols = lvl.map[0].length;
  const windCells = new Map<string, { dx: number; dy: number }>();
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const ch = lvl.map[r][c];
      if (ch === 'U') {
        for (let s = 1; s <= 4; s++) {
          if (r - s < 0 || isSolidChar(lvl.map[r - s][c])) break;
          windCells.set(`${c},${r - s}`, { dx: 0, dy: -1 });
        }
      } else if (ch === 'R') {
        for (let s = 1; s <= 4; s++) {
          if (c + s >= cols || isSolidChar(lvl.map[r][c + s])) break;
          windCells.set(`${c + s},${r}`, { dx: 1, dy: 0 });
        }
      } else if (ch === 'L') {
        for (let s = 1; s <= 4; s++) {
          if (c - s < 0 || isSolidChar(lvl.map[r][c - s])) break;
          windCells.set(`${c - s},${r}`, { dx: -1, dy: 0 });
        }
      }
    }
  }
  return windCells;
}

function runBfsFrom(
  lvl: LevelDefinition,
  startStates: AuditState[],
  windCells: Map<string, { dx: number; dy: number }>
): { visitedStates: AuditState[]; visitedCoords: Set<string> } {
  const rows = lvl.map.length;
  const cols = lvl.map[0].length;
  const visited = new Set<string>();
  const visitedStates: AuditState[] = [];
  const visitedCoords = new Set<string>();
  const queue: AuditState[] = [];

  const tryEnqueue = (s: AuditState) => {
    if (s.c < 0 || s.c >= cols || s.r < 0 || s.r >= rows) return;
    if (isBlockingTile(lvl, s.c, s.r, s.channelsMask, s.form)) return;
    const key = encodeState(s);
    if (!visited.has(key)) {
      visited.add(key);
      queue.push(s);
      visitedStates.push(s);
    }
  };

  for (const st of startStates) tryEnqueue(st);

  while (queue.length > 0) {
    const cur = queue.shift()!;
    visitedCoords.add(`${cur.c},${cur.r}`);

    const ch = lvl.map[cur.r][cur.c];
    const chBelow = cur.r + 1 < rows ? lvl.map[cur.r + 1][cur.c] : '#';
    const profile = MATERIAL_PROFILES[cur.form];

    let nextForm = cur.form;
    if (ch === '1') nextForm = 'rubber';
    if (ch === '2') nextForm = 'stone';
    if (ch === '3') nextForm = 'air';
    if (nextForm !== cur.form) {
      tryEnqueue({ ...cur, form: nextForm });
    }

    let nextBig = cur.isBig;
    if (chBelow === '+') nextBig = true;
    if (chBelow === '-') nextBig = false;
    if (nextBig !== cur.isBig) {
      tryEnqueue({ ...cur, isBig: nextBig });
    }

    let nextMask = cur.channelsMask;
    for (const sw of lvl.switches ?? []) {
      if (sw.col === cur.c && sw.row === cur.r) {
        if (sw.kind !== 'heavyPlate' || profile.canDepressHeavyPlate) {
          nextMask |= 1 << sw.channelId;
        }
      }
    }
    if (nextMask !== cur.channelsMask) {
      tryEnqueue({ ...cur, channelsMask: nextMask });
    }

    const grounded = hasSupport(lvl, cur.c, cur.r, cur.channelsMask, cur.form);
    const inWater = ch === 'W';

    for (const dc of [-1, 1]) {
      const nc = cur.c + dc;
      if (nc >= 0 && nc < cols) {
        const blockedBySize =
          cur.isBig &&
          isBlockingTile(lvl, nc, cur.r - 1, cur.channelsMask, cur.form) &&
          isBlockingTile(lvl, nc, cur.r + 1, cur.channelsMask, cur.form);
        if (!blockedBySize) {
          tryEnqueue({ ...cur, c: nc });
        }
      }
    }

    if (!grounded) {
      tryEnqueue({ ...cur, r: cur.r + 1 });
    }

    if (inWater) {
      if (cur.form === 'air' || (cur.form === 'rubber' && cur.isBig)) {
        const launch = cur.form === 'air' ? 4 : 2;
        for (let up = 1; up <= launch; up++) {
          if (isBlockingTile(lvl, cur.c, cur.r - up, cur.channelsMask, cur.form)) break;
          tryEnqueue({ ...cur, r: cur.r - up });
        }
      } else if (cur.form === 'rubber') {
        tryEnqueue({ ...cur, r: cur.r - 1 });
      }
    }

    for (const mp of lvl.movingPlatforms ?? []) {
      const active = mp.channelId === undefined || (cur.channelsMask & (1 << mp.channelId)) !== 0;
      if (!active) continue;
      const minC = Math.min(mp.startCol, mp.endCol);
      const maxC = Math.max(mp.startCol, mp.endCol) + mp.widthTiles - 1;
      const minR = Math.min(mp.startRow, mp.endRow);
      const maxR = Math.max(mp.startRow, mp.endRow);
      if (cur.c >= minC && cur.c <= maxC && cur.r + 1 >= minR && cur.r + 1 <= maxR) {
        for (let tc = minC; tc <= maxC; tc++) {
          for (let tr = minR - 1; tr <= maxR - 1; tr++) {
            tryEnqueue({ ...cur, c: tc, r: tr });
          }
        }
      }
    }

    const wind = windCells.get(`${cur.c},${cur.r}`);
    if (wind && profile.windMult > 0) {
      tryEnqueue({ ...cur, c: cur.c + wind.dx, r: cur.r + wind.dy });
    }

    if (grounded) {
      const maxJumpH =
        chBelow === 'B'
          ? Math.floor(profile.springTiles)
          : Math.floor(profile.chainJumpTiles);
      const maxJumpX = chBelow === '>' || chBelow === '<' ? 7 : 5;

      for (let up = 1; up <= maxJumpH; up++) {
        if (isBlockingTile(lvl, cur.c, cur.r - up, cur.channelsMask, cur.form)) break;
        tryEnqueue({ ...cur, r: cur.r - up });
        for (const dir of [-1, 1]) {
          for (let dx = 1; dx <= maxJumpX; dx++) {
            const tc = cur.c + dir * dx;
            const tr = cur.r - up;
            if (tc < 0 || tc >= cols) break;
            if (isBlockingTile(lvl, tc, tr, cur.channelsMask, cur.form)) break;
            tryEnqueue({ ...cur, c: tc, r: tr });
          }
        }
      }
    }
  }

  return { visitedStates, visitedCoords };
}

function auditLevel(lvl: LevelDefinition): string[] {
  const errors: string[] = [];
  const rows = lvl.map.length;
  const cols = lvl.map[0]?.length ?? 0;

  if (rows < 8 || cols < 16) {
    errors.push(`Stage ${lvl.id}: dimensions too small (${cols}x${rows})`);
    return errors;
  }

  for (let r = 0; r < rows; r++) {
    if (lvl.map[r].length !== cols) {
      errors.push(`Stage ${lvl.id}: row ${r} length ${lvl.map[r].length} !== ${cols}`);
    }
  }

  const spawns: Array<{ c: number; r: number }> = [];
  const exits: Array<{ c: number; r: number }> = [];
  const hoops: Array<{ c: number; r: number }> = [];
  const checkpoints: Array<{ c: number; r: number }> = [];
  const totems: Array<{ c: number; r: number }> = [];

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const ch = lvl.map[r][c];
      if (ch === 'S') spawns.push({ c, r });
      if (ch === 'E') exits.push({ c, r });
      if (ch === 'O' || ch === 'H') hoops.push({ c, r });
      if (ch === 'C') checkpoints.push({ c, r });
      if (ch === '1' || ch === '2' || ch === '3') totems.push({ c, r });

      // Geometry check: no floating spikes
      if (ch === '^' && (r + 1 >= rows || !isSolidChar(lvl.map[r + 1][c]))) {
        errors.push(`Stage ${lvl.id}: floating floor spike '^' at (${c}, ${r})`);
      }
      if (ch === 'v' && (r - 1 < 0 || !isSolidChar(lvl.map[r - 1][c]))) {
        errors.push(`Stage ${lvl.id}: floating ceiling spike 'v' at (${c}, ${r})`);
      }
    }
  }

  // Geometry check: spider paths clear of solid tiles
  for (const sp of lvl.spiders ?? []) {
    const minC = Math.min(sp.startCol, sp.endCol);
    const maxC = Math.max(sp.startCol, sp.endCol);
    const minR = Math.min(sp.startRow, sp.endRow);
    const maxR = Math.max(sp.startRow, sp.endRow);
    for (let r = minR; r <= maxR; r++) {
      for (let c = minC; c <= maxC; c++) {
        if (isSolidChar(lvl.map[r]?.[c] ?? '#')) {
          errors.push(`Stage ${lvl.id}: spider patrol overlaps solid tile at (${c}, ${r})`);
        }
      }
    }
  }

  // Geometry check: moving platforms clear of solid tiles
  for (const mp of lvl.movingPlatforms ?? []) {
    const minC = Math.min(mp.startCol, mp.endCol);
    const maxC = Math.max(mp.startCol, mp.endCol) + mp.widthTiles - 1;
    const minR = Math.min(mp.startRow, mp.endRow);
    const maxR = Math.max(mp.startRow, mp.endRow);
    for (let r = minR; r <= maxR; r++) {
      for (let c = minC; c <= maxC; c++) {
        if (isSolidChar(lvl.map[r]?.[c] ?? '#')) {
          errors.push(`Stage ${lvl.id}: moving platform overlaps solid tile at (${c}, ${r})`);
        }
      }
    }
  }

  // Geometry check: floor switches rest on solid ground
  for (const sw of lvl.switches ?? []) {
    if (sw.kind !== 'wallButton') {
      const below = lvl.map[sw.row + 1]?.[sw.col] ?? '.';
      if (!isSolidChar(below)) {
        errors.push(`Stage ${lvl.id}: floor switch CH${sw.channelId} floats above '${below}' at (${sw.col}, ${sw.row})`);
      }
    }
  }

  if (spawns.length !== 1) errors.push(`Stage ${lvl.id}: expected 1 spawn, found ${spawns.length}`);
  if (exits.length < 1) errors.push(`Stage ${lvl.id}: expected >= 1 exit, found ${exits.length}`);
  if (hoops.length < 3) errors.push(`Stage ${lvl.id}: expected >= 3 hoops, found ${hoops.length}`);
  if (errors.length > 0) return errors;

  const windCells = buildWindMap(lvl);
  const { visitedStates, visitedCoords } = runBfsFrom(
    lvl,
    [{ c: spawns[0].c, r: spawns[0].r, form: 'rubber', isBig: false, channelsMask: 0 }],
    windCells
  );

  for (const h of hoops) {
    if (!visitedCoords.has(`${h.c},${h.r}`)) {
      errors.push(`Stage ${lvl.id} (${lvl.title}): unreachable hoop at (${h.c}, ${h.r})`);
    }
    // Two-way soft-lock check: from states at this hoop, must still reach an Exit!
    const statesAtHoop = visitedStates.filter((s) => s.c === h.c && s.r === h.r);
    if (statesAtHoop.length > 0) {
      const { visitedCoords: backOut } = runBfsFrom(lvl, statesAtHoop, windCells);
      const canExit = exits.some((e) => backOut.has(`${e.c},${e.r}`));
      if (!canExit) {
        errors.push(
          `Stage ${lvl.id} (${lvl.title}): SOFT-LOCK after collecting hoop at (${h.c}, ${h.r}) — cannot reach Exit`
        );
      }
    }
  }

  for (const cp of checkpoints) {
    if (!visitedCoords.has(`${cp.c},${cp.r}`)) {
      errors.push(`Stage ${lvl.id} (${lvl.title}): unreachable checkpoint at (${cp.c}, ${cp.r})`);
    }
  }
  for (const t of totems) {
    if (!visitedCoords.has(`${t.c},${t.r}`)) {
      errors.push(`Stage ${lvl.id} (${lvl.title}): unreachable totem at (${t.c}, ${t.r})`);
    }
  }
  for (const e of exits) {
    if (!visitedCoords.has(`${e.c},${e.r}`)) {
      errors.push(`Stage ${lvl.id} (${lvl.title}): unreachable exit portal at (${e.c}, ${e.r})`);
    }
  }

  return errors;
}

let allErrors: string[] = [];
for (const lvl of LEVELS) {
  const errs = auditLevel(lvl);
  const hoopCount = lvl.map.join('').match(/[OH]/g)?.length ?? 0;
  if (errs.length === 0) {
    console.log(
      `[PASS] Stage 0${lvl.id} (${lvl.title}): ${lvl.map[0].length}x${lvl.map.length}, ${hoopCount} hoops — geometry & two-way reachability verified!`
    );
  } else {
    console.error(`[FAIL] Stage 0${lvl.id} (${lvl.title}):`);
    for (const e of errs) console.error('  -', e);
    allErrors = allErrors.concat(errs);
  }
}

if (allErrors.length > 0) {
  process.exit(1);
}
console.log('All 6 campaign stages passed structural, geometry, & two-way BFS reachability checks!');
