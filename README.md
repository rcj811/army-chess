# 陸軍棋・3D 對戰

台灣陸軍棋網頁版：3D 實體桌遊風棋盤、立式塑膠棋子，每種棋子攻擊和陣亡都有自己的特效。

- 玩法：**暗棋（裁判制）**——各自布陣看不到對方，撞上由系統判勝負；**翻棋**——50 顆全部蓋著亂排，輪流翻或走
- 本機：對電腦（簡單／普通／困難／大師）、同一台兩人（暗棋會遮蔽換人）、電腦對電腦觀戰
- 線上：Google 登入、6 位數房號 + 密碼開房；斷線或超時由電腦立刻接手，重新連線自動交還
- 電腦只看自己那一方看得到的資訊（不偷看），根據起始位置、移動、交戰結果推算暗子
- 管理後台（網址加 `#admin`）：遊玩人數、對局紀錄、玩家留言評分

## 開發

```
npm install
npm test        # 規則測試 + 電腦對戰模擬
npm run build   # 輸出到 dist/
node test/sim.mjs 20 both master hard   # 比較兩個難度
```

本機測試（不連 Firebase）：開 `http://localhost:8080/?net=local`，開兩個分頁可以測連線對戰。

## Firebase

部署時程式會自動讀取 Firebase Hosting 提供的 `/__/firebase/init.json`，換專案不用改程式。
GitHub 的 `FIREBASE_SERVICE_ACCOUNT` 秘密放服務帳戶金鑰 JSON，部署的專案就是金鑰所屬的專案。

## 檔案

- `src/rules.js` 規則引擎（純邏輯）
- `src/ai.js` 電腦玩家（敵情推算＋抽樣推演）；`src/aiworker.js` 背景執行緒
- `src/scene.js` 3D 場景與特效（Three.js）
- `src/net.js` 房間連線；`src/cloud.js` 登入、紀錄、留言
- `src/main.js` 畫面與流程
- `database.rules.json` 資料庫安全規則（每位玩家只讀得到自己的畫面）

## 素材來源（皆為 CC0 公有領域，可自由使用）

- Q 版士兵、工兵動作模型：Quaternius「Toon Shooter Game Kit」
- 坦克：Quaternius「Tank Pack」；飛機：Quaternius「Airplane Pack」；炸彈：Quaternius「Platformer Pack」
- 木箱：Kenney「Platformer Kit」
- 無人機、飛彈發射車、地雷、軍旗、戰場布景由程式繪製

## 桌遊俱樂部（遊戲大廳）

`portal/` 資料夾是遊戲大廳首頁（純 HTML/CSS/JS，不用建置），部署到同一個 Firebase 專案的第二個網站 `rcj-boardgame-club.web.app`。
**要加新遊戲**：在 `portal/games.js` 的 `GAMES` 陣列加一筆，封面圖放到 `portal/img/`，推送後自動上線。

## 西瓜棋（/watermelon/）

`watermelon/` 是放在桌遊俱樂部網站底下的 Q 版 3D 西瓜棋：網址 `rcj-boardgame-club.web.app/watermelon/`。

- 玩法：對電腦（簡單／普通／困難／大師）、雙人同機、電腦對打觀戰；悔棋、提示、轉視角
- 規則：21 點、各 6 子，沿線走一步；把對方（相連的一群）圍到沒有空點就吃掉，可一次吃多顆；對方剩 2 子或無路可走就贏；80 手沒吃子或同局面出現 3 次為和局
- 檔案：`src/rules.js` 規則、`src/ai.js` 電腦（alpha-beta 搜尋）、`src/scene.js` 西瓜棋盤與動畫、`src/seeds.js` Q 版瓜子、`src/farm.js` 農田與農夫
- 測試：`node watermelon/test/rules.test.mjs`；難度比較：`node watermelon/test/sim.mjs 6 hard normal`
- 素材（CC0）：Kenney「Mini Characters」Q 版農夫、「Nature Kit」作物／柵欄／樹、「Food Kit」西瓜，取自 GitHub series-ai/jam-ready-assets；西瓜棋盤、瓜子、拖拉機、稻草人、草帽、鋤頭、澆水壺由程式繪製

