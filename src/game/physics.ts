import { audio } from '../audio/sfx';
import { computeStarsEarned, triggerHaptic } from '../state/storage';
import {
  BASE_GRAVITY,
  BIG_RADIUS,
  COYOTE_TIME,
  CRUMBLE_RESPAWN_TIME,
  CRUMBLE_SHAKE_TIME,
  JUMP_BUFFER,
  MATERIAL_PROFILES,
  NORMAL_RADIUS,
  SPEED_PAD_DURATION,
  SPEED_PAD_MULTIPLIER,
  STONE_SMASH_MIN_DROP,
  TILE_SIZE,
  VARIABLE_JUMP_CUT,
  WIND_BASE_ACCEL,
  WIND_RANGE_TILES,
  jumpVelocityForTiles,
} from './constants';
import type {
  CheckpointEntity,
  CrumbleTileState,
  DevModeState,
  GameModeState,
  GateEntity,
  HudSnapshot,
  InputState,
  LevelDefinition,
  MaterialForm,
  MovingPlatformEntity,
  Particle,
  PortalEntity,
  RingEntity,
  SpiderEntity,
  SwitchEntity,
  TileKind,
  TotemEntity,
} from './types';
import { emitBrickShatter, emitBurst, emitSpeedLine } from './vfx';

export interface BallState {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  targetRadius: number;
  isBig: boolean;
  form: MaterialForm;
  rotation: number;
  scaleX: number;
  scaleY: number;
  grounded: boolean;
  groundedPlatformId: number | null;
  inWater: boolean;
  springLaunched: boolean;
  fallPeakY: number;
  coyoteTimer: number;
  jumpBufferTimer: number;
  speedBoostTimer: number;
  speedBoostDir: 1 | -1;
  respawnTimer: number;
  invulnTimer: number;
  trail: Array<{ x: number; y: number; radius: number }>;
}

export interface WindZone {
  x: number;
  y: number;
  width: number;
  height: number;
  dirX: number;
  dirY: number;
}

export interface WorldState {
  level: LevelDefinition;
  isCustomStage: boolean;
  canReturnToEditor: boolean;
  cols: number;
  rows: number;
  width: number;
  height: number;
  tiles: TileKind[][];
  crumbles: Map<string, CrumbleTileState>;
  rings: RingEntity[];
  checkpoints: CheckpointEntity[];
  totems: TotemEntity[];
  spiders: SpiderEntity[];
  switches: SwitchEntity[];
  gates: GateEntity[];
  movingPlatforms: MovingPlatformEntity[];
  windZones: WindZone[];
  portal: PortalEntity;
  spawnX: number;
  spawnY: number;
  respawnX: number;
  respawnY: number;
  respawnBig: boolean;
  respawnForm: MaterialForm;
  ball: BallState;
  particles: Particle[];
  lives: number;
  maxLives: number;
  deaths: number;
  combo: number;
  score: number;
  bestScore: number;
  elapsedSec: number;
  mode: GameModeState;
  cameraX: number;
  cameraY: number;
  viewportWidth: number;
  viewportHeight: number;
  shakeTimer: number;
  shakeIntensity: number;
  starsEarned: number;
  pumpCooldown: number;
  hapticsEnabled: boolean;
  dev: DevModeState;
  onScoreCommit?: (score: number, devUsed: boolean) => void;
  onStageClear?: (snapshot: HudSnapshot) => void;
  onGameOver?: (snapshot: HudSnapshot) => void;
}

export function createDefaultDevState(): DevModeState {
  return {
    enabled: false,
    panelOpen: false,
    flyMode: false,
    noClip: false,
    invincible: false,
    jumpMult: 1.0,
    gravityMult: 1.0,
    speedMult: 1.0,
    showDebug: false,
    usedInRun: false,
  };
}

