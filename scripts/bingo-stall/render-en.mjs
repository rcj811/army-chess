// 產生英文站的夜市攤背景（招牌、禮盒文字換成英文）：node scripts/bingo-stall/render-en.mjs → en/assets/bingo/img/stall.webp
import * as esbuild from 'esbuild'; import { execFileSync } from 'child_process'; import fs from 'fs'; import { chromium } from 'playwright-core';
const M = { 電風扇: 'FAN', 快煮壺: 'KETTLE', 藍牙喇叭: 'SPEAKER', 吹風機: 'DRYER', 保溫瓶: 'FLASK', 烤麵包機: 'TOASTER', 好禮組: 'GIFT SET', 果汁機: 'JUICER', 遙控車: 'RC CAR', 積木: 'BRICKS', 鍋具組: 'PAN SET', 行動電源: 'POWER', 小夜燈: 'LAMP', 夜市賓果: 'NIGHT MARKET BINGO', 好禮大放送: 'PRIZES GALORE', 連線就有獎: '5 IN A ROW WINS', 臭豆腐: 'TACOS', 珍珠奶茶: 'BOBA', 烤魷魚: 'SQUID', 鹽酥雞: 'WINGS' };
let src = fs.readFileSync('scripts/bingo-stall/scene.js', 'utf8'); for (const [k, v] of Object.entries(M)) src = src.replaceAll(`'${k}'`, `'${v}'`);
// 英文字比較窄：字可以放大一點；字型用 Bungee
src = src.replace('W / n * 0.84', 'W / n * 1.32').replace('W / lab.length * 0.85', 'W / lab.length * 1.2').replaceAll('${CJK}', 'Bungee');
const f = fs.readFileSync('en/lobby/fonts/bungee.woff2').toString('base64');
const js = (await esbuild.build({ stdin: { contents: src, resolveDir: 'scripts/bingo-stall' }, bundle: true, write: false, format: 'iife' })).outputFiles[0].text;
const b = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox'] });
const p = await b.newPage(); p.on('pageerror', e => console.log(e.message));
await p.setContent(`<style>@font-face{font-family:Bungee;src:url(data:font/woff2;base64,${f})}</style><body></body>`); await p.evaluate(() => document.fonts.load('40px Bungee'));
await p.addScriptTag({ content: js }); await p.waitForFunction(() => window.done, null, { timeout: 500000 });
const d = await p.evaluate(() => document.querySelector('canvas').toDataURL('image/png')); await b.close(); fs.writeFileSync('/tmp/stall-en.png', Buffer.from(d.split(',')[1], 'base64'));
execFileSync('python3', ['-c', `from PIL import Image\nImage.open('/tmp/stall-en.png').convert('RGB').resize((1920,1080),Image.LANCZOS).save('en/assets/bingo/img/stall.webp',quality=82,method=6)`]);
