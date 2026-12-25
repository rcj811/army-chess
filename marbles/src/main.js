// 彈珠跳棋（中文站）
import { mount, esc } from '../../fleet/src/kit.js';
import { G as R, legal, reach, canRest } from './rules.js';
import { Board, BOARDS } from './scene.js';
import { STYLES, CN } from './glass.js';
import { LV, TIMER, SIZE, stateOf } from '../../shared/parlor/seats.js';
const get = (k, L, d) => { try { const v = localStorage.getItem('marbles_' + k); return L.some(x => x[0] === v) ? v : d; } catch { return d; } }, put = (k, v) => { try { localStorage.setItem('marbles_' + k, v); } catch { /* 無痕 */ } };
let bd = null, sig = '', pick = -1, ways = null, style = get('style', STYLES, 'cat'), wood = get('board', BOARDS, 'oak'), tm = 0, busyTill = 0;
const ball = (t, st = style) => `<img class="em mb" src="m/${st}-${t}.webp" width="36" height="36" alt="">`;
const JUMP = { k: 'far', label: '跳法', opts: [[false, '一般跳'], [true, '遠跳']] };
const DARK = ['#c3241f', '#9a6b00', '#6a32b0', '#1a5cc0', '#5f6b75', '#0c7a43'], own = v => v.b.flatMap((x, i) => (x === v.you + 1 ? [i] : []));
function drop(v) { if (v && bd) bd.hot = new Set(own(v)); pick = -1; ways = null; if (bd) bd.pick(-1, []); }
function shop(c) {
  const v = c.v, t = v.tips[v.you], draw = () => { c.dlg(`<h2>挑珠子</h2><div class="mbs">${STYLES.map(([k, n, d]) => `<button type="button" data-s="${k}" aria-pressed="${k === style}"><span>${[t, (t + 1) % 6, (t + 3) % 6].map(x => ball(x, k)).join('')}</span><b>${n}</b><small>${d}</small></button>`).join('')}</div><h2 class="h3">棋盤</h2><div class="seg">${BOARDS.map(([k, n]) => `<button type="button" data-b="${k}" aria-pressed="${k === wood}">${n}</button>`).join('')}</div><p class="tip">只會換你自己看到的樣子，不影響別人。</p><div class="bts"><button class="btn" data-close type="button">繼續玩</button></div>`);
    document.querySelectorAll('#dlg [data-s]').forEach(b => { b.onclick = () => { style = b.dataset.s; put('style', style); bd.marbles(style); c.root().querySelectorAll('.ps .mb').forEach((im, i) => { im.src = `m/${style}-${c.v.tips[i]}.webp`; }); draw(); }; }); document.querySelectorAll('#dlg [data-b]').forEach(b => { b.onclick = () => { wood = b.dataset.b; put('board', wood); bd.board(wood); draw(); }; }); }; draw();
}
function tap(i, c) {
  const v = c.v; if (!v || v.phase !== 'play') return; if (v.turn !== v.you) { if (i >= 0) c.toast(`等一下，現在輪到${v.seats[v.turn].name}`, 1600); return; } if (performance.now() < busyTill) return; if (i < 0) { drop(v); return; }
  const tip = v.tips[v.you]; if (v.b[i] === v.you + 1) { if (i === pick) { drop(v); return; } c.hush(); pick = i; ways = legal(v.b.slice(), i, tip, v.cfg.far); bd.pick(i, [...ways.keys()]); bd.hot = new Set([...own(v), ...ways.keys()]); c.play('tap'); if (!ways.size) c.toast('這顆珠子目前沒有路可以走，換一顆', 1800); return; }
  if (v.b[i]) { c.toast(pick < 0 ? `那是${v.seats[v.b[i] - 1].name}的珠子，你是${CN[tip]}色` : '那個孔已經有珠子了', 1800); return; }
  if (pick < 0) { c.toast(`先點一顆自己的${CN[tip]}色珠子`, 1800); return; }
  if (!ways.has(i)) { c.play('bad'); c.toast(!canRest(i, tip) && reach(v.b.slice(), pick, v.cfg.far).has(i) ? '不能停在別人的三角形裡，只能經過' : '到不了那個孔：一次走一格，或隔著珠子連續跳', 2600); return; }
  const from = pick; pick = -1; ways = null; bd.pick(-1, []); c.act({ a: 'go', from, to: i, step: v.step });
}
const G = {
  ...R, px: i => bd.s.at(bd.p[i][0], 0.25, bd.p[i][1]), name: '彈珠跳棋', verb: '玩', title: '<span>彈珠跳棋</span>', color: '#a8682f', tag: '玻璃珠一顆跳過一顆，搶先把十顆全部送進對面的三角形！貓眼、汽水、星雲、玉石、金屬、糖果，六款珠子隨你換。', friends: '2～6 個人一起玩，不夠的位子由電腦補。有人斷線電腦會先接手，回來就交還。', friendTitle: '跟朋友一起玩',
  hi: n => `${n}，選好人數就能擺珠子。`, goText: '開始', art: '<img class="art" src="hero.webp" width="840" height="470" alt="六角星木棋盤上的玻璃珠">',
  how: ['每人十顆珠子，從自己的三角形出發，目標是正對面的三角形。', '一次可以走一格；或是隔著一顆珠子（誰的都行）跳過去，能連跳就一直跳。', '「遠跳」：中間那顆珠子離得遠也能跳，只要兩邊距離一樣、路上沒有別的珠子。', '可以經過別人的三角形，但不能停在裡面。', '先把十顆都送到對面的人贏。對面還有別人的珠子賴著不走時，把剩下的空位填滿也算（至少要有你的六顆）。'],
  defaults: { size: 2, far: false, level: 'normal', timer: 45 }, options: [SIZE(2, 6), JUMP, TIMER('每步限時', [0, 30, 45, 90]), { k: 'level', label: '電腦棋力', opts: LV }],
  solo: { title: '跟電腦玩', go: '開始玩', options: [SIZE(2, 6), JUMP, { k: 'level', label: '電腦棋力', opts: LV }], seats: n => [{ uid: 'me', name: n }] }, soloDefaults: { size: 2, far: false, level: 'normal', timer: 0 },
  began: v => v.phase === 'play' && v.n < 2,
  open(c) { sig = ''; c.root().innerHTML = '<div class="ppls"></div><p class="say turn" role="status"></p><div class="bd"><div class="c3"></div></div><button class="btn alt skin" type="button">挑珠子</button>'; c.root().querySelector('.skin').onclick = () => shop(c); },
  close() { clearTimeout(tm); if (bd) bd.stop(); bd = null; pick = -1; },
  info: v => `彈珠跳棋<small>${v.seats.length} 人・${v.cfg.far ? '遠跳' : '一般跳'}・第 ${Math.floor(v.n / v.seats.length) + 1} 輪</small>`,
  paint(v, p, c) {
    const q = s => c.root().querySelector(s), mine = v.phase === 'play' && v.turn === v.you, k = v.tips.join() + v.you;
    if (sig !== k) { sig = k; if (bd) bd.stop(); bd = new Board(q('.c3'), { tips: v.tips, me: v.you, style, board: wood, onPick: i => tap(i, c) }); bd.marbles(style); p = null; }
    q('.ppls').innerHTML = v.seats.map((s, i) => `<div class="ps ${v.phase === 'play' && v.turn === i ? 'on' : ''}">${ball(v.tips[i])}<b>${esc(s.name)}</b><small>${stateOf(v, i) || `到家 ${v.homes[i]}/10`}</small></div>`).join('');
    q('.say').innerHTML = v.phase === 'over' ? '' : mine ? `<b>該你了！</b><span>你是${CN[v.tips[v.you]]}色，往對面走</span>` : `${esc(v.seats[v.turn].name)}思考中…`; q('.say').classList.toggle('me', mine); q('.say').style.setProperty('--tc', DARK[v.tips[v.you]]);
    if (p && p.n === v.n) return; pick = -1; ways = null; const moved = p && v.n === p.n + 1 && v.last, ms = bd.show(v.b, v.last, moved); busyTill = performance.now() + ms; clearTimeout(tm); if (!mine) c.hush();
    else tm = setTimeout(() => { if (!c.v || c.v.gid !== v.gid || c.v.n !== v.n) return; bd.hot = new Set(own(v)); c.play('turn'); try { if (navigator.vibrate && !document.hidden) navigator.vibrate([60, 60, 120]); } catch { /* 不支援震動 */ } }, ms + 80);
    if (v.phase === 'over' && p) setTimeout(() => bd && bd.cheer(v.win.s), ms + 100);
  },
  result(v) {
    const w = v.win.s, me = w === v.you; return { title: me ? '你贏了！' : `${esc(v.seats[w].name)}獲勝`, html: `<table class="sc"><tr><th>名次</th><th>到家的珠子</th><th>贏過</th></tr>${v.win.rank.map(({ i, h }, n) => `<tr class="${i === v.you ? 'w' : ''}"><td>${n + 1}. ${esc(v.seats[i].name)}</td><td>${h} 顆</td><td>${v.wins[i]} 局</td></tr>`).join('')}</table>`, brief: `第 ${v.win.rank.findIndex(x => x.i === v.you) + 1} 名（${v.seats.length} 人）`, won: me, snd: me ? 'win' : 'lose', wait: 3200, peek: '看棋盤' };
  },
};
mount(G);
