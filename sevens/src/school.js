// 學校教室背景＋圍觀的學生（程式繪製的 Q 版學生，會跟著牌局歡呼）
const SKIN = ['#ffe3cf', '#ffdcc0', '#f6cfa8', '#ffe9d9', '#eec09a'], HAIR = ['#3a2618', '#2b1d14', '#1c1410', '#141414', '#4a2f1d'];
// 俄羅斯娃娃造型的學生：圓胖娃娃身形，穿學生制服或運動服（沒有頭巾、沒有腮紅）
const UNI = [['#1f3b73', '#d2283d'], ['#1d5a3a', '#1d5a3a'], ['#24324d', '#c0392b'], ['#5a2a6e', '#5a2a6e'], ['#7a1f2b', '#1f3b73']];
const PE = [['#1e64c8', '#0d3f87'], ['#c62828', '#8e1414'], ['#2e7d32', '#1b5e20'], ['#283593', '#141c5e'], ['#ef6c00', '#a84300']];
let seed = 11, uid = 0; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647), pick = a => a[Math.floor(rnd() * a.length)];

function student() {
  const id = 'dl' + (++uid), skin = pick(SKIN), hair = pick(HAIR), girl = rnd() < 0.5, pe = rnd() < 0.4, style = Math.floor(rnd() * 3);
  const outline = 'M50 6 C27 6 20 30 23 54 C10 70 6 102 9 138 C11 160 28 168 50 168 C72 168 89 160 91 138 C94 102 90 70 77 54 C80 30 73 6 50 6 Z';
  let body;
  if (pe) {
    const [c, d] = pick(PE);
    body = `<rect x="0" y="62" width="100" height="110" fill="${c}"/>
<path d="M18 70 L16 150 M82 70 L84 150" stroke="#fff" stroke-width="5"/><path d="M24 72 L22 150 M76 72 L78 150" stroke="#fff" stroke-width="2"/>
<path d="M40 62 L50 76 L60 62" fill="#fff"/><path d="M50 76 V138" stroke="#fff" stroke-width="2"/><circle cx="50" cy="84" r="2" fill="#ddd"/>
<rect x="56" y="88" width="14" height="9" rx="2" fill="#fff"/><path d="M58 92.5 h10" stroke="${c}" stroke-width="2"/>
<rect x="0" y="138" width="100" height="34" fill="${d}"/><path d="M30 140 V170 M70 140 V170" stroke="#fff" stroke-width="3"/>`;
  } else {
    const [col, tie] = pick(UNI);
    body = `<rect x="0" y="62" width="100" height="110" fill="#fbfbf7"/>
<path d="M34 62 L50 84 L66 62 L60 62 L50 76 L40 62 Z" fill="${col}"/>
${girl ? `<path d="M40 82 L50 88 L60 82 L60 94 L50 89 L40 94 Z" fill="${tie}"/><circle cx="50" cy="88" r="3" fill="${tie}"/>` : `<path d="M47 82 H53 L56 116 L50 124 L44 116 Z" fill="${tie}"/>`}
<path d="M50 90 V136" stroke="#d8d8d0" stroke-width="1.5"/><circle cx="50" cy="104" r="1.6" fill="#ccc"/><circle cx="50" cy="118" r="1.6" fill="#ccc"/>
<rect x="60" y="94" width="13" height="6" rx="1.5" fill="${col}"/><path d="M20 70 Q30 100 26 136 M80 70 Q70 100 74 136" stroke="#e6e6de" stroke-width="2" fill="none"/>
<rect x="0" y="136" width="100" height="36" fill="${col}"/>${girl ? '<path d="M22 138 L18 170 M36 138 L34 170 M50 138 V170 M64 138 L66 170 M78 138 L82 170" stroke="rgba(0,0,0,.25)" stroke-width="1.5"/>' : '<path d="M50 138 V170" stroke="rgba(0,0,0,.3)" stroke-width="1.5"/>'}`;
  }
  const hairBack = girl ? (style === 2 ? `<path d="M24 34 Q20 64 28 74 H72 Q80 64 76 34 Z" fill="${hair}"/>` : `<ellipse cx="50" cy="40" rx="30" ry="32" fill="${hair}"/>${style === 1 ? `<circle cx="78" cy="22" r="8" fill="${hair}"/><circle cx="22" cy="22" r="8" fill="${hair}"/>` : ''}`) : `<ellipse cx="50" cy="38" rx="28" ry="30" fill="${hair}"/>`;
  const bangs = girl ? `<path d="M29 44 Q30 20 50 20 Q70 20 71 44 Q64 30 56 33 Q50 27 44 33 Q36 30 29 44 Z" fill="${hair}"/>` : (style === 1 ? `<path d="M28 40 Q30 16 50 16 Q70 16 72 40 Q62 26 50 30 Q38 26 28 40 Z" fill="${hair}"/><path d="M44 18 L48 9 L52 18 L57 8 L60 19 Z" fill="${hair}"/>` : `<path d="M28 42 Q28 18 50 18 Q72 18 72 42 Q66 30 50 31 Q34 30 28 42 Z" fill="${hair}"/>`);
  return `<svg class="stu doll" viewBox="0 0 100 170" style="--d:${(rnd() * 1.2).toFixed(2)}s;--h:${(0.86 + rnd() * 0.22).toFixed(2)}">
<defs><clipPath id="${id}"><path d="${outline}"/></clipPath></defs>
<g clip-path="url(#${id})">${body}<rect x="0" y="0" width="100" height="62" fill="${hair}"/>${hairBack}</g>
<ellipse cx="50" cy="46" rx="19" ry="20" fill="${skin}"/>
${bangs}
${rnd() < 0.5
  ? '<g class="eye"><ellipse cx="43" cy="48" rx="2.6" ry="3.4" fill="#1d1d1d"/><circle cx="43.9" cy="46.8" r=".9" fill="#fff"/><path d="M53.5 48.5 Q57 44.5 60.5 48.5" stroke="#1d1d1d" stroke-width="2.2" fill="none" stroke-linecap="round"/></g>'
  : '<g class="eye"><path d="M39.5 48.5 Q43 44.5 46.5 48.5" stroke="#1d1d1d" stroke-width="2.2" fill="none" stroke-linecap="round"/><ellipse cx="57" cy="48" rx="2.6" ry="3.4" fill="#1d1d1d"/><circle cx="57.9" cy="46.8" r=".9" fill="#fff"/></g>'}
<g class="eye2"><path d="M39 49.5 Q43 43.5 47 49.5 M53 49.5 Q57 43.5 61 49.5" stroke="#1d1d1d" stroke-width="2.4" fill="none" stroke-linecap="round"/></g>
${rnd() < 0.18 ? '<g fill="none" stroke="#333" stroke-width="1.6"><circle cx="43" cy="48" r="5.5"/><circle cx="57" cy="48" r="5.5"/><path d="M48.5 48 H51.5"/></g>' : ''}
<path class="m1" d="M44.5 56 Q50 61.5 55.5 56" stroke="#8a3a2a" stroke-width="2.2" fill="none" stroke-linecap="round"/>
<g class="m2"><path d="M42.5 55 Q50 55.5 57.5 55 Q57 66 50 66.5 Q43 66 42.5 55 Z" fill="#8a2a2a"/><path d="M45.5 62.5 Q50 59.5 54.5 62.5 Q53 66 50 66 Q47 66 45.5 62.5 Z" fill="#ff7b8a"/><path d="M43.5 55.4 H56.5" stroke="#fff" stroke-width="1.6"/></g>
<path d="${outline}" fill="none" stroke="#3b2f22" stroke-width="2.5"/>
<path d="M12 128 Q50 136 88 128" stroke="rgba(255,255,255,.35)" stroke-width="2" fill="none"/>
</svg>`;
}

