// 排7接龍 各式螢幕自動量測（規格 docs/designs/sevens-review.md 第 3、4.1、4.4 節）
// 用無頭 Chrome 在每種螢幕載入：首頁、牌局中、蓋牌確認、大7王（1～4 人並列）、線上開房視窗，
// 量測：超出畫面、橫向捲軸、元素互相重疊、桌上牌字級、手牌可點寬度、黑板字被擋、主控台錯誤。
// 截圖存到 /tmp/sevens-screens/（給人或子 Agent 目視檢查）。找不到 Chrome 時略過並說明。
import { chromium } from 'playwright-core';
import * as esbuild from 'esbuild';
import { createServer } from 'http';
import { readFileSync, existsSync, mkdirSync, cpSync, rmSync } from 'fs';
import { join, extname } from 'path';
import { tmpdir } from 'os';
import { newMatch, act, viewFor, options } from '../src/game.js';
import { aiAct } from '../src/ai.js';

const CHROME = [process.env.CHROME_PATH, '/usr/bin/google-chrome', '/usr/bin/google-chrome-stable', '/usr/bin/chromium', '/usr/bin/chromium-browser'].find(p => p && existsSync(p));
if (!CHROME) { console.log('  （略過）找不到 Chrome，畫面量測沒有執行'); process.exit(0); }
const FULL = process.argv.includes('--full'), SHOTS = '/tmp/sevens-screens';

// ---- 打包排7接龍到暫存資料夾，開一個小伺服器 ----
const root = join(tmpdir(), 'sevens-screens-site'); rmSync(root, { recursive: true, force: true }); mkdirSync(join(root, 'sevens'), { recursive: true });
cpSync('sevens/public', join(root, 'sevens'), { recursive: true });
await esbuild.build({ entryPoints: ['sevens/src/main.js'], bundle: true, format: 'esm', outfile: join(root, 'sevens/app.js'), define: { __VERSION__: '"test"' }, logLevel: 'error' });
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.webp': 'image/webp', '.png': 'image/png', '.svg': 'image/svg+xml', '.json': 'application/json' };
const srv = createServer((q, r) => { const f = join(root, decodeURIComponent(q.url.split('?')[0]).replace(/\/$/, '/index.html')); if (!existsSync(f)) { r.writeHead(404); r.end(); return; } r.writeHead(200, { 'content-type': MIME[extname(f)] || 'application/octet-stream' }); r.end(readFileSync(f)); });
await new Promise(ok => srv.listen(0, ok)); const URL = `http://127.0.0.1:${srv.address().port}/sevens/?net=local`;
mkdirSync(SHOTS, { recursive: true });

// ---- 準備牌局狀態（座位 0 是自己）----
let seed = 1; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
const LONG = '超長暱稱測試名字十二字';
const seats = () => [{ uid: 'me', name: LONG, z: 'phd' }, { ai: true, name: '陳碩士', z: 'master', level: 'normal' }, { ai: true, name: 'WWWWWWWWWWWW', z: 'prof', level: 'normal' }, { ai: true, name: '星野老師🌟', z: 'astro', level: 'normal' }];
function midGame(needCover) {
  for (let t = 0; t < 4000; t++) {
    const st = newMatch({ timer: 15, face: 'classic', level: 'normal' }, seats(), rnd);
    while (st.phase === 'play') {
      if (st.turn === 0 && st.step > 18 && st.covers.flat().length >= 2) { const o = options(st, 0); if (!needCover || o.cover) return st; }
      act(st, st.turn, aiAct(viewFor(st, st.turn), 'normal'));
    }
  }
  throw new Error('找不到需要的牌局');
}
function finished(k) { for (let t = 0; t < 500; t++) { try { return finished1(k); } catch { /* 再試 */ } } throw new Error('做不出並列牌局'); }
function finished1(k) {
  const st = newMatch({ timer: 15, face: 'classic', level: 'normal' }, seats(), rnd);
  while (st.phase === 'play') act(st, st.turn, aiAct(viewFor(st, st.turn), 'normal'));
  // 調成 k 人並列：前 k 名的蓋牌改成一樣的點數與張數
  if (k > 1) { const base = st.covers[st.order[0]]; for (let n = 1; n < k; n++) { const i = st.order[n]; st.covers[i] = base.map(c => c % 13 + 13 * ((Math.floor(c / 13) + n) % 4)); } }
  st.pts = st.covers.map(c => c.reduce((a, x) => a + (x % 13) + 1, 0));
  st.order = [0, 1, 2, 3].sort((a, b) => st.pts[a] - st.pts[b] || st.covers[a].length - st.covers[b].length || a - b);
  st.winner = st.order[0]; st.kings = st.order.filter(i => st.pts[i] === st.pts[st.winner] && st.covers[i].length === st.covers[st.winner].length);
  if (st.kings.length !== k) throw new Error(`並列人數不對 ${st.kings.length}/${k}`);
  return st;
}
const MID = midGame(false), COVER = midGame(true), OVER = [1, 2, 3, 4].map(finished);

