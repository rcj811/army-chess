// 測試用的小型 Firebase：網頁跑的是真的 firebase 程式，只有伺服器是假的。
// 會照正式的資料庫規則擋寫入，可以對任何一位玩家切斷、卡住、加延遲，用來測斷線重連。
import http from 'http'; import crypto from 'crypto'; import { createRequire } from 'module'; import { readFileSync } from 'fs'; import { WebSocketServer } from 'ws';
const require = createRequire(import.meta.url), TD = require('targaryen/lib/database'), log = process.env.FF_LOG ? console.log : () => {};
const parts = p => p.split('/').filter(Boolean), at = (o, ks) => ks.reduce((x, k) => (x == null || typeof x !== 'object' ? undefined : x[k]), o), nn = v => (v === undefined ? null : v);
const prune = v => { if (v == null) return null; if (typeof v !== 'object') return v; if (Array.isArray(v)) v = Object.fromEntries(v.map((x, i) => [i, x])); const o = {}; let n = 0; for (const [k, x] of Object.entries(v)) { const y = prune(x); if (y !== null) { o[k] = y; n++; } } return n ? o : null; };
const setAt = (root, ks, v) => { if (!ks.length) return v; const o = root && typeof root === 'object' ? { ...root } : {}, c = setAt(o[ks[0]], ks.slice(1), v); if (c === null) delete o[ks[0]]; else o[ks[0]] = c; return Object.keys(o).length ? o : null; };
// 跟 firebase 一樣的雜湊（交易要用）
const sha1 = s => crypto.createHash('sha1').update(s, 'utf8').digest('base64'), dbl = v => { const b = Buffer.alloc(8); b.writeDoubleBE(v); return b.toString('hex'); }, isInt = k => /^(0|-?[1-9]\d*)$/.test(k) && Math.abs(+k) < 2 ** 31, order = (a, b) => (isInt(a) ? (isInt(b) ? a - b : -1) : isInt(b) ? 1 : a < b ? -1 : a > b ? 1 : 0);
const hash = v => { if (v == null) return ''; if (typeof v !== 'object') return sha1(`${typeof v}:${typeof v === 'number' ? dbl(v) : v}`); const s = Object.keys(v).sort(order).map(k => { const h = hash(v[k]); return h ? `:${k}:${h}` : ''; }).join(''); return s ? sha1(s) : ''; };

