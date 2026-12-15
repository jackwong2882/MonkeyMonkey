export type ComicSceneId =
  | 'ch1_intro'
  | 'ch1_whip'
  | 'ch2_rocks'
  | 'ch2_promise'
  | 'ch3_surround'
  | 'ch3_typhoon'
  | 'ch4_boss'
  | 'ch4_charge'
  | 'ch5_winter'
  | 'ch5_hug'
  | 'end_parting'
  | 'end_keeper'
  | 'end_tribute';

/**
 * Generates crisp Japanese manga-style inline SVG illustrations for each story panel.
 * Styled with thick dark-brown ink outlines (#1e1815), screentone dots, and expressive poses.
 */
export function renderComicSvg(sceneId: ComicSceneId): string {
  const wrap = (bg: string, inner: string) => `
    <svg viewBox="0 0 360 190" width="100%" height="100%" xmlns="http://www.w3.org/2000/svg" role="img">
      <defs>
        <pattern id="dots-${sceneId}" width="8" height="8" patternUnits="userSpaceOnUse">
          <circle cx="2" cy="2" r="1.1" fill="#1e1815" opacity="0.12"/>
        </pattern>
      </defs>
      <rect width="360" height="190" fill="${bg}"/>
      <rect width="360" height="190" fill="url(#dots-${sceneId})"/>
      ${inner}
    </svg>
  `;

  // Shared SVG building blocks
  const punchHead = (x: number, y: number, expr: 'happy' | 'effort' | 'sad' | 'peace', scarf = true) => {
    const eyes =
      expr === 'happy'
        ? `<circle cx="${x - 8}" cy="${y - 2}" r="4.2" fill="#1e1815"/><circle cx="${x - 9.5}" cy="${y - 3.5}" r="1.5" fill="#fff"/>
           <circle cx="${x + 8}" cy="${y - 2}" r="4.2" fill="#1e1815"/><circle cx="${x + 6.5}" cy="${y - 3.5}" r="1.5" fill="#fff"/>`
        : expr === 'effort'
        ? `<path d="M${x - 12} ${y - 6} L${x - 4} ${y - 1} L${x - 12} ${y + 3}" fill="none" stroke="#1e1815" stroke-width="3" stroke-linecap="round"/>
           <path d="M${x + 12} ${y - 6} L${x + 4} ${y - 1} L${x + 12} ${y + 3}" fill="none" stroke="#1e1815" stroke-width="3" stroke-linecap="round"/>`
        : expr === 'sad'
        ? `<path d="M${x - 12} ${y - 3} Q${x - 8} ${y + 2} ${x - 4} ${y - 2}" fill="none" stroke="#1e1815" stroke-width="2.6" stroke-linecap="round"/>
           <path d="M${x + 4} ${y - 2} Q${x + 8} ${y + 2} ${x + 12} ${y - 3}" fill="none" stroke="#1e1815" stroke-width="2.6" stroke-linecap="round"/>
           <circle cx="${x - 12}" cy="${y + 4}" r="2.2" fill="#60a5fa"/>`
        : `<path d="M${x - 12} ${y - 1} Q${x - 8} ${y + 3} ${x - 4} ${y - 1}" fill="none" stroke="#1e1815" stroke-width="2.6" stroke-linecap="round"/>
           <path d="M${x + 4} ${y - 1} Q${x + 8} ${y + 3} ${x + 12} ${y - 1}" fill="none" stroke="#1e1815" stroke-width="2.6" stroke-linecap="round"/>`;

    const mouth =
      expr === 'happy'
        ? `<path d="M${x - 5} ${y + 9} Q${x} ${y + 15} ${x + 5} ${y + 9}" fill="#e63946" stroke="#1e1815" stroke-width="2.2"/>`
        : expr === 'effort'
        ? `<ellipse cx="${x}" cy="${y + 10}" rx="6" ry="4.5" fill="#e63946" stroke="#1e1815" stroke-width="2.2"/>`
        : `<path d="M${x - 4} ${y + 11} Q${x} ${y + 8} ${x + 4} ${y + 11}" fill="none" stroke="#1e1815" stroke-width="2.2" stroke-linecap="round"/>`;

    return `
      <g>
        <circle cx="${x - 22}" cy="${y}" r="8" fill="#9c7a5c" stroke="#1e1815" stroke-width="3"/>
        <circle cx="${x - 22}" cy="${y}" r="4" fill="#ffbfa3"/>
        <circle cx="${x + 22}" cy="${y}" r="8" fill="#9c7a5c" stroke="#1e1815" stroke-width="3"/>
        <circle cx="${x + 22}" cy="${y}" r="4" fill="#ffbfa3"/>
        <circle cx="${x}" cy="${y}" r="23" fill="#9c7a5c" stroke="#1e1815" stroke-width="3.5"/>
        <ellipse cx="${x}" cy="${y + 4}" rx="17" ry="14" fill="#ffcfb3" stroke="#1e1815" stroke-width="2"/>
        <circle cx="${x - 11}" cy="${y + 6}" r="3.2" fill="#ff8fa3" opacity="0.7"/>
        <circle cx="${x + 11}" cy="${y + 6}" r="3.2" fill="#ff8fa3" opacity="0.7"/>
        ${eyes}
        ${mouth}
        ${scarf ? `<path d="M${x - 15} ${y + 21} Q${x} ${y + 28} ${x + 15} ${y + 21} L${x + 18} ${y + 29} Q${x} ${y + 34} ${x - 18} ${y + 29} Z" fill="#e63946" stroke="#1e1815" stroke-width="2.8"/>` : ''}
      </g>
    `;
  };

  const orangutanPlushie = (x: number, y: number, scale = 1, rot = 0) => `
    <g transform="translate(${x},${y}) rotate(${rot}) scale(${scale})">
      <ellipse cx="0" cy="18" rx="28" ry="30" fill="#e86a24" stroke="#1e1815" stroke-width="3.5"/>
      <ellipse cx="0" cy="22" rx="17" ry="18" fill="#f4c095"/>
      <path d="M-24 6 Q-42 18 -36 36" fill="none" stroke="#e86a24" stroke-width="14" stroke-linecap="round"/>
      <path d="M-24 6 Q-42 18 -36 36" fill="none" stroke="#1e1815" stroke-width="3.2" stroke-linecap="round"/>
      <path d="M24 6 Q42 18 36 36" fill="none" stroke="#e86a24" stroke-width="14" stroke-linecap="round"/>
      <path d="M24 6 Q42 18 36 36" fill="none" stroke="#1e1815" stroke-width="3.2" stroke-linecap="round"/>
      <circle cx="0" cy="-14" r="22" fill="#e86a24" stroke="#1e1815" stroke-width="3.5"/>
      <ellipse cx="0" cy="-9" rx="15" ry="12" fill="#f4c095" stroke="#1e1815" stroke-width="2"/>
      <circle cx="-6" cy="-14" r="3" fill="#1e1815"/>
      <circle cx="6" cy="-14" r="3" fill="#1e1815"/>
      <path d="M-5 -5 Q0 0 5 -5" fill="none" stroke="#1e1815" stroke-width="2.4" stroke-linecap="round"/>
    </g>
  `;

  switch (sceneId) {
    case 'ch1_intro':
      return wrap('#fff3d6', `
        <path d="M0 155 Q180 125 360 155 L360 190 L0 190 Z" fill="#d9be8b" stroke="#1e1815" stroke-width="3"/>
        <circle cx="60" cy="36" r="22" fill="#ffe14d" opacity="0.8"/>
        ${orangutanPlushie(228, 108, 1.08, 12)}
        ${punchHead(128, 96, 'happy')}
        <path d="M148 122 Q178 120 192 114" fill="none" stroke="#1e1815" stroke-width="4" stroke-linecap="round"/>
      `);
    case 'ch1_whip':
      return wrap('#ffe8a3', `
        <g stroke="#ffffff" stroke-width="3" opacity="0.8">
          <line x1="10" y1="30" x2="120" y2="55"/><line x1="20" y1="150" x2="130" y2="120"/>
        </g>
        <path d="M90 120 Q175 20 250 92" fill="none" stroke="#ff6b2b" stroke-width="10" stroke-dasharray="12 8" stroke-linecap="round"/>
        ${punchHead(85, 118, 'effort')}
        ${orangutanPlushie(222, 88, 1.0, 28)}
        <g transform="translate(295,98)">
          <circle cx="0" cy="0" r="20" fill="#7a6558" stroke="#1e1815" stroke-width="3"/>
          <circle cx="-5" cy="-3" r="3" fill="#1e1815"/><circle cx="7" cy="-3" r="3" fill="#1e1815"/>
          <path d="M-4 8 L5 4" stroke="#1e1815" stroke-width="2.5"/>
          <polygon points="-28,-22 -18,-10 -32,-6" fill="#ffe14d" stroke="#1e1815" stroke-width="2"/>
        </g>
      `);
    case 'ch2_rocks':
      return wrap('#ffd6cc', `
        <polygon points="160,165 190,115 235,118 258,165" fill="#9b8977" stroke="#1e1815" stroke-width="3.5"/>
        <polygon points="245,165 272,126 308,132 325,165" fill="#857463" stroke="#1e1815" stroke-width="3.5"/>
        ${punchHead(88, 108, 'effort')}
        <g transform="translate(295,62)">
          <circle cx="0" cy="0" r="22" fill="#7a6558" stroke="#1e1815" stroke-width="3"/>
          <line x1="-10" y1="-8" x2="-2" y2="-4" stroke="#1e1815" stroke-width="3"/>
          <line x1="10" y1="-8" x2="2" y2="-4" stroke="#1e1815" stroke-width="3"/>
          <path d="M-7 8 Q0 3 7 8" fill="none" stroke="#1e1815" stroke-width="2.5"/>
        </g>
      `);
    case 'ch2_promise':
      return wrap('#fff3d6', `
        ${orangutanPlushie(210, 102, 1.05, -6)}
        ${punchHead(140, 102, 'happy')}
        <path d="M175 45 C175 35 190 35 190 45 C190 56 175 64 175 64 C175 64 160 56 160 45 C160 35 175 35 175 45 Z" fill="#ff595e" stroke="#1e1815" stroke-width="2.5"/>
      `);
    case 'ch3_surround':
      return wrap('#ffd6cc', `
        <circle cx="65" cy="95" r="24" fill="#5c4d44" stroke="#1e1815" stroke-width="3"/>
        <circle cx="295" cy="95" r="24" fill="#5c4d44" stroke="#1e1815" stroke-width="3"/>
        ${orangutanPlushie(185, 105, 1.0, 0)}
        ${punchHead(162, 114, 'sad')}
      `);
    case 'ch3_typhoon':
      return wrap('#ffe8a3', `
        <ellipse cx="180" cy="115" rx="125" ry="44" fill="none" stroke="#ff6b2b" stroke-width="6" stroke-dasharray="18 10"/>
        <ellipse cx="180" cy="95" rx="95" ry="30" fill="none" stroke="#ffe14d" stroke-width="5"/>
        ${punchHead(180, 96, 'effort')}
        ${orangutanPlushie(265, 92, 0.8, 35)}
        <path d="M70 50 Q85 40 95 55 Q80 62 70 50 Z" fill="#f4a261" stroke="#1e1815" stroke-width="2"/>
        <path d="M275 42 Q290 32 300 47 Q285 54 275 42 Z" fill="#e76f51" stroke="#1e1815" stroke-width="2"/>
      `);
    case 'ch4_boss':
      return wrap('#ffd6cc', `
        <g transform="translate(250,98)">
          <ellipse cx="0" cy="25" rx="46" ry="50" fill="#5e4b40" stroke="#1e1815" stroke-width="4"/>
          <circle cx="0" cy="-28" r="32" fill="#5e4b40" stroke="#1e1815" stroke-width="4"/>
          <ellipse cx="-8" cy="-24" rx="18" ry="15" fill="#e8998d" stroke="#1e1815" stroke-width="2.2"/>
          <line x1="-18" y1="-34" x2="-4" y2="-28" stroke="#1e1815" stroke-width="4"/>
          <line x1="6" y1="-34" x2="-6" y2="-28" stroke="#1e1815" stroke-width="4"/>
          <path d="M-15 -14 Q-6 -20 4 -14" fill="none" stroke="#1e1815" stroke-width="3"/>
        </g>
        ${punchHead(92, 118, 'effort')}
      `);
    case 'ch4_charge':
      return wrap('#ffe8a3', `
        <polygon points="0,190 155,70 180,190" fill="#ff9f1c" opacity="0.35"/>
        <polygon points="360,190 205,70 180,190" fill="#ff595e" opacity="0.35"/>
        ${orangutanPlushie(222, 94, 0.95, 18)}
        ${punchHead(134, 102, 'effort')}
      `);
    case 'ch5_winter':
      return wrap('#b8c6d4', `
        <rect x="0" y="0" width="360" height="22" fill="#0d1117"/>
        <rect x="0" y="168" width="360" height="22" fill="#0d1117"/>
        <circle cx="45" cy="48" r="3" fill="#fff"/><circle cx="130" cy="36" r="2.5" fill="#fff"/>
        <circle cx="240" cy="52" r="3.5" fill="#fff"/><circle cx="315" cy="44" r="2.5" fill="#fff"/>
        <path d="M0 148 Q180 135 360 148 L360 168 L0 168 Z" fill="#dce4ec" stroke="#334155" stroke-width="2"/>
        ${orangutanPlushie(145, 110, 0.92, -12)}
        ${punchHead(192, 108, 'sad')}
      `);
    case 'ch5_hug':
      return wrap('#cbd5e1', `
        <rect x="0" y="0" width="360" height="22" fill="#0d1117"/>
        <rect x="0" y="168" width="360" height="22" fill="#0d1117"/>
        <circle cx="180" cy="95" r="56" fill="#fef3c7" opacity="0.55"/>
        ${orangutanPlushie(192, 98, 1.05, -8)}
        ${punchHead(162, 102, 'sad')}
      `);
    case 'end_parting':
      return wrap('#cbd5e1', `
        <rect x="0" y="0" width="360" height="22" fill="#0d1117"/>
        <rect x="0" y="168" width="360" height="22" fill="#0d1117"/>
        <circle cx="58" cy="118" r="20" fill="#64748b" stroke="#1e1815" stroke-width="2.5"/>
        <circle cx="95" cy="126" r="18" fill="#64748b" stroke="#1e1815" stroke-width="2.5"/>
        <circle cx="265" cy="126" r="18" fill="#64748b" stroke="#1e1815" stroke-width="2.5"/>
        <circle cx="302" cy="118" r="20" fill="#64748b" stroke="#1e1815" stroke-width="2.5"/>
        ${orangutanPlushie(180, 114, 0.78, 0)}
        ${punchHead(180, 102, 'peace')}
      `);
    case 'end_keeper':
      return wrap('#d8e2ec', `
        <circle cx="180" cy="95" r="65" fill="#fde68a" opacity="0.45"/>
        ${orangutanPlushie(210, 105, 0.95, 10)}
        ${punchHead(142, 110, 'peace')}
        <path d="M235 45 Q215 72 205 90" fill="none" stroke="#f5d0a9" stroke-width="14" stroke-linecap="round"/>
        <path d="M235 45 Q215 72 205 90" fill="none" stroke="#1e1815" stroke-width="2.5" stroke-linecap="round"/>
      `);
    case 'end_tribute':
      return wrap('#fff3d6', `
        <circle cx="180" cy="95" r="72" fill="#ffe8a3" opacity="0.7"/>
        ${orangutanPlushie(205, 98, 0.95, 6)}
        ${punchHead(145, 102, 'peace')}
        <circle cx="92" cy="144" r="12" fill="#ffd166" stroke="#1e1815" stroke-width="2.2"/>
        <circle cx="118" cy="152" r="10" fill="#ff9f1c" stroke="#1e1815" stroke-width="2.2"/>
        <circle cx="248" cy="148" r="11" fill="#ff8fa3" stroke="#1e1815" stroke-width="2.2"/>
        <circle cx="272" cy="142" r="12" fill="#ffd166" stroke="#1e1815" stroke-width="2.2"/>
      `);
  }
}