## 飛狼突擊隊（/armor/）

致敬 1990《Armor Alley》的橫向捲軸直升機即時戰略，單一檔案 `armor/index.html`（Canvas 2D，每秒 120 次固定步長模擬），建置時直接複製到 `dist-portal/armor/`。

- 單人 vs 電腦（簡單／普通／困難）、雙人同機分割畫面；鍵盤、原版 Mac 式滑鼠跟隨、手機觸控搖桿
- 原版要素：坦克、飛彈車、步兵（佔碉堡）、工兵（修／搶砲台）、運輸車（衝進敵方基地獲勝、干擾敵方雷達）、防空氣球與鋼索、傘兵空投、智慧追蹤飛彈、躲雲失鎖、坦克輾步兵、停機坪補給
- 測試：瀏覽器主控台 `__test.newGame('ai',1); __test.sim(600)` 可快速跑電腦對電腦

## 山水象棋（/xiangqi/）

水墨山水風的 3D 中國象棋：網址 `rcj-boardgame-club.web.app/xiangqi/`。棋盤是一幅大寫意水墨山水（程式繪製：淡墨大筆刷崖面、濃墨壓頂、乾筆直皴飛白、瀑布留白、樓閣小橋蘆葦、題款印章），裱成一幅畫浮在雲水之上（沒有木頭平台或棋桌）；四周是宣紙色湖面、水墨群峰、雲霧、涼亭、松樹、荷葉、小舟、仙鶴與飄落的花瓣，吃掉的子放在兩側的宣紙冊頁上。

- 棋子：經典款，紅方象牙白底紅字、黑方墨黑底白字，刻線圓圈；字型為 Yuji Boku（Google Fonts，SIL OFL），「傌」字由字型的「亻」與「馬」組合；上一步用綠色箭頭標示
- 玩法：對電腦（簡單／普通／困難／大師）、雙人同機、電腦對打觀戰；悔棋、提示、轉視角
- 規則：21 點、各 6 子，沿線走一步；把對方（相連的一群）圍到沒有空點就吃掉，可一次吃多顆；對方剩 2 子或無路可走就贏；80 手沒吃子或同局面出現 3 次為和局
- 檔案：`src/rules.js` 規則、`src/ai.js` 電腦（alpha-beta 搜尋）、`src/scene.js` 西瓜棋盤與動畫、`src/seeds.js` Q 版瓜子、`src/farm.js` 農田與農夫
- 測試：`node watermelon/test/rules.test.mjs`；難度比較：`node watermelon/test/sim.mjs 6 hard normal`
- 素材（CC0）：Kenney「Mini Characters」Q 版農夫、「Nature Kit」作物／柵欄／樹、「Food Kit」西瓜，取自 GitHub series-ai/jam-ready-assets；西瓜棋盤、瓜子、拖拉機、稻草人、草帽、鋤頭、澆水壺由程式繪製

## 飛狼突擊隊（/armor/）

致敬 1990《Armor Alley》的橫向捲軸直升機即時戰略，單一檔案 `armor/index.html`（Canvas 2D，每秒 120 次固定步長模擬），建置時直接複製到 `dist-portal/armor/`。

- 單人 vs 電腦（簡單／普通／困難）、雙人同機分割畫面；鍵盤、原版 Mac 式滑鼠跟隨、手機觸控搖桿
- 原版要素：坦克、飛彈車、步兵（佔碉堡）、工兵（修／搶砲台）、運輸車（衝進敵方基地獲勝、干擾敵方雷達）、防空氣球與鋼索、傘兵空投、智慧追蹤飛彈、躲雲失鎖、坦克輾步兵、停機坪補給
- 測試：瀏覽器主控台 `__test.newGame('ai',1); __test.sim(600)` 可快速跑電腦對電腦

