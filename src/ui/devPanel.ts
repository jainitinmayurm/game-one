import { audio } from '../audio/sfx';
import { LEVELS } from '../game/levels';
import { collectAllHoopsDebug, setBallForm, setBallSize, type WorldState } from '../game/physics';
import type { DevModeState, MaterialForm } from '../game/types';

export interface DevPanelActions {
  getWorld: () => WorldState | null;
  onWarpStage: (levelId: number) => void;
  onUnlockAll: () => void;
  onToast: (msg: string) => void;
  onStateChanged: () => void;
}

export function attachDevKeyListener(
  dev: DevModeState,
  isGameplayActive: () => boolean,
  onToggle: () => void
): () => void {
  let buffer = '';

  const handler = (e: KeyboardEvent) => {
    if (!isGameplayActive()) return;
    const active = document.activeElement as HTMLElement | null;
    if (
      active &&
      (active.tagName === 'INPUT' ||
        active.tagName === 'TEXTAREA' ||
        active.tagName === 'SELECT' ||
        active.isContentEditable)
    ) {
      return;
    }

    if (e.key.length === 1 && /^[a-zA-Z]$/.test(e.key)) {
      buffer = (buffer + e.key.toLowerCase()).slice(-12);
      if (buffer.endsWith('nitin')) {
        buffer = '';
        if (!dev.enabled) {
          dev.enabled = true;
          dev.panelOpen = true;
          dev.usedInRun = true;
          audio.godModeChime();
        } else {
          dev.panelOpen = !dev.panelOpen;
          if (dev.panelOpen) dev.usedInRun = true;
          audio.click();
        }
        onToggle();
      }
    }
  };

  window.addEventListener('keydown', handler);
  return () => window.removeEventListener('keydown', handler);
}

export class FloatingDevPanel {
  private container: HTMLElement | null = null;
  private collapsed = false;
  private posX = 16;
  private posY = 64;

