// bot.js ── 휴리스틱 봇(밸런스 검증용). engine 의 공개 명령만 쓴다.
// 사람처럼 0.45초에 한 번만 행동하고, 다음 소환 결과를 미리 보지 않는다.
import { BALANCE as B } from './config.js';
import { CELLS, COLS, cellRow, neighbor } from './towers.js';

const BOON_ORDER = ['cheer', 'swift', 'merger', 'fount', 'chain', 'door', 'aura', 'frost', 'hunter', 'meteor'];
const CARRY = { fox: 3, squirrel: 2.6, owl: 2.4, toad: 1.6, turtle: 1 };

export class Bot {
  constructor(battle, { react = 0.45 } = {}) { this.b = battle; this.react = react; this.wait = 0.6; this.moveWait = 0; }

  /** 매 틱 호출 */
  tick(dt) {
    const b = this.b;
    if (b.phase === 'boon') { this.pickBoon(); return; }
    if (!b.active) return;
    this.wait -= dt; this.moveWait -= dt;
    if (this.wait > 0) return;
    this.wait = this.react;
    if (this.useSkill()) return;
    const cells = [];
    for (let i = 0; i < CELLS; i++) if (b.grid[i]) cells.push(i);
    if (this.merge(cells)) return;
    if (b.dust >= b.summonCost && cells.length < CELLS) { b.summon(); return; }
    if (this.moveWait <= 0) { this.moveWait = 2.5; this.arrange(cells); }
  }

  pickBoon() {
    const b = this.b, deck = b.deck;
    const useful = (id) => !((id === 'aura' && !deck.includes('deer')) || (id === 'frost' && !deck.includes('toad'))
      || (id === 'chain' && !deck.includes('squirrel') && !deck.includes('owl')));
    const hurt = b.gateHp / b.gateMax < 0.6;
    const list = b.boonChoices.slice().sort((x, y) => BOON_ORDER.indexOf(x) - BOON_ORDER.indexOf(y));
    b.chooseBoon((hurt && list.includes('door') && 'door') || list.find(useful) || list[0]);
  }

  useSkill() {
    const b = this.b;
    if (b.phase !== 'wave') return false;
    let danger = 0, boss = null;
    for (const e of b.enemies) { if (e.y > 5.2) danger += e.gate; if (e.boss) boss = e; }
    if (danger >= 3 && b.canCast('mongi')) return b.castWall();
    if (!b.canCast('posil')) return false;
    // 후보: 각 적의 위치에 떨어뜨렸을 때 맞는 적의 위험도 합
    let best = null, score = 0;
    const r2 = B.hero.posil.radius ** 2;
    for (const c of b.enemies) {
      if (c.y < 1) continue;
      let s = 0;
      for (const e of b.enemies) {
        const dx = e.x - (c.lane + 0.5), dy = e.y - c.y;
        if (dx * dx + dy * dy <= r2) s += (e.boss ? 3 : e.gate) * (e.y > 4.5 ? 1.8 : 1);
      }
      if (s > score) { score = s; best = c; }
    }
    if (!best) return false;
    const need = danger >= 2 ? 2 : b.charges >= 2 ? 6 : 10;
    if (score < need && !(boss && boss.y > 5)) return false;
    return b.castMeteor(best.lane, best.y);
  }

  merge(cells) {
    const g = this.b.grid;
    // 초반에는 수를 먼저 늘리고, 8기부터 합성한다
    if (cells.length < 8 && this.b.dust >= this.b.summonCost) return false;
    let bi = -1, bj = -1, bs = -1;
    for (let a = 0; a < cells.length; a++) {
      for (let c = a + 1; c < cells.length; c++) {
        const i = cells[a], j = cells[c], x = g[i], y = g[j];
        if (x.type !== y.type || x.rank !== y.rank || x.rank >= B.rank.max) continue;
        if (cells.length < 6 && x.rank === 1) continue;
        const s = x.rank * 10 + (CARRY[x.type] || 1.5);
        if (s > bs) { bs = s; bi = i; bj = j; }
      }
    }
    if (bi < 0) return false;
    // 가운데에 가까운 칸으로 합친다
    const mid = (i) => Math.abs((i % COLS) - 2) + Math.abs(cellRow(i) - 4) * 0.5;
    if (mid(bi) < mid(bj)) [bi, bj] = [bj, bi];
    return this.b.drop(bi, bj) === 'merge';
  }

  /** 사슴은 주력 옆으로, 가장 강한 공격 타워는 가운데 레인으로 */
  arrange(cells) {
    const b = this.b, g = b.grid;
    let top = -1, ts = 0;
    for (const i of cells) {
      const t = g[i]; if (t.type === 'deer') continue;
      const s = B.rank.mul[t.rank] * (CARRY[t.type] || 1);
      if (s > ts) { ts = s; top = i; }
    }
    if (top < 0) return;
    const deer = cells.filter((i) => g[i].type === 'deer').sort((x, y) => g[y].rank - g[x].rank)[0];
    if (deer !== undefined) {
      const near = [[0, -1], [-1, 0], [1, 0], [0, 1]].map(([x, y]) => neighbor(top, x, y)).filter((j) => j >= 0);
      if (!near.includes(deer)) { const free = near.find((j) => !g[j]); if (free !== undefined) { b.drop(deer, free); return; } }
    }
    if (g[top].type !== 'owl' && (top % COLS === 0 || top % COLS === 4) && g[top].rank >= 2) {
      const free = b.emptyCells().filter((i) => i % COLS > 0 && i % COLS < 4);
      if (free.length) b.drop(top, free[0]);
    }
  }
}

/** 한 판을 끝까지 돌린다 */
export function playOut(battle, { react = 0.45, maxSec = 3600, maxWave = Infinity } = {}) {
  const bot = new Bot(battle, { react });
  const dt = 1 / B.tickRate, limit = maxSec * B.tickRate;
  let n = 0;
  while (battle.phase !== 'won' && battle.phase !== 'lost' && n < limit && battle.wave < maxWave) {
    bot.tick(dt); battle.step(); n++;
  }
  return battle;
}
