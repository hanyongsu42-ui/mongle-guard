// cast.js ── 배역표. 어떤 수호령을 어떤 몽글이가 맡는지, 적('식어 버린 김')은 어떻게 생겼는지.
// 몽글이 그림은 몽글탕 원본(mongle-art.js)을 그대로 쓴다. 배역은 config.js 의 THEME.cast 번호만 바꾸면 바뀐다.
import Art from './mongle-art.js';
import { THEME, BALANCE as B } from './config.js';

const { SHAPE, FRIENDS } = Art;
const VIEW = '-5 -7 110 110';
const wrap = (inner) => `<svg xmlns="http://www.w3.org/2000/svg" width="220" height="220" viewBox="${VIEW}">${inner}</svg>`;

/** 속성 표시: 색을 구별하기 어려운 사람도 알아보도록 왼쪽 위에 작은 문양을 단다 */
const MARK = {
  fire: '<path d="M0-6.500C4-3 5-1 5 1.800 5 5 2.800 6.500 0 6.500S-5 5-5 1.800C-5-.5-3.500-1.500-2-3-1-4-.5-5 0-6.500Z" fill="#fff"/>',
  frost: '<path d="M0-6.500V6.500M-5.600-3.250L5.600 3.250M-5.600 3.250L5.600-3.250" stroke="#fff" stroke-width="2.200" stroke-linecap="round"/>',
  bolt: '<path d="M2-7L-4.500 1.200H-.6L-2 7 4.500-1.800H.6Z" fill="#fff"/>',
  wind: '<path d="M-6-2H2a2.600 2.600 0 1 0-2.600-2.600M-6 2H4a2.400 2.400 0 1 1-2.400 2.400" stroke="#fff" stroke-width="2.100" stroke-linecap="round" fill="none"/>',
  moon: '<path d="M1.500-6.300A6.500 6.500 0 1 0 6.300 2.200 5.400 5.400 0 0 1 1.500-6.300Z" fill="#fff"/>',
  earth: '<path d="M0-6.500L6 0 0 6.500-6 0Z" fill="#fff"/>',
};
const badge = (el) => `<g transform="translate(9 12)"><circle r="12" fill="${THEME.colors[`${el}Mark`]}" stroke="#fff" stroke-width="2.400"/>${MARK[el]}</g>`;

// 공격할 때는 눈을 반짝 뜨거나 방긋 웃는다
const mood = (i, frame) => (frame ? (FRIENDS[i].e === 'happy' ? 'open' : 'happy') : undefined);

