// rng.js ── 시드 난수. 같은 시드 = 같은 결과(일일 도전·자동 검수 재현용).
// 상태(state)를 꺼내고 되돌릴 수 있어 진행 중 판을 저장·복원해도 결과가 이어진다.

export class Rng {
  constructor(seed) { this.state = seed >>> 0; }

  /** mulberry32: 0 이상 1 미만 실수 */
  next() {
    let t = (this.state = (this.state + 0x6d2b79f5) >>> 0);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  /** 0..n-1 균등 정수 */
  int(n) { return Math.floor(this.next() * n); }
  range(a, b) { return a + this.next() * (b - a); }
  chance(p) { return this.next() < p; }
  pick(arr) { return arr[this.int(arr.length)]; }

  /** 중복 없이 k개 뽑기(원본 배열은 건드리지 않는다) */
  sample(arr, k) {
    const pool = arr.slice();
    const out = [];
    while (out.length < k && pool.length) out.push(pool.splice(this.int(pool.length), 1)[0]);
    return out;
  }
}

/** 문자열·숫자 여러 개를 32비트 시드로 섞는다(FNV-1a). */
export function hashSeed(...parts) {
  let h = 0x811c9dc5;
  const s = parts.join('|');
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  h ^= h >>> 16; h = Math.imul(h, 0x7feb352d); h ^= h >>> 15;
  return h >>> 0;
}

/** 로컬 날짜 키 'YYYY-MM-DD' */
export function dayKey(ms) {
  const d = new Date(ms);
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

/** 'YYYY-MM-DD' → YYYYMMDD 정수 시드 */
export function dailySeed(key) { return Number(key.replaceAll('-', '')); }
