// 訪客（匿名）登入只能用在夜市賓果（電視搖獎機）：其他遊戲的資料一律要 Google 帳號
import assert from 'assert'; import fs from 'fs'; import targaryen from 'targaryen';
const rules = JSON.parse(fs.readFileSync(new URL('../../database.rules.json', import.meta.url), 'utf8'));
const as = p => targaryen.database(rules, { lobby: {}, mjlobby: {}, bglobby: {}, config: { maxOnline: 50 } }, Date.now()).as({ uid: 'u1', token: { firebase: { sign_in_provider: p } } });
const anon = as('anonymous'), goog = as('google.com');
const now = Date.now();
const room = { h: 'u1', t: now, c: 0, n: 4, name: '電視搖獎機', hide: true };
assert(anon.read('/bglobby').allowed, '訪客要能看賓果房間列表');
assert(anon.read('/bglobby/000000').allowed, '電視連線前的檢查路徑，訪客要讀得到');
assert(!anon.read('/lobby/000000').allowed, '訪客讀不到陸軍棋的 lobby（電視不能用這個路徑檢查）');
const w = anon.write('/bglobby/123456', room); console.log('  訪客開賓果房：', w.allowed ? '可以' : '不行（' + (w.info || '').split('\n')[0] + '）');
for (const p of ['/lobby', '/mjlobby', '/config', '/presence', '/users/u1']) { assert(!anon.read(p).allowed, '訪客不該讀得到 ' + p); assert(goog.read(p).allowed || p === '/users/u1' ? true : false, 'Google 帳號要讀得到 ' + p); }
assert(goog.read('/users/u1').allowed, 'Google 帳號要讀得到自己的資料');
assert(!anon.write('/presence/u1/c1', now).allowed, '訪客不該算進線上人數');
assert(goog.write('/presence/u1/c1', now).allowed, 'Google 帳號要能登記上線');
console.log('  ✓ 訪客只能碰賓果；陸軍棋、麻將、大廳、會員資料都要 Google 帳號');
console.log('訪客權限測試通過');
