// 學校教室背景＋圍觀的學生（程式繪製的 Q 版學生，會跟著牌局歡呼）
const SKIN = ['#ffdcc0', '#f6cfa8', '#eec09a', '#ffe3cf', '#e7b48c'], HAIR = ['#1c1410', '#2b1d14', '#3a2618', '#141414', '#4a2f1d', '#5b3a22'];
const UNI = [['#ffffff', '#1f3b73'], ['#ffffff', '#1d5a3a'], ['#f4f7ff', '#7a1f2b'], ['#2f5fb3', '#ffffff'], ['#e9eef5', '#24324d']];
let seed = 11; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647), pick = a => a[Math.floor(rnd() * a.length)];

function student(i) {
  const skin = pick(SKIN), hair = pick(HAIR), [shirt, col] = pick(UNI), girl = rnd() < 0.5, style = Math.floor(rnd() * 4), glasses = rnd() < 0.22;
  const hairBack = girl ? (style % 2 ? `<path d="M22 52 Q20 92 30 104 H70 Q80 92 78 52 Z" fill="${hair}"/>` : `<path d="M74 40 Q98 50 88 84 Q84 70 74 62 Z" fill="${hair}"/>`) : '';
  const hairTop = girl
    ? `<path d="M24 56 Q22 16 50 14 Q78 16 76 56 Q70 34 50 32 Q36 34 24 56 Z" fill="${hair}"/><path d="M30 40 Q44 26 62 32 Q50 40 30 44 Z" fill="${hair}"/>`
    : [`<path d="M24 50 Q22 14 50 14 Q78 14 76 50 Q72 30 50 30 Q30 30 24 50 Z" fill="${hair}"/>`,
      `<path d="M25 46 Q26 16 50 16 Q74 16 75 46 Q68 26 50 28 Q32 26 25 46 Z" fill="${hair}"/><path d="M40 18 L46 8 L50 18 L56 6 L60 18 Z" fill="${hair}"/>`,
      `<path d="M26 44 Q28 20 50 20 Q72 20 74 44 Q60 30 50 31 Q38 30 26 44 Z" fill="${hair}" opacity=".85"/>`,
      `<path d="M23 52 Q20 12 52 14 Q80 18 77 52 Q74 28 56 28 Q48 36 34 34 Q26 40 23 52 Z" fill="${hair}"/>`][style];
  const arm = (side) => `<g class="arm ${side}"><path d="M${side === 'l' ? 26 : 74} 112 Q${side === 'l' ? 12 : 88} 126 ${side === 'l' ? 14 : 86} 146" stroke="${shirt}" stroke-width="13" stroke-linecap="round" fill="none"/><circle cx="${side === 'l' ? 14 : 86}" cy="146" r="6.5" fill="${skin}"/></g>`;
  return `<svg class="stu" viewBox="0 0 100 170" style="--d:${(rnd() * 1.2).toFixed(2)}s;--h:${(0.86 + rnd() * 0.22).toFixed(2)}">
${hairBack}${arm('l')}${arm('r')}
<path d="M18 170 V124 Q18 100 50 98 Q82 100 82 124 V170 Z" fill="${shirt}"/>
<path d="M36 99 L50 118 L64 99 Z" fill="${col}"/>${girl ? `<path d="M44 112 L50 124 L56 112 Z" fill="#d2283d"/>` : `<path d="M47 112 H53 L55 140 L50 146 L45 140 Z" fill="${col}"/>`}
<rect x="43" y="86" width="14" height="14" rx="5" fill="${skin}"/>
<ellipse cx="50" cy="56" rx="26" ry="29" fill="${skin}"/>
<ellipse cx="24" cy="60" rx="4" ry="6" fill="${skin}"/><ellipse cx="76" cy="60" rx="4" ry="6" fill="${skin}"/>
${hairTop}
<g class="eye"><ellipse cx="40" cy="60" rx="3.4" ry="4.4" fill="#1d1d1d"/><ellipse cx="60" cy="60" rx="3.4" ry="4.4" fill="#1d1d1d"/><circle cx="41.2" cy="58.4" r="1.2" fill="#fff"/><circle cx="61.2" cy="58.4" r="1.2" fill="#fff"/></g>
${glasses ? '<g fill="none" stroke="#333" stroke-width="2"><circle cx="40" cy="60" r="8"/><circle cx="60" cy="60" r="8"/><path d="M48 60 H52"/></g>' : ''}
<ellipse cx="33" cy="70" rx="5" ry="3" fill="#ff8c94" opacity=".45"/><ellipse cx="67" cy="70" rx="5" ry="3" fill="#ff8c94" opacity=".45"/>
<path class="m1" d="M44 73 Q50 78 56 73" stroke="#7a3a2a" stroke-width="2.4" fill="none" stroke-linecap="round"/>
<ellipse class="m2" cx="50" cy="76" rx="5" ry="6" fill="#7a2a2a"/>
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
    for (let r = 0; r < 2; r++) { html += `<div class="crow r${r}">`; for (let i = 0; i < n - r; i++) html += student(i + r * 40); html += '</div>'; }
    crowd.innerHTML = html;
  };
  draw(); let t = 0; addEventListener('resize', () => { clearTimeout(t); t = setTimeout(draw, 200); });
}
// 王座旁邊歡呼的同學（每個人跳的節奏錯開）
export function fans(n, from = 300) { seed = from; let h = ''; for (let i = 0; i < n; i++) h += student(i).replace('class="stu"', 'class="stu yay2"'); return h; }
// 學生歡呼：small＝幾個人跳一下，big＝全班舉手跳
export function cheer(crowd, big) {
  const all = [...crowd.querySelectorAll('.stu')]; if (!all.length) return;
  const who = big ? all : all.filter(() => Math.random() < 0.35);
  for (const s of who) { s.classList.remove('yay', 'yay2'); void s.getBoundingClientRect(); s.classList.add(big ? 'yay2' : 'yay'); }
  setTimeout(() => who.forEach(s => s.classList.remove('yay')), 1500);
}
export function calm(crowd) { crowd.querySelectorAll('.stu').forEach(s => s.classList.remove('yay', 'yay2')); }