## 山水象棋（/xiangqi/）

水墨山水風的 3D 中國象棋：網址 `rcj-boardgame-club.web.app/xiangqi/`。棋盤是一幅張大千式的潑墨潑彩山水（濃墨暈染＋石青石綠＋留白雲霧＋細筆點景＋題款印章），放在湖心水榭的紅木棋桌上；四周是潑彩群峰、雲霧、涼亭、松樹、荷花、小舟、仙鶴與飄落的梅花。

- 棋子：朱紅漆與烏木黑漆、金色雙環與回紋、金屬金邊，毛筆金字；帥將較大、有火焰紋。配色參考 GitHub gbtami/pychess-variants 裡的 PlayOK 棋子（CC0），字型為 Yuji Boku（Google Fonts，SIL OFL），「傌」字由字型的「亻」與「馬」組合

- 玩法：對電腦（入門／業餘／高手／國手）可選執紅或執黑、雙人同機、電腦對下觀棋；悔棋、提示、轉盤、中文棋譜（炮二平五）、認輸
- 視角：預設「俯瞰」（棋盤塞滿畫面、好點選），按「山水」切成斜看風景
- 背景音樂《山水清音》（`src/music.js`，原創）：古箏、竹笛、琵琶全部程式合成，D 宮五聲音階，引子刮奏→笛子主旋律→琵琶輪指→古箏再現，約 2 分鐘循環，有山谷殘響；音樂、音效可分開關
- 規則：完整象棋規則（蹩馬腿、塞象眼、炮隔子打、兵過河橫走、帥將不照面）；將死或困斃判負；長將判負；同局面三次或 60 回合不吃子為和
- 檔案：`src/rules.js` 規則（perft 驗證與標準值一致）、`src/ai.js` 電腦（alpha-beta＋迭代加深＋置換表＋空著裁剪＋靜態搜尋，架構參考 xqbase/xqwlight，程式自行撰寫）、`src/scene.js` 棋桌與動畫、`src/decor.js` 山水布景、`src/paint.js` 程式繪製的宣紙／山水／棋子字
- 測試：`node xiangqi/test/rules.test.mjs`；難度比較：`node xiangqi/test/sim.mjs 2 hard normal 400`
- 素材：山水、棋盤、棋子全部由程式繪製（畫法參考 LingDong-/shan-shui-inf，MIT）；介面字型為 GitHub lxgw/LxgwWenkaiTC「霞鶩文楷 TC」（SIL OFL 1.1），棋子與大字用 Yuji Boku（SIL OFL 1.1），都只保留用到的字；重新產生：`python3 scripts/xq-font.py LXGWWenKaiTC-Medium.ttf`、`python3 scripts/xq-brush.py YujiBoku-Regular.ttf`；授權檔在 `xiangqi/public/fonts/`

## 線上房間（西瓜棋、山水象棋共用）

`shared/online.js`：沿用陸軍棋的房間程式（`src/net.js`）與資料庫規則。房號＋密碼，或點邀請連結 `?room=房號#pw=密碼` 直接進房；房主的裝置驗證每一步，雙方畫面同步；重新整理會自動回到房間；可認輸、再來一局（交換先後）。這兩款和陸軍棋都已拿掉「同一台輪流」，保留對電腦。本機測試：網址加 `?net=local`，同一個瀏覽器開兩個分頁。

## 方塊領地（/blocks/）

俄羅斯方塊風的方塊搶地盤遊戲：網址 `rcj-boardgame-club.web.app/blocks/`。背景是一整面會掉落、堆疊、消行的俄羅斯方塊（`src/bg.js`），方塊都是亮面斜邊的經典方塊畫法（`src/draw.js`），背景音樂是原創 8-bit 小調曲（`src/audio.js`，可切換 音樂＋音效／只有音效／靜音）。

