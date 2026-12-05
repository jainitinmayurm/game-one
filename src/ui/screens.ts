import { LEVELS } from '../game/levels';
import type { HudSnapshot } from '../game/types';
import {
  SKIN_CATALOG,
  getTotalStars,
  isLevelUnlocked,
  isSkinUnlocked,
  type SaveData,
} from '../state/storage';
import { heroBallSvg, levelPreviewSvg } from './graphics';

export type ScreenRoute = 'menu' | 'levels' | 'play' | 'editor';

export function formatTime(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const mins = Math.floor(s / 60);
  const rem = s % 60;
  return `${String(mins).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
}

export function renderHeader(
  title: string,
  subtitle: string,
  save: SaveData,
  opts: { showBack?: boolean; isPlay?: boolean } = {}
): string {
  return `
    <header class="shrink-0 w-full z-40 bg-surface/90 backdrop-blur-xl shadow-[0_1px_8px_rgba(0,0,0,0.3)] border-b border-white/5">
      <div class="max-w-[1280px] mx-auto h-12 sm:h-14 [@media(max-height:500px)]:h-11 px-3 sm:px-6 flex items-center justify-between gap-2">
        <div class="flex items-center gap-2.5 min-w-0">
          ${
            opts.showBack
              ? `<button id="hdr-back" aria-label="Back" class="w-9 h-9 [@media(max-height:500px)]:w-8 [@media(max-height:500px)]:h-8 rounded-full bg-surface-container-high/90 flex items-center justify-center text-on-surface hover:text-primary active:scale-95 transition-all cursor-pointer shrink-0">
                  <span class="material-symbols-outlined text-[18px]">arrow_back_ios_new</span>
                </button>`
              : ''
          }
          <div class="shrink-0">${heroBallSvg('w-7 h-7 sm:w-8 sm:h-8', save.settings.skin, true)}</div>
          <div class="flex flex-col min-w-0">
            <span class="font-label-caps text-[10px] sm:text-[11px] text-primary uppercase tracking-wider leading-none truncate">${subtitle}</span>
            <span class="font-headline-md text-[15px] sm:text-[20px] [@media(max-height:500px)]:text-[15px] text-on-surface leading-tight truncate">${title}</span>
          </div>
        </div>
        <div class="flex items-center gap-2 shrink-0">
          <div class="flex items-center gap-1.5 bg-surface-container-high/85 px-2.5 py-1 rounded-full shadow-[0_2px_6px_rgba(0,0,0,0.3)]">
            <span class="material-symbols-outlined ms-fill text-tertiary text-[16px]">military_tech</span>
            <span class="font-counter-hud text-[13px] sm:text-[15px] text-tertiary">${save.highScore.toLocaleString()}</span>
          </div>
          <button id="hdr-sound" aria-label="Sound Toggle" class="w-9 h-9 [@media(max-height:500px)]:w-8 [@media(max-height:500px)]:h-8 rounded-full bg-surface-container-high/90 flex items-center justify-center ${
            save.settings.sfx ? 'text-tertiary' : 'text-outline'
          } hover:text-primary active:scale-95 transition-all cursor-pointer" type="button">
            <span class="material-symbols-outlined text-[18px]">${save.settings.sfx ? 'volume_up' : 'volume_off'}</span>
          </button>
          <button id="hdr-profile" aria-label="Skins" class="w-8 h-8 rounded-full bg-primary flex items-center justify-center shrink-0 cursor-pointer hover:brightness-110 active:scale-95 transition-all" type="button">
            <span class="material-symbols-outlined text-on-primary text-[17px]">palette</span>
          </button>
        </div>
      </div>
    </header>
  `;
}

export function renderBottomNav(active: ScreenRoute, hasActiveGame: boolean): string {
  const itemClass = (isActive: boolean) =>
    isActive
      ? 'flex flex-col items-center justify-center min-w-[64px] py-1 gap-0.5 text-primary scale-105 transition-transform cursor-pointer'
      : 'flex flex-col items-center justify-center min-w-[64px] py-1 gap-0.5 text-on-surface-variant hover:text-on-surface transition-transform cursor-pointer';

  return `
    <nav class="shrink-0 w-full z-40 bg-surface-container-lowest/95 backdrop-blur-xl shadow-[0_-4px_16px_rgba(0,19,45,0.65)] border-t border-white/5">
      <div class="max-w-[1280px] mx-auto flex justify-around items-center h-14 sm:h-16 [@media(max-height:500px)]:h-11 px-4">
        <button data-nav="menu" class="${itemClass(active === 'menu')}" type="button">
          <span class="material-symbols-outlined text-[20px] [@media(max-height:500px)]:text-[18px]">grid_view</span>
          <span class="font-label-caps text-[10px] uppercase">Menu</span>
        </button>
        <button data-nav="levels" class="${itemClass(active === 'levels')}" type="button">
          <span class="material-symbols-outlined text-[20px] [@media(max-height:500px)]:text-[18px]">map</span>
          <span class="font-label-caps text-[10px] uppercase">Worlds</span>
        </button>
        <button data-nav="play" class="${itemClass(active === 'play')}" type="button">
          <span class="material-symbols-outlined text-[20px] [@media(max-height:500px)]:text-[18px]">play_circle</span>
          <span class="font-label-caps text-[10px] uppercase">Play</span>
        </button>
        <button data-nav="editor" class="${itemClass(active === 'editor')}" type="button">
          <span class="material-symbols-outlined text-[20px] [@media(max-height:500px)]:text-[18px]">construction</span>
          <span class="font-label-caps text-[10px] uppercase">${hasActiveGame ? 'Editor' : 'Editor'}</span>
        </button>
      </div>
    </nav>
  `;
}

export function renderMainMenu(
  save: SaveData,
  activeModal: 'none' | 'skins' | 'ranks' | 'settings'
): string {
  const completedCount = Object.values(save.levels).filter((l) => l.completed).length;

  return `
    ${renderHeader('Main Menu', 'Bounce Arcade', save)}
    <main class="flex-1 min-h-0 w-full overflow-hidden flex items-center justify-center px-3 sm:px-8 py-2 sm:py-4">
      <div class="w-full max-w-[1040px] h-full max-h-[680px] flex flex-col [@media(max-height:500px)]:grid [@media(max-height:500px)]:grid-cols-12 [@media(max-height:500px)]:gap-4 lg:grid lg:grid-cols-12 lg:gap-8 items-center justify-center gap-3">
        <!-- Left Hero & Interactive Preview Stage -->
        <div class="w-full [@media(max-height:500px)]:col-span-6 lg:col-span-7 flex flex-col items-center justify-center gap-2 sm:gap-3">
          <div class="flex flex-col items-center text-center">
            <div class="inline-flex items-center gap-1.5 bg-tertiary/15 text-tertiary px-3 py-0.5 rounded-full shadow-[0_0_16px_rgba(255,186,39,0.22)] mb-1">
              <span class="material-symbols-outlined text-[13px]">stars</span>
              <span class="font-label-caps text-[10px] sm:text-[11px] tracking-widest uppercase text-tertiary">Revival Edition • 6 Stages</span>
            </div>
            <h1 class="font-display-hero text-[34px] sm:text-[52px] [@media(max-height:500px)]:text-[30px] leading-none tracking-tight uppercase text-on-surface flex items-center drop-shadow-[0_4px_10px_rgba(0,0,0,0.6)]">
              <span>B</span>
              <span class="inline-flex items-center justify-center w-9 h-9 sm:w-13 sm:h-13 [@media(max-height:500px)]:w-8 [@media(max-height:500px)]:h-8 mx-0.5">
                ${heroBallSvg('w-full h-full drop-shadow-[0_2px_8px_rgba(230,57,70,0.65)]', save.settings.skin, false)}
              </span>
              <span>UNCE</span>
            </h1>
          </div>

          <!-- Interactive 2D Game World Preview Window -->
          <div id="menu-preview-stage" class="relative w-full h-36 sm:h-60 [@media(max-height:500px)]:h-36 rounded-[24px] overflow-hidden bg-gradient-to-b from-[#7ec4df] via-[#a8daf0] to-[#c7e9f8] shadow-[0_12px_32px_rgba(0,14,36,0.65)] flex flex-col justify-between cursor-pointer border border-white/20">
            <div class="absolute inset-0 pointer-events-none opacity-85">
              <svg class="absolute top-3 left-5 w-16 sm:w-20 opacity-85" fill="white" viewBox="0 0 64 32">
                <path d="M12 24h40a10 10 0 0 0 0-20 14 14 0 0 0-26-2 10 10 0 0 0-14 22z"></path>
              </svg>
              <svg class="absolute top-6 right-6 w-20 sm:w-24 opacity-75" fill="white" viewBox="0 0 64 32">
                <path d="M10 26h44a8 8 0 0 0 0-16 12 12 0 0 0-22-4 9 9 0 0 0-22 20z"></path>
              </svg>
            </div>
            <div class="absolute top-8 sm:top-12 left-10 w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-gradient-to-tr from-tertiary-container via-tertiary to-tertiary-fixed shadow-[0_0_16px_rgba(255,186,39,0.7)] flex items-center justify-center animate-bounce" style="animation-duration: 2.8s;">
              <div class="w-4 h-4 sm:w-5 sm:h-5 rounded-full bg-[#8ECAE6]/90"></div>
            </div>
            <div class="absolute top-5 right-16 w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-gradient-to-tr from-tertiary-container via-tertiary to-tertiary-fixed shadow-[0_0_14px_rgba(255,186,39,0.6)] flex items-center justify-center animate-bounce" style="animation-duration: 3.4s; animation-delay: 0.4s;">
              <div class="w-3.5 h-3.5 sm:w-4 sm:h-4 rounded-full bg-[#8ECAE6]/90"></div>
            </div>
            <div class="relative z-10 w-full flex-1 flex flex-col items-center justify-end pb-1">
              <div id="menu-ball-sprite" class="w-12 h-12 sm:w-16 sm:h-16 will-change-transform">
                ${heroBallSvg('w-full h-full drop-shadow-[0_8px_14px_rgba(102,9,3,0.45)]', save.settings.skin, false)}
              </div>
              <div id="menu-ball-shadow" class="w-10 h-2.5 bg-on-secondary/35 rounded-full blur-[2px] mt-0.5"></div>
            </div>
            <div class="absolute bottom-7 right-4 flex items-end gap-0.5 z-10 pointer-events-none">
              <div class="w-0 h-0 border-l-[5px] border-l-transparent border-r-[5px] border-r-transparent border-b-[15px] border-b-surface-variant"></div>
              <div class="w-0 h-0 border-l-[5px] border-l-transparent border-r-[5px] border-r-transparent border-b-[15px] border-b-surface-variant"></div>
              <div class="w-0 h-0 border-l-[5px] border-l-transparent border-r-[5px] border-r-transparent border-b-[15px] border-b-surface-variant"></div>
            </div>
            <div class="relative w-full z-10 shrink-0">
              <div class="h-2 w-full opacity-95" style="background-image: repeating-linear-gradient(45deg, #112a4c 0, #112a4c 8px, #ffba27 8px, #ffba27 16px);"></div>
              <div class="h-5 w-full bg-[#9c362d] flex items-center justify-around px-2">
                <div class="w-1/4 h-1.5 bg-[#b54434] rounded-sm opacity-70"></div>
                <div class="w-1/3 h-1.5 bg-[#b54434] rounded-sm opacity-70"></div>
                <div class="w-1/4 h-1.5 bg-[#b54434] rounded-sm opacity-70"></div>
              </div>
            </div>
            <div class="absolute top-2 left-3 px-2 py-0.5 rounded-full bg-surface-container-highest/75 text-[10px] font-label-caps text-on-surface uppercase">Tap to Bounce</div>
          </div>
        </div>

        <!-- Right Controls & Primary CTA Column -->
        <div class="w-full [@media(max-height:500px)]:col-span-6 lg:col-span-5 flex flex-col gap-2.5 sm:gap-3.5 [@media(max-height:500px)]:gap-1.5">
          <div class="flex items-center justify-between gap-2">
            <div class="flex items-center gap-2 bg-surface-container-high/90 px-3 py-1.5 [@media(max-height:500px)]:py-1 rounded-full shadow-[0_4px_12px_rgba(0,0,0,0.35)]">
              <span class="material-symbols-outlined ms-fill text-tertiary text-[18px]">military_tech</span>
              <div class="flex flex-col">
                <span class="font-label-caps text-[9px] uppercase text-on-surface-variant leading-none">High Score</span>
                <span class="font-counter-hud text-[13px] text-tertiary leading-tight">${save.highScore.toLocaleString()} <span class="text-[10px] text-tertiary/70">PTS</span></span>
              </div>
            </div>
            <div class="flex items-center gap-1.5 bg-surface-container-high/90 p-1 rounded-full shadow-[0_4px_12px_rgba(0,0,0,0.35)]">
              <button id="menu-toggle-sfx" aria-label="Toggle Sound Effects" class="w-8 h-8 [@media(max-height:500px)]:w-7 [@media(max-height:500px)]:h-7 rounded-full bg-surface-variant flex items-center justify-center ${
                save.settings.sfx ? 'text-tertiary' : 'text-outline'
              } hover:brightness-110 cursor-pointer" type="button">
                <span class="material-symbols-outlined text-[17px]">${save.settings.sfx ? 'volume_up' : 'volume_off'}</span>
              </button>
              <button id="menu-toggle-vibe" aria-label="Toggle Haptics" class="w-8 h-8 [@media(max-height:500px)]:w-7 [@media(max-height:500px)]:h-7 rounded-full bg-surface-variant flex items-center justify-center ${
                save.settings.haptics ? 'text-tertiary' : 'text-outline'
              } hover:brightness-110 cursor-pointer" type="button">
                <span class="material-symbols-outlined text-[17px]">vibration</span>
              </button>
              <button id="menu-open-settings" aria-label="Settings" class="w-8 h-8 [@media(max-height:500px)]:w-7 [@media(max-height:500px)]:h-7 rounded-full bg-surface-variant flex items-center justify-center text-on-surface hover:text-primary cursor-pointer" type="button">
                <span class="material-symbols-outlined text-[17px]">settings</span>
              </button>
            </div>
          </div>

          <button id="btn-play-arcade" class="tactile-btn-primary group w-full h-12 sm:h-14 [@media(max-height:500px)]:h-10 rounded-full text-white flex items-center justify-center gap-3 cursor-pointer overflow-hidden" type="button">
            <span class="font-headline-md text-[18px] sm:text-[22px] [@media(max-height:500px)]:text-[16px] tracking-wider uppercase drop-shadow-[0_2px_4px_rgba(0,0,0,0.45)]">PLAY ARCADE</span>
            <span class="w-8 h-8 [@media(max-height:500px)]:w-7 [@media(max-height:500px)]:h-7 rounded-full bg-white/20 flex items-center justify-center group-hover:translate-x-0.5 transition-transform">
              <span class="material-symbols-outlined ms-fill text-[22px] [@media(max-height:500px)]:text-[18px]">play_arrow</span>
            </span>
          </button>

          <div class="grid grid-cols-3 gap-2">
            <button id="btn-menu-levels" class="tactile-btn-secondary flex flex-col items-center justify-center p-2.5 sm:p-3 [@media(max-height:500px)]:p-1.5 rounded-[20px] text-center cursor-pointer" type="button">
              <div class="w-8 h-8 sm:w-9 sm:h-9 [@media(max-height:500px)]:w-7 [@media(max-height:500px)]:h-7 rounded-full bg-surface-container-low flex items-center justify-center mb-1 [@media(max-height:500px)]:mb-0.5">
                <span class="material-symbols-outlined text-tertiary text-[19px] [@media(max-height:500px)]:text-[16px]">grid_view</span>
              </div>
              <span class="font-headline-md text-[13px] [@media(max-height:500px)]:text-[12px] uppercase text-on-surface leading-tight">Levels</span>
              <span class="font-counter-hud text-[10px] text-tertiary bg-surface-container-lowest/70 px-2 py-0.5 rounded-full mt-0.5">${completedCount}/${LEVELS.length}</span>
            </button>
            <button id="btn-menu-skins" class="tactile-btn-secondary flex flex-col items-center justify-center p-2.5 sm:p-3 [@media(max-height:500px)]:p-1.5 rounded-[20px] text-center cursor-pointer" type="button">
              <div class="w-8 h-8 sm:w-9 sm:h-9 [@media(max-height:500px)]:w-7 [@media(max-height:500px)]:h-7 rounded-full bg-surface-container-low flex items-center justify-center mb-1 [@media(max-height:500px)]:mb-0.5">
                <span class="material-symbols-outlined text-secondary text-[19px] [@media(max-height:500px)]:text-[16px]">sports_soccer</span>
              </div>
              <span class="font-headline-md text-[13px] [@media(max-height:500px)]:text-[12px] uppercase text-on-surface leading-tight">Skins</span>
              <span class="font-counter-hud text-[10px] text-secondary bg-surface-container-lowest/70 px-2 py-0.5 rounded-full mt-0.5">4 Styles</span>
            </button>
            <button id="btn-menu-ranks" class="tactile-btn-secondary flex flex-col items-center justify-center p-2.5 sm:p-3 [@media(max-height:500px)]:p-1.5 rounded-[20px] text-center cursor-pointer" type="button">
              <div class="w-8 h-8 sm:w-9 sm:h-9 [@media(max-height:500px)]:w-7 [@media(max-height:500px)]:h-7 rounded-full bg-surface-container-low flex items-center justify-center mb-1 [@media(max-height:500px)]:mb-0.5">
                <span class="material-symbols-outlined text-primary text-[19px] [@media(max-height:500px)]:text-[16px]">leaderboard</span>
              </div>
              <span class="font-headline-md text-[13px] [@media(max-height:500px)]:text-[12px] uppercase text-on-surface leading-tight">Ranks</span>
              <span class="font-counter-hud text-[10px] text-primary bg-surface-container-lowest/70 px-2 py-0.5 rounded-full mt-0.5">${getTotalStars(save)}★</span>
            </button>
          </div>

          <!-- Level Editor Launch Banner -->
          <button id="btn-menu-editor" class="flex items-center justify-between px-3 py-2 [@media(max-height:500px)]:py-1.5 rounded-[18px] bg-surface-container/85 border border-white/10 hover:border-tertiary/50 transition-colors cursor-pointer text-left" type="button">
            <div class="flex items-center gap-2 min-w-0">
              <div class="w-7 h-7 rounded-full bg-tertiary/20 flex items-center justify-center text-tertiary shrink-0">
                <span class="material-symbols-outlined text-[16px]">construction</span>
              </div>
              <div class="flex flex-col min-w-0">
                <span class="font-label-caps text-[11px] uppercase text-on-surface leading-tight">Level Editor</span>
                <span class="text-[11px] text-on-surface-variant truncate">Build, test & share stages via ?map= URL</span>
              </div>
            </div>
            <span class="font-counter-hud text-[11px] text-tertiary bg-surface-container-high px-2 py-0.5 rounded-full shrink-0">OPEN</span>
          </button>
        </div>
      </div>
    </main>
    ${renderBottomNav('menu', false)}
    ${activeModal !== 'none' ? renderMenuSubModal(activeModal, save) : ''}
  `;
}

function renderMenuSubModal(mode: 'skins' | 'ranks' | 'settings', save: SaveData): string {
  let body = '';
  let heading = '';

  if (mode === 'skins') {
    heading = 'Ball Skins';
    const stars = getTotalStars(save);
    body = `
      <div class="flex flex-col gap-2 w-full">
        <span class="font-label-caps text-[10px] text-tertiary uppercase">Total Mastery Stars: ${stars}★</span>
        <div class="grid grid-cols-2 gap-2.5 w-full">
          ${SKIN_CATALOG.map((s) => {
            const unlocked = isSkinUnlocked(save, s.id);
            const selected = save.settings.skin === s.id;
            return `
              <button data-pick-skin="${s.id}" ${
              unlocked ? '' : 'disabled'
            } class="flex items-center gap-2.5 p-2.5 rounded-2xl ${
              selected
                ? 'bg-surface-container-highest ring-2 ring-tertiary'
                : unlocked
                ? 'bg-surface-container-low hover:bg-surface-container-high'
                : 'bg-surface-container-lowest/75 opacity-60 cursor-not-allowed'
            } text-left cursor-pointer transition-all" type="button">
                <div class="w-10 h-10 shrink-0">${heroBallSvg('w-10 h-10', s.id, false)}</div>
                <div class="flex flex-col min-w-0">
                  <span class="font-headline-md text-[13px] text-on-surface truncate">${s.name}</span>
                  <span class="text-[10px] ${unlocked ? 'text-on-surface-variant' : 'text-tertiary'} truncate">${
              unlocked ? s.desc : `Requires ${s.requiredStars}★`
            }</span>
                </div>
              </button>
            `;
          }).join('')}
        </div>
      </div>
    `;
  } else if (mode === 'ranks') {
    heading = 'Local Records';
    body = `
      <div class="w-full grid grid-cols-1 sm:grid-cols-2 gap-1.5 max-h-[62dvh] overflow-y-auto pr-1">
        ${LEVELS.map((lvl) => {
          const prog = save.levels[lvl.id];
          return `
            <div class="flex items-center justify-between px-3 py-2 rounded-xl bg-surface-container-low">
              <div class="flex items-center gap-2 min-w-0">
                <span class="font-counter-hud text-[12px] text-tertiary">0${lvl.id}</span>
                <span class="font-body-md text-[12px] text-on-surface truncate">${lvl.title}</span>
              </div>
              <div class="flex items-center gap-1.5 shrink-0">
                <span class="text-[11px] text-tertiary">${'★'.repeat(prog?.stars ?? 0)}${'☆'.repeat(3 - (prog?.stars ?? 0))}</span>
                <span class="font-counter-hud text-[11px] text-on-surface">${(prog?.highScore ?? 0).toLocaleString()}</span>
              </div>
            </div>
          `;
        }).join('')}
      </div>
    `;
  } else {
    heading = 'Arcade Settings';
    body = `
      <div class="w-full flex flex-col gap-2">
        ${[
          { key: 'sfx', label: 'Sound Effects', icon: 'volume_up', on: save.settings.sfx },
          { key: 'music', label: 'Ambient Synth', icon: 'music_note', on: save.settings.music },
          { key: 'haptics', label: 'Touch Haptics', icon: 'vibration', on: save.settings.haptics },
        ]
          .map(
            (item) => `
          <button data-setting-toggle="${item.key}" class="flex items-center justify-between px-3.5 py-2.5 rounded-2xl bg-surface-container-low cursor-pointer" type="button">
            <div class="flex items-center gap-2.5">
              <span class="material-symbols-outlined text-tertiary text-[20px]">${item.icon}</span>
              <span class="font-headline-md text-[14px] text-on-surface">${item.label}</span>
            </div>
            <span class="w-11 h-6 rounded-full p-0.5 flex items-center transition-colors ${
              item.on ? 'bg-aqua-mint justify-end' : 'bg-shell-navy justify-start'
            }">
              <span class="w-5 h-5 rounded-full bg-white shadow"></span>
            </span>
          </button>
        `
          )
          .join('')}
      </div>
    `;
  }

  return `
    <div id="menu-submodal-backdrop" class="fixed inset-0 z-50 bg-shell-navy/80 backdrop-blur-md flex items-center justify-center p-4">
      <div class="w-full max-w-md rounded-[28px] bg-surface-container/95 p-5 modal-arcade-border flex flex-col gap-4">
        <div class="flex items-center justify-between">
          <h2 class="font-headline-md text-[20px] text-on-surface">${heading}</h2>
          <button id="btn-close-submodal" class="w-8 h-8 rounded-full bg-surface-variant flex items-center justify-center text-on-surface hover:text-primary cursor-pointer" type="button">
            <span class="material-symbols-outlined text-[18px]">close</span>
          </button>
        </div>
        ${body}
      </div>
    </div>
  `;
}

export function renderLevelSelect(save: SaveData): string {
  const totalStars = getTotalStars(save);
  const maxStars = LEVELS.length * 3;
  const masteryPct = Math.round((totalStars / maxStars) * 100);
  const activeLvlId = isLevelUnlocked(save, save.selectedLevel) ? save.selectedLevel : 1;
  const activeLevel = LEVELS.find((l) => l.id === activeLvlId) ?? LEVELS[0];

  const reqLabels: Record<number, string> = {
    2: '1 ★ Req',
    3: '3 ★ Req',
    4: '5 ★ Req',
    5: '7 ★ Req',
    6: '10 ★ Req',
  };

  return `
    ${renderHeader('Level Select', 'Bounce Arcade', save, { showBack: true })}
    <main class="flex-1 min-h-0 w-full overflow-hidden flex items-center justify-center px-3 sm:px-6 py-2">
      <div class="w-full max-w-[1100px] h-full max-h-[680px] flex flex-col [@media(max-height:500px)]:grid [@media(max-height:500px)]:grid-cols-12 [@media(max-height:500px)]:gap-3 justify-between gap-2.5 sm:gap-4">
        <div class="w-full [@media(max-height:500px)]:col-span-4 flex flex-col justify-between gap-2.5">
          <div class="rounded-[22px] bg-surface-container-high/90 backdrop-blur-md p-3 sm:p-4 shadow-xl flex flex-col gap-2 border border-white/10">
            <div class="flex items-center justify-between">
              <div class="flex flex-col">
                <span class="font-label-caps text-[10px] text-secondary uppercase tracking-widest">Select Zone</span>
                <h2 class="font-headline-md text-[16px] sm:text-[20px] text-on-surface flex items-center gap-1.5 leading-tight">
                  <span class="w-2.5 h-2.5 rounded-full bg-primary-container shadow-[0_0_8px_rgba(255,83,91,0.8)]"></span>
                  World 1: Brick Corridor
                </h2>
              </div>
            </div>
            <div class="bg-surface-container-lowest/80 rounded-2xl p-2.5 flex flex-col gap-1.5">
              <div class="flex items-center justify-between text-[12px]">
                <div class="flex items-center gap-1 text-tertiary">
                  <span class="material-symbols-outlined ms-fill text-[16px]">stars</span>
                  <span class="font-counter-hud text-[14px] text-tertiary">${totalStars} / ${maxStars}</span>
                  <span class="text-on-surface-variant text-[10px] font-bold">STARS</span>
                </div>
                <div class="flex items-center gap-1">
                  <span class="font-label-caps text-[10px] uppercase text-primary">Mastery</span>
                  <span class="font-counter-hud text-[14px] text-primary">${masteryPct}%</span>
                </div>
              </div>
              <div class="w-full h-2 bg-surface-container-highest rounded-full overflow-hidden">
                <div class="h-full bg-gradient-to-r from-tertiary via-primary to-primary-container rounded-full transition-all duration-500" style="width: ${Math.max(4, masteryPct)}%"></div>
              </div>
            </div>
          </div>

          <button id="btn-launch-selected" data-launch-level="${activeLevel.id}" class="tactile-btn-primary w-full py-2.5 sm:py-3.5 px-4 rounded-full text-white flex items-center justify-between cursor-pointer" type="button">
            <div class="flex items-center gap-2 relative z-10">
              <span class="w-7 h-7 rounded-full bg-white/20 flex items-center justify-center">
                <span class="material-symbols-outlined ms-fill text-[18px]">play_arrow</span>
              </span>
              <span class="font-headline-md text-[14px] sm:text-[17px] whitespace-nowrap">Launch Stage 0${activeLevel.id}</span>
            </div>
            <div class="flex items-center gap-1 text-white/90 text-[12px] font-bold relative z-10 shrink-0">
              <span class="hidden lg:inline">${activeLevel.title}</span>
              <span class="material-symbols-outlined text-[17px]">arrow_forward</span>
            </div>
          </button>
        </div>

        <div class="w-full [@media(max-height:500px)]:col-span-8 flex-1 min-h-0 grid grid-cols-3 gap-2 sm:gap-3 content-center">
          ${LEVELS.map((lvl) => {
            const unlocked = isLevelUnlocked(save, lvl.id);
            const prog = save.levels[lvl.id];
            const isSelected = lvl.id === activeLevel.id;

            if (!unlocked) {
              return `
                <div class="relative flex flex-col justify-between p-2 sm:p-3 rounded-[20px] bg-surface-container-lowest/75 border border-white/5 opacity-65">
                  <div class="flex items-center justify-between w-full">
                    <span class="font-headline-md text-[16px] text-outline">0${lvl.id}</span>
                    <span class="material-symbols-outlined text-outline text-[15px]">lock</span>
                  </div>
                  <div class="w-full h-9 sm:h-14 [@media(max-height:500px)]:h-8 rounded-xl bg-surface-container-low flex items-center justify-center my-1">
                    <span class="material-symbols-outlined text-outline text-[20px]">${lvl.id === 6 ? 'shield' : 'lock'}</span>
                  </div>
                  <span class="font-counter-hud text-[10px] text-center text-outline">${reqLabels[lvl.id] ?? 'Locked'}</span>
                </div>
              `;
            }

            return `
              <button data-select-level="${lvl.id}" class="group relative flex flex-col justify-between p-2 sm:p-3 rounded-[20px] ${
                isSelected
                  ? 'bg-surface-container-highest ring-2 ring-tertiary shadow-[0_0_18px_rgba(255,186,39,0.3)]'
                  : 'bg-surface-container-high/95 border border-white/10 hover:border-primary/40'
              } text-left transition-all active:translate-y-0.5 cursor-pointer" type="button">
                ${
                  isSelected
                    ? `<span class="absolute -top-2 right-2 bg-primary-container text-white text-[9px] font-headline-md px-2 py-0.5 rounded-full shadow uppercase tracking-wider">Active</span>`
                    : ''
                }
                <div class="flex items-center justify-between w-full">
                  <span class="font-headline-md text-[15px] sm:text-[18px] leading-none ${isSelected ? 'text-tertiary' : 'text-on-surface'}">0${lvl.id}</span>
                  <span class="material-symbols-outlined ms-fill text-[15px] ${
                    prog?.completed ? 'text-tertiary' : 'text-aqua-mint'
                  }">${prog?.completed ? 'check_circle' : 'play_circle'}</span>
                </div>
                <div class="relative w-full h-9 sm:h-14 [@media(max-height:500px)]:h-8 rounded-xl overflow-hidden my-1 bg-surface-container-lowest">
                  ${levelPreviewSvg(lvl.id)}
                </div>
                <div class="flex items-center justify-between w-full gap-1">
                  <div class="flex items-center gap-0.5 text-[13px]">
                    ${[1, 2, 3]
                      .map(
                        (s) =>
                          `<span class="material-symbols-outlined ms-fill text-[13px] ${
                            (prog?.stars ?? 0) >= s ? 'text-tertiary' : 'text-surface-container-lowest'
                          }">star</span>`
                      )
                      .join('')}
                  </div>
                  <span class="font-counter-hud text-[10px] text-on-surface-variant truncate">${
                    prog?.highScore ? `${prog.highScore.toLocaleString()}` : lvl.title.split(' ')[0]
                  }</span>
                </div>
              </button>
            `;
          }).join('')}
        </div>
      </div>
    </main>
    ${renderBottomNav('levels', false)}
  `;
}

