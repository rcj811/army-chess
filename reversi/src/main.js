// 黑白棋（中文站）
import { mount, esc } from '../../fleet/src/kit.js';
import { G as R, flips, moves, count, colorOf } from './rules.js';
import { Board } from './scene.js';
import { SHOU } from './patterns.js';
import { LV, TIMER, stateOf } from '../../shared/parlor/seats.js';
let bd = null, tm = 0, tm2 = 0; const NM = ['', '黑棋', '白棋'];
const buzz = c => { c.play('turn'); try { if (navigator.vibrate && !document.hidden) navigator.vibrate([60, 60, 120]); } catch { /* 不支援震動 */ } };
const disc = p => `<i class="em dc d${p}"><svg viewBox="0 0 ${SHOU.w} ${SHOU.h}" aria-hidden="true"><path fill-rule="evenodd" d="${SHOU.d}"/></svg></i>`;
const G = {
  ...R, name: '黑白棋', title: '<span>黑白棋</span>', color: '#8e2f22', tag: '夾住對方的棋子，就能整排翻成自己的顏色。下到最後，棋盤上誰的顏色多誰就贏！', friends: '兩個人玩，傳連結就能進房。有人斷線會先留位子，太久沒回來由電腦代打。',
  hi: n => `${n}，選好棋力就能開始。`, goText: '開始', art: '<img class="art" src="hero.webp" width="840" height="470" alt="紫檀嵌金棋盤與青瓷格上的墨玉、白玉棋子">',
  how: ['黑棋先下。新下的棋子和自己另一顆棋子，要在直、橫、斜線上夾住對方的棋子，夾到的全部翻面。', '每一手至少要翻到一顆；棋盤上的金色圈圈就是可以下的地方。', '沒有地方能下就跳過，換對方繼續下。', '兩邊都不能下就結束，棋子多的人贏。四個角落永遠不會被翻走，最值得搶。'],
  defaults: { level: 'normal', timer: 30 }, options: [TIMER('每步限時', [0, 15, 30, 60]), { k: 'level', label: '電腦代打的棋力', opts: LV }],
  ready: ms => (ms.length > 2 ? '只能兩個人玩' : ''),
  solo: { title: '跟電腦對戰', go: '開始玩', options: [{ k: 'level', label: '棋力', opts: LV }, { k: 'side', label: '你拿', opts: [['black', '黑棋（先下）'], ['white', '白棋']] }], seats: n => [{ uid: 'me', name: n }] }, soloDefaults: { level: 'normal', side: 'black', timer: 0 },
  began: v => v.phase === 'play' && v.n < 2,
  open(c) {
    c.root().innerHTML = '<div class="ppls"></div><p class="say turn" role="status"></p><div class="bd"><div class="c3"></div></div>';
    bd = new Board(c.root().querySelector('.c3'), i => {
      const v = c.v; if (!v || v.phase !== 'play') return; if (v.turn !== v.you) { c.toast(`等一下，現在輪到${v.seats[v.turn].name}`, 1600); return; }
      if (v.board[i]) { c.toast('這格已經有棋子了', 1600); return; } if (!flips(v.board, i, colorOf(v, v.you)).length) { c.toast('這裡夾不到對方的棋子，要下在金色圈圈上', 2200); c.play('bad'); return; }
      c.hush(); bd.hints([]); c.act({ a: 'put', i, step: v.step });
    }, c.root().querySelector('.bd'));
  },
  close() { clearTimeout(tm); clearTimeout(tm2); if (bd) bd.stop(); bd = null; },
  info: v => `${v.cfg.solo ? '你 對 電腦' : '黑白棋'}<small>戰績 ${v.wins[v.you]}：${v.wins[1 - v.you]}</small>`,
  paint(v, p, c) {
    const q = s => c.root().querySelector(s), n = count(v.board), mine = v.phase === 'play' && v.turn === v.you, me = colorOf(v, v.you), moved = p && v.n === p.n + 1;
    q('.ppls').innerHTML = v.seats.map((s, i) => { const k = colorOf(v, i); return `<div class="ps ${v.phase === 'play' && v.turn === i ? 'on' : ''}">${disc(k)}<b>${esc(s.name)}</b><small>${stateOf(v, i) || NM[k]}</small><span class="num">${n[k - 1]}</span></div>`; }).join('');
    const total = n[0] + n[1]; q('.say').innerHTML = v.phase === 'over' ? '' : v.pass >= 0 ? `${v.pass === v.you ? '你' : esc(v.seats[v.pass].name)}沒有地方可以下，${v.turn === v.you ? '你' : '對方'}再下一次` : mine ? '<b>該你了！</b><span>下在金色圈圈上</span>' : `${esc(v.seats[v.turn].name)}思考中…`;
    q('.say').classList.toggle('me', mine && v.pass < 0); q('.say').dataset.side = v.turn ? 'r' : 'l'; q('.ppls').style.setProperty('--b', `${n[0] / total * 100}%`);
    if (!p || moved || p.n !== v.n) { const ms = bd.show(v.board, v.last, moved); clearTimeout(tm); clearTimeout(tm2); if (!mine) { bd.hints([]); c.hush(); } else { const ok = () => { if (bd && c.v && c.v.gid === v.gid && c.v.n === v.n) { bd.hints(moves(v.board, me)); buzz(c); } }; tm = setTimeout(ok, ms + 60); } if (v.phase === 'over' && moved) tm2 = setTimeout(() => bd && bd.tally(v.win.b, v.win.w), ms + 700); }
  },
  result(v) {
    const w = v.win.s, me = w === v.you, t = `黑棋 ${v.win.b}・白棋 ${v.win.w}`, tail = `目前戰績 ${v.wins[v.you]}：${v.wins[1 - v.you]}。`, o = { brief: `${v.win.b}：${v.win.w}`, wait: 4300, peek: '看棋盤' };
    return w < 0 ? { ...o, title: '平手', html: `<p>${t}，剛好一樣多。${tail}</p>`, won: undefined, snd: 'near' } : { ...o, title: me ? '你贏了！' : `${esc(v.seats[w].name)}獲勝`, html: `<p>${t}。${tail}</p>`, won: me, snd: me ? 'win' : 'lose' };
  },
};
mount(G);