- 玩法：對電腦（簡單／普通／困難／大師）、電腦對打觀戰；雙人 14×14／17×17／20×20（起點 ★ 等比例放在對角）或四人 20×20／24×24／28×28（四個角）；線上房間為雙人標準 14×14
- 規則：21 種 1～5 格方塊；第一塊蓋住起點，之後同色只能角碰角、不能邊碰邊；放不下自動跳過；得分＝放上的格數，全放完 +15、最後一塊是單格再 +5
- 操作：點托盤的方塊會自動擺到能放的位置；手機在棋盤上拖曳移動（放不下時自動吸附到附近能放的位置），點一下方塊或按 ✔ 放下，再點一次托盤方塊＝旋轉；也可以把方塊從托盤直接拖到棋盤上（手指上方顯示）。電腦滑鼠移動＋點擊，R／滾輪／右鍵旋轉、F 翻面、Esc 取消；發光小點是能長出去的角，放不下的方塊會標 ✕
- 電腦：評分參考 GitHub christian-oudard/blokus 的機器人（先放大塊、往中央搶地、邊的利用率），再加上「自己的角」與「堵住對手的角」；大師多想一步對手的最佳回應
- 檔案：`blocks/src/rules.js` 規則、`ai.js` 電腦、`main.js` 畫面流程
- 測試：`node blocks/test/rules.test.mjs`；難度比較：`node blocks/test/sim.mjs 20 hard normal`（加第四個參數 4 = 四人）

## 台灣麻將（/mahjong/）

台灣十六張麻將：網址 `rcj-boardgame-club.web.app/mahjong/`。第一人稱 3D 牌桌、12 生肖角色與語音、六組牌面、四色桌布。

- 玩法：對電腦（新手／牌友／高手）或線上開房（2 人、4 人，空位電腦補）；一圈／兩圈／一將；底台、思考時間、一炮多響或攔胡可選
- 四人 144 張、留 16 張；兩人只用萬子、字牌、花牌共 72 張、留 8 張。台數表在 `src/score.js` 的 `TABLE`（遊戲裡的說明也讀這份）
- 生肖依五行（鼠豬水、虎兔木、蛇馬火、牛龍羊狗土、猴雞金）有不同的特效和音效，每個生肖有自己的聲線，會喊吃碰槓胡、報牌名
- 手機直拿會自動轉成橫向；點一下抬牌、再點或往上滑打出，滑鼠點一下就打出
- 連線（`src/room.js`）：每 6 秒報平安；斷線、鎖屏由電腦代打，回來自動交還；完整牌局存在 `mj/{房號}/{密碼雜湊}/hostState`，主持人不見時由下一位在線玩家的裝置自動接手；動作帶步數、沒回應自動重送；資料庫規則確保只讀得到自己的手牌
- 檔案：`tiles.js` 牌、`hand.js` 胡牌與向聽、`score.js` 算台、`game.js` 牌局引擎、`ai.js` 電腦、`host.js` 主持、`room.js` 房間、`scene.js` 牌桌、`zodiac.js` 生肖、`audio.js` 聲音、`main.js` 畫面
- 測試：`node mahjong/test/rules.test.mjs`；連線加資料庫規則：`node mahjong/test/net.test.mjs rules`；難度比較：`node mahjong/test/rules.test.mjs sim 100 hard,normal,easy,normal`
- 胡牌大特效 `src/cine.js`：水海嘯、火火山、土天崩地裂、木龍捲風、金萬劍，胡／自摸演出不同；設定可關、點畫面可跳過
- 聽牌光環 `src/aura.js`：報聽的人整排手牌依五行發光（火焰、雷電、水浪／冰晶、旋風、金焰），名牌也會發光；默聽只有自己看得到
- 咪牌：聽牌後每次摸牌先蓋著慢慢開，可自己往下推、點一下直接開；設定可關
- 配樂：平常過年喜慶曲，有人報聽或自己聽牌時切換成緊張曲（`scripts/mj-music.py` 產生，原創）；特效聲 `scripts/mj-big.py`
- 素材產生：`scripts/mj-tiles.py`（牌面）、`scripts/mj-sfx.py`（音效）、`scripts/mj-brush.py`（毛筆字）、`scripts/mj-voice.py`（語音）
- 參考的 GitHub 專案：datamllab/rlcard、EndlessCheng/mahjong-helper、yuanfengyun/q_algorithm、Equim-chan/Mortal、lonng/nanoserver（只參考做法，程式自行撰寫）
- 牌面素材：FluffyStuff/riichi-mahjong-tiles（CC0）、lietxia/mahjong_graphic、zddd312/mahjong-tiles（M+ 字型授權）；語音 Kokoro-82M（Apache 2.0）；音效 Kenney Casino Audio（CC0）與 ESC-50 中標示 CC0 的 Freesound 錄音；字型 Yuji Boku（SIL OFL 1.1）

