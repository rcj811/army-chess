// 大老二、鬥地主 各式螢幕自動量測：手牌扇形不超出畫面、選牌後按鈕不被擋、桌上的牌不蓋到座位，並存截圖
// 用法：node shared/climb/screens.test.mjs [doudizhu]；截圖在 /tmp/climb-screens/。找不到 Chrome 時略過
import { chromium } from 'playwright-core';
import * as esbuild from 'esbuild';
import { createServer } from 'http';
import { readFileSync, existsSync, mkdirSync, cpSync, rmSync } from 'fs';
import { join, extname } from 'path';
import { tmpdir } from 'os';
const CHROME = [process.env.CHROME_PATH, '/usr/bin/google-chrome', '/usr/bin/google-chrome-stable', '/usr/bin/chromium', '/usr/bin/chromium-browser'].find(p => p && existsSync(p));
if (!CHROME) { console.log('  （略過）找不到 Chrome，畫面量測沒有執行'); process.exit(0); }
const SHOTS = '/tmp/climb-screens', root = join(tmpdir(), 'climb-screens-site'), games = process.argv[2] ? [process.argv[2]] : ['doudizhu', 'bigtwo'];
rmSync(root, { recursive: true, force: true }); mkdirSync(SHOTS, { recursive: true });
for (const g of games) {
  cpSync(`${g}/public`, join(root, g), { recursive: true }); cpSync('shared/climb/climb.css', join(root, g, 'climb.css'));
  await esbuild.build({ entryPoints: [`${g}/src/main.js`], bundle: true, format: 'esm', outfile: join(root, g, 'app.js'), define: { __VERSION__: '"test"' }, logLevel: 'error' });
}
cpSync('sevens/public/img', join(root, 'sevens/img'), { recursive: true });
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.webp': 'image/webp' };
const srv = createServer((q, r) => { const f = join(root, decodeURIComponent(q.url.split('?')[0]).replace(/\/$/, '/index.html')); if (!existsSync(f)) { r.writeHead(404); r.end(); return; } r.writeHead(200, { 'content-type': MIME[extname(f)] || 'application/octet-stream' }); r.end(readFileSync(f)); });
await new Promise(ok => srv.listen(0, ok));

