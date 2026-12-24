// 五子棋：畫面流程（選單、輪流、電腦、落子確認、悔棋、提示、棋譜、線上房間）
import { BLACK, WHITE, N, newGame, play, replay, forbidden, forbiddenPoints, coord, SIDE_NAME, RULES, REASONS, FORBID_NAME } from './rules.js';
import { LEVELS } from './ai.js';
import { Scene3D } from './scene.js';
import { sfx, sound } from './audio.js';
import { createOnline } from '../../shared/online.js';
import { yourTurn, hideYourTurn } from '../../shared/your-turn.js';
import { joinClub } from '../../shared/club-gate-game.js';

const $ = id => document.getElementById(id), all = q => document.querySelectorAll(q);
const VERSION = typeof __VERSION__ !== 'undefined' ? __VERSION__ : 'dev';
const store = {
  get(k, d) { try { const v = localStorage.getItem('gm_' + k); return v == null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { localStorage.setItem('gm_' + k, JSON.stringify(v)); } catch { /* 無痕 */ } },
};
const sleep = ms => new Promise(r => setTimeout(r, ms));
// 從大廳進來時，網址 # 後面帶著暱稱（用完馬上拿掉）；要在 joinClub 檢查過之後才清
let nick = store.get('nick', '');
const club = joinClub('gomoku', VERSION, { back: '../', getNick: () => nick, top: '20%' });
try {
  const m = location.hash.match(/club=([\w-]+)/);
  if (m) {
    const d = JSON.parse(decodeURIComponent(escape(atob(m[1].replace(/-/g, '+').replace(/_/g, '/')))));
    if (d.n) { nick = String(d.n).slice(0, 12); store.set('nick', nick); }
    history.replaceState(null, '', location.pathname + location.search);
  }
} catch { /* 格式不對就算了 */ }

const cfg = Object.assign({ mode: 'ai', rule: 'free', human: BLACK, level: 'normal', lvB: 'hard', lvW: 'normal', numbers: false, cam: 'top', confirm: matchMedia('(pointer: coarse)').matches }, store.get('cfg', {}));
const save = () => store.set('cfg', { ...cfg, mode: ON() ? 'ai' : cfg.mode });
const stats = store.get('stats', {});
const ON = () => cfg.mode === 'online';
$('ver').textContent = '版本 ' + VERSION;
const scene = new Scene3D($('stage'), $('area'));

// ===== 電腦（背景執行緒） =====
let worker = null, reqId = 0; const pending = new Map();
function aiMove(level, time) {
  if (!worker) { worker = new Worker(typeof __AIWORKER__ !== 'undefined' ? __AIWORKER__ : 'aiworker.js', { type: 'module' }); worker.onmessage = e => { const r = pending.get(e.data.id); pending.delete(e.data.id); r && r(e.data.move); }; }
  const id = ++reqId; return new Promise(r => { pending.set(id, r); worker.postMessage({ id, board: Array.from(g.board), turn: g.turn, rule: g.rule, level, time }); });
}

// ===== 對局 =====
let g = newGame(cfg.rule), gen = 0, busy = false, ghost = null, hint = null, started = false;
const isAI = c => cfg.mode === 'watch' || (cfg.mode === 'ai' && c !== cfg.human);
const levelOf = c => (cfg.mode === 'watch' ? (c === BLACK ? cfg.lvB : cfg.lvW) : cfg.level);
const canPlay = () => started && !g.over && !busy && !isAI(g.turn) && (!ON() || g.turn === online.myColor);
const who = c => (ON() ? online.nameOf(c) || SIDE_NAME[c] : isAI(c) ? '電腦' : nick || '你');
function say(t, tone = '') { $('status').textContent = t; $('status').className = 'status ' + tone; }

function draw() {
  for (const c of [BLACK, WHITE]) {
    const el = $(c === BLACK ? 'pB' : 'pW'); el.querySelector('.who').textContent = who(c);
    el.querySelector('.sub').textContent = `${c === BLACK ? '黑子先手' : '白子後手'}${isAI(c) ? '・' + LEVELS[levelOf(c)].name : ON() && c === online.myColor ? '・你' : ''}`;
    el.classList.toggle('turn', started && (g.over ? g.winner === c : g.turn === c));
  }
  $('ruleTag').textContent = RULES[g.rule].name;
  $('undo').disabled = busy || !g.history.length || cfg.mode === 'watch' || ON() || (cfg.mode === 'ai' && cfg.human === WHITE && g.history.length < 2);
  $('hint').disabled = !canPlay();
  $('resign').disabled = !started || g.over || busy || cfg.mode === 'watch';
  $('num').setAttribute('aria-pressed', cfg.numbers); $('cam').querySelector('span').textContent = cfg.cam === 'top' ? '斜看' : '俯瞰';
  $('place').hidden = !(ghost != null && canPlay()); if (ghost != null) $('place').querySelector('span').textContent = `落子 ${coord(ghost)}`;
  $('count').textContent = g.history.length + ' 手';
  $('recList').innerHTML = g.history.map(h => `<li><em>${h.n}</em><i class="dot ${h.by === BLACK ? 'b' : 'w'}"></i>${coord(h.sq)}</li>`).join('') || '<li class="none">還沒有落子</li>';
  $('recList').scrollTop = 1e6;
  // 禁手叉叉：黑棋輪到自己（或同一方看得到）時標出來
  const forbid = g.rule === 'renju' && !g.over && g.turn === BLACK && !isAI(BLACK) && (!ON() || online.myColor === BLACK) ? forbiddenPoints(g.board).map(f => f.sq) : [];
  scene.paint({ history: g.history, numbers: cfg.numbers, hint, forbid });
}
function turnText() {
  if (g.over || !started) return;
  const c = g.turn;
  if (isAI(c)) return say(cfg.mode === 'watch' ? `${SIDE_NAME[c]}思考中…` : '電腦思考中…');
  if (ON() && c !== online.myColor) return say(online.oppOnline() ? `等 ${who(c)} 落子…` : `${who(c)} 斷線了，等他回來…`);
  say(cfg.confirm ? '輪到你了：點一下預覽，再點一次落子' : '輪到你了，請落子');
  yourTurn({ sub: `你拿${c === BLACK ? '黑' : '白'}子・請落子`, color: c === BLACK ? '#1b1c20' : '#c0391f', key: `gm:${gen0}:${g.history.length}` });
}
let gen0 = 0;   // 局號：同一手只提醒一次
function reset(ng) { gen++; busy = false; ghost = hint = null; g = ng; scene.clearWin(); scene.setGhost(null); scene.setStones(g.history); $('result').hidden = true; }

function startGame() {
  reset(newGame(cfg.rule)); gen0 = Date.now(); started = true;
  try { club.start({ mode: cfg.mode, level: cfg.mode === 'ai' ? cfg.level : undefined }); } catch (e) { console.warn(e); }
  sfx.start(); sound.begin(); next();
}
async function next() {
  draw(); if (g.over) return finish();
  turnText(); if (!isAI(g.turn)) return;
  const my = gen, t0 = performance.now(); busy = true; draw();
  const s = await aiMove(levelOf(g.turn)); if (my !== gen) return;
  const wait = 420 - (performance.now() - t0); if (wait > 0) await sleep(wait);
  if (my !== gen) return;
  busy = false;
  if (s < 0) { g.over = true; g.winner = -g.turn; g.reason = 'forbid'; draw(); return finish(); }
  await put(s);
}
async function put(s, fromNet) {
  const my = gen; let rec;
  const n = g.history.length;
  try { rec = play(g, s); } catch (e) { say(e.message, 'warn'); sfx.bad(); return; }
  if (ON() && !fromNet) online.move(s, s, n);
  hideYourTurn(); busy = true; ghost = hint = null; draw();
  const ok = await scene.drop(rec, { fast: isAI(rec.by), onLand: () => { sfx.stone(); try { if (!isAI(rec.by) && navigator.vibrate) navigator.vibrate(12); } catch { /* 不支援 */ } } });
  if (!ok || my !== gen) return;
  busy = false; await next();
}

async function finish() {
  const my = gen, w = g.winner; draw();
  const online_ = ON(), mine = online_ ? online.myColor : cfg.mode === 'ai' ? cfg.human : null, won = mine != null && w === mine;
  try { club.end({ mode: cfg.mode, level: cfg.mode === 'ai' ? cfg.level : undefined, won: mine == null ? undefined : won, draw: !w, reason: g.reason, moves: g.history.length }, online_ ? 'net' + netGid : 'g' + gen0); } catch (e) { console.warn(e); }
  const title = !w ? '和局' : mine == null ? `${SIDE_NAME[w]}獲勝` : won ? '你贏了！' : `${who(w)}贏了`;
  let sub = `${w ? SIDE_NAME[w] + '・' : ''}${REASONS[g.reason] || ''}・共 ${g.history.length} 手`;
  if (cfg.mode === 'ai') {
    const k = `${g.rule}:${cfg.level}`, st = stats[k] = stats[k] || { w: 0, l: 0, d: 0 }; st[!w ? 'd' : won ? 'w' : 'l']++; store.set('stats', stats);
    sub += `・對${LEVELS[cfg.level].name} ${st.w} 勝 ${st.l} 敗`;
  }
  say(title);
  if (g.line) { await scene.winLine(g.line, i => sfx.link(i)); if (my !== gen) return; }
  !w ? sfx.draw() : won || mine == null ? sfx.win() : sfx.lose();
  await sleep(500); if (my !== gen) return;
  $('resTitle').textContent = title; $('resSub').textContent = sub; $('again').textContent = online_ ? '再來一局・換邊' : '再下一局'; $('result').hidden = false;
}

// ===== 點棋盤 =====
// 滑鼠：移過去看得到半透明的子，點一下就落子（可在設定改成要確認）
// 觸控：按下先預覽，手指可以拖著微調；再點同一點或按「落子」才下
function check(s) {
  if (s == null || g.board[s]) return false;
  const k = g.rule === 'renju' && g.turn === BLACK ? forbidden(g.board, s) : null;
  if (k) { say(`${coord(s)} 是${FORBID_NAME[k]}，黑棋不能下`, 'warn'); return false; }
  return true;
}
function setGhost(s) { ghost = s; if (s == null) scene.setGhost(null); else { scene.setGhost(s, g.turn, true); say(`${coord(s)}：再點一次落子`); } draw(); }
scene.onHover = (s, kind, d) => {
  if (!canPlay()) return;
  if (kind === 'hover') { if (ghost == null) scene.setGhost(s != null && !g.board[s] ? s : null, g.turn, false); return; }
  if (!cfg.confirm) { scene.setGhost(s != null && !g.board[s] ? s : null, g.turn, true); return; }
  if (!d.moved) { d.again = s != null && s === ghost; if (d.again) return; }
  d.again = false; if (check(s)) setGhost(s);
};
scene.onPoint = (s, type, d) => {
  sound.unlock(); if (!started || g.over) return;
  if (!canPlay()) { if (!isAI(g.turn) || !busy) say('還沒輪到你', 'warn'); return; }
  if (g.board[s]) { say('這裡已經有棋子了', 'warn'); sfx.bad(); return; }
  if (!check(s)) { sfx.bad(); if (ghost == null) scene.setGhost(null); return; }
  if (!cfg.confirm) return put(s);
  if (type === 'mouse' ? s === ghost : d.again) return put(s);
  if (type === 'mouse') setGhost(s);
  sfx.select();
};
$('place').onclick = () => { if (ghost != null && canPlay()) put(ghost); };

// ===== 按鈕 =====
$('undo').onclick = () => {
  if ($('undo').disabled) return;
  const sq = g.history.map(h => h.sq); sq.pop();
  while (sq.length && (sq.length % 2 ? WHITE : BLACK) !== cfg.human) sq.pop();
  reset(replay(g.rule, sq)); sfx.select(); gen0 = Date.now(); next();
};
$('hint').onclick = async () => {
  if (!canPlay()) return;
  const my = gen, n = g.history.length; $('hint').disabled = true; say('幫你想一步…', 'hint');
  const s = await aiMove('hard', 1000); if (my !== gen || n !== g.history.length || s < 0) return;
  hint = s; say(`建議下 ${coord(s)}（藍圈）`, 'hint'); draw();
};
$('num').onclick = () => { cfg.numbers = !cfg.numbers; save(); draw(); };
$('cam').onclick = () => { cfg.cam = cfg.cam === 'top' ? 'seat' : 'top'; save(); scene.setMode(cfg.cam); draw(); };
$('resign').onclick = () => {
  if ($('resign').disabled || !confirm('確定要認輸嗎？')) return;
  if (ON()) return online.resign();
  gen++; g.over = true; g.winner = -cfg.human; g.reason = 'resign'; finish();
};
$('restart').onclick = () => {
  $('settings').hidden = true;
  if (ON()) { if (g.over) online.rematch(); else say('線上對局不能重來，可以按「認輸」再開下一局', 'warn'); return; }
  if (g.over || !g.history.length || confirm('重新開始這一局？')) startGame();
};
$('again').onclick = () => { $('result').hidden = true; if (ON()) { online.rematch(); say('準備下一局…'); } else startGame(); };
$('toMenu').onclick = () => { $('result').hidden = true; openMenu(); };
$('menuBtn').onclick = () => openMenu();
$('setBtn').onclick = () => { $('sConfirm').checked = cfg.confirm; $('sSnd').checked = sound.on; $('sMus').checked = sound.music; $('settings').hidden = false; };
$('sConfirm').onchange = e => { cfg.confirm = e.target.checked; save(); setGhostOff(); };
$('sSnd').onchange = () => { sound.toggle(); sound.unlock(); sfx.stone(); };
$('sMus').onchange = () => sound.toggleMusic();
function setGhostOff() { ghost = null; scene.setGhost(null); draw(); turnText(); }
$('rulesBtn').onclick = $('rulesBtn2').onclick = () => { $('rules').hidden = false; };
const shut = m => { if (m.id !== 'menu') m.hidden = true; else if (started) $('menuClose').click(); };
all('[data-close]').forEach(b => { b.onclick = () => { b.closest('.modal').hidden = true; }; });
all('.modal').forEach(m => m.addEventListener('click', e => { if (e.target === m) shut(m); }));
addEventListener('keydown', e => { if (e.key === 'Escape') all('.modal').forEach(m => { if (!m.hidden) shut(m); }); });
addEventListener('pointerdown', () => sound.unlock(), { once: true });

// 鍵盤：方向鍵移動、Enter 落子
let cur = 112;
addEventListener('keydown', e => {
  if (!canPlay() || e.target.closest('button,input,a,.olw,#clubFb') || [...all('.modal')].some(m => !m.hidden)) return;
  const d = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] }[e.key];
  if (d) { e.preventDefault(); const r = Math.min(N - 1, Math.max(0, Math.floor(cur / N) + d[0])), c = Math.min(N - 1, Math.max(0, cur % N + d[1])); cur = r * N + c; if (check(cur)) setGhost(cur); else { ghost = null; scene.setGhost(cur, g.turn, true); draw(); } }
  else if ((e.key === 'Enter' || e.key === ' ') && ghost != null) { e.preventDefault(); put(ghost); }
});

