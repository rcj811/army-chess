// 學校教室背景＋圍觀的學生（程式繪製的 Q 版學生，會跟著牌局歡呼）
const SKIN = ['#ffe3cf', '#ffdcc0', '#f6cfa8', '#ffe9d9'], HAIR = ['#3a2618', '#5b3a22', '#1c1410', '#8a5a2b', '#c98a3a'];
// 俄羅斯娃娃：主色、深一點的邊、圍裙色、花色
const DOLL = [['#e53935', '#a31515', '#fff3c4', '#1e88e5'], ['#1e88e5', '#0d47a1', '#fff8e1', '#e53935'], ['#43a047', '#1b5e20', '#fff3c4', '#e91e63'],
  ['#8e24aa', '#4a148c', '#fce4ec', '#ff9800'], ['#fb8c00', '#bf360c', '#fffde7', '#3949ab'], ['#00897b', '#004d40', '#fff8e1', '#d81b60'], ['#d81b60', '#880e4f', '#fff3e0', '#43a047']];
let seed = 11; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647), pick = a => a[Math.floor(rnd() * a.length)];

function flower(x, y, r, c) {
  let p = ''; for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3; p += `<circle cx="${(x + Math.cos(a) * r).toFixed(1)}" cy="${(y + Math.sin(a) * r).toFixed(1)}" r="${(r * 0.62).toFixed(1)}" fill="${c}"/>`; }
  return p + `<circle cx="${x}" cy="${y}" r="${(r * 0.55).toFixed(1)}" fill="#ffd54f"/>`;
}
function student() {
  const skin = pick(SKIN), hair = pick(HAIR), [main, dark, apron, fl] = pick(DOLL), dots = rnd() < 0.5;
  const outline = 'M50 6 C27 6 20 30 23 54 C10 70 6 102 9 138 C11 160 28 168 50 168 C72 168 89 160 91 138 C94 102 90 70 77 54 C80 30 73 6 50 6 Z';
  return `<svg class="stu doll" viewBox="0 0 100 170" style="--d:${(rnd() * 1.2).toFixed(2)}s;--h:${(0.86 + rnd() * 0.22).toFixed(2)}">
<path d="${outline}" fill="${main}" stroke="${dark}" stroke-width="3"/>
${dots ? `<g fill="#fff" opacity=".55"><circle cx="30" cy="22" r="2.4"/><circle cx="70" cy="22" r="2.4"/><circle cx="50" cy="12" r="2.4"/><circle cx="24" cy="40" r="2"/><circle cx="76" cy="40" r="2"/></g>` : `<path d="M28 18 Q50 4 72 18" stroke="#ffd54f" stroke-width="3" fill="none" stroke-linecap="round"/>`}
<ellipse cx="50" cy="44" rx="22" ry="22" fill="${dark}"/>
<ellipse cx="50" cy="45" rx="18" ry="19" fill="${skin}"/>
<path d="M32 40 Q34 24 50 25 Q66 24 68 40 Q60 31 50 32 Q40 31 32 40 Z" fill="${hair}"/>
<g class="eye"><ellipse cx="43" cy="46" rx="2.6" ry="3.4" fill="#1d1d1d"/><ellipse cx="57" cy="46" rx="2.6" ry="3.4" fill="#1d1d1d"/><circle cx="43.9" cy="44.8" r=".9" fill="#fff"/><circle cx="57.9" cy="44.8" r=".9" fill="#fff"/>
<path d="M39.5 41.5 l-2 -1.6 M60.5 41.5 l2 -1.6" stroke="#1d1d1d" stroke-width="1.2" stroke-linecap="round"/></g>
<circle cx="37" cy="53" r="4.6" fill="#ff5a7a" opacity=".7"/><circle cx="63" cy="53" r="4.6" fill="#ff5a7a" opacity=".7"/>
<path class="m1" d="M46 56 Q50 59.5 54 56" stroke="#c2185b" stroke-width="2.2" fill="none" stroke-linecap="round"/>
<ellipse class="m2" cx="50" cy="58" rx="3.6" ry="4.4" fill="#b71c1c"/>
<path d="M40 66 L50 72 L60 66 L56 78 L50 74 L44 78 Z" fill="${dark}"/>
<path d="M30 80 C26 100 26 132 32 152 Q50 160 68 152 C74 132 74 100 70 80 Q50 72 30 80 Z" fill="${apron}" stroke="${dark}" stroke-width="2"/>
${flower(50, 108, 8, fl)}${flower(38, 132, 5, main)}${flower(62, 132, 5, main)}
<path d="M44 96 q-8 -6 -12 2 q8 4 12 -2 Z M56 96 q8 -6 12 2 q-8 4 -12 -2 Z" fill="#43a047"/>
<path d="M14 150 Q50 160 86 150" stroke="#ffd54f" stroke-width="4" fill="none"/>
</svg>`;
}