export function createWorld(
  level: LevelDefinition,
  bestScore: number,
  hapticsEnabled: boolean,
  opts: { isCustomStage?: boolean; canReturnToEditor?: boolean; devState?: DevModeState } = {}
): WorldState {
  const rows = level.map.length;
  const cols = level.map[0]?.length ?? 0;
  const tiles: TileKind[][] = [];
  const crumbles = new Map<string, CrumbleTileState>();
  const rings: RingEntity[] = [];
  const checkpoints: CheckpointEntity[] = [];
  const totems: TotemEntity[] = [];

  let spawnX = TILE_SIZE * 2.5;
  let spawnY = TILE_SIZE * 8.5;
  let portal: PortalEntity = {
    x: (cols - 3) * TILE_SIZE,
    y: (rows - 3) * TILE_SIZE,
    width: TILE_SIZE * 1.1,
    height: TILE_SIZE * 1.5,
    unlocked: false,
    openProgress: 0,
  };

  let ringId = 1;
  let checkpointId = 1;
  let totemId = 1;

  for (let r = 0; r < rows; r++) {
    const rowTiles: TileKind[] = [];
    const line = level.map[r];
    for (let c = 0; c < cols; c++) {
      const ch = line[c] ?? '.';
      const cx = (c + 0.5) * TILE_SIZE;
      const cy = (r + 0.5) * TILE_SIZE;

      switch (ch) {
        case '#':
          rowTiles.push('brick');
          break;
        case '=':
          rowTiles.push('platform');
          break;
        case 'K':
          rowTiles.push('cracked');
          break;
        case 'M':
          rowTiles.push('crumbling');
          crumbles.set(`${c},${r}`, {
            key: `${c},${r}`,
            col: c,
            row: r,
            phase: 'idle',
            timer: 0,
          });
          break;
        case 'B':
          rowTiles.push('spring');
          break;
        case 'W':
          rowTiles.push('water');
          break;
        case '^':
          rowTiles.push('spikeUp');
          break;
        case 'v':
          rowTiles.push('spikeDown');
          break;
        case '+':
          rowTiles.push('inflator');
          break;
        case '-':
          rowTiles.push('deflator');
          break;
        case '<':
          rowTiles.push('speedLeft');
          break;
        case '>':
          rowTiles.push('speedRight');
          break;
        case 'U':
          rowTiles.push('windUp');
          break;
        case 'R':
          rowTiles.push('windRight');
          break;
        case 'L':
          rowTiles.push('windLeft');
          break;
        case 'O':
          rowTiles.push('empty');
          rings.push({
            id: ringId++,
            x: cx,
            y: cy,
            orientation: 'vertical',
            collected: false,
            collectFlash: 0,
          });
          break;
        case 'H':
          rowTiles.push('empty');
          rings.push({
            id: ringId++,
            x: cx,
            y: cy,
            orientation: 'horizontal',
            collected: false,
            collectFlash: 0,
          });
          break;
        case 'C':
          rowTiles.push('empty');
          checkpoints.push({
            id: checkpointId++,
            x: cx,
            y: (r + 1) * TILE_SIZE,
            activated: false,
            pulse: 0,
          });
          break;
        case '1':
        case '2':
        case '3': {
          rowTiles.push('empty');
          const form: MaterialForm = ch === '1' ? 'rubber' : ch === '2' ? 'stone' : 'air';
          totems.push({
            id: totemId++,
            x: cx,
            y: cy,
            form,
            cooldown: 0,
          });
          break;
        }
        case 'S':
          rowTiles.push('empty');
          spawnX = cx;
          spawnY = (r + 1) * TILE_SIZE - NORMAL_RADIUS - 2;
          break;
        case 'E':
          rowTiles.push('empty');
          portal = {
            x: c * TILE_SIZE - 2,
            y: (r - 0.5) * TILE_SIZE,
            width: TILE_SIZE + 4,
            height: TILE_SIZE * 1.5,
            unlocked: false,
            openProgress: 0,
          };
          break;
        default:
          rowTiles.push('empty');
          break;
      }
    }
    tiles.push(rowTiles);
  }

  portal.unlocked = rings.length === 0;

  const spiders: SpiderEntity[] = (level.spiders ?? []).map((s, idx) => ({
    id: idx + 1,
    x: (s.startCol + 0.5) * TILE_SIZE,
    y: (s.startRow + 0.5) * TILE_SIZE,
    startX: (s.startCol + 0.5) * TILE_SIZE,
    startY: (s.startRow + 0.5) * TILE_SIZE,
    endX: (s.endCol + 0.5) * TILE_SIZE,
    endY: (s.endRow + 0.5) * TILE_SIZE,
    speed: s.speedTilesPerSec * TILE_SIZE,
    progress: 0,
    dir: 1,
    radius: 16,
  }));

  const switches: SwitchEntity[] = (level.switches ?? []).map((sw, idx) => ({
    id: idx + 1,
    x: (sw.col + 0.5) * TILE_SIZE,
    y: (sw.row + 1) * TILE_SIZE,
    col: sw.col,
    row: sw.row,
    channelId: sw.channelId,
    kind: sw.kind,
    toggle: sw.toggle,
    durationSec: sw.durationSec,
    active: false,
    timer: 0,
    pressedThisStep: false,
  }));

  const gates: GateEntity[] = (level.gates ?? []).map((g, idx) => ({
    id: idx + 1,
    col: g.col,
    row: g.row,
    heightTiles: g.heightTiles,
    channelId: g.channelId,
    open: false,
    openProgress: 0,
  }));

  const movingPlatforms: MovingPlatformEntity[] = (level.movingPlatforms ?? []).map((mp, idx) => {
    const sx = mp.startCol * TILE_SIZE;
    const sy = mp.startRow * TILE_SIZE;
    return {
      id: idx + 1,
      x: sx,
      y: sy,
      prevX: sx,
      prevY: sy,
      width: mp.widthTiles * TILE_SIZE,
      height: 18,
      startX: sx,
      startY: sy,
      endX: mp.endCol * TILE_SIZE,
      endY: mp.endRow * TILE_SIZE,
      speed: mp.speedTilesPerSec * TILE_SIZE,
      progress: 0,
      dir: 1,
      channelId: mp.channelId,
      active: mp.channelId === undefined,
    };
  });

  const windZones = buildWindZones(tiles, rows, cols);
  const dev = opts.devState ? { ...opts.devState } : createDefaultDevState();
  dev.usedInRun = dev.enabled;

  return {
    level,
    isCustomStage: Boolean(opts.isCustomStage),
    canReturnToEditor: Boolean(opts.canReturnToEditor),
    cols,
    rows,
    width: cols * TILE_SIZE,
    height: rows * TILE_SIZE,
    tiles,
    crumbles,
    rings,
    checkpoints,
    totems,
    spiders,
    switches,
    gates,
    movingPlatforms,
    windZones,
    portal,
    spawnX,
    spawnY,
    respawnX: spawnX,
    respawnY: spawnY,
    respawnBig: false,
    respawnForm: 'rubber',
    ball: {
      x: spawnX,
      y: spawnY,
      vx: 0,
      vy: 0,
      radius: NORMAL_RADIUS,
      targetRadius: NORMAL_RADIUS,
      isBig: false,
      form: 'rubber',
      rotation: 0,
      scaleX: 1,
      scaleY: 1,
      grounded: false,
      groundedPlatformId: null,
      inWater: false,
      springLaunched: false,
      fallPeakY: spawnY,
      coyoteTimer: 0,
      jumpBufferTimer: 0,
      speedBoostTimer: 0,
      speedBoostDir: 1,
      respawnTimer: 0,
      invulnTimer: 0,
      trail: [],
    },
    particles: [],
    lives: 3,
    maxLives: 3,
    deaths: 0,
    combo: 0,
    score: 0,
    bestScore,
    elapsedSec: 0,
    mode: 'playing',
    cameraX: Math.max(0, spawnX - 240),
    cameraY: Math.max(0, spawnY - 220),
    viewportWidth: 800,
    viewportHeight: 450,
    shakeTimer: 0,
    shakeIntensity: 0,
    starsEarned: 0,
    pumpCooldown: 0,
    hapticsEnabled,
    dev,
  };
}

function isOpaqueForWind(kind: TileKind): boolean {
  return (
    kind === 'brick' ||
    kind === 'platform' ||
    kind === 'cracked' ||
    kind === 'inflator' ||
    kind === 'deflator'
  );
}

function buildWindZones(tiles: TileKind[][], rows: number, cols: number): WindZone[] {
  const zones: WindZone[] = [];
  const maxSpan = Math.floor(WIND_RANGE_TILES);
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const k = tiles[r][c];
      if (k === 'windUp') {
        let reach = 0;
        for (let step = 1; step <= maxSpan; step++) {
          if (r - step < 0 || isOpaqueForWind(tiles[r - step][c])) break;
          reach = step;
        }
        if (reach > 0) {
          zones.push({
            x: c * TILE_SIZE + 4,
            y: (r - reach) * TILE_SIZE,
            width: TILE_SIZE - 8,
            height: reach * TILE_SIZE,
            dirX: 0,
            dirY: -1,
          });
        }
      } else if (k === 'windRight') {
        let reach = 0;
        for (let step = 1; step <= maxSpan; step++) {
          if (c + step >= cols || isOpaqueForWind(tiles[r][c + step])) break;
          reach = step;
        }
        if (reach > 0) {
          zones.push({
            x: (c + 1) * TILE_SIZE,
            y: r * TILE_SIZE + 4,
            width: reach * TILE_SIZE,
            height: TILE_SIZE - 8,
            dirX: 1,
            dirY: 0,
          });
        }
      } else if (k === 'windLeft') {
        let reach = 0;
        for (let step = 1; step <= maxSpan; step++) {
          if (c - step < 0 || isOpaqueForWind(tiles[r][c - step])) break;
          reach = step;
        }
        if (reach > 0) {
          zones.push({
            x: (c - reach) * TILE_SIZE,
            y: r * TILE_SIZE + 4,
            width: reach * TILE_SIZE,
            height: TILE_SIZE - 8,
            dirX: -1,
            dirY: 0,
          });
        }
      }
    }
  }
  return zones;
}

