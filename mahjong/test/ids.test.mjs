// 畫面元素不可同名：同名會套到別人的樣式（曾經讓「看牌桌」按鈕變成全螢幕黑幕，蓋住「下一局」）
import assert from 'assert'; import fs from 'fs';
const r = f => fs.readFileSync(new URL(f, import.meta.url), 'utf8'), ids = t => [...t.matchAll(/\bid="(\w+)"/g)].map(m => m[1]);
const fixed = ids(r('../public/index.html')), dyn = ids(r('../src/main.js'));
assert.equal(new Set(fixed).size, fixed.length, 'index.html 有重複的 id'); assert.deepEqual(dyn.filter(d => fixed.includes(d)), [], '動態元素和固定元素同名');
console.log('麻將畫面元素名稱檢查通過');
