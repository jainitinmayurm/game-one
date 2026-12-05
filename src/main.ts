import './style.css';
import { audio } from './audio/sfx';
import { decodeMapFromParam } from './editor/codec';
import {
  bindEditorInteractions,
  createInitialEditorState,
  renderEditorView,
  type EditorState,
} from './editor/editor';
import { FIXED_DT, MAX_FRAME_DT } from './game/constants';
import { LEVELS } from './game/levels';
import {
  createDefaultDevState,
  createWorld,
  getHudSnapshot,
  stepWorld,
  type WorldState,
} from './game/physics';
import { renderWorld } from './game/renderer';
import type { DevModeState, HudSnapshot, InputState, LevelDefinition } from './game/types';
import {
  isLevelUnlocked,
  isSkinUnlocked,
  loadSaveData,
  recordHighScoreOnly,
  recordLevelCompletion,
  triggerHaptic,
  unlockAllProgress,
  writeSaveData,
  type BallSkinId,
  type SaveData,
} from './state/storage';
import { FloatingDevPanel, attachDevKeyListener } from './ui/devPanel';
import {
  formatTime,
  renderActiveGameplayShell,
  renderGameplayModal,
  renderLevelSelect,
  renderLivesDots,
  renderMainMenu,
  type ScreenRoute,
} from './ui/screens';

const root = document.getElementById('app')!;

let saveData: SaveData = loadSaveData();
let currentRoute: ScreenRoute = 'menu';
let menuModal: 'none' | 'skins' | 'ranks' | 'settings' = 'none';
let gameplayModalTab: 'pause' | 'stats' = 'pause';

let world: WorldState | null = null;
let customLevelSource: LevelDefinition | null = null;
let customReturnToEditor = false;
let editorState: EditorState = createInitialEditorState();

let rafId: number | null = null;
let menuRafId: number | null = null;
let resizeObserver: ResizeObserver | null = null;

const devState: DevModeState = createDefaultDevState();
const devPanel = new FloatingDevPanel();

const keysDown = new Set<string>();
const touchState = {
  left: false,
  right: false,
  jump: false,
  deflateQueued: false,
};
let prevJumpHeld = false;

audio.setFlags(saveData.settings.sfx, saveData.settings.music);

function showToast(message: string, isError = false): void {
  document.getElementById('bounce-toast')?.remove();
  const el = document.createElement('div');
  el.id = 'bounce-toast';
  el.className = `fixed top-16 left-1/2 -translate-x-1/2 z-[80] px-4 py-2 rounded-full font-label-caps text-[11px] uppercase shadow-xl border ${
    isError
      ? 'bg-error-container text-on-error-container border-primary-container'
      : 'bg-surface-container-highest text-tertiary border-tertiary/60'
  }`;
  el.textContent = message;
  document.body.appendChild(el);
  window.setTimeout(() => el.remove(), 3200);
}

function stopLoops(): void {
  if (rafId !== null) {
    cancelAnimationFrame(rafId);
    rafId = null;
  }
  if (menuRafId !== null) {
    cancelAnimationFrame(menuRafId);
    menuRafId = null;
  }
  if (resizeObserver) {
    resizeObserver.disconnect();
    resizeObserver = null;
  }
}

function navigate(route: ScreenRoute): void {
  stopLoops();
  currentRoute = route;
  if (route !== 'play') {
    audio.stopAmbientLoop();
    devPanel.destroy();
  }
  renderApp();
}

function syncDevPanel(): void {
  devPanel.sync(devState, {
    getWorld: () => world,
    onWarpStage: (id) => {
      startLevel(id);
    },
    onUnlockAll: () => {
      saveData = unlockAllProgress(saveData);
      if (currentRoute !== 'play') renderApp();
    },
    onToast: (msg) => showToast(msg),
    onStateChanged: () => {
      if (world) {
        updateHudDom(getHudSnapshot(world, 60));
      }
    },
  });
}

function startCustomStage(level: LevelDefinition, returnToEditor: boolean): void {
  customLevelSource = level;
  customReturnToEditor = returnToEditor;
  launchWorld(level, true);
}