function isTileSolid(world: WorldState, col: number, row: number): boolean {
  const kind = world.tiles[row]?.[col];
  if (!kind) return false;
  if (kind === 'crumbling') {
    const cr = world.crumbles.get(`${col},${row}`);
    return cr ? cr.phase !== 'broken' : true;
  }
  return (
    kind === 'brick' ||
    kind === 'platform' ||
    kind === 'cracked' ||
    kind === 'spring' ||
    kind === 'inflator' ||
    kind === 'deflator' ||
    kind === 'speedLeft' ||
    kind === 'speedRight' ||
    kind === 'windUp' ||
    kind === 'windRight' ||
    kind === 'windLeft'
  );
}

export function setBallSize(world: WorldState, big: boolean): void {
  const { ball } = world;
  if (ball.isBig === big) return;
  if (big) {
    const col = Math.floor(ball.x / TILE_SIZE);
    const ceilRow = Math.floor((ball.y - BIG_RADIUS - 2) / TILE_SIZE);
    const floorRow = Math.floor((ball.y + BIG_RADIUS + 2) / TILE_SIZE);
    const ceilBlocked = isTileSolid(world, col, ceilRow);
    const floorBlocked = isTileSolid(world, col, floorRow);
    const shiftUp = BIG_RADIUS - NORMAL_RADIUS + 1;
    const shiftedCeilRow = Math.floor((ball.y - shiftUp - BIG_RADIUS) / TILE_SIZE);
    if (ceilBlocked && floorBlocked) {
      // Narrow 1-tile corridor: prevent clipping through ceiling
      audio.click();
      return;
    }
    ball.isBig = true;
    ball.targetRadius = BIG_RADIUS;
    if (!isTileSolid(world, col, shiftedCeilRow)) {
      ball.y -= shiftUp;
    }
    audio.inflate();
    emitBurst(world.particles, ball.x, ball.y, '#2ec4b6', 14, 150, 5);
  } else {
    ball.isBig = false;
    ball.targetRadius = NORMAL_RADIUS;
    audio.deflate();
    emitBurst(world.particles, ball.x, ball.y, '#ffba27', 12, 130, 4);
  }
  triggerHaptic(world.hapticsEnabled, 20);
}

export function setBallForm(world: WorldState, form: MaterialForm, silent = false): void {
  const { ball } = world;
  if (ball.form === form) return;
  ball.form = form;
  if (!silent) {
    audio.morph(form);
    const color = form === 'stone' ? '#94a3b8' : form === 'air' ? '#8ecae6' : '#ff535b';
    emitBurst(world.particles, ball.x, ball.y, color, 16, 170, 4.5);
    triggerHaptic(world.hapticsEnabled, 18);
  }
}

export function collectAllHoopsDebug(world: WorldState): void {
  for (const r of world.rings) {
    if (!r.collected) {
      r.collected = true;
      r.collectFlash = 1;
      world.score += 500;
    }
  }
  if (!world.portal.unlocked) {
    world.portal.unlocked = true;
    audio.portalOpen();
    emitBurst(
      world.particles,
      world.portal.x + world.portal.width / 2,
      world.portal.y + world.portal.height / 2,
      '#06d6a0',
      22,
      210,
      5
    );
  }
}

function popBall(world: WorldState): void {
  const { ball } = world;
  if (ball.respawnTimer > 0 || ball.invulnTimer > 0 || world.dev.invincible) return;

  audio.pop();
  triggerHaptic(world.hapticsEnabled, [40, 30, 50]);
  emitBurst(world.particles, ball.x, ball.y, '#ff535b', 22, 240, 6);
  emitBurst(world.particles, ball.x, ball.y, '#ffba27', 10, 180, 4);
  world.shakeTimer = 0.16;
  world.shakeIntensity = 7;
  world.lives = Math.max(0, world.lives - 1);
  world.deaths += 1;
  world.combo = 0;
  ball.vx = 0;
  ball.vy = 0;
  ball.speedBoostTimer = 0;
  ball.respawnTimer = 0.68;
}

