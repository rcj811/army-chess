// 連線測試：模擬多人、延遲、丟包、房主突然消失、重新進房
import assert from 'assert';
import { memoryHub } from '../../src/net.js';
import { memTransport } from '../src/transport.js';
import { MjRoom } from '../src/room.js';
import { aiAct } from '../src/ai.js';
Object.assign(MjRoom.T, { HB: 300, STALE: 1500, PLAYER_STALE: 1500, GRACE: 300, LOBBY: 3000, RETRY: 120, BEAT: 60 }); MjRoom.speed = 0.01;
const sleep = ms => new Promise(r => setTimeout(r, ms));
// 加 sync：寫入當下立刻通知，跟真的 Firebase 的事件順序一樣
if (process.argv.includes('sync')) globalThis.location = { search: '?sync=1' };
const hub = memoryHub();
// 每一次寫入、讀取都用 database.rules.json 檢查（node mahjong/test/net.test.mjs rules）
let gate = null;
if (process.argv[2] === 'rules') {
  const tg = (await import('targaryen')).default, fs = await import('fs');
  const rules = JSON.parse(fs.readFileSync(new URL('../../database.rules.json', import.meta.url), 'utf8').replaceAll('now - 14000', 'now - 1300'));
  const { rules: { mj, mjlobby } } = rules, cnt = { ok: 0, no: [] };
  const db = uid => tg.database({ rules: { mj, mjlobby } }, JSON.parse(JSON.stringify({ mj: hub.data.mj || null, mjlobby: hub.data.mjlobby || null })), Date.now()).as({ uid });
  const bad = (uid, op, p) => { const e = new Error(`規則拒絕 ${uid} ${op} ${p}`); e.denied = true; cnt.no.push(e.message); return e; };
  gate = { cnt,
    read: (uid, p) => { if (!db(uid).read('/' + p).allowed) throw bad(uid, 'read', p); cnt.ok++; },
    write: (uid, p, v) => { if (!db(uid).write('/' + p, v ?? null).allowed) throw bad(uid, 'write', p); cnt.ok++; },
    update: (uid, p, v) => { const r = db(uid).update('/' + p, v); if (!r.allowed) throw bad(uid, 'update ' + Object.keys(v), p); cnt.ok++; } };
}
// 網路層：cut 時所有寫入卡住、也收不到新資料；平時隨機延遲，動作有 15% 機率遺失
function net(uid) {
  const t = memTransport(hub, uid), o = { ...t }, n = { cut: false, conn: [] };
  const lag = () => sleep(1 + Math.random() * 9);
  for (const k of ['set', 'update', 'remove', 'txn', 'get']) t[k] = async (...a) => { await lag(); if (n.cut) return new Promise(() => {}); if (gate) check(k, a); return o[k](...a); };
  function check(k, [p, v]) { if (k === 'get') gate.read(uid, p); else if (k === 'set') gate.write(uid, p, v); else if (k === 'remove') gate.write(uid, p, null); else if (k === 'update') gate.update(uid, p, v); else { gate.read(uid, p.split('/')[0] === 'mjlobby' ? 'mjlobby' : p); const cur = p.split('/').reduce((q, x) => (q == null ? q : q[x]), hub.data), nv = v(cur == null ? null : JSON.parse(JSON.stringify(cur))); if (nv !== undefined) gate.write(uid, p, nv); } }
  t.push = async (p, v) => { await lag(); if (n.cut || (p.endsWith('actions') && Math.random() < 0.15)) return; if (gate) gate.write(uid, p + '/x' + Math.random().toString(36).slice(2), v); return o.push(p, v); };
  const open = cb => (...a) => { if (!n.cut) cb(...a); };
  const subs = []; t.on = (p, cb) => { const s = { p, cb }; subs.push(s); const u = o.on(p, open(cb)); return () => { s.dead = 1; u(); }; }; t.onChildAdded = (p, cb) => o.onChildAdded(p, open(cb)); t.onLast = (p, k, cb) => o.onLast(p, k, open(cb));
  t.onConnected = cb => { n.conn.push(cb); setTimeout(() => cb(true), 0); return () => { n.conn = n.conn.filter(x => x !== cb); }; };
  n.down = () => { n.cut = true; n.conn.forEach(c => c(false)); };
  n.offline = () => { o.update(Object.keys(hub.data.mj || {}).map(c => `mj/${c}/${Object.keys(hub.data.mj[c])[0]}`)[0] + '/members/' + uid, { online: false }); };
  n.up = async () => { n.cut = false; for (const s of subs) if (!s.dead) s.cb(await o.get(s.p)); n.conn.forEach(c => c(true)); };
  return [t, n];
}
function bot(r) { // 真人的替身：看到輪到自己就出牌
  let last = ''; const go = () => { const v = r.view; if (!v || r.closed) return; const key = v.gid + v.step + v.phase; if (key === last) return; if (v.phase === 'end') { last = key; r.act({ a: 'ready', step: v.step }); } else if (v.opt) { last = key; r.act(aiAct(v, 'easy')); } };
  r.on(w => { if (w === 'view') setTimeout(go, 3); }); return go;
}
const fill = (hs, cfg) => { const s = [...hs]; while (s.length < cfg.n) s.push({ ai: true, name: '電腦' + s.length, z: 'ox' }); return s; };
const until = async (f, ms, name) => { const t = Date.now(); while (!f()) { if (Date.now() - t > ms) throw new Error('逾時：' + name); await sleep(20); } };