function startLevel(levelId: number): void {
  const level = LEVELS.find((l) => l.id === levelId) ?? LEVELS[0];
  customLevelSource = null;
  customReturnToEditor = false;
  saveData.selectedLevel = level.id;
  writeSaveData(saveData);
  launchWorld(level, false);
}

function launchWorld(level: LevelDefinition, isCustom: boolean): void {
  stopLoops();
  currentRoute = 'play';
  gameplayModalTab = 'pause';
  touchState.left = false;
  touchState.right = false;
  touchState.jump = false;
  touchState.deflateQueued = false;
  prevJumpHeld = false;

  const bestForLevel = isCustom ? 0 : saveData.levels[level.id]?.highScore ?? 0;
  world = createWorld(level, bestForLevel, saveData.settings.haptics, {
    isCustomStage: isCustom,
    canReturnToEditor: customReturnToEditor,
    devState,
  });

  world.onScoreCommit = (score, devUsed) => {
    if (!isCustom) {
      saveData = recordHighScoreOnly(saveData, level.id, score, devUsed);
    }
  };

  world.onStageClear = (snap) => {
    if (!isCustom) {
      saveData = recordLevelCompletion(
        saveData,
        level.id,
        snap.score,
        Math.round(snap.elapsedSec),
        snap.starsEarned,
        snap.devModeUsed
      );
    }
    renderGameplayModalOverlay();
  };

  world.onGameOver = () => {
    renderGameplayModalOverlay();
  };

  audio.startAmbientLoop();
  renderApp();
}

function renderApp(): void {
  if (currentRoute === 'menu') {
    root.innerHTML = renderMainMenu(saveData, menuModal);
    bindCommonHeaderAndNav();
    bindMainMenuEvents();
    startMenuBounceAnimation();
    return;
  }

  if (currentRoute === 'levels') {
    root.innerHTML = renderLevelSelect(saveData);
    bindCommonHeaderAndNav();
    bindLevelSelectEvents();
    return;
  }

  if (currentRoute === 'editor') {
    root.innerHTML = renderEditorView(editorState);
    bindEditorInteractions(editorState, {
      onBack: () => navigate('menu'),
      onTestPlay: (lvl) => startCustomStage(lvl, true),
      onToast: (msg, err) => showToast(msg, err),
      onRerender: () => renderApp(),
    });
    return;
  }

  if (currentRoute === 'play') {
    if (!world) {
      startLevel(saveData.selectedLevel || 1);
      return;
    }
    const snap = getHudSnapshot(world, 60);
    root.innerHTML = renderActiveGameplayShell(saveData, snap);
    bindCommonHeaderAndNav();
    bindGameplayControls();
    renderGameplayModalOverlay();
    syncDevPanel();
    startGameLoop();
  }
}

function bindCommonHeaderAndNav(): void {
  document.getElementById('hdr-back')?.addEventListener('click', () => {
    audio.click();
    if (currentRoute === 'play' && world) {
      if (customReturnToEditor) {
        world = null;
        navigate('editor');
        return;
      }
      if (world.mode === 'playing') {
        world.mode = 'paused';
        gameplayModalTab = 'pause';
        renderGameplayModalOverlay();
      } else {
        world = null;
        navigate('menu');
      }
    } else {
      navigate('menu');
    }
  });

  document.getElementById('hdr-sound')?.addEventListener('click', () => {
    saveData.settings.sfx = !saveData.settings.sfx;
    writeSaveData(saveData);
    audio.setFlags(saveData.settings.sfx, saveData.settings.music);
    audio.click();
    if (currentRoute === 'play') {
      const btn = document.getElementById('hdr-sound');
      if (btn) {
        btn.className = btn.className.replace(/text-(tertiary|outline)/g, '');
        btn.classList.add(saveData.settings.sfx ? 'text-tertiary' : 'text-outline');
        btn.innerHTML = `<span class="material-symbols-outlined text-[18px]">${
          saveData.settings.sfx ? 'volume_up' : 'volume_off'
        }</span>`;
      }
    } else {
      renderApp();
    }
  });

  document.getElementById('hdr-profile')?.addEventListener('click', () => {
    audio.click();
    if (currentRoute === 'play') {
      if (world && world.mode === 'playing') {
        world.mode = 'paused';
        renderGameplayModalOverlay();
      }
    } else {
      menuModal = 'skins';
      currentRoute = 'menu';
      renderApp();
    }
  });

  document.querySelectorAll<HTMLButtonElement>('[data-nav]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const target = btn.dataset.nav;
      audio.click();
      if (target === 'menu') {
        menuModal = 'none';
        navigate('menu');
      } else if (target === 'levels') {
        menuModal = 'none';
        navigate('levels');
      } else if (target === 'play') {
        startLevel(saveData.selectedLevel || 1);
      } else if (target === 'editor') {
        menuModal = 'none';
        navigate('editor');
      }
    });
  });
}