export function stepWorld(
  world: WorldState,
  input: InputState,
  dt: number,
  viewportWidth: number,
  viewportHeight: number
): void {
  world.viewportWidth = viewportWidth;
  world.viewportHeight = viewportHeight;
  if (world.mode !== 'playing') return;

  const { ball } = world;
  const profile = MATERIAL_PROFILES[ball.form];
  const effGravity = BASE_GRAVITY * profile.gravityMult * world.dev.gravityMult;

  // Update particles
  for (let i = world.particles.length - 1; i >= 0; i--) {
    const p = world.particles[i];
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += p.gravity * dt;
    p.life -= dt;
    if (p.life <= 0) {
      world.particles.splice(i, 1);
    }
  }

  for (const ring of world.rings) {
    if (ring.collectFlash > 0) {
      ring.collectFlash = Math.max(0, ring.collectFlash - dt * 2.5);
    }
  }
  for (const cp of world.checkpoints) {
    if (cp.pulse > 0) cp.pulse = Math.max(0, cp.pulse - dt * 2);
  }
  for (const t of world.totems) {
    if (t.cooldown > 0) t.cooldown = Math.max(0, t.cooldown - dt);
  }
  if (world.portal.unlocked && world.portal.openProgress < 1) {
    world.portal.openProgress = Math.min(1, world.portal.openProgress + dt * 2.2);
  }
  if (world.shakeTimer > 0) world.shakeTimer = Math.max(0, world.shakeTimer - dt);
  if (world.pumpCooldown > 0) world.pumpCooldown = Math.max(0, world.pumpCooldown - dt);

  // Update Crumbling Bricks
  updateCrumblingTiles(world, dt);

  // Update Switches, Gates, Spiders & Moving Platforms
  updateSwitchesAndGates(world, dt);
  updateMovingPlatforms(world, dt);
  updateSpiders(world, dt);

  // Carry ball with grounded moving platform BEFORE collision checks
  if (ball.groundedPlatformId !== null && !world.dev.flyMode && ball.respawnTimer <= 0) {
    const plat = world.movingPlatforms.find((p) => p.id === ball.groundedPlatformId);
    if (plat) {
      ball.x += plat.x - plat.prevX;
      ball.y += plat.y - plat.prevY;
    }
  }

  // Handle respawn countdown
  if (ball.respawnTimer > 0) {
    ball.respawnTimer -= dt;
    if (ball.respawnTimer <= 0) {
      if (world.lives <= 0) {
        world.mode = 'gameover';
        world.onScoreCommit?.(world.score, world.dev.usedInRun);
        world.onGameOver?.(getHudSnapshot(world, 60));
        return;
      }
      ball.x = world.respawnX;
      ball.y = world.respawnY;
      ball.vx = 0;
      ball.vy = 0;
      ball.isBig = world.respawnBig;
      ball.targetRadius = world.respawnBig ? BIG_RADIUS : NORMAL_RADIUS;
      ball.radius = ball.targetRadius;
      ball.form = world.respawnForm;
      ball.fallPeakY = ball.y;
      ball.invulnTimer = 1.1;
      ball.trail = [];
      emitBurst(world.particles, ball.x, ball.y, '#8ecae6', 14, 150, 4);
    }
    updateCamera(world, viewportWidth, viewportHeight, dt);
    return;
  }

  world.elapsedSec += dt;
  if (ball.invulnTimer > 0) ball.invulnTimer = Math.max(0, ball.invulnTimer - dt);

  // Smooth radius interpolation
  if (Math.abs(ball.radius - ball.targetRadius) > 0.25) {
    ball.radius += (ball.targetRadius - ball.radius) * Math.min(1, dt * 14);
  } else {
    ball.radius = ball.targetRadius;
  }

  // Manual Deflate action
  if (input.deflatePressed && ball.isBig) {
    setBallSize(world, false);
  }

  // Speed boost timer
  if (ball.speedBoostTimer > 0) {
    ball.speedBoostTimer = Math.max(0, ball.speedBoostTimer - dt);
    if (Math.random() < 0.65) {
      emitSpeedLine(world.particles, ball.x, ball.y, ball.speedBoostDir);
    }
  }

  // God Mode: Fly Mode
  if (world.dev.flyMode) {
    const flySpeed = 390 * world.dev.speedMult;
    let dx = 0;
    let dy = 0;
    if (input.left) dx -= 1;
    if (input.right) dx += 1;
    if (input.up || input.jumpHeld) dy -= 1;
    if (input.down) dy += 1;
    if (dx !== 0 && dy !== 0) {
      const inv = 1 / Math.SQRT2;
      dx *= inv;
      dy *= inv;
    }
    ball.vx = dx * flySpeed;
    ball.vy = dy * flySpeed;
    ball.grounded = false;
    ball.groundedPlatformId = null;

    if (world.dev.noClip) {
      ball.x = Math.max(ball.radius, Math.min(world.width - ball.radius, ball.x + ball.vx * dt));
      ball.y = Math.max(ball.radius, Math.min(world.height - ball.radius, ball.y + ball.vy * dt));
    } else {
      stepWithSubsteps(world, dt, false, effGravity);
    }

    ball.rotation += (ball.vx / Math.max(12, ball.radius)) * dt;
    ball.trail.unshift({ x: ball.x, y: ball.y, radius: ball.radius });
    if (ball.trail.length > 7) ball.trail.pop();
    checkInteractiveEntities(world);
    updateCamera(world, viewportWidth, viewportHeight, dt);
    return;
  }

  // Water overlap check
  const centerCol = Math.floor(ball.x / TILE_SIZE);
  const centerRow = Math.floor(ball.y / TILE_SIZE);
  const bottomRow = Math.floor((ball.y + ball.radius * 0.55) / TILE_SIZE);
  const centerTile = world.tiles[centerRow]?.[centerCol] ?? 'empty';
  const lowerTile = world.tiles[bottomRow]?.[centerCol] ?? 'empty';
  ball.inWater = centerTile === 'water' || lowerTile === 'water';

  // Horizontal acceleration & max speed
  const speedBoostMult = ball.speedBoostTimer > 0 ? SPEED_PAD_MULTIPLIER : 1.0;
  const maxVx = profile.maxSpeed * world.dev.speedMult * speedBoostMult * (ball.inWater ? 0.8 : 1.0);
  const accel = (ball.grounded ? profile.groundAccel : profile.airAccel) * world.dev.speedMult * speedBoostMult;
  const friction = ball.inWater ? 3.8 : ball.grounded ? 8.5 : 1.5;

  if (input.left && !input.right) {
    ball.vx -= accel * dt;
  } else if (input.right && !input.left) {
    ball.vx += accel * dt;
  } else if (ball.speedBoostTimer <= 0) {
    ball.vx *= Math.max(0, 1 - friction * dt);
    if (Math.abs(ball.vx) < 4) ball.vx = 0;
  }
  ball.vx = Math.max(-maxVx, Math.min(maxVx, ball.vx));

  // Wind Fan forces
  applyWindZones(world, dt);

  // Jump buffering & coyote time
  if (input.jumpJustPressed) {
    ball.jumpBufferTimer = JUMP_BUFFER;
  } else {
    ball.jumpBufferTimer = Math.max(0, ball.jumpBufferTimer - dt);
  }

  if (ball.grounded) {
    ball.coyoteTimer = COYOTE_TIME;
    ball.fallPeakY = ball.y;
  } else {
    ball.coyoteTimer = Math.max(0, ball.coyoteTimer - dt);
    ball.fallPeakY = Math.min(ball.fallPeakY, ball.y);
  }

  // Variable jump height cut on release
  if (input.jumpJustReleased && ball.vy < 0 && !ball.inWater && !ball.springLaunched) {
    ball.vy *= VARIABLE_JUMP_CUT;
  }

  // Gravity & water buoyancy
  if (ball.inWater) {
    ball.springLaunched = false;
    const isBuoyant = ball.form === 'air' || (ball.form === 'rubber' && ball.isBig);
    if (isBuoyant) {
      const buoyMult = ball.form === 'air' ? profile.waterGravityMult : -1.35;
      const submerged = centerTile === 'water' ? 1.0 : 0.45;
      ball.vy += BASE_GRAVITY * buoyMult * submerged * dt;
      ball.vy *= Math.max(0, 1 - 2.2 * dt);
      if (centerTile !== 'water' && (input.jumpJustPressed || input.jumpHeld)) {
        // Shoot cleanly out of water surface onto high ledges
        const launchV = jumpVelocityForTiles(
          (ball.form === 'air' ? profile.waterLaunchTiles : 2.6) * world.dev.jumpMult,
          effGravity
        );
        ball.vy = -launchV;
        ball.jumpBufferTimer = 0;
        audio.bounce(ball.form, ball.isBig);
      }
    } else {
      ball.vy += BASE_GRAVITY * profile.waterGravityMult * world.dev.gravityMult * dt;
      ball.vy *= Math.max(0, 1 - 2.6 * dt);
      if (input.jumpHeld) {
        ball.vy = Math.max(ball.vy - 820 * dt, -profile.waterMaxRise);
      }
    }
  } else {
    ball.vy += effGravity * dt;
  }

  ball.vy = Math.max(-1150, Math.min(980, ball.vy));

  // Execute buffered jump from ground/coyote
  if (ball.jumpBufferTimer > 0 && ball.coyoteTimer > 0 && !ball.inWater) {
    const v0 = jumpVelocityForTiles(profile.jumpTiles * world.dev.jumpMult, effGravity);
    ball.vy = -v0;
    ball.grounded = false;
    ball.groundedPlatformId = null;
    ball.springLaunched = false;
    ball.coyoteTimer = 0;
    ball.jumpBufferTimer = 0;
    ball.scaleX = 0.82;
    ball.scaleY = 1.22;
    audio.bounce(ball.form, ball.isBig);
    triggerHaptic(world.hapticsEnabled, 12);
    emitBurst(world.particles, ball.x, ball.y + ball.radius * 0.7, '#d5e3ff', 5, 80, 3);
  }

  // Dynamic velocity-scaled sub-stepping (max step <= 0.4 * radius)
  stepWithSubsteps(world, dt, input.jumpHeld, effGravity);

  // Rolling spin & squash/stretch recovery
  ball.rotation += (ball.vx / Math.max(12, ball.radius)) * dt;
  ball.scaleX += (1 - ball.scaleX) * Math.min(1, dt * 14);
  ball.scaleY += (1 - ball.scaleY) * Math.min(1, dt * 14);

  // Motion trail
  ball.trail.unshift({ x: ball.x, y: ball.y, radius: ball.radius });
  if (ball.trail.length > 7) {
    ball.trail.pop();
  }

  // Entity & hazard checks
  checkInteractiveEntities(world);

  // Camera follow
  updateCamera(world, viewportWidth, viewportHeight, dt);
}