// ===== 選單 =====
function openMenu() {
  const m = $('menu'); m.hidden = false; $('menuClose').hidden = !started;
  const pick = (k, v) => m.querySelectorAll(`[data-${k}]`).forEach(b => { const on = b.dataset[k] === String(v); b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); });
  const drawMenu = () => {
    pick('mode', cfg.mode); pick('rule', cfg.rule); pick('human', cfg.human); pick('level', cfg.level); pick('lb', cfg.lvB); pick('lw', cfg.lvW);
    m.querySelectorAll('.only').forEach(el => { el.hidden = !el.classList.contains('for-' + cfg.mode); });
    $('ruleNote').textContent = RULES[cfg.rule].desc; const st = stats[`${cfg.rule}:${cfg.level}`];
    $('rec').textContent = st ? `對「${LEVELS[cfg.level].name}」：${st.w} 勝 ${st.l} 敗 ${st.d} 和` : '';
    $('go').textContent = ON() ? (online.inRoom ? '回到房間' : '開房或加入房間') : cfg.mode === 'watch' ? '看電腦下一局' : '擺棋開局';
  };
  const bind = (k, fn) => m.querySelectorAll(`[data-${k}]`).forEach(b => { b.onclick = () => { fn(b.dataset[k]); sfx.select(); drawMenu(); }; });
  const was = { ...cfg };   // 沒按開局就關掉選單：改過的設定要還原，不能影響正在下的這一局
  let mode = cfg.mode; bind('mode', v => { cfg.mode = mode = v; });
  bind('rule', v => { cfg.rule = v; }); bind('human', v => { cfg.human = +v; }); bind('level', v => { cfg.level = v; }); bind('lb', v => { cfg.lvB = v; }); bind('lw', v => { cfg.lvW = v; });
  $('menuClose').onclick = () => { Object.assign(cfg, was); m.hidden = true; draw(); };
  $('go').onclick = () => {
    sound.unlock();
    if (mode === 'online') { gen++; m.hidden = true; online.open(); return; }
    if (online.inRoom) { if (!confirm('這樣會離開線上房間，確定嗎？')) return; quiet = true; online.leave(); cfg.mode = mode; }
    save(); m.hidden = true; startGame();
  };
  drawMenu();
}
const lvs = a => Object.entries(LEVELS).map(([k, v]) => `<button type="button" data-${a}="${k}">${v.name}</button>`).join('');
$('lvA').innerHTML = lvs('level'); $('lvB').innerHTML = lvs('lb'); $('lvW').innerHTML = lvs('lw');