## 夜市賓果（/bingo/）

多人線上賓果：網址 `rcj-boardgame-club.web.app/bingo/`。

- 流程：進房 → 挑 1～4 張卡（全場每張都不同）→ 按「準備好了」→ 全部準備好就搖球 → 自動畫圈，最先連一條線贏得獎池（同一顆球同時連線平分）→ 全部按「玩下一場」才重新買卡
- 房間：2～20 人，公開列表、房號或邀請連結都能進；空位可由電腦補，電腦會隨機買卡。房主斷線由別人接手，全部的人退出就關房，全部斷線 10 分鐘後清掉
- 規則 `src/game.js`、連線 `src/room.js`（資料在 `bg/`、`bglobby/`，球的順序只有主持人讀得到）、3D 搖球機與物理 `src/globe.js`、紙張 `src/paper.js`、音效配樂 `src/audio.js`（全部程式合成，報號用瀏覽器語音）
- 中獎動畫 `src/fortune.js`（財神爺牽得主出場）；小螢幕（寬 700 或高 560 以下）自動收起搖獎機，只留球和卡片
- 背景夜市攤和實體球圖由 `node scripts/bingo-stall/render.mjs` 產生（程式建模，原創造型）
- 測試：`node bingo/test/rules.test.mjs`、`node bingo/test/net.test.mjs`；本機多人：網址加 `?net=local` 開多個分頁
- 字型：WDXL Lubrifont TC、Bowlby One（SIL OFL 1.1），重新產生用 `scripts/bg-font.py`

## 來客數限制（整個桌遊俱樂部）

- 大廳和每款遊戲（陸軍棋、西瓜棋、山水象棋、方塊領地、賓果、麻將、變色大戰）在登入後會檢查「同時在線人數」，超過上限就顯示「客滿」畫面，20 秒自動重試；已經進來的人不會被踢出去，管理員一律放行
- 上限預設 80 人，管理員可在大廳會員卡下方的「👑 管理員」列，或陸軍棋後台「總覽」直接修改（存在 `config/maxOnline`）
- 在線紀錄：`presence/{uid}/{連線}`（關網頁自動刪除，2.5 分鐘沒心跳就不算），同一人開多個分頁只算一人
- 沒登入只玩電腦對戰的人不會連資料庫，不算人數；讀不到資料時一律放行
- 程式：`portal/club-gate.js`（共用）、`shared/club-gate-game.js`（遊戲用）；測試：`node portal/test/gate.test.mjs`

## 後台（整個桌遊俱樂部）：`/admin/`

- 只有管理員能進入（大廳會員卡的「👑 管理員」列有「開啟後台」連結；陸軍棋後台也有連結）
- 分頁：總覽（各遊戲一覽、14 天對局圖、最新留言）、遊戲分析・開發依據（自動建議、難度勝率、玩法、裝置、版本、該遊戲的留言與錯誤）、留言（依遊戲／類型／是否處理篩選，可標記已處理、刪除）、程式錯誤（同樣錯誤合併，修好後清除）、對局紀錄、玩家、設定・清除（在線上限、清 90 天前或全部資料）
- 資料來源：每款遊戲用 `joinClub()`（`shared/club-gate-game.js`）或 `joinClubRaw()`（`portal/club-raw.js`，給沒打包的飛狼）記錄：`visits`（打開遊戲、停留時間）、`games`（對局，含 g 遊戲代號、模式、難度、勝負、版本、裝置）、`feedback`（遊戲裡的「💬 意見」：建議／問題回報／其他＋可選星星）、`errors`（自動收集程式錯誤）；只有登入的玩家會被記錄
- 共用程式：`portal/club-track.js`；後台：`portal/admin/`；規則測試：`node portal/test/gate.test.mjs`

