// Plankade 的遊戲清單：以後加新遊戲，在這裡加一筆，再到 en/build.mjs 加一行 game('代號')
export const GAMES = [
  { id: 'sketch', name: 'Sketch Shanty', line: 'One of you draws, everyone else shouts guesses. Terrible artists very welcome.', players: '2–8 players', time: '10–20 min', color: '#cf6a45', alt: 'An easel on a pier with a half-finished drawing of a boat' },
  { id: 'chess', name: 'Driftwood Chess', line: 'The full game, with a friend or a patient bot. No account, no ratings, no fuss.', players: '1–2 players', time: '10–40 min', color: '#3f7f78', alt: 'Chess pieces on a weathered wooden board' },
  { id: 'gomoku', name: 'Tideline Gomoku', line: 'Black stones, white stones, first to five in a row. A minute to learn, years to master.', players: '1–2 players', time: '5–20 min', color: '#b07a35', alt: 'Black and white stones on a thick wooden Gomoku board' },
  { id: 'wild', name: 'Hue Hustle', line: 'Match the color or the number. Play a wild and the whole table changes with you.', players: '2–8 players', time: '5–20 min', color: '#e8433f', alt: 'A hand of bright cards around a colored table' },
  { id: 'bingo', name: 'Night Market Bingo', line: 'Pick your cards, watch the brass cage spin, and shout first.', players: '2–20 players', time: '2–5 min', color: '#e39a1c', alt: 'A brass bingo cage in front of a night market prize stall' },
  { id: 'fleet', name: 'Foghorn Fleet', line: 'Hide five warships, then bomb theirs first.', players: '1–2 players', time: '5–10 min', color: '#4c7f99', alt: 'Warships seen from above on a blue sea, one of them exploding' },
  { id: 'four', name: 'Four Afloat', line: 'Let your buoys float up and line up four first.', players: '1–2 players', time: '3–5 min', color: '#2f7f9e', alt: 'Striped and starred buoys floating over a coral reef with a shark and a sea turtle' },
  { id: 'dice', name: 'Dockside Dice', line: 'Five dice, three rolls, thirteen lines to fill. Push your luck.', players: '1–6 players', time: '10–20 min', color: '#d0563c', alt: 'Five dice tumbling across a red tray' },
  { id: 'bridge', name: 'Lantern Bridge', line: 'Real contract bridge, with a partner who explains every bid. New players welcome.', players: '1–4 players', time: '15–30 min', color: '#3b7a67', alt: 'A fan of five playing cards, ace to ten, on green felt' },
  { id: 'blocks', name: 'Block Turf', line: 'Claim the board with 21 pieces that only meet at the corners.', players: '1–4 players', time: '10–20 min', color: '#1c8f86', alt: 'A board filling up with blue, yellow, red and green pieces' },
  { id: 'smugglers', name: 'Word Smugglers', line: 'One word, one number, and a crew that has to read your mind. Mind the Kraken.', players: '4–10 players', time: '10–20 min', color: '#a9713f', alt: 'Wooden crates stacked on a dock with one tentacle reaching up' },
];