const SCENE = `<svg class="room" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMin slice" aria-hidden="true">
<defs><linearGradient id="wall" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f3ead2"/><stop offset=".62" stop-color="#e9dcbb"/><stop offset=".62" stop-color="#8bb58f"/><stop offset="1" stop-color="#6f9c74"/></linearGradient>
<linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#7cc4ff"/><stop offset="1" stop-color="#d6f0ff"/></linearGradient>
<linearGradient id="bb" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#2f5a3f"/><stop offset="1" stop-color="#21412d"/></linearGradient></defs>
<rect x="-800" width="3200" height="900" fill="url(#wall)"/>
<g><rect x="40" y="90" width="250" height="300" rx="6" fill="#b88a55"/><rect x="54" y="104" width="222" height="272" fill="url(#sky)"/><path d="M165 104 V376 M54 240 H276" stroke="#b88a55" stroke-width="10"/><ellipse cx="110" cy="320" rx="80" ry="34" fill="#7fc36b"/><ellipse cx="230" cy="335" rx="70" ry="30" fill="#6ab35a"/><circle cx="230" cy="160" r="26" fill="#fff6b0" opacity=".8"/><path d="M80 170 q20 -14 40 0 q16 -12 32 0" stroke="#fff" stroke-width="10" fill="none" stroke-linecap="round" opacity=".85"/></g>
<g><rect x="1310" y="90" width="250" height="300" rx="6" fill="#b88a55"/><rect x="1324" y="104" width="222" height="272" fill="url(#sky)"/><path d="M1435 104 V376 M1324 240 H1546" stroke="#b88a55" stroke-width="10"/><ellipse cx="1400" cy="330" rx="90" ry="34" fill="#7fc36b"/><rect x="1470" y="250" width="14" height="80" fill="#7a5230"/><circle cx="1477" cy="236" r="40" fill="#5aa452"/><path d="M1350 160 q20 -14 40 0 q16 -12 32 0" stroke="#fff" stroke-width="10" fill="none" stroke-linecap="round" opacity=".85"/></g>
<rect x="400" y="60" width="800" height="330" rx="10" fill="#9a6a3a"/><rect x="416" y="76" width="768" height="298" fill="url(#bb)"/><rect x="420" y="374" width="760" height="12" fill="#c69a63"/>
<g fill="#f6f2e4" font-family="'Klee One','Kaiti TC','BiauKai','DFKai-SB',cursive" opacity=".88"><text x="800" y="150" text-anchor="middle" font-size="80" font-weight="700">排 7 接龍大賽</text><text x="800" y="208" text-anchor="middle" font-size="36">誰是今天的大 7 王？</text><text x="470" y="345" font-size="30" opacity=".75">值日生：班長</text><text x="1130" y="345" text-anchor="end" font-size="30" opacity=".75">12 月 11 日</text></g>
<g stroke="#f6f2e4" stroke-width="4" fill="none" opacity=".55"><path d="M500 110 l20 20 m0 -20 l-20 20"/><path d="M1080 110 q20 -16 40 0 t40 0"/></g>
<rect x="430" y="380" width="40" height="8" rx="3" fill="#fff"/><rect x="480" y="381" width="30" height="7" rx="3" fill="#f7a4b6"/>
<circle cx="1260" cy="50" r="0" fill="none"/>
<g transform="translate(800 30)"><circle r="26" fill="#fff" stroke="#6c4a2a" stroke-width="5"/><path d="M0 0 V-16 M0 0 L11 6" stroke="#222" stroke-width="3.5" stroke-linecap="round"/></g>
<g><rect x="320" y="150" width="56" height="74" fill="#ffe08a" transform="rotate(-4 348 187)"/><rect x="1226" y="160" width="58" height="70" fill="#a8e0ff" transform="rotate(5 1255 195)"/><text x="348" y="196" text-anchor="middle" font-size="34" font-weight="900" fill="#c0392b" transform="rotate(-4 348 187)">7</text><text x="1255" y="205" text-anchor="middle" font-size="30" fill="#1d4f91" transform="rotate(5 1255 195)">♠</text></g>
<rect x="-800" y="556" width="3200" height="10" fill="#5b7f60"/>
</svg>`;

export function mountSchool(root, crowd) {
  root.insertAdjacentHTML('afterbegin', SCENE);
  const room = root.querySelector('.room');
  const draw = () => {
    const pt = innerWidth < innerHeight * 1.15, wide = innerWidth > innerHeight * 2; // 超寬螢幕：依高度縮放，黑板不會大到把設定擠出畫面
    room.setAttribute('viewBox', pt ? '360 0 880 600' : wide ? '-400 0 2400 900' : '0 0 1600 900'); room.setAttribute('preserveAspectRatio', pt ? 'xMidYMin meet' : wide ? 'xMidYMin meet' : 'xMidYMin slice');
    const W = innerWidth, sw = parseFloat(getComputedStyle(document.body).getPropertyValue('--stw')) || 70, n = Math.max(7, Math.min(34, Math.ceil(W / (sw * 0.62)) + 1));
    seed = 11; let html = '';
    for (let r = 0; r < 2; r++) { html += `<div class="crow r${r}">`; for (let i = 0; i < n - r; i++) html += student(); html += '</div>'; }
    crowd.innerHTML = html;
  };
  draw(); let t = 0; addEventListener('resize', () => { clearTimeout(t); t = setTimeout(draw, 200); });
  return draw;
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
