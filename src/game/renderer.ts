import type { BallSkinId } from '../state/storage';
import { TILE_SIZE } from './constants';
import type { WorldState } from './physics';
import type { MaterialForm, SpiderEntity, TotemEntity } from './types';

interface SkinPalette {
  highlight: string;
  mid: string;
  shadow: string;
  glow: string;
  stripe: string;
}

const SKIN_PALETTES: Record<BallSkinId, SkinPalette> = {
  classic: {
    highlight: '#ff535b',
    mid: '#e63946',
    shadow: '#590d15',
    glow: 'rgba(255, 83, 91, 0.55)',
    stripe: 'rgba(255, 255, 255, 0.24)',
  },
  neon: {
    highlight: '#90e0ef',
    mid: '#06d6a0',
    shadow: '#023047',
    glow: 'rgba(6, 214, 160, 0.65)',
    stripe: 'rgba(255, 186, 39, 0.55)',
  },
  retro: {
    highlight: '#ff9a89',
    mid: '#bb152c',
    shadow: '#410007',
    glow: 'rgba(255, 180, 167, 0.5)',
    stripe: 'rgba(255, 222, 169, 0.65)',
  },
  golden: {
    highlight: '#fff3b0',
    mid: '#ffb703',
    shadow: '#7c3a00',
    glow: 'rgba(255, 186, 39, 0.72)',
    stripe: 'rgba(255, 255, 255, 0.55)',
  },
};

