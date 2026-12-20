// 找不同分享道具券：資料庫規則＋大廳處理流程
import fs from 'fs';
import targaryen from 'targaryen';
import { processRef } from '../../portal/club-ref.js';
let fail = 0; const ok = (c, m) => { if (!c) { fail++; console.error('✗', m); } };
const rules = JSON.parse(fs.readFileSync(new URL('../../database.rules.json', import.meta.url), 'utf8'));
const G = { firebase: { sign_in_provider: 'google.com' } };
const as = (data, uid, token = G) => targaryen.database(rules, data, Date.now()).as(uid ? { uid, token } : null);
const add = (sid, k, fid) => ({ [`f/${fid}`]: { s: sid, k, t: Date.now() }, [`s/${sid}/${k}`]: fid });
const empty = {};
ok(as(empty, 'f1').update('/spotref/me', add('Abc12345', '0', 'f1')).allowed, '朋友登入可以幫分享人加一張');
ok(!as(empty, 'me').update('/spotref/me', add('Abc12345', '0', 'me')).allowed, '自己不能幫自己加');
ok(!as(empty, 'f1').update('/spotref/me', add('Abc12345', '0', 'f2')).allowed, '不能冒名別的朋友');
ok(!as(empty, 'f1').update('/spotref/me', add('Abc12345', '3', 'f1')).allowed, '同一次分享只有 3 個位置');
ok(!as(empty, 'f1', { firebase: { sign_in_provider: 'anonymous' } }).update('/spotref/me', add('Abc12345', '0', 'f1')).allowed, '訪客身分不算');
ok(!as(empty, 'f1').write('/spotref/me/f/f1', { s: 'Abc12345', k: '0', t: Date.now() }).allowed, '只寫朋友名單、不佔位置不行');
const one = { spotref: { me: { f: { f1: { s: 'Abc12345', k: '0', t: 1 } }, s: { Abc12345: { 0: 'f1' } } } } };
ok(!as(one, 'f2').update('/spotref/me', add('Abc12345', '0', 'f2')).allowed, '位置被用了不能搶');
ok(as(one, 'f2').update('/spotref/me', add('Abc12345', '1', 'f2')).allowed, '下一個位置可以');
ok(!as(one, 'f1').update('/spotref/me', add('Xyz98765', '0', 'f1')).allowed, '同一位朋友換一次分享也只算一次');
ok(as(one, 'me').read('/spotref/me').allowed && !as(one, 'f1').read('/spotref/me').allowed, '只有分享人看得到自己的朋友名單');
ok(as({}, 'me').write('/spotuse/me', 1).allowed && !as({ spotuse: { me: 3 } }, 'me').write('/spotuse/me', 2).allowed, '用掉的張數只能變多');
ok(!as({}, 'f1').write('/spotuse/me', 1).allowed, '不能改別人的張數');

// 大廳流程（用記憶體假資料庫模擬規則：位置有人就丟錯）
global.localStorage = { m: {}, getItem(k) { return this.m[k] ?? null; }, setItem(k, v) { this.m[k] = String(v); }, removeItem(k) { delete this.m[k]; } };
function memIO() {
  const db = {}; const at = p => p.split('/').reduce((x, k) => (x == null ? undefined : x[k]), db);
  const put = (p, v) => { const ks = p.split('/'); let x = db; ks.slice(0, -1).forEach(k => { x = x[k] = x[k] || {}; }); x[ks.at(-1)] = v; };
  return { db, local: false, get: async p => at(p) ?? null, update: async (base, v) => {
    const [fk] = Object.keys(v).filter(k => k.startsWith('f/')), [sk] = Object.keys(v).filter(k => k.startsWith('s/'));
    if (at(`${base}/${fk}`) || at(`${base}/${sk}`)) throw new Error('PERMISSION_DENIED');
    for (const [k, x] of Object.entries(v)) put(`${base}/${k}`, x);
  } };
}
const io = memIO();
const visit = async uid => { localStorage.setItem('club_ref', JSON.stringify({ ref: 'refUid1', sid: 'Abc12345', t: Date.now() })); return processRef(io, { uid }); };
ok(/道具券/.test(await visit('a')) && /道具券/.test(await visit('b')) && /道具券/.test(await visit('c')), '一次分享：前 3 位朋友都算');
ok((await visit('d')) === '', '第 4 位不算');
ok((await visit('a')) === '' && Object.keys(io.db.spotref.refUid1.f).length === 3, '同一位朋友不會重複算');
ok((await visit('refUid1')) === '', '自己點自己的連結不算');
ok((await processRef(io, { uid: 'e' })) === '', '沒有分享連結就什麼都不做');
if (fail) { console.error(fail + ' 項失敗'); process.exit(1); }
console.log('找不同分享道具券測試通過');