// ---- 螢幕矩陣（zoom：瀏覽器縮放，用較小的 CSS 視窗＋較高的像素比模擬）----
const VP = [
  ['小手機直', 360, 740, 1, 1], ['小手機橫', 740, 360, 1, 1], ['手機直', 390, 844, 1, 1], ['手機橫', 844, 390, 1, 1], ['手機橫-網址列', 844, 330, 1, 1], ['手機橫-瀏海', 844, 390, 1, 2],
  ['大手機直', 430, 932, 1, 1], ['大手機橫', 932, 430, 1, 1], ['iPad直', 768, 1024, 1, 0], ['iPad橫', 1024, 768, 1, 0],
  ['大平板直', 800, 1280, 1, 0], ['大平板橫', 1280, 800, 1, 0], ['筆電', 1366, 768, 1, 0], ['筆電125%', 1366, 768, 1.25, 0],
  ['桌機', 1920, 940, 1, 0], ['桌機125%', 1920, 940, 1.25, 0], ['桌機150%', 1920, 940, 1.5, 0], ['桌機200%', 1920, 940, 2, 0],
  ['超寬', 2560, 1000, 1, 0], ['4K', 3840, 2020, 1, 0], ['4K150%', 3840, 2020, 1.5, 0], ['4K200%', 3840, 2020, 2, 0],
];