export function renderActiveGameplayShell(save: SaveData, snap: HudSnapshot): string {
  const hoopPct = snap.totalHoops > 0 ? Math.round((snap.hoopsCollected / snap.totalHoops) * 100) : 100;
  const dashOffset = 100 - hoopPct;

  return `
    ${renderHeader(snap.levelTitle, snap.levelSubtitle, save, { showBack: true, isPlay: true })}
    <main class="flex-1 min-h-0 w-full max-w-[1280px] mx-auto px-2 sm:px-6 py-1.5 sm:py-3 flex flex-col gap-1.5 sm:gap-2.5 overflow-hidden">
      <!-- Floating HUD Pods Row -->
      <div class="shrink-0 w-full flex items-center justify-between gap-2">
        <div class="hud-glass flex items-center gap-2 px-3 py-1 rounded-full shadow-[0_4px_12px_rgba(0,14,36,0.5)]">
          <div id="hud-lives-balls" class="flex items-center -space-x-1">
            ${renderLivesDots(snap.lives, Math.min(3, snap.maxLives))}
          </div>
          <span id="hud-lives-text" class="font-counter-hud text-[14px] sm:text-[16px] text-primary">x${snap.lives}</span>
        </div>

        <div class="hud-glass flex items-center gap-2 px-3 py-1 rounded-full shadow-[0_4px_12px_rgba(0,14,36,0.5)]">
          <div class="relative w-5 h-5 flex items-center justify-center">
            <svg class="w-full h-full -rotate-90" viewBox="0 0 36 36">
              <path class="text-surface-container-low" d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831" fill="none" stroke="currentColor" stroke-width="4.5"></path>
              <path id="hud-hoop-arc" class="text-tertiary" d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831" fill="none" stroke="currentColor" stroke-dasharray="100, 100" stroke-dashoffset="${dashOffset}" stroke-linecap="round" stroke-width="4.5"></path>
            </svg>
            <span class="material-symbols-outlined text-[11px] text-tertiary absolute">adjust</span>
          </div>
          <div class="flex items-baseline gap-1">
            <span id="hud-hoops-count" class="font-counter-hud text-[15px] sm:text-[17px] text-tertiary">${snap.hoopsCollected}</span>
            <span id="hud-hoops-total" class="font-label-caps text-[10px] sm:text-[11px] text-on-surface-variant">/ ${snap.totalHoops} HOOPS</span>
          </div>
        </div>

        <div class="flex items-center gap-1.5 sm:gap-2">
          <span id="hud-dev-badge" class="${
            snap.devModeUsed ? '' : 'hidden'
          } px-2 py-0.5 rounded-full bg-aqua-mint/20 border border-aqua-mint text-aqua-mint font-label-caps text-[10px] uppercase">DEV</span>
          ${
            snap.canReturnToEditor
              ? `<button id="btn-back-editor" class="tactile-btn-secondary px-2.5 py-1 rounded-full text-[10px] font-label-caps uppercase text-tertiary cursor-pointer" type="button">Editor</button>`
              : ''
          }
          <div class="hud-glass flex items-center sm:flex-col sm:items-end gap-1.5 sm:gap-0 px-3 py-1 rounded-2xl shadow-[0_4px_12px_rgba(0,14,36,0.5)]">
            <span class="font-label-caps text-[9px] text-on-surface-variant uppercase">Score</span>
            <span id="hud-score" class="font-counter-hud text-[13px] sm:text-[15px] text-on-surface">${snap.score.toLocaleString()}</span>
          </div>
          <button id="btn-pause" aria-label="Pause Game" class="tactile-btn-secondary w-9 h-9 sm:w-10 sm:h-10 rounded-2xl flex items-center justify-center text-on-surface cursor-pointer" type="button">
            <span class="material-symbols-outlined text-[20px]">pause</span>
          </button>
        </div>
      </div>

      <!-- Canvas Viewport Frame -->
      <div id="canvas-wrapper" class="relative flex-1 min-h-0 w-full rounded-[22px] overflow-hidden bg-surface-container-lowest shadow-[0_12px_36px_rgba(0,0,0,0.6)] border border-white/10">
        <canvas id="game-canvas" class="block w-full h-full"></canvas>
        <div class="absolute top-2.5 right-2.5 flex items-center gap-1.5 bg-surface-container-highest/80 backdrop-blur-md px-2.5 py-0.5 rounded-full pointer-events-none border border-white/10">
          <span class="w-2 h-2 rounded-full bg-aqua-mint"></span>
          <span id="hud-fps" class="font-counter-hud text-[11px] text-on-surface">${snap.fps} FPS</span>
        </div>
        <div id="hud-portal-banner" class="hidden absolute top-2.5 left-1/2 -translate-x-1/2 bg-tertiary/95 text-on-tertiary px-3 py-0.5 rounded-full font-label-caps text-[11px] uppercase shadow-[0_0_16px_rgba(255,186,39,0.7)] pointer-events-none">
          Portal Unlocked!
        </div>
      </div>

      <!-- Telemetry Strip -->
      <div class="shrink-0 w-full flex items-center justify-between px-1 text-on-surface-variant gap-2">
        <div class="flex items-center gap-1.5">
          <span class="material-symbols-outlined text-[15px] text-tertiary">timer</span>
          <span class="font-counter-hud text-[12px] text-on-surface">TIME: <span id="hud-timer">${formatTime(snap.elapsedSec)}</span></span>
        </div>
        <div class="flex items-center gap-2 sm:gap-3">
          <span id="hud-ball-form" class="font-label-caps text-[11px] text-aqua-mint uppercase">FORM: ${snap.form.toUpperCase()}</span>
          <span id="hud-ball-state" class="font-label-caps text-[11px] text-primary uppercase">SIZE: NORMAL</span>
        </div>
        <div class="flex items-center gap-1">
          <span class="material-symbols-outlined text-[15px] text-tertiary">diamond</span>
          <span id="hud-hoops-pct" class="font-counter-hud text-[12px] text-tertiary">${hoopPct}% HOOPS</span>
        </div>
      </div>

      <!-- Tactile Ergonomic On-Screen Touch Controls + Hint -->
      <div class="shrink-0 w-full flex items-center justify-between gap-3 pt-0.5">
        <div class="flex items-center gap-2">
          <button id="ctrl-left" aria-label="Roll Left" class="dpad-btn w-14 h-12 sm:w-16 sm:h-14 [@media(max-height:500px)]:h-11 rounded-2xl flex flex-col items-center justify-center text-on-surface cursor-pointer" type="button">
            <span class="material-symbols-outlined text-[24px] leading-none">arrow_left</span>
            <span class="font-label-caps text-[8px] text-on-surface-variant uppercase">Left</span>
          </button>
          <button id="ctrl-right" aria-label="Roll Right" class="dpad-btn w-14 h-12 sm:w-16 sm:h-14 [@media(max-height:500px)]:h-11 rounded-2xl flex flex-col items-center justify-center text-on-surface cursor-pointer" type="button">
            <span class="material-symbols-outlined text-[24px] leading-none">arrow_right</span>
            <span class="font-label-caps text-[8px] text-on-surface-variant uppercase">Right</span>
          </button>
        </div>

        <div class="hidden [@media(min-width:768px)_and_(min-height:501px)]:flex flex-1 items-center justify-between bg-surface-container/75 rounded-2xl px-3.5 py-2 border border-white/5 min-w-0">
          <div class="flex items-center gap-2 min-w-0">
            <span class="material-symbols-outlined text-tertiary text-[17px] shrink-0">lightbulb</span>
            <p class="text-[13px] text-on-surface-variant truncate">${snap.hint}</p>
          </div>
          <span class="font-label-caps text-[10px] text-outline uppercase ml-3 shrink-0">Arrows/WASD + Space</span>
        </div>

        <div class="flex items-center gap-3">
          <div class="flex flex-col items-center gap-0.5">
            <button id="ctrl-deflate" aria-label="Deflate Ball" class="tactile-btn-secondary w-10 h-10 rounded-full flex items-center justify-center text-tertiary cursor-pointer transition-opacity ${
              snap.isBig ? 'ring-1 ring-tertiary/70' : 'opacity-45'
            }" type="button">
              <span class="material-symbols-outlined text-[18px]">air</span>
            </button>
            <span class="font-label-caps text-[8px] text-on-surface-variant uppercase">Deflate</span>
          </div>
          <button id="ctrl-bounce" aria-label="Bounce or Jump" class="tactile-btn-primary w-16 h-16 sm:w-[70px] sm:h-[70px] [@media(max-height:500px)]:w-14 [@media(max-height:500px)]:h-14 rounded-full text-white flex flex-col items-center justify-center cursor-pointer" type="button">
            <span class="material-symbols-outlined text-[22px] leading-none">keyboard_double_arrow_up</span>
            <span class="font-display-hero text-[10px] leading-tight tracking-wider uppercase">Bounce</span>
          </button>
        </div>
      </div>
    </main>
    <div id="gameplay-modal-host"></div>
  `;
}