function bindMainMenuEvents(): void {
  document.getElementById('btn-play-arcade')?.addEventListener('click', () => {
    audio.click();
    triggerHaptic(saveData.settings.haptics, [20, 30, 20]);
    startLevel(saveData.selectedLevel || 1);
  });

  document.getElementById('btn-menu-editor')?.addEventListener('click', () => {
    audio.click();
    navigate('editor');
  });

  document.getElementById('btn-menu-levels')?.addEventListener('click', () => {
    audio.click();
    navigate('levels');
  });

  document.getElementById('btn-menu-skins')?.addEventListener('click', () => {
    audio.click();
    menuModal = 'skins';
    renderApp();
  });

  document.getElementById('btn-menu-ranks')?.addEventListener('click', () => {
    audio.click();
    menuModal = 'ranks';
    renderApp();
  });

  document.getElementById('menu-open-settings')?.addEventListener('click', () => {
    audio.click();
    menuModal = 'settings';
    renderApp();
  });

  document.getElementById('menu-toggle-sfx')?.addEventListener('click', () => {
    saveData.settings.sfx = !saveData.settings.sfx;
    writeSaveData(saveData);
    audio.setFlags(saveData.settings.sfx, saveData.settings.music);
    audio.click();
    renderApp();
  });

  document.getElementById('menu-toggle-vibe')?.addEventListener('click', () => {
    saveData.settings.haptics = !saveData.settings.haptics;
    writeSaveData(saveData);
    triggerHaptic(saveData.settings.haptics, 20);
    renderApp();
  });

  document.getElementById('btn-close-submodal')?.addEventListener('click', () => {
    audio.click();
    menuModal = 'none';
    renderApp();
  });

  document.getElementById('menu-submodal-backdrop')?.addEventListener('click', (e) => {
    if (e.target === e.currentTarget) {
      menuModal = 'none';
      renderApp();
    }
  });

  document.querySelectorAll<HTMLButtonElement>('[data-pick-skin]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const skin = btn.dataset.pickSkin as BallSkinId;
      if (!isSkinUnlocked(saveData, skin)) return;
      saveData.settings.skin = skin;
      writeSaveData(saveData);
      audio.ring(2);
      renderApp();
    });
  });

  document.querySelectorAll<HTMLButtonElement>('[data-setting-toggle]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const key = btn.dataset.settingToggle as 'sfx' | 'music' | 'haptics';
      saveData.settings[key] = !saveData.settings[key];
      writeSaveData(saveData);
      audio.setFlags(saveData.settings.sfx, saveData.settings.music);
      audio.click();
      renderApp();
    });
  });
}

function startMenuBounceAnimation(): void {
  const ball = document.getElementById('menu-ball-sprite');
  const shadow = document.getElementById('menu-ball-shadow');
  const stage = document.getElementById('menu-preview-stage');
  if (!ball || !shadow) return;

  let cycle = 0;
  let boost = 0;

  stage?.addEventListener('click', () => {
    cycle = 0.25;
    boost = 18;
    audio.bounce('rubber', false);
    triggerHaptic(saveData.settings.haptics, 16);
  });

  const tick = () => {
    if (currentRoute !== 'menu') return;
    cycle += 0.055;
    boost *= 0.94;
    const peak = 54 + boost;
    const height = Math.abs(Math.sin(cycle)) * peak;
    const squashY = height < 4 ? 0.8 : 1 - Math.max(0, 0.22 - height / 190);
    const squashX = height < 4 ? 1.2 : 1;
    const shadowScale = 0.35 + (1 - Math.min(1, height / peak)) * 0.65;
    const shadowOpacity = 0.2 + (1 - Math.min(1, height / peak)) * 0.45;

    ball.style.transform = `translateY(${-height.toFixed(1)}px) scale(${squashX.toFixed(3)}, ${squashY.toFixed(3)})`;
    shadow.style.transform = `scale(${shadowScale.toFixed(3)})`;
    shadow.style.opacity = `${shadowOpacity.toFixed(2)}`;
    menuRafId = requestAnimationFrame(tick);
  };
  menuRafId = requestAnimationFrame(tick);
}

