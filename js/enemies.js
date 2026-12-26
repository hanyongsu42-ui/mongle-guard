// enemies.js ── 적 6종·보스 정의와 상성. DOM 비의존.
import { BALANCE as B } from './config.js';

export const ENEMY_IDS = ['bean', 'bird', 'mole', 'mushroom', 'slime', 'bat'];

/** 약점 판정과 추가 피해(박쥐의 번개 +25%) */
export function matchup(type, element) {
  const d = B.enemies[type];
  return {
    weak: d.weak !== null && d.weak === element,
    extra: element === 'bolt' && d.boltExtra ? d.boltExtra : 0,
  };
}

/** 풀에서 꺼낸 객체 e 를 초기화한다(새 객체를 만들지 않는다). */
export function initEnemy(e, { id, type, lane, y, hpMul, elite = false, bossLevel = 0, speedMul = 1 }) {
  const d = B.enemies[type];
  const hp = d.hp * hpMul * (elite ? B.elite.hpMul : 1) * (d.boss ? B.boss.levelMul[bossLevel] || 1 : 1);
  e.id = id; e.type = type; e.lane = lane;
  e.x = lane + 0.5; e.y = y;
  e.hp = hp; e.maxHp = hp;
  e.speed = d.speed * speedMul;
  e.size = d.size * (elite ? B.elite.sizeMul : 1);
  e.gate = d.gate * (elite ? B.elite.gateMul : 1);
  e.armor = d.armor || 1;
  e.slowResist = d.slowResist || 1;
  e.knockImmune = !!d.knockImmune;
  e.boss = !!d.boss; e.elite = elite; e.minion = !!d.minion;
  e.heal = d.heal ? d.heal * hpMul : 0;
  e.split = d.split || 0;
  e.bossLevel = bossLevel; e.phase = 0;
  e.slow = 0; e.slowT = 0; e.stunT = 0; e.burnT = 0; e.burnDps = 0;
  e.knockGap = 0; e.healTick = 0; e.healedAt = -1; e.hurtT = 0;
  e.hpMul = hpMul; e.dead = false; e.immune = null;
  return e;
}
