import { audio } from '../audio/sfx';
import type { LevelDefinition } from '../game/types';
import { encodeMapToParam, validateEditorMap } from './codec';

export interface PaletteTool {
  ch: string;
  label: string;
  short: string;
  color: string;
}

export const EDITOR_TOOLS: PaletteTool[] = [
  { ch: '.', label: 'Erase', short: 'CLR', color: '#1d3557' },
  { ch: '#', label: 'Solid Brick', short: 'BRK', color: '#b54434' },
  { ch: '=', label: 'Platform', short: 'PLT', color: '#ffba27' },
  { ch: 'K', label: 'Cracked Brick', short: 'CRK', color: '#64748b' },
  { ch: 'M', label: 'Crumble Brick', short: 'CRM', color: '#d97706' },
  { ch: 'B', label: 'Blue Spring', short: 'SPR', color: '#38bdf8' },
  { ch: '^', label: 'Spike Up', short: 'SPK', color: '#94a3b8' },
  { ch: 'v', label: 'Spike Down', short: 'SPV', color: '#cbd5e1' },
  { ch: 'W', label: 'Water Pool', short: 'WTR', color: '#0077b6' },
  { ch: 'U', label: 'Wind Up', short: 'W-U', color: '#48cae4' },
  { ch: 'R', label: 'Wind Right', short: 'W-R', color: '#48cae4' },
  { ch: 'L', label: 'Wind Left', short: 'W-L', color: '#48cae4' },
  { ch: '>', label: 'Speed Right', short: 'SPD>', color: '#06d6a0' },
  { ch: '<', label: 'Speed Left', short: '<SPD', color: '#06d6a0' },
  { ch: '+', label: 'Inflator', short: '+BIG', color: '#2ec4b6' },
  { ch: '-', label: 'Deflator', short: '-NRM', color: '#fb8500' },
  { ch: 'O', label: 'Golden Hoop', short: 'HOOP', color: '#ffb703' },
  { ch: 'C', label: 'Checkpoint', short: 'CHK', color: '#ff9a89' },
  { ch: 'S', label: 'Spawn', short: 'SPN', color: '#e63946' },
  { ch: 'E', label: 'Exit Portal', short: 'EXIT', color: '#06d6a0' },
  { ch: '1', label: 'Rubber Totem', short: 'RUB', color: '#ff535b' },
  { ch: '2', label: 'Stone Totem', short: 'STN', color: '#94a3b8' },
  { ch: '3', label: 'Air Totem', short: 'AIR', color: '#8ecae6' },
];

export interface EditorState {
  cols: number;
  rows: number;
  grid: string[][];
  selectedTool: string;
}

export function createBlankGrid(cols: number, rows: number, withTemplate: boolean): string[][] {
  const grid: string[][] = [];
  for (let r = 0; r < rows; r++) {
    const row: string[] = [];
    for (let c = 0; c < cols; c++) {
      const border = r === 0 || r === rows - 1 || c === 0 || c === cols - 1;
      row.push(border ? '#' : '.');
    }
    grid.push(row);
  }

  if (withTemplate) {
    // Starter playable template
    for (let c = 1; c < cols - 1; c++) {
      grid[rows - 2][c] = '=';
    }
    grid[rows - 3][2] = 'S';
    grid[rows - 3][Math.floor(cols * 0.3)] = 'O';
    grid[rows - 5][Math.floor(cols * 0.5)] = 'O';
    for (let dc = -1; dc <= 1; dc++) {
      grid[rows - 4][Math.floor(cols * 0.5) + dc] = '=';
    }
    grid[rows - 3][Math.floor(cols * 0.7)] = 'C';
    grid[rows - 3][cols - 3] = 'E';
  }
  return grid;
}

export function createInitialEditorState(): EditorState {
  return {
    cols: 32,
    rows: 14,
    grid: createBlankGrid(32, 14, true),
    selectedTool: '#',
  };
}

export function resizeEditorGrid(state: EditorState, newCols: number, newRows: number): void {
  const next = createBlankGrid(newCols, newRows, false);
  const copyCols = Math.min(state.cols - 1, newCols - 1);
  const copyRows = Math.min(state.rows - 1, newRows - 1);
  for (let r = 1; r < copyRows; r++) {
    for (let c = 1; c < copyCols; c++) {
      next[r][c] = state.grid[r][c];
    }
  }
  state.cols = newCols;
  state.rows = newRows;
  state.grid = next;
}

export function editorGridToLevel(state: EditorState): LevelDefinition {
  const map = state.grid.map((row) => row.join(''));
  const hoopCount = map.join('').match(/[OH]/g)?.length ?? 1;
  return {
    id: 99,
    title: 'Custom Stage',
    subtitle: 'Level Editor • Test Run',
    hint: 'Collect all golden hoops and reach the Exit Portal!',
    parTimeSec: Math.max(30, Math.round(state.cols * 1.1)),
    targetScore: Math.max(2000, hoopCount * 750 + 1000),
    themeColor: '#ffba27',
    map,
  };
}

