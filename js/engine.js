// engine.js ── 전투 시뮬레이션. 고정 60Hz, 순수 로직.
// DOM·Canvas·localStorage·시계를 전혀 모른다 → node 에서 그대로 돌려 봇 시뮬·단위 테스트에 쓴다.
import { BALANCE as B } from './config.js';
import { Rng, hashSeed } from './rng.js';
import {
  CELLS, cellX, cellY, canMerge, computeDamage, recalcGrid,
} from './towers.js';
import { initEnemy, matchup } from './enemies.js';
import { buildStageWave, buildEndlessWave, endlessHpMul, endlessWorld, stageById } from './stages.js';

const DT = 1 / B.tickRate;
export const BOON_IDS = ['cheer', 'swift', 'door', 'fount', 'merger', 'hunter', 'frost', 'chain', 'aura', 'meteor'];
const NO_META = { power: 0, gate: 0, fount: 0, merge: 0, lesson: 0, luck: 0 };

export class Battle {
  /**
   * opts: { mode:'stage'|'endless'|'daily', stageId, seed, deck, meta, heroes:{owned,selected}, rules, hpMul, events }
   */
  constructor(opts) {
    this.mode = opts.mode || 'stage';
    this.stageId = opts.stageId || null;
    this.stage = this.mode === 'endless' ? null : stageById(this.stageId);
    this.seed = opts.seed >>> 0;
    this.deck = opts.deck.slice(0, 5);
    this.meta = { ...NO_META, ...(opts.meta || {}) };
    this.heroes = { owned: ['posil'], selected: 'posil', ...(opts.heroes || {}) };
    this.rules = opts.rules || {};
    this.hpMulBase = opts.hpMul || (this.stage ? this.stage.hpMul : 1);
    this.events = opts.events ? [] : null;

    this.rng = new Rng(hashSeed('summon', this.seed));
    this.boonRng = new Rng(hashSeed('boon', this.seed));

    this.grid = new Array(CELLS).fill(null);
    this.links = [];
    this.enemies = []; this.enemyPool = [];
    this.shots = []; this.shotPool = [];
    this.hitBuf = [];
    this.nextId = 1;

    this.time = 0; this.wave = 0; this.waveTotal = this.stage ? this.stage.waveCount : Infinity;
    this.prepSec = this.stage && this.stage.n === 1 && this.mode === 'stage' ? B.stage.tutorial.prepSec : B.stage.prepSec;
    this.phase = 'prep'; this.prepT = Math.max(this.prepSec, B.stage.firstPrepSec - (this.prepSec < 2 ? 2 : 0));
    this.queue = []; this.queueAt = 0; this.waveT = 0; this.current = -1;
    this.boons = []; this.boonChoices = null; this.boonRerolled = false;
    this.freezeT = 0; this.wallT = 0; this.shield = 0;
    this.revived = false; this.shards = 0; this.lastWaveShards = 0;
    this.killsForDust = 0;
    this.stats = { kills: 0, killsBy: {}, summons: {}, merges: 0, rank5: 0, skillKills: 0, skillUses: 0, leaks: 0, bossKills: 0, bossBySkill: 0, bossGateHp: null, bossY: null };
    this.itemUse = {}; this.helped = false;   // helped: 수건·부활로 이어 간 판은 별 2개까지

    this.refreshMods();
    this.gateHp = this.gateMax;
    this.dust = Math.min(B.dust.cap, B.dust.start + Math.min(this.meta.fount, B.meta.fount.dustLevels) * B.meta.fount.dust);
    this.charges = 1; this.chargeT = 0; this.wallCd = 0;
    this.nextWave = this.makeWave(1);
  }

  emit(type, data) { if (this.events) { data.t = type; this.events.push(data); } }