function stepWithSubsteps(
  world: WorldState,
  dt: number,
  jumpHeld: boolean,
  effGravity: number
): void {
  const { ball } = world;
  const maxSpeed = Math.max(Math.abs(ball.vx), Math.abs(ball.vy));
  const maxDisp = Math.max(2, 0.4 * ball.radius);
  const steps = Math.max(2, Math.min(16, Math.ceil((maxSpeed * dt) / maxDisp)));
  const subDt = dt / steps;

  ball.grounded = false;
  ball.groundedPlatformId = null;

  for (let s = 0; s < steps; s++) {
    ball.x += ball.vx * subDt;
    resolveAllCollisions(world, 'x', jumpHeld, effGravity);

    ball.y += ball.vy * subDt;
    resolveAllCollisions(world, 'y', jumpHeld, effGravity);
  }
}

function applyWindZones(world: WorldState, dt: number): void {
  const { ball } = world;
  const profile = MATERIAL_PROFILES[ball.form];
  if (profile.windMult <= 0) return;

  for (const wz of world.windZones) {
    if (
      ball.x + ball.radius > wz.x &&
      ball.x - ball.radius < wz.x + wz.width &&
      ball.y + ball.radius > wz.y &&
      ball.y - ball.radius < wz.y + wz.height
    ) {
      const accel = WIND_BASE_ACCEL * profile.windMult;
      if (wz.dirX !== 0) {
        ball.vx += wz.dirX * accel * dt;
        ball.vx = Math.max(-420, Math.min(420, ball.vx));
      }
      if (wz.dirY < 0) {
        ball.vy += wz.dirY * (accel * 1.15) * dt;
        ball.vy = Math.max(-440, ball.vy);
      }
    }
  }
}

function updateCrumblingTiles(world: WorldState, dt: number): void {
  const { ball } = world;
  for (const cr of world.crumbles.values()) {
    if (cr.phase === 'shaking') {
      cr.timer -= dt;
      if (cr.timer <= 0) {
        cr.phase = 'broken';
        cr.timer = CRUMBLE_RESPAWN_TIME;
        emitBrickShatter(
          world.particles,
          (cr.col + 0.5) * TILE_SIZE,
          (cr.row + 0.5) * TILE_SIZE,
          '#b54434'
        );
        audio.crumble();
      }
    } else if (cr.phase === 'broken') {
      cr.timer -= dt;
      if (cr.timer <= 0) {
        // Ensure ball is not inside tile before regenerating
        const rx = cr.col * TILE_SIZE;
        const ry = cr.row * TILE_SIZE;
        const overlaps =
          ball.x + ball.radius > rx &&
          ball.x - ball.radius < rx + TILE_SIZE &&
          ball.y + ball.radius > ry &&
          ball.y - ball.radius < ry + TILE_SIZE;
        if (!overlaps) {
          cr.phase = 'idle';
          cr.timer = 0;
        }
      }
    }
  }
}

function updateSwitchesAndGates(world: WorldState, dt: number): void {
  const { ball } = world;
  const profile = MATERIAL_PROFILES[ball.form];

  for (const sw of world.switches) {
    if (!sw.toggle && sw.active && sw.durationSec > 0) {
      sw.timer -= dt;
      if (sw.timer <= 0) {
        sw.active = false;
        sw.timer = 0;
      }
    }

    let touching = false;
    if (sw.kind === 'wallButton') {
      const bx = sw.x;
      const by = sw.y - TILE_SIZE * 0.5;
      const dx = ball.x - bx;
      const dy = ball.y - by;
      touching = dx * dx + dy * dy <= (ball.radius + 16) * (ball.radius + 16);
    } else {
      const px1 = sw.col * TILE_SIZE + 4;
      const px2 = (sw.col + 1) * TILE_SIZE - 4;
      const py = sw.y - 10;
      const weightOk = sw.kind === 'plate' || profile.canDepressHeavyPlate;
      touching =
        weightOk &&
        ball.x + ball.radius * 0.5 >= px1 &&
        ball.x - ball.radius * 0.5 <= px2 &&
        ball.y + ball.radius >= py - 4 &&
        ball.y - ball.radius <= sw.y + 4;
    }

    if (touching && !sw.pressedThisStep) {
      if (sw.toggle) {
        sw.active = !sw.active;
      } else {
        sw.active = true;
        sw.timer = sw.durationSec;
      }
      audio.switchClick(sw.active);
      triggerHaptic(world.hapticsEnabled, 14);
      emitBurst(world.particles, sw.x, sw.y - 10, sw.active ? '#06d6a0' : '#ffb703', 8, 100, 3);
    } else if (touching && !sw.toggle && sw.durationSec > 0) {
      sw.timer = sw.durationSec;
    }
    sw.pressedThisStep = touching;
  }

  for (const gate of world.gates) {
    const openNow = world.switches.some((s) => s.channelId === gate.channelId && s.active);
    gate.open = openNow;
    const target = openNow ? 1 : 0;
    gate.openProgress += (target - gate.openProgress) * Math.min(1, dt * 10);
  }
}

