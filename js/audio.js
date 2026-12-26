// audio.js ── WebAudio 합성음만 쓴다(소리 파일 0). 첫 터치 뒤에 켜진다.

const N = (semi) => 440 * Math.pow(2, semi / 12); // A4 기준 반음

export class GameAudio {
  constructor() { this.ctx = null; this.music = true; this.sfx = true; this.last = {}; this.step = 0; this.timer = null; this.mode = 'lobby'; }

  /** 사용자 동작 안에서 부른다 */
  unlock() {
    if (!this.ctx) {
      const AC = globalThis.AudioContext || globalThis.webkitAudioContext;
      if (!AC) return;
      try { this.ctx = new AC(); } catch { return; }
      const c = this.ctx;
      this.master = c.createGain(); this.master.gain.value = 0.9; this.master.connect(c.destination);
      this.mGain = c.createGain(); this.mGain.gain.value = this.music ? 0.3 : 0; this.mGain.connect(this.master);
      this.sGain = c.createGain(); this.sGain.gain.value = this.sfx ? 0.5 : 0; this.sGain.connect(this.master);
      const len = c.sampleRate * 0.5, buf = c.createBuffer(1, len, c.sampleRate), d = buf.getChannelData(0);
      let s = 12345; for (let i = 0; i < len; i++) { s = (s * 16807) % 2147483647; d[i] = (s / 1073741823) - 1; }
      this.noise = buf;
    }
    if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
    this.startMusic();
  }
  set(music, sfx) {
    this.music = music; this.sfx = sfx;
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.mGain.gain.setTargetAtTime(music ? 0.3 : 0, t, 0.1); this.sGain.gain.setTargetAtTime(sfx ? 0.5 : 0, t, 0.02);
  }
  pause() { clearInterval(this.timer); this.timer = null; if (this.ctx && this.ctx.state === 'running') this.ctx.suspend().catch(() => {}); }
  resume() { if (this.ctx) { this.ctx.resume().catch(() => {}); this.startMusic(); } }

