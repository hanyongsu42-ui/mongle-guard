// stages.js ── 스테이지 20개 데이터, 웨이브 스케줄러, 무한·일일 도전 생성. DOM 비의존.
import { BALANCE as B } from './config.js';
import { Rng, hashSeed, dailySeed } from './rng.js';

// 웨이브 표기: 글자 = 적 종류, 앞 글자가 주력(약 60%), 뒤는 보조
//   b 그림자 콩 · d 빠른 어둠새 · s 분열 슬라임 · m 갑옷 두더지 · h 치유 버섯 · w 날개 박쥐
//   'E:m' = 두더지 엘리트 1마리 포함, 'B2' = 보스 Lv2 포함
export const LETTER = { b: 'bean', d: 'bird', s: 'slime', m: 'mole', h: 'mushroom', w: 'bat' };

const T = [
  // ── 1세계 별지기 언덕 : 기본 문법
  { id: '1-1', waves: 'b|b|b|b|b', isNew: 'bean' },
  { id: '1-2', waves: 'b|bd|d|bd|db', isNew: 'bird', tower: 'toad' },
  { id: '1-3', waves: 'b|sb|bd|sb|sd', isNew: 'slime' },
  { id: '1-4', waves: 'bd|sb|mb|bs|dm|mbs', isNew: 'mole', tower: 'squirrel' },
  { id: '1-5', waves: 'bd|sb|mb|ds|ms|bs B1', shards: 50 },
  { id: '1-6', waves: 'd|mb|sb|dm|sm|dbs', tower: 'owl' },
  { id: '1-7', waves: 'bd|ms|d|sm|bds|md|msd' },
  // ── 2세계 구름 숲 : 힐러·박쥐, 구름에 가린 진입로
  { id: '2-1', waves: 'b|hb|dh|hm E:m|sh|bh|hms', isNew: 'mushroom', tower: 'deer', hero: 'mongi' },
  { id: '2-2', waves: 'bd|wb|sw|hm|wd|hs|wmh', isNew: 'bat' },
  { id: '2-3', waves: 'bs|wd|mh|sw|hb|mw|ds|bh B2', shards: 60 },
  { id: '2-4', waves: 'dw|sh|mb|wh|sd|mh|wd|smw' },
  { id: '2-5', waves: 'bh|ws|dm|bs|wd|mb|sh|wbm' },
  { id: '2-6', waves: 'sm|wm|mh|sw|mw E:m|mh|wm|ms|mwh' },
  { id: '2-7', waves: 'bw|hs|wm|dw|sh|ms|wd|hm|mdshw' },
  // ── 3세계 은하 나루 : 복합 편성, 매 웨이브 물살 레인
  { id: '3-1', waves: 'bw|sh|wm|mh|sm|dw|hs|mw|hw B3', tower: 'turtle' },
  { id: '3-2', waves: 'dw|mh|sb|wd|hs|mw|ds|wh|msh' },
  { id: '3-3', waves: 'bs|wh|dm|sh|mw E:h|dw|hs|mb|wd|smh' },
  { id: '3-4', waves: 'dw|sh|mb|wh|ds|mh|wd|sm|hw|dmh' },
  { id: '3-5', waves: 'bh|dw|ms|hw|sd|mh|wd|sh|mw|ds|hmw', shards: 70 },
  { id: '3-6', waves: 'bd|wh|ms|dw|sh|mb|wd|hs|mw|ds|whm|bh E:m B5' },
];

export const WORLDS = [
  { id: 1, key: 'hill', from: 1, to: 7 },
  { id: 2, key: 'cloud', from: 8, to: 14 },
  { id: 3, key: 'river', from: 15, to: 20 },
];
export const worldOf = (n) => (n <= 7 ? 1 : n <= 14 ? 2 : 3);

function parseWave(text) {
  const w = { mains: [], elite: null, boss: 0 };
  for (const tok of text.split(' ')) {
    if (tok.startsWith('E:')) w.elite = LETTER[tok.slice(2)];
    else if (/^B\d$/.test(tok)) w.boss = Number(tok[1]);
    else w.mains = [...tok].map((c) => LETTER[c]);
  }
  return w;
}

export const STAGES = T.map((s, i) => {
  const n = i + 1;
  const waves = s.waves.split('|').map(parseWave);
  const pool = [...new Set(waves.flatMap((w) => w.mains))];
  return {
    n, id: s.id, world: worldOf(n), waves, waveCount: waves.length, pool,
    hpMul: Math.round(Math.pow(B.stage.hpBase, i) * 100) / 100,
    pressure: B.stage.pressure[i],
    isNew: s.isNew || null, tower: s.tower || null, hero: s.hero || null,
    bonusShards: s.shards || 0,
    boss: waves.some((w) => w.boss), elite: waves.some((w) => w.elite),
  };
});
export const stageById = (id) => STAGES.find((s) => s.id === id);

/** 스테이지 웨이브의 적 수(호위 비율 적용 후) */
export function waveCount(stage, w) {
  const S = B.stage, def = stage.waves[w - 1];
  let c = (S.countBase + S.countPerWave * w + Math.floor(stage.n / S.stagePerCount)) * stage.pressure;
  if (def.boss) c *= S.escortBoss; else if (def.elite) c *= S.escortElite;
  return Math.max(2, Math.round(c));
}
export const spawnGap = (stage) => (stage.n === 1 ? B.stage.tutorial.gap : Math.max(B.stage.spawnMin, B.stage.spawnBase - B.stage.spawnPerStage * stage.n) / Math.max(1, stage.pressure));

