// 象棋：畫面流程（選單、輪流、電腦、悔棋、提示、棋譜、結算）
import { RED, BLACK, K, newGame, play, legalMoves, genMoves, replay, REASONS, SIDE_NAME, MAX_QUIET, side, pieceName, seenKeys, kingOf, START } from './rules.js';
import { LEVELS } from './ai.js';
import { Scene3D } from './scene.js';
import { sfx, sound, startAmbience } from './audio.js';
import { createOnline } from '../../shared/online.js';
import { yourTurn } from '../../shared/your-turn.js';
import { joinClub } from '../../shared/club-gate-game.js';

const $ = id => document.getElementById(id);
const VERSION = typeof __VERSION__ !== 'undefined' ? __VERSION__ : 'dev';
// 桌遊俱樂部：來客數限制、對局紀錄、意見回饋、錯誤回報（後台看得到）
const club = joinClub('xiangqi', VERSION, { back: '../', getNick: () => store.get('nick', '') });
const store = {
  get(k, d) { try { const v = localStorage.getItem('xq_' + k); return v == null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { localStorage.setItem('xq_' + k, JSON.stringify(v)); } catch { /* 無痕 */ } },
};
const sleep = ms => new Promise(r => setTimeout(r, ms));

const cfg = Object.assign({ mode: 'ai', human: RED, level: 'normal', watchR: 'hard', watchB: 'normal', fast: false, names: ['紅方棋士', '黑方棋士'] }, store.get('cfg', {}));
if (cfg.mode === 'pvp') cfg.mode = 'ai';   // 同機輪流已改成線上房間
const saveCfg = () => store.set('cfg', { ...cfg, mode: cfg.mode === 'online' ? 'ai' : cfg.mode });
// 從桌遊俱樂部大廳進來時，網址 # 後面帶著暱稱（用完馬上從網址拿掉）
let nick = store.get('nick', '');
try {
  const m = location.hash.match(/club=([\w-]+)/);
  if (m) {
    const d = JSON.parse(decodeURIComponent(escape(atob(m[1].replace(/-/g, '+').replace(/_/g, '/')))));
    if (d.n) { nick = String(d.n).slice(0, 12); store.set('nick', nick); if (cfg.names[0] === '紅方棋士') cfg.names[0] = nick; }
    history.replaceState(null, '', location.pathname + location.search);
  }
} catch { /* 格式不對就算了 */ }
const stats = store.get('stats', {});

$('ver').textContent = VERSION;
const scene = new Scene3D($('stage'), { onProgress: p => { $('loadbar').style.width = Math.round(p * 100) + '%'; } });
scene.ready.then(() => { $('loading').classList.add('done'); setTimeout(() => $('loading').remove(), 800); });

// ===== 電腦（背景執行緒） =====
let worker = null, reqId = 0;
const pending = new Map();
function aiMove(g, level, time) {
  if (!worker) {
    worker = new Worker(typeof __AIWORKER__ !== 'undefined' ? __AIWORKER__ : 'aiworker.js', { type: 'module' });
    worker.onmessage = e => { const r = pending.get(e.data.id); if (r) { pending.delete(e.data.id); r(e.data.move); } };
  }
  const id = ++reqId;
  const seen = seenKeys(g);   // 每個局面出現過幾次
  return new Promise(res => { pending.set(id, res); worker.postMessage({ id, board: Array.from(g.board), turn: g.turn, level, time, seen }); });
}

// ===== 對局狀態 =====
let g = null, gen = 0, busy = false, sel = null, targets = [];
const isAI = c => cfg.mode === 'watch' || (cfg.mode === 'ai' && c !== cfg.human);
const ON = () => cfg.mode === 'online';
const myTurn = () => !ON() || (g && g.turn === online.myColor);
const levelOf = c => (cfg.mode === 'watch' ? (c === RED ? cfg.watchR : cfg.watchB) : cfg.level);
function who(c) {
  if (ON()) return (online.nameOf(c) || SIDE_NAME[c]) + (c === online.myColor ? '（你）' : '');
  if (cfg.mode === 'watch') return '電腦・' + LEVELS[levelOf(c)].name;
  return c === cfg.human ? (nick || '你') : '電腦・' + LEVELS[cfg.level].name;
}
function capturedBy(c) { return g.history.filter(h => h.by === c && h.captured).map(h => h.captured); }

function hud() {
  for (const c of [RED, BLACK]) {
    const el = $(c === RED ? 'pR' : 'pB');
    el.querySelector('.who').textContent = who(c);
    el.querySelector('.caps').innerHTML = capturedBy(c).map(p => `<i class="${p > 0 ? 'r' : 'b'}">${pieceName(p)}</i>`).join('');
    el.classList.toggle('turn', !g.over && g.turn === c);
  }
  $('undo').disabled = busy || !g.history.length || cfg.mode === 'watch' || ON();
  $('hint').disabled = busy || g.over || isAI(g.turn) || !myTurn();
  const last = g.history[g.history.length - 1];
  const round = Math.floor(g.ply / 2) + 1;
  $('moves').textContent = (last ? `${SIDE_NAME[last.by][0]}：${last.text}` : '開局') + `・第 ${round} 回合` + (g.quiet >= MAX_QUIET - 20 && !g.over ? `・再 ${Math.ceil((MAX_QUIET - g.quiet) / 2)} 回合不吃子就和` : '');
  scene.showCheck(g.check && !g.over ? kingOf(g.pos, g.turn) : (g.over && g.reason === 'mate' ? kingOf(g.pos, g.turn) : null));
}
function say(text, tone = '') { const b = $('bubble'); b.textContent = text; b.className = 'bubble show ' + tone; }
function turnText() {
  if (g.over) return;
  const c = g.turn, tone = c === RED ? 'r' : 'b';
  const chk = g.check ? '（被將軍！）' : '';
  if (isAI(c)) say(`${SIDE_NAME[c]}（${who(c)}）思考中…${chk}`, tone);
  else if (ON() && c !== online.myColor) say(`等 ${online.nameOf(c) || '對手'} 落子…${online.oppOnline() ? '' : '（對方斷線中）'}`, tone);
  else { say(g.check ? '被將軍了！快解將' : '輪到你了，請落子', g.check ? 'warn' : tone); if (cfg.mode !== 'watch') yourTurn({ title: g.check ? '將軍！' : '該你了！', sub: g.check ? '被將軍了，快解將' : `你是${SIDE_NAME[c]}・請落子`, color: c === RED ? '#b3241c' : '#1c1a17', key: `xq:${gen}:${ON() ? netGid : 0}:${g.history.length}` }); }
}

async function startGame() {
  gen++; busy = false; sel = null; targets = [];
  g = newGame(RED);
  try { if (cfg.mode !== 'online') club.start({ mode: cfg.mode, level: cfg.mode === 'ai' ? cfg.level : undefined }); } catch (e) { console.warn(e); }
  await scene.ready;
  scene.stopParty(); scene.setBoard(g.board); scene.select(null); scene.showTargets([], g.board); scene.showLast(null); scene.showHint(null);
  $('result').hidden = true;
  hud();
  scene.viewFrom(cfg.mode === 'ai' ? cfg.human : RED);
  sfx.start(); startAmbience();
  await sleep(600);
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
  const m = await aiMove(g, lv, fast ? Math.min(LEVELS[lv].time, 400) : undefined);
  if (my !== gen) return;
  const wait = (fast ? 100 : 500) - (performance.now() - t0);
  if (wait > 0) await sleep(wait);
  if (my !== gen) return;
  busy = false;
  if (!m) { g.over = true; g.winner = -g.turn; g.reason = 'mate'; return finish(); }
  await doMove(m.from, m.to);
}

async function doMove(from, to, fromNet) {
  const my = gen;
  if (ON() && !fromNet) online.move(from, to, g.history.length);
  busy = true; sel = null; targets = []; scene.select(null); scene.showTargets([], g.board); scene.showHint(null);
  let rec;
  try { rec = play(g, from, to); } catch (e) { busy = false; say(e.message, 'warn'); sfx.bad(); hud(); return; }
  const fast = cfg.mode === 'watch' && cfg.fast;
  sfx.lift();
  await scene.animateMove(rec, { fast, onLand: () => sfx.place(), onCapture: () => { sfx.capture(); say(`${pieceName(rec.piece)}吃${pieceName(rec.captured)}！`, 'eat'); } });
  if (my !== gen) return;
  scene.showLast(rec);
  hud(); drawRecord();
  if (rec.check && !g.over) { sfx.check(); scene.banner('將軍', rec.by === RED ? '#b3241c' : '#1c1a17'); await sleep(fast ? 300 : 1000); }
  if (my !== gen) return;
  busy = false;
  next();
}

function finish() {
  scene.select(null); scene.showTargets([], g.board); hud(); drawRecord();
  const w = g.winner; let title, sub, tone;
  const reason = REASONS[g.reason] || '';
  try { club.end({ mode: ON() ? 'online' : cfg.mode, level: cfg.mode === 'ai' && !ON() ? cfg.level : undefined, won: ON() ? w === online.myColor : cfg.mode === 'ai' ? w === cfg.human : undefined, draw: !w, reason: g.reason, moves: g.ply }, ON() ? 'net' + netGid : 'g' + gen); } catch (e) { console.warn(e); }
  if (!w) { title = '🤝 和局'; sub = reason; tone = 'draw'; sfx.draw(); }
  else {
    if (g.reason === 'mate') scene.banner('絕殺', w === RED ? '#b3241c' : '#1c1a17', 1.4);
    if (ON()) {
      const won = w === online.myColor;
      title = won ? '🎉 你贏了！' : `😵 ${online.nameOf(w) || '對手'} 贏了`; tone = won ? 'win' : 'lose';
      won ? sfx.win() : sfx.lose();
      sub = `${SIDE_NAME[w]}勝・${reason}`;
    } else if (cfg.mode === 'ai') {
      const won = w === cfg.human;
      title = won ? '🎉 你贏了！' : '😵 電腦贏了'; tone = won ? 'win' : 'lose';
      won ? sfx.win() : sfx.lose();
      const k = cfg.level; stats[k] = stats[k] || { w: 0, l: 0 }; stats[k][won ? 'w' : 'l']++; store.set('stats', stats);
      sub = `${SIDE_NAME[w]}勝・${reason}<br><small>對 ${LEVELS[k].name} 戰績：${stats[k].w} 勝 ${stats[k].l} 敗</small>`;
    } else { title = `🎉 ${who(w)}（${SIDE_NAME[w]}）獲勝！`; tone = 'win'; sfx.win(); sub = reason; }
  }
  setTimeout(() => scene.celebrate(w), w ? 900 : 300);
  say(title.replace(/<[^>]+>/g, ''), tone);
  setTimeout(() => {
    $('resTitle').textContent = title; $('resSub').innerHTML = sub + `<br><small>共 ${Math.ceil(g.ply / 2)} 回合</small>`;
    $('again').textContent = ON() ? '再來一局（交換先後）' : againText;
    $('result').className = 'modal ' + tone; $('result').hidden = false;
  }, w ? 2400 : 900);
}

// ===== 玩家點棋盤 =====
scene.onPoint = sq => {
  if (!g || g.over || busy || isAI(g.turn)) return;
  sound.unlock();
  if (!myTurn()) { say('還沒輪到你，等對手落子', 'warn'); return; }
  const p = g.board[sq];
  if (p && side(p) === g.turn) {
    if (sel === sq) { sel = null; targets = []; scene.select(null); scene.showTargets([], g.board); return; }
    sel = sq;
    targets = legalMoves(g.pos).filter(m => (m & 127) === sq).map(m => m >> 7);
    scene.select(sq); scene.showTargets(targets, g.board); sfx.select();
    if (!targets.length) say(g.check ? `${pieceName(p)}解不了將，換一顆` : `這顆${pieceName(p)}現在走不了`, 'warn');
    else turnText();
    return;
  }
  if (sel != null && targets.includes(sq)) { doMove(sel, sq); return; }
  if (sel != null) {
    const m = sel | (sq << 7);
    say(genMoves(g.pos).includes(m) ? (g.check ? '被將軍了，這步解不了將' : '這樣走會被將軍（或帥將照面）') : `${pieceName(g.board[sel])}不能這樣走`, 'warn');
    sfx.bad(); return;
  }
  if (p && side(p) !== g.turn && sel == null) { say(`那是對方的${pieceName(p)}`, 'warn'); sfx.bad(); }
};

// ===== 棋譜 =====
function drawRecord() {
  const rows = [];
  for (let i = 0; i < g.history.length; i += 2) {
    const a = g.history[i], b = g.history[i + 1];
    rows.push(`<li><span class="n">${i / 2 + 1}.</span><span class="${a.by === RED ? 'r' : 'b'}">${a.text}</span><span class="${b && b.by === RED ? 'r' : 'b'}">${b ? b.text : ''}</span></li>`);
  }
  $('recList').innerHTML = rows.join('') || '<li class="empty">還沒有走棋</li>';
}

// ===== 按鈕 =====
$('undo').onclick = () => {
  if (busy || !g.history.length || cfg.mode === 'watch') return;
  gen++;
  const moves = g.history.slice(); moves.pop();
  if (cfg.mode === 'ai') while (moves.length && (moves.length % 2 === 0 ? RED : BLACK) !== cfg.human) moves.pop();
  g = replay(RED, moves);
  scene.stopParty(); $('result').hidden = true;
  scene.setBoard(g.board); scene.fillTrays(g.history); scene.select(null); scene.showTargets([], g.board); scene.showHint(null);
  scene.showLast(g.history[g.history.length - 1] || null);
  sel = null; targets = []; busy = false;
  say('已悔棋 ↩️'); hud(); drawRecord();
  setTimeout(() => { if (!busy) next(); }, 400);
};
$('hint').onclick = async () => {
  if (busy || g.over || isAI(g.turn)) return;
  const my = gen; $('hint').disabled = true; say('讓老夫想想…🤔');
  const m = await aiMove(g, 'hard', 900);
  if (my !== gen || !m) return;
  scene.showHint(m); say(`藍圈建議：${pieceName(g.board[m.from])}這樣走`, 'hint'); hud();
};
$('restart').onclick = () => {
  if (ON()) { if (g.over) online.rematch(); else if (confirm('要認輸嗎？（認輸後可以再來一局）')) online.resign(); return; }
  if (!g.history.length || confirm('重新開始這一局？')) startGame();
};
$('view').onclick = () => scene.viewFrom(scene.view === RED ? BLACK : RED);
// 視角：俯瞰（好下棋）／山水（斜看風景）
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
$('recBtn').onclick = () => { drawRecord(); $('record').hidden = false; };
$('recClose').onclick = () => { $('record').hidden = true; };
$('resign').onclick = () => {
  if (!g || g.over || busy) return;
  const me = cfg.mode === 'ai' ? cfg.human : ON() ? online.myColor : g.turn;
  if (cfg.mode === 'watch' || !confirm(`${SIDE_NAME[me]}要認輸嗎？`)) return;
  if (ON()) { $('record').hidden = true; online.resign(); return; }
  $('record').hidden = true; gen++; g.over = true; g.winner = -me; g.reason = 'resign'; busy = false; finish();
};
const drawSnd = () => { $('snd').innerHTML = (sound.on ? '🔊' : '🔇') + '<span>音效</span>'; $('mus').innerHTML = (sound.music ? '🎵' : '🔕') + '<span>音樂</span>'; $('mus').classList.toggle('off', !sound.music); };
$('mus').onclick = () => { sound.toggleMusic(); drawSnd(); };
$('snd').onclick = () => { sound.toggle(); sound.unlock(); drawSnd(); sfx.select(); };
drawSnd();
addEventListener('pointerdown', () => sound.unlock(), { once: true });

// ===== 選單 =====
function openMenu() {
  const m = $('menu'); m.hidden = false;
  const pick = (k, val) => m.querySelectorAll(`[data-${k}]`).forEach(b => b.classList.toggle('on', b.dataset[k] === String(val)));
  const draw = () => {
    $('go').textContent = cfg.mode === 'online' ? (online.inRoom ? '回到房間' : '建立／加入房間') : goText;
    pick('mode', cfg.mode); pick('human', cfg.human); pick('level', cfg.level); pick('wr', cfg.watchR); pick('wb', cfg.watchB);
    m.querySelectorAll('.only').forEach(el => { el.hidden = !el.classList.contains('for-' + cfg.mode); });
    $('fast').checked = cfg.fast; $('n1').value = cfg.names[0]; $('n2').value = cfg.names[1];
    const st = stats[cfg.level];
    $('rec').textContent = st ? `對「${LEVELS[cfg.level].name}」戰績：${st.w} 勝 ${st.l} 敗` : '';
  };
  m.querySelectorAll('[data-mode]').forEach(b => b.onclick = () => { cfg.mode = b.dataset.mode; sfx.select(); draw(); });
  m.querySelectorAll('[data-human]').forEach(b => b.onclick = () => { cfg.human = +b.dataset.human; sfx.select(); draw(); });
  m.querySelectorAll('[data-level]').forEach(b => b.onclick = () => { cfg.level = b.dataset.level; sfx.select(); draw(); });
  m.querySelectorAll('[data-wr]').forEach(b => b.onclick = () => { cfg.watchR = b.dataset.wr; sfx.select(); draw(); });
  m.querySelectorAll('[data-wb]').forEach(b => b.onclick = () => { cfg.watchB = b.dataset.wb; sfx.select(); draw(); });
  $('fast').onchange = e => { cfg.fast = e.target.checked; };
  $('go').onclick = () => {
    sound.unlock();
    if (cfg.mode === 'online') { m.hidden = true; online.open(); return; }
    if (online.inRoom) { if (!confirm('這樣會離開線上房間，確定嗎？')) return; quietLeave = true; online.leave(); }
    saveCfg(); m.hidden = true; startGame();
  };
  $('go').textContent = cfg.mode === 'online' ? (online.inRoom ? '回到房間' : '建立／加入房間') : goText;
  $('menuClose').hidden = !g || !g.history.length;
  $('menuClose').onclick = () => { m.hidden = true; };
  draw();
}
const goText = $('go').textContent;
const lvBtns = attr => Object.entries(LEVELS).map(([k, v]) => `<button type="button" data-${attr}="${k}">${v.name}</button>`).join('');
$('lvA').innerHTML = lvBtns('level'); $('lvR').innerHTML = lvBtns('wr'); $('lvB').innerHTML = lvBtns('wb');

// ===== 線上房間 =====
let quietLeave = false, netQ = null, netBusy = false, netGid = null;
const online = createOnline({
  game: 'xiangqi', title: '山水象棋', version: VERSION,
  sides: [{ c: RED, name: '紅方' }, { c: BLACK, name: '黑方' }],
  newGame: () => newGame(RED), play: (gg, f, t) => play(gg, f, t), replay: mv => replay(RED, mv), other: c => -c,
  getNick: () => nick, setNick: n => { nick = n; store.set('nick', n); },
  onState: st => { netQ = st; pumpNet(); },
  onLeave: back => {
    if (quietLeave) { quietLeave = false; return; }
    if (cfg.mode === 'online') { cfg.mode = 'ai'; gen++; netGid = null; busy = false; g = newGame(RED); scene.stopParty(); scene.setBoard(g.board); scene.fillTrays([]); $('result').hidden = true; hud(); drawRecord(); say(back ? '山水之間，對弈一局 🍵' : '已離開房間'); }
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
        cfg.mode = 'online'; $('menu').hidden = true; $('rules').hidden = true; $('record').hidden = true;
        const fresh = st.gid !== netGid; netGid = st.gid;
        gen++; busy = false; sel = null; targets = [];
        await scene.ready;
        g = replay(RED, mv.map(([from, to]) => ({ from, to })));
        scene.stopParty(); scene.setBoard(g.board); scene.fillTrays(g.history); scene.select(null); scene.showTargets([], g.board); scene.showHint(null);
        scene.showLast(g.history[g.history.length - 1] || null);
        $('result').hidden = true; scene.viewFrom(online.myColor ?? RED); drawRecord();
        if (fresh && !mv.length) { sfx.start(); startAmbience(); say(online.myColor === RED ? '你執紅方，請先行' : '你執黑方，對手先行', online.myColor === RED ? 'r' : 'b'); await sleep(900); }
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

// 先擺好開局，再打開選單
g = newGame(RED); scene.setBoard(g.board); hud(); drawRecord(); say('山水之間，對弈一局 🍵');
openMenu(); startAmbience();
online.autoResume().then(ok => { if (ok) $('menu').hidden = true; });
if (location.hash === '#auto') { cfg.mode = 'watch'; cfg.fast = true; $('menu').hidden = true; startGame(); }
window.__legal = () => legalMoves(g.pos).map(m => [m & 127, m >> 7]);
window.__xq = { get g() { return g; }, scene, cfg, sound, online, screenOf: sq => scene.screenOf(sq), START, K };