  // ── 메타·가호·룰 합산 ─────────────────────────────────────────
  has(boon) { return this.boons.includes(boon); }
  refreshMods() {
    const m = this.meta, M = B.meta, b = B.boons, r = this.rules, H = B.hero;
    const sel = this.heroes.selected;
    this.mods = {
      dmg: m.power * M.power.dmg + (this.has('cheer') ? b.cheer.dmg : 0) + (r.towerDmg || 0),
      speed: this.has('swift') ? b.swift.speed : 0,
      slowSec: this.has('frost') ? b.frost.slowSec : 0,
      chain: this.has('chain') ? b.chain.extra : 0,
      aura: this.has('aura') ? b.aura.mul : 0,
      boss: this.has('hunter') ? b.hunter.boss : 0,
    };
    this.regen = B.dust.regenPerSec * (r.regen || 1) * (1
      + Math.max(0, m.fount - M.fount.dustLevels) * M.fount.regen
      + (this.has('fount') ? b.fount.regen : 0)
      + (sel === 'posil' ? H.posil.regen : 0));
    this.cooldownMul = (1 - m.lesson * M.lesson.cooldown) * (this.has('meteor') ? 1 - b.meteor.cooldown : 1) * (r.cooldown || 1);
    this.mergeDust = m.merge * M.merge.dust + (this.has('merger') ? b.merger.dust : 0);
    this.summonCost = r.summonCost || B.dust.summonCost;
    this.gateMax = Math.max(1, Math.round((B.gate.baseHp + m.gate * M.gate.hp) * (sel === 'mongi' ? 1 + H.mongi.gateHp : 1) * (r.gateMul || 1)))
      + (this.has('door') ? b.door.gate : 0);
    this.boonEvery = this.mode === 'endless' ? B.endless.boonEvery : (r.boonEvery || B.boons.everyWave);
    this.regrid();
  }
  regrid() { this.links = recalcGrid(this.grid, this.mods); }

  makeWave(w) {
    if (w > this.waveTotal) return null;
    return this.mode === 'endless' ? buildEndlessWave(w, this.seed) : buildStageWave(this.stage, w, this.rules, this.seed);
  }
  get world() { return this.mode === 'endless' ? endlessWorld(Math.max(1, this.wave)) : this.stage.world; }
  hpMulAt(w) { return (this.mode === 'endless' ? endlessHpMul(w) : this.hpMulBase * B.stage.hpScale) * (this.rules.hp || 1); }

  speedMulAt(w) { return (this.rules.speed || 1) * (this.mode === 'endless' ? Math.min(B.endless.speedMax, 1 + B.endless.speedPerWave * Math.max(0, w - 1)) : 1); }

  // ── 플레이어 명령 ─────────────────────────────────────────────
  get active() { return this.phase === 'prep' || this.phase === 'wave'; }
  emptyCells() { const o = []; for (let i = 0; i < CELLS; i++) if (!this.grid[i]) o.push(i); return o; }

  summon({ free = false } = {}) {
    if (!this.active) return { ok: false, reason: 'phase' };
    const empty = this.emptyCells();
    if (!empty.length) return { ok: false, reason: 'full' };
    if (!free && this.dust < this.summonCost) return { ok: false, reason: 'dust' };
    if (!free) this.dust -= this.summonCost;
    const type = this.deck[this.rng.int(this.deck.length)];
    const cell = empty[this.rng.int(empty.length)];
    const lucky = this.rng.chance(this.meta.luck * B.meta.luck.chance);
    const rank = lucky ? 2 : 1;
    this.grid[cell] = { type, rank, cd: B.summonLockSec, lock: 0, anim: 0 };
    this.stats.summons[type] = (this.stats.summons[type] || 0) + 1;
    this.regrid();
    this.emit('summon', { cell, type, rank, free });
    return { ok: true, cell, type, rank };
  }

  /** 드래그 결과 처리: 'move' | 'merge' | 'blocked' | 'none' */
  drop(from, to) {
    const a = this.grid[from];
    if (!this.active || !a || to < 0 || from === to) return 'none';
    const b = this.grid[to];
    if (!b) {
      this.grid[to] = a; this.grid[from] = null;
      a.cd = Math.max(a.cd, B.moveLockSec);
      this.regrid(); this.emit('move', { from, to });
      return 'move';
    }
    if (!canMerge(a, b)) return 'blocked';
    this.grid[from] = null;
    b.rank += 1; b.cd = Math.min(b.cd, 0.15);
    this.dust = Math.min(B.dust.cap, this.dust + this.mergeDust);
    this.stats.merges++;
    if (b.rank === B.rank.max) this.stats.rank5++;
    this.regrid();
    this.emit('merge', { from, cell: to, type: b.type, rank: b.rank });
    return 'merge';
  }