function updateMovingPlatforms(world: WorldState, dt: number): void {
  for (const mp of world.movingPlatforms) {
    mp.prevX = mp.x;
    mp.prevY = mp.y;

    if (mp.channelId !== undefined) {
      mp.active = world.switches.some((s) => s.channelId === mp.channelId && s.active);
    } else {
      mp.active = true;
    }

    if (!mp.active) continue;

    const totalDist = Math.hypot(mp.endX - mp.startX, mp.endY - mp.startY);
    if (totalDist < 1) continue;

    const deltaProg = (mp.speed * dt) / totalDist;
    mp.progress += deltaProg * mp.dir;
    if (mp.progress >= 1) {
      mp.progress = 1;
      mp.dir = -1;
    } else if (mp.progress <= 0) {
      mp.progress = 0;
      mp.dir = 1;
    }

    mp.x = mp.startX + (mp.endX - mp.startX) * mp.progress;
    mp.y = mp.startY + (mp.endY - mp.startY) * mp.progress;
  }
}

function updateSpiders(world: WorldState, dt: number): void {
  for (const sp of world.spiders) {
    const totalDist = Math.hypot(sp.endX - sp.startX, sp.endY - sp.startY);
    if (totalDist < 1) continue;
    const deltaProg = (sp.speed * dt) / totalDist;
    sp.progress += deltaProg * sp.dir;
    if (sp.progress >= 1) {
      sp.progress = 1;
      sp.dir = -1;
    } else if (sp.progress <= 0) {
      sp.progress = 0;
      sp.dir = 1;
    }
    sp.x = sp.startX + (sp.endX - sp.startX) * sp.progress;
    sp.y = sp.startY + (sp.endY - sp.startY) * sp.progress;
  }
}

function resolveAllCollisions(
  world: WorldState,
  axis: 'x' | 'y',
  jumpHeld: boolean,
  effGravity: number
): void {
  const { ball } = world;
  const profile = MATERIAL_PROFILES[ball.form];

  // 1. Tilemap solid blocks
  const minCol = Math.max(0, Math.floor((ball.x - ball.radius - 2) / TILE_SIZE));
  const maxCol = Math.min(world.cols - 1, Math.floor((ball.x + ball.radius + 2) / TILE_SIZE));
  const minRow = Math.max(0, Math.floor((ball.y - ball.radius - 2) / TILE_SIZE));
  const maxRow = Math.min(world.rows - 1, Math.floor((ball.y + ball.radius + 2) / TILE_SIZE));

  for (let r = minRow; r <= maxRow; r++) {
    for (let c = minCol; c <= maxCol; c++) {
      if (!isTileSolid(world, c, r)) continue;
      const kind = world.tiles[r][c];
      const rx = c * TILE_SIZE;
      const ry = r * TILE_SIZE;

      const hit = resolveCircleVsRect(ball, rx, ry, TILE_SIZE, TILE_SIZE, axis);
      if (!hit.collided) continue;

      // Cracked brick smashing for Heavy Stone
      if (kind === 'cracked' && hit.ny < -0.55) {
        const dropDist = ball.y - ball.fallPeakY;
        const impactThresh = jumpVelocityForTiles(1.45, effGravity);
        if (profile.canSmashCracked && (dropDist >= STONE_SMASH_MIN_DROP || hit.impactVy >= impactThresh)) {
          world.tiles[r][c] = 'empty';
          world.score += 150;
          world.shakeTimer = 0.14;
          world.shakeIntensity = 5;
          audio.smash();
          triggerHaptic(world.hapticsEnabled, 28);
          emitBrickShatter(world.particles, rx + TILE_SIZE / 2, ry + TILE_SIZE / 2, '#94a3b8');
          ball.vy = Math.min(220, hit.impactVy * 0.4);
          ball.grounded = false;
          continue;
        }
      }

      // Pumps
      if (kind === 'inflator' && world.pumpCooldown <= 0 && !ball.isBig) {
        setBallSize(world, true);
        world.pumpCooldown = 0.35;
      } else if (kind === 'deflator' && world.pumpCooldown <= 0 && ball.isBig) {
        setBallSize(world, false);
        world.pumpCooldown = 0.35;
      }

      if (hit.ny < -0.55) {
        // Trigger Crumbling platform
        if (kind === 'crumbling') {
          const cr = world.crumbles.get(`${c},${r}`);
          if (cr && cr.phase === 'idle') {
            cr.phase = 'shaking';
            cr.timer = CRUMBLE_SHAKE_TIME;
            audio.crumble();
          }
        }

        // Trigger Speed-Boost Pads
        if (kind === 'speedLeft' || kind === 'speedRight') {
          const dir: 1 | -1 = kind === 'speedRight' ? 1 : -1;
          if (ball.speedBoostTimer <= 1.6 || ball.speedBoostDir !== dir) {
            audio.speedPad();
          }
          ball.speedBoostDir = dir;
          ball.speedBoostTimer = SPEED_PAD_DURATION;
          ball.vx = dir * profile.maxSpeed * SPEED_PAD_MULTIPLIER * world.dev.speedMult;
        }

        handleLandingResponse(world, kind === 'spring', jumpHeld, hit.impactVy, effGravity, ry);
      } else if (hit.ny > 0.55 && hit.preVy < 0) {
        ball.vy = -hit.preVy * 0.2;
      }

      if (Math.abs(hit.nx) > 0.55) {
        if ((hit.nx < 0 && ball.vx > 0) || (hit.nx > 0 && ball.vx < 0)) {
          ball.vx = -ball.vx * 0.22;
        }
      }
    }
  }

  // 2. Closed Laser Gates
  for (const gate of world.gates) {
    if (gate.openProgress > 0.7) continue;
    const gx = gate.col * TILE_SIZE + 10;
    const gy = gate.row * TILE_SIZE;
    const gw = TILE_SIZE - 20;
    const gh = gate.heightTiles * TILE_SIZE * (1 - gate.openProgress);
    if (gh <= 4) continue;
    const hit = resolveCircleVsRect(ball, gx, gy, gw, gh, axis);
    if (hit.collided) {
      if (hit.ny < -0.55) {
        handleLandingResponse(world, false, jumpHeld, hit.impactVy, effGravity, gy);
      } else if (Math.abs(hit.nx) > 0.55) {
        ball.vx = -ball.vx * 0.2;
      }
    }
  }

  // 3. Moving Platforms
  for (const mp of world.movingPlatforms) {
    const hit = resolveCircleVsRect(ball, mp.x, mp.y, mp.width, mp.height, axis);
    if (!hit.collided) continue;
    if (hit.ny < -0.55) {
      ball.groundedPlatformId = mp.id;
      handleLandingResponse(world, false, jumpHeld, hit.impactVy, effGravity, mp.y);
    } else if (hit.ny > 0.55 && hit.preVy < 0) {
      ball.vy = -hit.preVy * 0.2;
    } else if (Math.abs(hit.nx) > 0.55) {
      ball.vx = -ball.vx * 0.22;
    }
  }
}