export function renderEditorView(state: EditorState): string {
  const escapeHtml = (s: string) =>
    s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const sizeOptions = [
    { label: '24×14', cols: 24, rows: 14 },
    { label: '32×14', cols: 32, rows: 14 },
    { label: '44×16', cols: 44, rows: 16 },
    { label: '60×20', cols: 60, rows: 20 },
  ];

  return `
    <header class="shrink-0 w-full z-40 bg-surface/90 backdrop-blur-xl border-b border-white/10">
      <div class="max-w-[1280px] mx-auto h-12 [@media(max-height:500px)]:h-10 px-3 sm:px-5 flex items-center justify-between gap-2">
        <div class="flex items-center gap-2 min-w-0">
          <button id="ed-back" class="w-8 h-8 rounded-full bg-surface-container-high flex items-center justify-center text-on-surface hover:text-primary cursor-pointer" type="button" aria-label="Back to Menu">
            <span class="material-symbols-outlined text-[18px]">arrow_back_ios_new</span>
          </button>
          <div class="flex flex-col min-w-0">
            <span class="font-label-caps text-[10px] text-tertiary uppercase leading-none">Studio</span>
            <span class="font-headline-md text-[15px] sm:text-[18px] text-on-surface truncate">Level Editor</span>
          </div>
        </div>
        <div class="flex items-center gap-1 sm:gap-2 overflow-x-auto shrink-0">
          <select id="ed-size" class="bg-surface-container-high text-on-surface font-counter-hud text-[11px] sm:text-[12px] px-2 py-1 rounded-full border border-white/10 cursor-pointer shrink-0">
            ${sizeOptions
              .map(
                (o) =>
                  `<option value="${o.cols}x${o.rows}" ${
                    state.cols === o.cols && state.rows === o.rows ? 'selected' : ''
                  }>${o.label}</option>`
              )
              .join('')}
          </select>
          <button id="ed-template" class="tactile-btn-secondary px-2.5 py-1 rounded-full text-[10px] sm:text-[11px] font-label-caps uppercase text-on-surface cursor-pointer whitespace-nowrap shrink-0" type="button">Template</button>
          <button id="ed-clear" class="tactile-btn-secondary px-2.5 py-1 rounded-full text-[10px] sm:text-[11px] font-label-caps uppercase text-primary cursor-pointer whitespace-nowrap shrink-0" type="button">Clear</button>
          <button id="ed-share" class="tactile-btn-secondary px-2.5 py-1 rounded-full text-[10px] sm:text-[11px] font-label-caps uppercase text-tertiary cursor-pointer flex items-center gap-1 whitespace-nowrap shrink-0" type="button">
            <span class="material-symbols-outlined text-[14px]">share</span>
            <span>Share</span>
          </button>
          <button id="ed-play" class="tactile-btn-primary px-3 py-1 rounded-full text-[10px] sm:text-[11px] font-label-caps uppercase text-white cursor-pointer flex items-center gap-1 whitespace-nowrap shrink-0" type="button">
            <span class="material-symbols-outlined ms-fill text-[15px]">play_arrow</span>
            <span>Test Play</span>
          </button>
        </div>
      </div>
    </header>

    <main class="flex-1 min-h-0 w-full max-w-[1280px] mx-auto px-2 sm:px-5 py-2 flex flex-col [@media(max-height:500px)]:flex-row lg:flex-row gap-2 overflow-hidden">
      <!-- Palette -->
      <aside class="shrink-0 w-full [@media(max-height:500px)]:w-48 lg:w-56 bg-surface-container/90 rounded-2xl p-2 border border-white/10 flex [@media(max-height:500px)]:flex-col lg:flex-col gap-1.5 overflow-x-auto [@media(max-height:500px)]:overflow-y-auto lg:overflow-y-auto">
        <span class="hidden lg:block font-label-caps text-[10px] text-on-surface-variant uppercase px-1">Tiles & Entities</span>
        <div class="flex [@media(max-height:500px)]:grid [@media(max-height:500px)]:grid-cols-2 lg:grid lg:grid-cols-2 gap-1.5 shrink-0">
          ${EDITOR_TOOLS.map((t) => {
            const active = state.selectedTool === t.ch;
            return `
              <button data-ed-tool="${t.ch}" class="flex items-center gap-1.5 px-2 py-1.5 rounded-xl text-left cursor-pointer shrink-0 transition-all ${
                active
                  ? 'bg-surface-container-highest ring-2 ring-tertiary text-white'
                  : 'bg-surface-container-low text-on-surface-variant hover:bg-surface-container-high'
              }" type="button" title="${t.label}">
                <span class="w-3.5 h-3.5 rounded-sm shrink-0 border border-white/20" style="background:${t.color}"></span>
                <span class="font-label-caps text-[10px] uppercase truncate">${escapeHtml(t.short)}</span>
              </button>
            `;
          }).join('')}
        </div>
      </aside>

      <!-- Grid Canvas Viewport -->
      <section class="flex-1 min-h-0 min-w-0 bg-surface-container-lowest rounded-2xl border border-white/10 p-2 overflow-auto flex flex-col items-start justify-start relative">
        <div class="shrink-0 w-full flex items-center justify-between px-1 pb-1 text-[10px] font-label-caps text-on-surface-variant/80 uppercase">
          <span>Click/Drag to Paint • Right-Click to Erase</span>
          <span class="text-tertiary">${state.cols}×${state.rows} Grid (Scroll to Pan)</span>
        </div>
        <canvas id="editor-canvas" class="block cursor-crosshair rounded-lg shrink-0"></canvas>
      </section>
    </main>
  `;
}