export function renderWorld(
  ctx: CanvasRenderingContext2D,
  world: WorldState,
  width: number,
  height: number,
  timeSec: number,
  skin: BallSkinId
): void {
  ctx.save();

  // 1. Multi-layer parallax backdrop matching Stitch theme
  const skyGrad = ctx.createLinearGradient(0, 0, 0, height);
  skyGrad.addColorStop(0, '#021f45');
  skyGrad.addColorStop(0.55, '#052e5e');
  skyGrad.addColorStop(1, '#000e24');
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, width, height);

  // Far parallax shimmer dots
  const dotStep = 24;
  const offsetX = -(world.cameraX * 0.18) % dotStep;
  const offsetY = -(world.cameraY * 0.18) % dotStep;
  ctx.fillStyle = 'rgba(142, 202, 230, 0.13)';
  for (let x = offsetX; x < width; x += dotStep) {
    for (let y = offsetY; y < height; y += dotStep) {
      ctx.fillRect(x, y, 1.5, 1.5);
    }
  }

  // Far skyline silhouettes
  ctx.fillStyle = 'rgba(11, 31, 61, 0.55)';
  const farSpan = 180;
  const farStart = Math.floor((world.cameraX * 0.2) / farSpan) * farSpan;
  for (let fx = farStart; fx < world.cameraX * 0.2 + width + farSpan; fx += farSpan) {
    const sx = fx - world.cameraX * 0.2;
    const h = 80 + ((Math.abs(Math.floor(fx)) * 37) % 70);
    ctx.fillRect(sx, height - h, 52, h);
    ctx.fillRect(sx + 70, height - h * 0.72, 38, h * 0.72);
  }

  // Mid-layer parallax brick arches
  ctx.fillStyle = 'rgba(17, 42, 76, 0.45)';
  const archSpacing = 220;
  const archStart = Math.floor((world.cameraX * 0.38) / archSpacing) * archSpacing;
  for (let ax = archStart; ax < world.cameraX * 0.38 + width + archSpacing; ax += archSpacing) {
    const sx = ax - world.cameraX * 0.38;
    ctx.fillRect(sx, height * 0.26, 36, height * 0.74);
    ctx.fillRect(sx + 110, height * 0.26, 36, height * 0.74);
    ctx.beginPath();
    ctx.arc(sx + 73, height * 0.26, 73, Math.PI, 0);
    ctx.lineWidth = 22;
    ctx.strokeStyle = 'rgba(17, 42, 76, 0.45)';
    ctx.stroke();
  }

  // Camera + Shake
  let shakeX = 0;
  let shakeY = 0;
  if (world.shakeTimer > 0) {
    shakeX = (Math.random() - 0.5) * 2 * world.shakeIntensity;
    shakeY = (Math.random() - 0.5) * 2 * world.shakeIntensity;
  }

  ctx.translate(-Math.round(world.cameraX) + shakeX, -Math.round(world.cameraY) + shakeY);

  const startCol = Math.max(0, Math.floor(world.cameraX / TILE_SIZE) - 1);
  const endCol = Math.min(world.cols - 1, Math.ceil((world.cameraX + width) / TILE_SIZE) + 1);
  const startRow = Math.max(0, Math.floor(world.cameraY / TILE_SIZE) - 1);
  const endRow = Math.min(world.rows - 1, Math.ceil((world.cameraY + height) / TILE_SIZE) + 1);

  // 2. Wind Fan Airstream Zones (behind tiles/ball)
  drawWindZones(ctx, world, timeSec);

  // 3. Water Pools
  for (let r = startRow; r <= endRow; r++) {
    for (let c = startCol; c <= endCol; c++) {
      if (world.tiles[r][c] !== 'water') continue;
      const x = c * TILE_SIZE;
      const y = r * TILE_SIZE;
      const isTopWater = r > 0 && world.tiles[r - 1][c] !== 'water';

      const wGrad = ctx.createLinearGradient(x, y, x, y + TILE_SIZE);
      wGrad.addColorStop(0, isTopWater ? 'rgba(144, 224, 239, 0.54)' : 'rgba(72, 202, 228, 0.65)');
      wGrad.addColorStop(1, 'rgba(0, 119, 182, 0.86)');
      ctx.fillStyle = wGrad;
      ctx.fillRect(x, y, TILE_SIZE, TILE_SIZE);

      if (isTopWater) {
        const wave = Math.sin(timeSec * 4 + c * 0.9) * 2.5;
        ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
        ctx.fillRect(x, y + wave + 1, TILE_SIZE, 2.5);
        if (c % 3 === 1) {
          ctx.fillStyle = '#d4a373';
          ctx.beginPath();
          ctx.roundRect(x + 8, y + wave + 5, 28, 6, 3);
          ctx.fill();
        }
      }
    }
  }

  // 4. Tiles
  for (let r = startRow; r <= endRow; r++) {
    for (let c = startCol; c <= endCol; c++) {
      const kind = world.tiles[r][c];
      if (kind === 'empty' || kind === 'water') continue;
      const x = c * TILE_SIZE;
      const y = r * TILE_SIZE;

      switch (kind) {
        case 'brick':
        case 'platform':
          drawBrickTile(ctx, x, y, kind === 'platform');
          break;
        case 'cracked':
          drawCrackedBrickTile(ctx, x, y);
          break;
        case 'crumbling': {
          const cr = world.crumbles.get(`${c},${r}`);
          drawCrumblingTile(ctx, x, y, cr?.phase ?? 'idle', timeSec);
          break;
        }
        case 'spring':
          drawBlueSpringTile(ctx, x, y, timeSec);
          break;
        case 'spikeUp':
        case 'spikeDown':
          drawSpikeTile(ctx, x, y, kind === 'spikeUp');
          break;
        case 'inflator':
        case 'deflator':
          drawPumpTile(ctx, x, y, kind === 'inflator', timeSec);
          break;
        case 'speedLeft':
        case 'speedRight':
          drawSpeedPadTile(ctx, x, y, kind === 'speedRight', timeSec);
          break;
        case 'windUp':
        case 'windRight':
        case 'windLeft':
          drawWindFanTile(ctx, x, y, kind, timeSec);
          break;
      }
    }
  }

  // 5. Moving Platforms & Rails
  for (const mp of world.movingPlatforms) {
    ctx.save();
    ctx.strokeStyle = 'rgba(142, 202, 230, 0.25)';
    ctx.setLineDash([5, 5]);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(mp.startX + mp.width / 2, mp.startY + mp.height / 2);
    ctx.lineTo(mp.endX + mp.width / 2, mp.endY + mp.height / 2);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.fillStyle = mp.active ? '#1d3557' : '#0b192f';
    ctx.beginPath();
    ctx.roundRect(mp.x, mp.y, mp.width, mp.height, 6);
    ctx.fill();
    ctx.fillStyle = mp.active ? '#ffba27' : '#94a3b8';
    ctx.fillRect(mp.x + 4, mp.y + 2, mp.width - 8, 4);
    if (mp.channelId !== undefined) {
      ctx.fillStyle = mp.active ? '#06d6a0' : '#ff535b';
      ctx.font = 'bold 9px "Space Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText(`CH${mp.channelId}`, mp.x + mp.width / 2, mp.y + 15);
    }
    ctx.restore();
  }

  // 6. Switches & Laser Gates
  drawSwitchesAndGates(ctx, world, timeSec);

  // 7. Checkpoints & Totems
  for (const cp of world.checkpoints) {
    drawCheckpoint(ctx, cp.x, cp.y, cp.activated, timeSec);
  }
  for (const totem of world.totems) {
    drawTotem(ctx, totem, timeSec);
  }

  // 8. Exit Portal & Hoops
  drawPortal(ctx, world, timeSec);
  for (const ring of world.rings) {
    if (!ring.collected) {
      drawGoldenRing(ctx, ring.x, ring.y, ring.orientation, timeSec);
    }
  }

  // 9. Patrolling Spiders
  for (const sp of world.spiders) {
    drawSpider(ctx, sp, timeSec);
  }

  // 10. Hero Ball
  if (world.ball.respawnTimer <= 0) {
    const blinkSkip =
      world.ball.invulnTimer > 0 && Math.floor(world.ball.invulnTimer * 16) % 2 === 0;
    if (!blinkSkip) {
      drawHeroBall(ctx, world, skin);
    }
  }

  // 11. Particles
  for (const p of world.particles) {
    const alpha = Math.max(0, p.life / p.maxLife);
    ctx.globalAlpha = alpha;
    ctx.fillStyle = p.color;
    ctx.strokeStyle = p.color;
    if (p.shape === 'rect') {
      ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
    } else if (p.shape === 'line') {
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(p.x + p.vx * 0.04, p.y + p.vy * 0.04);
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.globalAlpha = 1;

  // 12. God Mode Debug Overlay
  if (world.dev.showDebug) {
    drawDebugOverlay(ctx, world, startCol, endCol, startRow, endRow);
  }

  ctx.restore();

  // 13. Off-Screen Unlocked Portal Beacon (screen-space)
  if (world.portal.unlocked) {
    drawOffscreenPortalBeacon(ctx, world, width, height, timeSec);
  }
}

function drawBrickTile(ctx: CanvasRenderingContext2D, x: number, y: number, isPlatform: boolean): void {
  ctx.fillStyle = '#8f2d20';
  ctx.fillRect(x, y, TILE_SIZE, TILE_SIZE);

  const pad = 2;
  const halfH = (TILE_SIZE - pad * 3) / 2;
  ctx.fillStyle = '#b54434';
  ctx.fillRect(x + pad, y + pad, TILE_SIZE * 0.55, halfH);
  ctx.fillStyle = '#a1392b';
  ctx.fillRect(x + pad + TILE_SIZE * 0.55 + 2, y + pad, TILE_SIZE * 0.45 - pad * 2 - 2, halfH);

  ctx.fillStyle = '#993425';
  ctx.fillRect(x + pad, y + pad * 2 + halfH, TILE_SIZE * 0.35, halfH);
  ctx.fillStyle = '#b54434';
  ctx.fillRect(
    x + pad + TILE_SIZE * 0.35 + 2,
    y + pad * 2 + halfH,
    TILE_SIZE * 0.65 - pad * 2 - 2,
    halfH
  );

  ctx.fillStyle = 'rgba(255, 255, 255, 0.22)';
  ctx.fillRect(x, y, TILE_SIZE, 2);

  if (isPlatform) {
    const seg = TILE_SIZE / 4;
    for (let i = 0; i < 4; i++) {
      ctx.fillStyle = i % 2 === 0 ? '#112a4c' : '#ffba27';
      ctx.fillRect(x + i * seg, y, seg, 5);
    }
  }
}

function drawCrackedBrickTile(ctx: CanvasRenderingContext2D, x: number, y: number): void {
  ctx.fillStyle = '#475569';
  ctx.fillRect(x, y, TILE_SIZE, TILE_SIZE);
  ctx.fillStyle = '#64748b';
  ctx.fillRect(x + 2, y + 2, TILE_SIZE - 4, TILE_SIZE - 4);
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(x + 6, y + 6);
  ctx.lineTo(x + 20, y + 18);
  ctx.lineTo(x + 14, y + 32);
  ctx.lineTo(x + 28, y + 40);
  ctx.moveTo(x + 20, y + 18);
  ctx.lineTo(x + 36, y + 12);
  ctx.stroke();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.25)';
  ctx.fillRect(x, y, TILE_SIZE, 2);
}

