import assert from 'assert';
import fs from 'fs';
import targaryen from 'targaryen';
import { memoryHub } from '../../src/net.js';
import { memTransport } from '../../mahjong/src/transport.js';
import { MjRoom } from '../../mahjong/src/room.js';
const game = process.argv[2] || 'bigtwo';
const { Room } = await import(`../../${game}/src/room.js`), { aiAct } = await import(`../../${game}/src/ai.js`), { DEFAULT_CFG, N: NP } = await import(`../../${game}/src/game.js`);
Object.assign(MjRoom.T, { HB: 300, STALE: 1500, PLAYER_STALE: 1500, GRACE: 300, LOBBY: 3000, RETRY: 120, BEAT: 60 }); MjRoom.speed = 0.01;
const sleep = ms => new Promise(r => setTimeout(r, ms)), hub = memoryHub(), N = {};
const { mj, mjlobby } = JSON.parse(fs.readFileSync(new URL('../../database.rules.json', import.meta.url), 'utf8').replaceAll('now - 14000', 'now - 1300')).rules;
const db = uid => targaryen.database({ rules: { mj, mjlobby } }, JSON.parse(JSON.stringify({ mj: hub.data.mj || null, mjlobby: hub.data.mjlobby || null })), Date.now()).as({ uid });
let okN = 0; const gate = (uid, op, p, v) => { const r = op === 'read' ? db(uid).read('/' + p) : op === 'update' ? db(uid).update('/' + p, v) : db(uid).write('/' + p, v ?? null); if (!r.allowed) { const e = new Error(`規則拒絕 ${uid} ${op} ${p}`); e.denied = true; throw e; } okN++; };
function net(uid) {
  const t = memTransport(hub, uid), o = { ...t }, n = { cut: false, conn: [] }, subs = [], lag = () => sleep(1 + Math.random() * 8);
  for (const k of ['set', 'update', 'remove', 'get', 'txn']) t[k] = async (p, v) => { await lag(); if (n.cut) return new Promise(() => {}); if (k !== 'txn') gate(uid, { get: 'read', set: 'write', remove: 'write', update: 'update' }[k], p, v); else { const cur = p.split('/').reduce((q, x) => (q == null ? q : q[x]), hub.data), nv = v(cur == null ? null : JSON.parse(JSON.stringify(cur))); if (nv !== undefined) gate(uid, 'write', p, nv); } return o[k](p, v); };
  t.push = async (p, v) => { await lag(); if (n.cut || (p.endsWith('actions') && Math.random() < 0.15)) return; gate(uid, 'write', `${p}/x${Math.random().toString(36).slice(2)}`, v); return o.push(p, v); };
  const open = cb => (...a) => { if (!n.cut) cb(...a); };
  t.on = (p, cb) => { const s = { p, cb }; subs.push(s); const u = o.on(p, open(cb)); return () => { s.dead = 1; u(); }; }; t.onChildAdded = (p, cb) => o.onChildAdded(p, open(cb)); t.onLast = (p, k, cb) => o.onLast(p, k, open(cb));
  t.onConnected = cb => { n.conn.push(cb); setTimeout(() => cb(true), 0); return () => { n.conn = n.conn.filter(x => x !== cb); }; };
  n.down = room => { n.cut = true; n.conn.forEach(c => c(false)); o.update(`${room.base}/members/${uid}`, { online: false }); };
  n.up = async () => { n.cut = false; for (const s of subs) if (!s.dead) s.cb(await o.get(s.p)); n.conn.forEach(c => c(true)); };
  N[uid] = n; return t;
}
const join = (u, code, pw) => Room.join(net(u), code, pw, { name: u, z: 'phd' });
const until = async (f, ms, what) => { const t = Date.now(); while (!f()) { if (Date.now() - t > ms) throw new Error('等太久：' + what); await sleep(8); } };
// 每個真人用普通電腦的腦袋自動出牌（會遇到動作遺失、重送）
function bot(r) { let last = ''; const go = () => { const v = r.view; if (!v || r.closed || v.phase === 'over') return; const key = v.gid + ':' + v.step; if (key === last) return; if (v.turn === v.you && v.opt) { last = key; setTimeout(() => { if (!r.closed && r.view && r.view.step === v.step) { const a = aiAct(v, 'normal'); if (a) r.act(a); } }, 5); } }; r.on(w => { if (w === 'view') go(); }); setInterval(() => { last = ''; go(); }, 400); go(); }
const fill = (hs, cfg) => { const s = hs.slice(); while (s.length < cfg.n) s.push({ ai: true, name: '電腦' + s.length, z: 'prof', level: 'normal' }); return s; };
const A = await Room.create(net('a'), { name: 'a', z: 'phd' }, '1234', { ...DEFAULT_CFG, timer: 15, n: NP });
await assert.rejects(join('x', A.code, 'bad'), /密碼/); console.log('  ✓ 密碼錯誤進不了房');
const B = await join('b', A.code, '1234'); await until(() => A.roster().length === 2, 3000, '名單'); [A, B].forEach(bot);
await A.start(fill);
await until(() => A.view && B.view, 3000, '開局'); assert.equal(B.view.hands, null); assert.equal(B.view.cnt.length, NP); assert(B.view.hand.length >= 13); console.log(`  ✓ 兩人加 ${NP - 2} 台電腦開局，只看得到自己的牌`);
const gid = B.view.gid; await until(() => B.view.step > 8 || B.view.phase === 'over', 30000, '打幾手'); const step = B.view.step;
N.a.down(A); await until(() => B.isHost, 9000, 'B 接手'); await until(() => B.view.step > step + 4 || B.view.phase === 'over', 60000, '接手後繼續'); assert.equal(B.view.gid, gid); console.log('  ✓ 房主斷線，另一位自動接手，同一局繼續打（電腦代打斷線的人）');
await N.a.up(); await until(() => A.view && A.view.gid === gid && A.view.step >= B.view.step - 3, 8000, 'A 回來'); assert.equal([A, B].filter(r => r.isHost).length, 1); console.log('  ✓ 原房主回來接回位子，房主只有一個');
await until(() => [A, B].every(r => r.view.phase === 'over'), 180000, '整局結束'); assert.equal(A.view.winner, B.view.winner); assert.equal(A.view.pts.reduce((x, y) => x + y, 0), 0); console.log('  ✓ 整局打完，兩邊看到同一個贏家，分數加起來是 0');
const g = [A, B].find(r => !r.isHost), no = (op, p, v) => assert.throws(() => gate(g.uid, op, p, v), e => e.denied); no('read', g.base + '/hostState'); no('read', `${g.base}/views/${[A, B].find(r => r !== g).uid}`); console.log('  ✓ 一般玩家讀不到主持狀態，也看不到別人的手牌');
console.log(`  ✓ 全部 ${okN} 次讀寫都符合正式資料庫規則`); console.log(`${game} 連線測試通過`); process.exit(0);