  canCast(hero) {
    if (!this.active || !this.heroes.owned.includes(hero)) return false;
    return hero === 'posil' ? this.charges > 0 : this.wallCd <= 0;
  }
  meteorDamage(boss) {
    const H = B.hero.posil;
    return (boss ? H.bossDamage : H.damage) * Math.pow(this.hpMulAt(Math.max(1, this.wave)), H.hpScalePow);
  }
  castMeteor(lane, y) {
    if (!this.canCast('posil')) return false;
    const H = B.hero.posil, x = lane + 0.5;
    this.charges--; this.stats.skillUses++;
    this.emit('meteor', { x, y });
    for (const e of this.enemies) {
      if (e.dead) continue;
      const dx = e.x - x, dy = e.y - y;
      if (dx * dx + dy * dy > H.radius * H.radius) continue;
      this.stun(e, H.stun);
      this.hurt(e, this.meteorDamage(e.boss), 'skill', false);
    }
    return true;
  }
  castWall() {
    if (!this.canCast('mongi')) return false;
    const H = B.hero.mongi;
    this.wallT = H.slowSec; this.shield = H.shield;
    this.wallCd = H.cooldown * this.cooldownMul;
    this.stats.skillUses++;
    this.emit('wall', {});
    return true;
  }

  rollBoons() {
    const n = B.boons.choices + (this.meta.lesson >= B.meta.lesson.fourChoicesAt ? 1 : 0);
    const pool = BOON_IDS.filter((x) => !this.boons.includes(x));
    this.boonChoices = this.boonRng.sample(pool, n);
  }
  rerollBoons() {
    if (this.phase !== 'boon' || this.boonRerolled) return false;
    const before = this.boonChoices;
    const pool = BOON_IDS.filter((x) => !this.boons.includes(x) && !before.includes(x));
    const n = before.length;
    this.boonChoices = pool.length >= n ? this.boonRng.sample(pool, n) : this.boonRng.sample(BOON_IDS.filter((x) => !this.boons.includes(x)), n);
    this.boonRerolled = true;
    return true;
  }
  chooseBoon(id) {
    if (this.phase !== 'boon' || !this.boonChoices.includes(id)) return false;
    this.boons.push(id);
    const before = this.gateMax;
    this.refreshMods();
    this.gateHp += this.gateMax - before;
    this.endBoon(); this.emit('boon', { id });
    return true;
  }
  skipBoon() {
    if (this.phase !== 'boon') return false;
    this.dust = Math.min(B.dust.cap, this.dust + B.boons.skipDust);
    this.endBoon();
    return true;
  }
  endBoon() { this.boonChoices = null; this.phase = 'prep'; this.prepT = this.prepSec; }

  startNow() { if (this.phase === 'prep') { this.prepT = 0; return true; } return false; }

  /** 진 판을 이어서 한다. 광고·무료 부활은 판당 1번, 수건은 가방에 있는 만큼(종류별 상한 안에서) */
  revive({ towel = false } = {}) {
    if (this.phase !== 'lost' || (towel ? this.itemLeft('towel') <= 0 : this.revived)) return false;
    const R = B.revive;
    if (towel) this.itemUse.towel = (this.itemUse.towel || 0) + 1; else this.revived = true;
    this.helped = true;
    this.gateHp = Math.max(1, Math.ceil(this.gateMax * R.gate));
    const alive = this.enemies.filter((e) => !e.dead).sort((a, b) => b.y - a.y);
    const n = Math.ceil(alive.length * R.killRatio);
    for (let i = 0; i < n; i++) { alive[i].dead = true; this.emit('vanish', { x: alive[i].x, y: alive[i].y }); }
    this.sweep();
    this.freezeT = R.breakSec;
    this.phase = 'wave';
    this.emit('revive', {});
    return true;
  }

