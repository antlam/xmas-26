// Placeholder art for each snowman piece, used until a drawing is dropped into
// public/assets/ under the name in src/data/assets.json.
const ball = (fill = 'url(#snowShade)') => `
  <svg viewBox="0 0 100 92" preserveAspectRatio="none">
    <defs><radialGradient id="snowShade" cx="38%" cy="32%" r="75%">
      <stop offset="0" stop-color="#ffffff"/><stop offset="0.7" stop-color="#e6f0ff"/><stop offset="1" stop-color="#b9cdea"/>
    </radialGradient></defs>
    <ellipse cx="50" cy="46" rx="48" ry="44" fill="${fill}" stroke="#a9bfe0" stroke-width="2"/>
  </svg>`;

export const FALLBACK: Record<string, string> = {
  'day02-ball-bottom': ball(),
  'day02-ball-middle': ball(),
  'day02-head': `
    <svg viewBox="0 0 100 92" preserveAspectRatio="none">
      <defs><radialGradient id="headShade" cx="38%" cy="32%" r="75%">
        <stop offset="0" stop-color="#ffffff"/><stop offset="0.7" stop-color="#e6f0ff"/><stop offset="1" stop-color="#b9cdea"/>
      </radialGradient></defs>
      <ellipse cx="50" cy="46" rx="48" ry="44" fill="url(#headShade)" stroke="#a9bfe0" stroke-width="2"/>
      <circle cx="36" cy="36" r="6" fill="#222"/><circle cx="64" cy="36" r="6" fill="#222"/>
      <circle cx="38" cy="34" r="2" fill="#fff"/><circle cx="66" cy="34" r="2" fill="#fff"/>
      <g fill="#333"><circle cx="30" cy="62" r="3.5"/><circle cx="40" cy="68" r="3.5"/><circle cx="50" cy="70" r="3.5"/><circle cx="60" cy="68" r="3.5"/><circle cx="70" cy="62" r="3.5"/></g>
      <ellipse cx="24" cy="52" rx="7" ry="4" fill="#ffb3c0" opacity="0.7"/><ellipse cx="76" cy="52" rx="7" ry="4" fill="#ffb3c0" opacity="0.7"/>
    </svg>`,
  'day02-hat': `
    <svg viewBox="0 0 100 80">
      <rect x="22" y="2" width="56" height="62" rx="6" fill="#26263a"/>
      <rect x="22" y="44" width="56" height="12" fill="#e94b4b"/>
      <circle cx="66" cy="50" r="6" fill="#3fae6b"/><circle cx="72" cy="46" r="3" fill="#e94b4b"/>
      <rect x="2" y="62" width="96" height="14" rx="7" fill="#1b1b2b"/>
    </svg>`,
  'day02-scarf': `
    <svg viewBox="0 0 100 58">
      <path d="M4 10 Q50 30 96 10 L96 26 Q50 46 4 26 Z" fill="#e94b4b"/>
      <path d="M62 30 L74 30 L80 56 L64 56 Z" fill="#e94b4b"/>
      <g stroke="#fff" stroke-width="4"><path d="M24 22 l0 14"/><path d="M50 26 l0 14"/><path d="M76 20 l0 14"/><path d="M66 42 l12 0"/></g>
      <g stroke="#ffd36b" stroke-width="3"><path d="M65 56 l-2 2M70 56 v3M75 56 l2 3"/></g>
    </svg>`,
  'day02-carrot': `
    <svg viewBox="0 0 100 44">
      <path d="M4 22 L96 8 Q100 22 96 36 Z" fill="#ff8a2a" stroke="#d9661a" stroke-width="2"/>
      <g stroke="#d9661a" stroke-width="2"><path d="M40 18 l0 8"/><path d="M62 14 l0 12"/><path d="M80 12 l0 14"/></g>
    </svg>`,
  'day02-button': `
    <svg viewBox="0 0 40 40">
      <circle cx="20" cy="20" r="18" fill="#2b2b33"/><circle cx="14" cy="14" r="5" fill="#ffffff33"/>
    </svg>`,
};
