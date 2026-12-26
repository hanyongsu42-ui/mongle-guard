// progress.js ── 저장 데이터 위의 성장 규칙(보상·해금·별자리·도감·업적·일일). DOM 비의존.
import { BALANCE as B, SHOP_CONFIG } from './config.js';
import { STAGES, stageById, dailyChallenge } from './stages.js';
import { TOWER_IDS, SYNERGY_IDS } from './towers.js';
import { ENEMY_IDS } from './enemies.js';
import { dayKey } from './rng.js';

export const HERO_IDS = ['posil', 'mongi'];
export const NODE_IDS = ['power', 'gate', 'fount', 'merge', 'lesson', 'luck'];

export function addShards(s, n) { s.meta.starShards = Math.max(0, s.meta.starShards + Math.round(n)); return n; }

export const ITEM_IDS = SHOP_CONFIG.items;
export function addItem(s, k, n) { s.items[k] = Math.max(0, Math.min(999, (s.items[k] || 0) + n)); }

// ── 별자리
export const nodeCost = (id, level) => B.meta[id].cost + B.meta[id].step * level; // level = 현재 레벨
export function canBuy(s, id) {
  const lv = s.meta.nodes[id];
  return lv < B.meta[id].max && s.meta.starShards >= nodeCost(id, lv);
}
export function buyNode(s, id) {
  if (!canBuy(s, id)) return false;
  s.meta.starShards -= nodeCost(id, s.meta.nodes[id]);
  s.meta.nodes[id]++;
  return true;
}

// ── 덱
export function setDeck(s, deck) {
  const clean = [...new Set(deck)].filter((t) => s.towers.owned.includes(t)).slice(0, 5);
  if (!clean.length) return false;
  s.towers.deck = clean;
  return true;
}
/** 스테이지에 나오는 적의 약점 속성을 우선으로 5종 고르기 */
export function recommendDeck(s, stage) {
  const owned = TOWER_IDS.filter((t) => s.towers.owned.includes(t));
  if (owned.length <= 5) return owned;
  const need = new Set((stage ? stage.pool : []).map((e) => B.enemies[e].weak));
  const score = (t) => (need.has(B.towers[t].element) ? 2 : 0) + ({ fox: 1.5, toad: 1.2, squirrel: 1.1, owl: 1, deer: 1.05, turtle: 0 }[t]);
  const pick = owned.slice().sort((a, b) => score(b) - score(a)).slice(0, 5);
  return TOWER_IDS.filter((t) => pick.includes(t));
}

// ── 스테이지 결과
export const totalStars = (s) => Object.values(s.player.stars).reduce((a, b) => a + b, 0);
export const isUnlocked = (s, n) => n <= s.player.unlockedStages;
export const endlessOpen = (s) => s.player.cleared.includes('1-7');
export const dailyOpen = (s) => s.player.cleared.includes('1-4');
export const speed2Open = (s) => s.player.cleared.includes(STAGES[B.speed.freeAfterStage - 1].id);