function bindLevelSelectEvents(): void {
  document.querySelectorAll<HTMLButtonElement>('[data-select-level]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = Number(btn.dataset.selectLevel);
      if (!isLevelUnlocked(saveData, id)) return;
      audio.click();
      if (saveData.selectedLevel === id) {
        startLevel(id);
      } else {
        saveData.selectedLevel = id;
        writeSaveData(saveData);
        renderApp();
      }
    });
  });

  document.getElementById('btn-launch-selected')?.addEventListener('click', (e) => {
    const id = Number((e.currentTarget as HTMLButtonElement).dataset.launchLevel || '1');
    audio.click();
    startLevel(id);
  });
}

function bindHoldControl(el: HTMLElement | null, key: 'left' | 'right' | 'jump'): void {
  if (!el) return;
  const press = (e: Event) => {
    e.preventDefault();
    touchState[key] = true;
    el.classList.add('is-pressed');
  };
  const release = (e: Event) => {
    e.preventDefault();
    touchState[key] = false;
    el.classList.remove('is-pressed');
  };

  el.addEventListener('pointerdown', press);
  el.addEventListener('pointerup', release);
  el.addEventListener('pointerleave', release);
  el.addEventListener('pointercancel', release);
}

function bindGameplayControls(): void {
  bindHoldControl(document.getElementById('ctrl-left'), 'left');
  bindHoldControl(document.getElementById('ctrl-right'), 'right');
  bindHoldControl(document.getElementById('ctrl-bounce'), 'jump');

  document.getElementById('ctrl-deflate')?.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    touchState.deflateQueued = true;
  });

  document.getElementById('btn-back-editor')?.addEventListener('click', () => {
    audio.click();
    world = null;
    navigate('editor');
  });

  document.getElementById('btn-pause')?.addEventListener('click', () => {
    if (!world) return;
    audio.click();
    if (world.mode === 'playing') {
      world.mode = 'paused';
      gameplayModalTab = 'pause';
      renderGameplayModalOverlay();
    } else if (world.mode === 'paused') {
      world.mode = 'playing';
      renderGameplayModalOverlay();
    }
  });
}

function renderGameplayModalOverlay(): void {
  const host = document.getElementById('gameplay-modal-host');
  if (!host || !world) return;

  if (world.mode === 'playing') {
    host.innerHTML = '';
    return;
  }

  const snap = getHudSnapshot(world, 60);
  host.innerHTML = renderGameplayModal(snap, saveData, gameplayModalTab);

  host.querySelectorAll<HTMLButtonElement>('[data-modal-tab]').forEach((btn) => {
    btn.addEventListener('click', () => {
      audio.click();
      gameplayModalTab = (btn.dataset.modalTab as 'pause' | 'stats') || 'pause';
      renderGameplayModalOverlay();
    });
  });

  host.querySelectorAll<HTMLButtonElement>('[data-modal-action]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const action = btn.dataset.modalAction;
      audio.click();
      if (!world) return;
      if (action === 'resume') {
        world.mode = 'playing';
        renderGameplayModalOverlay();
      } else if (action === 'restart') {
        if (world.isCustomStage && customLevelSource) {
          startCustomStage(customLevelSource, customReturnToEditor);
        } else {
          startLevel(world.level.id);
        }
      } else if (action === 'next') {
        const nextId = Math.min(LEVELS.length, world.level.id + 1);
        startLevel(nextId);
      } else if (action === 'levels') {
        world = null;
        navigate('levels');
      } else if (action === 'exit') {
        const backToEd = customReturnToEditor;
        world = null;
        navigate(backToEd ? 'editor' : 'menu');
      }
    });
  });

  host.querySelectorAll<HTMLButtonElement>('[data-audio-toggle]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const key = btn.dataset.audioToggle as 'sfx' | 'music' | 'haptics';
      saveData.settings[key] = !saveData.settings[key];
      writeSaveData(saveData);
      audio.setFlags(saveData.settings.sfx, saveData.settings.music);
      if (world) world.hapticsEnabled = saveData.settings.haptics;
      if (saveData.settings.music && currentRoute === 'play') {
        audio.startAmbientLoop();
      }
      audio.click();
      renderGameplayModalOverlay();
    });
  });
}