  // ── 가방 아이템. 개수는 부르는 쪽(저장)이 관리하고, 여기서는 효과와 판당 횟수만 다룬다
  itemLeft(k) { return B.items.perRun - (this.itemUse[k] || 0); }
  /** 쓸 수 없으면 까닭을 돌려준다: phase | limit | full(더 채울 것 없음) | space(빈칸 없음) | none(적이 없음) */
  itemBlock(k) {
    if (!this.active) return 'phase';
    if (this.itemLeft(k) <= 0) return 'limit';
    if (k === 'yuzu' && this.dust >= B.dust.cap - 0.5) return 'full';
    if (k === 'towel' && this.gateHp >= this.gateMax) return 'full';
    if (k === 'invite' && !this.grid.includes(null)) return 'space';
    if ((k === 'soap' || k === 'fan') && !this.enemies.some((e) => !e.dead)) return 'none';
    return '';
  }
  useItem(k) {
    const why = this.itemBlock(k), I = B.items;
    if (why) return { ok: false, reason: why };
    this.itemUse[k] = (this.itemUse[k] || 0) + 1;
    if (k === 'yuzu') this.dust = B.dust.cap;
    else if (k === 'towel') { this.gateHp = Math.min(this.gateMax, this.gateHp + Math.ceil(this.gateMax * I.towel.heal)); this.helped = true; } else if (k === 'soap') { for (const e of this.enemies) if (!e.dead) e.stunT = Math.max(e.stunT, e.boss ? I.soap.boss : I.soap.stun); } else if (k === 'fan') { for (const e of this.enemies) if (!e.dead) e.y = Math.max(B.field.spawnY, e.y - (e.boss ? I.fan.boss : I.fan.push)); } else if (k === 'invite') {
      const empty = this.emptyCells(), cell = empty[this.rng.int(empty.length)], type = this.deck[this.rng.int(this.deck.length)];
      this.grid[cell] = { type, rank: I.invite.rank, cd: B.summonLockSec, lock: 0, anim: 0 };
      this.stats.summons[type] = (this.stats.summons[type] || 0) + 1;
      this.regrid(); this.emit('summon', { cell, type, rank: I.invite.rank, free: true });
    }
    this.emit('item', { k });
    return { ok: true };
  }

  // ── 한 틱(1/60초) ────────────────────────────────────────────
  step() {
    if (!this.active) return;
    this.time += DT;
    this.dust = Math.min(B.dust.cap, this.dust + this.regen * DT);
    this.tickSkills();
    if (this.phase === 'prep') {
      this.prepT -= DT;
      if (this.prepT <= 0) this.beginWave();
    }
    if (this.freezeT > 0) { this.freezeT -= DT; this.tickTowers(); this.tickShots(); this.sweep(); return; }
    if (this.phase === 'wave') this.spawn();
    this.tickEnemies();
    if (this.phase === 'lost') return;
    this.tickTowers();
    this.tickShots();
    this.sweep();
    if (this.phase === 'wave' && this.queueAt >= this.queue.length && this.enemies.length === 0) this.clearWave();
  }

  tickSkills() {
    const H = B.hero.posil;
    if (this.charges < H.charges) {
      this.chargeT += DT;
      if (this.chargeT >= H.cooldown * this.cooldownMul) { this.chargeT = 0; this.charges++; this.emit('charge', {}); }
    }
    if (this.wallCd > 0) this.wallCd = Math.max(0, this.wallCd - DT);
    if (this.wallT > 0) this.wallT = Math.max(0, this.wallT - DT);
  }

  beginWave() {
    if (this.keepSnap) this.waveSnap = this.snapshot();   // 앱이 꺼져도 이 웨이브 시작부터 이어 할 수 있게
    this.wave++;
    const w = this.nextWave;
    this.phase = 'wave'; this.waveT = 0;
    this.queue = w.spawns; this.queueAt = 0; this.current = w.current;
    this.nextWave = this.makeWave(this.wave + 1);
    this.emit('waveStart', { wave: this.wave, boss: w.boss });
  }

  spawn() {
    this.waveT += DT;
    while (this.queueAt < this.queue.length && this.queue[this.queueAt].t <= this.waveT) {
      if (this.enemies.length >= B.pool.enemies) break;
      const s = this.queue[this.queueAt++];
      this.addEnemy(s.type, s.lane, B.field.spawnY, { elite: s.elite, bossLevel: s.boss });
    }
  }
  addEnemy(type, lane, y, extra = {}) {
    if (this.enemies.length >= B.pool.enemies) return null;
    const e = this.enemyPool.pop() || {};
    initEnemy(e, { id: this.nextId++, type, lane, y, hpMul: this.hpMulAt(Math.max(1, this.wave)), speedMul: this.speedMulAt(this.wave), ...extra });
    if (this.rules.frostImmune) e.immune = 'frost';
    this.enemies.push(e);
    if (e.boss || e.elite) this.emit('bossIn', { type, elite: e.elite, id: e.id });
    return e;
  }

