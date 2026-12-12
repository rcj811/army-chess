// 連線測試：四個人、延遲、動作遺失、房主突然消失、重新進房；每次讀寫都用 database.rules.json 檢查
import assert from 'assert';
import fs from 'fs';
import targaryen from 'targaryen';
import { memoryHub } from '../../src/net.js';
import { memTransport } from '../../mahjong/src/transport.js';
import { Room } from '../src/room.js';
import { MjRoom } from '../../mahjong/src/room.js';
import { aiAct } from '../src/ai.js';
import { DEFAULT_CFG } from '../src/game.js';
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
function bot(r) { let last = ''; const go = () => { const v = r.view; if (!v || r.closed || v.phase === 'over') return; const key = v.gid + v.step; if (key === last) return; if (v.turn === v.you && v.opt) { last = key; setTimeout(() => r.act(aiAct(v, 'normal')), 2); } }; r.on(w => w === 'view' && go()); go(); }
const A = await Room.create(net('a'), { name: 'a', z: 'phd' }, '1234', { ...DEFAULT_CFG, timer: 15 });
await assert.rejects(join('x', A.code, 'bad'), /密碼/); await assert.rejects(MjRoom.join(net('y'), A.code, '1234', { name: 'y', z: 'rat' }), /密碼/); console.log('  ✓ 密碼錯誤、從麻將進來都進不了房');
const B = await join('b', A.code, '1234'), C = await join('c', A.code, '1234'); await until(() => A.roster().length === 3, 3000, '名單'); [A, B, C].forEach(bot);
await A.start((hs, cfg) => { const s = hs.slice(); while (s.length < cfg.n) s.push({ ai: true, name: '電腦' + s.length, z: 'prof', level: 'normal' }); return s; });
await until(() => B.view && C.view, 3000, '開局'); assert.equal(B.view.hands, null); assert.equal(B.view.cnt.length, 4); assert.equal(B.view.hand.length, 13); console.log('  ✓ 三人加一台電腦開局，看不到別人的牌');
const gid = B.view.gid; await until(() => B.view.step > 10, 20000, '出幾張').catch(e => { console.log(JSON.stringify({ step: B.view.step, turn: B.view.turn, ev: B.view.ev.slice(-3), host: A.host && A.host.st && A.host.st.step, seats: A.host && A.host.st.seats })); throw e; }); const step = B.view.step;
N.a.down(A); await until(() => B.isHost || C.isHost, 9000, '接手'); await until(() => C.view.step > step + 6 || C.view.phase === 'over', 60000, '接手後繼續'); assert.equal(C.view.gid, gid); console.log('  ✓ 房主斷線：別人接手，同一局繼續，斷線的由電腦代打');
await N.a.up(); await until(() => !A.isHost && A.view.gid === gid && A.view.step >= C.view.step - 3, 8000, 'A 回來'); assert.equal([A, B, C].filter(r => r.isHost).length, 1); console.log('  ✓ 原房主回來變一般玩家，只有一個主持人');
await until(() => [A, B, C].every(r => r.view.phase === 'over'), 120000, '整局結束'); assert.equal(new Set([A, B, C].map(r => r.view.winner)).size, 1); assert(A.view.pts[A.view.winner] === Math.min(...A.view.pts)); console.log('  ✓ 有延遲、15% 動作遺失，仍打完一局，大家看到同一個大7王：', A.view.seats[A.view.winner].name);
const g = [A, B, C].find(r => !r.isHost), no = (op, p, v) => assert.throws(() => gate(g.uid, op, p, v), e => e.denied); no('read', g.base + '/hostState'); no('read', `${g.base}/views/${[A, B, C].find(r => r !== g).uid}`); no('write', `${g.base}/views/${g.uid}`, { json: '{}' });
// 房間關閉：換過房主的新房主最後離開也要關；牌局中最後一位真人離開也要關；滿 4 人第 5 人擋下
{
  const gone = code => !(hub.data.mj && hub.data.mj[code]) && !(hub.data.mjlobby && hub.data.mjlobby[code]);
  const P = await Room.create(net('p'), { name: 'p', z: 'phd' }, '5678', { ...DEFAULT_CFG }); const Q = await join('q', P.code, '5678');
  await until(() => P.roster().length === 2, 3000, 'q 進房'); await P.leave(); await until(() => Q.isHost, 9000, 'q 變房主');
  await Q.leave(); await until(() => gone(Q.code), 5000, '換過房主的房間關掉'); console.log('  ✓ 換過房主的新房主最後離開，房間會關掉');
  const S = await Room.create(net('s'), { name: 's', z: 'phd' }, '5678', { ...DEFAULT_CFG });
  await until(() => S.roster().length === 1, 3000, 's 入座'); await S.start((hs, cfg) => { const x = hs.slice(); while (x.length < cfg.n) x.push({ ai: true, name: 'ai' + x.length, z: 'prof', level: 'normal' }); return x; });
  await until(() => S.view && S.view.gid, 6000, '單人開局').catch(e => { console.log('debug', S.isHost, S.meta && S.meta.status, S.view && S.view.phase, !!S.host); throw e; }); await S.leave(); await until(() => gone(S.code), 5000, '牌局中最後一人離開關房'); console.log('  ✓ 牌局進行中最後一位真人離開，房間會關掉');
  const F = await Room.create(net('f1'), { name: 'f1', z: 'phd' }, '5678', { ...DEFAULT_CFG }); for (const u of ['f2', 'f3', 'f4']) await join(u, F.code, '5678');
  await until(() => F.roster().length === 4, 4000, '滿房'); await assert.rejects(join('f5', F.code, '5678'), /滿/); console.log('  ✓ 4 人滿房後第 5 人被擋下');
}
console.log(`  ✓ 資料庫規則：${okN} 次讀寫通過，偷看手牌、竄改都被擋下\n排7接龍連線測試通過`); process.exit(0);