function drawCrumblingTile(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  phase: 'idle' | 'shaking' | 'broken',
  timeSec: number
): void {
  if (phase === 'broken') {
    ctx.strokeStyle = 'rgba(255, 180, 167, 0.28)';
    ctx.setLineDash([4, 4]);
    ctx.lineWidth = 1.5;
    ctx.strokeRect(x + 2, y + 2, TILE_SIZE - 4, TILE_SIZE - 4);
    ctx.setLineDash([]);
    return;
  }

  const jitterX = phase === 'shaking' ? Math.sin(timeSec * 65) * 3 : 0;
  const jitterY = phase === 'shaking' ? Math.cos(timeSec * 55) * 2 : 0;
  ctx.save();
  ctx.translate(jitterX, jitterY);
  ctx.fillStyle = '#7c2d12';
  ctx.fillRect(x + 1, y + 1, TILE_SIZE - 2, TILE_SIZE - 2);
  ctx.fillStyle = '#d97706';
  ctx.fillRect(x + 3, y + 3, TILE_SIZE - 6, 6);
  ctx.strokeStyle = '#451a03';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x + 8, y + 12);
  ctx.lineTo(x + 22, y + 26);
  ctx.lineTo(x + 34, y + 14);
  ctx.stroke();
  ctx.restore();
}