/** 승리 처리. 웨이브 보상은 웨이브마다 이미 지급됐으므로 여기서는 클리어 보상만 준다. */
export function applyWin(s, stageId, stars, now) {
  const st = stageById(stageId), p = s.player, R = B.reward;
  const first = !p.cleared.includes(stageId);
  const out = { first, firstBossClear: first && st.boss, clear: 0, bonus: 0, tower: null, hero: null, world: 0, item: null, newBest: stars > (p.stars[stageId] || 0) };
  if (first) {
    p.cleared.push(stageId);
    out.clear = R.firstClear + R.star[stars];
    out.bonus = st.bonusShards;
    out.item = SHOP_CONFIG.items[(st.n - 1) % SHOP_CONFIG.items.length]; addItem(s, out.item, B.items.perClear);
    if (st.tower && !s.towers.owned.includes(st.tower)) {
      s.towers.owned.push(st.tower); out.tower = st.tower;
      if (s.towers.deck.length < 5) s.towers.deck.push(st.tower);
    }
    if (st.hero && !s.hero.owned.includes(st.hero)) { s.hero.owned.push(st.hero); out.hero = st.hero; }
    if (st.n === p.unlockedStages && st.n < STAGES.length) {
      p.unlockedStages = st.n + 1;
      if (STAGES[st.n].world !== st.world) out.world = STAGES[st.n].world;
    }
  } else {
    const key = dayKey(now);
    if (s.daily.reclearKey !== key) { s.daily.reclearKey = key; s.daily.reclears = 0; }
    if (s.daily.reclears < R.reclearDailyCap) { s.daily.reclears++; out.clear = R.reclear; }
  }
  delete p.fails[stageId];
  p.stars[stageId] = Math.max(p.stars[stageId] || 0, stars);
  addShards(s, out.clear + out.bonus);
  noteWin(s);
  return out;
}
export function noteWin(s) { s.stats.wins++; s.stats.winStreak++; s.stats.bestStreak = Math.max(s.stats.bestStreak, s.stats.winStreak); }
/** 스테이지에서 실제로 졌을 때만 stageId 를 넘긴다(도움 보정용 연속 패배 수) */
export function noteLoss(s, stageId = null) { s.stats.winStreak = 0; if (stageId) s.player.fails[stageId] = (s.player.fails[stageId] || 0) + 1; }
/** 연속 패배 도움: 적 HP 감소율 0~max */
export function assistOf(s, stageId) {
  const A = B.assist, n = (s.player.fails[stageId] || 0) - A.after;
  return n >= 0 && !s.player.cleared.includes(stageId) ? Math.min(A.max, Math.round((n + 1) * A.step * 100) / 100) : 0;
}

// ── 무한
export function endlessWaveShards(s, amount, now) {
  const key = dayKey(now), E = s.endless;
  if (E.shardKey !== key) { E.shardKey = key; E.shardToday = 0; }
  const give = Math.min(amount, Math.max(0, B.endless.shardDailyCap - E.shardToday));
  E.shardToday += give; addShards(s, give);
  return give;
}
export function noteEndless(s, wave) { const best = wave > s.endless.bestWave; if (best) s.endless.bestWave = wave; return best; }

// ── 일일
export function todayChallenge(now) { return dailyChallenge(dayKey(now), TOWER_IDS); }
/** 일일 도전 난이도: 아직 못 가 본 구간은 진행도+2 스테이지의 HP 로 낮춘다 */
export function dailyHpMul(s, stage) {
  const cap = Math.min(STAGES.length, s.player.cleared.length + 2);
  return STAGES[Math.min(stage.n, cap) - 1].hpMul;
}
export function applyDailyWin(s, key) {
  noteWin(s);
  if (s.daily.clearedKey === key) return 0;
  s.daily.clearedKey = key; s.daily.clears++;
  addItem(s, 'yuzu', 1);
  return addShards(s, B.reward.daily);
}
/** 하루 첫 실행 보상. 이미 받았으면 null */
export function claimLogin(s, now) {
  const key = dayKey(now), d = s.daily;
  if (d.lastLoginKey === key) return null;
  if (d.lastLoginKey && d.lastLoginKey > key) return null; // 기기 시계를 되돌린 경우 중복 지급 방지
  const y = new Date(now); y.setDate(y.getDate() - 1);
  d.loginStreak = d.lastLoginKey === dayKey(y.getTime()) ? d.loginStreak + 1 : 1;
  d.lastLoginKey = key; d.lastKey = key;
  const day = ((d.loginStreak - 1) % 7) + 1;
  const shards = B.reward.login[day - 1];
  addShards(s, shards);
  return { day, streak: d.loginStreak, shards };
}

