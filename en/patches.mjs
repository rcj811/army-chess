// 英文站和中文站「行為」不同的地方。每一條：[檔案, 找什麼, 換成什麼]。
// 找不到要改的地方時建置會失敗（代表中文版程式改過了，這裡要跟著檢查）。
export const SITE = 'https://plankade.web.app/';
export const PATCHES = [
  // 訪客免登入：沒登入就自動給一個匿名身分（只認得這台裝置，用來保留座位）
  ['src/net.js', '  return a.currentUser;\n}', '  if (a.currentUser) return a.currentUser;\n  guestP = guestP || auth.signInAnonymously(a).then(r => r.user);\n  try { return await guestP; } finally { guestP = null; }\n}\nlet guestP = null;   // 好幾個地方同時要身分時共用同一次，不然會拿到不同的訪客'],
  ['wild/src/main.js', 'if (u && !u.isAnonymous) return true; if (!ask) return false;', 'if (u) return true; if (!ask) return false;'],
  ['bingo/src/main.js', 'if (u && !u.isAnonymous) return true; if (!ask) return false;', 'if (u) return true; if (!ask) return false;'],
  ['shared/club-gate-game.js', "if (!u || u.isAnonymous) { if (sameSite() && location.hash !== '#auto') toLobby(); return null; }", 'if (!u) return null;'],
  ['shared/club-gate-game.js', "name: x.u.displayName || (x.u.email || '').split('@')[0] || '玩家'", 'name: guestName()'],
  ['shared/club-gate-game.js', "const LOCAL = typeof", "import { guestName } from '../en/src/guest.js';\nconst LOCAL = typeof"],
  // 直接開遊戲網址也可以玩，不送回大廳
  ['portal/club-entry.js', 'export function checkEntry() {\n', 'export function checkEntry() {\n  return true;\n'],
  // 暱稱：過濾不雅字
  ['wild/src/main.js', ".slice(0, 12); store.set('nick', nick);", ".slice(0, 12); nick = cleanName(nick); store.set('nick', nick);"],
  ['wild/src/main.js', "import { joinClub }", "import { cleanName, trackLive } from '../../en/src/guest.js';\nimport { joinClub }"],
  ['mahjong/src/room.js', 'name: this.me.name, z: this.me.z', 'name: cleanName(this.me.name), z: this.me.z'],
  ['mahjong/src/room.js', "import { Host } from './host.js';", "import { Host } from './host.js';\nimport { cleanName } from '../../en/src/guest.js';"],
  ['src/net.js', 'await t.set(me, { name: this.name,', 'await t.set(me, { name: (this.name = cleanName(this.name)),'],
  ['src/net.js', "import { blockInApp", "import { cleanName } from '../en/src/guest.js';\nimport { blockInApp"],
  // 語音：英文報號
  ['bingo/src/audio.js', "u.lang = 'zh-TW'; u.voice = v.find(x => /zh[-_]TW/i.test(x.lang)) || v.find(x => /^zh/i.test(x.lang)) || null;", "u.lang = 'en-US'; u.voice = v.find(x => /en[-_]US/i.test(x.lang)) || v.find(x => /^en/i.test(x.lang)) || null;"],
  ['bingo/src/fortune.js', "[...'恭喜發財']", "[...'LUCK']"],
  ['bingo/src/fortune.js', "const KAI = '", "const KAI = 'Bowlby, "],
  // 標題
  ['wild/src/main.js', '<h1 aria-label="變色大戰"><span>變</span><span>色</span><span>大</span><span>戰</span></h1>', '<h1 aria-label="Hue Hustle"><span>HUE</span><span>HUSTLE</span></h1>'],
  // 水墨牌面：毛筆國字改成毛筆數字和符號
  ['wild/src/faces.js', "if (k === W4) two('加', '四'); else two('變', '色'); }", "text(g, k === W4 ? '+4' : 'W', X, Y, k === W4 ? 124 : 150, BRUSH, INK); }"],
  ['wild/src/faces.js', "if (v === D2) two('加', '二'); else text(g, v === SKIP ? '止' : v === REV ? '回' : '零一二三四五六七八九'[v], X, Y, 154, BRUSH, INK); }", "if (v === SKIP || v === REV) { g.save(); g.lineWidth = 17; g.lineCap = 'round'; g.strokeStyle = INK; g.beginPath(); if (v === SKIP) { g.arc(X, Y, 52, 0.2, TAU + 0.05); g.moveTo(X - 34, Y - 36); g.lineTo(X + 36, Y + 38); } else { g.moveTo(X - 50, Y - 24); g.lineTo(X + 44, Y - 24); g.lineTo(X + 14, Y - 54); g.moveTo(X + 50, Y + 26); g.lineTo(X - 44, Y + 26); g.lineTo(X - 14, Y + 56); } g.stroke(); g.restore(); } else text(g, v === D2 ? '+2' : String(v), X, Y, v === D2 ? 124 : 154, BRUSH, INK); }"],
  ['wild/src/faces.js', "['WBrush', '零加變']", "['WBrush', '0+W']"],
  ['wild/src/faces.js', "['WDela', '0變']", "['WDela', '0+W']"],
];
// 方塊背景：用這款遊戲自己的五格方塊（不用四格方塊）
PATCHES.push(['blocks/src/bg.js', /const TETRO = \[[\s\S]*?\n\];/, `const TETRO = [
  { c: '#3ee6ff', s: [[0, 0], [2, 0], [0, 1], [1, 1], [2, 1]] },
  { c: '#ffd02a', s: [[0, 0], [1, 0], [0, 1], [1, 1], [0, 2]] },
  { c: '#b05cff', s: [[1, 0], [0, 1], [1, 1], [2, 1], [1, 2]] },
  { c: '#2fd36b', s: [[0, 0], [0, 1], [1, 1], [1, 2], [2, 2]] },
  { c: '#ff4d5e', s: [[0, 0], [0, 1], [0, 2], [1, 2], [2, 2]] },
  { c: '#3d8bff', s: [[0, 0], [1, 0], [2, 0], [1, 1], [1, 2]] },
  { c: '#ff9a1f', s: [[1, 0], [2, 0], [0, 1], [1, 1], [1, 2]] },
];`]);
// 各頁的 HTML 共同改法
export const htmlEn = h => h.replace('<html lang="zh-Hant">', '<html lang="en">').replaceAll('Noto+Sans+TC', 'Noto+Sans').replace(/<link[^>]*gmserif[^>]*>\n?/, '');
export const CSS_EXTRA = {
  wild: `
:root{--h:Bungee,Figtree,sans-serif}
.hero h1{gap:10px;flex-wrap:wrap;font-size:clamp(38px,6.6vw,78px)}.hero h1 span{width:auto;height:auto;padding:.12em .3em .2em}
.hero p{max-width:26em}
`,
  bingo: '\nh1,h2{font-family:Bungee,Figtree,sans-serif}.hero h1{font-size:clamp(34px,5.4vw,76px);line-height:.98}\n',
  gomoku: `
:root{--serif:Bungee,Figtree,sans-serif}
.brand,.card h2,.card h2.big,.result h2{font-weight:400;letter-spacing:0}.brand{font-size:36px}.card h2.big{font-size:36px}
.row>span{width:64px}.row+.note{padding-left:76px}
@media (max-aspect-ratio:1/1){.brand{font-size:24px}.plate .sub{font-size:12px;white-space:nowrap}.tools button{font-size:12px}}
@media (max-width:480px){.row>span{width:60px}.row+.note{padding-left:72px}.card h2{font-size:24px}.seg{gap:0}}
@media (min-aspect-ratio:1/1) and (max-height:560px){.brand{font-size:24px}.plate .sub{font-size:12px;white-space:nowrap}}
`,
  blocks: '\n.neon{font-family:Bungee,Figtree,sans-serif;font-weight:400;letter-spacing:1px}\n',
};