function drawBlueSpringTile(ctx: CanvasRenderingContext2D, x: number, y: number, timeSec: number): void {
  const glow = 0.7 + Math.sin(timeSec * 5) * 0.3;
  ctx.fillStyle = '#1d3557';
  ctx.fillRect(x + 2, y + 12, TILE_SIZE - 4, TILE_SIZE - 12);

  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(x + 12, y + 12);
  ctx.lineTo(x + 32, y + 19);
  ctx.lineTo(x + 12, y + 26);
  ctx.lineTo(x + 32, y + 33);
  ctx.stroke();

  ctx.fillStyle = '#38bdf8';
  ctx.shadowColor = `rgba(56, 189, 248, ${glow})`;
  ctx.shadowBlur = 14;
  ctx.beginPath();
  ctx.roundRect(x + 2, y + 2, TILE_SIZE - 4, 11, 5);
  ctx.fill();
  ctx.shadowBlur = 0;

  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  ctx.fillRect(x + 6, y + 4, TILE_SIZE - 12, 3);
}

function drawSpeedPadTile(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  right: boolean,
  timeSec: number
): void {
  ctx.fillStyle = '#0f1e36';
  ctx.fillRect(x, y, TILE_SIZE, TILE_SIZE);
  ctx.fillStyle = '#06d6a0';
  ctx.fillRect(x, y, TILE_SIZE, 6);

  const shift = ((timeSec * 28) % 14) * (right ? 1 : -1);
  ctx.strokeStyle = '#06d6a0';
  ctx.lineWidth = 2.5;
  for (let i = -1; i <= 1; i++) {
    const cx = x + TILE_SIZE / 2 + i * 12 + shift * 0.4;
    const cy = y + TILE_SIZE / 2 + 2;
    ctx.beginPath();
    if (right) {
      ctx.moveTo(cx - 4, cy - 6);
      ctx.lineTo(cx + 3, cy);
      ctx.lineTo(cx - 4, cy + 6);
    } else {
      ctx.moveTo(cx + 4, cy - 6);
      ctx.lineTo(cx - 3, cy);
      ctx.lineTo(cx + 4, cy + 6);
    }
    ctx.stroke();
  }
}