// ===== 線上房間 =====
let quiet = false, netQ = null, netBusy = false, netGid = null;
const sqs = mv => mv.map(m => m.from ?? m);
const online = createOnline({
  game: 'gomoku', title: '五子棋', version: VERSION,
  sides: [{ c: BLACK, name: '黑子' }, { c: WHITE, name: '白子' }],
  opts: [{ key: 'rule', label: '規則', vals: [['free', '自由規則'], ['renju', '職業禁手']] }],
  newGame: (gid, opt) => newGame(opt && opt.rule), play: (gg, f) => play(gg, f), replay: (mv, gid, opt) => replay(opt && opt.rule, sqs(mv)), other: c => -c,
  getNick: () => nick, setNick: n => { nick = n; store.set('nick', n); },
  onState: st => { netQ = st; pump(); },
  onLeave: () => { if (quiet) { quiet = false; return; } cfg.mode = 'ai'; netGid = null; started = false; reset(newGame(cfg.rule)); draw(); say(''); openMenu(); },
  onToast: t => say(t, 'warn'),
});
document.addEventListener('visibilitychange', () => { if (!document.hidden && ON() && online.st) { netQ = online.st; pump(); } });
async function pump() {
  if (netBusy) return; netBusy = true;
  try {
    while (netQ) {
      const st = netQ; netQ = null; const mv = (st.moves || []).map(m => m[0]), same = g.history.length <= mv.length + 1 && g.history.every((h, i) => i >= mv.length ? h.by === online.myColor : h.sq === mv[i]);
      if (!ON() || st.gid !== netGid || !same || mv.length - g.history.length > 2) {
        const fresh = st.gid !== netGid; cfg.mode = 'online'; netGid = st.gid; gen0 = st.gid; started = true;
        all('.modal').forEach(m => { m.hidden = true; });
        reset(replay(st.opt && st.opt.rule, mv)); draw();
        if (fresh && !mv.length) { sfx.start(); sound.begin(); }
        if (g.over) { finish(); continue; }
      }
      while (g.history.length < mv.length && !netQ) { while (busy) await sleep(40); if (g.history.length < mv.length) await put(mv[g.history.length], true); }
      if (st.over && st.over.reason === 'resign' && !g.over && st.gid === netGid) { gen++; busy = false; g.over = true; g.winner = st.over.winner; g.reason = 'resign'; finish(); }
      if (!g.over && !busy) { draw(); turnText(); }
    }
  } catch (e) { console.error(e); } finally { netBusy = false; }
}

// 先擺好棋盤，再打開選單
scene.setMode(cfg.cam); scene.setStones([]); draw(); say('');
openMenu();
online.autoResume().then(ok => { if (ok) $('menu').hidden = true; });
if (location.hash === '#auto') { cfg.mode = 'watch'; $('menu').hidden = true; startGame(); }
window.__gm = { get g() { return g; }, scene, cfg, online, show(sq, rule = 'free') { started = true; $('menu').hidden = true; reset(replay(rule, sq)); draw(); if (g.over) finish(); } };
