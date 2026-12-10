// 來客數限制測試：node portal/test/gate.test.mjs
import fs from 'node:fs';
import targaryen from 'targaryen';
import { countOnline, maxOf, clubGate, DEFAULT_MAX } from '../club-gate.js';
let fail = 0; const ok = (c, m) => { if (!c) { fail++; console.error('  ✗', m); } else console.log('  ✓', m); };
const now = 1_000_000_000;
// 計數：同一人多分頁算一個、過期不算、排除自己
const pres = { a: { k1: now - 1000, k2: now - 2000 }, b: { k1: now - 200000 }, c: { k1: now - 5000 }, me: { k1: now } };
ok(countOnline(pres, now, 'me') === 2, '同一人開兩個分頁算 1 人、2.5 分鐘沒心跳不算、自己不算');
ok(maxOf(null) === DEFAULT_MAX && maxOf(30) === 30 && maxOf(0) === DEFAULT_MAX, `沒設定時上限是 ${DEFAULT_MAX}`);
// 用假的資料庫跑一次放行／客滿
global.document = { body: { appendChild() {} }, createElement: () => ({ style: {}, setAttribute() {}, querySelector: () => ({ set textContent(v) {}, onclick: null }), remove() {} }) };
function io(data, uid) {
  return { get: async p => p.split('/').reduce((x, k) => (x == null ? undefined : x[k]), data) ?? null, newKey: () => 'k' + Math.random().toString(36).slice(2, 7),
    join: async p => { const [, u, k] = p.split('/'); (data.presence[u] = data.presence[u] || {})[k] = Date.now(); }, now: () => Date.now(), onReconnect() {} };
}
const t = Date.now(), data = { presence: { x: { a: t }, y: { a: t } }, config: { maxOnline: 3, admin: 'boss' } };
const r1 = await Promise.race([clubGate(io(data, 'p1'), { uid: 'p1' }), new Promise(r => setTimeout(() => r('timeout'), 300))]);
ok(r1 === true && data.presence.p1, '還沒滿（2/3）：放行並登記在線');
let shown = 0; global.document.body.appendChild = () => { shown++; };
const r2 = await Promise.race([clubGate(io(data, 'p2'), { uid: 'p2' }), new Promise(r => setTimeout(() => r('timeout'), 300))]);
ok(r2 === 'timeout' && shown === 1 && !data.presence.p2, '滿了（3/3）：第 4 個人看到客滿畫面，不登記');
const r3 = await Promise.race([clubGate(io(data, 'boss'), { uid: 'boss' }), new Promise(r => setTimeout(() => r('timeout'), 300))]);
ok(r3 === true, '管理員客滿也能進來');
// 資料庫規則
const rules = JSON.parse(fs.readFileSync(new URL('../../database.rules.json', import.meta.url), 'utf8'));
const db = (uid, d = { config: { admin: 'boss' } }) => targaryen.database(rules, d, Date.now()).as(uid ? { uid } : null);
ok(db('p1').write('/presence/p1/k1', { '.sv': 'timestamp' }).allowed, '自己可以登記在線');
ok(!db('p1').write('/presence/p2/k1', { '.sv': 'timestamp' }).allowed, '不能幫別人登記或刪別人');
ok(!db(null).read('/presence').allowed && db('p1').read('/presence').allowed, '沒登入不能看在線名單');
ok(db('boss').write('/config/maxOnline', 50).allowed, '管理員可以改上限');
ok(!db('p1').write('/config/maxOnline', 999).allowed, '一般玩家不能改上限');
ok(!db('boss').write('/config/maxOnline', 0).allowed && !db('boss').write('/config/maxOnline', 'x').allowed, '上限要是 1～1000 的數字');
// 紀錄（開啟、對局、留言、錯誤）
const base = { config: { admin: 'boss' }, visits: { v1: { uid: 'p1', g: 'blocks', t: 1, last: 1 } }, feedback: { f1: { uid: 'p1', g: 'blocks', kind: 'bug', text: '卡住', t: 1 } } };
const d2 = uid => targaryen.database(rules, base, Date.now()).as(uid ? { uid, token: { firebase: { sign_in_provider: 'google.com' } } } : null);
ok(d2('p1').write('/visits/v2', { uid: 'p1', g: 'blocks', t: 5, last: 5 }).allowed, '玩家可以記自己打開遊戲');
ok(d2('p1').update('/visits/v1', { uid: 'p1', g: 'blocks', last: 9 }).allowed && !d2('p2').update('/visits/v1', { uid: 'p2', g: 'blocks', last: 9 }).allowed, '只能更新自己的停留時間');
ok(d2('p1').write('/errors/e1', { uid: 'p1', g: 'blocks', msg: 'x is undefined', stack: 'at a', t: 5 }).allowed, '玩家可以回報程式錯誤');
ok(!d2('p1').write('/errors/e1', { uid: 'p2', g: 'blocks', msg: 'x', t: 5 }).allowed && !d2('p1').write('/errors/e2', { uid: 'p1', g: 'blocks', msg: 'x'.repeat(400), t: 5 }).allowed, '不能冒名、訊息不能太長');
ok(d2('p1').write('/feedback/f2', { uid: 'p1', g: 'wild', kind: 'suggest', text: '加音效', t: 5 }).allowed, '留言可以不給星星（問題回報）');
ok(!d2('p1').write('/feedback/f3', { uid: 'p1', g: 'wild', kind: 'suggest', text: '好', rating: 9, t: 5 }).allowed, '星星只能 1～5');
ok(d2('boss').update('/feedback/f1', { done: true }).allowed && !d2('p1').update('/feedback/f1', { done: true }).allowed, '只有管理員能標記已處理');
for (const k of ['visits', 'errors', 'feedback', 'games']) ok(d2('boss').read('/' + k).allowed && !d2('p1').read('/' + k).allowed, `只有管理員能看 ${k}`);
ok(d2('boss').write('/errors', null).allowed && !d2('p1').write('/visits', null).allowed, '只有管理員能清除');
if (fail) { console.error(fail + ' 項失敗'); process.exit(1); }
console.log('來客數限制與紀錄測試通過'); process.exit(0);