const SCENE = `<svg class="room" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMin slice" aria-hidden="true">
<defs><linearGradient id="wall" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f3ead2"/><stop offset=".62" stop-color="#e9dcbb"/><stop offset=".62" stop-color="#8bb58f"/><stop offset="1" stop-color="#6f9c74"/></linearGradient>
<linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#7cc4ff"/><stop offset="1" stop-color="#d6f0ff"/></linearGradient>
<linearGradient id="bb" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#2f5a3f"/><stop offset="1" stop-color="#21412d"/></linearGradient></defs>
<rect width="1600" height="900" fill="url(#wall)"/>
<g><rect x="40" y="90" width="250" height="300" rx="6" fill="#b88a55"/><rect x="54" y="104" width="222" height="272" fill="url(#sky)"/><path d="M165 104 V376 M54 240 H276" stroke="#b88a55" stroke-width="10"/><ellipse cx="110" cy="320" rx="80" ry="34" fill="#7fc36b"/><ellipse cx="230" cy="335" rx="70" ry="30" fill="#6ab35a"/><circle cx="230" cy="160" r="26" fill="#fff6b0" opacity=".8"/><path d="M80 170 q20 -14 40 0 q16 -12 32 0" stroke="#fff" stroke-width="10" fill="none" stroke-linecap="round" opacity=".85"/></g>
<g><rect x="1310" y="90" width="250" height="300" rx="6" fill="#b88a55"/><rect x="1324" y="104" width="222" height="272" fill="url(#sky)"/><path d="M1435 104 V376 M1324 240 H1546" stroke="#b88a55" stroke-width="10"/><ellipse cx="1400" cy="330" rx="90" ry="34" fill="#7fc36b"/><rect x="1470" y="250" width="14" height="80" fill="#7a5230"/><circle cx="1477" cy="236" r="40" fill="#5aa452"/><path d="M1350 160 q20 -14 40 0 q16 -12 32 0" stroke="#fff" stroke-width="10" fill="none" stroke-linecap="round" opacity=".85"/></g>
<rect x="400" y="60" width="800" height="330" rx="10" fill="#9a6a3a"/><rect x="416" y="76" width="768" height="298" fill="url(#bb)"/><rect x="420" y="374" width="760" height="12" fill="#c69a63"/>
<g fill="#f6f2e4" font-family="'Klee One','Kaiti TC','BiauKai','DFKai-SB',cursive" opacity=".88"><text x="800" y="175" text-anchor="middle" font-size="86" font-weight="700">排 7 接龍大賽</text><text x="800" y="250" text-anchor="middle" font-size="40">誰是今天的大 7 王？</text><text x="470" y="345" font-size="30" opacity=".75">值日生：班長</text><text x="1130" y="345" text-anchor="end" font-size="30" opacity=".75">12 月 11 日</text></g>
<g stroke="#f6f2e4" stroke-width="4" fill="none" opacity=".55"><path d="M500 110 l20 20 m0 -20 l-20 20"/><path d="M1080 110 q20 -16 40 0 t40 0"/></g>
<rect x="430" y="380" width="40" height="8" rx="3" fill="#fff"/><rect x="480" y="381" width="30" height="7" rx="3" fill="#f7a4b6"/>
<circle cx="1260" cy="50" r="0" fill="none"/>
<g transform="translate(800 30)"><circle r="26" fill="#fff" stroke="#6c4a2a" stroke-width="5"/><path d="M0 0 V-16 M0 0 L11 6" stroke="#222" stroke-width="3.5" stroke-linecap="round"/></g>
<g><rect x="320" y="150" width="56" height="74" fill="#ffe08a" transform="rotate(-4 348 187)"/><rect x="1226" y="160" width="58" height="70" fill="#a8e0ff" transform="rotate(5 1255 195)"/><text x="348" y="196" text-anchor="middle" font-size="34" font-weight="900" fill="#c0392b" transform="rotate(-4 348 187)">7</text><text x="1255" y="205" text-anchor="middle" font-size="30" fill="#1d4f91" transform="rotate(5 1255 195)">♠</text></g>
<rect y="556" width="1600" height="10" fill="#5b7f60"/>
</svg>`;

export function mountSchool(root, crowd) {
  root.insertAdjacentHTML('afterbegin', SCENE);
  const room = root.querySelector('.room');
  const draw = () => {
    room.setAttribute('viewBox', innerWidth < innerHeight * 1.15 ? '360 0 880 600' : '0 0 1600 900'); room.setAttribute('preserveAspectRatio', innerWidth < innerHeight * 1.15 ? 'xMidYMin meet' : 'xMidYMin slice');
    const W = innerWidth, n = Math.max(6, Math.min(18, Math.round(W / 74)));
    seed = 11; let html = '';
    for (let r = 0; r < 2; r++) { html += `<div class="crow r${r}">`; for (let i = 0; i < n - r; i++) html += student(); html += '</div>'; }
    crowd.innerHTML = html;
  };
  draw(); let t = 0; addEventListener('resize', () => { clearTimeout(t); t = setTimeout(draw, 200); });
}
// 王座旁邊歡呼的同學（每個人跳的節奏錯開）
export function fans(n, from = 300) { seed = from; let h = ''; for (let i = 0; i < n; i++) h += student().replace('class="stu doll"', 'class="stu doll yay2"'); return h; }
// 學生歡呼：small＝幾個人跳一下，big＝全班舉手跳
export function cheer(crowd, big) {
  const all = [...crowd.querySelectorAll('.stu')]; if (!all.length) return;
  const who = big ? all : all.filter(() => Math.random() < 0.35);
  for (const s of who) { s.classList.remove('yay', 'yay2'); void s.getBoundingClientRect(); s.classList.add(big ? 'yay2' : 'yay'); }
  setTimeout(() => who.forEach(s => s.classList.remove('yay')), 1500);
}
export function calm(crowd) { crowd.querySelectorAll('.stu').forEach(s => s.classList.remove('yay', 'yay2')); }