function updateHudDom(snap: HudSnapshot): void {
  const livesText = document.getElementById('hud-lives-text');
  const livesDots = document.getElementById('hud-lives-balls');
  const hoopsCount = document.getElementById('hud-hoops-count');
  const hoopsArc = document.getElementById('hud-hoop-arc');
  const hoopsPct = document.getElementById('hud-hoops-pct');
  const scoreEl = document.getElementById('hud-score');
  const timerEl = document.getElementById('hud-timer');
  const ballFormEl = document.getElementById('hud-ball-form');
  const ballStateEl = document.getElementById('hud-ball-state');
  const fpsEl = document.getElementById('hud-fps');
  const portalBanner = document.getElementById('hud-portal-banner');
  const devBadge = document.getElementById('hud-dev-badge');

  const pct = snap.totalHoops > 0 ? Math.round((snap.hoopsCollected / snap.totalHoops) * 100) : 100;

  if (livesText) livesText.textContent = `x${snap.lives}`;
  if (livesDots) livesDots.innerHTML = renderLivesDots(snap.lives, Math.min(3, snap.maxLives));
  if (hoopsCount) hoopsCount.textContent = String(snap.hoopsCollected);
  if (hoopsArc) hoopsArc.setAttribute('stroke-dashoffset', String(100 - pct));
  if (hoopsPct) hoopsPct.textContent = `${pct}% HOOPS`;
  if (scoreEl) scoreEl.textContent = snap.score.toLocaleString();
  if (timerEl) timerEl.textContent = formatTime(snap.elapsedSec);
  if (ballFormEl) ballFormEl.textContent = `FORM: ${snap.form.toUpperCase()}`;
  if (ballStateEl) {
    ballStateEl.textContent = snap.isBig
      ? snap.inWater
        ? 'SIZE: BIG • WATER'
        : 'SIZE: BIG'
      : snap.inWater
      ? 'SIZE: NORMAL • WATER'
      : 'SIZE: NORMAL';
  }
  if (fpsEl) fpsEl.textContent = `${snap.fps} FPS`;
  if (portalBanner) portalBanner.classList.toggle('hidden', !snap.portalUnlocked);
  if (devBadge) devBadge.classList.toggle('hidden', !snap.devModeUsed);

  const deflateBtn = document.getElementById('ctrl-deflate');
  if (deflateBtn) {
    deflateBtn.classList.toggle('opacity-45', !snap.isBig);
    deflateBtn.classList.toggle('ring-1', snap.isBig);
    deflateBtn.classList.toggle('ring-tertiary/70', snap.isBig);
  }
}