// ── 적: 온기를 잃고 식어 버린 김. 몽글이와 같은 몸(SHAPE)에 차가운 색과 뾰로통한 눈
const FOE = {
  bean: { s: 'curl', c: ['#9A98DC', '#403C86'] },
  bird: { s: 'wave', c: ['#7FC1E6', '#27578F'] },
  mole: { s: 'bun', c: ['#A08FC4', '#4B3A78'] },
  mushroom: { s: 'puff', c: ['#E08DB6', '#84306A'], calm: 1 },
  slime: { s: 'two', c: ['#B68BE8', '#5B2F9E'] },
  mini: { s: 'drop', c: ['#C79BEE', '#7142B0'] },
  bat: { s: 'flame', c: ['#EE7F93', '#8A2748'] },
  boss: { s: 'bun', c: ['#6E83D6', '#1D1D58'] },
};
function foeEyes(calm, big) {
  const r = big ? 7.4 : 5.6;
  return [-1, 1].map((k) => {
    const x = 49.500 + k * 12.500;
    return `<ellipse cx="${x}" cy="62" rx="${r}" ry="${r * 1.1}" fill="#FFE59A"/><ellipse cx="${x - k * 0.8}" cy="63.500" rx="${r * 0.42}" ry="${r * 0.55}" fill="#14163C"/>${calm ? '' : `<path d="M${x - k * 7.500} ${58.500}L${x + k * 8} ${50.500}" stroke="#14163C" stroke-width="4" stroke-linecap="round"/>`}`;
  }).join('');
}
function foe(id, frame) {
  const f = FOE[id], a = Art.uid(), b = Art.uid(), d = SHAPE[f.s];
  let back = '', front = '';
  if (id === 'bird') front = `<path d="M${frame ? 0 : 3} 48h8M${frame ? 3 : -1} 60h7M${frame ? 0 : 4} 72h6" stroke="#CDEBFF" stroke-width="3" stroke-linecap="round"/>`;
  if (id === 'mole') front = '<path d="M17 47L25 24 40 11 61 11 75 23 83 47Q50 35 17 47Z" fill="#DDF3FF" stroke="#14163C" stroke-width="3.600" stroke-linejoin="round"/><path d="M40 11L38 38M61 11L62 38M25 24L38 28 62 28 75 23" stroke="#8CC4EA" stroke-width="2.600" fill="none" stroke-linejoin="round"/><path d="M29 25L41 15" stroke="#fff" stroke-width="4" stroke-linecap="round"/>';
  if (id === 'mushroom') front = '<circle cx="50" cy="35" r="9.500" fill="#C9FFE2" stroke="#14163C" stroke-width="3"/><path d="M50 30V40M45 35H55" stroke="#2C9A66" stroke-width="3.600" stroke-linecap="round"/>';
  if (id === 'slime') front = '<path d="M52 40V88" stroke="#E4CBFF" stroke-width="3" stroke-dasharray="4 6" stroke-linecap="round"/>';
  if (id === 'bat') { const y = frame ? 20 : -14; back = [-1, 1].map((k) => `<path d="M${50 + k * 26} 56Q${50 + k * 44} ${36 + y} ${50 + k * 54} ${46 + y}Q${50 + k * 50} ${56 + y} ${50 + k * 46} ${62 + y * 0.6}Q${50 + k * 40} ${66 + y * 0.4} ${50 + k * 36} ${72 + y * 0.2}Q${50 + k * 30} 78 ${50 + k * 24} 76Z" fill="#7A2347" stroke="#14163C" stroke-width="3.400" stroke-linejoin="round"/>`).join(''); }
  if (id === 'boss') {
    back = '<path d="M8 96Q-4 60 16 44H84Q104 60 92 96 82 86 72 96 61 86 50 96 39 86 28 96 18 86 8 96Z" fill="#3A1D66" stroke="#14163C" stroke-width="3.600" stroke-linejoin="round"/>';
    front = `<path d="M26 34L21 6 35 18 50-1 65 18 79 6 74 34Q50 43 26 34Z" fill="#C6ECFF" stroke="#14163C" stroke-width="3.800" stroke-linejoin="round"/><path d="M35 18L38 36M50-1V38M65 18L62 36" stroke="#7DB9E6" stroke-width="2.400"/><path d="M50 14l3 6 6.500 1-4.700 4.600 1.100 6.500L50 29l-5.900 3.100 1.100-6.500-4.700-4.600 6.500-1Z" fill="#FFE59A" stroke="#14163C" stroke-width="1.800" stroke-linejoin="round"/>`;
  }
  const mouth = id === 'boss' ? `<path d="M36 74Q50 ${frame ? 92 : 85} 64 74 50 79 36 74Z" fill="#14163C"/><path d="M40 76l3.500 5 3-4M60 76l-3.500 5-3-4" fill="#fff"/>`
    : f.calm ? '<path d="M46 74h7" stroke="#14163C" stroke-width="3" stroke-linecap="round"/>' : '<path d="M44.500 76q5-5 10 0" stroke="#14163C" stroke-width="3.200" fill="none" stroke-linecap="round"/>';
  return `<defs>${Art.grad(a, [[0.2, f.c[0]], [1, f.c[1]]], 'x1=".3" y1="0" x2=".55" y2="1"')}<clipPath id="${b}"><path d="${d}"/></clipPath></defs>${back}` +
    `<path d="${d}" fill="none" stroke="#C3D0FF" stroke-width="8" stroke-linejoin="round" opacity=".5"/><path d="${d}" fill="url(#${a})" stroke="#14163C" stroke-width="3.800" stroke-linejoin="round"/>` +
    `<g clip-path="url(#${b})"><path d="M22 60C22 51 27 46 34 44" stroke="#fff" stroke-width="5" stroke-linecap="round" fill="none" opacity=".45"/></g>${front}${foeEyes(f.calm, id === 'boss')}${mouth}`;
}

/** kind: tower(랭크 5 는 id 뒤에 5) | hero | enemy. mark: 속성 표시를 붙일지 */
export function castSvg(kind, id, frame = 0, mark = false) {
  if (kind === 'enemy') return wrap(foe(id, frame));
  if (kind === 'hero') return wrap(Art.body(THEME.cast.hero[id], mood(THEME.cast.hero[id], frame)));
  if (kind === 'friend') return wrap(Art.body(id, mood(id, frame)));
  const r5 = id.endsWith('5'), base = r5 ? id.slice(0, -1) : id, i = THEME.cast.tower[base][r5 ? 1 : 0];
  return wrap(Art.body(i, mood(i, frame)) + (mark ? badge(B.towers[base].element) : ''));
}
/** 아직 못 만난 항목: 몸의 그림자만 */
export function castShadow(kind, id) {
  const s = kind === 'enemy' ? FOE[id].s : FRIENDS[kind === 'hero' ? THEME.cast.hero[id] : THEME.cast.tower[id][0]].s;
  return wrap(`<path d="${SHAPE[s]}" fill="#0C1126" stroke="#33407F" stroke-width="3"/>`);
}
export const ENEMY_KEYS = Object.keys(FOE);
export const itemPic = (k) => (k === 'yuzu' ? Art.yuzu().replace('class="yz"', 'class="item-pic"') : Art.item(k));
export { Art };
