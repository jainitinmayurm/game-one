export type TileKind =
  | 'empty'
  | 'brick'
  | 'platform'
  | 'cracked'
  | 'crumbling'
  | 'spring'
  | 'water'
  | 'spikeUp'
  | 'spikeDown'
  | 'inflator'
  | 'deflator'
  | 'speedLeft'
  | 'speedRight'
  | 'windUp'
  | 'windRight'
  | 'windLeft';

export type MaterialForm = 'rubber' | 'stone' | 'air';

export interface RingEntity {
  id: number;
  x: number;
  y: number;
  orientation: 'vertical' | 'horizontal';
  collected: boolean;
  collectFlash: number;
}

export interface CheckpointEntity {
  id: number;
  x: number;
  y: number;
  activated: boolean;
  pulse: number;
}

export interface PortalEntity {
  x: number;
  y: number;
  width: number;
  height: number;
  unlocked: boolean;
  openProgress: number;
}

export interface TotemEntity {
  id: number;
  x: number;
  y: number;
  form: MaterialForm;
  cooldown: number;
}

export interface SpiderSpec {
  startCol: number;
  startRow: number;
  endCol: number;
  endRow: number;
  speedTilesPerSec: number;
}

export interface SpiderEntity {
  id: number;
  x: number;
  y: number;
  startX: number;
  startY: number;
  endX: number;
  endY: number;
  speed: number;
  progress: number;
  dir: 1 | -1;
  radius: number;
}

export interface SwitchSpec {
  col: number;
  row: number;
  channelId: number;
  kind: 'plate' | 'heavyPlate' | 'wallButton';
  toggle: boolean;
  durationSec: number;
}

export interface SwitchEntity {
  id: number;
  x: number;
  y: number;
  col: number;
  row: number;
  channelId: number;
  kind: 'plate' | 'heavyPlate' | 'wallButton';
  toggle: boolean;
  durationSec: number;
  active: boolean;
  timer: number;
  pressedThisStep: boolean;
}

export interface GateSpec {
  col: number;
  row: number;
  heightTiles: number;
  channelId: number;
}

export interface GateEntity {
  id: number;
  col: number;
  row: number;
  heightTiles: number;
  channelId: number;
  open: boolean;
  openProgress: number;
}

export interface MovingPlatformSpec {
  startCol: number;
  startRow: number;
  endCol: number;
  endRow: number;
  widthTiles: number;
  speedTilesPerSec: number;
  channelId?: number;
}

export interface MovingPlatformEntity {
  id: number;
  x: number;
  y: number;
  prevX: number;
  prevY: number;
  width: number;
  height: number;
  startX: number;
  startY: number;
  endX: number;
  endY: number;
  speed: number;
  progress: number;
  dir: 1 | -1;
  channelId?: number;
  active: boolean;
}

export interface CrumbleTileState {
  key: string;
  col: number;
  row: number;
  phase: 'idle' | 'shaking' | 'broken';
  timer: number;
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  gravity: number;
  life: number;
  maxLife: number;
  color: string;
  size: number;
  shape?: 'circle' | 'rect' | 'line';
}

export interface LevelDefinition {
  id: number;
  title: string;
  subtitle: string;
  hint: string;
  parTimeSec: number;
  targetScore: number;
  themeColor: string;
  map: string[];
  spiders?: SpiderSpec[];
  switches?: SwitchSpec[];
  gates?: GateSpec[];
  movingPlatforms?: MovingPlatformSpec[];
}

export type GameModeState = 'playing' | 'paused' | 'gameover' | 'stageclear';

export interface DevModeState {
  enabled: boolean;
  panelOpen: boolean;
  flyMode: boolean;
  noClip: boolean;
  invincible: boolean;
  jumpMult: number;
  gravityMult: number;
  speedMult: number;
  showDebug: boolean;
  usedInRun: boolean;
}

export interface HudSnapshot {
  levelId: number;
  levelTitle: string;
  levelSubtitle: string;
  hint: string;
  lives: number;
  maxLives: number;
  deaths: number;
  hoopsCollected: number;
  totalHoops: number;
  score: number;
  bestScore: number;
  elapsedSec: number;
  isBig: boolean;
  form: MaterialForm;
  inWater: boolean;
  speedBoostTimer: number;
  combo: number;
  portalUnlocked: boolean;
  portalAngleRad: number;
  portalOffscreen: boolean;
  fps: number;
  mode: GameModeState;
  starsEarned: number;
  devModeUsed: boolean;
  isCustomStage: boolean;
  canReturnToEditor: boolean;
}

export interface InputState {
  left: boolean;
  right: boolean;
  up: boolean;
  down: boolean;
  jumpHeld: boolean;
  jumpJustPressed: boolean;
  jumpJustReleased: boolean;
  deflatePressed: boolean;
}
