// 桌遊俱樂部的遊戲清單 ── 以後要加新遊戲，在這個陣列加一筆就好
// 欄位說明：
//   id      英文代號（不重複）
//   name    遊戲名稱            sub   副標題
//   desc    一兩句介紹          url   遊戲網址
//   img     封面圖（放在 img/ 資料夾，建議 880×540 的 .webp）
//   color   主題色（卡片邊框、按鈕）   icon  沒有封面圖時顯示的圖示
//   cat     分類：strategy 策略、family 家庭、party 派對、puzzle 益智（可多個）
//   players 人數              time  一局大約多久
//   modes   玩法標籤          badge 角標（熱門、新遊戲…，可省略）
//   added   上架日期（YYYY-MM-DD，30 天內會自動顯示「新上架」）
import { GAME_NAMES } from './club-track.js';
export const GAMES = [
  {
    id: 'ab', name: '1A2B 猜數字', sub: '保險箱密碼鎖・推理', icon: '🔐',
    desc: '四個不重複的數字鎖住保險箱！綠燈位置對、黃燈數字對，一步一步推理出密碼。可以自己挑戰最少次數、跟朋友互猜，或 2～6 人搶著開鎖。',
    url: 'ab/', img: 'img/ab.webp', color: '#234b5c',
    cat: ['puzzle', 'party', 'family'], players: '1～6 人', time: '3～8 分', modes: ['自己挑戰', '電腦對手', '線上房間', '3D 立體'],
    badge: '新遊戲', added: '2026-12-25',
  },
  {
    id: 'liar', name: '吹牛骰子', sub: '搖骰・喊數・抓吹牛', icon: '🎲',
    desc: '五顆骰子蓋在紅漆骰盅裡，只有自己看得到。輪流往上喊，喊得像真的一樣，或是大喊一聲抓吹牛，全場掀盅一顆一顆數！',
    url: 'liar/', img: 'img/liar.webp', color: '#b3201a',
    cat: ['party', 'family'], players: '2～6 人', time: '5～15 分', modes: ['電腦對手', '線上房間', '3D 立體', '六人同樂'],
    badge: '新遊戲', added: '2026-12-25',
  },
  {
    id: 'redten', name: '撿紅點', sub: '過年圍爐・湊十就撿', icon: '🧧',
    desc: '湊成 10 就能撿走，紅色的牌才有分數！兩人、三人、四人各有計分，出牌翻牌自動幫你算，跟阿公阿嬤一起玩最剛好。',
    url: 'redten/', img: 'img/redten.webp', color: '#a81f1c',
    cat: ['family', 'party'], players: '2～4 人', time: '3～8 分', modes: ['電腦對手', '線上房間', '自動計分'],
    badge: '新遊戲', added: '2026-12-25',
  },
  {
    id: 'tiles', name: '數字拼磚', sub: '拆了重拼・最先出完', icon: '🔢',
    desc: '同色連號、同號不同色，三張以上就成一組。桌上所有組合都能拆開重新拼，用拖的就能排，卡住還有提示幫你想。',
    url: 'tiles/', img: 'img/tiles.webp', color: '#1f6f63',
    cat: ['family', 'puzzle', 'strategy'], players: '2～4 人', time: '10～30 分', modes: ['電腦對手', '線上房間', '拖拉排磚', '提示'],
    badge: '新遊戲', added: '2026-12-25',
  },
  {
    id: 'marbles', name: '彈珠跳棋', sub: '六款玻璃珠・六角星', icon: '🔮',
    desc: '玻璃珠一顆跳過一顆，搶先把十顆送進對面的三角形！貓眼、汽水、星雲、玉石、金屬、糖果，六款珠子和三種棋盤隨你換。',
    url: 'marbles/', img: 'img/marbles.webp', color: '#a8682f',
    cat: ['family', 'strategy', 'puzzle'], players: '2～6 人', time: '10～25 分', modes: ['電腦對手', '線上房間', '3D 立體', '六款珠子'],
    badge: '新遊戲', added: '2026-12-25',
  },
  {
    id: 'reversi', name: '黑白棋', sub: '紫檀嵌金・墨玉白玉', icon: '⚪',
    desc: '夾住對方的棋子，整排像骨牌一樣翻成自己的顏色！紫檀嵌金棋盤、青瓷格配墨玉白玉棋子，三種棋力的電腦，也能開房跟朋友對戰。',
    url: 'reversi/', img: 'img/reversi.webp', color: '#8e2f22',
    cat: ['strategy', 'puzzle', 'family'], players: '2 人', time: '5～15 分', modes: ['電腦對手', '線上房間', '3D 立體', '三種棋力'],
    badge: '新遊戲', added: '2026-12-25',
  },
  {
    id: 'four', name: '4子球', sub: '珊瑚礁・浮球往上浮', icon: '🛟',
    desc: '在有鯊魚、海龜和水母游來游去的珊瑚礁裡放開浮球，讓它一路浮到水面！先把四顆連成一線的人贏。三種棋力的電腦，也能開房跟朋友對戰。',
    url: 'four/', img: 'img/four.webp', color: '#2f7f9e',
    cat: ['strategy', 'family', 'puzzle'], players: '2 人', time: '3～5 分', modes: ['電腦對手', '線上房間', '三種棋力'],
    badge: '新遊戲', added: '2026-12-24',
  },
  {
    id: 'fleet', name: '海戰棋', sub: '佈陣・投彈・擊沉', icon: '🚢',
    desc: '把航空母艦、潛水艇等五艘軍艦藏進海裡，猜對方的位置投彈轟炸！先擊沉整支艦隊的人贏。三種棋力的電腦，也能開房跟朋友對戰。',
    url: 'fleet/', img: 'img/fleet.webp', color: '#35607a',
    cat: ['strategy', 'family', 'puzzle'], players: '2 人', time: '5～15 分', modes: ['電腦對手', '線上房間', '三種打法'],
    badge: '新遊戲', added: '2026-12-24',
  },
  {
    id: 'gomoku', name: '五子棋', sub: '榧木棋盤・黑白子', icon: '⚫',
    desc: '厚實的榧木棋盤、蛤碁石白子配那智黑石，落子聲清脆！可選自由規則或職業禁手，四種棋力的電腦陪你練，也能開房跟朋友對弈。',
    url: 'gomoku/', img: 'img/gomoku.webp', color: '#a8742f',
    cat: ['strategy', 'family', 'puzzle'], players: '2 人', time: '5～20 分', modes: ['電腦對手', '線上房間', '3D 立體', '職業禁手'],
    badge: '新遊戲', added: '2026-12-24',
  },
  {
    id: 'spot', name: '找不同', sub: '偵探放大鏡', icon: '🔍',
    desc: '兩張照片有 5～7 個地方不一樣，限時找出來！每局關卡都隨機產生，十種主題場景，還有放大鏡、小提示、直接告訴答案三種道具。',
    url: 'spot/', img: 'img/spot.webp', color: '#c8322b',
    cat: ['puzzle', 'family'], players: '1 人', time: '3～15 分', modes: ['單人闖關', '隨機關卡', '道具'],
    badge: '新遊戲', added: '2026-12-21',
  },
  {
    id: 'monopoly', name: '台灣大富翁', sub: '現金流', icon: '🎲',
    desc: '走遍台灣各縣市買地蓋房子，還要學會投資理財——被動收入超過每月支出就贏！',
    url: 'https://taiwan-monopoly-7ddd6.web.app/', img: 'img/monopoly.webp', color: '#e0a21e',
    cat: ['family', 'strategy'], players: '2～6 人', time: '30～90 分', modes: ['電腦對手', '線上房間', '3D 立體'],
    badge: '熱門', added: '2026-12-01',
  },
  {
    id: 'army-chess', name: '陸軍棋', sub: '3D 戰場', icon: '🎖️',
    desc: 'Q 版士兵在戰場上布陣廝殺！暗棋裁判制或翻棋，奪下對方軍旗就贏。',
    url: 'army/', img: 'img/army-chess.webp', color: '#c8322b',
    cat: ['strategy'], players: '2 人', time: '15～40 分', modes: ['電腦對手', '線上房間', '暗棋', '翻棋'],
    badge: '新遊戲', added: '2026-12-08',
  },
  {
    id: 'watermelon', name: '西瓜棋', sub: 'Q 版農場', icon: '🍉',
    desc: '切開的大西瓜就是棋盤，Q 版西瓜子在農田裡對決！把對方圍到無路可走就能吃掉。',
    url: 'watermelon/', img: 'img/watermelon.webp?v=2', color: '#e8394a',
    cat: ['puzzle', 'family', 'strategy'], players: '2 人', time: '5～15 分', modes: ['電腦對手', '線上房間', '3D 立體'],
    badge: '新遊戲', added: '2026-12-09',
  },
  {
    id: 'bigtwo', name: '大老二', sub: '台灣規則・鐵支壓單', icon: '🂡',
    desc: '梅花 3 先出、2 最大、黑桃最大！葫蘆、鐵支、同花順輪番上陣，最先出完的人贏，剩越多扣越重。',
    url: 'bigtwo/', img: 'img/bigtwo.webp', color: '#13615a',
    cat: ['party', 'family', 'strategy'], players: '4 人', time: '5～10 分', modes: ['電腦對手', '線上房間', '提示出牌'],
    badge: '新遊戲', added: '2026-12-24',
  },
  {
    id: 'doudizhu', name: '鬥地主', sub: '叫分搶地主・炸彈翻倍', icon: '💣',
    desc: '3 人一桌，叫分搶地主，兩個農民聯手對抗地主。飛機、連對、炸彈、王炸一出分數翻倍，春天再翻倍！',
    url: 'doudizhu/', img: 'img/doudizhu.webp', color: '#9a3a22',
    cat: ['party', 'family', 'strategy'], players: '3 人', time: '5～10 分', modes: ['電腦對手', '線上房間', '提示出牌'],
    badge: '新遊戲', added: '2026-12-24',
  },
  {
    id: 'sevens', name: '排7接龍', sub: '大 7 王座', icon: '7️⃣',
    desc: '教室裡一群同學圍著看！從 7 開始往上往下接，能出一定要出，最先出完 13 張的人坐上大 7 王座。',
    url: 'sevens/', img: 'img/sevens.webp', color: '#c0392b',
    cat: ['party', 'family'], players: '4 人', time: '5～10 分', modes: ['電腦對手', '線上房間', '五種牌形'],
    badge: '新遊戲', added: '2026-12-11',
  },
  {
    id: 'mahjong', name: '台灣麻將', sub: '12 生肖・十六張', icon: '🀄',
    desc: '第一人稱 3D 牌桌，選一個生肖上桌！吃碰槓胡都有專屬配音和五行特效，六組漂亮的牌任你換。',
    url: 'mahjong/', img: 'img/mahjong.webp', color: '#1f8a55',
    cat: ['party', 'family', 'strategy'], players: '2 或 4 人', time: '15～60 分', modes: ['電腦對手', '線上房間', '3D 立體', '生肖語音'],
    badge: '新遊戲', added: '2026-12-10',
  },
  {
    id: 'wild', name: '變色大戰', sub: '同色同號接龍', icon: '🎨',
    desc: '同色同號接著出，變色牌一出整張桌子跟著變色！12 位博士、教授、狀元喊牌對決，六組牌面隨你換。',
    url: 'wild/', img: 'img/wild.webp', color: '#f0353f',
    cat: ['party', 'family'], players: '2～8 人', time: '5～20 分', modes: ['電腦對手', '線上房間', '六種牌面', '角色語音'],
    badge: '新遊戲', added: '2026-12-10',
  },
  {
    id: 'bingo', name: '夜市賓果', sub: '3D 搖球機', icon: '🎱',
    desc: '進房挑賓果卡，最多買 4 張。手搖銅籠開出號碼，卡片自動畫圈，最先連成一條線，財神爺就牽著你出場！',
    url: 'bingo/', img: 'img/bingo.webp?v=2', color: '#d8342b',
    cat: ['party', 'family'], players: '2～20 人', time: '2～5 分', modes: ['電腦對手', '線上房間', '3D 立體'],
    badge: '新遊戲', added: '2026-12-10',
  },
  {
    id: 'xiangqi', name: '山水象棋', sub: '水墨 3D', icon: '🏞️',
    desc: '在湖心水榭的紅木棋桌上對弈，四周是水墨群峰、雲霧、仙鶴與荷花。四種棋力的電腦、提示、悔棋、中文棋譜。',
    url: 'xiangqi/', img: 'img/xiangqi.webp', color: '#b3241c',
    cat: ['strategy', 'family'], players: '2 人', time: '15～40 分', modes: ['電腦對手', '線上房間', '3D 立體', '棋譜'],
    badge: '新遊戲', added: '2026-12-09',
  },
  {
    id: 'banqi', name: '山水暗棋', sub: '翻棋 3D', icon: '🎴',
    desc: '三十二顆棋子全部蓋著，翻開才知道是誰！大吃小、兵剋帥、炮翻山，在同一座水墨湖心水榭裡跟電腦或好友鬥智鬥運氣。',
    url: 'banqi/', img: 'img/banqi.webp', color: '#8a5a2b',
    cat: ['strategy', 'family'], players: '2 人', time: '10～25 分', modes: ['電腦對手', '線上房間', '3D 立體', '翻棋'],
    badge: '新遊戲', added: '2026-12-15',
  },
  {
    id: 'blocks', name: '方塊領地', sub: '方塊搶地盤', icon: '🧱',
    desc: '用 21 種俄羅斯方塊形狀搶地盤！同色只能角碰角，堵住對手、放下最多格的人獲勝。雙人或四人大混戰。',
    url: 'blocks/', img: 'img/blocks.webp', color: '#3d8bff',
    cat: ['strategy', 'family', 'puzzle'], players: '2～4 人', time: '10～20 分', modes: ['電腦對手', '線上房間', '四人混戰'],
    badge: '新遊戲', added: '2026-12-09',
  },
  {
    id: 'armor-alley', name: '飛狼突擊隊', sub: 'Armor Alley', icon: '🚁',
    desc: '駕駛直升機、花錢派出坦克、飛彈車、步兵、工兵——護送運輸車衝進敵方基地！重現 1990 經典即時戰略。',
    url: 'armor/', img: 'img/armor-alley.webp', color: '#3b82f6',
    cat: ['strategy', 'party'], players: '1 人 vs 電腦', time: '5～20 分', modes: ['電腦對手', '即時戰略'],
    badge: '新遊戲', added: '2026-12-09',
  },
];

// 後台、分享卡、意見回報顯示的遊戲名稱：新遊戲只要列在上面就會自動有
for (const g of GAMES) if (!GAME_NAMES[g.id]) GAME_NAMES[g.id] = g.name;

// 還沒上架、先放在架上的預告（空格會自動補「新遊戲開發中」）
export const COMING = [
  { icon: '♟️', name: '下一款桌遊', hint: '想玩什麼？留言告訴我' },
];

export const CATS = [['all', '全部'], ['strategy', '策略'], ['family', '家庭'], ['party', '派對'], ['puzzle', '益智']];