### 裝置・螢幕與大富翁
- 每次打開遊戲都會記錄裝置（手機／平板／電腦，含 iPad 偽裝成 Mac 的判斷）、作業系統、瀏覽器（含 LINE／Facebook／Instagram 內建瀏覽器）、視窗大小、螢幕解析度、像素密度、直放／橫放、中途有沒有轉向；留言和錯誤也附上螢幕大小。後台「裝置・螢幕」分頁依遊戲與期間統計，並自動列出要優化的尺寸
- 大富翁在另一個 Firebase 專案（rcj811/taiwan-monopoly），用同一套 `club-gate.js`／`club-track.js`（兩邊檔案要一起改）寫在自己的資料庫；後台用第二個 Firebase 連線讀取（第一次按「連結大富翁」用 Google 登入，需要先在大富翁專案的 Authentication 已授權網域加上 rcj-boardgame-club.web.app）

## 排7接龍（/sevens/）

4 人一桌的排七（Sevens／Fan Tan）：網址 `rcj-boardgame-club.web.app/sevens/`。背景是教室，一群學生圍觀，有人開新的 7、大7王出爐時會歡呼。

- 規則（台灣排七）：拿黑桃 7 的人先出；之後出任何一張 7 開新排，或在已開的排往下接到 A、往上接到 K；能出一定要出，沒牌可接就要選一張蓋牌（要再確認一次）；全部出完後算蓋牌點數（A=1…K=13），點數最少的人坐上「大 7 王座」，名字大大顯示在「大7王」下面
- 操作：把牌往上拖到牌桌就出牌，或點兩下出牌
- 玩法：跟 3 位電腦（簡單／普通／困難），或線上開房（房號＋密碼、分享連結），人不夠由電腦補；斷線由電腦代打、房主不見自動換人
- 開房設定：出牌秒數（10～45 秒，超時連兩次自動託管）、補位電腦強度、五種牌形（經典撲克、黑金皇家、霓虹夜光、水墨宣紙、糖果四色）
- 檔案：`src/game.js` 規則、`src/ai.js` 電腦、`src/host.js` 主持人、`src/room.js` 線上房間（沿用麻將）、`src/school.js` 教室與學生、`src/audio.js` 合成配樂音效、`src/main.js` 畫面
- 測試：`node sevens/test/rules.test.mjs`（600 場電腦對打）、`node sevens/test/net.test.mjs`（連線、斷線接手、資料庫規則）
- 參考：GitHub zaymonoid/fan-tan-strategy 的電腦出牌想法；程式自行撰寫

## 找不同（/spot/）

單人限時闖關：兩張照片有 5～7 個不同處（每關其中 2～3 個比較難找），點錯扣 5 秒，全部找到過關、時間到結算。每一局的關卡都是隨機產生（十種主題場景＋隨機擺放＋隨機改法）。

