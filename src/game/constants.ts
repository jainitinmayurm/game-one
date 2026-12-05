import type { MaterialForm } from './types';

export const TILE_SIZE = 44;
export const BASE_GRAVITY = 1200;
export const FIXED_DT = 1 / 60;
export const MAX_FRAME_DT = 0.05;

export const NORMAL_RADIUS = 15;
export const BIG_RADIUS = 23;

export const COYOTE_TIME = 0.1; // 100ms
export const JUMP_BUFFER = 0.12; // 120ms
export const VARIABLE_JUMP_CUT = 0.55;

export const CRUMBLE_SHAKE_TIME = 0.45;
export const CRUMBLE_RESPAWN_TIME = 3.5;

export const SPEED_PAD_MULTIPLIER = 1.6;
export const SPEED_PAD_DURATION = 2.0;

export const WIND_RANGE_TILES = 4.5;
export const WIND_BASE_ACCEL = 1550;

export const STONE_SMASH_MIN_DROP = 1.5 * TILE_SIZE;

export interface MaterialProfile {
  id: MaterialForm;
  label: string;
  gravityMult: number;
  jumpTiles: number;
  chainJumpTiles: number;
  springTiles: number;
  restitution: number;
  maxSpeed: number;
  groundAccel: number;
  airAccel: number;
  windMult: number;
  waterGravityMult: number;
  waterMaxRise: number;
  waterLaunchTiles: number;
  canSmashCracked: boolean;
  canDepressHeavyPlate: boolean;
}

export const MATERIAL_PROFILES: Record<MaterialForm, MaterialProfile> = {
  rubber: {
    id: 'rubber',
    label: 'RUBBER',
    gravityMult: 1.0,
    jumpTiles: 3.8,
    chainJumpTiles: 4.2,
    springTiles: 6.5,
    restitution: 0.34,
    maxSpeed: 295,
    groundAccel: 1800,
    airAccel: 1220,
    windMult: 1.0,
    waterGravityMult: 0.3,
    waterMaxRise: 260,
    waterLaunchTiles: 2.2,
    canSmashCracked: false,
    canDepressHeavyPlate: false,
  },
  stone: {
    id: 'stone',
    label: 'STONE',
    gravityMult: 1.35,
    jumpTiles: 2.4,
    chainJumpTiles: 2.65,
    springTiles: 3.8,
    restitution: 0.1,
    maxSpeed: 245,
    groundAccel: 1550,
    airAccel: 950,
    windMult: 0.0,
    waterGravityMult: 1.1,
    waterMaxRise: 165,
    waterLaunchTiles: 1.2,
    canSmashCracked: true,
    canDepressHeavyPlate: true,
  },
  air: {
    id: 'air',
    label: 'AIR',
    gravityMult: 0.62,
    jumpTiles: 4.4,
    chainJumpTiles: 4.85,
    springTiles: 6.5,
    restitution: 0.48,
    maxSpeed: 315,
    groundAccel: 1680,
    airAccel: 1320,
    windMult: 1.85,
    waterGravityMult: -1.9,
    waterMaxRise: 580,
    waterLaunchTiles: 4.6,
    canSmashCracked: false,
    canDepressHeavyPlate: false,
  },
};

/**
 * Computes exact upward launch speed needed to reach `tiles * TILE_SIZE` under `gravity`.
 */
export function jumpVelocityForTiles(tiles: number, gravity: number): number {
  return Math.sqrt(Math.max(0, 2 * gravity * (tiles * TILE_SIZE)));
}