export async function fakeFirebase(rulesFile) {
  const rules = TD.ruleset(JSON.parse(readFileSync(rulesFile, 'utf8').replace(/^\s*\/\/.*$/gm, ''))); const F = { data: null, conns: new Set(), denied: [], lag: () => 0, down: new Set(), hole: new Set(), lp: 0, writes: 0 };
  const srv = http.createServer((q, a) => { if (q.url.startsWith('/.lp')) F.lp++; a.writeHead(404); a.end(); }), wss = new WebSocketServer({ server: srv });
  const DB = () => TD.create(rules, F.data, Date.now()), auth = c => (c.uid ? { uid: c.uid, provider: 'anonymous', token: { firebase: { sign_in_provider: 'anonymous' } } } : null);
  const sv = (v, cur) => { if (v && typeof v === 'object') { if ('.sv' in v) return v['.sv'] === 'timestamp' ? Date.now() : (typeof cur === 'number' ? cur : 0) + (v['.sv'].increment || 0); if ('.value' in v) return sv(v['.value'], cur); const o = {}; for (const k in v) o[k] = sv(v[k], cur && typeof cur === 'object' ? cur[k] : undefined); return o; } return v; };
  const window = (v, q) => { if (!q || !q.l || !v || typeof v !== 'object') return nn(v); const ks = Object.keys(v).sort(order), pick = q.vf === 'l' ? ks.slice(0, q.l) : ks.slice(-q.l); return Object.fromEntries(pick.map(k => [k, v[k]])); };
  const send = (c, m) => { const s = JSON.stringify(m), d = F.lag(c.uid); c.outT = Math.max(c.outT || 0, Date.now() + d); setTimeout(() => { if (F.hole.has(c.uid) || c.ws.readyState !== 1) return; c.ws.send(s); }, Math.max(0, c.outT - Date.now())); };
  const notify = w => { for (const c of F.conns) for (const l of c.listens.values()) { const inW = l.ks.every((k, i) => w[i] === k) , under = w.every((k, i) => l.ks[i] === k); if (!inW && !under) continue; if (l.q || !inW) { const v = window(at(F.data, l.ks), l.q), j = JSON.stringify(v); if (l.q && j === l.j) continue; l.j = j; send(c, { t: 'd', d: { a: 'd', b: { p: l.ks.join('/'), d: v, ...(l.t != null ? { t: l.t } : {}) } } }); } else send(c, { t: 'd', d: { a: 'd', b: { p: w.join('/'), d: nn(at(F.data, w)), ...(l.t != null ? { t: l.t } : {}) } } }); } };
  // 寫入：先照規則檢查，全部通過才生效
  const write = (c, p, v, merge) => {
    const ks = parts(p), L = merge ? Object.entries(v).map(([k, x]) => [[...ks, ...parts(k)], prune(sv(x, at(F.data, [...ks, ...parts(k)])))]) : [[ks, prune(sv(v, at(F.data, ks)))]]; F.writes++;
    if (c) { const db = DB().as(auth(c)), r = merge ? db.update('/' + ks.join('/'), Object.fromEntries(Object.keys(v).map((k, i) => [k, L[i][1]]))) : db.write('/' + ks.join('/'), L[0][1]); if (!r.allowed) { F.denied.push(`${c.uid} ${merge ? 'update' : 'set'} ${p} ${JSON.stringify(v).slice(0, 120)}`); return false; } }
    let d = F.data; for (const [k, x] of L) d = setAt(d, k, x); F.data = d; for (const [k] of L) notify(k); return true;
  };
  const drop = c => { if (!F.conns.delete(c)) return; for (const [p, o] of c.od) write(c, p, o.v, o.m); };
  wss.on('connection', ws => {
    const c = { ws, uid: null, listens: new Map(), od: new Map(), buf: null, inT: 0 }; F.conns.add(c); ws.on('close', () => { if (!c.dead) drop(c); }); ws.on('error', () => {});
    send(c, { t: 'c', d: { t: 'h', d: { ts: Date.now(), v: '5', h: `localhost:${srv.address().port}`, s: 's' + Math.random().toString(36).slice(2) } } });
    ws.on('message', raw => { let s = String(raw); if (c.buf) { c.buf.s += s; if (--c.buf.n) return; s = c.buf.s; c.buf = null; } else if (s.length <= 6 && !isNaN(+s)) { if (+s > 1) c.buf = { n: +s, s: '' }; return; }
      if (F.hole.has(c.uid)) return; const m = JSON.parse(s), d = F.lag(c.uid); c.inT = Math.max(c.inT, Date.now() + d); setTimeout(() => { if (F.conns.has(c) && !F.hole.has(c.uid)) handle(c, m); }, Math.max(0, c.inT - Date.now())); });
  });
  function handle(c, m) {
    if (m.t !== 'd') return; const { r, a, b } = m.d, ok = (s = 'ok', d = '') => send(c, { t: 'd', d: { r, b: { s, d } } }); log(c.uid, a, JSON.stringify(b || '').slice(0, 160));
    if (a === 'auth') { const p = JSON.parse(Buffer.from(b.cred.split('.')[1], 'base64url')); c.uid = p.user_id || p.sub; if (F.down.has(c.uid)) { c.ws.terminate(); return; } return ok('ok', { auth: p }); }
    if (a === 'q') { const ks = parts(b.p); if (!DB().as(auth(c)).read('/' + ks.join('/')).allowed) { F.denied.push(`${c.uid} read ${b.p}`); return ok('permission_denied', 'Permission denied'); } const l = { ks, q: b.q, t: b.t }, v = window(at(F.data, ks), b.q); l.j = JSON.stringify(v); c.listens.set(b.p + JSON.stringify(b.q || ''), l); send(c, { t: 'd', d: { a: 'd', b: { p: ks.join('/'), d: v, ...(b.t != null ? { t: b.t } : {}) } } }); return ok('ok', {}); }
    if (a === 'n') { c.listens.delete(b.p + JSON.stringify(b.q || '')); return ok(); }
    if (a === 'g') { const ks = parts(b.p); return DB().as(auth(c)).read('/' + ks.join('/')).allowed ? ok('ok', window(at(F.data, ks), b.q)) : ok('permission_denied', 'Permission denied'); }
    if (a === 'p') { if (b.h != null && b.h !== hash(at(F.data, parts(b.p)))) return ok('datastale', 'Transaction hash does not match'); return write(c, b.p, b.d) ? ok() : ok('permission_denied', 'Permission denied'); }
    if (a === 'm') return write(c, b.p, b.d, true) ? ok() : ok('permission_denied', 'Permission denied');
    if (a === 'o') { c.od.set(b.p, { v: b.d }); return ok(); } if (a === 'om') { c.od.set(b.p, { v: b.d, m: true }); return ok(); } if (a === 'oc') { c.od.delete(b.p); return ok(); }
    ok();
  }
  await new Promise(r => srv.listen(0, r)); const port = srv.address().port; const of = u => [...F.conns].filter(c => c.uid === u);
  Object.assign(F, {
    port, url: `http://localhost:${port}?ns=fake`, close: () => { for (const c of F.conns) c.ws.terminate(); srv.close(); },
    cut: u => { for (const c of of(u)) c.ws.terminate(); },                          // 連線馬上斷掉（伺服器立刻知道）
    freeze: u => { F.hole.add(u); }, thaw: u => { F.hole.delete(u); },               // 訊號不通但連線看起來還在
    expire: u => { for (const c of of(u)) { drop(c); c.dead = true; setTimeout(() => c.ws.terminate(), 0); } }, // 伺服器等太久放棄
    get: p => nn(at(F.data, parts(p))),
  }); return F;
}
// 讓網頁連到假伺服器：設定檔、訪客登入都換掉。每個 context 是一位固定身分的玩家
let n = 0; const b64 = o => Buffer.from(JSON.stringify(o)).toString('base64url');
export async function attach(ctx, F, uid = 'user' + String(++n).padStart(3, '0')) {
  const tok = () => { const t = Math.floor(Date.now() / 1000); return `${b64({ alg: 'none', typ: 'JWT' })}.${b64({ iss: 'x', aud: 'fake', auth_time: t, user_id: uid, sub: uid, iat: t, exp: t + 3600, provider_id: 'anonymous', firebase: { identities: {}, sign_in_provider: 'anonymous' } })}.x`; }, J = (r, o) => r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(o) });
  await ctx.route('**/__/firebase/init.json', r => J(r, { apiKey: 'fake', projectId: 'fake', authDomain: 'localhost', databaseURL: F.url, appId: '1:1:web:1' }));
  await ctx.route('https://identitytoolkit.googleapis.com/**', r => (/accounts:signUp/.test(r.request().url()) ? J(r, { kind: 'x', idToken: tok(), refreshToken: 'r', expiresIn: '3600', localId: uid }) : J(r, { users: [{ localId: uid, lastLoginAt: '1', createdAt: '1', lastRefreshAt: new Date().toISOString() }] })));
  await ctx.route('https://securetoken.googleapis.com/**', r => J(r, { access_token: tok(), id_token: tok(), refresh_token: 'r', expires_in: '3600', token_type: 'Bearer', user_id: uid, project_id: 'fake' })); return uid;
}
