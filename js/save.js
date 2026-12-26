// save.js ── localStorage 저장(버전·마이그레이션·백업 검증·원자적 쓰기). 개인정보는 저장하지 않는다.

import { BALANCE, SHOP_CONFIG } from './config.js';

export const SAVE_VERSION = 1;
export const SAVE_KEY = 'sbs.save.v1';
export const BACKUP_KEY = 'sbs.save.bak';
export const QA_SAVE_KEY = 'sbs.save.qa.v1';
export const QA_BACKUP_KEY = 'sbs.save.qa.bak';

/** 버전 n → n+1 로 올리는 함수 모음. 새 버전을 만들면 여기에 한 줄 추가한다. */
export const MIGRATIONS = { 1: (s) => s };

export function newSave(now) {
  return {
    version: SAVE_VERSION,
    createdAt: now,
    updatedAt: now,
    player: { stars: {}, cleared: [], unlockedStages: 1, fails: {} },
    towers: { owned: ['fox'], deck: ['fox'], summons: {} },
    meta: { starShards: 0, nodes: { power: 0, gate: 0, fount: 0, merge: 0, lesson: 0, luck: 0 } },
    hero: { owned: ['posil'], selected: 'posil' },
    endless: { bestWave: 0, shardKey: null, shardToday: 0 },
    daily: { lastKey: null, clearedKey: null, clears: 0, loginStreak: 0, lastLoginKey: null, reclearKey: null, reclears: 0 },
    achievements: {},
    codex: { enemies: {}, synergies: {}, claimed: {} },
    stats: { kills: 0, merges: 0, rank5: 0, bestRank5: 0, skillKills: 0, bossKills: 0, wins: 0, winStreak: 0, bestStreak: 0 },
    settings: { music: true, sfx: true, vibrate: true, reduceFx: false, lang: 'ko', speed: 1 },
    tutorial: { done: false, step: 0, bag: false },
    items: Object.fromEntries(SHOP_CONFIG.items.map((k) => [k, BALANCE.items.start])),
    bought: [],   // 이미 넣어 준 구매 [구매 토큰, 소비까지 끝났는지]. 같은 구매를 두 번 넣지 않기 위한 장부
    adStats: { clears: 0, best: 0, lastFull: 0, lastReward: 0, quietUntil: 0, freeDay: '', freeUsed: 0, usedDay: '', used: {}, preview: false, speedBoostMs: 0 },
    runTemp: null,
  };
}

const isObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);

/** 기본값 위에 저장값을 덮는다. 모르는 필드는 버리지 않고, 형이 다른 값은 기본값을 쓴다. */
export function mergeDefaults(base, loaded) {
  if (!isObj(loaded)) return base;
  const out = { ...loaded };
  for (const k of Object.keys(base)) {
    const b = base[k], v = loaded[k];
    if (v === undefined) out[k] = b;
    else if (isObj(b)) out[k] = mergeDefaults(b, v);
    else if (Array.isArray(b)) out[k] = Array.isArray(v) ? v : b;
    else if (typeof b === 'number') out[k] = Number.isFinite(v) ? v : b;
    else if (typeof b === 'boolean') out[k] = typeof v === 'boolean' ? v : b;
    else out[k] = v; // 문자열·null 은 저장값 존중
  }
  return out;
}

export function migrate(raw) {
  let s = raw, v = Number(raw.version) || 1;
  while (v < SAVE_VERSION) { s = MIGRATIONS[v] ? MIGRATIONS[v](s) : s; v++; }
  return { ...s, version: Math.max(v, SAVE_VERSION) };
}

function parse(text) {
  if (!text) return null;
  try { const o = JSON.parse(text); return isObj(o) && o.version ? o : null; } catch { return null; }
}

export class SaveStore {
  /** storage: localStorage 와 같은 모양(get/set/removeItem). 없으면 메모리만 쓴다. */
  constructor({ storage = null, qa = false, now = () => Date.now(), onError = () => {} } = {}) {
    this.storage = storage; this.now = now; this.onError = onError;
    this.key = qa ? QA_SAVE_KEY : SAVE_KEY;
    this.bak = qa ? QA_BACKUP_KEY : BACKUP_KEY;
    this.data = newSave(now());
    this.readOnly = false; this.restored = false;
    this.failed = false;
  }

  load() {
    let main = null, back = null, had = false;
    try {
      const t = this.storage && this.storage.getItem(this.key);
      had = !!t; main = parse(t);
      if (!main) back = parse(this.storage && this.storage.getItem(this.bak));
    } catch { this.onError('read'); }
    const raw = main || back;
    this.restored = !main && !!back && had;
    if (raw && raw.version > SAVE_VERSION) {
      // 더 새로운 버전이 만든 저장: 값은 보여 주되 덮어쓰지 않는다
      this.readOnly = true;
      this.data = mergeDefaults(newSave(this.now()), raw);
      return this.data;
    }
    if (raw) this.data = mergeDefaults(newSave(this.now()), migrate(raw));
    if (this.data.meta.starShards < 0) this.data.meta.starShards = 0;
    for (const k of SHOP_CONFIG.items) this.data.items[k] = Math.max(0, Math.min(999, Math.floor(this.data.items[k])));
    this.data.bought = this.data.bought.filter((x) => Array.isArray(x) && typeof x[0] === 'string' && x[0]).map((x) => [x[0], !!x[1]]);
    this.data.adStats.best = Math.max(this.data.adStats.best, this.data.player.cleared.length);
    if (this.restored) this.save();
    return this.data;
  }

  /** 백업 → 쓰기 → 다시 읽어 검증. 실패하면 직전 저장으로 되돌리고 false */
  save() {
    if (this.readOnly) return false;
    this.data.updatedAt = this.now();
    if (!this.storage) return false;
    const text = JSON.stringify(this.data);
    let prev = null;
    try {
      prev = this.storage.getItem(this.key);
      if (parse(prev)) this.storage.setItem(this.bak, prev);
      this.storage.setItem(this.key, text);
      if (this.storage.getItem(this.key) !== text || !parse(text)) throw new Error('verify');
      this.failed = false;
      return true;
    } catch {
      try { if (prev && this.storage.getItem(this.key) !== prev) this.storage.setItem(this.key, prev); } catch { /* 저장소 자체가 막힘 */ }
      if (!this.failed) this.onError('write'); // 같은 안내를 반복하지 않는다
      this.failed = true;
      return false;
    }
  }

  /** 주 저장과 백업 모두에 지금 내용을 남긴다. 산 물건은 한쪽이 깨져도 남아야 한다 */
  saveBoth() { return this.save() && this.save(); }
  /** 저장이 실제로 되고 있는지 */
  working() { return !!this.storage && !this.readOnly && !this.failed; }

  /** 진행만 지운다. 돈을 주고 산 것일 수 있으므로 아이템과 구매 장부는 남긴다 */
  reset() {
    const { settings: { lang }, items, bought } = this.data;
    this.data = newSave(this.now());
    this.data.settings.lang = lang; this.data.items = items; this.data.bought = bought;
    this.readOnly = false;
    return this.saveBoth();
  }

  exportText() { const { bought, ...rest } = this.data; void bought; return JSON.stringify(rest); } // 구매 토큰은 내보내지 않는다
  importText(text) {
    const raw = parse(text);
    if (!raw || raw.version > SAVE_VERSION) return false;
    const { items, bought } = this.data;       // 아이템·구매 장부는 이 기기 것을 지킨다
    this.data = mergeDefaults(newSave(this.now()), migrate(raw));
    this.data.items = items; this.data.bought = bought; this.data.runTemp = null;
    return this.save();
  }
}
