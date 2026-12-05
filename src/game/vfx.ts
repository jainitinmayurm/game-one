import type { Particle } from './types';

export function emitBurst(
  particles: Particle[],
  x: number,
  y: number,
  color: string,
  count: number,
  speed = 180,
  size = 4,
  gravity = 420
): void {
  for (let i = 0; i < count; i++) {
    const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.45;
    const spd = speed * (0.45 + Math.random() * 0.8);
    const maxLife = 0.45 + Math.random() * 0.3;
    particles.push({
      x,
      y,
      vx: Math.cos(angle) * spd,
      vy: Math.sin(angle) * spd - 35,
      gravity,
      life: maxLife,
      maxLife,
      color,
      size: size * (0.7 + Math.random() * 0.6),
      shape: 'circle',
    });
  }
}

export function emitBrickShatter(
  particles: Particle[],
  x: number,
  y: number,
  color = '#b54434'
): void {
  for (let i = 0; i < 12; i++) {
    const angle = -Math.PI * Math.random();
    const spd = 90 + Math.random() * 190;
    const maxLife = 0.45 + Math.random() * 0.35;
    particles.push({
      x: x + (Math.random() - 0.5) * 26,
      y: y + (Math.random() - 0.5) * 20,
      vx: Math.cos(angle) * spd + (Math.random() - 0.5) * 80,
      vy: Math.sin(angle) * spd - 50,
      gravity: 680,
      life: maxLife,
      maxLife,
      color: i % 3 === 0 ? '#8f2d20' : color,
      size: 5 + Math.random() * 4,
      shape: 'rect',
    });
  }
}

export function emitSpeedLine(
  particles: Particle[],
  x: number,
  y: number,
  dirX: number
): void {
  const maxLife = 0.22 + Math.random() * 0.12;
  particles.push({
    x: x + (Math.random() - 0.5) * 18,
    y: y + (Math.random() - 0.5) * 24,
    vx: -dirX * (160 + Math.random() * 140),
    vy: (Math.random() - 0.5) * 20,
    gravity: 0,
    life: maxLife,
    maxLife,
    color: '#06d6a0',
    size: 10 + Math.random() * 10,
    shape: 'line',
  });
}

export function emitWindParticle(
  particles: Particle[],
  x: number,
  y: number,
  vx: number,
  vy: number
): void {
  const maxLife = 0.28 + Math.random() * 0.18;
  particles.push({
    x,
    y,
    vx,
    vy,
    gravity: 0,
    life: maxLife,
    maxLife,
    color: 'rgba(144, 224, 239, 0.75)',
    size: 8 + Math.random() * 8,
    shape: 'line',
  });
}