  tickEnemies() {
    const list = this.enemies;
    const wall = this.wallT > 0 ? B.hero.mongi.slow : 0;
    for (let i = 0; i < list.length; i++) {
      const e = list[i];
      if (e.dead) continue;
      if (e.hurtT > 0) e.hurtT -= DT;
      if (e.knockGap > 0) e.knockGap -= DT;
      if (e.burnT > 0) {
        e.burnT -= DT;
        this.hurt(e, e.burnDps * DT, 'burn', false);
        if (e.dead) continue;
      }
      if (e.heal > 0) {
        e.healTick += DT;
        if (e.healTick >= 0.5) { e.healTick -= 0.5; this.healAround(e); }
      }
      let slow = wall;
      if (e.slowT > 0) { e.slowT -= DT; if (e.slow > slow) slow = e.slow; }
      if (e.stunT > 0) { e.stunT -= DT; continue; }
      let v = e.speed * (1 - slow);
      if (e.boss) {
        if (e.phase === 1) v *= B.boss.phase1.speed; else if (e.phase === 2) v *= B.boss.phase2.speed;
      }
      if (e.lane === this.current) v *= B.world.currentSpeed;
      if (e.y < B.field.entryUntil) v *= B.field.entryRush;
      e.y += v * DT;
      if (e.y >= B.field.gateY) {
        e.dead = true;
        this.hitGate(e.gate, e);
        if (this.phase === 'lost') return;
      }
    }
  }
  healAround(src) {
    const r2 = B.enemies.mushroom.healRadius ** 2, amount = src.heal * 0.5;
    for (const e of this.enemies) {
      if (e === src || e.dead || e.hp >= e.maxHp) continue;
      if (this.time - e.healedAt < 0.45) continue;          // 버섯 여럿이 겹쳐도 중첩 없음
      const dx = e.x - src.x, dy = e.y - src.y;
      if (dx * dx + dy * dy > r2) continue;
      e.hp = Math.min(e.maxHp, e.hp + amount); e.healedAt = this.time;
      this.emit('heal', { x: e.x, y: e.y });
    }
  }
  hitGate(dmg, e) {
    this.stats.leaks++;
    const blocked = Math.min(this.shield, dmg);
    this.shield -= blocked;
    this.gateHp = Math.max(0, this.gateHp - (dmg - blocked));
    this.emit('gate', { dmg: dmg - blocked, blocked, x: e.x });
    if (this.gateHp <= 0) { this.phase = 'lost'; this.sweep(); this.emit('lost', {}); }
  }

  stun(e, sec) { const s = e.boss ? Math.min(sec, B.towers.turtle.bossStun) : sec; if (s > e.stunT) e.stunT = s; }

  /** 피해 적용. amount 는 방어·상성까지 계산이 끝난 값 */
  hurt(e, amount, src, show = true, weak = false) {
    if (e.dead || amount <= 0) return;
    e.hp -= amount; e.hurtT = 0.12;
    if (show) this.emit('dmg', { x: e.x, y: e.y - e.size * 0.4, v: amount, weak });
    if (e.boss && e.hp > 0) {
      const r = e.hp / e.maxHp;
      if (e.phase === 0 && r <= B.boss.phase1.at) {
        e.phase = 1;
        for (let k = 0; k < B.boss.phase1.summon; k++) this.addEnemy('bean', k % 5, Math.max(B.field.spawnY, e.y - 1.2 - Math.floor(k / 5) * 0.7));
        this.emit('bossPhase', { phase: 1, x: e.x, y: e.y });
      }
      if (e.phase === 1 && r <= B.boss.phase2.at) { e.phase = 2; this.emit('bossPhase', { phase: 2, x: e.x, y: e.y }); }
    }
    if (e.hp <= 0) this.kill(e, src);
  }
  kill(e, src) {
    e.dead = true;
    const st = this.stats, D = B.dust;
    st.kills++; st.killsBy[e.type] = (st.killsBy[e.type] || 0) + 1;
    if (src === 'skill') st.skillKills++;
    let gain = 0;
    if (e.boss) { gain = D.bossBonus; st.bossKills++; st.bossGateHp = this.gateHp / this.gateMax; st.bossY = e.y; if (src === 'skill') st.bossBySkill++; }
    else if (e.elite) gain = D.eliteBonus;
    if (!e.minion && ++this.killsForDust >= (this.mode === 'endless' ? B.endless.killsPerBonus : D.killsPerBonus)) { this.killsForDust = 0; gain += D.killBonus; }
    if (gain) this.dust = Math.min(D.cap, this.dust + gain);
    this.emit('kill', { x: e.x, y: e.y, type: e.type, size: e.size, boss: e.boss, gain });
    for (let k = 0; k < e.split; k++) this.addEnemy('mini', e.lane, e.y - 0.12 - k * 0.38);
  }