// 分享卡：LINE、Threads 換成國外常用的 WhatsApp、Reddit；連結直接到那款遊戲
PATCHES.push(
  ['blocks/src/main.js', 'SETUPS[4].names[c - 1].slice(0, 1)', 'SETUPS[4].names[c - 1]'],
  ['portal/club-share.js', /const u = new URL\(LOBBY\);\n[\s\S]*?return u\.toString\(\);/, 'return location.origin + next;'],
  ['portal/club-share.js', /<a class="csh-line"[^\n]*/, '<a class="csh-line" data-a="whatsapp" href="https://wa.me/?text=${encodeURIComponent(text + \'\\n\' + url)}" target="_blank" rel="noopener">WhatsApp</a>'],
  ['portal/club-share.js', /<a class="csh-th"[^\n]*/, '<a class="csh-th" data-a="reddit" href="https://www.reddit.com/submit?url=${encodeURIComponent(url)}&title=${encodeURIComponent(text.split(\'\\n\')[0])}" target="_blank" rel="noopener">Reddit</a>'],
);
// 房間程式預設帶麻將的主持人，英文站沒有麻將，拿掉（變色大戰有自己的主持人）
PATCHES.push(['mahjong/src/host.js', /[\s\S]*/, 'export class Host {}']);
PATCHES.push(['portal/club-track.js', '/登入/.test(', '/reload/.test(']);
PATCHES.push(['wild/src/main.js', '/^[紅黃綠藍]/', '/^(Red|Yellow|Green|Blue) /']);
PATCHES.push(['blocks/src/main.js', "let nick = store.get('nick', '');", "let nick = store.get('nick', '') || guestName();"]);
PATCHES.push(['blocks/src/main.js', 'import { joinClub }', "import { guestName } from '../../en/src/guest.js';\nimport { joinClub }"]);
// 訪客自動登入：載入時顯示「找房間中」，不要閃一下 Google 登入鈕
PATCHES.push(['bingo/src/main.js', '`<p>登入後就能看到開著的房間。</p><button class="btn sm" data-a="login" type="button">用 Google 登入</button>`', "'<p>找房間中…</p>'"]);
PATCHES.push(['src/net.js', 'const user = a.currentUser || (await auth.signInAnonymously(a)).user;', 'const user = await currentUser();']);
// 大廳的「回到遊戲」：三款移植的遊戲也記住目前的房間
for (const g of ['wild', 'bingo']) PATCHES.push([`${g}/src/main.js`, "addEventListener('pagehide', () => { if (room) room.bye(); });", `trackLive('${g}', () => room && !(typeof solo === 'boolean' && solo) && room.code); addEventListener('pagehide', () => { if (room) room.bye(); });`]);
PATCHES.push(['shared/online.js', "import { checkEntry } from", "import { trackLive } from '../en/src/guest.js';\nimport { checkEntry } from"], ['shared/online.js', "  // 關掉頁面時馬上標成離線", "  trackLive(o.game, () => room && room.code);\n  // 關掉頁面時馬上標成離線"]);
PATCHES.push(['bingo/src/main.js', /^import /m, "import { trackLive } from '../../en/src/guest.js';\nimport "]);
// 五子棋：訪客暱稱、五子棋的標題字型換成英文站的 Bungee
PATCHES.push(['gomoku/src/main.js', "let nick = store.get('nick', '');", "let nick = store.get('nick', '') || guestName();"]);
PATCHES.push(['gomoku/src/main.js', 'import { joinClub }', "import { guestName } from '../../en/src/guest.js';\nimport { joinClub }"]);
