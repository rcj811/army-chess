// 4子球（中文站）：規則、電腦、海底、圖片跟英文站共用（en/games/four、en/assets/four），這裡是中文介面
import { mount, esc } from '../../fleet/src/kit.js';
import { G as R, W, H, slot } from '../../en/games/four/rules.js';
import { sea } from '../../en/games/four/sea.js';
const C = ['var(--coral)', 'var(--lamp)'], NM = ['紅白條紋', '黃底星星'];
// 立體浮球是 scripts/plankade/four-art.mjs 建模算出來的；紅白條紋、黃底白星，看不出顏色也分得清
const buoy = (p, x = '') => `<img class="by ${x}" src="buoy${p}.webp" alt="" draggable="false" decoding="sync">`;
const SEA = '<div class="sea" aria-hidden="true"><canvas></canvas><svg class="wave" preserveAspectRatio="none" viewBox="0 0 1200 40"><path class="w2" d="M0 16q37.500-15 75 0t75 0 75 0 75 0 75 0 75 0 75 0 75 0 75 0 75 0 75 0 75 0 75 0 75 0 75 0 75 0 75 0 75 0V40H0z"/><path class="w1" d="M0 20q50-16 100 0t100 0 100 0 100 0 100 0 100 0 100 0 100 0 100 0 100 0 100 0 100 0 100 0V40H0z"/></svg></div>';
let live = null;
let wait = null, ro = null, turnT = 0;
const LV = [['easy', '簡單'], ['normal', '普通'], ['hard', '困難']], zhBot = L => { for (const s of L) if (s.ai && s.name === 'Bot') s.name = '電腦'; return L; };
const G = {
  ...R, newMatch(...a) { const m = R.newMatch(...a); zhBot(m.seats); return m; }, reseat: st => zhBot(R.reseat(st)),
  name: '4子球', title: '<span>4子球</span>', color: '#2f7f9e', tag: '在珊瑚礁裡放開浮球，讓它一路浮上去。先把四顆連成一線的人贏！', friends: '兩個人玩，傳連結就能進房。有人斷線會先幫他留位子，太久沒回來才由電腦代打。',
  hi: n => `${n}，選好棋力就能下水。`, goText: '開始',
  art: '<img class="art" src="hero.webp" width="840" height="470" alt="">',
  how: ['選一條水道放開浮球，它會往上浮，碰到水面或別的浮球才停。', '橫的、直的、斜的都可以，先把自己的四顆浮球連成一線就贏。', '整個棋盤都放滿還沒人連線，就算平手。下一局換另一個人先放。'],
  defaults: { level: 'normal', timer: 30 }, options: [{ k: 'timer', label: '每步限時', opts: [[0, '不限'], [15, '15 秒'], [30, '30 秒'], [60, '60 秒']] }, { k: 'level', label: '電腦代打的棋力', opts: LV }],
  ready: ms => (ms.length > 2 ? '只能兩個人玩' : ''),
  solo: { title: '跟電腦對戰', go: '開始玩', options: [{ k: 'level', label: '棋力', opts: LV }], seats: (n, o) => [{ uid: 'me', name: n }, { ai: true, name: '電腦', level: o.level }] }, soloDefaults: { level: 'normal', timer: 0 },
  badge: () => '',
  open(c) {
    c.root().innerHTML = `${SEA}<div class="fa"><div class="sides"></div><div class="tank" role="group" aria-label="棋盤"><div class="grid"></div><div class="launch" aria-hidden="true"></div><div class="lanes">${Array.from({ length: W }, (_, i) => `<button type="button" data-c="${i}" aria-label="第 ${i + 1} 條水道"></button>`).join('')}</div></div><p class="say" role="status"></p></div>`;
    const line = () => { const t = c.root().querySelector('.tank'); if (t) c.root().style.setProperty('--wl', t.getBoundingClientRect().top + scrollY + 'px'); }; line(); if (live) live.stop(); live = sea(c.root().querySelector('.sea canvas')); ro = new ResizeObserver(line); ro.observe(document.body); // 海面對齊棋盤最上緣
    c.root().querySelectorAll('[data-c]').forEach((b, i) => { b.onpointerenter = () => c.root().querySelectorAll('.launch i').forEach((x, k) => x.classList.toggle('on', k === i)); b.onclick = () => { const v = c.v, i = +b.dataset.c; if (v.phase !== 'play') return; if (v.turn !== v.you) { if (wait) wait.remove(); wait = c.toast(`等一下，現在輪到${v.seats[v.turn].name}`); return; } if (slot(v.board, i) < 0) { c.toast('這條水道滿了，換一條'); c.play('bad'); return; } c.hush(); c.act({ a: 'drop', c: i, step: v.step }); }; });
  },
  close() { clearTimeout(turnT); if (ro) ro.disconnect(); ro = null; if (live) live.stop(); live = null; },
  info: v => `${v.cfg.solo ? '你 對 電腦' : '4子球'}<small>戰績 ${v.wins[v.you]}：${v.wins[1 - v.you]}</small>`,
  paint(v, p, c) {
    const q = s => c.root().querySelector(s); q('.sides').innerHTML = v.seats.map((s, i) => `<div class="side ${v.phase === 'play' && v.turn === i ? 'on' : ''}" style="--c:${C[i]}">${buoy(i + 1)}<b>${esc(s.name)}${i === v.you ? '（你）' : ''}</b><small>${s.gone ? '暫離，電腦代打' : s.off ? '重新連線中…' : v.phase === 'play' && v.turn === i ? (i === v.you ? '該你了' : '思考中…') : `贏 ${v.wins[i]} 局`}</small></div>`).join('');
    const news = p && v.moves.length === p.moves.length + 1 ? v.moves.at(-1) : -1, g = q('.grid'), win = new Set(v.win ? v.win.cells : []);
    g.innerHTML = v.board.map((b, i) => `<i class="${win.has(i) ? 'win' : ''} ${i === v.moves.at(-1) ? 'last' : ''}">${b ? buoy(b, i === news ? 'up' : '') : ''}</i>`).join(''); if (news >= 0) { g.children[news].style.setProperty('--n', H - Math.floor(news / W)); const r = g.children[news].getBoundingClientRect(); if (live) live.puff(r.left + r.width / 2, r.bottom + r.height * Math.max(0, H - 1 - Math.floor(news / W)) * 0.6, 14); c.play('bubble'); setTimeout(() => c.play('splash'), 380); }
    const mine = v.phase === 'play' && v.turn === v.you; if (wait && (mine || v.phase === 'over')) { wait.remove(); wait = null; }
    q('.launch').innerHTML = Array.from({ length: W }, (_, i) => `<i>${mine && slot(v.board, i) >= 0 ? `<svg class="up1" viewBox="0 0 40 40"><path d="M8 24l12-12 12 12"/></svg>${buoy(v.you + 1)}` : ''}</i>`).join(''); q('.tank').classList.toggle('my', mine); q('.tank').style.setProperty('--c', C[v.you]); q('.say').textContent = v.phase === 'over' ? '' : mine ? '該你了：點一條水道，浮球就會浮上去' : `${v.seats[v.turn].name}正在選水道…`;
    c.root().querySelectorAll('[data-c]').forEach((b, i) => { b.classList.toggle('full', slot(v.board, i) < 0); });
    // 每次換到我都提醒一下：等對方的浮球停好再跳，0.7 秒就收掉，不擋著下棋
    clearTimeout(turnT); if (!mine) c.hush();
    else if (!p || p.phase !== 'play' || p.turn !== v.you) { const k = `${v.gid}-${v.step}`; turnT = setTimeout(() => { const n = c.v; if (n && n.phase === 'play' && n.turn === n.you && `${n.gid}-${n.step}` === k) c.turn({ title: '該你了！', sub: v.moves.length < 2 ? `你是${NM[v.you]}，點一條水道` : '點一條水道放浮球', color: v.you ? '#8a5506' : '#b23a28', key: k, ms: 700 }); }, news >= 0 ? 620 : 100); }
  },
  result(v) { const w = v.win.s, me = w === v.you, tail = `目前戰績 ${v.wins[v.you]}：${v.wins[1 - v.you]}。`; return w < 0 ? { title: '平手', html: `<p>棋盤放滿了，沒有人連成四顆。${tail}</p>`, brief: '平手', won: undefined, snd: 'near', wait: 1500, peek: '看棋盤' } : { title: me ? '你贏了！' : `${esc(v.seats[w].name)}獲勝`, html: `<p>第 ${v.moves.length} 顆浮球連成四子。${tail}</p>`, brief: `第 ${v.moves.length} 手連線`, won: me, snd: me ? 'win' : 'lose', wait: 1500, peek: '看棋盤' }; },
};
mount(G);
