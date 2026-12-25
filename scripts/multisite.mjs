// 部署前把 firebase.json 改成兩個網站：陸軍棋（專案預設網站）＋ 桌遊俱樂部
// 用法：node scripts/multisite.mjs <專案ID> <大廳網站ID>
import fs from 'fs';
const [pid, portal] = process.argv.slice(2);
const cfg = JSON.parse(fs.readFileSync('firebase.json', 'utf8'));
const game = Array.isArray(cfg.hosting) ? cfg.hosting[0] : cfg.hosting;
cfg.hosting = [
  { ...game, site: pid },
  {
    site: portal, public: 'dist-portal', ignore: ['**/.DS_Store'],   // 要上傳 .well-known/assetlinks.json（Android App 驗證網域用）
    headers: [
      { source: '**', headers: [{ key: 'Cache-Control', value: 'no-cache' }] },
      { source: '.well-known/assetlinks.json', headers: [{ key: 'Content-Type', value: 'application/json' }] },
      { source: '{club-share,club-track}.js', headers: [{ key: 'Access-Control-Allow-Origin', value: '*' }] },   // 大富翁（別的網站）玩完要載入分享卡
      { source: 'img/**', headers: [{ key: 'Cache-Control', value: 'public, max-age=86400' }, { key: 'Access-Control-Allow-Origin', value: '*' }] },   // 陸軍棋（別的網站）做 IG 戰績圖要讀封面
      { source: 'vendor/**', headers: [{ key: 'Cache-Control', value: 'public, max-age=31536000, immutable' }] },   // 共用 three.js（檔名帶雜湊）
      { source: '@(watermelon|army)/models/**', headers: [{ key: 'Cache-Control', value: 'public, max-age=31536000, immutable' }] },   // 網址帶 ?v= 版本碼
      { source: 'watermelon/app-*.js', headers: [{ key: 'Cache-Control', value: 'public, max-age=31536000, immutable' }] },
      { source: 'watermelon/chunks/**', headers: [{ key: 'Cache-Control', value: 'public, max-age=31536000, immutable' }] },
      { source: 'xiangqi/app-*.js', headers: [{ key: 'Cache-Control', value: 'public, max-age=31536000, immutable' }] },
      { source: 'xiangqi/chunks/**', headers: [{ key: 'Cache-Control', value: 'public, max-age=31536000, immutable' }] },
      { source: 'banqi/app-*.js', headers: [{ key: 'Cache-Control', value: 'public, max-age=31536000, immutable' }] },
      { source: 'banqi/chunks/**', headers: [{ key: 'Cache-Control', value: 'public, max-age=31536000, immutable' }] },
      { source: 'banqi/fonts/**', headers: [{ key: 'Cache-Control', value: 'public, max-age=604800' }] },
      { source: 'blocks/app-*.js', headers: [{ key: 'Cache-Control', value: 'public, max-age=31536000, immutable' }] },
      { source: 'blocks/chunks/**', headers: [{ key: 'Cache-Control', value: 'public, max-age=31536000, immutable' }] },
      { source: 'mahjong/app-*.js', headers: [{ key: 'Cache-Control', value: 'public, max-age=31536000, immutable' }] },
      { source: 'mahjong/chunks/**', headers: [{ key: 'Cache-Control', value: 'public, max-age=31536000, immutable' }] },
      { source: 'bingo/app-*.js', headers: [{ key: 'Cache-Control', value: 'public, max-age=31536000, immutable' }] },
      { source: 'bingo/chunks/**', headers: [{ key: 'Cache-Control', value: 'public, max-age=31536000, immutable' }] },
      { source: 'bingo/@(img|fonts)/**', headers: [{ key: 'Cache-Control', value: 'public, max-age=3600' }] },
      { source: 'mahjong/tiles/**', headers: [{ key: 'Cache-Control', value: 'public, max-age=31536000, immutable' }] },   // 牌面網址帶 ?v=
      { source: 'mahjong/fonts/**', headers: [{ key: 'Cache-Control', value: 'public, max-age=86400' }] },
      { source: 'wild/app-*.js', headers: [{ key: 'Cache-Control', value: 'public, max-age=31536000, immutable' }] },
      { source: 'wild/chunks/**', headers: [{ key: 'Cache-Control', value: 'public, max-age=31536000, immutable' }] },
      { source: 'wild/@(img|fonts|voice)/**', headers: [{ key: 'Cache-Control', value: 'public, max-age=86400' }] },
      { source: 'sevens/app-*.js', headers: [{ key: 'Cache-Control', value: 'public, max-age=31536000, immutable' }] },
      { source: 'sevens/chunks/**', headers: [{ key: 'Cache-Control', value: 'public, max-age=31536000, immutable' }] },
      { source: 'sevens/img/**', headers: [{ key: 'Cache-Control', value: 'public, max-age=86400' }] },
      { source: 'gomoku/app-*.js', headers: [{ key: 'Cache-Control', value: 'public, max-age=31536000, immutable' }] },
      { source: 'gomoku/chunks/**', headers: [{ key: 'Cache-Control', value: 'public, max-age=31536000, immutable' }] },
      { source: 'gomoku/fonts/**', headers: [{ key: 'Cache-Control', value: 'public, max-age=604800' }] },
      { source: '{fleet,four}/app-*.js', headers: [{ key: 'Cache-Control', value: 'public, max-age=31536000, immutable' }] },
      { source: '{fleet,four}/*.@(webp|png)', headers: [{ key: 'Cache-Control', value: 'public, max-age=86400' }] },
      { source: '{ab,liar,tiles,reversi,redten,marbles}/app-*.js', headers: [{ key: 'Cache-Control', value: 'public, max-age=31536000, immutable' }] },
      { source: '{ab,liar,tiles,reversi,redten,marbles}/chunks/**', headers: [{ key: 'Cache-Control', value: 'public, max-age=31536000, immutable' }] },
      { source: '{ab,liar,tiles,reversi,redten,marbles}/**/*.webp', headers: [{ key: 'Cache-Control', value: 'public, max-age=86400' }] },
      { source: '{bigtwo,doudizhu}/app-*.js', headers: [{ key: 'Cache-Control', value: 'public, max-age=31536000, immutable' }] },
      { source: '{bigtwo,doudizhu}/chunks/**', headers: [{ key: 'Cache-Control', value: 'public, max-age=31536000, immutable' }] },
      { source: 'monopoly/app-*.js', headers: [{ key: 'Cache-Control', value: 'public, max-age=31536000, immutable' }] },
      { source: 'monopoly/chunks/**', headers: [{ key: 'Cache-Control', value: 'public, max-age=31536000, immutable' }] },
      { source: 'xiangqi/fonts/**', headers: [{ key: 'Cache-Control', value: 'public, max-age=604800' }] },
    ],
  },
];
fs.writeFileSync('firebase.json', JSON.stringify(cfg, null, 2));
console.log('firebase.json 已設定兩個網站：', pid, portal);
