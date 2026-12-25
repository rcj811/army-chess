import * as esbuild from 'esbuild';
import { createHash } from 'crypto';
import { cpSync, mkdirSync, rmSync, readFileSync, writeFileSync, existsSync, readdirSync } from 'fs';
rmSync('dist', { recursive: true, force: true }); mkdirSync('dist');
cpSync('public', 'dist', { recursive: true });
import { execSync } from 'child_process';
const sh = c => { try { return execSync(c, { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim(); } catch { return ''; } };
const count = sh('git rev-list --count HEAD') || '0';
const sha = (process.env.GITHUB_SHA || sh('git rev-parse HEAD') || 'local').slice(0, 7);
const now = new Date(Date.now() + 8 * 3600 * 1000).toISOString(); // 台灣時間
const VERSION = `v1.${count}・${now.slice(5, 10).replace('-', '/')} ${now.slice(11, 16)}・${sha}`;
console.log('version', VERSION);
// 3D 模型網址帶版本碼（模型＋壓縮設定一改就換），瀏覽器可以放心長期快取
const modelsVer = d => { const h = createHash('sha1').update('meshopt-1'); for (const f of readdirSync(d, { recursive: true }).map(String).filter(f => f.endsWith('.glb')).sort()) h.update(f).update(readFileSync(`${d}/${f}`)); return h.digest('hex').slice(0, 8); };
// 先建電腦思考用的背景執行緒，再把它的檔名告訴主程式
const w = await esbuild.build({
  entryPoints: { aiworker: 'src/aiworker.js' }, bundle: true, format: 'esm', outdir: 'dist', minify: true, target: ['es2020'],
  entryNames: 'chunks/[name]-[hash]', legalComments: 'none', metafile: true,
});
const WORKER = Object.keys(w.metafile.outputs).find(f => /aiworker-[A-Z0-9]+\.js$/.test(f)).replace('dist/', '');
console.log('worker', WORKER);
const r = await esbuild.build({
  define: { __VERSION__: JSON.stringify(VERSION), __AIWORKER__: JSON.stringify(WORKER), __MODELS_V__: JSON.stringify(modelsVer('public/models')) },
  entryPoints: { app: 'src/main.js' }, bundle: true, splitting: true, format: 'esm', outdir: 'dist',
  minify: true, sourcemap: false, target: ['es2020'], chunkNames: 'chunks/[name]-[hash]', entryNames: '[name]-[hash]',
  legalComments: 'none', logLevel: 'info', metafile: true,
});
// 把 index.html 裡的 app.js、style.css 換成帶版本號的檔名，更新後瀏覽器一定會載入新版
const app = Object.keys(r.metafile.outputs).find(f => /dist\/app-[A-Z0-9]+\.js$/.test(f)).replace('dist/', '');
const ver = app.match(/app-([A-Z0-9]+)\.js/)[1];
let html = readFileSync('dist/index.html', 'utf8');
html = html.replace('src="app.js"', `src="${app}"`).replace('href="style.css"', `href="style.css?v=${ver}"`).replace('</head>', `<meta name="app-version" content="${VERSION}">\n</head>`);
writeFileSync('dist/index.html', html);
console.log('entry', app);
writeFileSync('dist/version.txt', VERSION + '\n');

// ===== 桌遊俱樂部網站（dist-portal）：大廳首頁 + 西瓜棋 /watermelon/ =====
// 圖片網址帶版本碼：圖片一換網址就變，玩家不會看到瀏覽器留著的舊圖
const sum = fs => { const h = createHash('sha1'); for (const f of fs) h.update(readFileSync(f)); return h.digest('hex').slice(0, 8); };
const picVer = g => sum(readdirSync(`dist-portal/${g}`, { recursive: true }).map(String).filter(f => f.endsWith('.webp')).sort().map(f => `dist-portal/${g}/${f}`));   // 圖片複製過去之後才算
const picUrls = (t, v) => t.replace(/\.webp(?=["'`)])/g, `.webp?v=${v}`);
const picPlugin = g => ({ name: 'pic', setup(b) { const v = picVer(g); b.onLoad({ filter: /\.js$/ }, a => (a.path.replace(/\\/g, '/').includes(`/${g}/src/`) ? { contents: picUrls(readFileSync(a.path, 'utf8'), v), loader: 'js' } : null)); } });
rmSync('dist-portal', { recursive: true, force: true }); mkdirSync('dist-portal');
cpSync('portal', 'dist-portal', { recursive: true, filter: src => !/(^|[\\/])portal[\\/]test([\\/]|$)/.test(src) });
// 3D 遊戲共用一份 three.js：先建成 /vendor/three-<雜湊>.js（永久快取），各遊戲 import 'three' 都改指向它，不再各包一份
const tv = await esbuild.build({ entryPoints: { three: 'shared/three-vendor.js' }, bundle: true, format: 'esm', outdir: 'dist-portal/vendor', minify: true, target: ['es2020'], entryNames: '[name]-[hash]', legalComments: 'none', metafile: true });
const THREE_URL = '/' + Object.keys(tv.metafile.outputs).find(f => /three-[A-Z0-9]+\.js$/.test(f)).replace('dist-portal/', '');
const threeShared = { name: 'three-shared', setup(b) { b.onResolve({ filter: /^three$/ }, () => ({ path: THREE_URL, external: true })); } };
const portalBuild = o => esbuild.build(String(o.outdir || '').startsWith('dist-portal') ? { ...o, plugins: [...(o.plugins || []), threeShared] } : o);
console.log('共用 three.js', THREE_URL);
writeFileSync('dist-portal/games.js', readFileSync('portal/games.js', 'utf8').replace(/'(img\/[\w-]+\.webp)'/g, (_, f) => `'${f}?v=${sum([`portal/${f}`])}'`));
cpSync('watermelon/public', 'dist-portal/watermelon', { recursive: true });
const ww = await portalBuild({
  entryPoints: { aiworker: 'watermelon/src/aiworker.js' }, bundle: true, format: 'esm', outdir: 'dist-portal/watermelon', minify: true, target: ['es2020'],
  entryNames: 'chunks/[name]-[hash]', legalComments: 'none', metafile: true,
});
const WM_WORKER = Object.keys(ww.metafile.outputs).find(f => /aiworker-[A-Z0-9]+\.js$/.test(f)).replace('dist-portal/watermelon/', '');
const wr = await portalBuild({
  define: { __VERSION__: JSON.stringify(VERSION), __AIWORKER__: JSON.stringify(WM_WORKER), __MODELS_V__: JSON.stringify(modelsVer('watermelon/public/models')) },
  entryPoints: { app: 'watermelon/src/main.js' }, bundle: true, splitting: true, format: 'esm', outdir: 'dist-portal/watermelon',
  minify: true, target: ['es2020'], chunkNames: 'chunks/[name]-[hash]', entryNames: '[name]-[hash]', legalComments: 'none', metafile: true,
});
const wmApp = Object.keys(wr.metafile.outputs).find(f => /watermelon\/app-[A-Z0-9]+\.js$/.test(f)).replace('dist-portal/watermelon/', '');
let wmHtml = readFileSync('dist-portal/watermelon/index.html', 'utf8');
wmHtml = wmHtml.replace('src="app.js"', `src="${wmApp}"`).replace('href="style.css"', `href="style.css?v=${wmApp.match(/app-([A-Z0-9]+)/)[1]}"`).replace('</head>', `<meta name="app-version" content="${VERSION}">\n</head>`);
writeFileSync('dist-portal/watermelon/index.html', wmHtml);
// 飛狼突擊隊（單一 HTML，不需打包）
cpSync('armor', 'dist-portal/armor', { recursive: true });
writeFileSync('dist-portal/armor/index.html', readFileSync('dist-portal/armor/index.html', 'utf8').replace('</head>', `<meta name="app-version" content="${VERSION}">\n</head>`));
// 怪獸拆樓已下架（原始碼留在 rampage/，不再建置、不部署）
// 山水象棋 /xiangqi/
cpSync('xiangqi/public', 'dist-portal/xiangqi', { recursive: true });
const xw = await portalBuild({
  entryPoints: { aiworker: 'xiangqi/src/aiworker.js' }, bundle: true, format: 'esm', outdir: 'dist-portal/xiangqi', minify: true, target: ['es2020'],
  entryNames: 'chunks/[name]-[hash]', legalComments: 'none', metafile: true,
});
const XQ_WORKER = Object.keys(xw.metafile.outputs).find(f => /aiworker-[A-Z0-9]+\.js$/.test(f)).replace('dist-portal/xiangqi/', '');
const xr = await portalBuild({
  define: { __VERSION__: JSON.stringify(VERSION), __AIWORKER__: JSON.stringify(XQ_WORKER) },
  entryPoints: { app: 'xiangqi/src/main.js' }, bundle: true, splitting: true, format: 'esm', outdir: 'dist-portal/xiangqi',
  minify: true, target: ['es2020'], chunkNames: 'chunks/[name]-[hash]', entryNames: '[name]-[hash]', legalComments: 'none', metafile: true,
});
const xqApp = Object.keys(xr.metafile.outputs).find(f => /xiangqi\/app-[A-Z0-9]+\.js$/.test(f)).replace('dist-portal/xiangqi/', '');
let xqHtml = readFileSync('dist-portal/xiangqi/index.html', 'utf8');
xqHtml = xqHtml.replace('src="app.js"', `src="${xqApp}"`).replace('href="style.css"', `href="style.css?v=${xqApp.match(/app-([A-Z0-9]+)/)[1]}"`).replace('</head>', `<meta name="app-version" content="${VERSION}">\n</head>`);
writeFileSync('dist-portal/xiangqi/index.html', xqHtml);
console.log('山水象棋', xqApp, XQ_WORKER);
// 山水暗棋 /banqi/（字型、山水畫筆、布景沿用山水象棋）
cpSync('banqi/public', 'dist-portal/banqi', { recursive: true });
const qw = await portalBuild({
  entryPoints: { aiworker: 'banqi/src/aiworker.js' }, bundle: true, format: 'esm', outdir: 'dist-portal/banqi', minify: true, target: ['es2020'],
  entryNames: 'chunks/[name]-[hash]', legalComments: 'none', metafile: true,
});
const BQ_WORKER = Object.keys(qw.metafile.outputs).find(f => /aiworker-[A-Z0-9]+\.js$/.test(f)).replace('dist-portal/banqi/', '');
const qr = await portalBuild({
  define: { __VERSION__: JSON.stringify(VERSION), __AIWORKER__: JSON.stringify(BQ_WORKER) },
  entryPoints: { app: 'banqi/src/main.js' }, bundle: true, splitting: true, format: 'esm', outdir: 'dist-portal/banqi',
  minify: true, target: ['es2020'], chunkNames: 'chunks/[name]-[hash]', entryNames: '[name]-[hash]', legalComments: 'none', metafile: true,
});
const bqApp = Object.keys(qr.metafile.outputs).find(f => /banqi\/app-[A-Z0-9]+\.js$/.test(f)).replace('dist-portal/banqi/', '');
let bqHtml = readFileSync('dist-portal/banqi/index.html', 'utf8');
bqHtml = bqHtml.replace('src="app.js"', `src="${bqApp}"`).replace('href="style.css"', `href="style.css?v=${bqApp.match(/app-([A-Z0-9]+)/)[1]}"`).replace('</head>', `<meta name="app-version" content="${VERSION}">\n</head>`);
writeFileSync('dist-portal/banqi/index.html', bqHtml);
console.log('山水暗棋', bqApp, BQ_WORKER);
// 方塊領地 /blocks/
cpSync('blocks/public', 'dist-portal/blocks', { recursive: true });
const bw = await portalBuild({
  entryPoints: { aiworker: 'blocks/src/aiworker.js' }, bundle: true, format: 'esm', outdir: 'dist-portal/blocks', minify: true, target: ['es2020'],
  entryNames: 'chunks/[name]-[hash]', legalComments: 'none', metafile: true,
});
const BK_WORKER = Object.keys(bw.metafile.outputs).find(f => /aiworker-[A-Z0-9]+\.js$/.test(f)).replace('dist-portal/blocks/', '');
const br = await portalBuild({
  define: { __VERSION__: JSON.stringify(VERSION), __AIWORKER__: JSON.stringify(BK_WORKER) },
  entryPoints: { app: 'blocks/src/main.js' }, bundle: true, splitting: true, format: 'esm', outdir: 'dist-portal/blocks',
  minify: true, target: ['es2020'], chunkNames: 'chunks/[name]-[hash]', entryNames: '[name]-[hash]', legalComments: 'none', metafile: true,
});
const bkApp = Object.keys(br.metafile.outputs).find(f => /blocks\/app-[A-Z0-9]+\.js$/.test(f)).replace('dist-portal/blocks/', '');
let bkHtml = readFileSync('dist-portal/blocks/index.html', 'utf8');
bkHtml = bkHtml.replace('src="app.js"', `src="${bkApp}"`).replace('href="style.css"', `href="style.css?v=${bkApp.match(/app-([A-Z0-9]+)/)[1]}"`).replace('</head>', `<meta name="app-version" content="${VERSION}">\n</head>`);
writeFileSync('dist-portal/blocks/index.html', bkHtml);
console.log('方塊領地', bkApp, BK_WORKER);
// 台灣麻將 /mahjong/
cpSync('mahjong/public', 'dist-portal/mahjong', { recursive: true });
const mr = await portalBuild({
  define: { __VERSION__: JSON.stringify(VERSION) },
  entryPoints: { app: 'mahjong/src/main.js' }, bundle: true, splitting: true, format: 'esm', outdir: 'dist-portal/mahjong',
  minify: true, target: ['es2020'], chunkNames: 'chunks/[name]-[hash]', entryNames: '[name]-[hash]', legalComments: 'none', metafile: true,
});
const mjApp = Object.keys(mr.metafile.outputs).find(f => /mahjong\/app-[A-Z0-9]+\.js$/.test(f)).replace('dist-portal/mahjong/', '');
let mjHtml = readFileSync('dist-portal/mahjong/index.html', 'utf8');
mjHtml = mjHtml.replace('src="app.js"', `src="${mjApp}"`).replace('href="style.css"', `href="style.css?v=${mjApp.match(/app-([A-Z0-9]+)/)[1]}"`).replace('</head>', `<meta name="app-version" content="${VERSION}">\n</head>`);
writeFileSync('dist-portal/mahjong/index.html', mjHtml);
console.log('台灣麻將', mjApp);
// 變色大戰 /wild/
cpSync('wild/public', 'dist-portal/wild', { recursive: true });
const wd = await portalBuild({
  define: { __VERSION__: JSON.stringify(VERSION) },
  entryPoints: { app: 'wild/src/main.js' }, bundle: true, splitting: true, format: 'esm', outdir: 'dist-portal/wild',
  minify: true, target: ['es2020'], chunkNames: 'chunks/[name]-[hash]', entryNames: '[name]-[hash]', legalComments: 'none', metafile: true,
});
const wdApp = Object.keys(wd.metafile.outputs).find(f => /wild\/app-[A-Z0-9]+\.js$/.test(f)).replace('dist-portal/wild/', '');
const cssVer = sh('git hash-object wild/public/style.css').slice(0, 8); // 只改樣式時也要換版本號
let wdHtml = readFileSync('dist-portal/wild/index.html', 'utf8');
wdHtml = wdHtml.replace('src="app.js"', `src="${wdApp}"`).replace('href="style.css"', `href="style.css?v=${cssVer}"`).replace('</head>', `<meta name="app-version" content="${VERSION}">\n</head>`);
writeFileSync('dist-portal/wild/index.html', wdHtml);
console.log('變色大戰', wdApp);
// 夜市賓果 /bingo/
cpSync('bingo/public', 'dist-portal/bingo', { recursive: true });
const gr = await portalBuild({
  define: { __VERSION__: JSON.stringify(VERSION) },
  entryPoints: { app: 'bingo/src/main.js', tv: 'bingo/src/tv.js' }, bundle: true, splitting: true, format: 'esm', outdir: 'dist-portal/bingo',
  minify: true, target: ['es2020'], chunkNames: 'chunks/[name]-[hash]', entryNames: '[name]-[hash]', legalComments: 'none', metafile: true,
});
const bgApp = Object.keys(gr.metafile.outputs).find(f => /bingo\/app-[A-Z0-9]+\.js$/.test(f)).replace('dist-portal/bingo/', '');
let bgHtml = readFileSync('dist-portal/bingo/index.html', 'utf8');
bgHtml = bgHtml.replace('src="app.js"', `src="${bgApp}"`).replace('href="style.css"', `href="style.css?v=${sh('git hash-object bingo/public/style.css').slice(0, 8)}"`).replace('</head>', `<meta name="app-version" content="${VERSION}">\n</head>`);
writeFileSync('dist-portal/bingo/index.html', bgHtml);
// 電視搖獎機 /bingo/tv.html（電視版 App 開這頁）
const bgTv = Object.keys(gr.metafile.outputs).find(f => /bingo\/tv-[A-Z0-9]+\.js$/.test(f)).replace('dist-portal/bingo/', '');
writeFileSync('dist-portal/bingo/tv.html', readFileSync('dist-portal/bingo/tv.html', 'utf8').replace('src="tv.js"', `src="${bgTv}"`).replace('href="style.css"', `href="style.css?v=${sh('git hash-object bingo/public/style.css').slice(0, 8)}"`).replace('href="tv.css"', `href="tv.css?v=${sh('git hash-object bingo/public/tv.css').slice(0, 8)}"`).replace('</head>', `<meta name="app-version" content="${VERSION}">\n</head>`));
console.log('夜市賓果', bgApp);
// 排7接龍 /sevens/
cpSync('sevens/public', 'dist-portal/sevens', { recursive: true });
const sv = await portalBuild({
  define: { __VERSION__: JSON.stringify(VERSION) },
  entryPoints: { app: 'sevens/src/main.js' }, bundle: true, splitting: true, format: 'esm', outdir: 'dist-portal/sevens',
  minify: true, target: ['es2020'], chunkNames: 'chunks/[name]-[hash]', entryNames: '[name]-[hash]', legalComments: 'none', metafile: true,
});
const svApp = Object.keys(sv.metafile.outputs).find(f => /sevens\/app-[A-Z0-9]+\.js$/.test(f)).replace('dist-portal/sevens/', '');
let svHtml = readFileSync('dist-portal/sevens/index.html', 'utf8');
svHtml = svHtml.replace('src="app.js"', `src="${svApp}"`).replace('href="style.css"', `href="style.css?v=${sh('git hash-object sevens/public/style.css').slice(0, 8) || svApp.match(/app-([A-Z0-9]+)/)[1]}"`).replace('</head>', `<meta name="app-version" content="${VERSION}">\n</head>`);
writeFileSync('dist-portal/sevens/index.html', svHtml);
console.log('排7接龍', svApp);
// 大老二 /bigtwo/、鬥地主 /doudizhu/：共用 shared/climb 的畫面和樣式
for (const [g, name] of [['bigtwo', '大老二'], ['doudizhu', '鬥地主']]) {
  cpSync(`${g}/public`, `dist-portal/${g}`, { recursive: true });
  cpSync('shared/climb/climb.css', `dist-portal/${g}/climb.css`);
  const r = await portalBuild({
    define: { __VERSION__: JSON.stringify(VERSION) },
    entryPoints: { app: `${g}/src/main.js` }, bundle: true, splitting: true, format: 'esm', outdir: `dist-portal/${g}`,
    minify: true, target: ['es2020'], chunkNames: 'chunks/[name]-[hash]', entryNames: '[name]-[hash]', legalComments: 'none', metafile: true,
  });
  const app = Object.keys(r.metafile.outputs).find(f => new RegExp(`${g}/app-[A-Z0-9]+\\.js$`).test(f)).replace(`dist-portal/${g}/`, '');
  const ver = f => sh(`git hash-object ${f}`).slice(0, 8) || app.match(/app-([A-Z0-9]+)/)[1];
  writeFileSync(`dist-portal/${g}/index.html`, readFileSync(`dist-portal/${g}/index.html`, 'utf8').replace('src="app.js"', `src="${app}"`)
    .replace('href="climb.css"', `href="climb.css?v=${ver('shared/climb/climb.css')}"`).replace('href="style.css"', `href="style.css?v=${ver(`${g}/public/style.css`)}"`)
    .replace('</head>', `<meta name="app-version" content="${VERSION}">\n</head>`));
  console.log(name, app);
}
// 五子棋 /gomoku/
{
  cpSync('gomoku/public', 'dist-portal/gomoku', { recursive: true });
  const opt = { bundle: true, format: 'esm', outdir: 'dist-portal/gomoku', minify: true, target: ['es2020'], legalComments: 'none', metafile: true };
  const find = (r, re) => Object.keys(r.metafile.outputs).find(f => re.test(f)).replace('dist-portal/gomoku/', '');
  const worker = find(await portalBuild({ ...opt, entryPoints: { aiworker: 'gomoku/src/aiworker.js' }, entryNames: 'chunks/[name]-[hash]' }), /aiworker-[A-Z0-9]+\.js$/);
  const app = find(await portalBuild({ ...opt, define: { __VERSION__: JSON.stringify(VERSION), __AIWORKER__: JSON.stringify(worker) }, entryPoints: { app: 'gomoku/src/main.js' }, splitting: true, chunkNames: 'chunks/[name]-[hash]', entryNames: '[name]-[hash]' }), /gomoku\/app-[A-Z0-9]+\.js$/);
  writeFileSync('dist-portal/gomoku/index.html', readFileSync('dist-portal/gomoku/index.html', 'utf8').replace('src="app.js"', `src="${app}"`)
    .replace('href="style.css"', `href="style.css?v=${sh('git hash-object gomoku/public/style.css').slice(0, 8) || app.match(/app-([A-Z0-9]+)/)[1]}"`).replace('</head>', `<meta name="app-version" content="${VERSION}">\n</head>`));
  console.log('五子棋', app, worker);
}
// 海戰棋 /fleet/、4子球 /four/：規則、圖片、基本樣式和英文站共用（en/games/<代號>、en/games/kit、en/assets/<代號>）
for (const [g, name] of [['fleet', '海戰棋'], ['four', '4子球']]) {
  cpSync(`${g}/public`, `dist-portal/${g}`, { recursive: true }); cpSync(`en/assets/${g}`, `dist-portal/${g}`, { recursive: true });
  const css = ['en/games/kit/style.css', `en/games/${g}/style.css`].map(f => readFileSync(f, 'utf8')).join('\n').replace(/@font-face\{[^}]*\}/g, '').replace(/Bungee,(Figtree,)?|Figtree,/g, '"Noto Sans TC",') + readFileSync(`${g}/public/style.css`, 'utf8');
  writeFileSync(`dist-portal/${g}/style.css`, picUrls(css, picVer(g)));
  const r = await portalBuild({
    plugins: [picPlugin(g)], define: { __VERSION__: JSON.stringify(VERSION), __WORKER__: '""' },
    entryPoints: { app: `${g}/src/main.js` }, bundle: true, splitting: true, format: 'esm', outdir: `dist-portal/${g}`,
    minify: true, target: ['es2020'], chunkNames: 'chunks/[name]-[hash]', entryNames: '[name]-[hash]', legalComments: 'none', metafile: true,
  });
  const app = Object.keys(r.metafile.outputs).find(f => /\/app-[A-Z0-9]+\.js$/.test(f)).replace(`dist-portal/${g}/`, '');
  writeFileSync(`dist-portal/${g}/index.html`, picUrls(readFileSync(`dist-portal/${g}/index.html`, 'utf8'), picVer(g)).replace('src="app.js"', `src="${app}"`)
    .replace('href="style.css"', `href="style.css?v=${createHash('sha1').update(css + picVer(g)).digest('hex').slice(0, 8)}"`).replace('</head>', `<meta name="app-version" content="${VERSION}">\n</head>`));
  console.log(name, app);
}
// 吹牛骰子、數字拼磚、黑白棋、撿紅點、彈珠跳棋：首頁與房間用 fleet/src/kit.js，3D 舞台、音效、座位用 shared/parlor
for (const [g, name] of [['liar', '吹牛骰子'], ['tiles', '數字拼磚'], ['reversi', '黑白棋'], ['redten', '撿紅點'], ['marbles', '彈珠跳棋'], ['ab', '1A2B 猜數字']]) {
  cpSync(`${g}/public`, `dist-portal/${g}`, { recursive: true }); const opt = { bundle: true, outdir: `dist-portal/${g}`, minify: true, target: ['es2020'], legalComments: 'none', metafile: true }, find = (r, re) => Object.keys(r.metafile.outputs).find(f => re.test(f)).replace(`dist-portal/${g}/`, '');
  const css = ['en/games/kit/style.css', 'fleet/public/style.css', 'shared/parlor/parlor.css', `${g}/public/style.css`].map(f => readFileSync(f, 'utf8')).join('\n').replace(/@font-face\{[^}]*\}/g, '').replace(/Bungee,(Figtree,)?|Figtree,/g, '"Noto Sans TC",');
  writeFileSync(`dist-portal/${g}/style.css`, picUrls(css, picVer(g)));
  const worker = ['tiles', 'reversi'].includes(g) ? find(await portalBuild({ ...opt, format: 'iife', define: { __WORKER__: '""' }, entryPoints: { aiworker: `${g}/src/aiworker.js` }, entryNames: 'chunks/[name]-[hash]' }), /aiworker-[A-Z0-9]+\.js$/) : '';
  const app = find(await portalBuild({ ...opt, plugins: [picPlugin(g)], format: 'esm', splitting: true, define: { __VERSION__: JSON.stringify(VERSION), __WORKER__: JSON.stringify(worker) }, entryPoints: { app: `${g}/src/main.js` }, chunkNames: 'chunks/[name]-[hash]', entryNames: '[name]-[hash]' }), /\/app-[A-Z0-9]+\.js$/);
  writeFileSync(`dist-portal/${g}/index.html`, picUrls(readFileSync(`${g}/public/index.html`, 'utf8'), picVer(g)).replace('src="app.js"', `src="${app}"`).replace('href="style.css"', `href="style.css?v=${createHash('sha1').update(css + picVer(g)).digest('hex').slice(0, 8)}"`).replace('</head>', `<meta name="app-version" content="${VERSION}">\n</head>`));
  console.log(name, app, worker);
}
// 找不同 /spot/
cpSync('spot/public', 'dist-portal/spot', { recursive: true });
const sp = await portalBuild({
  define: { __VERSION__: JSON.stringify(VERSION) },
  entryPoints: { app: 'spot/src/main.js' }, bundle: true, splitting: true, format: 'esm', outdir: 'dist-portal/spot',
  minify: true, target: ['es2020'], chunkNames: 'chunks/[name]-[hash]', entryNames: '[name]-[hash]', legalComments: 'none', metafile: true,
});
const spApp = Object.keys(sp.metafile.outputs).find(f => /spot\/app-[A-Z0-9]+\.js$/.test(f)).replace('dist-portal/spot/', '');
let spHtml = readFileSync('dist-portal/spot/index.html', 'utf8');
spHtml = spHtml.replace('src="app.js"', `src="${spApp}"`).replace('href="style.css"', `href="style.css?v=${sh('git hash-object spot/public/style.css').slice(0, 8) || spApp.match(/app-([A-Z0-9]+)/)[1]}"`).replace('</head>', `<meta name="app-version" content="${VERSION}">\n</head>`);
writeFileSync('dist-portal/spot/index.html', spHtml);
console.log('找不同', spApp);
// 陸軍棋也放在桌遊俱樂部網站底下（/army/），跟其他遊戲共用登入，不用再登入一次
execSync('node scripts/compress-models.mjs dist/models dist-portal/watermelon/models', { stdio: 'inherit' });   // 3D 模型 meshopt 壓縮（畫質不變）
cpSync('dist', 'dist-portal/army', { recursive: true });
// 桌遊俱樂部裡的陸軍棋改用共用 three.js：重新打包一份到 /army/，換掉 index.html 的主程式檔名（陸軍棋自己的網站不變）
{
  rmSync('dist-portal/army/chunks', { recursive: true, force: true }); for (const f of readdirSync('dist-portal/army')) if (/^app-[A-Z0-9]+\.js$/.test(f)) rmSync(`dist-portal/army/${f}`);
  const ar = await portalBuild({
    define: { __VERSION__: JSON.stringify(VERSION), __AIWORKER__: JSON.stringify(WORKER), __MODELS_V__: JSON.stringify(modelsVer('public/models')) },
    entryPoints: { app: 'src/main.js' }, bundle: true, splitting: true, format: 'esm', outdir: 'dist-portal/army',
    minify: true, target: ['es2020'], chunkNames: 'chunks/[name]-[hash]', entryNames: '[name]-[hash]', legalComments: 'none', metafile: true,
  });
  const aApp = Object.keys(ar.metafile.outputs).find(f => /army\/app-[A-Z0-9]+\.js$/.test(f)).replace('dist-portal/army/', '');
  writeFileSync('dist-portal/army/index.html', readFileSync('dist-portal/army/index.html', 'utf8').replace(app, aApp));
  console.log('陸軍棋（俱樂部版，共用 three.js）', aApp);
}
execSync('node scripts/compress-images.mjs dist-portal', { stdio: 'inherit' });   // 圖片重新壓縮（品質 75，原始檔不動）
// 台灣大富翁（另一個 repo：rcj811/taiwan-monopoly）也放在桌遊俱樂部網站底下（/monopoly/），大廳登入後直接進去不用再登入。
// 部署流程會先把大富翁抓下來建置好放在 ext/taiwan-monopoly/dist；本機沒有的話就略過
{
  const md = process.env.MONOPOLY_DIST || 'ext/taiwan-monopoly/dist';
  if (existsSync(md + '/index.html')) {
    cpSync(md, 'dist-portal/monopoly', { recursive: true }); const mver = readFileSync(md + '/version.txt', 'utf8').trim(); console.log('大富翁', mver);
    // 桌遊俱樂部裡的大富翁改用共用 three.js：有原始碼就重新打包 /monopoly/ 的主程式（大富翁自己的網站不變）
    const msrc = md.replace(/dist\/?$/, '') + '/src/main.js';
    if (existsSync(msrc)) {
      const oldApp = readdirSync('dist-portal/monopoly').find(f => /^app-[A-Z0-9]+\.js$/.test(f));
      rmSync('dist-portal/monopoly/chunks', { recursive: true, force: true }); if (oldApp) rmSync('dist-portal/monopoly/' + oldApp);
      const mr = await portalBuild({
        define: { __VERSION__: JSON.stringify(mver) },
        entryPoints: { app: msrc }, bundle: true, splitting: true, format: 'esm', outdir: 'dist-portal/monopoly',
        minify: true, target: ['es2020'], chunkNames: 'chunks/[name]-[hash]', entryNames: '[name]-[hash]', legalComments: 'none', metafile: true,
      });
      const mApp = Object.keys(mr.metafile.outputs).find(f => /monopoly\/app-[A-Z0-9]+\.js$/.test(f)).replace('dist-portal/monopoly/', '');
      writeFileSync('dist-portal/monopoly/index.html', readFileSync('dist-portal/monopoly/index.html', 'utf8').replace(oldApp, mApp));
      console.log('大富翁（俱樂部版，共用 three.js）', mApp);
    }
  }
  else if (process.env.CI) throw new Error('找不到大富翁的建置結果：' + md);
  else console.log('（本機沒有大富翁建置結果，略過 /monopoly/）');
}
writeFileSync('dist-portal/version.txt', VERSION + '\n');
console.log('西瓜棋', wmApp, WM_WORKER);
