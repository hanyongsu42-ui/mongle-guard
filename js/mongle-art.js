// 자동 생성: 몽글탕 js/art.js 원본 그대로(sha256 9608c3ceeb16). 직접 고치지 않는다.
// 다시 가져오기: node tools/import-mongle.mjs <몽글탕>/js/art.js
const module = { exports: {} };
/* ── 원본 시작 ── */
/* 그림은 모두 직접 그린 벡터(SVG)다. 외부 이미지, 글꼴 아이콘, 생성 이미지를 쓰지 않는다 */
(function (g, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else g.Art = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  var INK = '#17424F', n = 0;
  function uid() { return 'g' + (++n); } // 그러데이션마다 이름이 달라야 한 화면에 여럿이 있어도 섞이지 않는다
  function grad(id, stops, dir) {
    return '<linearGradient id="' + id + '" ' + (dir || 'x1="0" y1="0" x2="0" y2="1"') + '>' + stops.map(function (s) { return '<stop offset="' + s[0] + '" stop-color="' + s[1] + '"' + (s[2] === undefined ? '' : ' stop-opacity="' + s[2] + '"') + '/>'; }).join('') + '</linearGradient>';
  }

  /* ── 몽글이: 온천에서 피어난 김 요정. 머리 위 김의 모양이 저마다 다르다 ── */
  var END = 'C87 83 71 90 50 90C30 90 17 83 15 67Z';
  var SHAPE = {
    curl: 'M15 67C12 52 22 40 35 38C35 24 47 12 62 15C74 18 77 31 68 35C61 38 55 32 59 27C52 26 49 32 52 37C70 36 87 47 87 66' + END,
    wave: 'M87 67C90 52 80 40 67 38C67 24 55 12 40 15C28 18 25 31 34 35C41 38 47 32 43 27C50 26 53 32 50 37C32 36 15 47 15 66C15 83 31 90 52 90C72 90 85 83 87 67Z',
    two: 'M15 67C13 54 20 44 29 40C24 30 28 18 38 18C46 18 48 26 43 30C46 34 50 36 53 36C55 27 62 20 70 23C78 26 77 36 70 37C80 42 87 52 87 66' + END,
    tall: 'M18 68C16 54 24 44 34 40C38 32 38 22 32 14C46 12 58 20 60 33C61 36 63 38 66 40C78 45 85 55 84 68C83 83 70 90 50 90C31 90 20 83 18 68Z',
    puff: 'M14 68C12 56 18 48 27 45C27 33 38 26 48 29C56 20 72 24 73 37C73 39 73 41 72 43C82 46 88 56 87 68C86 83 71 90 50 90C30 90 16 83 14 68Z',
    bun: 'M15 67C13 53 23 42 39 39C31 33 33 17 49 16C65 16 68 33 60 39C76 41 87 52 87 66' + END,
    drop: 'M17 68C17 51 35 43 46 17C48 12 54 12 56 17C67 43 85 51 85 68C85 83 70 90 51 90C32 90 17 83 17 68Z',
    flame: 'M15 67C13 55 18 47 25 42C20 36 21 28 27 23C30 30 34 34 40 35C40 25 45 16 54 12C54 20 58 28 64 34C68 32 71 28 73 23C80 29 81 37 77 43C84 48 87 57 87 66' + END
  };
  function eyes(kind, ink) {
    var line = ' stroke="' + ink + '" stroke-width="3" fill="none" stroke-linecap="round"/>';
    var dot = function (x) { return '<ellipse cx="' + x + '" cy="62" rx="4.200" ry="5.400" fill="' + ink + '"/><circle cx="' + (x + 1.5) + '" cy="59.800" r="1.600" fill="#fff"/>'; };
    if (kind === 'sleep') return '<path d="M32 62q5 4.500 10 0M57 62q5 4.500 10 0"' + line;
    if (kind === 'happy') return '<path d="M32 64q5-6 10 0M57 64q5-6 10 0"' + line;
    if (kind === 'wink') return dot(37) + '<path d="M57 63q5-5 10 0"' + line;
    return dot(37) + dot(62);
  }

  // 작은 장식. 머리 위 물건 대신 몸에 스며든 풍경으로 저마다를 구별한다
  function flower(x, y, r, c, mid) { var o = ''; for (var i = 0; i < 5; i++) { var a = i * 1.2566 - 1.57; o += '<circle cx="' + (x + Math.cos(a) * r).toFixed(1) + '" cy="' + (y + Math.sin(a) * r).toFixed(1) + '" r="' + r * 0.78 + '" fill="' + c + '"/>'; } return '<g stroke="#fff" stroke-width="1">' + o + '</g><circle cx="' + x + '" cy="' + y + '" r="' + r * 0.55 + '" fill="' + mid + '"/>'; }
  function star(x, y, r, c) { return '<path d="M' + x + ' ' + (y - r) + 'q' + r * 0.18 + ' ' + r * 0.82 + ' ' + r + ' ' + r + 'q' + -r * 0.82 + ' ' + r * 0.18 + ' ' + -r + ' ' + r + 'q' + -r * 0.18 + ' ' + -r * 0.82 + ' ' + -r + ' ' + -r + 'q' + r * 0.82 + ' ' + -r * 0.18 + ' ' + r + ' ' + -r + 'Z" fill="' + c + '"/>'; }
  function leaf(x, y, c, turn) { return '<path transform="translate(' + x + ' ' + y + ') rotate(' + (turn || 0) + ')" d="M0 0C3-11 15-14 24-10C22 1 11 6 0 0Z" fill="' + c + '" stroke="#fff" stroke-width="1.400"/>'; }

  // 스테이지 10개마다, 그리고 출석으로 만나는 친구들. c: [밝은 쪽, 어두운 쪽, 스며든 빛]
  var FRIENDS = [
    { ko: '몽글', en: 'Wispy', s: 'curl', c: ['#FFFFFF', '#CBE0F1', '#FBC9B2'] },
    { ko: '복숭아', en: 'Peach', s: 'two', c: ['#FFF1E6', '#F6B394', '#FFE1C9'], e: 'sleep' },
    { ko: '쑥김', en: 'Sage', s: 'tall', c: ['#F1FFF8', '#97D5BF', '#E9F7C9'] },
    { ko: '유자', en: 'Citrus', s: 'curl', c: ['#FFFBE0', '#F3CB5C', '#FFF3B8'], e: 'wink', x: leaf(70, 15, '#5DB389', 10) },
    { ko: '장미', en: 'Rosy', s: 'two', c: ['#FFF0F2', '#EC9AAA', '#FFD9CC'], x: flower(74, 46, 4.6, '#E4708A', '#FFE0A0') },
    { ko: '솜이', en: 'Cotton', s: 'puff', c: ['#FFFFFF', '#DAE5EE', '#FFE4D2'], e: 'happy' },
    { ko: '바다김', en: 'Marina', s: 'wave', c: ['#EEF9FF', '#86C1E9', '#D2F5EE'] },
    { ko: '라떼', en: 'Latte', s: 'bun', c: ['#FFF6EA', '#D8B18A', '#FBE3C8'], e: 'sleep' },
    { ko: '라벤더', en: 'Lavender', s: 'flame', c: ['#F6F1FF', '#B6A2E6', '#FAD7E6'] },
    { ko: '밤김', en: 'Dusk', s: 'puff', c: ['#7F9FC6', '#345880', '#A9CDE6'], dark: 1, x: star(74, 34, 5, '#FFE9B0') + star(31, 41, 3.4, '#FFE9B0') },
    { ko: '목련', en: 'Magnolia', s: 'drop', c: ['#FFFFFF', '#E6D9E4', '#FFD6DF'], x: flower(73, 48, 5, '#FFF4F7', '#F3B6C6') },
    { ko: '이슬', en: 'Dewy', s: 'drop', c: ['#F0FFFE', '#82D8DA', '#E6FFF2'], e: 'happy' },
    { ko: '말차', en: 'Matcha', s: 'bun', c: ['#F6FBE4', '#A5C266', '#EAF2B4'], x: leaf(55, 17, '#6E9A3A', 0) },
    { ko: '노을', en: 'Sunset', s: 'wave', c: ['#FFE9B8', '#F2836C', '#FFC2D1'], e: 'sleep' },
    { ko: '단풍', en: 'Maple', s: 'flame', c: ['#FFE6D2', '#EA7A50', '#FFD08A'], e: 'happy' },
    { ko: '눈꽃', en: 'Snowflake', s: 'curl', c: ['#FFFFFF', '#ABD9F4', '#E3E4FF'], x: '<g transform="translate(76 49)" stroke="#5FAEDC" stroke-width="1.900" stroke-linecap="round"><path d="M0-7V7M-6-3.500L6 3.500M-6 3.500L6-3.500"/></g>' },
    { ko: '먹구름', en: 'Stormy', s: 'puff', c: ['#CBD4DE', '#76879C', '#E4D9F2'], x: '<path d="M76 38l-8 11h6l-3 9 10-12h-6l4-8Z" fill="#FFD56B" stroke="#fff" stroke-width="1.200"/>' },
    { ko: '무지개', en: 'Rainbow', s: 'tall', c: ['#FFF3F3', '#A9C8F5', '#FFE7F3'], m: [[0.1, '#FFB9B0'], [0.38, '#FFE3A1'], [0.6, '#BDEBC2'], [0.8, '#A9D6F7'], [1, '#CDB6F0']] },
    { ko: '자두', en: 'Plum', s: 'bun', c: ['#FBE9F5', '#C27DB2', '#FFC9D4'], e: 'wink', x: leaf(55, 17, '#5DB389', -8) },
    { ko: '벚꽃', en: 'Blossom', s: 'puff', c: ['#FFF8FA', '#F7BACF', '#FFE3EC'], x: flower(33, 43, 4.6, '#FFFFFF', '#F28CAA') + flower(74, 46, 3.6, '#FFFFFF', '#F28CAA') },
    { ko: '솔잎', en: 'Pine', s: 'flame', c: ['#E4F4E8', '#5C9F81', '#C9E8B0'] },
    { ko: '호박빛', en: 'Amber', s: 'wave', c: ['#FFF0CE', '#E8993A', '#FFDF9C'], e: 'happy' },
    { ko: '별똥별', en: 'Comet', s: 'curl', c: ['#B3C5F0', '#4C60AC', '#F3C6E8'], dark: 1, x: star(28, 44, 4.4, '#FFF0B8') + '<path d="M12 28L25 41" stroke="#FFF0B8" stroke-width="1.800" stroke-linecap="round" opacity=".8"/>' },
    { ko: '은하', en: 'Galaxy', s: 'two', c: ['#C6B1F2', '#50409A', '#F29AC8'], dark: 1, x: star(74, 47, 4, '#fff') + star(28, 49, 3, '#FFE9B0') + star(50, 45, 2.4, '#fff') },
    { ko: '탕장님', en: 'The Boss', s: 'bun', c: ['#FFFDF4', '#EFD59C', '#FFE9B8'], e: 'happy', x: '<path d="M36 19l-3-14 9 6 7-9 7 9 9-6-3 14q-13 5-26 0Z" fill="#FFC95C" stroke="#fff" stroke-width="1.600" stroke-linejoin="round"/><circle cx="49" cy="14" r="2.200" fill="#F0705C"/>' },
    { ko: '아침해', en: 'Daybreak', s: 'puff', c: ['#FFF3C9', '#FFA36C', '#FFD4C2'], e: 'happy', x: '<path d="M50 17v-6M30 24l-4-5M71 18l4-5M19 38l-6-3M81 34l6-3" stroke="#FFC95C" stroke-width="3" stroke-linecap="round"/>' },
    { ko: '달님', en: 'Moonlight', s: 'tall', c: ['#FFFEEE', '#E9DA98', '#D9E6FF'], e: 'sleep', x: '<path d="M78 22a10 10 0 1 0 9 15a8.500 8.500 0 0 1-9-15Z" fill="#FFE28A" stroke="#fff" stroke-width="1.200"/>' },
    { ko: '오로라', en: 'Aurora', s: 'flame', c: ['#D5FFEC', '#B49AF0', '#A6F0E0'], m: [[0.12, '#D9FFEE'], [0.42, '#8FE8D0'], [0.68, '#86BCF2'], [1, '#C29CF0']], x: star(72, 48, 3.4, '#fff') }
  ];
  var STREAKS = [3, 7, 30]; // 마지막 세 친구는 연속 출석 보상

  // 몽글이의 속그림. 100×100 칸을 쓴다
  function body(i, e) {
    var f = FRIENDS[i] || FRIENDS[0], a = uid(), b = uid(), c = uid(), d = SHAPE[f.s], ink = f.dark ? '#F2F8FF' : '#23364A';
    return '<defs>' + grad(a, f.m || [[0.35, f.c[0]], [1, f.c[1]]], 'x1=".3" y1="0" x2=".55" y2="1"') + '<clipPath id="' + b + '"><path d="' + d + '"/></clipPath><radialGradient id="' + c + '"><stop offset="0" stop-color="' + f.c[2] + '" stop-opacity=".95"/><stop offset="1" stop-color="' + f.c[2] + '" stop-opacity="0"/></radialGradient></defs>' +
      '<path d="' + d + '" fill="none" stroke="#fff" stroke-width="4.500" stroke-linejoin="round" opacity=".92"/><path d="' + d + '" fill="url(#' + a + ')"/>' +
      '<g clip-path="url(#' + b + ')"><ellipse cx="88" cy="78" rx="30" ry="34" fill="url(#' + c + ')"/><path d="M22 60C22 51 27 46 34 44" stroke="#fff" stroke-width="5" stroke-linecap="round" fill="none" opacity="' + (f.dark ? 0.45 : 0.85) + '"/></g>' +
      '<ellipse cx="28" cy="71" rx="5.500" ry="3.400" fill="#FF8F82" opacity=".6"/><ellipse cx="71" cy="71" rx="5.500" ry="3.400" fill="#FF8F82" opacity=".6"/>' + eyes(e || f.e, ink) +
      '<path d="M45.500 69q4 4.200 8 0" stroke="' + ink + '" stroke-width="2.700" fill="none" stroke-linecap="round"/>' + (f.x || '');
  }
  function mongle(i, opt) {
    opt = opt || {};
    return '<svg class="mongle' + (opt.cls ? ' ' + opt.cls : '') + '" viewBox="2 -2 98 96" aria-hidden="true">' + body(i, opt.e) + '</svg>';
  }

  // 온천물 색. 서로 헷갈리지 않게 밝기와 색상을 함께 벌려 두었다: water(가운데 색)로 이웃끼리의 거리를 잰다
  var BATHS = [
    { top: '#F6EBD6', water: '#E9D8B8', deep: '#D3B78C', ko: '우유탕', en: 'milk bath', mark: '유' },
    { top: '#A6D69B', water: '#82BE80', deep: '#579C62', ko: '쑥탕', en: 'mugwort bath', mark: '쑥' },
    { top: '#83C6F0', water: '#5AA6DE', deep: '#377DBE', ko: '바다탕', en: 'sea bath', mark: '바' },
    { top: '#FAB4C3', water: '#EE8FA5', deep: '#D3667F', ko: '장미탕', en: 'rose bath', mark: '장' },
    { top: '#FCE391', water: '#F5CE58', deep: '#DDA92E', ko: '유황탕', en: 'sulfur bath', mark: '황' },
    { top: '#C3B8F0', water: '#A296DF', deep: '#7C6FC4', ko: '라벤더탕', en: 'lavender bath', mark: '라' },
    { top: '#93A2AF', water: '#728391', deep: '#53636F', ko: '숯탕', en: 'charcoal bath', mark: '숯' },
    { top: '#F9AF80', water: '#EA8C57', deep: '#CB6833', ko: '황토탕', en: 'clay bath', mark: '흙' },
    { top: '#7EDCCB', water: '#4DBFAE', deep: '#2B9486', ko: '박하탕', en: 'mint bath', mark: '박' },
    { top: '#DE7F74', water: '#C35A54', deep: '#9A3B3C', ko: '홍차탕', en: 'black tea bath', mark: '홍' }
  ];

  var icon = {
    back: '<path d="M15 5l-7 7 7 7"/>', gear: '<path d="M4 8h9M17 8h3M4 16h3M11 16h9"/><circle cx="15" cy="8" r="2"/><circle cx="9" cy="16" r="2"/>',
    undo: '<path d="M8.500 5L4 9.500 8.500 14"/><path d="M4 9.500h10a5 5 0 010 10h-3"/>', map: '<path d="M4 6l5-2 6 2 5-2v14l-5 2-6-2-5 2ZM9 4v14M15 6v14"/>',
    bulb: '<path d="M9.500 18h5M10.500 21h3M12 3a6 6 0 0 0-3.500 10.900c.6.500 1 1.200 1 2.100h5c0-.9.4-1.600 1-2.100A6 6 0 0 0 12 3Z"/>',
    face: '<circle cx="12" cy="12" r="8.500"/><path d="M9 10.800v.1M15 10.800v.1M9 14.300q3 2.300 6 0"/>', help: '<path d="M9 9a3 3 0 1 1 4.200 2.700c-.8.4-1.200 1-1.200 1.800v.5M12 17.500v.1"/>',
    share: '<path d="M12 15V4M8 7.500L12 3.500l4 4"/><path d="M6 12v7h12v-7"/>', play: '<rect x="3" y="5" width="18" height="14" rx="4"/><path d="M10 9l5 3-5 3Z" fill="currentColor"/>',
    cal: '<rect x="4" y="5" width="16" height="15" rx="4"/><path d="M4 10h16M9 3v4M15 3v4"/>', bag: '<path d="M5.500 8.500h13l1 11.500h-15Z"/><path d="M9 11V7a3 3 0 0 1 6 0v4"/>',
    wave: '<path d="M3 9q3-3 6 0t6 0 6 0M3 15q3-3 6 0t6 0 6 0"/>'
  };
  function ic(name) { return '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true">' + icon[name] + '</svg>'; }

  // 남은 기회: 돌돌 말아 둔 수건 석 장
  var towel = '<svg class="towel" viewBox="0 0 36 12" aria-hidden="true"><rect x=".5" y=".5" width="35" height="11" rx="5.500" fill="#FFD9A8"/><path d="M8 .5v11M12 .5v11" stroke="#F0705C" stroke-width="1.800"/></svg>';
  function yuzu(no) {
    var a = uid();
    return '<svg class="yz' + (no ? ' no' : '') + '" viewBox="0 0 32 32" aria-hidden="true"><defs><radialGradient id="' + a + '" cx=".38" cy=".3" r=".8"><stop offset="0" stop-color="#FFEDB0"/><stop offset="1" stop-color="#F5A63A"/></radialGradient></defs><circle cx="16" cy="18" r="11.500" fill="url(#' + a + ')"/><path d="M16 8q3-6.500 10-5-1.500 7-10 5Z" fill="#4FAE86"/></svg>';
  }
  // 줄 숫자를 덮고 잠든 김
  var steam = '<svg class="steam-tag" viewBox="0 0 32 24" aria-hidden="true"><path d="M8 21a5.500 5.500 0 0 1-.6-11A7 7 0 0 1 20.500 7a6 6 0 0 1 4 14Z" fill="#F4FAFC"/><path d="M10 14.500q2 1.900 4 0M18 14.500q2 1.900 4 0" stroke="#23506A" stroke-width="1.600" fill="none" stroke-linecap="round"/></svg>';

  /* ── 아이템 그림. 48칸짜리 ── */
  var ITEM = {
    hint: function (a) { return grad(a, [[0, '#FFF3C4'], [1, '#F7B23F']], 'x1=".3" y1="0" x2=".7" y2="1"') + '|<path d="M24 5a14 14 0 0 0-8.500 25.100c1.700 1.300 2.500 2.900 2.500 4.900h12c0-2 .8-3.600 2.500-4.900A14 14 0 0 0 24 5Z" fill="url(#' + a + ')"/><path d="M18.500 38.500h11M20.500 43h7" stroke="#2F7388" stroke-width="3.600" stroke-linecap="round"/><path d="M16 17q1.500-5 6-6.500" stroke="#fff" stroke-width="3" stroke-linecap="round" fill="none"/><path d="M20 24l4 4 4-4" stroke="#C97A17" stroke-width="2.400" stroke-linecap="round" stroke-linejoin="round" fill="none"/>'; },
    soap: function (a) { return grad(a, [[0, '#C9F3E8'], [1, '#48B9A7']]) + '|<rect x="4" y="20" width="35" height="22" rx="10" fill="url(#' + a + ')"/><rect x="11" y="27" width="21" height="8" rx="4" fill="#fff" opacity=".5"/><g fill="#fff" stroke="#48B9A7" stroke-width="1.800"><circle cx="35" cy="15" r="7"/><circle cx="24" cy="10" r="4.500"/><circle cx="43" cy="26" r="3.500"/></g>'; },
    invite: function (a) { return grad(a, [[0, '#FFFDF6'], [1, '#F6DDBB']]) + '|<rect x="4" y="10" width="40" height="29" rx="6" fill="url(#' + a + ')" stroke="#E4BD8C" stroke-width="1.600"/><path d="M6 14l15.500 12.500a4 4 0 0 0 5 0L42 14" stroke="#E4BD8C" stroke-width="2.200" fill="none" stroke-linecap="round" stroke-linejoin="round"/><path d="M24 19.500c4.500 0 8 3.200 8 7.500s-3.500 7.500-8 7.500-8-3.200-8-7.500 3.500-7.500 8-7.500Z" fill="#E8604C"/><path d="M21 26v.1M27 26v.1" stroke="#fff" stroke-width="2.600" stroke-linecap="round"/><path d="M22 29.500q2 1.600 4 0" stroke="#fff" stroke-width="1.600" fill="none" stroke-linecap="round"/>'; },
    fan: function (a) { return grad(a, [[0, '#FFD9A8'], [1, '#EE7F62']]) + '|<path d="M24 41L3.500 23.500A27 27 0 0 1 44.500 23.500Z" fill="url(#' + a + ')"/><path d="M24 41L9.500 18M24 41L18.500 14.500M24 41L29.500 14.500M24 41L38.500 18" stroke="#fff" stroke-width="1.900" opacity=".85"/><path d="M10.500 29.500a18 18 0 0 1 27 0L24 41Z" fill="#17424F" opacity=".16"/><circle cx="24" cy="40.500" r="3.200" fill="#2F7388"/>'; },
    towel: function (a) { return grad(a, [[0, '#FFFDF6'], [1, '#FFCF95']]) + '|<rect x="3" y="13" width="42" height="23" rx="11.500" fill="url(#' + a + ')"/><path d="M27 13v23M33 13v23" stroke="#F0705C" stroke-width="3"/><path d="M14.500 18.500a6 6 0 1 0 5.500 6 3.600 3.600 0 1 0-3.600 3.600" stroke="#D99A5B" stroke-width="2.200" fill="none" stroke-linecap="round"/>'; },
    mix: function (a) { return grad(a, [[0, '#CDBFF5'], [1, '#7E70C9']]) + '|<path d="M24 16c12 0 20 7 20 16 0 8-9 12-20 12S4 40 4 32c0-9 8-16 20-16Z" fill="url(#' + a + ')"/><path d="M24 17C17 17 10 14 10 8c5-3 12 1 14 9 2-8 9-12 14-9 0 6-7 9-14 9Z" fill="#A99CE6" stroke="#fff" stroke-width="1.600" stroke-linejoin="round"/><path d="M24 18q-7 9-15 10M24 18q7 9 15 10" stroke="#fff" stroke-width="2" fill="none" stroke-linecap="round" opacity=".7"/><circle cx="24" cy="17" r="4" fill="#fff"/>'; }
  };
  function item(k) { var p = ITEM[k](uid()).split('|'); return '<svg class="item-pic" viewBox="0 0 48 48" aria-hidden="true"><defs>' + p[0] + '</defs>' + p[1] + '</svg>'; }

  /* ── 첫 화면: 해가 막 떠오르는 온천. 390×844가 기준이고, 넓은 화면을 위해 좌우로 더 그려 둔다 ── */
  function scene(main, left, right) {
    var sky = uid(), sea = uid(), sun = uid(), far = uid(), mid = uid();
    function at(i, x, y, w, cls, e) { return '<g class="' + cls + '"><svg x="' + x + '" y="' + y + '" width="' + w + '" height="' + w + '" viewBox="0 0 100 100" overflow="visible">' + body(i, e) + '</svg></g>'; }
    return '<svg viewBox="0 0 390 844" preserveAspectRatio="xMidYMax meet" overflow="visible" aria-hidden="true"><defs>' +
      grad(sky, [[0, '#357A90'], [0.4, '#6FA9B2'], [0.7, '#EDBB9C'], [1, '#FFE0BB']]) + grad(sea, [[0, '#FBD2AC'], [0.14, '#B5CFC4'], [0.42, '#5FA3AE'], [1, '#2F7388']]) +
      grad(far, [[0, '#B79CA6'], [1, '#DDB4A4']]) + grad(mid, [[0, '#6E97A0'], [1, '#93AFAC']]) +
      '<radialGradient id="' + sun + '"><stop offset="0" stop-color="#FFF7E4"/><stop offset=".3" stop-color="#FFEBC6" stop-opacity=".9"/><stop offset="1" stop-color="#FFDDAE" stop-opacity="0"/></radialGradient></defs>' +
      '<path d="M-500-600H1100V1H-500Z" fill="#357A90"/><rect x="-500" width="1600" height="500" fill="url(#' + sky + ')"/>' + [[40, 70], [96, 38], [150, 96], [322, 60], [352, 130], [270, 34], [24, 170]].map(function (p, i) { return '<circle cx="' + p[0] + '" cy="' + p[1] + '" r="' + (i % 3 ? 1 : 1.7) + '" fill="#fff" opacity=".6"/>'; }).join('') +
      '<circle cx="286" cy="352" r="170" fill="url(#' + sun + ')"/><circle cx="286" cy="352" r="31" fill="#FFFAEE"/>' +
      '<path d="M-500 420C-420 360-380 372-320 392S-220 344-160 362S-60 446-10 418C30 372 60 356 92 330C118 356 140 372 168 392C200 360 224 344 250 372C290 398 330 380 400 404S500 340 560 360S700 420 780 380S960 350 1100 410V500H-500Z" fill="url(#' + far + ')" opacity=".85"/><path d="M-500 436C-380 402-240 452-140 448S70 397 130 418S230 446 280 428S400 418 470 440S640 412 760 432S980 420 1100 440V500H-500Z" fill="url(#' + mid + ')"/><path d="M-500 470C-340 456-160 476-20 468S120 462 190 470S330 458 420 466S700 458 1100 470V500H-500Z" fill="#4C818E"/>' +
      '<rect x="-500" y="478" width="1600" height="367" fill="url(#' + sea + ')"/><g fill="#FFF8E6"><ellipse cx="286" cy="500" rx="64" ry="4" opacity=".95"/><ellipse cx="286" cy="516" rx="40" ry="3" opacity=".7"/><ellipse cx="286" cy="531" rx="22" ry="2.500" opacity=".5"/></g>' +
      at(right, 264, 402, 76, 'bob b2') + '<path d="M252 472q50 16 100 0" stroke="#fff" stroke-width="2.500" fill="none" opacity=".75" stroke-linecap="round"/>' +
      at(left, 24, 424, 66, 'bob b3') + '<path d="M14 486q42 14 86 0" stroke="#fff" stroke-width="2.500" fill="none" opacity=".7" stroke-linecap="round"/>' +
      at(main, 82, 362, 218, 'bob b1') + '<path d="M70 542q125 44 250 0q-20 34-125 40T70 542Z" fill="#7FB6BA" opacity=".7"/><path d="M46 548q146 52 292 0" stroke="#fff" stroke-width="3" fill="none" opacity=".85" stroke-linecap="round"/><path d="M86 572q106 28 212 0" stroke="#fff" stroke-width="2" fill="none" opacity=".45" stroke-linecap="round"/>' +
      at(5, 142, 292, 28, 'rise r1', 'sleep') + at(0, 44, 288, 22, 'rise r2', 'sleep') + at(5, 344, 258, 20, 'rise r3', 'sleep') + '</svg>';
  }

  return { body: body, mongle: mongle, scene: scene, grad: grad, uid: uid, SHAPE: SHAPE, FRIENDS: FRIENDS, STREAKS: STREAKS, BATHS: BATHS, ic: ic, towel: towel, yuzu: yuzu, steam: steam, item: item, INK: INK };
});
/* ── 원본 끝 ── */
export default module.exports;
