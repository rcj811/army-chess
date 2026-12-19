// 西瓜棋：畫面流程（選單、輪流、電腦、悔棋、提示、結算）
import { BLACK, WHITE, other, newGame, play, legalMoves, replay, count, NAMES, REASONS, MAX_QUIET } from './rules.js';
import { LEVELS } from './ai.js';
import { Scene3D } from './scene.js';
import { sfx, sound, startAmbience } from './audio.js';
import { createOnline } from '../../shared/online.js';
import { yourTurn } from '../../shared/your-turn.js';
import { joinClub } from '../../shared/club-gate-game.js';

const $ = id => document.getElementById(id);
const VERSION = typeof __VERSION__ !== 'undefined' ? __VERSION__ : 'dev';
// 桌遊俱樂部：來客數限制、對局紀錄、意見回饋、錯誤回報（後台看得到）
const club = joinClub('watermelon', VERSION, { back: '../', getNick: () => store.get('nick', '') });
const store = {
  get(k, d) { try { const v = localStorage.getItem('wm_' + k); return v == null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { localStorage.setItem('wm_' + k, JSON.stringify(v)); } catch { /* 無痕 */ } },
};
const sleep = ms => new Promise(r => setTimeout(r, ms));

// ===== 設定 =====
const cfg = Object.assign({ mode: 'ai', human: BLACK, level: 'normal', watchB: 'hard', watchW: 'normal', fast: false, names: ['玩家一', '玩家二'] }, store.get('cfg', {}));
if (cfg.mode === 'pvp') cfg.mode = 'ai';   // 同機輪流已改成線上房間
const saveCfg = () => store.set('cfg', { ...cfg, mode: cfg.mode === 'online' ? 'ai' : cfg.mode });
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
const ON = () => cfg.mode === 'online';
scene.mineOf = () => ON() ? (online.myColor ?? BLACK) : cfg.mode === 'ai' ? cfg.human : BLACK; // 哪一方是「我」
const myTurn = () => !ON() || (g && g.turn === online.myColor);
const levelOf = c => cfg.mode === 'watch' ? (c === BLACK ? cfg.watchB : cfg.watchW) : cfg.level;
function who(c) {
  if (ON()) return (online.nameOf(c) || NAMES[c]) + (c === online.myColor ? '（你）' : '');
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
  $('undo').disabled = busy || !g.history.length || cfg.mode === 'watch' || ON();
  $('hint').disabled = busy || g.over || isAI(g.turn) || !myTurn();
  $('moves').textContent = `第 ${g.ply + 1} 手` + (g.quiet >= MAX_QUIET - 20 && !g.over ? `・再 ${MAX_QUIET - g.quiet} 手沒吃子就和局` : '');
}
function say(text, tone = '') {
  const b = $('bubble'); b.textContent = text; b.className = 'bubble show ' + tone;
}
function turnText() {
  if (g.over) return;
  const c = g.turn;
  if (isAI(c)) say(`${NAMES[c]}（${who(c)}）思考中…`, c === BLACK ? 'b' : 'w');
  else if (ON() && c !== online.myColor) say(`等 ${online.nameOf(c) || '對手'} 下棋…${online.oppOnline() ? '' : '（對方斷線中）'}`, c === BLACK ? 'b' : 'w');
  else { say(`輪到你了！點或拖你的${NAMES[c]}`, c === BLACK ? 'b' : 'w'); if (cfg.mode !== 'watch') yourTurn({ sub: `點或拖你的${NAMES[c]}`, color: c === BLACK ? '#2f2a24' : '#2e8b3a', key: `wm:${gen}:${ON() ? netGid : 0}:${g.history.length}` }); }
}

async function startGame() {
  gen++; busy = false; sel = null; targets = [];
  first = BLACK;
  g = newGame(first);
  try { if (cfg.mode !== 'online') club.start({ mode: cfg.mode, level: cfg.mode === 'ai' ? cfg.level : undefined }); } catch (e) { console.warn(e); }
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

async function doMove(from, to, fromNet, dropAt = null) {
  const my = gen;
  if (ON() && !fromNet) online.move(from, to, g.history.length);
  busy = true; sel = null; targets = []; scene.select(null); scene.showTargets([]); scene.showHint(null);
  let rec;
  try { rec = play(g, from, to); } catch (e) { busy = false; say(e.message, 'warn'); sfx.bad(); return; }
  hud();
  const fast = cfg.mode === 'watch' && cfg.fast;
  await scene.animateMove(rec, {
    fast, dropAt,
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
  try { club.end({ mode: ON() ? 'online' : cfg.mode, level: cfg.mode === 'ai' && !ON() ? cfg.level : undefined, won: ON() ? w === online.myColor : cfg.mode === 'ai' ? w === cfg.human : undefined, draw: !w, reason: g.reason, moves: g.history ? g.history.length : undefined }, ON() ? 'net' + netGid : 'g' + gen); } catch (e) { console.warn(e); }
  let title, sub, tone;
  if (!w) { title = '🤝 和局'; sub = REASONS[g.reason] || ''; tone = 'draw'; sfx.draw(); }
  else {
    const reason = g.reason === 'few' ? `${NAMES[other(w)]}只剩 ${count(g.board, other(w))} 顆` : g.reason === 'stuck' ? `${NAMES[other(w)]}被困住、無路可走` : REASONS[g.reason];
    if (ON()) {
      const won = w === online.myColor;
      title = won ? '🎉 你贏了！' : `😵 ${online.nameOf(w) || '對手'} 贏了`; tone = won ? 'win' : 'lose';
      won ? sfx.win() : sfx.lose();
      sub = g.reason === 'resign' ? `${NAMES[other(w)]}認輸` : reason;
    } else if (cfg.mode === 'ai') {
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
    $('again').textContent = ON() ? '再來一局（交換先後）' : againText;
    $('result').className = 'modal ' + tone; $('result').hidden = false;
  }, w ? 1600 : 600);
}

// ===== 玩家點棋盤 =====
scene.onPoint = pt => {
  if (!g || g.over || busy || isAI(g.turn)) return;
  sound.unlock();
  if (!myTurn()) { say('還沒輪到你喔，等對手下完', 'warn'); return; }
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

// ===== 拖曳 =====
const canAct = () => g && !g.over && !busy && !isAI(g.turn) && myTurn();
scene.onDragStart = pt => {
  if (!canAct() || g.board[pt] !== g.turn) return false;
  sound.unlock();
  sel = pt;
  targets = legalMoves(g.board, g.turn).filter(m => m.from === pt).map(m => m.to);
  if (!targets.length) { say('這顆被擋住了，換一顆吧', 'warn'); sfx.bad(); sel = null; return false; }
  scene.select(pt); scene.showTargets(targets); sfx.select();
  say('拖到綠圈放開 👆', '');
  return true;
};
scene.onDrop = (from, to, at) => {
  if (!canAct() || !targets.includes(to)) return false;
  doMove(from, to, false, at);
  return true;
};
scene.onDragCancel = () => { sfx.bad(); say('只能沿著線走到相鄰的空點（綠圈）', 'warn'); };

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
$('restart').onclick = () => {
  if (ON()) { if (g.over) online.rematch(); else if (confirm('要認輸嗎？（認輸後可以再來一局）')) online.resign(); return; }
  if (!g.history.length || confirm('重新開始這一局？')) startGame();
};
$('view').onclick = () => { const cur = scene.camera.position.z >= 0 ? BLACK : WHITE; scene.viewFrom(other(cur)); };
const againText = $('again').textContent;
$('again').onclick = () => { if (ON()) { $('result').hidden = true; online.rematch(); say('等房主開新的一局…'); return; } startGame(); };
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
    $('go').textContent = cfg.mode === 'online' ? (online.inRoom ? '回到房間' : '建立／加入房間') : goText;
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
    sound.unlock();
    if (cfg.mode === 'online') { m.hidden = true; online.open(); return; }
    if (online.inRoom) { if (!confirm('這樣會離開線上房間，確定嗎？')) return; quietLeave = true; online.leave(); }
    saveCfg(); m.hidden = true; startGame();
  };
  $('go').textContent = cfg.mode === 'online' ? (online.inRoom ? '回到房間' : '建立／加入房間') : goText;
  $('menuClose').hidden = !g;
  $('menuClose').onclick = () => { m.hidden = true; };
  draw();
}

const goText = $('go').textContent;
// 難度按鈕
const lvBtns = (attr) => Object.entries(LEVELS).map(([k, v]) => `<button type="button" data-${attr}="${k}">${v.name}</button>`).join('');
$('lvA').innerHTML = lvBtns('level'); $('lvB').innerHTML = lvBtns('wb'); $('lvW').innerHTML = lvBtns('ww');

// ===== 線上房間 =====
let quietLeave = false, netQ = null, netBusy = false, netGid = null;
const online = createOnline({
  game: 'watermelon', title: '西瓜棋', version: VERSION,
  sides: [{ c: BLACK, name: '⚫ 黑籽' }, { c: WHITE, name: '⚪ 白籽' }],
  newGame: () => newGame(BLACK), play: (gg, f, t) => play(gg, f, t), replay: mv => replay(BLACK, mv), other,
  getNick: () => nick, setNick: n => { nick = n; store.set('nick', n); },
  onState: st => { netQ = st; pumpNet(); },
  onLeave: back => {
    if (quietLeave) { quietLeave = false; return; }
    if (cfg.mode === 'online') { cfg.mode = 'ai'; gen++; netGid = null; busy = false; g = newGame(BLACK); scene.stopParty(); scene.setBoard(g.board); scene.fillBowls([]); $('result').hidden = true; hud(); say(back ? '歡迎來到西瓜田！🍉' : '已離開房間', ''); }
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
        cfg.mode = 'online'; $('menu').hidden = true; $('rules').hidden = true;
        const fresh = st.gid !== netGid; netGid = st.gid;
        gen++; busy = false; sel = null; targets = []; first = BLACK;
        g = replay(BLACK, mv.map(([from, to]) => ({ from, to })));
        scene.stopParty(); scene.setBoard(g.board); scene.fillBowls(g.history); scene.select(null); scene.showTargets([]); scene.showHint(null);
        scene.showLast(g.history[g.history.length - 1] || null);
        $('result').hidden = true; scene.viewFrom(online.myColor ?? BLACK);
        if (fresh && !mv.length) { sfx.start(); startAmbience(); say(online.myColor === BLACK ? '你是黑籽，先走！' : '你是白籽，對手先走', online.myColor === BLACK ? 'b' : 'w'); await sleep(900); }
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
REASONS.resign = REASONS.resign || '對方認輸';

// 先擺好開局畫面，再打開選單
g = newGame(BLACK); scene.setBoard(g.board); hud(); say('歡迎來到西瓜田！🍉', '');
openMenu();
online.autoResume().then(ok => { if (ok) $('menu').hidden = true; });
// 測試用：網址加 #auto 直接開始電腦對打
if (location.hash === '#auto') { cfg.mode = 'watch'; cfg.fast = true; $('menu').hidden = true; startGame(); }
window.__wm = { get g() { return g; }, scene, cfg, online };
window.__legal = () => legalMoves(g.board, g.turn).map(m => [m.from, m.to]);
// 測試用：取得某個點在螢幕上的位置
window.__wm.screenOf = (pt) => {
  const s = scene; const P = s.hits[pt].position.clone(); P.project(s.camera);
  const r = s.renderer.domElement.getBoundingClientRect();
  return [r.left + (P.x + 1) / 2 * r.width, r.top + (1 - P.y) / 2 * r.height];
};