// ---- 頁面內量測 ----
const MEASURE = (state) => {
  const W = innerWidth, H = innerHeight, padL = parseFloat(getComputedStyle(document.getElementById('stage')).paddingLeft) || 0, padR = parseFloat(getComputedStyle(document.getElementById('stage')).paddingRight) || 0, out = [], vis = el => { if (!el) return false; const s = getComputedStyle(el); if (s.display === 'none' || s.visibility === 'hidden' || +s.opacity === 0) return false; const r = el.getBoundingClientRect(); return r.width > 1 && r.height > 1 && !el.closest('[hidden]'); };
  const UI = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--ui')) || 1, zf = el => (el.closest('#stage, #menu, #dlg, #throne .res') ? UI : 1), fsz = el => parseFloat(getComputedStyle(el).fontSize) * zf(el);
  const R = el => el.getBoundingClientRect(), $$ = q => [...document.querySelectorAll(q)].filter(vis);
  const inside = (q, label, scrollable) => $$(q).forEach(el => { const r = R(el), sa = el.closest('#stage') ? 1 : 0; if (r.left < -2 + sa * padL || r.right > W + 2 - sa * padR || (!scrollable && (r.top < -2 || r.bottom > H + 2))) out.push(`${label || q} 超出畫面 (${r.left | 0},${r.top | 0},${r.right | 0},${r.bottom | 0})`); });
  const ov = (a, b) => { const x = R(a), y = R(b); return Math.min(x.right, y.right) - Math.max(x.left, y.left) > 3 && Math.min(x.bottom, y.bottom) - Math.max(x.top, y.top) > 3; };
  const noOverlap = (qa, qb, label) => $$(qa).forEach(a => $$(qb).forEach(b => { if (a !== b && !a.contains(b) && !b.contains(a) && ov(a, b)) out.push(`${label}：${qa} 和 ${qb} 重疊`); }));
  if (document.documentElement.scrollWidth > W + 1) out.push(`有橫向捲軸 ${document.documentElement.scrollWidth}>${W}`);
  const texts = [...document.querySelectorAll('#school .room text')].slice(0, 2).map(R).filter(r => r.width > 0 && r.bottom > 0);
  const hitsText = q => $$(q).some(el => texts.some(t => { const r = R(el); return Math.min(r.right, t.right) - Math.max(r.left, t.left) > 6 && Math.min(r.bottom, t.bottom) - Math.max(r.top, t.top) > 6; }));
  if (state === 'home') {
    inside('#menu .panel, #menu .btn.room, .homeback', null, true);
    if (hitsText('#menu .panel, #menu .btn.room, .homeback')) out.push('首頁面板或按鈕擋到黑板上的字');
    const go = document.getElementById('gSolo'); if (go && R(go).bottom > H * 2) out.push('「開始玩」要捲超過一頁才看得到');
  }
  if (state === 'play' || state === 'cover') {
    const pt = W < H * 1.15;
    inside('.seat:not(.r0)', '對手座位'); inside('#board', '牌桌'); inside('#bar button', '上方按鈕'); inside('#say', '狀態列');
    noOverlap('#board', '.seat:not(.r0)', '牌桌被座位蓋住'); noOverlap('#board', '#hand .cd:not(.sel)', '牌桌被手牌蓋住'); // 選中的牌刻意往上彈 noOverlap('#board', '#say', '牌桌被狀態列蓋住');
    noOverlap('.seat.r1', '.seat.r2', '座位'); noOverlap('.seat.r2', '.seat.r3', '座位'); noOverlap('.seat.r1', '.seat.r3', '座位'); noOverlap('#bar button', '.seat:not(.r0)', '上方按鈕和座位');
    const fs = $$('#board .cd .ix b').map(b => fsz(b)); if (fs.length && Math.min(...fs) < 9) out.push(`桌上牌數字太小 ${Math.min(...fs).toFixed(1)}px`);
    const hs = $$('#hand .cd').map(R).sort((a, b) => a.left - b.left); for (let i = 0; i + 1 < hs.length; i++) if (hs[i + 1].left - hs[i].left < 18) { out.push(`手牌可點寬度太窄 ${(hs[i + 1].left - hs[i].left).toFixed(1)}px`); break; }
    hs.forEach(r => { if (r.left < -1 || r.right > W + 1 || r.bottom - H > r.height * 0.45 + 1) out.push('手牌超出畫面（露出不到五成五）'); }); // 矮螢幕手牌刻意沉一點到下緣
    const slots = $$('#board .slot, #board .cd'); if (slots.length !== 52) out.push(`牌桌格子數 ${slots.length}≠52`);
    if (!pt && hitsText('#crowd .stu')) out.push('學生擋到黑板上的字');
    if (pt && W >= 700 && hitsText('.seat:not(.r0)')) out.push('直式平板：對手座位擋到黑板字');
    if (innerWidth >= 2200) { const sh = R(document.getElementById('say')).height; if (sh < innerHeight * 0.022) out.push(`大螢幕介面太小（狀態列高 ${sh | 0}px）`); }
    $$('.seat .nm b').forEach(b => { if (R(b).right > R(b.closest('.seat')).right + 2) out.push('座位名字溢出'); });
  }
  if (state === 'cover') inside('#ask .ak', '蓋牌確認框');
  if (state.startsWith('over')) {
    const th = document.getElementById('throne'); inside('#throne .king, #throne .who, #throne .thrones, #throne .res', '大7王畫面', true);
    if (th.scrollHeight > H * 2.05) out.push('大7王畫面要捲超過兩頁');
    noOverlap('#throne .res', '#throne .seatwrap', '名次表和王座'); noOverlap('#throne .res', '#throne .who', '名次表和名字'); noOverlap('#throne .who', '#throne .chair', '名字和王座');
    const k = +state.slice(4); const ws = $$('#throne .seatwrap'); if (ws.length !== k) out.push(`王座數 ${ws.length}≠${k}`);
    for (let i = 0; i + 1 < ws.length; i++) if (ov(ws[i].querySelector('.chair'), ws[i + 1].querySelector('.chair'))) out.push('並列王座互相重疊');
    $$('#throne .who').forEach(w => { if (R(w).width > W + 2) out.push('大7王名字太寬'); const fz = fsz(w); if (R(w).height > fz * 1.3 * 2.2 + 12) out.push('大7王名字超過兩行'); });
    const kg = document.querySelector('#throne .king'); if (kg && R(kg).top + th.scrollTop < -2) out.push('大7王標題頂端被切掉');
    noOverlap('#throne .who', '#throne .king', '名字和大7王標題'); noOverlap('#throne .crown', '#throne .sub', '皇冠和並列字'); noOverlap('#throne .tag', '#throne .sub', '名牌和說明字');
    $$('#throne .rk>div').forEach(row => { const sc = row.querySelector('.sc'), cs = row.querySelector('.cs'); if (sc && cs && ov(sc, cs)) out.push('名次表點數和牌重疊'); const bb = row.querySelector('.cs b'); if (bb && R(bb).height > fsz(bb) * 1.7) out.push('名次表「一張都沒蓋」斷行'); });
    $$('#throne .chair').forEach(c => { if (R(c).bottom + th.scrollTop > th.scrollHeight + 2) out.push('王座被切掉'); });
  }
  if (state === 'online') inside('#dlg .card', '線上開房視窗', true);
  return out;
};

