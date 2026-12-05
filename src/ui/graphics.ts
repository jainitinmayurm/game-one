import type { BallSkinId } from '../state/storage';

export function heroBallSvg(
  sizeClass = 'w-8 h-8',
  skin: BallSkinId = 'classic',
  withRing = true
): string {
  const colors: Record<BallSkinId, { c1: string; c2: string; c3: string; ring: string }> = {
    classic: { c1: '#ff6b72', c2: '#e63946', c3: '#590d15', ring: '#ffba27' },
    neon: { c1: '#90e0ef', c2: '#06d6a0', c3: '#023047', ring: '#ffba27' },
    retro: { c1: '#ff9a89', c2: '#bb152c', c3: '#410007', ring: '#ffdea9' },
    golden: { c1: '#fff3b0', c2: '#ffb703', c3: '#7c3a00', ring: '#ffffff' },
  };
  const { c1, c2, c3, ring } = colors[skin];
  const uid = `${skin}_${Math.random().toString(36).slice(2, 7)}`;

  return `
    <svg class="${sizeClass}" viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <defs>
        <radialGradient id="ballGrad_${uid}" cx="34%" cy="30%" r="68%">
          <stop offset="0%" stop-color="${c1}" />
          <stop offset="52%" stop-color="${c2}" />
          <stop offset="100%" stop-color="${c3}" />
        </radialGradient>
      </defs>
      ${
        withRing
          ? `<path d="M10 38C7 24 18 10 34 9C48 8 56 18 55 30" stroke="${ring}" stroke-width="3" stroke-linecap="round" opacity="0.88"/>`
          : ''
      }
      <circle cx="32" cy="32" r="22" fill="url(#ballGrad_${uid})" />
      <ellipse cx="24" cy="22" rx="6.5" ry="4" transform="rotate(-28 24 22)" fill="white" fill-opacity="0.88" />
      <circle cx="19" cy="29" r="2.2" fill="white" fill-opacity="0.68" />
    </svg>
  `;
}

export function levelPreviewSvg(levelId: number): string {
  const hasWater = levelId === 3 || levelId === 6;
  const hasSpring = levelId === 2 || levelId === 6;
  const hasWind = levelId === 5 || levelId === 6;
  const hasSpider = levelId === 4 || levelId === 6;

  return `
    <svg class="w-full h-full" viewBox="0 0 160 64" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <defs>
        <linearGradient id="bg_${levelId}" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#021f45"/>
          <stop offset="100%" stop-color="#000e24"/>
        </linearGradient>
      </defs>
      <rect width="160" height="64" fill="url(#bg_${levelId})"/>
      <rect x="0" y="52" width="160" height="12" fill="#8f2d20"/>
      <rect x="0" y="52" width="160" height="3" fill="#ffba27" opacity="0.85"/>
      ${
        hasWater
          ? `<rect x="52" y="45" width="56" height="19" fill="#0077b6" opacity="0.88"/><rect x="52" y="45" width="56" height="3" fill="#90e0ef"/>`
          : `<polygon points="74,52 79,41 84,52" fill="#94a3b8"/><polygon points="84,52 89,41 94,52" fill="#94a3b8"/>`
      }
      ${
        hasWind
          ? `<rect x="116" y="18" width="20" height="34" fill="#48cae4" opacity="0.22"/><rect x="116" y="46" width="20" height="6" fill="#48cae4"/>`
          : `<rect x="20" y="34" width="34" height="8" rx="2" fill="#b54434"/>`
      }
      ${hasSpring ? `<rect x="44" y="47" width="18" height="5" rx="2" fill="#38bdf8"/>` : ''}
      ${hasSpider ? `<circle cx="110" cy="24" r="6" fill="#1d3557" stroke="#94a3b8" stroke-width="2"/><circle cx="110" cy="24" r="2.5" fill="#ff535b"/>` : ''}
      <ellipse cx="42" cy="24" rx="5.5" ry="9" stroke="#ffba27" stroke-width="2.5" fill="none"/>
      <ellipse cx="102" cy="20" rx="5.5" ry="9" stroke="#ffba27" stroke-width="2.5" fill="none"/>
      <circle cx="24" cy="43" r="7" fill="#e63946"/>
      <circle cx="22" cy="41" r="2" fill="white" opacity="0.85"/>
    </svg>
  `;
}