function drawWindFanTile(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  kind: 'windUp' | 'windRight' | 'windLeft',
  timeSec: number
): void {
  ctx.fillStyle = '#1e293b';
  ctx.beginPath();
  ctx.roundRect(x + 2, y + 2, TILE_SIZE - 4, TILE_SIZE - 4, 8);
  ctx.fill();
  ctx.strokeStyle = '#48cae4';
  ctx.lineWidth = 2;
  ctx.stroke();

  const cx = x + TILE_SIZE / 2;
  const cy = y + TILE_SIZE / 2;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(timeSec * 8);
  ctx.fillStyle = '#90e0ef';
  for (let i = 0; i < 3; i++) {
    ctx.rotate((Math.PI * 2) / 3);
    ctx.beginPath();
    ctx.ellipse(6, 0, 7, 3, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // Direction indicator dot/arrow
  ctx.fillStyle = '#ffba27';
  const ox = kind === 'windRight' ? 14 : kind === 'windLeft' ? -14 : 0;
  const oy = kind === 'windUp' ? -14 : 0;
  ctx.beginPath();
  ctx.arc(cx + ox, cy + oy, 3, 0, Math.PI * 2);
  ctx.fill();
}

function drawWindZones(ctx: CanvasRenderingContext2D, world: WorldState, timeSec: number): void {
  for (const wz of world.windZones) {
    ctx.save();
    const grad = ctx.createLinearGradient(
      wz.x,
      wz.y,
      wz.x + wz.dirX * wz.width,
      wz.y + wz.dirY * wz.height
    );
    grad.addColorStop(0, 'rgba(144, 224, 239, 0.22)');
    grad.addColorStop(1, 'rgba(144, 224, 239, 0.03)');
    ctx.fillStyle = grad;
    ctx.fillRect(wz.x, wz.y, wz.width, wz.height);

    ctx.strokeStyle = 'rgba(144, 224, 239, 0.48)';
    ctx.lineWidth = 1.5;
    for (let i = 0; i < 4; i++) {
      const phase = ((timeSec * 1.4 + i * 0.25) % 1);
      if (wz.dirY < 0) {
        const sy = wz.y + wz.height * (1 - phase);
        const sx = wz.x + 8 + ((i * 9) % (wz.width - 14));
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.lineTo(sx, sy - 14);
        ctx.stroke();
      } else {
        const sx = wz.dirX > 0 ? wz.x + wz.width * phase : wz.x + wz.width * (1 - phase);
        const sy = wz.y + 8 + ((i * 9) % (wz.height - 14));
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.lineTo(sx + wz.dirX * 14, sy);
        ctx.stroke();
      }
    }
    ctx.restore();
  }
}

function drawSpikeTile(ctx: CanvasRenderingContext2D, x: number, y: number, up: boolean): void {
  const count = 3;
  const w = TILE_SIZE / count;
  for (let i = 0; i < count; i++) {
    const sx = x + i * w;
    ctx.beginPath();
    if (up) {
      ctx.moveTo(sx + 1, y + TILE_SIZE);
      ctx.lineTo(sx + w / 2, y + 12);
      ctx.lineTo(sx + w - 1, y + TILE_SIZE);
    } else {
      ctx.moveTo(sx + 1, y);
      ctx.lineTo(sx + w / 2, y + TILE_SIZE - 12);
      ctx.lineTo(sx + w - 1, y);
    }
    ctx.closePath();

    const grad = ctx.createLinearGradient(sx, y, sx + w, y + TILE_SIZE);
    grad.addColorStop(0, '#e4bebc');
    grad.addColorStop(0.5, '#94a3b8');
    grad.addColorStop(1, '#1d3557');
    ctx.fillStyle = grad;
    ctx.fill();
    ctx.strokeStyle = 'rgba(142, 202, 230, 0.7)';
    ctx.lineWidth = 1;
    ctx.stroke();
  }
}

function drawPumpTile(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  isInflator: boolean,
  timeSec: number
): void {
  const pulse = Math.sin(timeSec * 4) * 1.5;
  const topColor = isInflator ? '#2ec4b6' : '#ffb703';
  const botColor = isInflator ? '#0f9f90' : '#bd8700';
  const bevelColor = isInflator ? '#005f56' : '#5e4100';

  ctx.fillStyle = bevelColor;
  ctx.beginPath();
  ctx.roundRect(x + 3, y + 4, TILE_SIZE - 6, TILE_SIZE - 4, 8);
  ctx.fill();

  const grad = ctx.createLinearGradient(x, y, x, y + TILE_SIZE - 6);
  grad.addColorStop(0, topColor);
  grad.addColorStop(1, botColor);
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.roundRect(x + 3, y + 2, TILE_SIZE - 6, TILE_SIZE - 8, 8);
  ctx.fill();

  ctx.fillStyle = 'rgba(255, 255, 255, 0.35)';
  ctx.fillRect(x + 7, y + 4, TILE_SIZE - 14, 3);

  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2.5;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  const cx = x + TILE_SIZE / 2;
  const cy = y + TILE_SIZE / 2 - 1;

  if (isInflator) {
    ctx.beginPath();
    ctx.moveTo(cx, cy - 8 - pulse * 0.5);
    ctx.lineTo(cx - 5, cy - 3 - pulse * 0.5);
    ctx.moveTo(cx, cy - 8 - pulse * 0.5);
    ctx.lineTo(cx + 5, cy - 3 - pulse * 0.5);
    ctx.moveTo(cx, cy - 8 - pulse * 0.5);
    ctx.lineTo(cx, cy + 7 + pulse * 0.5);
    ctx.moveTo(cx - 5, cy + 2 + pulse * 0.5);
    ctx.lineTo(cx, cy + 7 + pulse * 0.5);
    ctx.lineTo(cx + 5, cy + 2 + pulse * 0.5);
    ctx.stroke();
  } else {
    ctx.beginPath();
    ctx.moveTo(cx - 5, cy - 7 + pulse * 0.4);
    ctx.lineTo(cx, cy - 2 + pulse * 0.4);
    ctx.lineTo(cx + 5, cy - 7 + pulse * 0.4);
    ctx.moveTo(cx - 5, cy + 7 - pulse * 0.4);
    ctx.lineTo(cx, cy + 2 - pulse * 0.4);
    ctx.lineTo(cx + 5, cy + 7 - pulse * 0.4);
    ctx.stroke();
  }
}

function drawSwitchesAndGates(ctx: CanvasRenderingContext2D, world: WorldState, timeSec: number): void {
  for (const sw of world.switches) {
    ctx.save();
    if (sw.kind === 'wallButton') {
      const bx = sw.x;
      const by = sw.y - TILE_SIZE * 0.5;
      ctx.fillStyle = '#1d3557';
      ctx.beginPath();
      ctx.arc(bx, by, 14, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = sw.active ? '#06d6a0' : '#ff535b';
      ctx.beginPath();
      ctx.arc(bx, by, 9, 0, Math.PI * 2);
      ctx.fill();
      if (!sw.toggle && sw.active && sw.durationSec > 0) {
        const pct = Math.max(0, sw.timer / sw.durationSec);
        ctx.strokeStyle = '#ffba27';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(bx, by, 16, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * pct);
        ctx.stroke();
      }
      ctx.fillStyle = '#d5e3ff';
      ctx.font = 'bold 8px "Space Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText(`CH${sw.channelId}`, bx, by - 18);
    } else {
      const px = sw.col * TILE_SIZE + 5;
      const pw = TILE_SIZE - 10;
      const ph = sw.active ? 5 : 9;
      ctx.fillStyle = '#0f1e36';
      ctx.fillRect(px - 2, sw.y - 4, pw + 4, 4);
      ctx.fillStyle = sw.kind === 'heavyPlate' ? '#94a3b8' : sw.active ? '#06d6a0' : '#ffba27';
      ctx.beginPath();
      ctx.roundRect(px, sw.y - ph, pw, ph, 3);
      ctx.fill();
      if (!sw.toggle && sw.active && sw.durationSec > 0) {
        const pct = Math.max(0, sw.timer / sw.durationSec);
        ctx.fillStyle = '#ffba27';
        ctx.fillRect(px, sw.y - ph - 5, pw * pct, 3);
      }
      ctx.fillStyle = sw.kind === 'heavyPlate' ? '#cbd5e1' : '#ffba27';
      ctx.font = 'bold 8px "Space Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText(`CH${sw.channelId}`, sw.x, sw.y - ph - 8);
    }
    ctx.restore();
  }

  for (const gate of world.gates) {
    const gx = gate.col * TILE_SIZE + 12;
    const gy = gate.row * TILE_SIZE;
    const gw = TILE_SIZE - 24;
    const fullH = gate.heightTiles * TILE_SIZE;
    const curH = fullH * (1 - gate.openProgress);

    ctx.save();
    // Emitter cap
    ctx.fillStyle = '#1d3557';
    ctx.fillRect(gx - 3, gy, gw + 6, 8);
    ctx.fillStyle = gate.open ? '#06d6a0' : '#ffba27';
    ctx.font = 'bold 8px "Space Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText(`CH${gate.channelId}`, gx + gw / 2, gy - 3);
    if (curH > 4) {
      const pulse = 0.65 + Math.sin(timeSec * 12) * 0.3;
      ctx.fillStyle = `rgba(255, 83, 91, ${pulse})`;
      ctx.shadowColor = '#ff535b';
      ctx.shadowBlur = 12;
      ctx.fillRect(gx + 3, gy + 8, gw - 6, curH - 8);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(gx + gw / 2 - 1.5, gy + 8, 3, curH - 8);
    }
    ctx.restore();
  }
}

function drawSpider(ctx: CanvasRenderingContext2D, sp: SpiderEntity, timeSec: number): void {
  ctx.save();
  // Rail line
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.35)';
  ctx.setLineDash([4, 4]);
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(sp.startX, sp.startY);
  ctx.lineTo(sp.endX, sp.endY);
  ctx.stroke();
  ctx.setLineDash([]);

  ctx.translate(sp.x, sp.y);
  ctx.rotate(timeSec * 3.5 * sp.dir);

  // Outer spikes
  ctx.fillStyle = '#94a3b8';
  for (let i = 0; i < 8; i++) {
    ctx.rotate(Math.PI / 4);
    ctx.beginPath();
    ctx.moveTo(sp.radius - 3, -4);
    ctx.lineTo(sp.radius + 6, 0);
    ctx.lineTo(sp.radius - 3, 4);
    ctx.closePath();
    ctx.fill();
  }

  // Core body
  ctx.fillStyle = '#1d3557';
  ctx.beginPath();
  ctx.arc(0, 0, sp.radius - 2, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ff535b';
  ctx.beginPath();
  ctx.arc(0, 0, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawTotem(ctx: CanvasRenderingContext2D, t: TotemEntity, timeSec: number): void {
  const bob = Math.sin(timeSec * 3.2 + t.id) * 3;
  const color = t.form === 'stone' ? '#94a3b8' : t.form === 'air' ? '#8ecae6' : '#ff535b';
  const label = t.form === 'stone' ? 'STN' : t.form === 'air' ? 'AIR' : 'RUB';

  ctx.save();
  ctx.translate(t.x, t.y + bob);
  ctx.shadowColor = color;
  ctx.shadowBlur = 14;

  ctx.fillStyle = '#0f1e36';
  ctx.beginPath();
  ctx.arc(0, 0, 15, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = color;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(0, 0, 13, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = color;
  ctx.font = 'bold 9px "Space Mono", monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, 0, 0.5);
  ctx.restore();
}

function drawGoldenRing(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  orientation: 'vertical' | 'horizontal',
  timeSec: number
): void {
  const bob = Math.sin(timeSec * 3.2 + x * 0.02) * 3.5;
  const ry = y + bob;

  ctx.save();
  ctx.translate(x, ry);
  ctx.shadowColor = 'rgba(255, 186, 39, 0.85)';
  ctx.shadowBlur = 14;

  const rx = orientation === 'vertical' ? 11 : 18;
  const rRadY = orientation === 'vertical' ? 19 : 11;

  ctx.strokeStyle = '#ffba27';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.ellipse(0, 0, rx, rRadY, 0, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = '#ffdea9';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.ellipse(-1, -1, rx - 1.5, rRadY - 1.5, 0, Math.PI * 0.9, Math.PI * 1.75);
  ctx.stroke();

  ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
  ctx.beginPath();
  ctx.arc(0, 0, 2, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawCheckpoint(
  ctx: CanvasRenderingContext2D,
  x: number,
  groundY: number,
  activated: boolean,
  timeSec: number
): void {
  ctx.fillStyle = '#1d3557';
  ctx.beginPath();
  ctx.roundRect(x - 9, groundY - 6, 18, 6, 3);
  ctx.fill();

  ctx.fillStyle = activated ? '#ffba27' : '#ab8987';
  ctx.fillRect(x - 2, groundY - 48, 4, 42);

  const wave = activated ? Math.sin(timeSec * 7) * 2 : 0;
  const flagX = x + 2;
  const flagY = groundY - 46 + wave * 0.3;

  if (activated) {
    ctx.shadowColor = 'rgba(255, 83, 91, 0.75)';
    ctx.shadowBlur = 10;
  }

  const cw = 9;
  const ch = 7;
  ctx.fillStyle = activated ? '#ff535b' : '#94a3b8';
  ctx.fillRect(flagX, flagY, cw, ch);
  ctx.fillRect(flagX + cw, flagY + ch, cw, ch);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(flagX + cw, flagY, cw, ch);
  ctx.fillRect(flagX, flagY + ch, cw, ch);
  ctx.shadowBlur = 0;
}

function drawPortal(ctx: CanvasRenderingContext2D, world: WorldState, timeSec: number): void {
  const { portal } = world;
  const cx = portal.x + portal.width / 2;
  const cy = portal.y + portal.height / 2;

  ctx.save();
  ctx.fillStyle = '#1d3557';
  ctx.beginPath();
  ctx.roundRect(portal.x - 4, portal.y - 4, portal.width + 8, portal.height + 4, [24, 24, 4, 4]);
  ctx.fill();

  if (portal.unlocked) {
    const pulse = 0.8 + Math.sin(timeSec * 5) * 0.2;
    ctx.shadowColor = `rgba(255, 183, 3, ${pulse})`;
    ctx.shadowBlur = 22;

    const grad = ctx.createRadialGradient(cx, cy, 4, cx, cy, portal.width * 0.75);
    grad.addColorStop(0, '#ffffff');
    grad.addColorStop(0.35, '#ffba27');
    grad.addColorStop(0.75, '#06d6a0');
    grad.addColorStop(1, '#032041');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.roundRect(portal.x + 3, portal.y + 3, portal.width - 6, portal.height - 5, [18, 18, 2, 2]);
    ctx.fill();
    ctx.shadowBlur = 0;

    ctx.translate(cx, cy);
    ctx.rotate(timeSec * 2.4);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
    ctx.lineWidth = 2;
    ctx.strokeRect(-7, -7, 14, 14);
  } else {
    ctx.fillStyle = '#000e24';
    ctx.beginPath();
    ctx.roundRect(portal.x + 3, portal.y + 3, portal.width - 6, portal.height - 5, [18, 18, 2, 2]);
    ctx.fill();

    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 3;
    for (let bx = portal.x + 11; bx < portal.x + portal.width - 8; bx += 11) {
      ctx.beginPath();
      ctx.moveTo(bx, portal.y + 6);
      ctx.lineTo(bx, portal.y + portal.height - 4);
      ctx.stroke();
    }
  }
  ctx.restore();
}

function getActiveBallColors(form: MaterialForm, skin: BallSkinId): SkinPalette {
  if (form === 'stone') {
    return {
      highlight: '#cbd5e1',
      mid: '#64748b',
      shadow: '#1e293b',
      glow: 'rgba(148, 163, 184, 0.5)',
      stripe: 'rgba(15, 23, 42, 0.55)',
    };
  }
  if (form === 'air') {
    return {
      highlight: '#e0f7ff',
      mid: '#48cae4',
      shadow: '#0077b6',
      glow: 'rgba(142, 202, 230, 0.72)',
      stripe: 'rgba(255, 255, 255, 0.65)',
    };
  }
  return SKIN_PALETTES[skin];
}

function drawHeroBall(ctx: CanvasRenderingContext2D, world: WorldState, skin: BallSkinId): void {
  const { ball } = world;
  const palette = getActiveBallColors(ball.form, skin);

  // Motion trail
  for (let i = ball.trail.length - 1; i >= 1; i--) {
    const t = ball.trail[i];
    const alpha = (1 - i / ball.trail.length) * 0.24;
    ctx.fillStyle = palette.glow.replace(/[\d.]+\)$/, `${alpha.toFixed(2)})`);
    ctx.beginPath();
    ctx.arc(t.x, t.y, t.radius * (1 - i * 0.08), 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.save();
  ctx.translate(ball.x, ball.y);
  ctx.scale(ball.scaleX, ball.scaleY);

  ctx.shadowColor = palette.glow;
  ctx.shadowBlur = ball.isBig || ball.form === 'air' ? 22 : 15;

  const grad = ctx.createRadialGradient(
    -ball.radius * 0.32,
    -ball.radius * 0.35,
    ball.radius * 0.12,
    0,
    0,
    ball.radius
  );
  grad.addColorStop(0, palette.highlight);
  grad.addColorStop(0.5, palette.mid);
  grad.addColorStop(1, palette.shadow);

  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(0, 0, ball.radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.shadowBlur = 0;

  // Rolling texture/stripe
  ctx.save();
  ctx.rotate(ball.rotation);
  ctx.strokeStyle = palette.stripe;
  ctx.lineWidth = Math.max(2, ball.radius * 0.16);
  ctx.beginPath();
  ctx.arc(0, 0, ball.radius * 0.62, -0.5, 0.9);
  ctx.stroke();
  if (ball.form === 'stone') {
    ctx.beginPath();
    ctx.moveTo(-ball.radius * 0.45, -ball.radius * 0.2);
    ctx.lineTo(ball.radius * 0.35, ball.radius * 0.3);
    ctx.stroke();
  }
  ctx.restore();

  // Fixed specular highlights
  ctx.fillStyle = 'rgba(255, 255, 255, 0.88)';
  ctx.beginPath();
  ctx.ellipse(
    -ball.radius * 0.36,
    -ball.radius * 0.38,
    ball.radius * 0.24,
    ball.radius * 0.15,
    -0.45,
    0,
    Math.PI * 2
  );
  ctx.fill();

  if (ball.isBig) {
    ctx.strokeStyle = '#ffba27';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(0, 0, ball.radius + 3.5, -Math.PI * 0.75, Math.PI * 0.15);
    ctx.stroke();
  }
  if (world.dev.invincible) {
    ctx.strokeStyle = '#06d6a0';
    ctx.setLineDash([4, 3]);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, ball.radius + 6, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  ctx.restore();
}

function drawOffscreenPortalBeacon(
  ctx: CanvasRenderingContext2D,
  world: WorldState,
  width: number,
  height: number,
  timeSec: number
): void {
  const px = world.portal.x + world.portal.width / 2 - world.cameraX;
  const py = world.portal.y + world.portal.height / 2 - world.cameraY;
  if (px >= 16 && px <= width - 16 && py >= 16 && py <= height - 16) return;

  const angle = Math.atan2(py - height / 2, px - width / 2);
  const margin = 26;
  const bx = Math.max(margin, Math.min(width - margin, px));
  const by = Math.max(margin, Math.min(height - margin, py));
  const pulse = 0.75 + Math.sin(timeSec * 6) * 0.25;

  ctx.save();
  ctx.translate(bx, by);
  ctx.rotate(angle);
  ctx.globalAlpha = pulse;
  ctx.fillStyle = '#ffba27';
  ctx.shadowColor = '#ffba27';
  ctx.shadowBlur = 12;
  ctx.beginPath();
  ctx.moveTo(12, 0);
  ctx.lineTo(-8, -8);
  ctx.lineTo(-4, 0);
  ctx.lineTo(-8, 8);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawDebugOverlay(
  ctx: CanvasRenderingContext2D,
  world: WorldState,
  startCol: number,
  endCol: number,
  startRow: number,
  endRow: number
): void {
  ctx.save();
  ctx.strokeStyle = 'rgba(142, 202, 230, 0.22)';
  ctx.lineWidth = 1;
  for (let c = startCol; c <= endCol + 1; c++) {
    ctx.beginPath();
    ctx.moveTo(c * TILE_SIZE, startRow * TILE_SIZE);
    ctx.lineTo(c * TILE_SIZE, (endRow + 1) * TILE_SIZE);
    ctx.stroke();
  }
  for (let r = startRow; r <= endRow + 1; r++) {
    ctx.beginPath();
    ctx.moveTo(startCol * TILE_SIZE, r * TILE_SIZE);
    ctx.lineTo((endCol + 1) * TILE_SIZE, r * TILE_SIZE);
    ctx.stroke();
  }

  // Ball hitbox
  ctx.strokeStyle = '#06d6a0';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(world.ball.x, world.ball.y, world.ball.radius, 0, Math.PI * 2);
  ctx.stroke();

  // Spider hitboxes
  ctx.strokeStyle = '#ff535b';
  for (const sp of world.spiders) {
    ctx.beginPath();
    ctx.arc(sp.x, sp.y, sp.radius, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
}