  sync(dev: DevModeState, actions: DevPanelActions): void {
    if (!dev.enabled || !dev.panelOpen) {
      this.destroy();
      return;
    }

    if (!this.container) {
      this.container = document.createElement('div');
      this.container.id = 'god-mode-panel';
      this.container.className =
        'fixed z-[70] w-72 sm:w-80 rounded-2xl bg-surface/95 backdrop-blur-xl border-2 border-aqua-mint shadow-[0_14px_40px_rgba(0,0,0,0.75)] text-on-surface select-none';
      document.body.appendChild(this.container);
    }

    this.container.style.left = `${Math.max(8, Math.min(window.innerWidth - 300, this.posX))}px`;
    this.container.style.top = `${Math.max(8, Math.min(window.innerHeight - 80, this.posY))}px`;

    const world = actions.getWorld();
    const curForm: MaterialForm = world?.ball.form ?? 'rubber';
    const curBig = world?.ball.isBig ?? false;

    this.container.innerHTML = `
      <div id="dev-drag-bar" class="flex items-center justify-between px-3 py-2 bg-surface-container-highest/90 rounded-t-[14px] border-b border-white/10 cursor-move">
        <div class="flex items-center gap-1.5">
          <span class="w-2.5 h-2.5 rounded-full bg-aqua-mint animate-pulse"></span>
          <span class="font-label-caps text-[11px] text-aqua-mint uppercase">GOD MODE • DEV</span>
        </div>
        <div class="flex items-center gap-1">
          <button id="dev-collapse" class="w-6 h-6 rounded-full bg-surface-container-low text-on-surface hover:text-tertiary flex items-center justify-center cursor-pointer" type="button" aria-label="Collapse">
            <span class="material-symbols-outlined text-[15px]">${this.collapsed ? 'expand_more' : 'expand_less'}</span>
          </button>
          <button id="dev-close" class="w-6 h-6 rounded-full bg-surface-container-low text-on-surface hover:text-primary flex items-center justify-center cursor-pointer" type="button" aria-label="Close">
            <span class="material-symbols-outlined text-[15px]">close</span>
          </button>
        </div>
      </div>

      ${
        this.collapsed
          ? ''
          : `
      <div class="p-3 flex flex-col gap-2.5 max-h-[72dvh] overflow-y-auto text-[12px]">
        <!-- Core Cheats -->
        <div class="grid grid-cols-2 gap-1.5">
          ${renderDevToggle('dev-fly', 'Fly Mode', dev.flyMode)}
          ${renderDevToggle('dev-noclip', 'No-Clip', dev.noClip)}
          ${renderDevToggle('dev-invinc', 'Invincible', dev.invincible)}
          ${renderDevToggle('dev-debug', 'Grid/Hitbox', dev.showDebug)}
        </div>

        <!-- Material & Size Switcher -->
        <div class="flex flex-col gap-1 bg-surface-container-low p-2 rounded-xl">
          <span class="font-label-caps text-[9px] text-outline uppercase">Material & Size</span>
          <div class="grid grid-cols-3 gap-1">
            ${(['rubber', 'stone', 'air'] as MaterialForm[])
              .map(
                (f) =>
                  `<button data-dev-form="${f}" class="py-1 rounded-lg font-label-caps text-[10px] uppercase cursor-pointer ${
                    curForm === f ? 'bg-primary-container text-white' : 'bg-surface-container-high text-on-surface-variant'
                  }" type="button">${f}</button>`
              )
              .join('')}
          </div>
          <div class="grid grid-cols-2 gap-1 mt-1">
            <button data-dev-size="normal" class="py-1 rounded-lg font-label-caps text-[10px] uppercase cursor-pointer ${
              !curBig ? 'bg-tertiary text-on-tertiary' : 'bg-surface-container-high text-on-surface-variant'
            }" type="button">Normal</button>
            <button data-dev-size="big" class="py-1 rounded-lg font-label-caps text-[10px] uppercase cursor-pointer ${
              curBig ? 'bg-tertiary text-on-tertiary' : 'bg-surface-container-high text-on-surface-variant'
            }" type="button">Big</button>
          </div>
        </div>

        <!-- Live Physics Sliders -->
        <div class="flex flex-col gap-1.5 bg-surface-container-low p-2 rounded-xl">
          <div class="flex items-center justify-between">
            <span class="font-label-caps text-[9px] text-outline uppercase">Physics Multipliers</span>
            <button id="dev-reset-phys" class="text-[10px] font-label-caps text-tertiary hover:underline cursor-pointer" type="button">Reset</button>
          </div>
          ${renderSlider('dev-jump', 'Jump', 1.0, 2.5, 0.1, dev.jumpMult)}
          ${renderSlider('dev-grav', 'Gravity', 0.2, 2.0, 0.1, dev.gravityMult)}
          ${renderSlider('dev-speed', 'Speed', 0.5, 2.5, 0.1, dev.speedMult)}
        </div>

        <!-- Stage & Debug Actions -->
        <div class="flex flex-col gap-1.5 bg-surface-container-low p-2 rounded-xl">
          <div class="flex items-center gap-1.5">
            <select id="dev-warp-select" class="flex-1 bg-surface-container-high text-on-surface rounded-lg px-2 py-1 font-body-md text-[11px]">
              ${LEVELS.map((l) => `<option value="${l.id}" ${world?.level.id === l.id ? 'selected' : ''}>0${l.id}: ${l.title}</option>`).join('')}
            </select>
            <button id="dev-warp-go" class="px-2.5 py-1 rounded-lg bg-aqua-mint text-on-tertiary font-label-caps text-[10px] uppercase cursor-pointer" type="button">Warp</button>
          </div>
          <div class="grid grid-cols-2 gap-1.5">
            <button id="dev-hoops" class="py-1.5 px-2 rounded-lg bg-surface-container-high hover:bg-surface-variant text-tertiary font-label-caps text-[10px] uppercase cursor-pointer" type="button">All Hoops</button>
            <button id="dev-lives" class="py-1.5 px-2 rounded-lg bg-surface-container-high hover:bg-surface-variant text-primary font-label-caps text-[10px] uppercase cursor-pointer" type="button">Lives = 99</button>
          </div>
          <button id="dev-unlock-all" class="w-full py-1.5 rounded-lg bg-tertiary/20 border border-tertiary/50 text-tertiary font-label-caps text-[10px] uppercase cursor-pointer hover:bg-tertiary/30" type="button">
            Unlock All Stages & Skins
          </button>
        </div>
      </div>
      `
      }
    `;

    this.bindEvents(dev, actions);
  }

  private bindEvents(dev: DevModeState, actions: DevPanelActions): void {
    const root = this.container;
    if (!root) return;

    const dragBar = root.querySelector('#dev-drag-bar') as HTMLElement | null;
    if (dragBar) {
      let dragging = false;
      let offX = 0;
      let offY = 0;

      dragBar.addEventListener('pointerdown', (e) => {
        if ((e.target as HTMLElement).closest('button')) return;
        dragging = true;
        const rect = root.getBoundingClientRect();
        offX = e.clientX - rect.left;
        offY = e.clientY - rect.top;
      });
      window.addEventListener('pointermove', (e) => {
        if (!dragging) return;
        this.posX = Math.max(4, Math.min(window.innerWidth - 180, e.clientX - offX));
        this.posY = Math.max(4, Math.min(window.innerHeight - 60, e.clientY - offY));
        root.style.left = `${this.posX}px`;
        root.style.top = `${this.posY}px`;
      });
      window.addEventListener('pointerup', () => {
        dragging = false;
      });
    }

    root.querySelector('#dev-collapse')?.addEventListener('click', () => {
      this.collapsed = !this.collapsed;
      this.sync(dev, actions);
    });

    root.querySelector('#dev-close')?.addEventListener('click', () => {
      dev.panelOpen = false;
      this.destroy();
      actions.onStateChanged();
    });

    const toggleFlag = (id: string, key: 'flyMode' | 'noClip' | 'invincible' | 'showDebug') => {
      root.querySelector(`#${id}`)?.addEventListener('click', () => {
        dev[key] = !dev[key];
        dev.usedInRun = true;
        const w = actions.getWorld();
        if (w) w.dev[key] = dev[key];
        if (w) w.dev.usedInRun = true;
        audio.click();
        this.sync(dev, actions);
        actions.onStateChanged();
      });
    };

    toggleFlag('dev-fly', 'flyMode');
    toggleFlag('dev-noclip', 'noClip');
    toggleFlag('dev-invinc', 'invincible');
    toggleFlag('dev-debug', 'showDebug');

    root.querySelectorAll<HTMLButtonElement>('[data-dev-form]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const w = actions.getWorld();
        if (!w) return;
        setBallForm(w, btn.dataset.devForm as MaterialForm);
        dev.usedInRun = true;
        w.dev.usedInRun = true;
        this.sync(dev, actions);
      });
    });

    root.querySelectorAll<HTMLButtonElement>('[data-dev-size]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const w = actions.getWorld();
        if (!w) return;
        setBallSize(w, btn.dataset.devSize === 'big');
        dev.usedInRun = true;
        w.dev.usedInRun = true;
        this.sync(dev, actions);
      });
    });

    const bindSlider = (id: string, key: 'jumpMult' | 'gravityMult' | 'speedMult') => {
      const input = root.querySelector(`#${id}`) as HTMLInputElement | null;
      const valEl = root.querySelector(`#${id}-val`);
      input?.addEventListener('input', () => {
        const v = Number(input.value);
        dev[key] = v;
        dev.usedInRun = true;
        const w = actions.getWorld();
        if (w) {
          w.dev[key] = v;
          w.dev.usedInRun = true;
        }
        if (valEl) valEl.textContent = `${v.toFixed(1)}x`;
      });
    };

    bindSlider('dev-jump', 'jumpMult');
    bindSlider('dev-grav', 'gravityMult');
    bindSlider('dev-speed', 'speedMult');

    root.querySelector('#dev-reset-phys')?.addEventListener('click', () => {
      dev.jumpMult = 1;
      dev.gravityMult = 1;
      dev.speedMult = 1;
      const w = actions.getWorld();
      if (w) {
        w.dev.jumpMult = 1;
        w.dev.gravityMult = 1;
        w.dev.speedMult = 1;
      }
      audio.click();
      this.sync(dev, actions);
    });

    root.querySelector('#dev-warp-go')?.addEventListener('click', () => {
      const sel = root.querySelector('#dev-warp-select') as HTMLSelectElement | null;
      const targetId = Number(sel?.value || '1');
      audio.click();
      actions.onWarpStage(targetId);
    });

    root.querySelector('#dev-hoops')?.addEventListener('click', () => {
      const w = actions.getWorld();
      if (!w) return;
      dev.usedInRun = true;
      w.dev.usedInRun = true;
      collectAllHoopsDebug(w);
      actions.onToast('All hoops collected — Exit Portal unlocked!');
    });

    root.querySelector('#dev-lives')?.addEventListener('click', () => {
      const w = actions.getWorld();
      if (!w) return;
      dev.usedInRun = true;
      w.dev.usedInRun = true;
      w.lives = 99;
      w.maxLives = 99;
      audio.checkpoint();
      actions.onToast('Lives set to 99');
    });

    root.querySelector('#dev-unlock-all')?.addEventListener('click', () => {
      actions.onUnlockAll();
      audio.stageClear();
      actions.onToast('All 6 Stages & 4 Skins unlocked!');
    });
  }

  destroy(): void {
    if (this.container) {
      this.container.remove();
      this.container = null;
    }
  }
}

function renderDevToggle(id: string, label: string, on: boolean): string {
  return `
    <button id="${id}" class="flex items-center justify-between px-2 py-1.5 rounded-xl cursor-pointer ${
      on ? 'bg-aqua-mint/20 border border-aqua-mint text-aqua-mint' : 'bg-surface-container-low border border-white/5 text-on-surface-variant'
    }" type="button">
      <span class="font-label-caps text-[10px] uppercase">${label}</span>
      <span class="w-2 h-2 rounded-full ${on ? 'bg-aqua-mint' : 'bg-surface-variant'}"></span>
    </button>
  `;
}

function renderSlider(
  id: string,
  label: string,
  min: number,
  max: number,
  step: number,
  val: number
): string {
  return `
    <label class="flex items-center gap-2">
      <span class="w-12 font-label-caps text-[9px] text-on-surface-variant uppercase">${label}</span>
      <input id="${id}" type="range" min="${min}" max="${max}" step="${step}" value="${val}" class="flex-1 accent-[#06d6a0] cursor-pointer" />
      <span id="${id}-val" class="w-8 text-right font-counter-hud text-[10px] text-tertiary">${val.toFixed(1)}x</span>
    </label>
  `;
}