export function bindEditorInteractions(
  state: EditorState,
  callbacks: {
    onBack: () => void;
    onTestPlay: (level: LevelDefinition) => void;
    onToast: (msg: string, isError?: boolean) => void;
    onRerender: () => void;
  }
): void {
  const canvas = document.getElementById('editor-canvas') as HTMLCanvasElement | null;
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const cellSize = 26;
  canvas.width = state.cols * cellSize;
  canvas.height = state.rows * cellSize;

  const toolColorMap = new Map(EDITOR_TOOLS.map((t) => [t.ch, t]));

  const drawGrid = () => {
    ctx.fillStyle = '#021f45';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    for (let r = 0; r < state.rows; r++) {
      for (let c = 0; c < state.cols; c++) {
        const ch = state.grid[r][c];
        const x = c * cellSize;
        const y = r * cellSize;
        if (ch !== '.') {
          const meta = toolColorMap.get(ch);
          ctx.fillStyle = meta?.color ?? '#b54434';
          ctx.fillRect(x + 1, y + 1, cellSize - 2, cellSize - 2);
          ctx.fillStyle = '#ffffff';
          ctx.font = 'bold 9px "Space Mono", monospace';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(ch, x + cellSize / 2, y + cellSize / 2);
        }
        ctx.strokeStyle = 'rgba(142, 202, 230, 0.14)';
        ctx.lineWidth = 1;
        ctx.strokeRect(x, y, cellSize, cellSize);
      }
    }
  };

  drawGrid();

  let painting = false;
  let eraseMode = false;

  const paintAt = (e: PointerEvent) => {
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    const col = Math.floor(((e.clientX - rect.left) * scaleX) / cellSize);
    const row = Math.floor(((e.clientY - rect.top) * scaleY) / cellSize);
    if (col <= 0 || col >= state.cols - 1 || row <= 0 || row >= state.rows - 1) return;

    const tool = eraseMode ? '.' : state.selectedTool;
    if (tool === 'S') {
      // Keep Spawn unique
      for (let r = 0; r < state.rows; r++) {
        for (let c = 0; c < state.cols; c++) {
          if (state.grid[r][c] === 'S') state.grid[r][c] = '.';
        }
      }
    }
    if (state.grid[row][col] !== tool) {
      state.grid[row][col] = tool;
      drawGrid();
    }
  };

  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  canvas.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    painting = true;
    eraseMode = e.button === 2;
    paintAt(e);
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!painting) return;
    paintAt(e);
  });
  window.addEventListener(
    'pointerup',
    () => {
      painting = false;
      eraseMode = false;
    },
    { once: false }
  );

  document.querySelectorAll<HTMLButtonElement>('[data-ed-tool]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.selectedTool = btn.dataset.edTool || '#';
      audio.click();
      callbacks.onRerender();
    });
  });

  document.getElementById('ed-back')?.addEventListener('click', () => {
    audio.click();
    callbacks.onBack();
  });

  document.getElementById('ed-size')?.addEventListener('change', (e) => {
    const val = (e.target as HTMLSelectElement).value;
    const [c, r] = val.split('x').map(Number);
    if (c && r) {
      resizeEditorGrid(state, c, r);
      callbacks.onRerender();
    }
  });

  document.getElementById('ed-clear')?.addEventListener('click', () => {
    audio.click();
    state.grid = createBlankGrid(state.cols, state.rows, false);
    callbacks.onRerender();
  });

  document.getElementById('ed-template')?.addEventListener('click', () => {
    audio.click();
    state.grid = createBlankGrid(state.cols, state.rows, true);
    callbacks.onRerender();
  });

  document.getElementById('ed-play')?.addEventListener('click', () => {
    const map = state.grid.map((r) => r.join(''));
    const err = validateEditorMap(map);
    if (err) {
      callbacks.onToast(err, true);
      return;
    }
    audio.click();
    callbacks.onTestPlay(editorGridToLevel(state));
  });

  document.getElementById('ed-share')?.addEventListener('click', async () => {
    const map = state.grid.map((r) => r.join(''));
    const err = validateEditorMap(map);
    if (err) {
      callbacks.onToast(err, true);
      return;
    }
    const token = encodeMapToParam(map);
    const url = `${window.location.origin}${window.location.pathname}?map=${token}`;
    try {
      await navigator.clipboard.writeText(url);
      callbacks.onToast('Share link copied to clipboard!');
    } catch {
      window.history.replaceState(null, '', `?map=${token}`);
      callbacks.onToast('URL updated with ?map= link!');
    }
    audio.ring(2);
  });
}
