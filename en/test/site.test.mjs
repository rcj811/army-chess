// 英文站檢查（先跑 node en/build.mjs）：暱稱過濾、資料庫規則（訪客能開房、不能偷看或竄改）、實際打開網頁玩
import assert from 'assert'; import fs from 'fs'; import http from 'http'; import path from 'path'; import targaryen from 'targaryen';
import { PATCHES } from '../patches.mjs';
import { isRude, cleanName, randomName } from '../src/guest.js';
for (const n of ['fuck', 'Sh1tHead', 'f.u.c.k', 'biiitch', 'N1gg4']) assert(isRude(n), n);
for (const n of ['Alice', 'Dickens', 'Grape', 'PeacockFan', 'Bob_99', 'Zoë', '小明', 'Cassandra']) assert(!isRude(n), n);
for (let i = 0; i < 300; i++) { const n = randomName(); assert(n.length <= 12 && !isRude(n), n); }
assert.equal(cleanName('<b>Al</b>').includes('<'), false); console.log('  ✓ 暱稱過濾');

const rules = JSON.parse(fs.readFileSync('dist-en-cfg/database.rules.json', 'utf8'));
const guest = uid => ({ uid, token: { firebase: { sign_in_provider: 'anonymous' } } }), google = uid => ({ uid, token: { firebase: { sign_in_provider: 'google.com' } } });
const db = (data, who) => targaryen.database(rules, data, Date.now()).as(who), ok = (r, w) => assert(r.allowed, '應該可以：' + w), no = (r, w) => assert(!r.allowed, '應該擋下：' + w), t = Date.now();
ok(db({}, guest('a')).write('/lobby/123456', { h: 'a', t }), '訪客開方塊房'); ok(db({}, guest('a')).write('/mjlobby/123456', { h: 'a', t }), '訪客開牌局');
ok(db({}, guest('a')).write('/bglobby/123456', { h: 'a', t, name: 'Al' }), '訪客開賓果房'); no(db({}, null).write('/lobby/123456', { h: 'a', t }), '完全沒身分');
const D = { lobby: { 1: { h: 'a', t } }, rooms: { 1: { k: { meta: { hostUid: 'a' }, hostState: { json: 'x' }, views: { a: { json: 'x' }, b: { json: 'y' } } } } } };
no(db(D, guest('b')).read('/rooms/1/k/hostState'), '偷看完整局面'); no(db(D, guest('b')).read('/rooms/1/k/views/a'), '偷看別人的牌'); ok(db(D, guest('b')).read('/rooms/1/k/views/b'), '看自己的牌'); no(db(D, guest('b')).write('/rooms/1/k/meta', { hostUid: 'b' }), '搶房主');
ok(db({}, guest('a')).write('/feedback/x', { uid: 'a', text: 'hi', t }), '訪客留言'); no(db({}, guest('a')).read('/feedback'), '看別人留言'); no(db({}, guest('a')).write('/config/admin', 'a'), '訪客當管理員'); ok(db({}, google('a')).write('/config/admin', 'a'), '站長第一次登入'); no(db({ config: { admin: 'a' } }, google('b')).write('/config/admin', 'b'), '第二個人搶管理員');
ok(db({}, guest('a')).write('/games/x', { uid: 'a', g: 'wild', t }), '對局紀錄'); { // 後台要讀寫的每一項，站長都要可以、其他人都不行
  const src = fs.readFileSync('dist-en/admin/admin.js', 'utf8'), A = { config: { admin: 'boss' }, feedback: { x: { uid: 'a', text: 'hi', t } } };
  const paths = [...new Set([...src.matchAll(/\bio\.(?:get|query)\('([^']+)'/g)].map(m => m[1]))]; assert(paths.length >= 8, '後台讀取項目：' + paths);
  for (const p of paths) ok(db(A, google('boss')).read('/' + p), '站長讀 ' + p);
  for (const p of ['games', 'visits', 'feedback', 'errors', 'users']) { no(db(A, google('b')).read('/' + p), '別人讀 ' + p); no(db(A, guest('a')).read('/' + p), '訪客讀 ' + p); ok(db(A, google('boss')).write('/' + p, null), '站長清除 ' + p); }
  ok(db(A, google('boss')).write('/config/maxOnline', 50), '站長改人數上限'); no(db(A, guest('a')).write('/config/maxOnline', 50), '訪客改人數上限'); ok(db(A, google('boss')).write('/feedback/x/done', true), '站長標記已處理');
}
console.log('  ✓ 資料庫規則');

{ // 第一次來的訪客：同時要身分，只能登入一次、拿到同一個人
  const src = PATCHES.find(p => p[0] === 'src/net.js' && String(p[2]).includes('guestP'))[2]; let n = 0; const a = { currentUser: null };
  const auth = { signInAnonymously: async () => { const id = 'g' + ++n; await new Promise(r => setTimeout(r, 5)); return { user: (a.currentUser = { uid: id }) }; } };
  const f = new Function('a', 'auth', 'let F; async function currentUser() {\n' + src + '\nreturn currentUser;')(a, auth);
  const us = await Promise.all([f(), f(), f()]); assert.equal(n, 1); assert(us.every(u => u.uid === 'g1')); assert.equal((await f()).uid, 'g1'); console.log('  ✓ 訪客身分只建立一次');
}

const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.woff2': 'font/woff2', '.mp3': 'audio/mpeg', '.jpg': 'image/jpeg' };
const srv = http.createServer((q, a) => { let p = decodeURIComponent(q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html'; const f = path.join('dist-en', p); if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) { a.writeHead(404); return a.end(); } a.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(a); });
await new Promise(r => srv.listen(0, r)); const U = 'http://localhost:' + srv.address().port, { chromium } = await import('playwright-core');
const exe = process.env.CHROME || ['/usr/bin/google-chrome', '/usr/bin/chromium'].find(fs.existsSync), b = await chromium.launch({ executablePath: exe, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox'] });
const errs = [], c = await b.newContext({ viewport: { width: 390, height: 844 } }); c.on('page', p => { p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text() + ' ' + (m.location().url || '')); }); });
const eng = async (p, w) => assert.deepEqual(await p.evaluate(() => document.body.innerText.match(/[\u3000-\u9fff\uff01-\uff60]+/g) || []), [], w + ' 還有中文');
{ // 大廳：四種寬度不能有橫向捲軸
  const p = await c.newPage(); for (const [w, h] of [[375, 812], [768, 1024], [1280, 800], [1920, 1080], [844, 390]]) { await p.setViewportSize({ width: w, height: h }); await p.goto(U + '/?net=local'); await p.waitForTimeout(250); assert(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), w + ' 橫向超出'); }
  assert.equal(await p.getAttribute('.bar .tip', 'href'), 'https://portaly.cc/rcj811/support'); assert.equal(await p.getAttribute('.lang', 'href'), 'https://rcj-boardgame-club.web.app/'); await p.evaluate(() => document.querySelector('.lang').remove()); await eng(p, '大廳'); await p.fill('#nick', 'Alice'); await p.click('.c1 .play'); await p.waitForSelector('#gSolo'); assert(p.url().includes('/wild/')); await p.close(); console.log('  ✓ 大廳');
}
const wait = (p, f, what, ms = 60000) => p.waitForFunction(f, null, { timeout: ms }).catch(() => { throw new Error('等太久：' + what); });
{ // 變色大戰：兩人連線（免登入）
  const a = await c.newPage(); await a.goto(U + '/wild/?net=local'); await a.click('#gOn'); await a.fill('#pw', '1234'); await a.click('#mk'); await wait(a, () => /\d{6}/.test(document.querySelector('#dlg').innerText) && /Copy invite/.test(document.querySelector('#dlg').innerText), '開房'); const code = (await a.innerText('#dlg')).match(/\d{6}/)[0];
  const d = await c.newPage(); await d.goto(`${U}/wild/?net=local&room=${code}#pw=1234`); await wait(d, () => /Waiting for the host/.test(document.body.innerText), '朋友直接進房'); await eng(d, '變色大戰房間'); await a.bringToFront(); await a.locator('#dlg button', { hasText: 'Start' }).click(); await d.bringToFront(); await wait(d, () => document.querySelectorAll('#hand .cd,#hand button').length > 3, '發牌'); await eng(d, '變色大戰'); await a.close(); await d.close(); console.log('  ✓ Hue Hustle 連線');
}
{ // 方塊領地：兩人連線
  const a = await c.newPage(); await a.goto(U + '/blocks/?net=local'); await a.click('[data-mode=online]'); await a.locator('#menu button:visible', { hasText: 'Create or join' }).click(); await a.click('#olCreate'); await a.fill('#olPw', '1234'); await a.click('#olGo'); await a.waitForSelector('.code'); const code = (await a.innerText('.code')).trim();
  const d = await c.newPage(); await d.goto(`${U}/blocks/?net=local&room=${code}#pw=1234`); await a.waitForSelector('#olStart:not([disabled])', { timeout: 20000 }); await a.bringToFront(); await a.click('#olStart'); await wait(d, () => !document.querySelector('.olpill').hidden, '開局'); await eng(d, '方塊領地'); await a.close(); await d.close(); console.log('  ✓ Block Turf 連線');
}
{ // 賓果：兩人連線、買卡、開球
  const a = await c.newPage(); await a.goto(U + '/bingo/?net=local'); await a.click('[data-a=create]'); await a.waitForSelector('#bar em'); const code = (await a.innerText('#bar em')).trim();
  const d = await c.newPage(); await d.goto(`${U}/bingo/?net=local&room=${code}`); for (const p of [a, d]) { await p.bringToFront(); await p.waitForSelector('.pick'); await p.locator('.pick').first().click(); await p.click('[data-a=buy]'); await p.click('[data-a=ready]'); }
  await a.bringToFront(); await a.waitForTimeout(600); if (await a.locator('[data-a=go]').count()) await a.click('[data-a=go]'); await wait(a, () => /Ball \d/.test(document.body.innerText), '開球'); await eng(a, '賓果'); await a.close(); await d.close(); console.log('  ✓ Night Market Bingo 連線');
}
assert.deepEqual(errs, [], '網頁錯誤'); await b.close(); srv.close(); console.log('英文站測試通過'); process.exit(0);
