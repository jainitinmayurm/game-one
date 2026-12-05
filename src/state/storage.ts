export type BallSkinId = 'classic' | 'neon' | 'retro' | 'golden';

export interface SkinMeta {
  id: BallSkinId;
  name: string;
  desc: string;
  requiredStars: number;
}

export const SKIN_CATALOG: SkinMeta[] = [
  { id: 'classic', name: 'Classic Crimson', desc: 'Original Nokia Red', requiredStars: 0 },
  { id: 'neon', name: 'Neon Grid', desc: 'Electric Cyber Pulse', requiredStars: 3 },
  { id: 'retro', name: 'Retro 16-Bit', desc: 'Pixel Arcade Stripe', requiredStars: 8 },
  { id: 'golden', name: 'Golden Orb', desc: 'Mastery Trophy Glow', requiredStars: 14 },
];

export interface LevelProgress {
  highScore: number;
  bestTimeSec: number | null;
  stars: number; // 0..3
  completed: boolean;
}

export interface GameSettings {
  sfx: boolean;
  music: boolean;
  haptics: boolean;
  skin: BallSkinId;
}

export interface SaveData {
  highScore: number;
  totalPoints: number;
  selectedLevel: number;
  allUnlocked: boolean;
  levels: Record<number, LevelProgress>;
  settings: GameSettings;
}

const STORAGE_KEY = 'bounce_retro_revival_save_v2';

const DEFAULT_SAVE: SaveData = {
  highScore: 0,
  totalPoints: 0,
  selectedLevel: 1,
  allUnlocked: false,
  levels: {
    1: { highScore: 0, bestTimeSec: null, stars: 0, completed: false },
    2: { highScore: 0, bestTimeSec: null, stars: 0, completed: false },
    3: { highScore: 0, bestTimeSec: null, stars: 0, completed: false },
    4: { highScore: 0, bestTimeSec: null, stars: 0, completed: false },
    5: { highScore: 0, bestTimeSec: null, stars: 0, completed: false },
    6: { highScore: 0, bestTimeSec: null, stars: 0, completed: false },
  },
  settings: {
    sfx: true,
    music: true,
    haptics: true,
    skin: 'classic',
  },
};

export function loadSaveData(): SaveData {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return structuredClone(DEFAULT_SAVE);
    const parsed = JSON.parse(raw) as Partial<SaveData>;
    const rawSkin = parsed.settings?.skin as string | undefined;
    const validSkin: BallSkinId =
      rawSkin === 'classic' || rawSkin === 'neon' || rawSkin === 'retro' || rawSkin === 'golden'
        ? rawSkin
        : 'classic';
    return {
      highScore: typeof parsed.highScore === 'number' ? parsed.highScore : 0,
      totalPoints: typeof parsed.totalPoints === 'number' ? parsed.totalPoints : 0,
      selectedLevel: typeof parsed.selectedLevel === 'number' ? parsed.selectedLevel : 1,
      allUnlocked: Boolean(parsed.allUnlocked),
      levels: {
        ...DEFAULT_SAVE.levels,
        ...(parsed.levels ?? {}),
      },
      settings: {
        sfx: parsed.settings?.sfx ?? true,
        music: parsed.settings?.music ?? true,
        haptics: parsed.settings?.haptics ?? true,
        skin: validSkin,
      },
    };
  } catch {
    return structuredClone(DEFAULT_SAVE);
  }
}

export function writeSaveData(data: SaveData): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Ignore storage quota errors
  }
}

export function getTotalStars(data: SaveData): number {
  return Object.values(data.levels).reduce((acc, lvl) => acc + (lvl.stars || 0), 0);
}

export function isSkinUnlocked(data: SaveData, skinId: BallSkinId): boolean {
  if (data.allUnlocked) return true;
  const meta = SKIN_CATALOG.find((s) => s.id === skinId);
  if (!meta) return false;
  return getTotalStars(data) >= meta.requiredStars;
}

export function isLevelUnlocked(data: SaveData, levelId: number): boolean {
  if (data.allUnlocked) return true;
  if (levelId <= 1) return true;
  const prevCompleted = data.levels[levelId - 1]?.completed ?? false;
  if (prevCompleted) return true;
  // Also allow star-based unlocks for smooth progression
  const stars = getTotalStars(data);
  if (levelId === 2) return stars >= 1;
  if (levelId === 3) return stars >= 3;
  if (levelId === 4) return stars >= 5;
  if (levelId === 5) return stars >= 7;
  if (levelId === 6) return stars >= 10;
  return false;
}

export function computeStarsEarned(
  elapsedSec: number,
  parTimeSec: number,
  deaths: number
): number {
  if (elapsedSec <= parTimeSec && deaths === 0) return 3;
  if (elapsedSec <= parTimeSec || deaths <= 1) return 2;
  return 1;
}

export function recordLevelCompletion(
  data: SaveData,
  levelId: number,
  score: number,
  timeSec: number,
  stars: number,
  devModeUsed: boolean
): SaveData {
  if (devModeUsed) {
    // Score integrity: DEV runs do not overwrite legitimate records
    return {
      ...data,
      selectedLevel: Math.min(6, levelId + 1),
    };
  }

  const prev = data.levels[levelId] ?? {
    highScore: 0,
    bestTimeSec: null,
    stars: 0,
    completed: false,
  };
  const updatedLevel: LevelProgress = {
    highScore: Math.max(prev.highScore, score),
    bestTimeSec: prev.bestTimeSec === null ? timeSec : Math.min(prev.bestTimeSec, timeSec),
    stars: Math.max(prev.stars, stars),
    completed: true,
  };
  const nextLevels = { ...data.levels, [levelId]: updatedLevel };
  const aggregateBest = Object.values(nextLevels).reduce((sum, l) => sum + l.highScore, 0);
  const next: SaveData = {
    ...data,
    highScore: Math.max(data.highScore, aggregateBest, score),
    totalPoints: data.totalPoints + score,
    selectedLevel: Math.min(6, levelId + 1),
    levels: nextLevels,
  };
  writeSaveData(next);
  return next;
}

export function recordHighScoreOnly(
  data: SaveData,
  levelId: number,
  score: number,
  devModeUsed: boolean
): SaveData {
  if (devModeUsed) return data;
  const prev = data.levels[levelId] ?? {
    highScore: 0,
    bestTimeSec: null,
    stars: 0,
    completed: false,
  };
  const nextLevels = {
    ...data.levels,
    [levelId]: { ...prev, highScore: Math.max(prev.highScore, score) },
  };
  const next: SaveData = {
    ...data,
    highScore: Math.max(data.highScore, score),
    levels: nextLevels,
  };
  writeSaveData(next);
  return next;
}

export function unlockAllProgress(data: SaveData): SaveData {
  const nextLevels: Record<number, LevelProgress> = { ...data.levels };
  for (let id = 1; id <= 6; id++) {
    const prev = nextLevels[id] ?? { highScore: 0, bestTimeSec: null, stars: 0, completed: false };
    nextLevels[id] = {
      ...prev,
      completed: true,
      stars: Math.max(prev.stars, 3),
    };
  }
  const next: SaveData = {
    ...data,
    allUnlocked: true,
    levels: nextLevels,
  };
  writeSaveData(next);
  return next;
}

export function triggerHaptic(enabled: boolean, pattern: number | number[] = 18): void {
  if (!enabled) return;
  if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
    try {
      navigator.vibrate(pattern);
    } catch {
      // Ignore on unsupported browsers
    }
  }
}