// ── 전투 통계 → 저장(웨이브가 끝날 때마다 늘어난 만큼만 더한다)
export function recordBattle(s, b, applied) {
  const st = b.stats, S = s.stats;
  const add = (k, v) => { S[k] += v - (applied[k] || 0); applied[k] = v; };
  add('kills', st.kills); add('merges', st.merges); add('rank5', st.rank5); add('skillKills', st.skillKills); add('bossKills', st.bossKills);
  S.bestRank5 = Math.max(S.bestRank5, st.rank5);
  applied.killsBy ??= {}; applied.summons ??= {};
  for (const [k, v] of Object.entries(st.killsBy)) {
    const id = k === 'mini' ? 'slime' : k;
    if (k !== 'mini') s.codex.enemies[id] = (s.codex.enemies[id] || 0) + v - (applied.killsBy[k] || 0);
    applied.killsBy[k] = v;
  }
  for (const [k, v] of Object.entries(st.summons)) {
    s.towers.summons[k] = (s.towers.summons[k] || 0) + v - (applied.summons[k] || 0);
    applied.summons[k] = v;
  }
}
export function noteSynergies(s, links) { for (const l of links) for (const k of l.kinds) if (!s.codex.synergies[k]) s.codex.synergies[k] = 1; }

// ── 도감: 새로 열린 항목마다 별조각
export function codexEntries(s) {
  return [
    ...TOWER_IDS.map((id) => ({ key: `tower:${id}`, open: s.towers.owned.includes(id) })),
    ...[...ENEMY_IDS, 'boss'].map((id) => ({ key: `enemy:${id}`, open: (s.codex.enemies[id] || 0) > 0 })),
    ...HERO_IDS.map((id) => ({ key: `hero:${id}`, open: s.hero.owned.includes(id) })),
    ...SYNERGY_IDS.map((id) => ({ key: `synergy:${id}`, open: !!s.codex.synergies[id] })),
  ];
}
export function claimCodex(s) {
  const fresh = codexEntries(s).filter((e) => e.open && !s.codex.claimed[e.key]);
  for (const e of fresh) { s.codex.claimed[e.key] = true; addShards(s, B.reward.codex); }
  return fresh.map((e) => e.key);
}

// ── 업적 24개
const three = (s) => Object.values(s.player.stars).filter((v) => v === 3).length;
const A = (id, shards, goal, value) => ({ id, shards, goal, value });
export const ACHIEVEMENTS = [
  A('first_star', 20, 1, (s) => s.player.cleared.length),
  A('streak10', 50, 10, (s) => s.stats.bestStreak),
  A('rank5', 30, 1, (s) => s.stats.rank5),
  A('rank5x3', 60, 3, (s) => s.stats.bestRank5),
  A('flawless5', 50, 5, three),
  A('flawless10', 80, 10, three),
  A('skill100', 40, 100, (s) => s.stats.skillKills),
  A('skill1000', 80, 1000, (s) => s.stats.skillKills),
  A('endless10', 30, 10, (s) => s.endless.bestWave),
  A('endless20', 60, 20, (s) => s.endless.bestWave),
  A('endless30', 100, 30, (s) => s.endless.bestWave),
  A('codex_full', 100, 19, (s) => codexEntries(s).filter((e) => e.open).length),
  A('world1', 30, 1, (s) => (s.player.cleared.includes('1-7') ? 1 : 0)),
  A('world2', 60, 1, (s) => (s.player.cleared.includes('2-7') ? 1 : 0)),
  A('world3', 100, 1, (s) => (s.player.cleared.includes('3-6') ? 1 : 0)),
  A('boss1', 30, 1, (s) => s.stats.bossKills),
  A('boss10', 60, 10, (s) => s.stats.bossKills),
  A('kill500', 30, 500, (s) => s.stats.kills),
  A('kill5000', 80, 5000, (s) => s.stats.kills),
  A('merge100', 30, 100, (s) => s.stats.merges),
  A('merge1000', 80, 1000, (s) => s.stats.merges),
  A('all_towers', 50, 6, (s) => s.towers.owned.length),
  A('daily3', 40, 3, (s) => s.daily.clears),
  A('login7', 60, 7, (s) => s.daily.loginStreak),
];
/** 새로 달성한 업적을 기록하고 별조각을 준다 */
export function claimAchievements(s) {
  const got = [];
  for (const a of ACHIEVEMENTS) {
    if (s.achievements[a.id] || a.value(s) < a.goal) continue;
    s.achievements[a.id] = true; addShards(s, a.shards); got.push(a);
  }
  return got;
}