  tone(freq, t, dur, { type = 'sine', vol = 0.3, to = null, attack = 0.005, out = this.sGain } = {}) {
    const c = this.ctx, o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t); if (to) o.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(out); o.start(t); o.stop(t + dur + 0.02);
  }
  hiss(t, dur, { vol = 0.2, freq = 1200, to = null, q = 1 } = {}) {
    const c = this.ctx, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    s.buffer = this.noise; s.loop = true; f.type = 'bandpass'; f.Q.value = q; f.frequency.setValueAtTime(freq, t); if (to) f.frequency.exponentialRampToValueAtTime(to, t + dur);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f).connect(g).connect(this.sGain); s.start(t); s.stop(t + dur + 0.02);
  }

  /** 같은 소리가 겹쳐 시끄러워지지 않도록 종류별 최소 간격을 둔다 */
  play(name, x = 0) {
    if (!this.ctx || !this.sfx || this.ctx.state !== 'running') return;
    const t = this.ctx.currentTime, gap = { fox: 0.07, toad: 0.12, bolt: 0.12, gust: 0.12, quake: 0.2, kill: 0.05, gate: 0.12 }[name] || 0.03;
    if (t - (this.last[name] || -1) < gap) return;
    this.last[name] = t;
    switch (name) {
      case 'tap': this.tone(N(12), t, 0.06, { type: 'triangle', vol: 0.18 }); break;
      case 'summon': this.tone(N(3), t, 0.1, { type: 'triangle', vol: 0.28 }); this.tone(N(10), t + 0.07, 0.16, { type: 'triangle', vol: 0.28 }); break;
      case 'merge': [0, 4, 7, 12].forEach((s, i) => this.tone(N(s - 2 + x * 2), t + i * 0.055, 0.2, { type: 'triangle', vol: 0.26 })); break;
      case 'nope': this.tone(N(-12), t, 0.12, { type: 'square', vol: 0.1, to: N(-17) }); break;
      case 'fox': this.tone(N(14), t, 0.06, { type: 'triangle', vol: 0.09, to: N(4) }); break;
      case 'toad': this.tone(N(-2), t, 0.14, { vol: 0.14, to: N(-14) }); break;
      case 'bolt': this.hiss(t, 0.09, { vol: 0.12, freq: 3800, to: 1500, q: 3 }); break;
      case 'gust': this.hiss(t, 0.16, { vol: 0.09, freq: 700, to: 2200, q: 2 }); break;
      case 'quake': this.tone(N(-24), t, 0.22, { vol: 0.3, to: N(-34) }); break;
      case 'kill': this.tone(N(7 + Math.random() * 5), t, 0.07, { type: 'square', vol: 0.05, to: N(-6) }); break;
      case 'gate': this.tone(N(-19), t, 0.28, { type: 'sawtooth', vol: 0.2, to: N(-30) }); this.hiss(t, 0.14, { vol: 0.14, freq: 500 }); break;
      case 'meteor': this.hiss(t, 0.5, { vol: 0.34, freq: 2600, to: 140, q: 0.8 }); this.tone(N(-17), t + 0.05, 0.5, { vol: 0.42, to: N(-36) }); [12, 16, 19].forEach((s, i) => this.tone(N(s), t + 0.08 + i * 0.05, 0.3, { vol: 0.1 })); break;
      case 'wall': this.hiss(t, 0.6, { vol: 0.16, freq: 400, to: 1500 }); [3, 7, 10].forEach((s, i) => this.tone(N(s), t + i * 0.06, 0.5, { vol: 0.12 })); break;
      case 'boon': [0, 7, 12, 16, 19].forEach((s, i) => this.tone(N(s), t + i * 0.07, 0.4, { vol: 0.14 })); break;
      case 'wave': this.tone(N(-5), t, 0.18, { type: 'triangle', vol: 0.2 }); this.tone(N(2), t + 0.14, 0.24, { type: 'triangle', vol: 0.2 }); break;
      case 'boss': [0, 1, 0].forEach((s, i) => this.tone(N(-24 + s), t + i * 0.2, 0.3, { type: 'sawtooth', vol: 0.2 })); break;
      case 'win': [0, 4, 7, 12, 16].forEach((s, i) => this.tone(N(s), t + i * 0.11, 0.5, { type: 'triangle', vol: 0.24 })); break;
      case 'lose': [0, -3, -7, -12].forEach((s, i) => this.tone(N(s - 5), t + i * 0.18, 0.5, { type: 'triangle', vol: 0.22 })); break;
      case 'star': this.tone(N(12 + x * 4), t, 0.4, { type: 'triangle', vol: 0.28 }); this.tone(N(24 + x * 4), t + 0.03, 0.35, { vol: 0.12 }); break;
      case 'buy': [5, 9, 12].forEach((s, i) => this.tone(N(s), t + i * 0.06, 0.25, { vol: 0.2 })); break;
      default:
    }
  }

  // ── 8마디 자장가 루프: 패드 + 오르골 벨
  startMusic() {
    if (this.timer || !this.ctx) return;
    this.nextT = this.ctx.currentTime + 0.1;
    this.timer = setInterval(() => this.schedule(), 120);
  }
  schedule() {
    const c = this.ctx; if (!c || c.state !== 'running') return;
    const beat = this.mode === 'battle' ? 0.34 : 0.44;
    if (this.nextT < c.currentTime) this.nextT = c.currentTime + 0.05;
    while (this.nextT < c.currentTime + 0.4) {
      const i = this.step % 64, bar = Math.floor(i / 8), k = i % 8, t = this.nextT;
      const chord = [[-21, -14, -9, -5], [-17, -10, -5, -2], [-16, -9, -4, 0], [-14, -7, -2, 2], [-21, -14, -9, -5], [-12, -5, 0, 3], [-16, -9, -4, 0], [-14, -7, -5, -2]][bar];
      if (this.music) {
        if (k === 0) for (const s of chord) this.tone(N(s), t, beat * 8.4, { vol: 0.09, attack: 0.5, out: this.mGain });
        const mel = [[7, null, 10, null, 14, null, 10, 12], [10, null, 7, null, 5, null, 7, null], [8, null, 12, null, 15, null, 12, 8], [10, null, 7, null, null, null, 5, 7], [7, null, 10, 12, 14, null, 17, null], [15, null, 12, null, 10, null, 12, null], [8, null, 12, 15, 12, null, 8, null], [10, null, 5, null, 2, null, null, null]][bar][k];
        if (mel !== null) { this.tone(N(mel), t, 0.9, { type: 'triangle', vol: 0.13, out: this.mGain }); this.tone(N(mel + 12), t, 0.5, { vol: 0.05, out: this.mGain }); }
        if (this.mode === 'battle' && k % 2 === 0) this.tone(N(chord[0] + (k === 4 ? 7 : 0)), t, 0.18, { type: 'triangle', vol: 0.16, out: this.mGain });
      }
      this.step++; this.nextT += beat;
    }
  }
}