- 不同處只用明確的改法：整個物件不見、換成別的物件、顏色反轉、變大／縮小、多出一個；難找的點改在小物件上或換成顏色相近的東西
- 道具：放大鏡（放大有不同的那一區）、小提示（圈出大概位置）、直接告訴答案，每局各 3 個
- 道具券：遊戲裡按「分享大廳拿道具」產生帶分享代號的大廳連結；朋友點開登入後（`portal/club-ref.js`）分享人得 1 張券，每位朋友只算一次、每次分享最多 3 位（`database.rules.json` 的 `spotref`、`spotuse` 把關）
- 檔案：`spot/src/scenes.js` 主題場景、`spot/src/gen.js` 出題、`spot/src/main.js` 畫面、`spot/src/ref.js` 道具券
- 測試：`node spot/test/gen.test.mjs 2000`（大量出題檢查）、`node spot/test/ref.test.mjs`（券與規則）、`node spot/test/screens.test.mjs`（各螢幕實測）
- 圖案：Twemoji（CC-BY 4.0，GitHub jdecked/twemoji、npm `@twemoji/svg`），用 `node scripts/spot-sprites.mjs <資料夾>` 產生 `spot/public/sprites.svg` 和 `spot/src/meta.js`

## Plankade 英文站（en/）

`https://plankade.web.app`，給國外玩家的大廳，先放 Hue Hustle（變色大戰）、Night Market Bingo（夜市賓果）、Block Turf（方塊領地）、Tideline Gomoku（五子棋）。另有七款直接用英文寫的：Driftwood Chess（西洋棋）、Foghorn Fleet（海戰棋）、Dockside Dice（骰子，1～6 人）、Lantern Bridge（橋牌，電腦補位）、Four Afloat（4子球，可打電腦）、Sketch Shanty（你畫我猜，2～8 人）、Word Smugglers（猜詞間諜，4～10 人），在 `en/games/`。前三款的程式跟中文站共用，**建置時**自動換成英文，中文站不受影響。

- 建置：`node en/build.mjs` → `dist-en/`；測試：`node en/test/games.test.mjs`（規則）、`node en/test/site.test.mjs`（開分頁實際連線玩）、`node en/test/net.test.mjs [遊戲]`（斷線、卡死、換房主、回房續玩；`en/test/fakefire.mjs` 是會照資料庫規則運作的假 Firebase）
- 翻譯在 `en/dict.json`；中文版改了字、這裡沒翻到，英文站的建置會失敗並列出漏了哪幾句（不影響中文站部署）
- 行為差異（訪客免登入、英文報號、分享到 WhatsApp／Reddit…）在 `en/patches.mjs`
- 部署：`.github/workflows/plankade.yml`，需要 secret `FIREBASE_SERVICE_ACCOUNT_EN`（獨立的 Firebase 專案，要開 Realtime Database、Authentication 的匿名和 Google 登入）
- 設計規格：`docs/design/PLANKADE.md`；英文配音：`scripts/wild-voice-en.py`；攤位背景：`scripts/bingo-stall/render-en.mjs`

## 五子棋（/gomoku/）

榧木棋盤、蛤碁石與那智黑石的 3D 五子棋：網址 `rcj-boardgame-club.web.app/gomoku/`。

- 規則：自由規則（五顆以上就贏）或職業禁手（黑棋禁三三、四四、長連，禁手點標紅叉）；15×15，座標 A～O、1～15
- 玩法：對電腦（簡單／普通／困難／大師）、線上房間（開房時選規則）、觀棋；悔棋、提示、手數、棋譜、俯瞰／斜看
- 點一下就直接落子；手機按住可以拖著對準，放開才落子
- 檔案：`src/rules.js` 規則與禁手、`src/ai.js` 電腦（棋型查表＋alpha-beta＋連續衝四算殺）、`src/scene.js` 3D 場景、`src/wood.js` 木紋與格線（程式繪製）
- 參考：電腦的做法參考 GitHub lihongxun945/gobang 的教學原理（該專案沒有授權條款，沒有使用它的程式碼）；贏棋動畫的節奏參考 21ar/open-ui 的 Duolingo Chess「5 in a Row」範例；標題字型 Noto Serif TC（SIL OFL）、圖示 Lucide（ISC）

## 海戰棋（/fleet/）

英文站 Foghorn Fleet 的中文版：網址 `rcj-boardgame-club.web.app/fleet/`。

