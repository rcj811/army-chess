// 暗棋：畫面流程（選單、輪流、電腦、悔棋、提示、暗子、棋譜、結算、線上房間）
import { A, B, RED, BLACK, SQ, MAX_QUIET, COUNT, newGame, play, legalMoves, replay, whyNot, REASONS, COLOR_NAME, colorOf, pieceName, fullName, hiddenPool, lostOf } from './rules.js';
import { LEVELS, viewOf } from './ai.js';
import { Scene3D } from './scene.js';
import { sfx, sound, startAmbience } from '../../xiangqi/src/audio.js';
import { createOnline } from '../../shared/online.js';
import { joinClub } from '../../shared/club-gate-game.js';

const $ = id => document.getElementById(id);
const VERSION = typeof __VERSION__ !== 'undefined' ? __VERSION__ : 'dev';
const club = joinClub('banqi', VERSION, { back: '../', getNick: () => store.get('nick', '') });
const store = {
  get(k, d) { try { const v = localStorage.getItem('bq_' + k); return v == null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { localStorage.setItem('bq_' + k, JSON.stringify(v)); } catch { /* 無痕 */ } },
};
const sleep = ms => new Promise(r => setTimeout(r, ms));

const cfg = Object.assign({ mode: 'ai', human: A, level: 'normal', watchA: 'hard', watchB: 'normal', fast: false }, store.get('cfg', {}));
const saveCfg = () => store.set('cfg', { ...cfg, mode: cfg.mode === 'online' ? 'ai' : cfg.mode });
// 從大廳進來時，網址 # 後面帶著暱稱（用完馬上拿掉）
let nick = store.get('nick', '');
try {
  const m = location.hash.match(/club=([\w-]+)/);
  if (m) {
    const d = JSON.parse(decodeURIComponent(escape(atob(m[1].replace(/-/g, '+').replace(/_/g, '/')))));
    if (d.n) { nick = String(d.n).slice(0, 12); store.set('nick', nick); }
    history.replaceState(null, '', location.pathname + location.search);
  }
} catch { /* 格式不對就算了 */ }
const stats = store.get('stats', {});

$('ver').textContent = VERSION;
const scene = new Scene3D($('stage'), { onProgress: p => { $('loadbar').style.width = Math.round(p * 100) + '%'; } });
scene.ready.then(() => { $('loading').classList.add('done'); setTimeout(() => $('loading').remove(), 800); });

// ===== 電腦（背景執行緒）：只把「看得到的」盤面傳過去 =====
let worker = null, reqId = 0;
const pending = new Map();
function aiMove(gg, level, time) {
  if (!worker) {
    worker = new Worker(typeof __AIWORKER__ !== 'undefined' ? __AIWORKER__ : 'aiworker.js', { type: 'module' });
    worker.onmessage = e => { const r = pending.get(e.data.id); if (r) { pending.delete(e.data.id); r(e.data.move); } };
  }
  const id = ++reqId;
  const { board, pool } = viewOf(gg);
  const mine = gg.history.filter(h => h.by === gg.turn && !h.flip);
  const lastRec = gg.history.length >= 2 ? gg.history[gg.history.length - 2] : null;
  const last = lastRec && lastRec.by === gg.turn && !lastRec.flip ? [lastRec.from, lastRec.to] : null;
  void mine;
  return new Promise(res => { pending.set(id, res); worker.postMessage({ id, board, pool, col: gg.color[gg.turn], level, time, last, quiet: gg.quiet }); });
}

// ===== 對局狀態 =====
let g = null, gen = 0, busy = false, sel = null, targets = [], armed = -1;
const ON = () => cfg.mode === 'online';
const isAI = pl => !ON() && (cfg.mode === 'watch' || (cfg.mode === 'ai' && pl !== cfg.human));
const myTurn = () => !ON() || (g && g.turn === online.myColor);
const me = () => (ON() ? online.myColor ?? A : cfg.mode === 'ai' ? cfg.human : A);
const levelOf = pl => (cfg.mode === 'watch' ? (pl === A ? cfg.watchA : cfg.watchB) : cfg.level);
const colName = pl => (g.color[pl] ? COLOR_NAME[g.color[pl]] : pl === A ? '先手' : '後手');
function who(pl) {
  if (ON()) return (online.nameOf(pl) || (pl === A ? '先手' : '後手')) + (pl === online.myColor ? '（你）' : '');
  if (cfg.mode === 'watch') return '電腦・' + LEVELS[levelOf(pl)].name;
  return pl === cfg.human ? (nick || '你') : '電腦・' + LEVELS[cfg.level].name;
}
const capturedBy = pl => g.history.filter(h => h.by === pl && h.captured).map(h => h.captured);

function hud() {
  for (const pl of [A, B]) {
    const el = $(pl === A ? 'pA' : 'pB'), col = g.color[pl];
    el.classList.toggle('r', col === RED); el.classList.toggle('b', col === BLACK);
    el.querySelector('.disc').textContent = col === RED ? '帥' : col === BLACK ? '將' : '？';
    el.querySelector('.who').textContent = who(pl);
    const cp = capturedBy(pl), MAXC = 8;
    el.querySelector('.caps').innerHTML = cp.slice(-MAXC).map(p => `<i class="${p > 0 ? 'r' : 'b'}">${pieceName(p)}</i>`).join('') + (cp.length > MAXC ? `<i class="more">+${cp.length - MAXC}</i>` : '');
    el.classList.toggle('turn', !g.over && g.turn === pl);
  }
  $('undo').disabled = busy || !g.history.length || cfg.mode === 'watch' || ON();
  $('hint').disabled = busy || g.over || isAI(g.turn) || !myTurn();
  const last = g.history[g.history.length - 1];
  const left = g.up.reduce((n, u, i) => n + (g.board[i] && !u ? 1 : 0), 0);
  $('moves').textContent = (last ? last.text : '開局，請先翻棋') + `・暗子 ${left}` + (g.quiet >= MAX_QUIET - 12 && !g.over ? `・再 ${MAX_QUIET - g.quiet} 步不翻不吃就和` : '');
}
function say(text, tone = '') { const b = $('bubble'); b.textContent = text; b.className = 'bubble show ' + tone; }
const toneOf = pl => (g.color[pl] === RED ? 'r' : g.color[pl] === BLACK ? 'b' : '');
// 輪到自己時，畫面正中間蓋一個大印「該你了！」（同一步只提醒一次）
let calledKey = '';
function callTurn(pl) {
  const key = gen + ':' + (ON() ? netGid : '') + ':' + g.history.length;
  if (key === calledKey) return;
  calledKey = key;
  const el = $('yourTurn'), col = g.color[pl];
  el.className = 'yourturn ' + (col === RED ? 'r' : col === BLACK ? 'b' : 'n');
  el.querySelector('.yt-sub').textContent = !col ? '點一顆棋子翻開，翻到什麼顏色就執什麼' : `你是${COLOR_NAME[col]}・翻一顆，或走、吃一步`;
  el.hidden = false; void el.offsetWidth; el.classList.add('show');
  clearTimeout(callTurn.t); callTurn.t = setTimeout(() => { el.classList.remove('show'); setTimeout(() => { if (!el.classList.contains('show')) el.hidden = true; }, 400); }, 1900);
  try { sfx.start(); } catch { /* 沒聲音也沒關係 */ }
  try { if (navigator.vibrate) navigator.vibrate([60, 60, 120]); } catch { /* 不支援震動 */ }
}
function turnText() {
  if (g.over) return;
  const pl = g.turn;
  if (!isAI(pl) && myTurn() && cfg.mode !== 'watch') callTurn(pl);
  if (isAI(pl)) say(`${colName(pl)}（${who(pl)}）思考中…`, toneOf(pl));
  else if (ON() && pl !== online.myColor) say(`等 ${online.nameOf(pl) || '對手'} 下棋…${online.oppOnline() ? '' : '（對方斷線中）'}`, toneOf(pl));
  else if (!g.color[pl]) say('輪到你：點一顆棋子翻開，翻到什麼顏色就執什麼', toneOf(pl));
  else say(`輪到你（${COLOR_NAME[g.color[pl]]}）：翻一顆，或走、吃一步`, toneOf(pl));
}

async function startGame() {
  gen++; busy = false; sel = null; targets = []; armed = -1;
  g = newGame();
  try { if (!ON()) club.start({ mode: cfg.mode, level: cfg.mode === 'ai' ? cfg.level : undefined }); } catch (e) { console.warn(e); }
  await scene.ready;
  scene.stopParty(); scene.setMe(me()); scene.setBoard(g.board, g.up); scene.select(null); scene.showTargets([], g.board); scene.showLast(null); scene.showHint(null);
  $('result').hidden = true;
  hud(); drawRecord();
  sfx.start(); startAmbience();
  await sleep(500);
  next();
}

async function next() {
  hud();
  if (g.over) return finish();
  turnText();
  if (!isAI(g.turn)) return;
  const my = gen; busy = true; hud();
  const t0 = performance.now();
  const lv = levelOf(g.turn);
  const fast = cfg.mode === 'watch' && cfg.fast;
  const m = await aiMove(g, lv, fast ? Math.min(LEVELS[lv].time, 300) : undefined);
  if (my !== gen) return;
  const wait = (fast ? 80 : 550) - (performance.now() - t0);
  if (wait > 0) await sleep(wait);
  if (my !== gen) return;
  busy = false;
  if (!m) { g.over = true; g.winner = -g.turn; g.reason = 'stuck'; return finish(); }
  await doMove(m.from, m.to);
}

async function doMove(from, to, fromNet) {
  const my = gen;
  if (ON() && !fromNet) online.move(from, to, g.history.length);
  busy = true; sel = null; targets = []; armed = -1; scene.select(null); scene.showTargets([], g.board); scene.showHint(null);
  let rec;
  try { rec = play(g, from, to); } catch (e) { busy = false; say(e.message, 'warn'); sfx.bad(); hud(); return; }
  const fast = cfg.mode === 'watch' && cfg.fast;
  sfx.lift();
  if (rec.flip) {
    await scene.animateFlip(from, rec.piece, { fast, onLand: () => sfx.place() });
    if (my !== gen) return;
    if (rec.assign) {
      const pl = rec.by, col = g.color[pl];
      scene.banner(col === RED ? '紅' : '黑', col === RED ? '#b3241c' : '#1c1a17', 1.3);
      say(`${who(pl)}翻出${fullName(rec.piece)}，執${COLOR_NAME[col]}！`, col === RED ? 'r' : 'b');
      await sleep(fast ? 300 : 1200);
    }
  } else {
    await scene.animateMove(rec, { fast, onLand: () => sfx.place(), onCapture: () => { sfx.capture(); say(`${fullName(rec.piece)}吃${fullName(rec.captured)}！`, 'eat'); } });
  }
  if (my !== gen) return;
  scene.showLast(rec);
  hud(); drawRecord();
  busy = false;
  next();
}

function finish() {
  scene.select(null); scene.showTargets([], g.board); hud(); drawRecord();
  const w = g.winner, wc = w ? g.color[w] : 0; let title, sub, tone;
  const reason = REASONS[g.reason] || '';
  try { club.end({ mode: ON() ? 'online' : cfg.mode, level: cfg.mode === 'ai' && !ON() ? cfg.level : undefined, won: ON() ? w === online.myColor : cfg.mode === 'ai' ? w === cfg.human : undefined, draw: !w, reason: g.reason, moves: g.ply }, ON() ? 'net' + netGid : 'g' + gen); } catch (e) { console.warn(e); }
  if (!w) { title = '🤝 和局'; sub = reason; tone = 'draw'; sfx.draw(); }
  else {
    const wn = COLOR_NAME[wc] || '';
    if (ON()) {
      const won = w === online.myColor;
      title = won ? '🎉 你贏了！' : `😵 ${online.nameOf(w) || '對手'} 贏了`; tone = won ? 'win' : 'lose';
      won ? sfx.win() : sfx.lose();
      sub = `${wn}勝・${reason}`;
    } else if (cfg.mode === 'ai') {
      const won = w === cfg.human;
      title = won ? '🎉 你贏了！' : '😵 電腦贏了'; tone = won ? 'win' : 'lose';
      won ? sfx.win() : sfx.lose();
      const k = cfg.level; stats[k] = stats[k] || { w: 0, l: 0 }; stats[k][won ? 'w' : 'l']++; store.set('stats', stats);
      sub = `${wn}勝・${reason}<br><small>對 ${LEVELS[k].name} 戰績：${stats[k].w} 勝 ${stats[k].l} 敗</small>`;
    } else { title = `🎉 ${who(w)}（${wn}）獲勝！`; tone = 'win'; sfx.win(); sub = reason; }
  }
  setTimeout(() => scene.celebrate(wc), w ? 700 : 300);
  say(title.replace(/<[^>]+>/g, ''), tone);
  setTimeout(() => {
    $('resTitle').textContent = title; $('resSub').innerHTML = sub + `<br><small>共 ${g.ply} 步</small>`;
    $('again').textContent = ON() ? '再來一局（交換先後）' : againText;
    $('result').className = 'modal ' + tone; $('result').hidden = false;
  }, w ? 2200 : 900);
}

// ===== 玩家點棋盤 =====
function clearSel() { sel = null; targets = []; scene.select(null); scene.showTargets([], g.board); }
scene.onPoint = sq => {
  if (!g || g.over || busy || isAI(g.turn)) return;
  sound.unlock();
  if (!myTurn()) { say('還沒輪到你，等對手下棋', 'warn'); return; }
  const p = g.board[sq], col = g.color[g.turn];
  // 點蓋著的棋：翻開（已經選了一顆自己的棋時，先取消選取，再點一次才翻，避免手滑）
  if (p && !g.up[sq]) {
    if (sel != null && armed !== sq) { clearSel(); armed = sq; say('要翻開這顆嗎？再點一次就翻', 'hint'); sfx.select(); return; }
    doMove(sq, sq); return;
  }
  armed = -1;
  if (p && colorOf(p) === col) {
    if (sel === sq) { clearSel(); turnText(); return; }
    sel = sq;
    targets = legalMoves(g).filter(m => m.from === sq && m.to !== sq).map(m => m.to);
    scene.select(sq); scene.showTargets(targets, g.board); sfx.select();
    if (!targets.length) say(`這顆${pieceName(p)}現在走不了`, 'warn'); else turnText();
    return;
  }
  if (sel != null && targets.includes(sq)) { doMove(sel, sq); return; }
  if (sel != null) { say(whyNot(g, sel, sq) || '不能這樣走', 'warn'); sfx.bad(); return; }
  if (p) { say(`那是對方的${pieceName(p)}，先點你自己的棋子`, 'warn'); sfx.bad(); return; }
  if (!col) say('先點一顆蓋著的棋子翻開', 'warn');
};

// 拖拉走棋：按住自己翻開的棋子拖到目標格
const canPlay = () => g && !g.over && !busy && !isAI(g.turn) && myTurn();
scene.canDrag = sq => canPlay() && g.board[sq] && g.up[sq] && colorOf(g.board[sq]) === g.color[g.turn];
scene.onDragStart = sq => {
  sound.unlock(); armed = -1; sel = sq;
  targets = legalMoves(g).filter(m => m.from === sq && m.to !== sq).map(m => m.to);
  scene.selRing.visible = false; scene.showTargets(targets, g.board); sfx.lift();
};
scene.onDrop = (from, to) => {
  if (!canPlay()) return false;
  if (targets.includes(to)) { doMove(from, to); return true; }
  say(whyNot(g, from, to) || '不能這樣走', 'warn'); sfx.bad(); clearSel(); return false;
};

// ===== 棋譜、暗子 =====
function drawRecord() {
  const rows = g.history.map((h, i) => `<li><span class="n">${i + 1}.</span><span class="${h.flip ? 'x2' : colorOf(h.piece) === RED ? 'r' : 'b'}">${h.text}</span></li>`);
  $('recList').innerHTML = rows.join('') || '<li class="empty">還沒有走棋</li>';
}
function drawPool() {
  const pool = hiddenPool(g); let total = 0; for (const k in pool) total += pool[k];
  const side = col => `<div class="side ${col === RED ? 'r' : 'b'}"><h3>${COLOR_NAME[col]}・剩 ${[1, 2, 3, 4, 5, 6, 7].reduce((n, t) => n + pool[col * t], 0)} 顆</h3>` +
    [1, 2, 3, 4, 5, 6, 7].map(t => { const n = pool[col * t]; return `<div class="pc ${n ? '' : 'zero'}"><i>${pieceName(col * t)}</i><b><u style="width:${(n / COUNT[t]) * 100}%"></u></b><span>${n}/${COUNT[t]}</span></div>`; }).join('') + '</div>';
  const lost = c => lostOf(g, c).length;
  $('poolList').innerHTML = side(RED) + side(BLACK) + `<div class="sum">蓋著的共 ${total} 顆・已被吃：紅 ${lost(RED)}、黑 ${lost(BLACK)}</div>`;
}

// ===== 按鈕 =====
$('undo').onclick = () => {
  if (busy || !g.history.length || cfg.mode === 'watch' || ON()) return;
  gen++;
  const moves = g.history.slice(); moves.pop();
  if (cfg.mode === 'ai') while (moves.length && (moves.length % 2 === 0 ? A : B) !== cfg.human) moves.pop();
  g = replay(g.seed, moves);
  scene.stopParty(); $('result').hidden = true;
  scene.setBoard(g.board, g.up); scene.fillTrays(g.history); clearSel(); scene.showHint(null);
  scene.showLast(g.history[g.history.length - 1] || null);
  busy = false; armed = -1;
  say('已悔棋 ↩️'); hud(); drawRecord();
  setTimeout(() => { if (!busy) next(); }, 400);
};
$('hint').onclick = async () => {
  if (busy || g.over || isAI(g.turn) || !myTurn()) return;
  const my = gen; $('hint').disabled = true; say('讓老夫算算…🤔');
  const m = await aiMove(g, 'hard', 900);
  if (my !== gen || !m) return;
  scene.showHint(m);
  say(m.from === m.to ? '藍圈建議：翻開這一顆' : `藍圈建議：${pieceName(g.board[m.from])}這樣走`, 'hint'); hud();
};
$('restart').onclick = () => {
  if (ON()) { if (g.over) online.rematch(); else if (confirm('要認輸嗎？（認輸後可以再來一局）')) online.resign(); return; }
  if (!g.history.length || confirm('重新洗牌開新的一局？')) startGame();
};
let camMode = store.get('cam', 'top');
const drawCam = () => { $('cam').innerHTML = camMode === 'top' ? '🏞️<span>山水</span>' : '⬇️<span>俯瞰</span>'; $('cam').title = camMode === 'top' ? '切換成斜看山水' : '切換成俯瞰棋盤'; };
scene.setCamMode(camMode); drawCam();
$('cam').onclick = () => { camMode = camMode === 'top' ? 'scenic' : 'top'; store.set('cam', camMode); scene.setCamMode(camMode); drawCam(); sfx.select(); };
const againText = $('again').textContent;
$('again').onclick = () => { if (ON()) { $('result').hidden = true; online.rematch(); say('等房主開新的一局…'); return; } startGame(); };
$('toMenu').onclick = () => { $('result').hidden = true; openMenu(); };
$('menuBtn').onclick = () => openMenu();
$('rulesBtn').onclick = () => { $('rules').hidden = false; };
$('rulesClose').onclick = () => { $('rules').hidden = true; };
$('poolBtn').onclick = () => { drawPool(); $('pool').hidden = false; };
$('poolClose').onclick = () => { $('pool').hidden = true; };
$('recBtn').onclick = () => { drawRecord(); $('record').hidden = false; };
$('recClose').onclick = () => { $('record').hidden = true; };
for (const id of ['rules', 'pool', 'record']) $(id).addEventListener('click', e => { if (e.target === $(id)) $(id).hidden = true; });
$('resign').onclick = () => {
  if (!g || g.over || busy) return;
  const pl = cfg.mode === 'ai' ? cfg.human : ON() ? online.myColor : g.turn;
  if (cfg.mode === 'watch' || !confirm('確定要認輸嗎？')) return;
  $('record').hidden = true;
  if (ON()) { online.resign(); return; }
  gen++; g.over = true; g.winner = -pl; g.reason = 'resign'; busy = false; finish();
};
const drawSnd = () => { $('snd').innerHTML = (sound.on ? '🔊' : '🔇') + '<span>音效</span>'; $('mus').innerHTML = (sound.music ? '🎵' : '🔕') + '<span>音樂</span>'; $('mus').classList.toggle('off', !sound.music); };
$('mus').onclick = () => { sound.toggleMusic(); drawSnd(); };
$('snd').onclick = () => { sound.toggle(); sound.unlock(); drawSnd(); sfx.select(); };
drawSnd();
addEventListener('pointerdown', () => sound.unlock(), { once: true });

// ===== 選單 =====
const goText = $('go').textContent;
function openMenu() {
  const m = $('menu'); m.hidden = false;
  const pick = (k, val) => m.querySelectorAll(`[data-${k}]`).forEach(b => b.classList.toggle('on', b.dataset[k] === String(val)));
  const draw = () => {
    $('go').textContent = cfg.mode === 'online' ? (online.inRoom ? '回到房間' : '建立／加入房間') : goText;
    pick('mode', cfg.mode); pick('human', cfg.human); pick('level', cfg.level); pick('wa', cfg.watchA); pick('wb', cfg.watchB);
    m.querySelectorAll('.only').forEach(el => { el.hidden = !el.classList.contains('for-' + cfg.mode); });
    $('fast').checked = cfg.fast;
    const st = stats[cfg.level];
    $('rec').textContent = st ? `對「${LEVELS[cfg.level].name}」戰績：${st.w} 勝 ${st.l} 敗` : '';
  };
  m.querySelectorAll('[data-mode]').forEach(b => b.onclick = () => { cfg.mode = b.dataset.mode; sfx.select(); draw(); });
  m.querySelectorAll('[data-human]').forEach(b => b.onclick = () => { cfg.human = +b.dataset.human; sfx.select(); draw(); });
  m.querySelectorAll('[data-level]').forEach(b => b.onclick = () => { cfg.level = b.dataset.level; sfx.select(); draw(); });
  m.querySelectorAll('[data-wa]').forEach(b => b.onclick = () => { cfg.watchA = b.dataset.wa; sfx.select(); draw(); });
  m.querySelectorAll('[data-wb]').forEach(b => b.onclick = () => { cfg.watchB = b.dataset.wb; sfx.select(); draw(); });
  $('fast').onchange = e => { cfg.fast = e.target.checked; };
  $('go').onclick = () => {
    sound.unlock();
    if (cfg.mode === 'online') { m.hidden = true; online.open(); return; }
    if (online.inRoom) { if (!confirm('這樣會離開線上房間，確定嗎？')) return; quietLeave = true; online.leave(); }
    saveCfg(); m.hidden = true; startGame();
  };
  $('menuClose').hidden = !g || !g.history.length;
  $('menuClose').onclick = () => { m.hidden = true; };
  draw();
}
const lvBtns = attr => Object.entries(LEVELS).map(([k, v]) => `<button type="button" data-${attr}="${k}">${v.name}</button>`).join('');
$('lvA').innerHTML = lvBtns('level'); $('lvR').innerHTML = lvBtns('wa'); $('lvB').innerHTML = lvBtns('wb');

// ===== 線上房間：房主的 gid 就是洗牌種子，雙方用同一個種子重播棋步 =====
let quietLeave = false, netQ = null, netBusy = false, netGid = null;
const online = createOnline({
  game: 'banqi', title: '山水暗棋', version: VERSION,
  sides: [{ c: A, name: '先手' }, { c: B, name: '後手' }],
  newGame: gid => newGame(gid), play: (gg, f, t) => play(gg, f, t), replay: (mv, gid) => replay(gid, mv), other: c => -c,
  getNick: () => nick, setNick: n => { nick = n; store.set('nick', n); },
  onState: st => { netQ = st; pumpNet(); },
  onLeave: back => {
    if (quietLeave) { quietLeave = false; return; }
    if (cfg.mode === 'online') { cfg.mode = 'ai'; gen++; netGid = null; busy = false; g = newGame(); scene.stopParty(); scene.setMe(me()); scene.setBoard(g.board, g.up); scene.fillTrays([]); scene.showLast(null); $('result').hidden = true; hud(); drawRecord(); say(back ? '翻開一顆，看看運氣 🍵' : '已離開房間'); }
    openMenu();
  },
  onToast: t => say(t, 'warn'),
});
const same = (h, mv) => h.length <= mv.length && h.every((r, i) => r.from === mv[i][0] && r.to === mv[i][1]);
document.addEventListener('visibilitychange', () => { if (!document.hidden && ON() && online.st) { netQ = online.st; pumpNet(); } });
async function pumpNet() {
  if (netBusy) return; netBusy = true;
  try {
    while (netQ) {
      const st = netQ; netQ = null; const mv = st.moves || [];
      if (cfg.mode !== 'online' || st.gid !== netGid || !same(g.history, mv) || document.hidden || mv.length - g.history.length > 2) {
        cfg.mode = 'online'; for (const id of ['menu', 'rules', 'record', 'pool']) $(id).hidden = true;
        const fresh = st.gid !== netGid; netGid = st.gid;
        gen++; busy = false; sel = null; targets = []; armed = -1;
        await scene.ready;
        g = replay(st.gid, mv.map(([from, to]) => ({ from, to })));
        scene.stopParty(); scene.setMe(me()); scene.setBoard(g.board, g.up); scene.fillTrays(g.history); clearSel(); scene.showHint(null);
        scene.showLast(g.history[g.history.length - 1] || null);
        $('result').hidden = true; drawRecord();
        if (fresh && !mv.length) { sfx.start(); startAmbience(); say(online.myColor === A ? '你是先手，請翻開第一顆棋' : '你是後手，等對手先翻', 'hint'); await sleep(900); }
        if (g.over) { finish(); continue; }
      }
      while (g.history.length < mv.length) {
        while (busy) await sleep(60);
        if (netQ) break;
        const [f, t] = mv[g.history.length];
        await doMove(f, t, true);
      }
      if (st.over && st.over.reason === 'resign' && !g.over) { gen++; busy = false; g.over = true; g.winner = st.over.winner; g.reason = 'resign'; finish(); }
      hud(); if (!g.over && !busy) turnText();
    }
  } finally { netBusy = false; }
}

// 先擺好一盤蓋著的棋，再打開選單
g = newGame(); scene.setBoard(g.board, g.up); hud(); drawRecord(); say('翻開一顆，看看運氣 🍵');
openMenu(); startAmbience();
online.autoResume().then(ok => { if (ok) $('menu').hidden = true; });
if (location.hash === '#auto') { cfg.mode = 'watch'; cfg.fast = true; $('menu').hidden = true; startGame(); }
window.__bq = { get g() { return g; }, scene, cfg, sound, online, screenOf: sq => scene.screenOf(sq), legal: () => legalMoves(g), SQ };
