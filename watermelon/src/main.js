// 西瓜棋：畫面流程（選單、輪流、電腦、悔棋、提示、結算）
import { BLACK, WHITE, other, newGame, play, legalMoves, replay, count, NAMES, REASONS, MAX_QUIET } from './rules.js';
import { LEVELS } from './ai.js';
import { Scene3D } from './scene.js';
import { sfx, sound, startAmbience } from './audio.js';

const $ = id => document.getElementById(id);
const VERSION = typeof __VERSION__ !== 'undefined' ? __VERSION__ : 'dev';
const store = {
  get(k, d) { try { const v = localStorage.getItem('wm_' + k); return v == null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { localStorage.setItem('wm_' + k, JSON.stringify(v)); } catch { /* 無痕 */ } },
};
const sleep = ms => new Promise(r => setTimeout(r, ms));

// ===== 設定 =====
const cfg = Object.assign({ mode: 'ai', human: BLACK, level: 'normal', watchB: 'hard', watchW: 'normal', fast: false, names: ['玩家一', '玩家二'] }, store.get('cfg', {}));
const saveCfg = () => store.set('cfg', cfg);
// 從桌遊俱樂部大廳進來時，網址 # 後面帶著暱稱（用完馬上從網址拿掉）
let nick = store.get('nick', '');
try {
  const m = location.hash.match(/club=([\w-]+)/);
  if (m) {
    const d = JSON.parse(decodeURIComponent(escape(atob(m[1].replace(/-/g, '+').replace(/_/g, '/')))));
    if (d.n) { nick = String(d.n).slice(0, 12); store.set('nick', nick); if (cfg.names[0] === '玩家一') cfg.names[0] = nick; }
    history.replaceState(null, '', location.pathname + location.search);
  }
} catch { /* 格式不對就算了 */ }
const stats = store.get('stats', {});

// ===== 3D =====
$('ver').textContent = VERSION;
const scene = new Scene3D($('stage'), { base: 'models/', onProgress: p => { $('loadbar').style.width = Math.round(p * 100) + '%'; } });
scene.ready.then(() => { $('loading').classList.add('done'); setTimeout(() => $('loading').remove(), 700); });

// ===== 電腦（背景執行緒） =====
let worker = null, reqId = 0;
const pending = new Map();
function aiMove(g, level, time) {
  if (!worker) {
    worker = new Worker(typeof __AIWORKER__ !== 'undefined' ? __AIWORKER__ : 'aiworker.js', { type: 'module' });
    worker.onmessage = e => { const r = pending.get(e.data.id); if (r) { pending.delete(e.data.id); r(e.data.move); } };
  }
  const id = ++reqId;
  return new Promise(res => {
    pending.set(id, res);
    worker.postMessage({ id, board: g.board, turn: g.turn, level, time, seen: Object.keys(g.seen).filter(k => g.seen[k] >= 1) });
  });
}

// ===== 對局狀態 =====
let g = null, gen = 0, busy = false, sel = null, targets = [], first = BLACK;
const isAI = c => cfg.mode === 'watch' || (cfg.mode === 'ai' && c !== cfg.human);
const levelOf = c => cfg.mode === 'watch' ? (c === BLACK ? cfg.watchB : cfg.watchW) : cfg.level;
function who(c) {
  if (cfg.mode === 'pvp') return cfg.names[c === BLACK ? 0 : 1];
  if (cfg.mode === 'watch') return '電腦・' + LEVELS[levelOf(c)].name;
  return c === cfg.human ? (nick || '你') : '電腦・' + LEVELS[cfg.level].name;
}

function hud() {
  for (const c of [BLACK, WHITE]) {
    const el = $(c === BLACK ? 'pB' : 'pW');
    const n = count(g.board, c);
    el.querySelector('.who').textContent = who(c);
    el.querySelector('.dots').innerHTML = Array.from({ length: 6 }, (_, i) => `<i class="${i < n ? 'on' : ''}"></i>`).join('');
    el.classList.toggle('turn', !g.over && g.turn === c);
  }
  $('undo').disabled = busy || !g.history.length || cfg.mode === 'watch';
  $('hint').disabled = busy || g.over || isAI(g.turn);
  $('moves').textContent = `第 ${g.ply + 1} 手` + (g.quiet >= MAX_QUIET - 20 && !g.over ? `・再 ${MAX_QUIET - g.quiet} 手沒吃子就和局` : '');
}
function say(text, tone = '') {
  const b = $('bubble'); b.textContent = text; b.className = 'bubble show ' + tone;
}
function turnText() {
  if (g.over) return;
  const c = g.turn;
  if (isAI(c)) say(`${NAMES[c]}（${who(c)}）思考中…`, c === BLACK ? 'b' : 'w');
  else if (cfg.mode === 'pvp') say(`輪到 ${who(c)}（${NAMES[c]}）`, c === BLACK ? 'b' : 'w');
  else say(`輪到你了！點你的${NAMES[c]}`, c === BLACK ? 'b' : 'w');
}

async function startGame() {
  gen++; busy = false; sel = null; targets = [];
  first = BLACK;
  g = newGame(first);
  scene.stopParty(); scene.setBoard(g.board); scene.select(null); scene.showTargets([]); scene.showLast(null); scene.showHint(null);
  $('result').hidden = true;
  hud();
  const view = cfg.mode === 'ai' ? cfg.human : BLACK;
  scene.viewFrom(view);
  sfx.start(); startAmbience();
  await sleep(400);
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
  const m = await aiMove(g, lv, cfg.mode === 'watch' && cfg.fast ? Math.min(LEVELS[lv].time, 300) : undefined);
  if (my !== gen) return;
  const wait = (cfg.mode === 'watch' && cfg.fast ? 150 : 650) - (performance.now() - t0);
  if (wait > 0) await sleep(wait);
  if (my !== gen) return;
  busy = false;
  if (!m) { g.over = true; g.winner = other(g.turn); g.reason = 'stuck'; return finish(); }
  await doMove(m.from, m.to);
}

async function doMove(from, to) {
  const my = gen;
  busy = true; sel = null; targets = []; scene.select(null); scene.showTargets([]); scene.showHint(null);
  let rec;
  try { rec = play(g, from, to); } catch (e) { busy = false; say(e.message, 'warn'); sfx.bad(); return; }
  hud();
  const fast = cfg.mode === 'watch' && cfg.fast;
  await scene.animateMove(rec, {
    fast,
    onStep: () => sfx.step(),
    onCapture: n => { sfx.dizzy(); say(n > 1 ? `一口氣圍吃 ${n} 顆！🍉` : '圍吃一顆！🍉', 'eat'); scene.nod(); },
    onCrack: () => { sfx.crack(); sfx.splash(); setTimeout(() => sfx.squeak(), 250); },
  });
  if (my !== gen) return;
  sfx.land();
  scene.showLast(rec);
  busy = false;
  if (rec.captured.length) await sleep(fast ? 150 : 500);
  if (my !== gen) return;
  next();
}

function finish() {
  scene.select(null); scene.showTargets([]); hud();
  const w = g.winner;
  let title, sub, tone;
  if (!w) { title = '🤝 和局'; sub = REASONS[g.reason] || ''; tone = 'draw'; sfx.draw(); }
  else {
    const reason = g.reason === 'few' ? `${NAMES[other(w)]}只剩 ${count(g.board, other(w))} 顆` : g.reason === 'stuck' ? `${NAMES[other(w)]}被困住、無路可走` : REASONS[g.reason];
    if (cfg.mode === 'ai') {
      const won = w === cfg.human;
      title = won ? '🎉 你贏了！' : '😵 電腦贏了';
      tone = won ? 'win' : 'lose';
      won ? sfx.win() : sfx.lose();
      const k = cfg.level; stats[k] = stats[k] || { w: 0, l: 0 }; stats[k][won ? 'w' : 'l']++; store.set('stats', stats);
      sub = reason + `<br><small>對 ${LEVELS[k].name} 戰績：${stats[k].w} 勝 ${stats[k].l} 敗</small>`;
    } else {
      title = `🎉 ${who(w)}（${NAMES[w]}）獲勝！`; tone = 'win'; sfx.win(); sub = reason;
    }
    scene.celebrate(w);
  }
  say(title.replace(/<[^>]+>/g, ''), tone);
  setTimeout(() => {
    $('resTitle').textContent = title; $('resSub').innerHTML = sub + `<br><small>共 ${g.ply} 手</small>`;
    $('result').className = 'modal ' + tone; $('result').hidden = false;
  }, w ? 1600 : 600);
}

// ===== 玩家點棋盤 =====
scene.onPoint = pt => {
  if (!g || g.over || busy || isAI(g.turn)) return;
  sound.unlock();
  if (g.board[pt] === g.turn) {
    if (sel === pt) { sel = null; targets = []; scene.select(null); scene.showTargets([]); return; }
    sel = pt;
    targets = legalMoves(g.board, g.turn).filter(m => m.from === pt).map(m => m.to);
    scene.select(pt); scene.showTargets(targets); sfx.select();
    if (!targets.length) say('這顆被擋住了，換一顆吧', 'warn');
    else turnText();
    return;
  }
  if (sel != null && targets.includes(pt)) { doMove(sel, pt); return; }
  if (g.board[pt] && g.board[pt] !== g.turn) { say(`那是對方的${NAMES[g.board[pt]]}喔`, 'warn'); sfx.bad(); return; }
  if (sel != null) { say('只能沿著線走到相鄰的空點', 'warn'); sfx.bad(); }
};

// ===== 按鈕 =====
$('undo').onclick = () => {
  if (busy || !g.history.length || cfg.mode === 'watch') return;
  gen++;
  let moves = g.history.slice();
  moves.pop();
  if (cfg.mode === 'ai') while (moves.length && (moves.length % 2 === 0 ? first : other(first)) !== cfg.human) moves.pop();
  g = replay(first, moves);
  scene.stopParty(); $('result').hidden = true;
  scene.setBoard(g.board); scene.fillBowls(g.history); scene.select(null); scene.showTargets([]); scene.showHint(null);
  scene.showLast(g.history[g.history.length - 1] || null);
  sel = null; targets = []; busy = false;
  say('已悔棋 ↩️', ''); hud();
  setTimeout(() => { if (!busy) next(); }, 500);
};
$('hint').onclick = async () => {
  if (busy || g.over || isAI(g.turn)) return;
  const my = gen; $('hint').disabled = true; say('讓我想想…🤔', '');
  const m = await aiMove(g, 'hard', 700);
  if (my !== gen || !m) return;
  scene.showHint(m); say('藍色圈圈：建議這樣走', 'hint'); hud();
};
$('restart').onclick = () => { if (!g.history.length || confirm('重新開始這一局？')) startGame(); };
$('view').onclick = () => { const cur = scene.camera.position.z >= 0 ? BLACK : WHITE; scene.viewFrom(other(cur)); };
$('again').onclick = () => startGame();
$('toMenu').onclick = () => { $('result').hidden = true; openMenu(); };
$('menuBtn').onclick = () => openMenu();
$('rulesBtn').onclick = () => { $('rules').hidden = false; };
$('rulesClose').onclick = () => { $('rules').hidden = true; };
const drawSnd = () => { $('snd').textContent = sound.on ? '🔊' : '🔇'; };
$('snd').onclick = () => { sound.toggle(); drawSnd(); sfx.select(); };
drawSnd();

// ===== 選單 =====
function openMenu() {
  const m = $('menu');
  m.hidden = false;
  const pick = (sel, val) => m.querySelectorAll(`[data-${sel}]`).forEach(b => b.classList.toggle('on', b.dataset[sel] === String(val)));
  const draw = () => {
    pick('mode', cfg.mode); pick('human', cfg.human); pick('level', cfg.level); pick('wb', cfg.watchB); pick('ww', cfg.watchW);
    m.querySelectorAll('.only').forEach(el => { el.hidden = !el.classList.contains('for-' + cfg.mode); });
    $('fast').checked = cfg.fast;
    $('n1').value = cfg.names[0]; $('n2').value = cfg.names[1];
    const st = stats[cfg.level];
    $('rec').textContent = st ? `對「${LEVELS[cfg.level].name}」戰績：${st.w} 勝 ${st.l} 敗` : '';
  };
  m.querySelectorAll('[data-mode]').forEach(b => b.onclick = () => { cfg.mode = b.dataset.mode; sfx.select(); draw(); });
  m.querySelectorAll('[data-human]').forEach(b => b.onclick = () => { cfg.human = +b.dataset.human; sfx.select(); draw(); });
  m.querySelectorAll('[data-level]').forEach(b => b.onclick = () => { cfg.level = b.dataset.level; sfx.select(); draw(); });
  m.querySelectorAll('[data-wb]').forEach(b => b.onclick = () => { cfg.watchB = b.dataset.wb; sfx.select(); draw(); });
  m.querySelectorAll('[data-ww]').forEach(b => b.onclick = () => { cfg.watchW = b.dataset.ww; sfx.select(); draw(); });
  $('fast').onchange = e => { cfg.fast = e.target.checked; };
  $('go').onclick = () => {
    cfg.names = [$('n1').value.trim() || '玩家一', $('n2').value.trim() || '玩家二'];
    saveCfg(); m.hidden = true; sound.unlock(); startGame();
  };
  $('menuClose').hidden = !g;
  $('menuClose').onclick = () => { m.hidden = true; };
  draw();
}

// 難度按鈕
const lvBtns = (attr) => Object.entries(LEVELS).map(([k, v]) => `<button type="button" data-${attr}="${k}">${v.name}</button>`).join('');
$('lvA').innerHTML = lvBtns('level'); $('lvB').innerHTML = lvBtns('wb'); $('lvW').innerHTML = lvBtns('ww');

// 先擺好開局畫面，再打開選單
g = newGame(BLACK); scene.setBoard(g.board); hud(); say('歡迎來到西瓜田！🍉', '');
openMenu();
// 測試用：網址加 #auto 直接開始電腦對打
if (location.hash === '#auto') { cfg.mode = 'watch'; cfg.fast = true; $('menu').hidden = true; startGame(); }
window.__wm = { get g() { return g; }, scene, cfg };
// 測試用：取得某個點在螢幕上的位置
window.__wm.screenOf = (pt) => {
  const s = scene; const P = s.hits[pt].position.clone(); P.project(s.camera);
  const r = s.renderer.domElement.getBoundingClientRect();
  return [r.left + (P.x + 1) / 2 * r.width, r.top + (1 - P.y) / 2 * r.height];
};
