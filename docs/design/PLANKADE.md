# Plankade（英文站）設計規格

- **給誰用**：國外玩家，跟朋友用連結一起玩，不想註冊。
- **感覺**：黃昏海邊木棧道上的街機。天空是一條一條的平塗色帶，遊戲是站在棧道上的機台。不用漸層霧面、毛玻璃。
- **參考**：復古遊樂場招牌與入場券，只學節奏，不抄品牌。

## 顏色（en/lobby/style.css 變數）
夜空 `--night` #1d3040、`--night2` #14222e；霞光 `--coral` #e8624a、`--peach` #f4a261、`--sand` #ffd9a0；主色（燈泡黃）`--lamp` #ffc247；紙 `--paper` #fff4e0；墨 `--ink` #22201d；木棧道 `--wood` #5b3a26。每台機台一個主色，寫在 en/lobby/games.js。

## 字體
標題 Bungee、內文 Figtree（都是 SIL OFL，放在自己網站）。間距 4 的倍數；圓角 8 / 16 / 膠囊；可點的東西至少 44px。

## 用字
美式英文、短句、不用行話。電腦對手一律叫 bot。按鈕寫具體動作（Play Hue Hustle、Copy invite link）。

## 名稱
不用市售品牌名：Hue Hustle、Night Market Bingo、Block Turf、Tideline Gomoku（五子棋）、Four Afloat（四子連線）、Sketch Shanty（你畫我猜）、Word Smugglers（猜詞間諜）、Driftwood Chess（西洋棋）、Foghorn Fleet（海戰棋）、Dockside Dice（骰子十三格）、Lantern Bridge（橋牌）。名稱避開 Battleship、Yahtzee、Boardwalk、Lighthouse Games。避開 Dusk、Lark（遊戲類已有商標）、UNO、Blokus、Tetris、Clash 等字。背景的方塊用五格方塊，不用四格方塊。

## 加一款遊戲
1. `en/lobby/games.js` 加一筆、`en/lobby/img/` 放 880×540 封面
2. `en/build.mjs` 加一行 `await game('代號')`
3. 跑 `node en/build.mjs`，把列出的漏翻補進 `en/dict.json`
4. `node en/test/site.test.mjs`

### 直接用英文寫的遊戲（中文站沒有的）
放在 `en/games/<代號>/`：`rules.js`（規則 G，只在主持人端跑）、`main.js`（畫面，最後 `mount(G)`）、`style.css`。開房、房號、邀請連結、踢人、斷線接手、計時、再來一局、結果畫面都在 `en/games/kit/`，不用重寫。
在 `en/build.mjs` 的 `NEW` 加一筆標題和說明，封面用 `scripts/plankade/covers.mjs` 畫。
`viewFor(st, i)` 決定每個人看得到什麼：答案、貨單只給該看的人。規則測試 `node en/test/games.test.mjs`。
電腦要想比較久的遊戲：在 `worker.js` 用 `serve()`，規則裡用 `ask()`（`en/games/kit/brain.js`），就會在背景執行緒計算，畫面不卡。

### 連線與斷線（所有遊戲共用）
- 斷線先留位子 20 秒（西洋棋 60 秒，之後由對手決定要不要算贏），超過才由電腦代打，回來立刻交還。
- 重新整理、關掉再開、從大廳按「Back to your game」，都會自動回到原來的房間和位子；網路還沒好會一直重試，不會把房號忘掉。房間保留 30 分鐘。
- 主持人斷線 3 秒（或 17 秒沒有回音）由其他人的裝置接手，牌局裡的時間會換算成新主持人的時鐘。
- 新遊戲上線前要跑 `node en/test/net.test.mjs <代號>`，九種斷線情境都要過。