  // ── 타워 공격 ────────────────────────────────────────────────
  visible(e) { return !e.dead && e.y >= (this.world === 2 ? B.world.fogRow : -0.2); }
  attack(e, t, base, mul) {
    const m = matchup(e.type, t.element);
    if (e.immune === t.element) { this.emit('immune', { x: e.x, y: e.y }); return; }
    const dmg = computeDamage({
      base: base * mul, rank: t.rank, add: t.add + (e.boss ? this.mods.boss : 0),
      weak: m.weak, extra: m.extra, armor: e.armor, bossRank5: e.boss && t.rank === 5,
    });
    this.hurt(e, dmg, 'tower', true, m.weak);
  }

  tickTowers() {
    const g = this.grid;
    for (let i = 0; i < CELLS; i++) {
      const t = g[i];
      if (!t || t.type === 'deer') continue;
      t.cd -= DT;
      if (t.cd > 0) continue;
      if (this.fire(i, t)) { t.cd += t.interval; if (t.cd < 0) t.cd = 0; } else t.cd = 0.05; // 표적이 없으면 0.05초 뒤 다시 살핀다
    }
  }

  /** 사거리 안에서 게이트에 가장 가까운(또는 타워에 가장 가까운) 적 */
  findTarget(x, y, range, nearest) {
    let best = null, score = -Infinity;
    for (const e of this.enemies) {
      if (!this.visible(e)) continue;
      const dx = e.x - x, dy = e.y - y, r = range + (e.boss ? 0.4 : 0), d2 = dx * dx + dy * dy;
      if (d2 > r * r) continue;
      const s = nearest ? -d2 : e.y;
      if (s > score) { score = s; best = e; }
    }
    return best;
  }