// 做出「輪到我、要壓別人、手牌夠多」的牌局（座位 0 是自己，不限時間）
async function mid(g, least) {
  const G = await import(`../../${g}/src/game.js`), AI = await import(`../../${g}/src/ai.js`); let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let t = 0; t < 5000; t++) {
    const seats = Array.from({ length: G.N }, (_, i) => (i ? { ai: true, name: ['', '陳碩士', '方教授', '星野老師'][i], z: ['', 'master', 'prof', 'astro'][i], level: 'normal' } : { uid: 'me', name: '測試玩家', z: 'phd' }));
    const st = G.newMatch({ ...G.DEFAULT_CFG, timer: 0 }, seats, rnd);
    for (let k = 0; k < 200 && st.phase !== 'over'; k++) {
      const i = G.waiting(st)[0], n = st.hands[0].length;
      if (st.phase === 'play' && i === 0 && st.last && (least ? n >= least : n <= 5) && G.moves(st.hands[0], st.last.c, false, false).length) return st;
      G.act(st, i, AI.aiAct(G.viewFor(st, i), 'normal', rnd));
    }
  }
  throw new Error('找不到需要的牌局');
}
// 大老二：輪到我、桌上已經有很多牌、出一手就剩最後一手
async function pullGame() {
  const G = await import('../../bigtwo/src/game.js'), AI = await import('../../bigtwo/src/ai.js'); let seed = 99; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let t = 0; t < 5000; t++) {
    const st = G.newMatch({ ...G.DEFAULT_CFG, timer: 0 }, Array.from({ length: 4 }, (_, i) => (i ? { ai: true, name: ['', '陳碩士', '方教授', '星野老師'][i], z: 'prof', level: 'normal' } : { uid: 'me', name: '測試玩家', z: 'phd' })), rnd);
    while (st.phase !== 'over') {
      const i = st.turn, h = st.hands[0];
      if (i === 0 && st.last && st.pile.length >= 14) { const m = G.moves(h, st.last.c).find(m => h.length - m.ks.length > 1 && G.isLast(h.filter(k => !m.ks.includes(k)))); if (m) return { st, ks: m.ks }; }
      G.act(st, i, AI.aiAct(G.viewFor(st, i), 'normal', rnd));
    }
  }
  throw new Error('找不到能拉的牌局');
}
const VP = [['小手機直', 360, 740], ['手機直', 390, 844], ['手機橫', 844, 390], ['手機橫-網址列', 844, 330], ['平板直', 800, 1280], ['iPad直', 768, 1024], ['iPad橫', 1024, 768], ['平板橫', 1280, 800], ['平板橫-網址列', 1280, 700], ['桌機', 1920, 940]];
const MEASURE = () => {
  const out = [], W = innerWidth, H = innerHeight, $$ = q => [...document.querySelectorAll(q)].filter(e => e.getClientRects().length), R = e => e.getBoundingClientRect();
  $$('#hand .cd').forEach(c => { const r = R(c); if (r.left < -1 || r.right > W + 1 || r.bottom > H + 1) out.push(`手牌超出畫面 ${r.left | 0},${r.right | 0},${r.bottom | 0}`); });
  // 每顆按鈕量 5 個點，最上層一定要是按鈕自己
  $$('#acts button:not(:disabled)').forEach(b => { const r = R(b); for (const [x, y] of [[.5, .5], [.5, .06], [.5, .92], [.06, .5], [.94, .5]]) { const t = document.elementFromPoint(r.left + r.width * x, r.top + r.height * y); if (!t || !b.contains(t) && t !== b) out.push(`按鈕「${b.textContent}」被 ${t ? t.className || t.id : '畫面邊界'} 擋住`); } });
  const bs = $$('#acts button').map(R); if (Math.max(...bs.map(r => r.top)) - Math.min(...bs.map(r => r.top)) > 4) out.push('出牌按鈕擠成兩排'); if (bs.some(r => r.left < 0 || r.right > W)) out.push('按鈕超出畫面');
  const cs = $$('#hand .cd'); cs.forEach(c => { const r = R(c); $$('#acts button,#say').forEach(b => { const q = R(b); if (Math.min(r.right, q.right) - Math.max(r.left, q.left) > 3 && Math.min(r.bottom, q.bottom) - Math.max(r.top, q.top) > 3 && !c.matches('[style*="--a:0.00deg"]') && document.elementsFromPoint((Math.max(r.left, q.left) + Math.min(r.right, q.right)) / 2, Math.max(r.top, q.top) + 2).includes(c)) out.push('手牌疊到按鈕或狀態列'); }); });
  // 每張牌左上角的數字要看得到、點得到
  cs.forEach(c => { const r = R(c.querySelector('.ix b,.jl')), t = document.elementFromPoint((r.left + r.right) / 2, (r.top + r.bottom) / 2); if (t && t.closest('.cd') !== c) out.push('手牌的數字被隔壁的牌蓋住'); });
  if (cs.length > 2) { const m = R(cs[cs.length >> 1]), a = R(cs[0]); if (!(m.top < a.top + a.height * .5)) out.push('不是扇形'); }
  $$('.toss.lead .cd').forEach(c => { const r = R(c); $$('#acts button').forEach(b => { const q = R(b); if (Math.min(r.right, q.right) - Math.max(r.left, q.left) > 6 && Math.min(r.bottom, q.bottom) - Math.max(r.top, q.top) > 6) out.push('最新出的牌被按鈕蓋住'); }); });
  return [...new Set(out)];
};
const b = await chromium.launch({ executablePath: CHROME }); let bad = 0;
for (const g of games) {
  const many = await mid(g, g === 'doudizhu' ? 16 : 11), few = await mid(g, 0), pull = g === 'bigtwo' ? await pullGame() : null;
  for (const [name, w, h] of VP) {
    const ctx = await b.newContext({ viewport: { width: w, height: h } }), p = await ctx.newPage(), errs = [], fails = []; p.on('pageerror', e => errs.push(e.message));
    await p.route(/^https:/, r => r.abort());
    for (const [tag, st] of [['多', many], ['少', few]]) {
      await p.goto(`http://127.0.0.1:${srv.address().port}/${g}/?net=local`); await p.evaluate(([k, s]) => localStorage.setItem(k, JSON.stringify(s)), [g + '_solo', st]); await p.reload();
      await p.click('#gCont'); const yt = await p.waitForSelector('.yt', { timeout: 2500 }).then(() => 1, () => 0); await p.waitForTimeout(250); if (tag === '多') await p.screenshot({ path: `${SHOTS}/${g}-${name}-換你了.png` });
      if (!yt) fails.push('沒有跳出「換你了！」'); await p.waitForTimeout(1500);
      (await p.evaluate(MEASURE)).forEach(x => fails.push(`${tag}牌：${x}`));
      const pos = () => p.$$eval('#acts button', x => x.map(e => Math.round(e.getBoundingClientRect().left)).join()), p0 = await pos();
      await p.evaluate(() => document.querySelectorAll('#hand .cd').forEach(c => c.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerId: 1 })))); await p.waitForTimeout(350);
      if (!(await p.$('#bPlay:not([disabled])'))) fails.push('選牌後「出牌」按鈕不能按');
      (await p.evaluate(MEASURE)).forEach(x => fails.push(`${tag}牌全選：${x}`));
      if (await pos() !== p0) fails.push('選牌後按鈕位置跑掉了');
      await p.click('#bClr'); await p.click('#bHint'); await p.waitForTimeout(350); await p.screenshot({ path: `${SHOTS}/${g}-${name}-${tag}.png` });
      const n = await p.$$eval('#hand .cd', x => x.length); await p.click('#bPlay', { timeout: 3000 }).catch(() => fails.push('「出牌」點不到')); await p.waitForTimeout(250);
      if (!(await p.$$eval('#hand .cd', x => x.length) < n)) fails.push('按「出牌」沒有出牌');
    }
    if (g === 'bigtwo') {
      await p.evaluate(s => localStorage.setItem('bigtwo_solo', JSON.stringify(s)), pull.st); await p.reload(); await p.click('#gCont'); await p.waitForTimeout(2300);
      if (await p.$$eval('.toss', x => x.length) !== pull.st.pile.length) fails.push('桌上的牌沒有全部留著');
      await p.evaluate(ks => ks.forEach(k => document.querySelector(`#hand .cd[data-k="${k}"]`).dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerId: 1 }))), pull.ks); await p.waitForTimeout(350);
      if (await p.textContent('#bPlay') !== '拉！') fails.push('剩最後一手時按鈕沒有變成「拉！」'); (await p.evaluate(MEASURE)).forEach(x => fails.push(`拉：${x}`)); await p.screenshot({ path: `${SHOTS}/${g}-${name}-拉.png` });
      await p.click('#bPlay', { timeout: 3000 }).catch(() => fails.push('「拉」點不到')); const la = await p.waitForSelector('.lastc', { timeout: 2500 }).then(() => 1, () => 0); if (!la) fails.push('沒有跳出大大的 Last！');
      await p.waitForTimeout(450); await p.screenshot({ path: `${SHOTS}/${g}-${name}-Last.png` });
      const o = await p.$eval('.lastc', e => { const r = e.getBoundingClientRect(); return r.left < 0 || r.right > innerWidth; }).catch(() => false); if (o) fails.push('Last！超出畫面');
      if (await p.$$eval('.toss', x => x.length) < pull.st.pile.length + 1) fails.push('出牌後桌上的牌變少了');
    }
    if (errs.length) fails.push('程式錯誤：' + errs.join(' | '));
    if (fails.length) { bad++; console.log(`  ✗ ${g} ${name} ${w}×${h}\n` + [...new Set(fails)].map(f => '      - ' + f).join('\n')); } else console.log(`  ✓ ${g} ${name} ${w}×${h}`);
    await ctx.close();
  }
}
await b.close(); srv.close(); if (bad) { console.log(`${bad} 種螢幕有問題`); process.exit(1); }