function resolveCircleVsRect(
  ball: BallState,
  rx: number,
  ry: number,
  rw: number,
  rh: number,
  axis: 'x' | 'y'
): { collided: boolean; nx: number; ny: number; impactVy: number; preVy: number } {
  const closestX = Math.max(rx, Math.min(ball.x, rx + rw));
  const closestY = Math.max(ry, Math.min(ball.y, ry + rh));
  const dx = ball.x - closestX;
  const dy = ball.y - closestY;
  const distSq = dx * dx + dy * dy;

  if (distSq >= ball.radius * ball.radius) {
    return { collided: false, nx: 0, ny: 0, impactVy: 0, preVy: ball.vy };
  }

  const impactVy = Math.max(0, ball.vy);
  const preVy = ball.vy;
  const dist = Math.sqrt(distSq);

  if (dist === 0) {
    if (axis === 'y') {
      if (ball.vy >= 0) {
        ball.y = ry - ball.radius;
        return { collided: true, nx: 0, ny: -1, impactVy, preVy };
      }
      ball.y = ry + rh + ball.radius;
      return { collided: true, nx: 0, ny: 1, impactVy, preVy };
    }
    if (ball.vx >= 0) {
      ball.x = rx - ball.radius;
      return { collided: true, nx: -1, ny: 0, impactVy, preVy };
    }
    ball.x = rx + rw + ball.radius;
    return { collided: true, nx: 1, ny: 0, impactVy, preVy };
  }

  const overlap = ball.radius - dist;
  const nx = dx / dist;
  const ny = dy / dist;
  ball.x += nx * overlap;
  ball.y += ny * overlap;

  return { collided: true, nx, ny, impactVy, preVy };
}

function handleLandingResponse(
  world: WorldState,
  isSpring: boolean,
  jumpHeld: boolean,
  impactVy: number,
  effGravity: number,
  surfaceY: number
): void {
  const { ball } = world;
  const profile = MATERIAL_PROFILES[ball.form];
  ball.grounded = true;

  if (isSpring) {
    const vSpring = jumpVelocityForTiles(profile.springTiles * world.dev.jumpMult, effGravity);
    ball.vy = -vSpring;
    ball.grounded = false;
    ball.groundedPlatformId = null;
    ball.springLaunched = true;
    ball.fallPeakY = ball.y;
    ball.scaleX = 0.72;
    ball.scaleY = 1.32;
    audio.spring();
    triggerHaptic(world.hapticsEnabled, 22);
    emitBurst(world.particles, ball.x, surfaceY, '#38bdf8', 12, 175, 4);
    return;
  }

  if (jumpHeld) {
    // Classic Bounce elastic chain-bounce (~10% boost to 4.2 tiles)
    const vChain = jumpVelocityForTiles(profile.chainJumpTiles * world.dev.jumpMult, effGravity);
    ball.vy = -vChain;
    ball.grounded = false;
    ball.groundedPlatformId = null;
    ball.springLaunched = false;
    ball.fallPeakY = ball.y;
    ball.scaleX = 0.84;
    ball.scaleY = 1.22;
    audio.bounce(ball.form, ball.isBig);
    return;
  }

  ball.springLaunched = false;
  if (impactVy > 190 && profile.restitution > 0.12) {
    ball.vy = -impactVy * profile.restitution;
    ball.scaleX = 1.22;
    ball.scaleY = 0.78;
    audio.land(Math.min(1.5, impactVy / 420), ball.form);
  } else {
    if (impactVy > 220) {
      audio.land(Math.min(1.5, impactVy / 420), ball.form);
      ball.scaleX = 1.15;
      ball.scaleY = 0.85;
    }
    ball.vy = 0;
  }
}

function checkInteractiveEntities(world: WorldState): void {
  checkSpikeHazard(world);
  checkSpiderHazard(world);
  checkTotems(world);
  checkRingCollection(world);
  checkCheckpoints(world);
  checkPortal(world);
}

function checkSpikeHazard(world: WorldState): void {
  const { ball } = world;
  if (ball.invulnTimer > 0 || ball.respawnTimer > 0 || world.dev.invincible) return;

  const minCol = Math.max(0, Math.floor((ball.x - ball.radius) / TILE_SIZE));
  const maxCol = Math.min(world.cols - 1, Math.floor((ball.x + ball.radius) / TILE_SIZE));
  const minRow = Math.max(0, Math.floor((ball.y - ball.radius) / TILE_SIZE));
  const maxRow = Math.min(world.rows - 1, Math.floor((ball.y + ball.radius) / TILE_SIZE));

  for (let r = minRow; r <= maxRow; r++) {
    for (let c = minCol; c <= maxCol; c++) {
      const kind = world.tiles[r][c];
      if (kind !== 'spikeUp' && kind !== 'spikeDown') continue;

      const rx = c * TILE_SIZE;
      const ry = r * TILE_SIZE;
      const hx1 = rx + 8;
      const hx2 = rx + TILE_SIZE - 8;
      const hy1 = kind === 'spikeUp' ? ry + 18 : ry + 2;
      const hy2 = kind === 'spikeUp' ? ry + TILE_SIZE - 2 : ry + TILE_SIZE - 18;

      const cx = Math.max(hx1, Math.min(ball.x, hx2));
      const cy = Math.max(hy1, Math.min(ball.y, hy2));
      const dx = ball.x - cx;
      const dy = ball.y - cy;
      if (dx * dx + dy * dy < (ball.radius - 2) * (ball.radius - 2)) {
        popBall(world);
        return;
      }
    }
  }
}

function checkSpiderHazard(world: WorldState): void {
  const { ball } = world;
  if (ball.invulnTimer > 0 || ball.respawnTimer > 0 || world.dev.invincible) return;

  for (const sp of world.spiders) {
    const dx = ball.x - sp.x;
    const dy = ball.y - sp.y;
    const minD = ball.radius + sp.radius - 3;
    if (dx * dx + dy * dy < minD * minD) {
      popBall(world);
      return;
    }
  }
}

