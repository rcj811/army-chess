// 建置英文站 Plankade（輸出到 dist-en/）：node en/build.mjs
// 遊戲程式和中文站共用同一份，建置時換成英文；有漏翻就失敗並列出來。
import * as esbuild from 'esbuild';
import { cpSync, mkdirSync, rmSync, readFileSync, writeFileSync, existsSync, readdirSync } from 'fs';
import { execSync } from 'child_process';
import { createHash } from 'crypto';
import { i18nPlugin, translateText, loadDict, CJK } from './i18n.mjs';
import { PATCHES, SITE, htmlEn, CSS_EXTRA } from './patches.mjs';
const OUT = 'dist-en', sh = c => { try { return execSync(c, { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim(); } catch { return ''; } };
const VERSION = `v1.0.${sh('git rev-list --count HEAD') || 0}-${(process.env.GITHUB_SHA || sh('git rev-parse HEAD') || 'local').slice(0, 7)}`;
const hash = s => createHash('sha1').update(s).digest('hex').slice(0, 8);
const dict = loadDict(), miss = [], used = new Set(), plugins = [i18nPlugin(dict, miss, PATCHES, used, SITE)];
rmSync(OUT, { recursive: true, force: true }); mkdirSync(OUT);

const LINK = '<link rel="preload" href="/fonts/figtree.woff2" as="font" type="font/woff2" crossorigin>';
const FACE = '@font-face{font-family:Figtree;src:url(/fonts/figtree.woff2) format("woff2");font-weight:300 900;font-display:swap}\n@font-face{font-family:Bungee;src:url(/fonts/bungee.woff2) format("woff2");font-display:swap}\n';
async function game(id, { worker } = {}) {
  const dir = `${OUT}/${id}`;
  cpSync(`${id}/public`, dir, { recursive: true });
  if (existsSync(`en/assets/${id}`)) cpSync(`en/assets/${id}`, dir, { recursive: true });
  const base = { bundle: true, format: 'esm', outdir: dir, minify: true, target: ['es2020'], legalComments: 'none', metafile: true, plugins };
  let W = '';
  if (worker) {
    const w = await esbuild.build({ ...base, entryPoints: { aiworker: `${id}/src/aiworker.js` }, entryNames: 'chunks/[name]-[hash]' });
    W = Object.keys(w.metafile.outputs)[0].replace(dir + '/', '');
  }
  const r = await esbuild.build({ ...base, define: { __VERSION__: JSON.stringify(VERSION), __AIWORKER__: JSON.stringify(W) }, entryPoints: { app: `${id}/src/main.js` }, splitting: true, chunkNames: 'chunks/[name]-[hash]', entryNames: '[name]-[hash]' });
  const app = Object.keys(r.metafile.outputs).find(f => /\/app-[A-Z0-9]+\.js$/.test(f)).replace(dir + '/', '');
  const css = FACE + translateText(readFileSync(`${dir}/style.css`, 'utf8').replace(/\/\*[\s\S]*?\*\//g, ''), `${id}/public/style.css`, dict, miss).replaceAll('Noto Sans TC', 'Figtree') + CSS_EXTRA[id];
  writeFileSync(`${dir}/style.css`, css);
  let html = translateText(readFileSync(`${dir}/index.html`, 'utf8'), `${id}/public/index.html`, dict, miss);
  html = htmlEn(html).replace(/<link[^>]*fonts\.(googleapis|gstatic)\.com[^>]*>\n?/g, '').replace('src="app.js"', `src="${app}"`).replace('href="style.css"', `href="style.css?v=${hash(css)}"`);
  if (!html.includes('rel="icon"')) html = html.replace('</head>', '<link rel="icon" href="/img/icon.svg" type="image/svg+xml">\n</head>');
  const T = html.match(/<title>(.*?)<\/title>/)[1], D = html.match(/name="description" content="([^"]*)"/)[1];
  html = html.replace('</head>', `${LINK}
<link rel="canonical" href="${SITE}${id}/">
<meta property="og:title" content="${T}"><meta property="og:description" content="${D}"><meta property="og:type" content="website"><meta property="og:url" content="${SITE}${id}/"><meta property="og:image" content="${SITE}img/${id}.webp"><meta name="twitter:card" content="summary_large_image">
<meta name="app-version" content="${VERSION}">\n</head>`);
  writeFileSync(`${dir}/index.html`, html);
  if (id === 'gomoku') rmSync(`${dir}/fonts`, { recursive: true });
  if (id === 'bingo') { rmSync(`${dir}/tv.html`); rmSync(`${dir}/tv.css`); }
  console.log(id, app);
}
await game('blocks', { worker: true }); await game('wild'); await game('bingo'); await game('gomoku', { worker: true });
// 直接用英文寫的遊戲：en/games/<代號>/{main.js,style.css}，共用 en/games/kit
const NEW = {
  chess: ['Driftwood Chess: Free Online Chess', 'Play chess with a friend by sharing one link, or take on a bot at three levels. Free, no sign-up, no ratings.'],
  fleet: ['Foghorn Fleet: Sea Battle Online', 'Hide five warships and sink your rival first. Play a friend with one link or battle a bot. Free, no sign-up.'],
  dice: ['Dockside Dice: Free Five-Dice Game', 'Five dice, three rolls and thirteen lines to fill. Play solo, with bots or with up to 6 friends. Free, no sign-up.'],
  bridge: ['Lantern Bridge: Free Contract Bridge', 'Contract bridge for 1 to 4 players. Bots take the empty seats and can explain every bid. Free, no sign-up.'],
  four: ['Four Afloat: Online Four in a Row', 'Let your buoys float up and line up four to win. Play a friend with one link or take on a bot. Free, no sign-up.'],
  sketch: ['Sketch Shanty: Draw and Guess Online', 'Draw a word while your friends race to guess it. 2 to 8 players, free in your browser, no sign-up.'],
  smugglers: ['Word Smugglers: Team Word Game', 'Two crews, 25 crates and one-word signals. A free team word game for 4 to 10 friends. No sign-up.'],
};
async function newGame(id) {
  const dir = `${OUT}/${id}`, [T, D] = NEW[id]; mkdirSync(dir); if (existsSync(`en/assets/${id}`)) cpSync(`en/assets/${id}`, dir, { recursive: true });
  let worker = '';
  if (existsSync(`en/games/${id}/worker.js`)) { const w = await esbuild.build({ bundle: true, format: 'iife', outdir: dir, minify: true, target: ['es2020'], legalComments: 'none', metafile: true, plugins, entryPoints: [`en/games/${id}/worker.js`], define: { __WORKER__: '""' }, entryNames: '[name]-[hash]' }); worker = Object.keys(w.metafile.outputs)[0].split('/').pop(); }
  const r = await esbuild.build({ bundle: true, format: 'esm', outdir: dir, minify: true, target: ['es2020'], legalComments: 'none', metafile: true, plugins, loader: { '.bin': 'binary' }, define: { __VERSION__: JSON.stringify(VERSION), __WORKER__: JSON.stringify(worker) }, entryPoints: { app: `en/games/${id}/main.js` }, splitting: true, chunkNames: 'chunks/[name]-[hash]', entryNames: '[name]-[hash]' });
  const app = Object.keys(r.metafile.outputs).find(f => /\/app-[A-Z0-9]+\.js$/.test(f)).replace(dir + '/', ''), css = readFileSync('en/games/kit/style.css', 'utf8') + readFileSync(`en/games/${id}/style.css`, 'utf8');
  writeFileSync(`${dir}/style.css`, css);
  writeFileSync(`${dir}/index.html`, `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>${T} | Plankade</title><meta name="description" content="${D}"><meta name="theme-color" content="#14222e">
${LINK}<link rel="icon" href="/img/icon.svg" type="image/svg+xml"><link rel="stylesheet" href="style.css?v=${hash(css)}">
<link rel="canonical" href="${SITE}${id}/"><meta property="og:title" content="${T}"><meta property="og:description" content="${D}"><meta property="og:type" content="website"><meta property="og:url" content="${SITE}${id}/"><meta property="og:image" content="${SITE}img/${id}.webp"><meta name="twitter:card" content="summary_large_image"><meta name="app-version" content="${VERSION}">
</head><body><noscript>Turn on JavaScript to play.</noscript><script type="module" src="${app}"></script></body></html>`);
  console.log(id, app);
}
for (const id of Object.keys(NEW)) await newGame(id);

// 大廳
cpSync('en/lobby', OUT, { recursive: true });
const lj = await esbuild.build({ entryPoints: ['en/lobby/app.js'], bundle: true, format: 'esm', minify: true, target: ['es2020'], write: false, define: { __VERSION__: JSON.stringify(VERSION) } });
const code = lj.outputFiles[0].text, lcss = readFileSync('en/lobby/style.css', 'utf8');
rmSync(`${OUT}/app.js`); rmSync(`${OUT}/games.js`); writeFileSync(`${OUT}/app-${hash(code)}.js`, code);
for (const f of ['index.html', 'privacy.html', '404.html']) writeFileSync(`${OUT}/${f}`, readFileSync(`en/lobby/${f}`, 'utf8').replace('src="/app.js"', `src="/app-${hash(code)}.js"`).replace('href="/style.css"', `href="/style.css?v=${hash(lcss)}"`).replace('</head>', `<meta name="app-version" content="${VERSION}">\n</head>`));
writeFileSync(`${OUT}/version.txt`, VERSION + '\n');
writeFileSync(`${OUT}/robots.txt`, `User-agent: *\nAllow: /\nSitemap: ${SITE}sitemap.xml\n`);
writeFileSync(`${OUT}/sitemap.xml`, `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${['', 'sketch/', 'chess/', 'wild/', 'bingo/', 'fleet/', 'gomoku/', 'four/', 'dice/', 'bridge/', 'blocks/', 'smugglers/', 'privacy.html'].map(p => `<url><loc>${SITE}${p}</loc></url>`).join('')}</urlset>\n`);

// 後台（給站長看的，維持中文）：https://plankade.web.app/admin/
cpSync('portal/admin', `${OUT}/admin`, { recursive: true });
for (const f of ['auth.js', 'inapp.js', 'club-track.js', 'club-gate.js']) cpSync(`portal/${f}`, `${OUT}/${f}`);
// 英文站沒有大富翁：登入時不要連到大富翁的專案，給一個什麼都不做的版本
writeFileSync(`${OUT}/mono.js`, "export const FB = 'https://www.gstatic.com/firebasejs/10.12.5/', MONO_APP = 'monopoly', MONO_CFG = {};\nexport const monoAuth = async () => null, monoOk = () => true, monoWithCredential = async () => false, monoPopup = async () => false, monoSignOut = async () => {};\n");
writeFileSync(`${OUT}/admin/index.html`, readFileSync(`${OUT}/admin/index.html`, 'utf8').replaceAll('桌遊俱樂部', 'Plankade'));

{ // 英文大廳沒有登入按鈕，後台自己放一個；也不連大富翁
  const f = `${OUT}/admin/admin.js`; let s = readFileSync(f, 'utf8');
  for (const [a, z] of [
    ["import { initAuth, clubIO, isLocal }", "import { initAuth, clubIO, isLocal, signIn }"],
    ["'<div class=\"card\">請先到 <a href=\"../\">桌遊俱樂部大廳</a> 用 Google 登入，再回到這一頁。</div>'; return; }", "'<div class=\"card\"><p>站長請用 Google 登入。</p><button class=\"btn\" id=\"ownerIn\" type=\"button\">用 Google 登入</button><p class=\"err\" id=\"ownerErr\"></p></div>'; $('ownerIn').onclick = () => signIn().then(() => location.reload()).catch(e => { $('ownerErr').textContent = e.message || e; }); return; }"],
    ["async function monoConnect(interactive) {", "async function monoConnect(interactive) {\n  return { state: 'local' };"],
  ]) { if (!s.includes(a)) throw new Error('後台修改點找不到了：' + a.slice(0, 60)); s = s.replace(a, () => z); }
  // 大廳排列：清單換成英文站自己的遊戲，旁邊附中文名
  cpSync('portal/lobby-config.js', `${OUT}/admin/lobby-config.js`); s = s.replace("'../lobby-config.js'", "'./lobby-config.js'").replace("'../games.js'", "'./games.js'");
  const { GAMES } = await import('./lobby/games.js'), { GAME_NAMES } = await import('../portal/club-track.js');
  writeFileSync(`${OUT}/admin/games.js`, `export const GAMES = ${JSON.stringify(GAMES.map(g => ({ id: g.id, name: g.name, sub: GAME_NAMES[g.id] || '', img: `img/${g.id}.webp` })))};\n`);
  writeFileSync(f, s.replaceAll('桌遊俱樂部', 'Plankade').replaceAll('rcj-boardgame-club.web.app', 'plankade.web.app'));
  // 中文後台多引用了新檔案、這裡忘了搬的話，頁面會永遠停在「讀取中」：在這裡就擋下來
  await esbuild.build({ entryPoints: [f, `${OUT}/owner.js`].filter(x => existsSync(x)), bundle: true, write: false, outdir: 'x', format: 'esm', external: ['https://*'], logLevel: 'error',
    plugins: [{ name: 'root', setup(b) { b.onResolve({ filter: /^\// }, a => (a.kind === 'entry-point' ? null : { path: `${process.cwd()}/${OUT}${a.path}` })); } }] });
}

// Firebase 設定與資料庫規則：英文站是獨立的 Firebase 專案，訪客（匿名）也能進房間
const rules = JSON.parse(readFileSync('database.rules.json', 'utf8').replaceAll("(auth != null && auth.token.firebase.sign_in_provider !== 'anonymous')", 'auth != null')).rules;
for (const k of ['spotref', 'spotuse']) delete rules[k];   // users 要留著：後台會讀
rules.config.lobby['.read'] = true; // 大廳排列：訪客沒有登入，直接用網址讀（內容只有遊戲代號）
for (const k of ['games', 'feedback']) for (const p of ['.write']) rules[k].$id[p] = rules[k].$id[p].replace(" && auth.token.firebase.sign_in_provider === 'google.com'", '');
// 你畫我猜的即時筆跡：只有主持人指定的那個人（pen）可以畫，畫過的不能改；主持人負責清掉
{ const H = "auth != null && root.child('mj').child($code).child($key).child('meta/hostUid').val() === auth.uid", k = rules.mj.$code.$key;
  k.pen = { '.write': H, '.validate': 'newData.isString()' };
  k.ink = { $pic: { '.read': 'auth != null', '.write': `${H} && !newData.exists()`, $op: { '.write': "auth != null && !data.exists() && newData.exists() && root.child('mj').child($code).child($key).child('pen').val() === auth.uid", '.validate': "newData.child('d').isString() && newData.child('d').val().length <= 6000" } } }; }
mkdirSync('dist-en-cfg', { recursive: true });
writeFileSync('dist-en-cfg/database.rules.json', JSON.stringify({ rules }, null, 2));
const cache = (source, v) => ({ source, headers: [{ key: 'Cache-Control', value: v }] });
writeFileSync('firebase.en.json', JSON.stringify({
  hosting: { public: 'dist-en', ignore: ['**/.DS_Store'], headers: [cache('**', 'no-cache'), cache('**/chunks/**', 'public, max-age=31536000, immutable'), cache('**/app-*.js', 'public, max-age=31536000, immutable'), cache('**/*.@(woff2|webp|mp3)', 'public, max-age=86400')] },
  database: { rules: 'dist-en-cfg/database.rules.json' },
}, null, 2));

// ---- 檢查 ----
let bad = false;
if (miss.length) { bad = true; console.error('\n漏翻，請補到 en/dict.json：'); for (const m of new Map(miss.map(m => [m.file + m.key, m])).values()) console.error(` ${m.file}\t${m.key}${m.ex.length ? '\t⟸ ' + m.ex.join(' ¦ ').slice(0, 160) : ''}`); }
PATCHES.forEach((p, i) => { if (!used.has(i)) { bad = true; console.error('沒有用到的修改點：', p[0], String(p[1]).slice(0, 60)); } });
const walk = d => readdirSync(d, { withFileTypes: true }).flatMap(e => (e.isDirectory() ? walk(`${d}/${e.name}`) : `${d}/${e.name}`));
const OWNER = new Set(['owner.js', 'admin/index.html', 'admin/admin.js', 'admin/games.js', 'admin/lobby-config.js', 'admin/admin.css', 'auth.js', 'inapp.js', 'club-track.js', 'club-gate.js'].map(f => `${OUT}/${f}`));
for (const f of walk(OUT)) if (!OWNER.has(f) && /\.(js|html|css|json)$/.test(f)) { const s = readFileSync(f, 'utf8').replace(/\/\[[^\n/]*?\]\//g, ''); const m = s.match(/.{0,30}[\u3400-\u9fff]+.{0,30}/); if (m) { console.error('成品裡還有中文：', f, m[0]); bad = true; } }
if (bad) process.exit(1);
console.log('Plankade', VERSION);
