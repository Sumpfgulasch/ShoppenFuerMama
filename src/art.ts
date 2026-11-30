// Flache Figuren als SVG, komplett im Code.
type Who = 'mama' | 'sunny' | 'timmy';

const looks: Record<Who, { hair: string; top: string; skin: string; long: boolean }> = {
  mama: { hair: '#6b3b2a', top: '#ff6fa8', skin: '#f6c7a5', long: true },
  sunny: { hair: '#f4c95d', top: '#c8a2f0', skin: '#f9d7bd', long: true },
  timmy: { hair: '#3b2a20', top: '#3d7be0', skin: '#f2c19c', long: false },
};

export function person(who: Who): string {
  const l = looks[who];
  const hairBack = l.long ? `<path d="M24 62 Q18 18 60 14 Q102 18 96 62 L100 118 Q60 128 20 118 Z" fill="${l.hair}"/>` : '';
  const fringe = l.long
    ? `<path d="M31 58 Q32 24 60 24 Q90 24 89 58 Q78 36 60 38 Q42 37 31 58Z" fill="${l.hair}"/>`
    : `<path d="M31 56 Q30 22 60 22 Q92 22 89 56 Q84 40 70 40 Q66 34 56 38 Q40 36 31 56Z" fill="${l.hair}"/>`;
  const extra =
    who === 'mama'
      ? `<rect x="36" y="30" width="20" height="11" rx="5" fill="#2b2235"/><rect x="64" y="30" width="20" height="11" rx="5" fill="#2b2235"/><rect x="55" y="33" width="10" height="3" fill="#2b2235"/>
         <path d="M60 130 l-6 -6 a4 4 0 0 1 6 -5 a4 4 0 0 1 6 5z" fill="#ffd34d"/>`
      : who === 'sunny'
        ? `<path d="M30 40 Q60 22 90 40" stroke="#fff" stroke-width="6" fill="none"/><circle cx="84" cy="36" r="7" fill="#ff8fc7"/><circle cx="84" cy="36" r="3" fill="#ffe066"/>
           <text x="4" y="30" font-size="16">✨</text><text x="98" y="90" font-size="14">✨</text>`
        : `<path d="M22 160 Q24 120 40 116 L60 136 L80 116 Q96 120 98 160Z" fill="#2f63bd"/>`;
  return `<svg viewBox="0 0 120 160" xmlns="http://www.w3.org/2000/svg">
    ${hairBack}
    <path d="M18 160 Q20 116 60 112 Q100 116 102 160 Z" fill="${l.top}"/>
    <rect x="52" y="88" width="16" height="26" rx="6" fill="${l.skin}"/>
    <ellipse cx="60" cy="62" rx="28" ry="32" fill="${l.skin}"/>
    ${fringe}
    <circle cx="49" cy="64" r="3.4" fill="#2b2235"/><circle cx="71" cy="64" r="3.4" fill="#2b2235"/>
    <circle cx="42" cy="75" r="5.5" fill="#ff8a9a" opacity=".45"/><circle cx="78" cy="75" r="5.5" fill="#ff8a9a" opacity=".45"/>
    <path d="M50 80 Q60 89 70 80" stroke="#2b2235" stroke-width="3" fill="none" stroke-linecap="round"/>
    ${extra}
  </svg>`;
}

export const boxes = `<svg viewBox="0 0 160 90" xmlns="http://www.w3.org/2000/svg">
  <rect x="4" y="38" width="60" height="48" fill="#c99a5b"/><rect x="4" y="38" width="60" height="8" fill="#b4844a"/>
  <rect x="70" y="20" width="80" height="66" fill="#d8aa6a"/><rect x="70" y="20" width="80" height="9" fill="#b4844a"/>
  <rect x="104" y="20" width="10" height="66" fill="#e9c58f"/><text x="82" y="64" font-size="13" fill="#7a5426">KÜCHE</text>
  <rect x="20" y="8" width="38" height="30" fill="#e2b779"/><text x="23" y="28" font-size="10" fill="#7a5426">STEINE</text>
</svg>`;

export const door = `<svg viewBox="0 0 120 200" xmlns="http://www.w3.org/2000/svg">
  <rect x="0" y="0" width="120" height="200" fill="#8a6a55"/>
  <rect x="12" y="12" width="96" height="188" fill="#5e3d2b"/>
  <rect x="24" y="28" width="72" height="60" rx="4" fill="#6f4a35"/><rect x="24" y="104" width="72" height="80" rx="4" fill="#6f4a35"/>
  <circle cx="92" cy="110" r="5" fill="#ffd34d"/>
  <rect x="40" y="-4" width="40" height="14" fill="#fff"/><text x="44" y="7" font-size="9" fill="#333">PAPA</text>
</svg>`;