function startGameLoop(): void {
  const wrapper = document.getElementById('canvas-wrapper');
  const canvas = document.getElementById('game-canvas') as HTMLCanvasElement | null;
  if (!wrapper || !canvas || !world) return;

  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  let cssWidth = Math.max(320, wrapper.clientWidth);
  let cssHeight = Math.max(180, wrapper.clientHeight);

  const syncCanvasSize = () => {
    const rect = wrapper.getBoundingClientRect();
    cssWidth = Math.max(320, Math.floor(rect.width));
    cssHeight = Math.max(180, Math.floor(rect.height));
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.floor(cssWidth * dpr);
    canvas.height = Math.floor(cssHeight * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  };

  syncCanvasSize();
  resizeObserver = new ResizeObserver(syncCanvasSize);
  resizeObserver.observe(wrapper);

  let lastTime = performance.now();
  let accumulator = 0;
  let fpsFrames = 0;
  let fpsTimer = 0;
  let currentFps = 60;
  let hudSyncTimer = 0;

  const frame = (now: number) => {
    if (currentRoute !== 'play' || !world) return;
    const rawDt = Math.min(MAX_FRAME_DT, (now - lastTime) / 1000);
    lastTime = now;

    fpsFrames += 1;
    fpsTimer += rawDt;
    if (fpsTimer >= 0.5) {
      currentFps = Math.max(1, Math.round(fpsFrames / fpsTimer));
      fpsFrames = 0;
      fpsTimer = 0;
    }

    const jumpHeld =
      touchState.jump ||
      keysDown.has('ArrowUp') ||
      keysDown.has('KeyW') ||
      keysDown.has('Space');
    const jumpJustPressed = jumpHeld && !prevJumpHeld;
    const jumpJustReleased = !jumpHeld && prevJumpHeld;
    prevJumpHeld = jumpHeld;

    const input: InputState = {
      left: touchState.left || keysDown.has('ArrowLeft') || keysDown.has('KeyA'),
      right: touchState.right || keysDown.has('ArrowRight') || keysDown.has('KeyD'),
      up: touchState.jump || keysDown.has('ArrowUp') || keysDown.has('KeyW'),
      down: keysDown.has('ArrowDown') || keysDown.has('KeyS'),
      jumpHeld,
      jumpJustPressed,
      jumpJustReleased,
      deflatePressed:
        touchState.deflateQueued ||
        keysDown.has('ShiftLeft') ||
        keysDown.has('ShiftRight'),
    };
    touchState.deflateQueued = false;

    accumulator += rawDt;
    let firstSub = true;
    while (accumulator >= FIXED_DT) {
      stepWorld(
        world,
        firstSub
          ? input
          : {
              ...input,
              jumpJustPressed: false,
              jumpJustReleased: false,
              deflatePressed: false,
            },
        FIXED_DT,
        cssWidth,
        cssHeight
      );
      firstSub = false;
      accumulator -= FIXED_DT;
    }

    renderWorld(ctx, world, cssWidth, cssHeight, now / 1000, saveData.settings.skin);

    hudSyncTimer += rawDt;
    if (hudSyncTimer >= 0.08) {
      hudSyncTimer = 0;
      updateHudDom(getHudSnapshot(world, currentFps));
    }

    rafId = requestAnimationFrame(frame);
  };

  rafId = requestAnimationFrame(frame);
}

// Hidden "nitin" Developer Mode listener during active gameplay
attachDevKeyListener(
  devState,
  () => currentRoute === 'play',
  () => {
    if (world) {
      world.dev.enabled = devState.enabled;
      world.dev.panelOpen = devState.panelOpen;
      world.dev.usedInRun = world.dev.usedInRun || devState.usedInRun;
    }
    if (devState.panelOpen) {
      showToast('GOD MODE ENABLED');
    }
    syncDevPanel();
    if (world) updateHudDom(getHudSnapshot(world, 60));
  }
);

window.addEventListener('keydown', (e) => {
  if (
    ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'].includes(e.code) &&
    currentRoute === 'play'
  ) {
    e.preventDefault();
  }
  keysDown.add(e.code);

  if (currentRoute === 'play' && world) {
    if (e.code === 'Escape' || e.code === 'KeyP') {
      if (world.mode === 'playing') {
        world.mode = 'paused';
        gameplayModalTab = 'pause';
        renderGameplayModalOverlay();
      } else if (world.mode === 'paused') {
        world.mode = 'playing';
        renderGameplayModalOverlay();
      }
    } else if (e.code === 'KeyR' && !e.repeat) {
      if (world.isCustomStage && customLevelSource) {
        startCustomStage(customLevelSource, customReturnToEditor);
      } else {
        startLevel(world.level.id);
      }
    }
  }
});

window.addEventListener('keyup', (e) => {
  keysDown.delete(e.code);
});

window.addEventListener('blur', () => {
  keysDown.clear();
  touchState.left = false;
  touchState.right = false;
  touchState.jump = false;
});

// Check URL for shared ?map= custom stage
const urlParams = new URLSearchParams(window.location.search);
const mapParam = urlParams.get('map');
if (mapParam) {
  const decoded = decodeMapFromParam(mapParam);
  if (decoded.ok) {
    startCustomStage(decoded.level, false);
  } else {
    renderApp();
    showToast(decoded.error, true);
  }
} else {
  renderApp();
}