  fire(i, t) {
    const x = cellX(i), y = cellY(i), d = B.towers[t.type];
    if (t.type === 'fox') {
      const e = this.findTarget(x, y, t.range, true);
      if (!e) return false;
      const r5 = t.rank === 5, n = r5 ? d.r5.volley : 1;
      for (let k = 0; k < n; k++) this.shoot('fox', t, x, y, e, r5 ? d.r5.volleyDmg : 1, k * 0.07);
      this.emit('fire', { cell: i, type: 'fox', x: e.x, y: e.y });
      return true;
    }
    if (t.type === 'toad') {
      const e = this.findTarget(x, y, t.range, false);
      if (!e) return false;
      this.shoot('toad', t, x, y, e, 1, 0);
      this.emit('fire', { cell: i, type: 'toad', x: e.x, y: e.y });
      return true;
    }
    if (t.type === 'squirrel') {
      const first = this.findTarget(x, y, t.range, false);
      if (!first) return false;
      const hits = this.hitBuf; hits.length = 0; hits.push(first);
      while (hits.length < t.chain) {
        const from = hits[hits.length - 1];
        let next = null, bd = d.jump * d.jump;
        for (const e of this.enemies) {
          if (!this.visible(e) || hits.includes(e)) continue;
          const dx = e.x - from.x, dy = e.y - from.y, d2 = dx * dx + dy * dy;
          if (d2 <= bd) { bd = d2; next = e; }
        }
        if (!next) break;
        hits.push(next);
      }
      if (this.events) this.emit('bolt', { cell: i, pts: hits.map((e) => [e.x, e.y]) });
      const n = hits.length;
      for (let k = 0; k < n; k++) this.attack(hits[k], t, d.dmg, k === 0 ? 1 : d.chainMul);
      return true;
    }
    if (t.type === 'owl') {
      const lane = this.hitBuf; lane.length = 0;
      let first = null;
      for (const e of this.enemies) {
        if (!this.visible(e)) continue;
        if (Math.abs(e.x - x) > d.halfWidth + (e.boss ? 0.6 : 0) || Math.abs(e.y - y) > t.range) continue;
        lane.push(e);
        if (!first || e.y > first.y) first = e;
      }
      if (!first) return false;
      const up = first.y <= y;
      const hits = lane.filter((e) => (up ? e.y <= y : e.y > y)).sort((a, b) => Math.abs(a.y - y) - Math.abs(b.y - y)).slice(0, t.pierce);
      this.emit('gust', { cell: i, up, len: t.range });
      for (const e of hits) {
        this.attack(e, t, d.dmg, 1);
        if (t.knock) this.knock(e, t.knock);
      }
      return true;
    }
    if (t.type === 'turtle') {
      const hits = this.hitBuf; hits.length = 0;
      const r2 = t.range * t.range;
      for (const e of this.enemies) {
        if (!this.visible(e)) continue;
        const dx = e.x - x, dy = e.y - y;
        if (dx * dx + dy * dy <= r2) hits.push(e);
      }
      if (!hits.length) return false;
      hits.sort((a, b) => b.y - a.y);
      const n = Math.min(d.targets, hits.length);
      this.emit('quake', { cell: i, r: t.range });
      for (let k = 0; k < n; k++) {
        const e = hits[k];
        this.stun(e, t.stun); this.knock(e, t.knock);
        this.attack(e, t, d.dmg, 1);
      }
      return true;
    }
    return false;
  }
  knock(e, dist) {
    if (e.dead || e.knockImmune || e.knockGap > 0) return;
    e.y = Math.max(B.field.spawnY, e.y - dist); e.knockGap = B.knockGapSec;
  }

  shoot(kind, t, x, y, e, mul, delay) {
    if (this.shots.length >= B.pool.shots) return;
    const s = this.shotPool.pop() || {};
    s.kind = kind; s.x = x; s.y = y; s.tx = e.x; s.ty = e.y; s.target = e; s.targetId = e.id;
    s.mul = mul; s.delay = delay; s.done = false;
    s.t = { rank: t.rank, add: t.add, element: t.element, radius: t.radius, slow: t.slow, slowSec: t.slowSec };
    this.shots.push(s);
  }
  tickShots() {
    const list = this.shots;
    for (let i = 0; i < list.length; i++) {
      const s = list[i];
      if (s.delay > 0) { s.delay -= DT; continue; }
      const d = B.towers[s.kind];
      const alive = s.target && !s.target.dead && s.target.id === s.targetId;
      if (alive) { s.tx = s.target.x; s.ty = s.target.y; }
      const dx = s.tx - s.x, dy = s.ty - s.y, dist = Math.sqrt(dx * dx + dy * dy), go = d.shotSpeed * DT;
      if (dist > go) { s.x += (dx / dist) * go; s.y += (dy / dist) * go; continue; }
      s.done = true;
      if (s.kind === 'fox') {
        if (!alive) continue;
        const e = s.target;
        this.attack(e, s.t, d.dmg, s.mul);
        if (!e.dead && s.t.rank >= d.burnFromRank) {
          e.burnT = d.burnSec;
          e.burnDps = Math.max(e.burnDps, d.burnDps * B.rank.mul[s.t.rank]);
        }
      } else {
        const r2 = s.t.radius * s.t.radius;
        this.emit('splash', { x: s.tx, y: s.ty, r: s.t.radius });
        const n = this.enemies.length;
        for (let k = 0; k < n; k++) {
          const e = this.enemies[k];
          if (e.dead) continue;
          const ex = e.x - s.tx, ey = e.y - s.ty;
          if (ex * ex + ey * ey > r2) continue;
          if (e.immune !== 'frost') {
            const sl = s.t.slow * e.slowResist;
            if (sl >= e.slow || e.slowT <= 0) e.slow = sl;
            e.slowT = Math.max(e.slowT, s.t.slowSec);
          }
          this.attack(e, s.t, d.dmg, 1);
        }
      }
    }
  }

