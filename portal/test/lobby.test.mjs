// 後台調整大廳排序、隱藏遊戲
import assert from 'assert';
import { arrange, arrangeAll } from '../lobby-config.js';
import { GAMES } from '../games.js';
const G = [{ id: 'a' }, { id: 'b' }, { id: 'c' }, { id: 'd' }], ids = l => l.map(g => g.id).join('');
assert.equal(ids(arrange(G, null)), 'abcd', '沒設定就照 games.js');
assert.equal(ids(arrange(G, '壞掉的設定')), 'abcd', '設定壞掉也照 games.js');
assert.equal(ids(arrange(G, JSON.stringify({ order: ['c', 'a', 'b', 'd'], hidden: ['b'] }))), 'cad', '照順序、隱藏的不顯示');
assert.equal(ids(arrange(G, JSON.stringify({ order: ['c', 'a'], hidden: [] }))), 'bdca', '還沒排過的新遊戲放最前面');
assert.equal(ids(arrangeAll(G, JSON.stringify({ order: ['c', 'a', 'b', 'd'], hidden: ['a'] })).map(x => x.g)), 'cbda', '後台清單：顯示的在前、隱藏的在後');
assert(arrangeAll(G, JSON.stringify({ order: ['c', 'a', 'b', 'd'], hidden: ['a'] })).find(x => x.g.id === 'a').hidden);
assert(GAMES.some(g => g.id === 'bigtwo') && GAMES.some(g => g.id === 'doudizhu'), '大廳有大老二和鬥地主');
console.log('大廳排序測試通過');