const N = {}; const mk = async (u, code, pw) => { const [t, n] = net(u); N[u] = n; return code ? MjRoom.join(t, code, pw, { name: u, z: 'rat' }) : MjRoom.create(t, { name: u, z: 'tiger' }, '1234', { n: 4, base: 100, tai: 20, rounds: 4, multi: true, timer: 8, level: 'easy' }); };
const A = await mk('a'); const B = await mk('b', A.code, '1234'); const C = await mk('c', A.code, '1234');
await assert.rejects(mk('x', A.code, 'bad'), /密碼/); await assert.rejects(mk('x', '000000', '1'), /找不到/);
await until(() => A.roster().length === 3, 2000, '名單'); [A, B, C].forEach(bot);
await A.start(fill); await until(() => B.view && C.view, 2000, '開局');
assert.equal(B.view.seats.filter(s => s.ai).length, 1); console.log('  ✓ 三人加一電腦開局（有延遲、15% 動作遺失）');
await until(() => B.view.handNo >= 3, 60000, '打三局'); console.log('  ✓ 遺失的動作會自動重送，順利打到第', B.view.handNo, '局');
// 房主網路突然斷掉
let h = [A, B, C].find(r => r.isHost), no = B.view.handNo, gid = B.view.gid, sc = JSON.stringify(C.view.score); assert.equal(h, A);
N.a.down(); N.a.offline(); await until(() => B.isHost || C.isHost, 8000, '接手'); await until(() => C.view.handNo >= no + 2, 60000, '接手後繼續');
assert.equal(C.view.gid, gid); assert(C.view.seats.find(s => s.uid === 'a').off, 'A 標示離線'); console.log('  ✓ 房主斷線 → 別人接手，同一場牌繼續（A 由電腦代打）');
await N.a.up(); await until(() => !A.isHost && A.view.rev > 10 && !C.view.seats.find(s => s.uid === 'a').off, 6000, 'A 回來'); assert.equal([A, B, C].filter(r => r.isHost).length, 1); console.log('  ✓ 原房主回來 → 變成一般玩家，位子交還，全場只有一個主持人');
// 房主當機：沒有斷線通知，只是沒聲音（手機鎖屏）
h = [A, B, C].find(r => r.isHost); N[h.uid].down(); const rest = [A, B, C].filter(r => r !== h); no = rest[0].view.handNo;
await until(() => rest.some(r => r.isHost), 10000, '無聲接手'); await until(() => rest[0].view.handNo > no, 60000, '繼續'); console.log('  ✓ 房主手機鎖屏（沒有斷線訊號）→ 也會被接手');
await N[h.uid].up(); await until(() => !h.isHost, 5000, '交出主持');
// 房主按離開
h = [A, B, C].find(r => r.isHost); await h.leave(); const two = [A, B, C].filter(r => r !== h); await until(() => two.some(r => r.isHost), 5000, '離開交棒'); no = two[0].view.handNo; await until(() => two[0].view.handNo > no || two[0].view.phase === 'over', 60000, '離開後繼續'); console.log('  ✓ 房主離開 → 直接交棒');
// 中途加入接手電腦的位子；重新進房回到原位
const D = await mk('d', A.code, '1234'); await until(() => D.view && D.seat() >= 0, 5000, 'D 接位'); bot(D)(); console.log('  ✓ 中途加入的朋友接手電腦的位子');
const E = await MjRoom.join(net(h.uid)[0], A.code, '1234', { name: h.uid, z: 'rat' }); bot(E)(); await until(() => E.view && E.seat() >= 0 && !two[0].view.seats[E.seat()].off, 5000, '回座'); console.log('  ✓ 離開的人用同帳號回來，坐回原位');
const all = [...two, D, E]; await until(() => all.every(r => r.view && r.view.phase === 'over'), 240000, '整場結束');
assert.equal(new Set(all.map(r => JSON.stringify(r.view.score))).size, 1); console.log('  ✓ 打完一將，四個人的分數完全一致', all[0].view.score.join(' '));
if (gate) { // 不該給的權限
  if (gate.cnt.no.length) console.log('    被拒絕（換主持人的瞬間，舊主持人的寫入本來就該被擋）：', [...new Set(gate.cnt.no.map(x => x.replace(/mj\/\S+?\/\S+?\//, '').replace(/views\S+/, '')))].join('；'));
  const r = all.find(x => !x.isHost), b = r.base, no = (f, t) => assert.throws(f, e => e.denied, t);
  no(() => gate.read(r.uid, b + '/hostState'), '非主持人讀完整牌局'); no(() => gate.read(r.uid, b + '/views/' + all.find(x => x !== r).uid), '偷看別人的手牌'); no(() => gate.write(r.uid, b + '/meta', { ...r.meta, hostUid: r.uid, epoch: r.meta.epoch + 1 }), '主持人在線時搶主持'); no(() => gate.write(r.uid, b + '/views/' + r.uid, { json: '{}' }), '自己改畫面'); no(() => gate.write('stranger', b + '/meta', { ...r.meta, hostUid: 'stranger', epoch: r.meta.epoch + 1 }), '外人搶主持'); no(() => gate.write(r.uid, 'mj/' + r.code, null), '刪掉進行中的房間');
  console.log(`  ✓ 資料庫規則：${gate.cnt.ok} 次讀寫通過，偷看手牌／搶主持／竄改都被擋下`);
}
// 審查找到的問題（2026-12）
{ // 主持人斷線期間不計時：連回來不會馬上替還在想的人出牌
  let t = 0; const { Host } = await import('../src/host.js'); const H = new Host({ send: () => {}, now: () => t });
  H.start({ n: 2, base: 100, tai: 20, rounds: 1, timer: 10 }, [{ uid: 'p', name: 'p', z: 'rat' }, { uid: 'q', name: 'q', z: 'ox' }]); clearInterval(H.iv); H.iv = null;
  t = 5000; H.tick(); const st0 = H.st.step; H.paused = true; t = 5001; H.tick(); t = 60000; H.tick(); H.paused = false; t = 60100; H.tick();
  assert.equal(H.st.step, st0, '剛連回來就被代打'); t = 60000 + 5000 + 4300 + 1000; H.tick(); assert.notEqual(H.st.step, st0, '時間到還是要代打'); H.stop();
  console.log('  ✓ 主持人斷線的時間不算進倒數，連回來不會搶走別人的出牌');
}
{ // 主持人斷線時自己的動作先記著，不在本機先算
  const h2 = all.find(x => x.isHost), st = h2.host.st.step; h2.connected = false; h2.act({ a: 'noop', step: -5 });
  assert(h2.pend && h2.pend.a.a === 'noop', '沒有記下'); assert.equal(h2.host.st.step, st, '斷線時不該先算'); h2.pend = null; h2.connected = true;
  console.log('  ✓ 主持人斷線時的動作會排隊，連上後才送出');
}
{ // 房間被刪掉：停止心跳、不再寫回資料庫
  const F = await mk('f'); await until(() => F.meta, 2000, 'F 開房'); let closed = 0; F.on(w => { if (w === 'closed') closed++; });
 const o = memTransport(hub, 'f'); await o.remove(F.base + '/meta'); await until(() => closed, 2000, '收到關房');
  await o.remove(`mj/${F.code}`); await sleep(1500);
  assert(F.closed, '沒有收掉'); assert(!(hub.data.mj && hub.data.mj[F.code]), '關掉的房間又被寫回來');
  console.log('  ✓ 房間被關掉後不再寫入，不會留下殘骸');
}
assert(all.every(r => r.seatedOk), '坐下的人沒有標記 seated'); console.log('  ✓ 開局後每位真人都標記為已入座（滿房判斷正確）');
console.log('麻將連線測試通過'); process.exit(0);
