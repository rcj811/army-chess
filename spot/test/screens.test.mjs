// 找不同：各種螢幕實測（無頭 Chrome）。量測超出畫面、橫向捲軸、照片大小、按鈕可點大小、主控台錯誤，
// 並實際操作：點中不同處、點錯扣秒、三種道具、放大鏡裡點、時間到結算。截圖存 /tmp/spot-screens/。
import { chromium } from 'playwright-core';
import * as esbuild from 'esbuild';
import { createServer } from 'http';
import { readFileSync, writeFileSync, existsSync, mkdirSync, cpSync, rmSync } from 'fs';
import { join, extname } from 'path';
import { tmpdir } from 'os';
const CHROME = [process.env.CHROME_PATH, '/usr/bin/google-chrome', '/usr/bin/google-chrome-stable', '/usr/bin/chromium', '/usr/bin/chromium-browser'].find(p => p && existsSync(p));
if (!CHROME) { console.log('  （略過）找不到 Chrome，畫面量測沒有執行'); process.exit(0); }
const SHOTS = '/tmp/spot-screens'; mkdirSync(SHOTS, { recursive: true });
const root = join(tmpdir(), 'spot-screens-site'); rmSync(root, { recursive: true, force: true }); mkdirSync(join(root, 'spot'), { recursive: true });
cpSync('spot/public', join(root, 'spot'), { recursive: true });
// 照片很多，測試只放前 12 張（加快）
{ const ix = JSON.parse(readFileSync('spot/public/photos/index.json', 'utf8')).slice(0, 12); writeFileSync(join(root, 'spot/photos/index.json'), JSON.stringify(ix)); }
await esbuild.build({ entryPoints: ['spot/src/main.js'], bundle: true, format: 'esm', outfile: join(root, 'spot/app.js'), define: { __VERSION__: '"v1.test"' }, logLevel: 'error' });
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.json': 'application/json', '.webp': 'image/webp' };
const srv = createServer((q, r) => { const f = join(root, decodeURIComponent(q.url.split('?')[0]).replace(/\/$/, '/index.html')); if (!existsSync(f)) { r.writeHead(404); r.end(); return; } r.writeHead(200, { 'content-type': MIME[extname(f)] || 'application/octet-stream' }); r.end(readFileSync(f)); });
await new Promise(ok => srv.listen(0, ok)); const URL = `http://127.0.0.1:${srv.address().port}/spot/?net=local`;
let fail = 0; const ok = (c, m) => { if (!c) { fail++; console.error('✗', m); } };
const browser = await chromium.launch({ executablePath: CHROME, args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required'] });
const SIZES = [[375, 812, '手機直'], [844, 390, '手機橫'], [768, 1024, '平板'], [1280, 800, '筆電'], [1920, 1080, '大螢幕']];
for (const [w, h, name] of SIZES) {
  const page = await browser.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: 1, hasTouch: w < 900 });
  const errs = []; page.on('pageerror', e => errs.push(e.message)); page.on('console', m => { if (m.type() === 'error' && !/firebase|Firebase|init\.json|404/.test(m.text())) errs.push(m.text()); });
  await page.goto(URL); await page.waitForTimeout(400);
  await page.screenshot({ path: `${SHOTS}/${w}x${h}-menu.png` });
  ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), `${name} 首頁有橫向捲軸`);
  await page.click('#bStart'); await page.waitForTimeout(1900);
  const m = await page.evaluate(() => {
    const r = s => document.querySelector(s).getBoundingClientRect();
    const A = r('#pA'), B = r('#pB'), tools = [...document.querySelectorAll('.tool')].map(b => b.getBoundingClientRect());
    return { A, B, tools, vw: innerWidth, vh: innerHeight, sw: document.documentElement.scrollWidth, hud: r('#hud'), bar: r('#tools'), dots: r('#dots'), score: r('.score'), pause: r('#bPause') };
  });
  ok(m.sw <= m.vw + 1, `${name} 遊戲畫面有橫向捲軸`);
  for (const [k, R] of [['A', m.A], ['B', m.B]]) ok(R.left >= -2 && R.right <= m.vw + 2 && R.top >= m.hud.bottom - 14 && R.bottom <= m.bar.top + 14, `${name} 照片${k}超出範圍 ${JSON.stringify(R)}`);
  ok(Math.min(m.A.width, m.B.width) >= Math.min(340, m.vw * 0.42), `${name} 照片太小 ${m.A.width.toFixed(0)}`);
  ok(!(m.A.right > m.B.left + 2 && m.A.bottom > m.B.top + 2), `${name} 兩張照片重疊`);
  for (const t of m.tools) ok(t.height >= 44 && t.width >= 44 && t.right <= m.vw + 1, `${name} 道具按鈕太小或超出`);
  ok(m.pause.right <= m.vw + 1 && m.score.right <= m.pause.left + 1 && m.dots.right <= m.score.left + 1, `${name} 上方資訊擠在一起`);
  // 實際點一個不同處（換算成螢幕座標）
  const clickDiff = async (i, svgSel = '#pB svg') => {
    const p = await page.evaluate(([i, sel]) => { const d = __spot.run.pz.diffs[i], svg = document.querySelector(sel), q = new DOMPoint(d.x, d.y).matrixTransform(svg.getScreenCTM()); return { x: q.x, y: q.y }; }, [i, svgSel]);
    await page.mouse.click(p.x, p.y); await page.waitForTimeout(260);
  };
  await clickDiff(0, '#pA svg');
  ok(await page.evaluate(() => __spot.run.found[0] === 1 && __spot.run.score === 100), `${name} 點左圖的不同處沒中`);
  await clickDiff(1);
  ok(await page.evaluate(() => __spot.run.found[1] === 1), `${name} 點右圖的不同處沒中`);
  const ng = await page.evaluate(() => { const e = document.getElementById('nudge'), r = e.getBoundingClientRect(), h = document.getElementById('hud').getBoundingClientRect(); return { show: !e.hidden && /還有/.test(e.textContent), top: r.top >= h.bottom - 1 && r.top < h.bottom + 40, fit: r.left >= 0 && r.right <= innerWidth }; });
  ok(ng.show && ng.top && ng.fit, `${name} 上方大提醒沒出現或位置不對 ${JSON.stringify(ng)}`);
  await page.screenshot({ path: `${SHOTS}/${w}x${h}-nudge.png` });
  // 點錯：找一個離所有不同處都很遠的點
  const t0 = await page.evaluate(() => __spot.run.time);
  const far = await page.evaluate(() => { const svg = document.querySelector('#pA svg'); for (let y = 40; y < 960; y += 50) for (let x = 40; x < 1280; x += 50) if (__spot.run.pz.diffs.every(d => Math.hypot(d.x - x, d.y - y) > d.r + 60)) { const q = new DOMPoint(x, y).matrixTransform(svg.getScreenCTM()); return { x: q.x, y: q.y }; } return null; });
  if (far) { await page.mouse.click(far.x, far.y); await page.waitForTimeout(260); ok(await page.evaluate(t0 => __spot.run.time < t0 - 4.5, t0), `${name} 點錯沒扣秒`); }
  // 道具：小提示、放大鏡（在放大的圖裡點中）、告訴答案
  await page.click('.tool[data-t=hint]'); await page.waitForTimeout(200);
  ok(await page.evaluate(() => !!__spot.run.hint && __spot.run.tools.hint === 2 && document.querySelectorAll('#pA .hintc').length === 1), `${name} 小提示沒出現`);
  await page.click('.tool[data-t=mag]'); await page.waitForTimeout(300);
  ok(await page.isVisible('#zoom'), `${name} 放大鏡沒打開`);
  await page.screenshot({ path: `${SHOTS}/${w}x${h}-zoom.png` });
  const zr = await page.evaluate(() => { const r = document.querySelector('#zoom .zbox').getBoundingClientRect(); return r.bottom <= innerHeight + 1 && r.right <= innerWidth + 1; });
  ok(zr, `${name} 放大鏡視窗超出畫面`);
  const zi = await page.evaluate(() => { const vb = __spot.run.zoom.split(' ').map(Number); return __spot.run.pz.diffs.findIndex((d, i) => !__spot.run.found[i] && d.x >= vb[0] && d.x <= vb[0] + vb[2] && d.y >= vb[1] && d.y <= vb[1] + vb[3]); });
  ok(zi >= 0, `${name} 放大鏡的範圍裡沒有不同處`);
  if (zi >= 0) { await clickDiff(zi, '#zB'); ok(await page.evaluate(i => __spot.run.found[i] === 1, zi), `${name} 在放大鏡裡點沒中`); }
  await page.click('#zClose'); await page.waitForTimeout(150);
  const before = await page.evaluate(() => __spot.run.found.filter(Boolean).length);
  await page.click('.tool[data-t=ans]'); await page.waitForTimeout(500);
  ok(await page.evaluate(b => __spot.run.found.filter(Boolean).length === b + 1 && __spot.run.found.includes(2), before), `${name} 告訴答案沒作用`);
  await page.screenshot({ path: `${SHOTS}/${w}x${h}-play.png` });
  // 全部找到 → 過關進下一關
  const n = await page.evaluate(() => __spot.run.found.length);
  for (let i = 0; i < n; i++) if (!(await page.evaluate(i => __spot.run.found[i], i))) await clickDiff(i);
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${SHOTS}/${w}x${h}-clear.png` });
  await page.waitForTimeout(3600);
  ok(await page.evaluate(() => __spot.run.level === 2 && __spot.run.found.every(f => !f)), `${name} 過關沒有進下一關`);
  ok(await page.evaluate(() => __spot.run.tools.mag === 2 && __spot.run.tools.ans === 2), `${name} 道具數量下一關不該重置`);
  // 時間到 → 結算
  await page.evaluate(() => __spot.setTime(0.3)); await page.waitForTimeout(800);
  await page.screenshot({ path: `${SHOTS}/${w}x${h}-timeup.png` });
  await page.waitForTimeout(2800);
  ok(await page.isVisible('#rAgain'), `${name} 時間到沒有結算`);
  await page.screenshot({ path: `${SHOTS}/${w}x${h}-result.png` });
  const card = await page.evaluate(() => { const r = document.querySelector('#dlgCard').getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight + 1; });
  ok(card, `${name} 結算視窗超出畫面`);
  // 分享視窗
  await page.click('#rShare'); await page.waitForTimeout(200);
  ok(/ref=club_local/.test(await page.textContent('#sUrl')) && /sid=/.test(await page.textContent('#sUrl')), `${name} 分享連結沒有帶分享人`);
  await page.screenshot({ path: `${SHOTS}/${w}x${h}-share.png` });
  ok(!errs.length, `${name} 主控台錯誤：${errs.join(' | ')}`);
  await page.close();
}
// 道具用完時用道具券：在假資料庫放 2 位朋友
{
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  await page.goto(URL); await page.evaluate(() => localStorage.setItem('club_fakedb', JSON.stringify({ spotref: { club_local: { f: { a: { s: 'x', k: '0' }, b: { s: 'x', k: '1' } } } } }))); await page.reload(); await page.waitForTimeout(300);
  ok((await page.textContent('#mCoupons')) === '2', '首頁沒顯示道具券張數');
  await page.click('#bStart'); await page.waitForTimeout(1900);
  for (let k = 0; k < 3; k++) { await page.click('.tool[data-t=hint]'); await page.waitForTimeout(120); }
  ok((await page.textContent('.tool[data-t=hint] em')) === '券', '道具用完沒顯示可用券換');
  await page.click('.tool[data-t=hint]'); await page.waitForTimeout(200);
  ok(await page.evaluate(() => !!__spot.run.hint) && (await page.textContent('#gCoupons')) === '1', '用道具券沒有換到道具');
  await page.evaluate(() => { __spot.run.tools.ans = 0; }); await page.click('.tool[data-t=ans]'); await page.waitForTimeout(200);
  await page.evaluate(() => { __spot.run.tools.ans = 0; __spot.render(); });
  await page.click('.tool[data-t=ans]'); await page.waitForTimeout(200);
  ok(await page.isVisible('#sClose'), '券也用完時沒有跳出分享');
  await page.close();
}
await browser.close(); srv.close();
if (fail) { console.error(fail + ' 項失敗'); process.exit(1); }
console.log('找不同畫面實測通過，截圖在', SHOTS);
