// 找不同：十種主題場景。畫面座標固定 800×600（4:3）。
// bg(P)：背景 SVG（P 是這張圖專用的 id 前綴，兩張圖放在同一頁才不會互搶 id）。背景兩邊一模一樣，不同處只出在物件上。
// zones：物件可以放的區域。x,y,w,h 是物件「中心點」可以落的範圍；base 有值時物件底部貼齊這條線（放在架子、桌面上）。
//   min/max 物件大小、n 基本數量、pool 可用的物件（Twemoji）。
export const W = 800, H = 600;

// 固定種子的亂數：背景的星星、雪花每次都一樣，兩張圖才會相同
function dots(seed, n, x0, y0, w, h, rMin, rMax, fill, op = 1) {
  let s = seed; const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  let out = '';
  for (let i = 0; i < n; i++) out += `<circle cx="${(x0 + r() * w).toFixed(1)}" cy="${(y0 + r() * h).toFixed(1)}" r="${(rMin + r() * (rMax - rMin)).toFixed(1)}" fill="${fill}" opacity="${(op * (0.5 + r() * 0.5)).toFixed(2)}"/>`;
  return out;
}
const lg = (id, a, b, x2 = 0, y2 = 1) => `<linearGradient id="${id}" x1="0" y1="0" x2="${x2}" y2="${y2}"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient>`;