- 玩法：10×10 海面各藏五艘船，輪流投彈；一人一發／命中再打／幾艘打幾發；對電腦（簡單／普通／困難）或線上房間（房號＋密碼、邀請連結）
- 檔案：`fleet/src/main.js` 中文畫面、`fleet/src/kit.js` 首頁與房間、`fleet/public/style.css` 中文字型與微調
- 規則、電腦、海面、爆炸特效、圖片直接用 `en/games/fleet`、`en/assets/fleet` 那一份：改那裡兩邊都會變

## 4子球（/four/）

英文站 Four Afloat 的中文版：網址 `rcj-boardgame-club.web.app/four/`。

- 玩法：七條水道、六層深，浮球往上浮，先連成四顆的贏；對電腦（簡單／普通／困難）或線上房間（房號＋密碼、邀請連結、可設每步限時）
- 檔案：`four/src/main.js` 中文畫面；首頁與房間用 `fleet/src/kit.js`（和海戰棋共用）
- 規則、電腦、海底動畫、圖片直接用 `en/games/four`、`en/assets/four` 那一份：改那裡兩邊都會變
- 魚、珊瑚、沉船模型：WebGL Aquarium（Google，BSD-3），聲明在 `four/LICENSE-aquarium.txt`

## 吹牛骰子、數字拼磚、黑白棋、撿紅點、彈珠跳棋

網址：`/liar/`、`/tiles/`、`/reversi/`、`/redten/`、`/marbles/`。2～6 人的桌子空位由電腦補；斷線先由電腦代打，回來就交還。

- 每款都是 `<代號>/src/rules.js`（規則＋電腦）、`main.js`（畫面）、`public/style.css`；3D 的另有 `scene.js`
- 共用：`shared/parlor/stage.js` 3D 舞台、`sfx.js` 即時合成音效、`seats.js` 座位與補位、`parlor.css` 版面；首頁、房間、連線用 `fleet/src/kit.js`
- 數字拼磚的電腦與提示：由 1 掃到 13 的動態規劃，找出能出最多張的拆拼法，在背景執行緒計算
- 撿紅點計分：兩人只算紅牌（基本分 105）、三人加黑桃 A 30（80）、四人再加梅花 A 40（70），參考 pagat.com 的 Chinese Ten
- 黑白棋是古風書房場景（紫檀嵌金棋盤、青瓷格、墨玉／白玉棋子），`reversi/src/patterns.js` 的回紋、雲紋、壽字紋取自 GitHub enhaopang-dot/chinese-patterns（MIT）
- 彈珠跳棋六款珠子在 `marbles/src/glass.js`；棋盤木紋沿用 `gomoku/src/wood.js`
- 封面、首頁圖、珠子圖示：`node scripts/parlor-art.mjs`（需要 Chrome）
- 吹牛骰子的 3D 呈現方式參考 GitHub crper/dice-game（MIT），程式與素材都是自己寫的

- 測試（先 `npm run build`）：`shared/parlor/test/` 的 `rules` 規則與電腦對打、`screens` 七種螢幕量測、`play` 觸控操作、`net` 斷線重連、`past` 以前踩過的問題
- 手機直拿、橫拿都能玩，建議直拿；棋盤類的「該你了」放在棋盤外面，不擋下棋

## 1A2B 猜數字

網址 `/ab/`。四種玩法：每日挑戰（同一天全站同一組密碼）、自己猜（記最佳次數）、兩人互猜、2～6 人輪流搶猜；3～5 位數。`ab/src/rules.js` 規則與電腦推理，`scene.js` 3D 保險箱，`loot.js` 八種寶物（收集進度存在玩家自己的瀏覽器）。

## 新增遊戲要改的地方

`portal/games.js`（大廳；後台與分享的名稱由這裡自動帶入，不要寫進和英文站共用的 `club-track.js`）、`portal/admin/admin.js` 的 `COLORS` 和 `ORDER`（後台顏色與排序）、`portal/club-share.js` 的 `COVER`（分享圖）、`build.mjs`、`scripts/multisite.mjs`。
