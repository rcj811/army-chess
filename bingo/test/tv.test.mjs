// 電視搖獎機：電視開房主持、不入座；手機進房買卡對號；電視斷線時手機接手、電視回來也不會被排進座位
import assert from 'assert'; import fs from 'fs'; import targaryen from 'targaryen';
import { memoryHub } from '../../src/net.js'; import { memTransport } from '../../mahjong/src/transport.js'; import { BgRoom } from '../src/room.js'; import * as G from '../src/game.js';
Object.assign(BgRoom.T, { HB: 300, STALE: 1500, PLAYER_STALE: 1500, GRACE: 300, RETRY: 120, BEAT: 30, DROP: 500, AI: 60, START: 60, FIRST: 60 }); BgRoom.gap = 60;
globalThis.location = { search: '?sync=1' }; const sleep = ms => new Promise(r => setTimeout(r, ms)), hub = memoryHub();
const { rules: { bg, bglobby } } = JSON.parse(fs.readFileSync(new URL('../../database.rules.json', import.meta.url), 'utf8').replaceAll('now - 14000', 'now - 1300'));
const db = uid => targaryen.database({ rules: { bg, bglobby } }, JSON.parse(JSON.stringify({ bg: hub.data.bg || null, bglobby: hub.data.bglobby || null })), Date.now()).as({ uid }); const denied = []; let ok = 0;
const need = (uid, op, p, v) => { const r = op === 'read' ? db(uid).read('/' + p) : op === 'update' ? db(uid).update('/' + p, v) : db(uid).write('/' + p, v ?? null); if (!r.allowed) { denied.push(`${uid} ${op} ${p}`); throw Object.assign(new Error('規則拒絕 ' + uid + op + p), { denied: true }); } ok++; };
function net(uid) {
  const t = memTransport(hub, uid), o = { ...t }, n = { cut: false, conn: [] }, lag = () => sleep(1 + Math.random() * 6); t.local = true; let last = Promise.resolve();
  // 同一台裝置的寫入照順序送達，跟 Firebase 一樣
  for (const k of ['set', 'update', 'remove', 'txn', 'get']) t[k] = (...a) => { const run = async () => { await lag(); if (n.cut) return new Promise(() => {}); const [p, v] = a; if (k === 'get') need(uid, 'read', p); else if (k === 'update') need(uid, 'update', p, v); else if (k === 'txn') { const cur = p.split('/').reduce((q, x) => (q == null ? q : q[x]), hub.data), nv = v(cur == null ? null : structuredClone(cur)); if (nv !== undefined) need(uid, 'write', p, nv); } else need(uid, 'write', p, k === 'remove' ? null : v); return o[k](...a); }; if (n.cut) return new Promise(() => {}); const p = last.then(run); last = Promise.race([p.catch(() => {}), sleep(50)]); return p; };
  t.push = async (p, v) => { await lag(); if (n.cut || (p.endsWith('actions') && Math.random() < 0.15)) return; need(uid, 'write', p + '/x' + Math.random().toString(36).slice(2), v); return o.push(p, v); };
  const subs = [], open = cb => (...a) => { if (!n.cut) cb(...a); }; t.on = (p, cb) => { const s = { p, cb }; subs.push(s); const u = o.on(p, open(cb)); return () => { s.dead = 1; u(); }; }; t.onChildAdded = (p, cb) => o.onChildAdded(p, open(cb)); t.onLast = (p, k, cb) => o.onLast(p, k, open(cb));
  t.onConnected = cb => { n.conn.push(cb); setTimeout(() => cb(true), 0); return () => { n.conn = n.conn.filter(x => x !== cb); }; };
  n.down = signal => { n.cut = true; n.conn.forEach(c => c(false)); if (signal) o.update(`bg/${code}/members/${uid}`, { online: false }); }; n.up = async () => { n.cut = false; last = Promise.resolve(); for (const s of subs) if (!s.dead) s.cb(await o.get(s.p)); n.conn.forEach(c => c(true)); };
  return [t, n];
}
const until = async (f, ms, name) => { const t = Date.now(); while (!f()) { if (Date.now() - t > ms) throw new Error('逾時：' + name); await sleep(10); } };
let code; const N = {}, mk = async (u, cfg, o) => { const [t, n] = net(u); N[u] = n; const r = cfg ? await BgRoom.create(t, u, cfg, o) : await BgRoom.join(t, code, u); if (cfg) code = r.code; return r; };
const bot = r => { let k = ''; r.on(w => { const v = r.view, m = r.me; if (w !== 'view' || !m || r.closed) return; if (v.phase === 'buy' && !m.cards.length && k !== 'b' + v.round) { k = 'b' + v.round; setTimeout(() => !r.closed && r.act({ a: 'buy', nos: [0, 1].map(i => m.id * 1000 + i) }), 5); } if (v.phase === 'buy' && m.cards.length && !m.ready && k !== 'r' + v.round) { k = 'r' + v.round; setTimeout(() => !r.closed && r.act({ a: 'ready' }), 5); } if (v.phase === 'end' && !m.ready && k !== 'e' + v.round) { k = 'e' + v.round; setTimeout(() => !r.closed && r.act({ a: 'ready' }), 5); } }); r.emit('view'); };
const TV = await mk('tv', { n: 4 }, { tv: true, hide: true });
await until(() => TV.view, 2000, '電視開房'); assert.equal(TV.view.seats.length, 0); assert(hub.data.bglobby[code].hide); console.log('  ✓ 電視開房：電視是主持人，但沒有坐位子；房間不公開');
const P = await mk('p'), Q = await mk('q'); await until(() => TV.view.seats.length === 2 && P.me && Q.me, 3000, '兩支手機入座');
assert(!TV.me); await until(() => hub.data.bglobby[code].c === 2, 3000, '人數'); console.log('  ✓ 兩支手機掃碼進房入座，人數只算手機');
const pres = []; TV.on((w, x) => { if (w === 'pre') pres.push({ n: x.n, k: TV.view.balls.length }); });
[P, Q].forEach(bot); await until(() => TV.view.seats.every(x => x.cards.length && x.ready), 4000, '大家準備好');
await sleep(800); assert.equal(TV.view.phase, 'buy', '大家準備好也不能自動開始'); console.log('  ✓ 大家都按「準備好了」，遊戲不會自動開始');
TV.ctl({ go: true }); await until(() => TV.view.phase === 'play', 4000, '開始搖球'); console.log('  ✓ 主持人按「開始搖獎」才開始搖球');
await until(() => TV.view.phase === 'end', 15000, '有人連線'); assert(TV.view.win.length); await until(() => P.view.balls.join() === TV.view.balls.join() && P.view.phase === 'end', 3000, '手機同步'); console.log('  ✓ 有人賓果，電視和手機看到同一組球、同一個贏家');
assert(TV.view.led && P.view.led, '電視主持時要標記「電視帶頭開獎」');
assert(pres.length >= TV.view.balls.length - 0 && pres.every((p, i) => p.n === TV.view.balls[i] && p.k === i), '每顆球都要先在電視搖（pre），之後才送給手機');
console.log(`  ✓ 電視帶頭開獎：${pres.length} 顆球都是電視先搖、喊號後才送到手機`);
await until(() => TV.view.round === 2, 4000, '下一場'); console.log('  ✓ 手機都按「玩下一場」就自動開下一場');
N.tv.down(true); await until(() => P.isHost || Q.isHost, 5000, '手機接手'); await sleep(600);
const h = P.isHost ? P : Q; assert(!h.view.seats.some(s => s.uid === 'tv')); await until(() => h.view.led === false, 3000, '手機接手後改回手機自己搖'); console.log('  ✓ 電視斷線 → 手機接手繼續（改回手機自己搖球），電視不會被排進座位');
await N.tv.up(); await until(() => TV.view && TV.view.rev === h.view.rev, 5000, '電視回來同步'); await sleep(800); assert(!TV.view.seats.some(s => s.uid === 'tv')); console.log('  ✓ 電視回來後繼續顯示同一個房間，仍然不入座');
assert.deepEqual(denied, []); console.log(`  ✓ 全部 ${ok} 次讀寫都符合正式資料庫規則`);
[TV, P, Q].forEach(r => r.stop()); console.log('電視搖獎機連線測試通過'); process.exit(0);