export const THEMES = [
  {
    id: 'beach', name: '夏日海灘',
    bg: P => `<defs>${lg(P + 's', '#5fbff5', '#d8f2ff')}${lg(P + 'w', '#1b8fd0', '#56c3ee')}${lg(P + 'd', '#f8e2a6', '#e6c172')}</defs>
<rect width="800" height="600" fill="url(#${P}s)"/>
<circle cx="680" cy="70" r="120" fill="#fff6c9" opacity=".35"/>
<path d="M0 232 Q90 200 170 226 T330 222 L330 236 L0 236Z" fill="#5aa86a" opacity=".75"/>
<path d="M520 236 Q600 196 690 220 T800 214 L800 236Z" fill="#4b9a5e" opacity=".7"/>
<rect y="232" width="800" height="116" fill="url(#${P}w)"/>
<path d="M0 262 q25 -8 50 0 t50 0 t50 0 t50 0 t50 0 t50 0 t50 0 t50 0 t50 0 t50 0 t50 0 t50 0 t50 0 t50 0 t50 0 t50 0" stroke="#fff" stroke-width="3" fill="none" opacity=".35"/>
<path d="M25 300 q25 -8 50 0 t50 0 t50 0 t50 0 t50 0 t50 0 t50 0 t50 0 t50 0 t50 0 t50 0 t50 0 t50 0 t50 0 t50 0" stroke="#fff" stroke-width="3" fill="none" opacity=".3"/>
<path d="M0 342 Q100 326 200 338 T400 334 T600 340 T800 332 L800 600 L0 600Z" fill="url(#${P}d)"/>
<path d="M0 342 Q100 326 200 338 T400 334 T600 340 T800 332" stroke="#fff" stroke-width="6" fill="none" opacity=".7"/>
${dots(7, 70, 0, 360, 800, 240, 1.2, 2.6, '#c99a4c', 0.7)}`,
    zones: [
      { x: 60, y: 50, w: 680, h: 130, min: 62, max: 84, n: 3, pool: ['☀️', '☁️', '🕊️', '✈️', '🪁', '🎈', '🦜', '🚁'] },
      { x: 60, y: 262, w: 680, h: 52, min: 60, max: 80, n: 3, pool: ['⛵', '🚤', '🐬', '🐳', '🛥️', '🛟', '🦈'] },
      { x: 60, y: 400, w: 680, h: 160, min: 66, max: 104, n: 9, pool: ['⛱️', '🦀', '🐚', '🏐', '🍉', '🩴', '🪣', '🏰', '🌴', '🦩', '🍹', '🕶️', '⭐', '🐢', '🥥', '🍦', '🧴', '👒', '🐙', '📻'] },
    ],
  },
  {
    id: 'picnic', name: '森林野餐',
    bg: P => `<defs>${lg(P + 's', '#a9dcff', '#eef8e4')}${lg(P + 'g', '#93d46f', '#4f9e45')}
<pattern id="${P}c" width="40" height="40" patternUnits="userSpaceOnUse" patternTransform="skewX(-30)"><rect width="40" height="40" fill="#fff4f0"/><rect width="20" height="20" fill="#e0453a"/><rect x="20" y="20" width="20" height="20" fill="#e0453a"/></pattern></defs>
<rect width="800" height="600" fill="url(#${P}s)"/>
<ellipse cx="160" cy="300" rx="320" ry="110" fill="#a6d78d"/><ellipse cx="640" cy="310" rx="360" ry="120" fill="#8fca78"/>
<path d="M40 296 l30 -70 l30 70Z M120 300 l26 -60 l26 60Z M620 304 l34 -80 l34 80Z M700 300 l28 -64 l28 64Z" fill="#5d9e57" opacity=".8"/>
<rect y="296" width="800" height="304" fill="url(#${P}g)"/>
<polygon points="250,430 640,430 700,560 190,560" fill="url(#${P}c)" opacity=".92"/>
${dots(11, 60, 0, 310, 800, 290, 1.5, 3, '#3f8a3a', 0.6)}`,
    zones: [
      { x: 60, y: 50, w: 680, h: 150, min: 60, max: 80, n: 3, pool: ['☀️', '☁️', '🦅', '🐦', '🦋', '🐝', '🎈', '🪁'] },
      { x: 50, y: 320, w: 700, h: 90, min: 70, max: 108, n: 5, pool: ['🌳', '🌲', '🍄', '🌻', '🌷', '🦊', '🐇', '🦔', '🐿️', '🦌', '🪵', '🐻', '🌼', '⛺'] },
      { x: 220, y: 450, w: 440, h: 90, min: 62, max: 86, n: 6, pool: ['🧺', '🥪', '🍎', '🧃', '🍓', '🥐', '🫖', '🍌', '🍇', '🧁', '🍉', '🥤', '🍙', '🧀'] },
      { x: 50, y: 480, w: 700, h: 90, min: 56, max: 78, n: 2, pool: ['🐌', '🐞', '🐸', '🦆', '🌸', '🍀'] },
    ],
  },
  {
    id: 'kitchen', name: '溫馨廚房',
    bg: P => `<defs><pattern id="${P}t" width="50" height="50" patternUnits="userSpaceOnUse"><rect width="50" height="50" fill="#fbe9d0"/><rect width="49" height="49" fill="#fff3e2"/></pattern>${lg(P + 'k', '#b77a45', '#8a5428')}${lg(P + 'c', '#e7d3b5', '#cdb38d')}</defs>
<rect width="800" height="600" fill="url(#${P}t)"/>
<rect x="590" y="40" width="170" height="130" rx="8" fill="#9fd6ff" stroke="#fff" stroke-width="10"/><path d="M675 40 v130 M590 105 h170" stroke="#fff" stroke-width="8"/>
<rect x="30" y="168" width="520" height="16" rx="4" fill="url(#${P}k)"/><rect x="250" y="300" width="520" height="16" rx="4" fill="url(#${P}k)"/>
<path d="M60 184 l12 22 M520 184 l-12 22 M280 316 l12 22 M740 316 l-12 22" stroke="#7a4a22" stroke-width="6"/>
<rect y="460" width="800" height="26" fill="url(#${P}c)"/><rect y="486" width="800" height="114" fill="#a86a3a"/>
<path d="M200 492 v102 M400 492 v102 M600 492 v102" stroke="#86502a" stroke-width="5"/>
<circle cx="180" cy="540" r="6" fill="#f0d48a"/><circle cx="220" cy="540" r="6" fill="#f0d48a"/><circle cx="380" cy="540" r="6" fill="#f0d48a"/><circle cx="420" cy="540" r="6" fill="#f0d48a"/><circle cx="580" cy="540" r="6" fill="#f0d48a"/><circle cx="620" cy="540" r="6" fill="#f0d48a"/>`,
    zones: [
      { x: 70, base: 170, w: 440, min: 60, max: 80, n: 4, pool: ['🫙', '🍯', '🧂', '🥫', '☕', '🫖', '🍶', '🪴', '⏰', '🥣', '🍾', '🧉'] },
      { x: 290, base: 302, w: 440, min: 60, max: 80, n: 4, pool: ['🫙', '🍯', '🧂', '🥫', '☕', '🍶', '🪴', '🥛', '🧃', '🍵', '🍪', '🫒'] },
      { x: 50, base: 466, w: 700, min: 66, max: 96, n: 7, pool: ['🍳', '🥘', '🍞', '🧀', '🥚', '🥕', '🍅', '🍆', '🥦', '🍋', '🍌', '🍇', '🍍', '🧁', '🍰', '🥐', '🍉', '🌶️', '🥑', '🍠'] },
      { x: 40, y: 260, w: 180, h: 120, min: 58, max: 74, n: 1, pool: ['🕰️', '🖼️', '📅', '🧲'] },
    ],
  },
  {
    id: 'market', name: '熱鬧夜市',
    bg: P => `<defs>${lg(P + 's', '#14103a', '#43276e')}${lg(P + 'b', '#c0392b', '#8e2219')}${lg(P + 'k', '#7a4a24', '#4b2a12')}</defs>
<rect width="800" height="600" fill="url(#${P}s)"/>
${dots(3, 80, 0, 0, 800, 200, 0.8, 2, '#fff', 0.9)}
<path d="M0 60 Q200 120 400 70 T800 80" stroke="#2c2350" stroke-width="3" fill="none"/>
${[...Array(14)].map((_, i) => { const x = 30 + i * 56, y = 60 + Math.sin(i * 0.9) * 22 + 22; return `<circle cx="${x}" cy="${y}" r="6" fill="${['#ffcf4a', '#ff6b6b', '#6be3ff', '#9dff7a'][i % 4]}"/><circle cx="${x}" cy="${y}" r="14" fill="${['#ffcf4a', '#ff6b6b', '#6be3ff', '#9dff7a'][i % 4]}" opacity=".18"/>`; }).join('')}
<rect x="0" y="210" width="800" height="18" fill="#3a1d10"/>
${[...Array(10)].map((_, i) => `<path d="M${i * 80} 228 h80 v34 q-40 22 -80 0Z" fill="${i % 2 ? '#fff4e6' : '#d8382b'}"/>`).join('')}
<rect y="262" width="800" height="200" fill="#2a1c3f"/>
<rect x="300" y="290" width="200" height="56" rx="12" fill="none" stroke="#ff4fd8" stroke-width="5"/><text x="400" y="330" text-anchor="middle" font-size="34" font-weight="900" fill="#ffb3f0" font-family="Noto Sans TC,PingFang TC,sans-serif">夜市小吃</text>
<rect y="450" width="800" height="22" fill="#5e3416"/><rect y="472" width="800" height="128" fill="url(#${P}k)"/>
<path d="M0 520 h800 M0 562 h800" stroke="#3b1f0b" stroke-width="3"/>`,
    zones: [
      { x: 70, y: 140, w: 660, h: 40, min: 56, max: 76, n: 3, pool: ['🌙', '🏮', '🎆', '⭐', '🎇', '🪅'] },
      { x: 40, y: 290, w: 220, h: 120, min: 60, max: 80, n: 2, pool: ['🎯', '🧸', '🎁', '🪀', '🎈', '🪆', '🎲'] },
      { x: 540, y: 290, w: 220, h: 120, min: 60, max: 80, n: 2, pool: ['🎯', '🧸', '🎁', '🪀', '🎈', '🪆', '🎲'] },
      { x: 50, base: 456, w: 700, min: 66, max: 94, n: 7, pool: ['🍢', '🍡', '🍧', '🧋', '🥟', '🍜', '🌽', '🦑', '🍗', '🍭', '🍬', '🍙', '🍤', '🥤', '🍠', '🌭', '🍦'] },
      { x: 50, y: 520, w: 700, h: 50, min: 58, max: 78, n: 2, pool: ['🐟', '🪙', '🎟️', '🛴', '🐈'] },
    ],
  },
  {
    id: 'sea', name: '海底世界',
    bg: P => `<defs>${lg(P + 'w', '#0f78b4', '#05304f')}${lg(P + 'd', '#e6d29b', '#c4a865')}${lg(P + 'r', '#ffffff', '#ffffff00')}</defs>
<rect width="800" height="600" fill="url(#${P}w)"/>
<polygon points="120,0 200,0 340,600 180,600" fill="url(#${P}r)" opacity=".10"/><polygon points="420,0 470,0 600,600 470,600" fill="url(#${P}r)" opacity=".08"/><polygon points="650,0 720,0 790,600 660,600" fill="url(#${P}r)" opacity=".07"/>
${dots(5, 40, 0, 0, 800, 520, 2, 6, '#bfe8ff', 0.35)}
<path d="M0 530 Q120 500 260 524 T520 518 T800 528 L800 600 L0 600Z" fill="url(#${P}d)"/>
<path d="M40 540 q-14 -40 6 -80 q-20 -30 0 -70 M760 540 q14 -40 -6 -80 q20 -36 0 -70 M420 530 q-12 -30 4 -60" stroke="#2f9a63" stroke-width="10" fill="none" stroke-linecap="round" opacity=".85"/>`,
    zones: [
      { x: 70, y: 60, w: 660, h: 380, min: 62, max: 100, n: 11, pool: ['🐠', '🐟', '🐡', '🦈', '🐙', '🦑', '🦐', '🐢', '🪼', '🐳', '🐬', '🦭', '🐋', '🧜', '🫧', '🤿', '🚢', '🦞'] },
      { x: 70, base: 560, w: 660, min: 60, max: 86, n: 5, pool: ['🐚', '🪸', '🦀', '⚓', '💎', '🗝️', '🦞', '🏺', '⭐', '🪙', '🧰'] },
    ],
  },
  {
    id: 'farm', name: '歡樂農場',
    bg: P => `<defs>${lg(P + 's', '#8fd0ff', '#e6f6ff')}${lg(P + 'g', '#9bd56c', '#5aa43e')}</defs>
<rect width="800" height="600" fill="url(#${P}s)"/>
<ellipse cx="200" cy="290" rx="330" ry="90" fill="#b5df8c"/><ellipse cx="620" cy="300" rx="320" ry="100" fill="#a2d47a"/>
<g transform="translate(560 170)"><rect x="0" y="50" width="150" height="100" fill="#c63b2f"/><polygon points="-14,54 75,-4 164,54" fill="#8e2a20"/><rect x="52" y="86" width="46" height="64" fill="#fff3e0"/><path d="M52 86 l46 64 M98 86 l-46 64" stroke="#c63b2f" stroke-width="5"/><rect x="62" y="14" width="26" height="24" fill="#fff3e0"/></g>
<rect y="310" width="800" height="290" fill="url(#${P}g)"/>
<path d="M0 352 h800 M0 384 h800" stroke="#e8d1a4" stroke-width="7"/>
${[...Array(17)].map((_, i) => `<rect x="${i * 50}" y="336" width="10" height="60" rx="3" fill="#f0dcb2"/>`).join('')}
${dots(13, 50, 0, 410, 800, 190, 1.5, 3, '#3e8a2e', 0.6)}`,
    zones: [
      { x: 60, y: 50, w: 460, h: 130, min: 60, max: 80, n: 3, pool: ['☀️', '☁️', '🐦', '🚁', '🦅', '🎈', '🌈'] },
      { x: 50, y: 440, w: 700, h: 120, min: 68, max: 108, n: 10, pool: ['🐄', '🐖', '🐑', '🐓', '🐤', '🐎', '🐐', '🦆', '🚜', '🌽', '🎃', '🌾', '🐕', '🐈', '🦃', '🐇', '🥕', '🪣', '🧑‍🌾', '🐁'] },
      { x: 50, y: 250, w: 460, h: 40, min: 60, max: 84, n: 2, pool: ['🌳', '🏡', '🌻', '🪵', '🌲'] },
    ],
  },
  {
    id: 'city', name: '城市街景',
    bg: P => `<defs>${lg(P + 's', '#7ec8ff', '#f3fbff')}</defs>
<rect width="800" height="600" fill="url(#${P}s)"/>
<path d="M0 340 V250 h60 v-40 h50 v60 h40 v-90 h70 v120 h50 v-60 h60 v80 h50 v-110 h80 v100 h50 v-50 h60 v70 h70 v-80 h60 v100 h50 v50Z" fill="#b9d3e6"/>
<rect y="338" width="800" height="44" fill="#d9cfbf"/><path d="M0 382 h800" stroke="#a89b88" stroke-width="4"/>
<rect y="382" width="800" height="128" fill="#5b6470"/>
${[...Array(10)].map((_, i) => `<rect x="${i * 84 + 14}" y="442" width="48" height="8" rx="3" fill="#f6e27a"/>`).join('')}
<rect y="510" width="800" height="90" fill="#d9cfbf"/><path d="M0 510 h800" stroke="#a89b88" stroke-width="4"/>
${[...Array(8)].map((_, i) => `<path d="M${i * 100} 510 v90" stroke="#c4b8a6" stroke-width="3"/>`).join('')}`,
    zones: [
      { x: 60, y: 50, w: 680, h: 100, min: 58, max: 78, n: 3, pool: ['☁️', '✈️', '🎈', '🌈', '🚁', '🕊️', '☀️'] },
      { x: 60, base: 346, w: 680, min: 84, max: 120, n: 4, pool: ['🏠', '🏢', '🏫', '🏥', '🎡', '🏪', '⛲', '🏦', '🌳', '🗼', '🎠'] },
      { x: 60, y: 410, w: 680, h: 70, min: 68, max: 96, n: 4, pool: ['🚗', '🚌', '🚕', '🚒', '🚓', '🚑', '🚚', '🛵', '🚲', '🚙'] },
      { x: 60, y: 540, w: 680, h: 30, min: 58, max: 78, n: 3, pool: ['🐕', '🛴', '🛹', '🚦', '🌷', '🗑️', '📮', '🐈', '🪧'] },
    ],
  },
  {
    id: 'space', name: '外太空探險',
    bg: P => `<defs>${lg(P + 's', '#090725', '#22145a')}<radialGradient id="${P}n"><stop offset="0" stop-color="#c04bff" stop-opacity=".55"/><stop offset="1" stop-color="#c04bff" stop-opacity="0"/></radialGradient><radialGradient id="${P}m"><stop offset="0" stop-color="#2fd2ff" stop-opacity=".45"/><stop offset="1" stop-color="#2fd2ff" stop-opacity="0"/></radialGradient></defs>
<rect width="800" height="600" fill="url(#${P}s)"/>
<ellipse cx="200" cy="200" rx="260" ry="150" fill="url(#${P}n)"/><ellipse cx="610" cy="420" rx="280" ry="160" fill="url(#${P}m)"/>
${dots(17, 140, 0, 0, 800, 600, 0.6, 2, '#fff', 1)}
<path d="M0 560 Q200 520 400 548 T800 540 L800 600 L0 600Z" fill="#6b5a8e"/>
<circle cx="120" cy="575" r="16" fill="#574977"/><circle cx="520" cy="570" r="22" fill="#574977"/><circle cx="700" cy="582" r="12" fill="#574977"/>`,
    zones: [
      { x: 70, y: 60, w: 660, h: 420, min: 62, max: 110, n: 13, pool: ['🪐', '🌍', '🌙', '☄️', '⭐', '🌟', '🚀', '🛸', '🛰️', '👽', '👾', '🤖', '🌞', '🔭', '🧑‍🚀', '🌕', '🌎', '💫', '🌠'] },
      { x: 80, base: 556, w: 640, min: 58, max: 76, n: 2, pool: ['🪨', '🛞', '🔭', '🚩', '💎'] },
    ],
  },
  {
    id: 'toys', name: '玩具房',
    bg: P => `<defs><pattern id="${P}p" width="60" height="60" patternUnits="userSpaceOnUse"><rect width="60" height="60" fill="#ffe8de"/><circle cx="15" cy="15" r="5" fill="#ffd2c2"/><circle cx="45" cy="45" r="5" fill="#ffd2c2"/></pattern>${lg(P + 'f', '#d9a46b', '#b97f45')}</defs>
<rect width="800" height="600" fill="url(#${P}p)"/>
<rect x="40" y="160" width="330" height="14" rx="4" fill="#7c5bd6"/><rect x="430" y="160" width="330" height="14" rx="4" fill="#2fb3a3"/>
<rect x="40" y="300" width="330" height="14" rx="4" fill="#f0a52a"/><rect x="430" y="300" width="330" height="14" rx="4" fill="#e8546a"/>
<rect y="420" width="800" height="180" fill="url(#${P}f)"/>
${[...Array(9)].map((_, i) => `<path d="M${i * 100 - 30} 420 l60 180" stroke="#a46e3b" stroke-width="3"/>`).join('')}
<ellipse cx="400" cy="520" rx="320" ry="62" fill="#5ab3e6" opacity=".85"/><ellipse cx="400" cy="520" rx="270" ry="44" fill="none" stroke="#fff" stroke-width="6" stroke-dasharray="14 10" opacity=".8"/>`,
    zones: [
      { x: 70, base: 162, w: 270, min: 56, max: 76, n: 3, pool: ['📚', '🧸', '🪀', '🎲', '🧩', '🪆', '🕰️', '📷', '🎨', '🦖', '🚂'] },
      { x: 460, base: 162, w: 270, min: 56, max: 76, n: 3, pool: ['📚', '🎸', '🎺', '🥁', '🎮', '🖍️', '🪅', '🤖', '🧮', '🔮'] },
      { x: 70, base: 302, w: 270, min: 56, max: 76, n: 2, pool: ['🪁', '🎹', '🪃', '🛸', '⚽', '🏀', '🎾'] },
      { x: 460, base: 302, w: 270, min: 56, max: 76, n: 2, pool: ['🦄', '🐉', '🎁', '🧃', '🪄', '🎻'] },
      { x: 60, y: 470, w: 680, h: 90, min: 64, max: 96, n: 6, pool: ['🚂', '🦖', '🏀', '⚽', '🛼', '🧸', '🚗', '🪀', '🎲', '🧩', '🪇', '🛹', '🦕', '🎈', '🪁'] },
    ],
  },
  {
    id: 'snow', name: '雪地冬天',
    bg: P => `<defs>${lg(P + 's', '#bcdcf3', '#f2f9ff')}${lg(P + 'g', '#ffffff', '#dceaf6')}</defs>
<rect width="800" height="600" fill="url(#${P}s)"/>
<polygon points="0,320 120,170 220,290 330,140 470,320" fill="#9fbad3"/><polygon points="120,170 150,206 130,214 104,196" fill="#fff"/><polygon points="330,140 368,190 340,196 300,178" fill="#fff"/>
<polygon points="380,320 540,160 650,280 720,200 800,280 800,320" fill="#b3cbe0"/><polygon points="540,160 576,198 548,206 512,190" fill="#fff"/>
<path d="M0 320 Q200 290 400 318 T800 310 L800 600 L0 600Z" fill="url(#${P}g)"/>
<path d="M0 420 Q240 390 480 424 T800 416" stroke="#cfe0ef" stroke-width="5" fill="none"/>
${dots(23, 90, 0, 0, 800, 600, 1.5, 4, '#fff', 0.95)}`,
    zones: [
      { x: 60, y: 50, w: 680, h: 90, min: 56, max: 76, n: 3, pool: ['❄️', '☁️', '🌙', '🦉', '🎈', '🌨️'] },
      { x: 50, y: 360, w: 700, h: 200, min: 66, max: 106, n: 11, pool: ['☃️', '⛄', '🎄', '🧣', '🧤', '🐧', '🦌', '🛷', '⛷️', '🎿', '🎁', '🏠', '🐻‍❄️', '🔔', '🦭', '🧊', '🍵', '🦊', '🐕', '⛸️'] },
    ],
  },
];

export const ALL_EMOJI = [...new Set(THEMES.flatMap(t => t.zones.flatMap(z => z.pool)))];