  /** 죽은 적·끝난 탄을 풀로 되돌린다 */
  sweep() {
    let k = 0;
    for (let i = 0; i < this.enemies.length; i++) {
      const e = this.enemies[i];
      if (e.dead) this.enemyPool.push(e); else this.enemies[k++] = e;
    }
    this.enemies.length = k;
    k = 0;
    for (let i = 0; i < this.shots.length; i++) {
      const s = this.shots[i];
      if (s.done) { s.target = null; this.shotPool.push(s); } else this.shots[k++] = s;
    }
    this.shots.length = k;
  }

  clearWave() {
    for (const s of this.shots) s.done = true;
    this.sweep();
    let heal = 0;
    for (const t of this.grid) if (t && t.type === 'deer' && t.rank === 5) heal += B.towers.deer.r5.gateHealPerWave;
    if (heal) this.gateHp = Math.min(this.gateMax, this.gateHp + heal);
    this.lastWaveShards = 0;
    if (this.mode === 'stage') this.lastWaveShards = B.reward.perWave;
    else if (this.mode === 'endless' && this.wave % B.endless.shardEvery === 0) this.lastWaveShards = B.endless.shard;
    this.shards += this.lastWaveShards;
    this.current = -1;
    if (this.wave >= this.waveTotal) {
      this.phase = 'won';
      this.emit('won', { wave: this.wave });
      return;
    }
    const boonDue = this.wave % this.boonEvery === 0
      && (this.mode === 'endless' ? this.boons.length < BOON_IDS.length : this.boons.length < B.boons.maxPerRun);
    this.phase = boonDue ? 'boon' : 'prep';
    this.prepT = this.prepSec;
    this.boonRerolled = false;
    if (boonDue) this.rollBoons();
    this.emit('waveClear', { wave: this.wave, shards: this.lastWaveShards, boon: boonDue });
  }

  /** 3★ HP 100% · 2★ 50% 이상 · 1★ 클리어 */
  stars() {
    if (this.phase !== 'won') return 0;
    const r = this.gateHp / this.gateMax;
    return r >= 1 ? (this.helped ? 2 : 3) : r >= B.star.two ? 2 : 1;
  }

  // ── 진행 중 판 저장(웨이브 시작 시점) ────────────────────────
  snapshot() {
    return {
      v: 1, mode: this.mode, stageId: this.stageId, seed: this.seed, deck: this.deck, meta: this.meta,
      heroes: this.heroes, rules: this.rules, hpMul: this.hpMulBase,
      wave: this.wave, gateHp: this.gateHp, dust: Math.floor(this.dust), boons: this.boons.slice(),
      grid: this.grid.map((t) => (t ? [t.type, t.rank] : 0)),
      rng: [this.rng.state, this.boonRng.state], charges: this.charges, chargeT: this.chargeT, wallCd: this.wallCd,
      shield: this.shield, revived: this.revived, helped: this.helped, itemUse: { ...this.itemUse }, shards: this.shards, killsForDust: this.killsForDust,
      stats: JSON.parse(JSON.stringify(this.stats)), time: this.time,
      boonDue: this.phase === 'boon' ? this.boonChoices : null,
    };
  }
  static restore(s, extra = {}) {
    const b = new Battle({ ...s, ...extra });
    b.wave = s.wave; b.boons = s.boons.slice();
    b.grid = s.grid.map((c) => (c ? { type: c[0], rank: c[1], cd: 0.2, lock: 0, anim: 0 } : null));
    b.refreshMods();
    b.gateHp = s.gateHp; b.dust = s.dust; b.charges = s.charges; b.chargeT = s.chargeT; b.wallCd = s.wallCd;
    b.shield = s.shield; b.revived = s.revived; b.helped = !!s.helped; b.itemUse = { ...(s.itemUse || {}) }; b.shards = s.shards; b.killsForDust = s.killsForDust;
    b.stats = JSON.parse(JSON.stringify(s.stats)); b.time = s.time;
    b.rng.state = s.rng[0]; b.boonRng.state = s.rng[1];
    b.nextWave = b.makeWave(b.wave + 1);
    if (s.boonDue) { b.phase = 'boon'; b.boonChoices = s.boonDue.slice(); } else { b.phase = 'prep'; b.prepT = B.stage.firstPrepSec; }
    return b;
  }
}