export function renderLivesDots(lives: number, maxLives: number): string {
  const count = Math.min(3, maxLives);
  return Array.from({ length: count }, (_, idx) => {
    const active = idx < lives;
    return `
      <span class="w-4 h-4 rounded-full ${
        active
          ? 'bg-gradient-to-br from-primary via-primary-container to-on-primary-container shadow-[0_0_8px_rgba(255,83,91,0.65)]'
          : 'bg-surface-container-low opacity-45'
      } inline-flex items-center justify-center">
        ${active ? '<span class="w-1 h-1 rounded-full bg-white/80 -translate-x-0.5 -translate-y-0.5"></span>' : ''}
      </span>
    `;
  }).join('');
}

export function renderGameplayModal(
  snap: HudSnapshot,
  save: SaveData,
  tab: 'pause' | 'stats'
): string {
  const isGameOver = snap.mode === 'gameover';
  const isClear = snap.mode === 'stageclear';
  const isPaused = snap.mode === 'paused';

  const effectiveTab = isGameOver || isClear ? 'stats' : tab;
  const hoopPct = snap.totalHoops > 0 ? Math.round((snap.hoopsCollected / snap.totalHoops) * 100) : 100;

  let statusTag = 'GAME SUSPENDED';
  let heading = 'Mission Paused';
  let primaryLabel = 'Resume Level';
  let primaryAction = 'resume';

  if (isClear) {
    statusTag = snap.devModeUsed ? 'DEV RUN CLEAR' : 'STAGE CLEAR';
    heading = snap.isCustomStage ? 'Custom Stage Clear!' : `Stage 0${snap.levelId} Complete!`;
    primaryLabel = snap.isCustomStage
      ? 'Replay Stage'
      : snap.levelId < LEVELS.length
      ? 'Play Next'
      : 'Replay Stage';
    primaryAction = !snap.isCustomStage && snap.levelId < LEVELS.length ? 'next' : 'restart';
  } else if (isGameOver) {
    statusTag = 'BALL POPPED';
    heading = 'Game Over';
    primaryLabel = 'Try Again';
    primaryAction = 'restart';
  } else if (effectiveTab === 'stats') {
    statusTag = 'STAGE TELEMETRY';
    heading = 'Level Stats';
  }

  return `
    <div class="fixed inset-0 z-50 bg-shell-navy/82 backdrop-blur-md flex items-center justify-center p-3 sm:p-6">
      <div class="relative w-full max-w-md [@media(max-height:500px)]:max-w-2xl rounded-[28px] bg-surface-container/95 p-4 sm:p-6 modal-arcade-border flex flex-col [@media(max-height:500px)]:grid [@media(max-height:500px)]:grid-cols-12 [@media(max-height:500px)]:gap-4 items-center gap-3">
        <div class="w-full [@media(max-height:500px)]:col-span-5 flex flex-col items-center text-center gap-2">
          ${
            isPaused
              ? `
            <div class="flex items-center gap-1 p-1 bg-surface-container-lowest/90 rounded-full">
              <button data-modal-tab="pause" class="px-3 py-1 rounded-full text-[11px] font-label-caps uppercase cursor-pointer ${
                effectiveTab === 'pause' ? 'bg-surface-variant text-on-surface' : 'text-on-surface-variant'
              }" type="button">Paused</button>
              <button data-modal-tab="stats" class="px-3 py-1 rounded-full text-[11px] font-label-caps uppercase cursor-pointer ${
                effectiveTab === 'stats' ? 'bg-surface-variant text-on-surface' : 'text-on-surface-variant'
              }" type="button">Stage Stats</button>
            </div>
          `
              : ''
          }
          <div class="w-14 h-14 sm:w-16 sm:h-16 rounded-full bg-surface-container-lowest flex items-center justify-center shadow-[0_8px_20px_rgba(0,0,0,0.6)]">
            ${heroBallSvg('w-12 h-12', save.settings.skin, true)}
          </div>
          <div class="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-surface-variant text-primary font-label-caps text-[10px] uppercase tracking-wider">
            <span>${statusTag}</span>
          </div>
          <h2 class="font-headline-lg text-[22px] sm:text-[26px] text-on-surface leading-tight">${heading}</h2>
          <p class="text-[12px] text-on-surface-variant">${snap.levelSubtitle}</p>
          ${
            isClear
              ? `<div class="flex items-center gap-1 text-tertiary mt-0.5">
                  ${[1, 2, 3]
                    .map(
                      (s) =>
                        `<span class="material-symbols-outlined ms-fill text-[22px] ${
                          snap.starsEarned >= s ? 'text-tertiary' : 'text-surface-variant'
                        }">star</span>`
                    )
                    .join('')}
                </div>`
              : ''
          }
        </div>

        <div class="w-full [@media(max-height:500px)]:col-span-7 flex flex-col gap-2.5">
          <div class="w-full bg-surface-container-low rounded-2xl p-3 flex flex-col gap-2">
            <div class="flex items-center justify-between bg-surface-container-lowest/80 px-3 py-2 rounded-xl">
              <div class="flex flex-col">
                <span class="font-label-caps text-[10px] text-outline uppercase">Level Score</span>
                <div class="flex items-baseline gap-1">
                  <span class="font-counter-display text-[22px] text-primary">${snap.score.toLocaleString()}</span>
                  <span class="font-label-caps text-[10px] text-tertiary">PTS</span>
                </div>
              </div>
              <div class="flex flex-col items-end">
                <span class="font-label-caps text-[10px] text-tertiary uppercase">${
                  snap.devModeUsed ? 'DEV RUN' : 'Best Record'
                }</span>
                <span class="font-counter-hud text-[15px] text-on-surface">${snap.bestScore.toLocaleString()}</span>
              </div>
            </div>

            <div class="grid grid-cols-3 gap-1.5">
              <div class="flex flex-col items-center p-2 rounded-xl bg-surface-container-lowest/60">
                <span class="font-label-caps text-[9px] text-outline uppercase">Hoops</span>
                <span class="font-counter-hud text-[14px] text-tertiary">${snap.hoopsCollected}/${snap.totalHoops}</span>
              </div>
              <div class="flex flex-col items-center p-2 rounded-xl bg-surface-container-lowest/60">
                <span class="font-label-caps text-[9px] text-outline uppercase">Elapsed</span>
                <span class="font-counter-hud text-[14px] text-on-surface">${formatTime(snap.elapsedSec)}</span>
              </div>
              <div class="flex flex-col items-center p-2 rounded-xl bg-surface-container-lowest/60">
                <span class="font-label-caps text-[9px] text-outline uppercase">Reserves</span>
                <div class="flex items-center gap-1 mt-1">${renderLivesDots(snap.lives, Math.min(3, snap.maxLives))}</div>
              </div>
            </div>

            <div class="flex flex-col gap-1">
              <div class="flex justify-between text-[10px] font-label-caps">
                <span class="text-on-surface-variant">STAGE OBJECTIVES</span>
                <span class="text-tertiary">${hoopPct}% COMPLETE</span>
              </div>
              <div class="w-full h-2 rounded-full bg-surface-container-lowest overflow-hidden">
                <div class="h-full rounded-full bg-gradient-to-r from-tertiary-container via-tertiary to-primary" style="width: ${hoopPct}%"></div>
              </div>
            </div>
          </div>

          <div class="w-full flex flex-col gap-2">
            <button data-modal-action="${primaryAction}" class="tactile-btn-primary w-full h-11 sm:h-12 rounded-full text-white font-headline-md text-[15px] sm:text-[17px] uppercase tracking-wide flex items-center justify-center gap-2 cursor-pointer" type="button">
              <span class="material-symbols-outlined ms-fill text-[22px]">${primaryAction === 'restart' ? 'replay' : 'play_arrow'}</span>
              <span>${primaryLabel}</span>
            </button>
            <div class="grid grid-cols-2 gap-2">
              <button data-modal-action="${isGameOver ? 'levels' : 'restart'}" class="tactile-btn-secondary h-10 rounded-full text-on-surface font-bold text-[13px] flex items-center justify-center gap-1.5 cursor-pointer" type="button">
                <span class="material-symbols-outlined text-[17px] text-tertiary">${isGameOver ? 'map' : 'replay'}</span>
                <span>${isGameOver ? 'Level Select' : 'Restart'}</span>
              </button>
              <button data-modal-action="exit" class="tactile-btn-secondary h-10 rounded-full text-on-surface font-bold text-[13px] flex items-center justify-center gap-1.5 cursor-pointer" type="button">
                <span class="material-symbols-outlined text-[17px] text-outline">${snap.canReturnToEditor ? 'construction' : 'cottage'}</span>
                <span>${snap.canReturnToEditor ? 'Back' : 'Exit Menu'}</span>
              </button>
            </div>
          </div>

          <div class="w-full flex items-center justify-around bg-surface-container-lowest/65 rounded-full px-3 py-1.5">
            <button data-audio-toggle="sfx" class="flex items-center gap-1 text-[11px] font-label-caps uppercase cursor-pointer ${
              save.settings.sfx ? 'text-tertiary' : 'text-outline opacity-60'
            }" type="button">
              <span class="material-symbols-outlined text-[16px]">${save.settings.sfx ? 'volume_up' : 'volume_off'}</span>
              <span>SFX</span>
            </button>
            <div class="h-3 w-px bg-surface-variant"></div>
            <button data-audio-toggle="music" class="flex items-center gap-1 text-[11px] font-label-caps uppercase cursor-pointer ${
              save.settings.music ? 'text-tertiary' : 'text-outline opacity-60'
            }" type="button">
              <span class="material-symbols-outlined text-[16px]">music_note</span>
              <span>Music</span>
            </button>
            <div class="h-3 w-px bg-surface-variant"></div>
            <button data-audio-toggle="haptics" class="flex items-center gap-1 text-[11px] font-label-caps uppercase cursor-pointer ${
              save.settings.haptics ? 'text-tertiary' : 'text-outline opacity-60'
            }" type="button">
              <span class="material-symbols-outlined text-[16px]">vibration</span>
              <span>Vibe</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  `;
}
