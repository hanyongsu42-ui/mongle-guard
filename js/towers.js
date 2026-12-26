// towers.js ── 타워(수호령) 6종, 피해 공식, 인접 시너지·오라 계산. DOM 비의존.
import { BALANCE as B } from './config.js';

export const TOWER_IDS = ['fox', 'toad', 'squirrel', 'owl', 'deer', 'turtle'];
export const SYNERGY_IDS = ['bond', 'steam', 'gale', 'grace'];

export const COLS = B.field.cols;
export const BUILD_ROWS = B.field.buildBottom - B.field.buildTop + 1;
export const CELLS = COLS * BUILD_ROWS;

export const cellCol = (i) => i % COLS;
export const cellRow = (i) => Math.floor(i / COLS) + B.field.buildTop;
export const cellX = (i) => cellCol(i) + 0.5;
export const cellY = (i) => cellRow(i) + 0.5;
export function cellAt(x, y) {
  const c = Math.floor(x), r = Math.floor(y) - B.field.buildTop;
  if (c < 0 || c >= COLS || r < 0 || r >= BUILD_ROWS) return -1;
  return r * COLS + c;
}

/**
 * 피해 공식(기획서 §5-12).
 *   (기본 × 랭크) × (1 + 메타 + 가호 + 오라 + 시너지 + 약점) × 방어 × 보스랭크5
 * 가산 그룹은 상한 +150%, 곱연산은 뒤의 두 개만.
 */
export function computeDamage({ base, rank, add = 0, weak = false, extra = 0, armor = 1, bossRank5 = false }) {
  const sum = Math.min(B.damage.addCap, add + extra + (weak ? B.damage.weakBonus : 0));
  return base * B.rank.mul[rank] * (1 + sum) * armor * (bossRank5 ? B.damage.bossRank5Mul : 1);
}

export function canMerge(a, b) {
  return !!a && !!b && a !== b && a.type === b.type && a.rank === b.rank && a.rank < B.rank.max;
}

const D4 = [[0, -1], [-1, 0], [1, 0], [0, 1]];
const D8 = [...D4, [-1, -1], [1, -1], [-1, 1], [1, 1]];

export function neighbor(i, dx, dy) {
  const c = (i % COLS) + dx, r = Math.floor(i / COLS) + dy;
  if (c < 0 || c >= COLS || r < 0 || r >= BUILD_ROWS) return -1;
  return r * COLS + c;
}

/** 두 타워가 붙어 있을 때 생기는 시너지 목록(순서 무관) */
export function pairSynergies(a, b) {
  const ea = B.towers[a].element, eb = B.towers[b].element;
  const out = [];
  if (ea === eb) out.push('bond');
  const has = (x, y) => (ea === x && eb === y) || (ea === y && eb === x);
  if (has('fire', 'frost')) out.push('steam');
  if (has('bolt', 'wind')) out.push('gale');
  if ((ea === 'moon') !== (eb === 'moon')) out.push('grace');
  return out;
}

/**
 * 격자 전체의 시너지·오라를 다시 계산해 각 타워에 써 넣는다.
 * mods = { dmg, speed, chain, aura }  (메타·가호 합계)
 * 반환: 연결선 목록 [{a, b, kinds}]
 */
export function recalcGrid(grid, mods) {
  const links = [];
  for (let i = 0; i < CELLS; i++) {
    const t = grid[i];
    if (!t) continue;
    t.syn = { bond: false, steam: false, gale: false, grace: false };
    t.auraSum = 0;
  }
  for (let i = 0; i < CELLS; i++) {
    const t = grid[i];
    if (!t) continue;
    // 오른쪽·아래만 보면 모든 쌍을 한 번씩 센다
    for (const [dx, dy] of [[1, 0], [0, 1]]) {
      const j = neighbor(i, dx, dy);
      if (j < 0 || !grid[j]) continue;
      const kinds = pairSynergies(t.type, grid[j].type);
      if (!kinds.length) continue;
      links.push({ a: i, b: j, kinds });
      for (const k of kinds) {
        if (k === 'grace') { // 사슴 자신은 공격이 없으므로 상대만 혜택
          if (t.type === 'deer') grid[j].syn.grace = true; else t.syn.grace = true;
        } else { t.syn[k] = true; grid[j].syn[k] = true; }
      }
    }
    // 사슴 오라: 가장 강한 1개 100% + 나머지 50%
    if (t.type !== 'deer') {
      let best = 0, sum = 0;
      for (let k = 0; k < 8; k++) {
        const j = neighbor(i, D8[k][0], D8[k][1]);
        if (j < 0 || !grid[j] || grid[j].type !== 'deer') continue;
        const d = grid[j];
        if (k >= 4 && !(d.rank === 5 && B.towers.deer.r5.diagonal)) continue;
        const v = B.towers.deer.aura[d.rank];
        sum += v; if (v > best) best = v;
      }
      t.auraSum = (best + (sum - best) * B.towers.deer.auraExtra) * (1 + (mods.aura || 0));
    }
  }
  for (let i = 0; i < CELLS; i++) if (grid[i]) applyStats(grid[i], mods);
  return links;
}

/** 타워 1기의 최종 전투 수치 */
export function applyStats(t, mods) {
  const d = B.towers[t.type];
  const s = t.syn || {};
  const r5 = t.rank === 5 ? d.r5 : {};
  const S = B.synergy;
  t.add = (mods.dmg || 0) + t.auraSum + (s.steam ? S.steam.dmg : 0) + (s.grace ? S.grace.dmg : 0);
  t.speed = 1 + (mods.speed || 0) + (s.bond ? S.bond.speed : 0);
  t.interval = d.interval / t.speed;
  t.range = d.range ? d.range + (t.rank - 1) * B.rank.rangePerRank : 0;
  t.element = d.element;
  if (t.type === 'toad') {
    t.radius = d.radius * (r5.radiusMul || 1) + (s.steam ? S.steam.toadRadius : 0);
    t.slow = r5.slow || d.slow;
    t.slowSec = (r5.slowSec || d.slowSec) * (1 + (mods.slowSec || 0));
  } else if (t.type === 'squirrel') {
    t.chain = (r5.chain || d.chain) + (s.gale ? S.gale.chain : 0) + (mods.chain || 0);
  } else if (t.type === 'owl') {
    t.pierce = (r5.pierce || d.pierce) + (s.gale ? S.gale.pierce : 0) + (mods.chain || 0);
    t.knock = r5.knock || 0;
  } else if (t.type === 'turtle') {
    t.stun = r5.stun || d.stun;
    t.knock = r5.knock || d.knock;
  }
}

/** 정보 팝업·도감용 단일 대상 초당 피해 */
export function towerDps(t) {
  const d = B.towers[t.type];
  if (!d.dmg) return 0;
  const hit = computeDamage({ base: d.dmg, rank: t.rank, add: t.add });
  const volley = t.type === 'fox' && t.rank === 5 ? d.r5.volley * d.r5.volleyDmg : 1;
  return (hit * volley) / t.interval;
}
