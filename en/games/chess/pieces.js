// 自己畫的棋子（48×48），白棋、黑棋同一套形狀
const A = {
  p: '<circle cx="24" cy="14.500" r="6.500"/><path d="M18 22h12l-1.500 4.500c.5 5 3 8 5 11H14.500c2-3 4.500-6 5-11z"/><path d="M12 37h24v5H12z"/>',
  r: '<path d="M12.500 8h5.500v4h3.500V8h5v4H30V8h5.500v10l-3.500 3v13h-16V21l-3.500-3z"/><path d="M16 21h16M16 33h16" fill="none"/><path d="M11 35h26v7H11z"/>',
  n: '<path d="M14 37c0-8 7-11 7.500-16.500-3 .8-5 3.500-8.500 3.300-2.500-.2-4-2.800-2.700-4.800L16 11l-.5-5 5 3.300C30 9 36.500 17 35.500 37z"/><circle class="e" cx="19.500" cy="15" r="1.600"/><path d="M28 13.500c4 4 5 11 4.500 19" fill="none"/><path d="M11 37h27v5H11z"/>',
  b: '<circle cx="24" cy="7" r="2.800"/><path d="M24 9.500c7 5 9.500 10 8.500 15.500-.5 2.500-2.500 4-4 5.500h-9c-1.500-1.500-3.500-3-4-5.500C14.500 19.500 17 14.500 24 9.500z"/><path d="M24 15v9M20 19.500h8" fill="none"/><path d="M18 31h12l2 6H16z"/><path d="M11.500 37h25v5h-25z"/>',
  q: '<path d="M10 14l5 13 2.500-16L24 25l6.500-14L33 27l5-13-3 20H13z"/><circle cx="10" cy="12.500" r="2.700"/><circle cx="17.500" cy="9" r="2.700"/><circle cx="24" cy="8" r="2.700"/><circle cx="30.500" cy="9" r="2.700"/><circle cx="38" cy="12.500" r="2.700"/><path d="M12 35h24v7H12z"/>',
  k: '<path d="M22 4h4v4h4v4h-4v5h-4v-5h-4V8h4z"/><path d="M24 17c3-4 13-4 14 3 .8 5.500-4 9-5 14H15c-1-5-5.800-8.500-5-14 1-7 11-7 14-3z"/><path d="M24 18v12" fill="none"/><path d="M12 35h24v7H12z"/>',
};
export const piece = (ch, x = '') => `<svg class="pc ${ch === ch.toUpperCase() ? 'w' : 'b'} ${x}" viewBox="0 0 48 48" aria-hidden="true">${A[ch.toLowerCase()]}</svg>`;