const b = await chromium.launch({ executablePath: CHROME, args: ['--autoplay-policy=no-user-gesture-required'] });
const ONLY = (process.argv.find(a => a.startsWith('--only=')) || '').slice(7);
const vps = ONLY ? VP.filter(v => ONLY.split(',').includes(v[0])) : FULL ? VP : VP.filter((_, i) => [0, 3, 4, 7, 10, 11, 13, 16, 18].includes(i));
let bad = 0, checks = 0;
for (const [name, w0, h0, zoom, phone] of vps) {
  const w = Math.round(w0 / zoom), h = Math.round(h0 / zoom);
  const ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: zoom, hasTouch: !!phone, isMobile: !!phone });
  const p = await ctx.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error' && !/favicon|404/.test(m.text())) errs.push(m.text()); });
  await p.addInitScript(n => { try { localStorage.setItem('sevens_nick', JSON.stringify(n)); localStorage.setItem('club_nick', JSON.stringify(n)); } catch { /* */ } }, LONG);
  const fails = [], shot = s => p.screenshot({ path: `${SHOTS}/${name}-${s}.png` });
  const check = async s => { checks++; const r = await p.evaluate(MEASURE, s); r.forEach(x => fails.push(`${s}：${x}`)); };
  if (phone === 2) await p.addInitScript(() => addEventListener('DOMContentLoaded', () => { const st = document.createElement('style'); st.textContent = '#stage{--sal:47px!important;--sar:47px!important}'; document.head.append(st); }));
  await p.goto(URL); await p.waitForTimeout(700); await check('home'); await shot('home');
  await p.click('#gOn'); await p.waitForTimeout(400); await check('online'); await shot('online'); await p.evaluate(() => { document.querySelector('#dlg [data-close]').click(); });
  const load = async (st, wait) => { await p.evaluate(s => { localStorage.setItem('sevens_solo', JSON.stringify(s)); window.__sevens.solo(null); window.__sevens.host.paused = true; window.__sevens.pref.portraitOk = true; }, st); await p.evaluate(() => { const r = document.getElementById('rot'); if (r) r.hidden = true; }); await p.waitForTimeout(wait); };
  await load(MID, 2600); await check('play'); await shot('play');
  await load(COVER, 2400); const c = await p.evaluate(() => window.__sevens.view.opt.cover[0]); await p.evaluate(k => { document.querySelector(`#hand .cd[data-k="${k}"]`).click(); }, c); await p.waitForTimeout(400); await check('cover'); await shot('cover');
  for (const st of OVER) { const k = st.kings.length; await load(st, 3900); await check('over' + k); await shot('over' + k); }
  if (errs.length) fails.push('主控台錯誤：' + [...new Set(errs)].join(' | '));
  if (fails.length) { bad++; console.log(`  ✗ ${name} ${w}×${h}${zoom > 1 ? ` @${zoom}x` : ''}\n` + [...new Set(fails)].map(f => '      - ' + f).join('\n')); }
  else console.log(`  ✓ ${name} ${w}×${h}${zoom > 1 ? ` @${zoom}x` : ''}`);
  await ctx.close();
}