function checkTotems(world: WorldState): void {
  const { ball } = world;
  for (const t of world.totems) {
    if (t.cooldown > 0) continue;
    const dx = ball.x - t.x;
    const dy = ball.y - t.y;
    const hitR = ball.radius + 16;
    if (dx * dx + dy * dy <= hitR * hitR) {
      if (ball.form !== t.form) {
        setBallForm(world, t.form);
      }
      t.cooldown = 0.6;
    }
  }
}

function checkRingCollection(world: WorldState): void {
  const { ball } = world;
  let collectedNow = false;

  for (const ring of world.rings) {
    if (ring.collected) continue;
    const dx = ball.x - ring.x;
    const dy = ball.y - ring.y;
    const hitRadius = ball.radius + 21;
    if (dx * dx + dy * dy <= hitRadius * hitRadius) {
      ring.collected = true;
      ring.collectFlash = 1;
      world.combo += 1;
      const mult = Math.min(4, 1 + (world.combo - 1) * 0.25);
      world.score += Math.round(500 * mult);
      collectedNow = true;
      audio.ring(world.combo);
      triggerHaptic(world.hapticsEnabled, 16);
      emitBurst(world.particles, ring.x, ring.y, '#ffba27', 16, 185, 4.5);
    }
  }

  if (collectedNow && !world.portal.unlocked) {
    const allCollected = world.rings.every((r) => r.collected);
    if (allCollected) {
      world.portal.unlocked = true;
      world.score += 500;
      audio.portalOpen();
      emitBurst(
        world.particles,
        world.portal.x + world.portal.width / 2,
        world.portal.y + world.portal.height / 2,
        '#06d6a0',
        22,
        210,
        5
      );
    }
  }
}

function checkCheckpoints(world: WorldState): void {
  const { ball } = world;
  for (const cp of world.checkpoints) {
    if (cp.activated) continue;
    const dx = Math.abs(ball.x - cp.x);
    const dy = Math.abs(ball.y - (cp.y - TILE_SIZE * 0.6));
    if (dx < ball.radius + 18 && dy < ball.radius + 28) {
      cp.activated = true;
      cp.pulse = 1;
      world.respawnX = cp.x;
      world.respawnY = cp.y - ball.radius - 4;
      world.respawnBig = ball.isBig;
      world.respawnForm = ball.form;
      world.score += 250;
      audio.checkpoint();
      triggerHaptic(world.hapticsEnabled, 18);
      emitBurst(world.particles, cp.x, cp.y - 36, '#ff535b', 12, 130, 4);
    }
  }
}

function checkPortal(world: WorldState): void {
  if (!world.portal.unlocked || world.mode !== 'playing') return;
  const { ball, portal } = world;
  const px = portal.x + portal.width / 2;
  const py = portal.y + portal.height / 2;
  const dx = Math.abs(ball.x - px);
  const dy = Math.abs(ball.y - py);

  if (dx < portal.width * 0.45 + ball.radius * 0.5 && dy < portal.height * 0.45 + ball.radius * 0.5) {
    const timeBonus = Math.max(0, Math.round((world.level.parTimeSec - world.elapsedSec) * 45));
    const lifeBonus = world.lives * 500;
    world.score += 1000 + timeBonus + lifeBonus;

    world.starsEarned = computeStarsEarned(
      world.elapsedSec,
      world.level.parTimeSec,
      world.deaths
    );
    world.bestScore = Math.max(world.bestScore, world.score);
    world.mode = 'stageclear';

    audio.stageClear();
    triggerHaptic(world.hapticsEnabled, [25, 35, 45]);
    emitBurst(world.particles, px, py, '#ffba27', 28, 250, 5);
    world.onStageClear?.(getHudSnapshot(world, 60));
  }
}

function updateCamera(world: WorldState, vw: number, vh: number, dt: number): void {
  // Smooth deadzone follow clamped to stage bounds
  const camCenterX = world.cameraX + vw * 0.5;
  const deadX = vw * 0.1;
  let targetCamX = world.cameraX;
  if (world.ball.x > camCenterX + deadX) {
    targetCamX = world.ball.x - (vw * 0.5 + deadX);
  } else if (world.ball.x < camCenterX - deadX) {
    targetCamX = world.ball.x - (vw * 0.5 - deadX);
  }
  const maxCamX = Math.max(0, world.width - vw);
  targetCamX = Math.max(0, Math.min(maxCamX, targetCamX));

  const camCenterY = world.cameraY + vh * 0.5;
  const deadY = vh * 0.12;
  let targetCamY = world.cameraY;
  if (world.ball.y > camCenterY + deadY) {
    targetCamY = world.ball.y - (vh * 0.5 + deadY);
  } else if (world.ball.y < camCenterY - deadY) {
    targetCamY = world.ball.y - (vh * 0.5 - deadY);
  }
  const maxCamY = Math.max(0, world.height - vh);
  targetCamY = Math.max(0, Math.min(maxCamY, targetCamY));

  const lerp = Math.min(1, dt * 8.5);
  world.cameraX += (targetCamX - world.cameraX) * lerp;
  world.cameraY += (targetCamY - world.cameraY) * lerp;
}

export function getHudSnapshot(world: WorldState, fps: number): HudSnapshot {
  const hoopsCollected = world.rings.filter((r) => r.collected).length;
  const px = world.portal.x + world.portal.width / 2;
  const py = world.portal.y + world.portal.height / 2;
  const camCenterX = world.cameraX + world.viewportWidth * 0.5;
  const camCenterY = world.cameraY + world.viewportHeight * 0.5;
  const portalOffscreen =
    px < world.cameraX ||
    px > world.cameraX + world.viewportWidth ||
    py < world.cameraY ||
    py > world.cameraY + world.viewportHeight;
  const portalAngleRad = Math.atan2(py - camCenterY, px - camCenterX);

  return {
    levelId: world.level.id,
    levelTitle: world.level.title,
    levelSubtitle: world.level.subtitle,
    hint: world.level.hint,
    lives: world.lives,
    maxLives: world.maxLives,
    deaths: world.deaths,
    hoopsCollected,
    totalHoops: world.rings.length,
    score: world.score,
    bestScore: Math.max(world.bestScore, world.score),
    elapsedSec: world.elapsedSec,
    isBig: world.ball.isBig,
    form: world.ball.form,
    inWater: world.ball.inWater,
    speedBoostTimer: world.ball.speedBoostTimer,
    combo: world.combo,
    portalUnlocked: world.portal.unlocked,
    portalAngleRad,
    portalOffscreen,
    fps,
    mode: world.mode,
    starsEarned: world.starsEarned,
    devModeUsed: world.dev.usedInRun,
    isCustomStage: world.isCustomStage,
    canReturnToEditor: world.canReturnToEditor,
  };
}
