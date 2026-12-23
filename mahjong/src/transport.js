// 資料傳輸層：正式用 Firebase；網址加 ?net=local 時改用同瀏覽器分頁互傳（測試用）
import { getFirebase, broadcastTransport, memoryTransport, dbReady, kick } from '../../src/net.js';
export async function fbTransport({ probe } = {}) {
  const { a, db, d } = await getFirebase();
  await dbReady(db, d, probe);
  const r = p => db.ref(d, p);
  return {
    uid: a.currentUser.uid,
    stamp: () => db.serverTimestamp(),
    get: async p => (await db.get(r(p))).val(), set: (p, v) => db.set(r(p), v), update: (p, v) => db.update(r(p), v), remove: p => db.remove(r(p)), push: (p, v) => db.push(r(p), v),
    on: (p, cb) => db.onValue(r(p), s => cb(s.val()), e => console.warn('讀取被拒絕', p, e.message)),
    onChildAdded: (p, cb) => db.onChildAdded(r(p), s => cb(s.key, s.val()), () => {}),
    onLast: (p, n, cb) => db.onChildAdded(db.query(r(p), db.limitToLast(n)), s => cb(s.key, s.val()), () => {}),
    txn: async (p, fn) => { const x = await db.runTransaction(r(p), fn, { applyLocally: false }); return { committed: x.committed, value: x.snapshot.val() }; },
    onDisconnectSet: (p, v) => db.onDisconnect(r(p)).set(v).catch(() => {}),
    onDisconnectCancel: p => db.onDisconnect(r(p)).cancel().catch(() => {}),
    onConnected: cb => db.onValue(r('.info/connected'), s => cb(!!s.val())),
    reconnect: () => kick(db, d),
  };
}
const extra = t => Object.assign(t, { local: true, stamp: () => Date.now(), onLast: t.onChildAddedLast });
export const localTransport = async () => extra(await broadcastTransport());
export const memTransport = (hub, uid) => extra(memoryTransport(hub, uid));