// ---- 減少動態效果、計時器不累積（規格 4.4-3、4.4-5）----
{
  const ctx = await b.newContext({ viewport: { width: 1280, height: 800 }, reducedMotion: 'reduce' }); const p = await ctx.newPage();
  await p.addInitScript(() => { const live = new Set(); const st = window.setTimeout, ct = window.clearTimeout, si = window.setInterval, ci = window.clearInterval;
    window.setTimeout = (f, ms, ...a) => { const id = st(() => { live.delete(id); if (typeof f === 'function') f(...a); }, ms); live.add(id); return id; };
    window.clearTimeout = id => { live.delete(id); ct(id); }; window.setInterval = (f, ms, ...a) => { const id = si(f, ms, ...a); live.add('i' + id); return id; }; window.clearInterval = id => { live.delete('i' + id); ci(id); };
    window.__live = () => [...live].filter(x => typeof x === 'string').length + ' 個 interval，' + [...live].filter(x => typeof x !== 'string').length + ' 個 timeout'; window.__liveN = () => live.size; });
  await p.goto(URL); await p.waitForTimeout(500);
  const anim = await p.evaluate(() => { const d = document.createElement('div'); d.className = 'yt'; document.body.append(d); const s = getComputedStyle(d).animationDuration; d.remove(); return parseFloat(s); });
  if (anim > 0.2) { bad++; console.log(`  ✗ 減少動態效果：「該你打」動畫仍有 ${anim}s`); } else console.log('  ✓ 減少動態效果時動畫關閉');
  await p.click('#gSolo'); const counts = [];
  for (let g = 0; g < 5; g++) {
    await p.evaluate(() => { const v = window.__sevens.view; if (v && v.seats[v.you] && !v.seats[v.you].auto) document.getElementById('bAuto').click(); window.__sevens.host.speed = 0.02; });
    await p.waitForFunction(() => window.__sevens.view && window.__sevens.view.phase === 'over', null, { timeout: 120000 }); await p.waitForTimeout(1600);
    counts.push(await p.evaluate(() => window.__liveN())); await p.evaluate(() => document.getElementById('rA').click()); await p.waitForTimeout(400);
  }
  if (counts[4] > counts[0] + 2) { bad++; console.log(`  ✗ 計時器累積：每局結束時進行中的數量 ${counts.join('→')}`); } else console.log(`  ✓ 連打 5 局計時器沒有累積（${counts.join('、')}）`);
  await ctx.close();
}
// ---- 壞掉或舊版的存檔（規格 4.4-4）、CPU 降速 4 倍時的反應（4.4-6）----
{
  const samples = { 舊版沒有蓋牌欄位: { phase: 'play', seats: [{ uid: 'me' }], hands: [[]], rows: [], step: 1, turn: 0, passes: [0, 0, 0, 0] }, 壞掉的JSON: '{"phase":"play",', 空值: null, 少座位: { ...MID, seats: [] } };
  for (const [n, v] of Object.entries(samples)) {
    const ctx = await b.newContext({ viewport: { width: 1280, height: 800 } }); const p = await ctx.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message));
    await p.addInitScript(([raw, isStr]) => { localStorage.setItem('sevens_solo', isStr ? raw : JSON.stringify(raw)); }, [v, typeof v === 'string']);
    await p.goto(URL); await p.waitForTimeout(500); const cont = await p.isVisible('#gCont');
    await p.evaluate(() => window.__sevens.solo(null)); await p.waitForTimeout(500); const home = await p.isVisible('#menu');
    if (cont || !home || errs.length) { bad++; console.log(`  ✗ 存檔「${n}」：繼續上次=${cont} 回到首頁=${home} 錯誤=${errs.join('|')}`); } else console.log(`  ✓ 存檔「${n}」會被丟掉，不會出錯`);
    await ctx.close();
  }
  const ctx = await b.newContext({ viewport: { width: 1280, height: 800 } }); const p = await ctx.newPage(); const cdp = await ctx.newCDPSession(p);
  await p.goto(URL); await p.waitForTimeout(400); await p.evaluate(st => { localStorage.setItem('sevens_solo', JSON.stringify(st)); window.__sevens.solo(null); }, COVER);
  await p.waitForTimeout(1500); await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
  const k = await p.evaluate(() => window.__sevens.view.opt.cover[0]); const t0 = Date.now();
  await p.evaluate(k => { document.querySelector(`#hand .cd[data-k="${k}"]`).click(); }, k); await p.click('#akY');
  await p.waitForFunction(k => !window.__sevens.view.hand.includes(k) && !document.querySelector(`#hand .cd[data-k="${k}"]`), k, { timeout: 5000 }); const ms = Date.now() - t0;
  if (ms > 1000) { bad++; console.log(`  ✗ CPU 降速 4 倍：蓋牌後畫面 ${ms}ms 才更新`); } else console.log(`  ✓ CPU 降速 4 倍：蓋牌後 ${ms}ms 畫面就更新`);
  await ctx.close();
}
await b.close(); srv.close();
console.log(bad ? `排7接龍畫面量測：${bad} 項沒通過（共 ${checks} 個畫面）` : `排7接龍畫面量測通過（${vps.length} 種螢幕、${checks} 個畫面）`);
process.exit(bad ? 1 : 0);