const MIX = [[1], [0.62, 0.38], [0.45, 0.3, 0.25], [0.34, 0.26, 0.22, 0.18], [0.24, 0.2, 0.2, 0.18, 0.18]];

function schedule({ def, count, gap, rng, world, countMul = 1 }) {
  const n = Math.max(2, Math.round(count * countMul));
  const mix = MIX[def.mains.length - 1];
  const types = [];
  def.mains.forEach((t, i) => { for (let k = 0; k < Math.round(n * mix[i]); k++) types.push(t); });
  while (types.length < n) types.push(def.mains[0]);
  types.length = n;
  for (let i = n - 1; i > 0; i--) { const j = rng.int(i + 1); [types[i], types[j]] = [types[j], types[i]]; }

  const spawns = [];
  let bag = [], t = 0, last = -1;
  const lane = () => {              // 5레인을 고르게 쓰되 순서는 섞는다
    if (!bag.length) bag = [0, 1, 2, 3, 4];
    let k = rng.int(bag.length);
    if (bag[k] === last && bag.length > 1) k = (k + 1) % bag.length;
    last = bag.splice(k, 1)[0];
    return last;
  };
  for (const type of types) {
    spawns.push({ t, type, lane: lane(), elite: false, boss: 0 });
    t += gap * rng.range(1 - B.stage.spawnJitter, 1 + B.stage.spawnJitter);
  }
  if (def.elite) spawns.push({ t: t * 0.45, type: def.elite, lane: 1 + rng.int(3), elite: true, boss: 0 });
  if (def.boss) spawns.push({ t: t * 0.3, type: 'boss', lane: 2, elite: false, boss: def.boss });
  spawns.sort((a, b) => a.t - b.t);
  return {
    spawns, mains: def.mains, boss: def.boss, elite: def.elite, count: spawns.length,
    current: world === 3 ? rng.int(5) : -1,
  };
}

// 적 종류·수는 표로 고정, 레인 순서·섞임만 판 시드(runSeed)로 달라진다.
export function buildStageWave(stage, w, rules = {}, runSeed = 0) {
  const rng = new Rng(hashSeed('stage', stage.id, w, runSeed));
  let def = stage.waves[w - 1];
  if (rules.bossWaves) {
    const at = rules.bossWaves.map((x) => Math.min(x, stage.waveCount));
    const lvl = def.boss || (at.includes(w) ? stage.world : 0);
    def = { ...def, boss: lvl };
  }
  return schedule({
    def, count: waveCount(stage, w), gap: spawnGap(stage), rng, world: stage.world,
    countMul: rules.count || 1,
  });
}

// ── 무한 웨이브
export function endlessHpMul(w) {
  const E = B.endless;
  const early = Math.min(w - 1, E.earlyWaves - 1), late = Math.max(0, w - E.earlyWaves);
  return E.hpStart * Math.pow(E.hpEarly, early) * Math.pow(E.hpLate, late);
}
export function buildEndlessWave(w, seed) {
  const E = B.endless;
  const rng = new Rng(hashSeed('endless', seed, w));
  const pool = ['bean', 'bird'];
  if (w > 2) pool.push('slime');
  if (w > 4) pool.push('mole');
  if (w > 6) pool.push('mushroom');
  if (w > 8) pool.push('bat');
  const k = w < 4 ? 1 + (w % 2) : w < 12 ? 2 : 3;
  const def = {
    mains: rng.sample(pool, Math.min(k, pool.length)), elite: w > 7 && w % 5 === 3 ? rng.pick(pool) : null,
    boss: w % E.bossEvery === 0 ? Math.min(5, w / E.bossEvery) : 0,
  };
  let count = Math.min(E.countMax, E.countBase + E.countPerWave * w);
  if (def.boss) count *= B.stage.escortBoss;
  return schedule({ def, count, gap: Math.min(E.spawnBase, E.waveSec / count), rng, world: endlessWorld(w) });
}
export const endlessWorld = (w) => 1 + (Math.floor((w - 1) / 10) % 3);

// ── 일일 도전: 날짜 하나로 스테이지·룰·덱이 정해진다(순수 함수)
export const DAILY_RULES = [
  { id: 'twinBoss', frostImmune: true, bossWaves: [3, 7], hp: 0.8 },
  { id: 'richDust', regen: 1.5, hp: 1.3 },
  { id: 'rush', speed: 1.2, hp: 0.85 },
  { id: 'swarm', count: 1.4, hp: 0.72 },
  { id: 'glass', towerDmg: 0.35, gateMul: 0.5 },
  { id: 'blessing', boonEvery: 2, hp: 1.25 },
  { id: 'comet', cooldown: 0.5, hp: 1.15 },
  { id: 'bargain', summonCost: 3, hp: 1.2 },
];
export function dailyChallenge(key, towerIds) {
  const seed = dailySeed(key);
  const rng = new Rng(hashSeed('daily', seed));
  const stage = STAGES[rng.int(STAGES.length)];
  const rule = DAILY_RULES[rng.int(DAILY_RULES.length)];
  const deck = rng.sample(towerIds.filter((t) => t !== 'fox'), 4);
  return { key, seed, stageId: stage.id, rule, deck: ['fox', ...deck] };
}
