// render.js ── Canvas 2D 렌더러. 전투 상태를 읽기만 하고 바꾸지 않는다.
import { BALANCE as B, THEME } from './config.js';
import { CELLS, cellX, cellY, cellAt, canMerge } from './towers.js';
import { sprite, glowSprite, hexA, star, emblem } from './art.js';
import { Rng } from './rng.js';

const TC = THEME.colors;
const ELEMENT = (type) => B.towers[type].element;
const WORLD = {
  1: { sky: ['#0d1330', '#1a2657', '#24406b'], ground: ['#234a5e', '#173244'], cell: '#8fd6c8', edge: '#2f6477', roof: '#7c3b4f' },
  2: { sky: ['#120f33', '#2a2560', '#474084'], ground: ['#3d3a78', '#262454'], cell: '#c6b8ff', edge: '#5a559e', roof: '#5d3a7c' },
  3: { sky: ['#07132c', '#0f2c54', '#17506f'], ground: ['#17506f', '#0e3350'], cell: '#8fe0ff', edge: '#2b7796', roof: '#2f4f86' },
};

function makeCanvas(w, h) { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; }

function drawHouse(c, x, y, w, h, roof, wall = '#2a2f5e') {
  c.fillStyle = wall; c.fillRect(x - w / 2, y - h, w, h);
  c.fillStyle = roof; c.beginPath(); c.moveTo(x - w * 0.64, y - h); c.lineTo(x, y - h * 1.75); c.lineTo(x + w * 0.64, y - h); c.closePath(); c.fill();
  c.fillStyle = 'rgba(255,255,255,.08)'; c.beginPath(); c.moveTo(x - w * 0.64, y - h); c.lineTo(x, y - h * 1.75); c.lineTo(x, y - h); c.closePath(); c.fill();
}

export class Renderer {
  constructor(canvas) {
    this.cv = canvas; this.c = canvas.getContext('2d', { alpha: false });
    this.reduce = false;
    this.t = 0; this.shake = 0; this.world = 1;
    this.parts = []; this.partPool = []; this.floats = []; this.fx = []; this.firing = new Map(); this.born = new Map(); this.pop = new Map();
    this.sorted = [];
    this.w = this.h = 0;
  }

  resize(w, h, dpr) {
    dpr = Math.min(3, dpr || 1);
    if (w === this.w && h === this.h && dpr === this.dpr) return;
    this.w = w; this.h = h; this.dpr = dpr;
    this.cv.width = Math.round(w * dpr); this.cv.height = Math.round(h * dpr);
    const F = B.field;
    this.tile = Math.max(20, Math.min(78, Math.floor(w / F.cols), Math.floor(h / F.rows)));
    this.ox = Math.floor((w - this.tile * F.cols) / 2);
    this.oy = Math.floor(h - this.tile * F.rows);
    this.bg = null;
  }
  setWorld(n) { if (n !== this.world) { this.world = n; this.bg = null; } }
  reset() {
    this.parts.length = 0; this.floats.length = 0; this.fx.length = 0; this.firing.clear(); this.born.clear(); this.pop.clear(); this.shake = 0;
  }

  px(x) { return this.ox + x * this.tile; }
  py(y) { return this.oy + y * this.tile; }
  toField(px, py) { return { x: (px - this.ox) / this.tile, y: (py - this.oy) / this.tile }; }
  cellAtPoint(px, py) { const f = this.toField(px, py); return cellAt(f.x, f.y); }
  laneAtPoint(px) { return Math.max(0, Math.min(4, Math.floor((px - this.ox) / this.tile))); }

  // ── 배경(세계·크기마다 한 번만 그린다)
  background() {
    const { w, h, dpr, tile: T, ox, oy } = this, W = WORLD[this.world];
    const cv = makeCanvas(w * dpr, h * dpr), c = cv.getContext('2d');
    c.scale(dpr, dpr);
    const top = oy + T * 2;
    const g = c.createLinearGradient(0, 0, 0, top + T);
    g.addColorStop(0, W.sky[0]); g.addColorStop(0.6, W.sky[1]); g.addColorStop(1, W.sky[2]);
    c.fillStyle = g; c.fillRect(0, 0, w, h);
    const r = new Rng(77 + this.world);
    for (let i = 0; i < 70; i++) {
      const s = r.range(0.5, 1.5);
      c.fillStyle = `rgba(255,240,200,${r.range(0.25, 0.85)})`;
      c.beginPath(); c.arc(r.range(0, w), r.range(0, top), s, 0, 7); c.fill();
    }
    // 세계별 원경
    c.save();
    if (this.world === 1) {
      for (const [col, base, amp, k] of [['#1c3a5c', -0.30, 0.34, 1.1], ['#1f4560', -0.06, 0.26, 1.9]]) {
        c.fillStyle = col; c.beginPath(); c.moveTo(0, top + T);
        for (let x = 0; x <= w; x += 6) c.lineTo(x, top + base * T - Math.sin((x / w) * Math.PI * k + k) * amp * T);
        c.lineTo(w, top + T); c.fill();
      }
    } else if (this.world === 2) {
      for (let i = 0; i < 16; i++) {
        c.fillStyle = hexA('#8f86d6', r.range(0.10, 0.26));
        c.beginPath(); c.ellipse(r.range(0, w), top - r.range(-0.2, 0.7) * T, r.range(0.5, 1.1) * T, r.range(0.16, 0.34) * T, 0, 0, 7); c.fill();
      }
    } else {
      for (let i = 0; i < 90; i++) {
        const t = i / 90, x = t * w, y = top - T * (1.25 - t * 0.8) + r.range(-0.24, 0.24) * T;
        c.fillStyle = hexA(r.pick(['#8fe0ff', '#ffffff', '#c3adff']), r.range(0.12, 0.6));
        c.beginPath(); c.arc(x, y, r.range(0.5, 2.1), 0, 7); c.fill();
      }
    }
    c.restore();
    // 땅
    const gg = c.createLinearGradient(0, top, 0, h);
    gg.addColorStop(0, W.ground[0]); gg.addColorStop(1, W.ground[1]);
    c.fillStyle = gg; c.beginPath(); c.moveTo(0, h); c.lineTo(0, top);
    for (let x = 0; x <= w; x += 6) c.lineTo(x, top - 5 - Math.sin(x * 0.045 + this.world) * 4);
    c.lineTo(w, h); c.fill();
    c.strokeStyle = W.edge; c.lineWidth = 2.5; c.beginPath();
    for (let x = 0; x <= w; x += 6) c.lineTo(x, top - 5 - Math.sin(x * 0.045 + this.world) * 4);
    c.stroke();
    // 진입로: 레인을 알려 주는 별 가루 길
    for (let l = 0; l < 5; l++) for (let k = 0; k < 7; k++) {
      c.fillStyle = `rgba(255,233,168,${0.08 + k * 0.035})`;
      c.beginPath(); c.arc(this.px(l + 0.5), oy + T * (0.25 + k * 0.25), 1.5, 0, 7); c.fill();
    }
    // 배치 칸 25개
    for (let i = 0; i < CELLS; i++) {
      const x = this.px(cellX(i) - 0.5) + 3, y = this.py(cellY(i) - 0.5) + 3, s = T - 6;
      const odd = (i % 5 + Math.floor(i / 5)) % 2;
      c.fillStyle = hexA(W.cell, odd ? 0.13 : 0.075); c.beginPath(); c.roundRect(x, y, s, s, T * 0.2); c.fill();
      c.strokeStyle = hexA(W.cell, 0.16); c.lineWidth = 1; c.stroke();
    }
    // 마을
    const vy = oy + T * 8;
    c.fillStyle = '#121737'; c.fillRect(0, oy + T * 7.28, w, h);
    const fy = oy + T * 7.12;
    const span = Math.ceil(w / (T * 0.5));
    c.strokeStyle = '#6b4630'; c.lineWidth = Math.max(3, T * 0.06); c.lineCap = 'round';
    c.beginPath(); c.moveTo(0, fy + T * 0.07); c.lineTo(w, fy + T * 0.07); c.moveTo(0, fy + T * 0.2); c.lineTo(w, fy + T * 0.2); c.stroke();
    for (let i = 0; i <= span; i++) {
      const x = ((i + 0.5) * w) / span;
      c.fillStyle = '#8a5d3f'; c.beginPath(); c.moveTo(x - T * 0.05, fy + T * 0.3); c.lineTo(x - T * 0.05, fy - T * 0.03); c.lineTo(x, fy - T * 0.09); c.lineTo(x + T * 0.05, fy - T * 0.03); c.lineTo(x + T * 0.05, fy + T * 0.3); c.fill();
    }
    this.windows = [];
    const hw = w / 5;
    for (const [i, sc] of [[0, 0.92], [1, 0.78], [3, 0.78], [4, 0.92]]) {
      const x = (i + 0.5) * hw, ww = T * 0.62 * sc, hh = T * 0.36 * sc;
      drawHouse(c, x, vy + 2, ww, hh, W.roof);
      for (const k of [-0.24, 0.24]) this.windows.push([x + ww * k, vy + 2 - hh * 0.55, T * 0.11 * sc]);
    }
    this.windows.push([w / 2 - T * 0.62, vy - T * 0.14, T * 0.06], [w / 2 + T * 0.62, vy - T * 0.14, T * 0.06]);
    // 마을 가운데 놓인 별 꾸러미
    const bx = w / 2, by = vy - T * 0.2;
    c.fillStyle = '#c98a4a'; c.strokeStyle = '#141833'; c.lineWidth = 3;
    c.beginPath(); c.ellipse(bx, by, T * 0.36, T * 0.27, 0, 0, 7); c.fill(); c.stroke();
    c.beginPath(); c.moveTo(bx - T * 0.2, by - T * 0.3); c.quadraticCurveTo(bx, by - T * 0.14, bx + T * 0.2, by - T * 0.3); c.lineTo(bx + T * 0.12, by - T * 0.17); c.lineTo(bx - T * 0.12, by - T * 0.17); c.closePath(); c.fill(); c.stroke();
    star(c, bx, by + T * 0.03, T * 0.13, '#ffe9a8', '#7a4a20');
    this.bg = cv;
  }

  // ── 전투 이벤트 → 효과
  handle(events, battle) {
    for (const e of events) {
      const X = e.x !== undefined ? this.px(e.x) : 0, Y = e.y !== undefined ? this.py(e.y) : 0, T = this.tile;
      switch (e.t) {
        case 'summon': this.born.set(e.cell, 0.4); this.burst(this.px(cellX(e.cell)), this.py(cellY(e.cell)), 8, TC[e.type], 70); break;
        case 'merge': {
          const x = this.px(cellX(e.cell)), y = this.py(cellY(e.cell));
          this.pop.set(e.cell, 0.35); this.burst(x, y, 10 + e.rank * 4, TC.star, 110); this.ring(x, y, T * 0.8, TC[e.type], 0.35); break;
        }
        case 'fire': this.firing.set(e.cell, 0.16); break;
        case 'bolt': this.firing.set(e.cell, 0.16); this.fx.push({ k: 'bolt', life: 0.16, max: 0.16, from: e.cell, pts: e.pts }); break;
        case 'gust': this.firing.set(e.cell, 0.16); this.fx.push({ k: 'gust', life: 0.24, max: 0.24, cell: e.cell, up: e.up, len: e.len }); break;
        case 'quake': this.firing.set(e.cell, 0.22); this.ring(this.px(cellX(e.cell)), this.py(cellY(e.cell)), e.r * T, TC.turtle, 0.32); break;
        case 'splash': this.ring(X, Y, e.r * T, TC.toad, 0.28); break;
        case 'dmg': if (this.floats.length < 26 && (e.v >= 1)) this.floats.push({ x: X, y: Y, v: Math.round(e.v), weak: e.weak, life: 0.6 }); break;
        case 'heal': if (this.floats.length < 26) this.floats.push({ x: X, y: Y, txt: '+', col: '#b6ffd2', life: 0.45 }); break;
        case 'immune': if (this.floats.length < 26) this.floats.push({ x: X, y: Y, txt: '0', col: '#9fb0e8', life: 0.45 }); break;
        case 'kill':
          this.burst(X, Y, e.boss ? 40 : 6, '#ffffff', e.boss ? 200 : 80, true);   // 온기를 되찾아 하얀 김으로 돌아간다
          if (e.gain) { this.floats.push({ x: X, y: Y - 6, txt: `+${e.gain}`, star: true, col: TC.star, life: 0.8 }); }
          if (e.boss) this.quake(9);
          break;
        case 'vanish': this.burst(X, Y, 6, TC.star, 100); break;
        case 'meteor': this.fx.push({ k: 'meteor', life: 0.5, max: 0.5, x: X, y: Y }); this.ring(X, Y, B.hero.posil.radius * T, TC.lantern, 0.5); this.burst(X, Y, 26, TC.star, 220); this.quake(6); break;
        case 'wall': this.fx.push({ k: 'wall', life: B.hero.mongi.slowSec, max: B.hero.mongi.slowSec }); break;
        case 'gate': if (e.dmg > 0) { this.quake(5); this.burst(X, this.py(7.1), 8, '#ff6f86', 90); this.fx.push({ k: 'hurt', life: 0.3, max: 0.3 }); } else this.burst(X, this.py(7.1), 6, '#c9d4f7', 80); break;
        case 'bossIn': this.quake(e.elite ? 3 : 7); break;
        case 'bossPhase': this.ring(X, Y, T * 1.6, '#ff6f86', 0.5); this.quake(6); break;
        case 'item':
          if (e.k === 'yuzu') this.burst(this.w / 2, this.py(7.4), 30, TC.star, 210);
          else if (e.k === 'towel') { this.ring(this.w / 2, this.py(7.4), T * 4, '#ffd9a8', 0.7); this.burst(this.w / 2, this.py(7.4), 20, '#ffffff', 150, true); } else if (e.k === 'soap') { for (const q of battle.enemies) { this.ring(this.px(q.x), this.py(q.y), T * 0.5, '#9ff0e0', 0.6); this.burst(this.px(q.x), this.py(q.y), 4, '#c9f3e8', 60, true); } } else if (e.k === 'fan') this.fx.push({ k: 'fan', life: 0.7, max: 0.7 });
          break;
        case 'revive': this.ring(this.w / 2, this.py(7.4), T * 5, TC.star, 0.8); break;
        default:
      }
    }
    void battle;
  }
  quake(n) { if (!this.reduce) this.shake = Math.max(this.shake, n); }
  ring(x, y, r, col, life) { this.fx.push({ k: 'ring', x, y, r, col, life, max: life }); }
  burst(x, y, n, col, v, steam = false) {
    if (this.reduce) n = Math.ceil(n / 2);
    const cap = this.reduce ? B.pool.particles / 2 : B.pool.particles;
    for (let i = 0; i < n && this.parts.length < cap; i++) {
      const p = this.partPool.pop() || {}, a = Math.random() * 6.283, s = v * (0.35 + Math.random() * 0.65);
      p.x = x; p.y = y; p.vx = Math.cos(a) * s; p.vy = Math.sin(a) * s - v * 0.25; p.life = p.max = 0.3 + Math.random() * 0.35; p.col = col; p.r = (steam ? 3 : 1.6) + Math.random() * (steam ? 4 : 2.4); p.g = steam ? -60 : 190;
      this.parts.push(p);
    }
  }

  // ── 한 프레임
  draw(dt, battle, ui = {}) {
    if (!this.bg) this.background();
    this.t += dt;
    const { c, dpr, tile: T } = this;
    let sx = 0, sy = 0;
    if (this.shake > 0.2) { sx = (Math.random() - 0.5) * this.shake; sy = (Math.random() - 0.5) * this.shake; this.shake *= Math.pow(0.002, dt); }
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.drawImage(this.bg, Math.round(sx * dpr), Math.round(sy * dpr));
    c.setTransform(dpr, 0, 0, dpr, sx * dpr, sy * dpr);
    if (!battle) return;
    this.drawGate(battle);
    if (battle.current >= 0) this.drawCurrent(battle.current);
    this.drawPools(battle, ui);
    this.drawLinks(battle);
    if (ui.drag) this.drawDropHints(battle, ui.drag);
    this.drawTowers(battle, ui, dt);
    this.drawEnemies(battle);
    this.drawShots(battle);
    this.drawFx(dt, battle);
    if (battle.world === 2) this.drawFog();
    if (ui.aim) this.drawAim(ui.aim);
    if (ui.mark) this.drawMark(ui.mark);
    if (ui.drag) this.drawGhost(battle, ui.drag);
    void T;
  }

  drawGate(b) {
    const { c } = this, lit = Math.ceil((b.gateHp / b.gateMax) * this.windows.length);
    this.windows.forEach(([x, y, s], i) => {
      const on = i < lit;
      if (on) { const g = glowSprite(TC.lantern, 64); c.globalAlpha = 0.45 + 0.08 * Math.sin(this.t * 2 + i); c.drawImage(g, x - s * 4, y - s * 4, s * 8, s * 8); c.globalAlpha = 1; }
      c.fillStyle = on ? '#ffd977' : '#1a1f45'; c.beginPath(); c.roundRect(x - s, y - s, s * 2, s * 2, s * 0.5); c.fill();
    });
    const T = this.tile, g = glowSprite(TC.star, 128);
    c.globalAlpha = 0.28 + 0.06 * Math.sin(this.t * 1.7); c.drawImage(g, this.w / 2 - T * 0.9, this.py(7.8) - T * 0.9, T * 1.8, T * 1.8); c.globalAlpha = 1;
    if (b.shield > 0) {
      c.strokeStyle = `rgba(220,230,255,${0.55 + 0.2 * Math.sin(this.t * 5)})`; c.lineWidth = 5; c.lineCap = 'round';
      c.beginPath(); for (let x = 0; x <= this.w; x += 8) c.lineTo(x, this.py(7) + Math.sin(x * 0.07 + this.t * 2) * 4); c.stroke();
    }
  }
  drawCurrent(l) {
    const { c, tile: T } = this, x = this.px(l), h = T * 7;
    c.fillStyle = 'rgba(143,224,255,.10)'; c.fillRect(x + 2, this.oy, T - 4, h);
    c.strokeStyle = 'rgba(200,240,255,.38)'; c.lineWidth = 2; c.lineCap = 'round'; c.beginPath();
    for (let k = 0; k < 9; k++) { const y = this.oy + ((k * 0.8 + this.t * 1.6) % 7) * T, q = x + T * (0.2 + ((k * 37) % 60) / 100); c.moveTo(q, y); c.lineTo(q, Math.min(y + T * 0.28, this.oy + h)); }
    c.stroke();
  }
  /** 수호령이 놓인 자리를 등불이 비춘다. 랭크가 오를수록 넓고 밝다. */
  drawPools(b, ui) {
    const { c, tile: T } = this;
    c.globalCompositeOperation = 'lighter';
    for (let i = 0; i < CELLS; i++) {
      const t = b.grid[i];
      if (!t || (ui.drag && ui.drag.from === i)) continue;
      const r = T * (0.72 + t.rank * 0.16);
      c.globalAlpha = 0.13 + t.rank * 0.05;
      c.drawImage(glowSprite(TC[t.type], 160), this.px(cellX(i)) - r, this.py(cellY(i)) - r + T * 0.08, r * 2, r * 2);
    }
    c.globalAlpha = 1; c.globalCompositeOperation = 'source-over';
  }
  drawLinks(b) {
    const { c, tile: T } = this;
    for (const l of b.links) {
      const x1 = this.px(cellX(l.a)), y1 = this.py(cellY(l.a)), x2 = this.px(cellX(l.b)), y2 = this.py(cellY(l.b));
      c.strokeStyle = SYN_COLOR[l.kinds[0]]; c.globalAlpha = 0.55 + 0.25 * Math.sin(this.t * 3 + l.a); c.lineWidth = 4; c.lineCap = 'round';
      const mx = (x1 + x2) / 2, my = (y1 + y2) / 2, dx = Math.sign(x2 - x1) * T * 0.2, dy = Math.sign(y2 - y1) * T * 0.2;
      c.beginPath(); c.moveTo(mx - dx, my - dy); c.lineTo(mx + dx, my + dy); c.stroke();
      c.globalAlpha = 1; c.fillStyle = SYN_COLOR[l.kinds[0]]; c.beginPath(); c.arc(mx, my, T * 0.065, 0, 7); c.fill();
      c.fillStyle = '#fff'; c.beginPath(); c.arc(mx, my, T * 0.028, 0, 7); c.fill();
    }
  }
  tick(map, key, dt) { const v = map.get(key); if (v === undefined) return 0; const n = v - dt; if (n <= 0) { map.delete(key); return 0; } map.set(key, n); return n; }

  drawTowers(b, ui, dt) {
    const { c, tile: T, dpr } = this, size = T * 1.04;
    for (let i = 0; i < CELLS; i++) {
      const t = b.grid[i];
      const born = this.tick(this.born, i, dt), pop = this.tick(this.pop, i, dt), fire = this.tick(this.firing, i, dt);
      if (!t) continue;
      const x = this.px(cellX(i)); let y = this.py(cellY(i)), sx = 1, sy = 1;
      const bob = Math.sin(this.t * 2.4 + i * 1.7) * 0.018; sx -= bob; sy += bob;
      if (born) { const k = born / 0.4; y -= k * k * T * 0.7; c.globalAlpha = 1 - k * 0.7; sy += k * 0.25; sx -= k * 0.15; }
      if (pop) { const k = Math.sin((pop / 0.35) * Math.PI); sx += k * 0.22; sy += k * 0.22; }
      if (fire) { const k = fire / 0.16; sx += k * 0.08; sy -= k * 0.08; }
      const faded = ui.drag && ui.drag.from === i;
      if (faded) c.globalAlpha = 0.32;
      if (t.rank === 5) {
        c.save(); c.translate(x, y); c.rotate(this.t * 0.5); c.strokeStyle = hexA(TC.star, 0.7); c.lineWidth = 2; c.setLineDash([T * 0.1, T * 0.12]); c.beginPath(); c.arc(0, 0, T * 0.46, 0, 7); c.stroke(); c.setLineDash([]); c.restore();
      }
      const w = size * 0.94 * sx, h = size * 0.94 * sy;
      c.drawImage(sprite('tower', t.rank === 5 ? `${t.type}5` : t.type, fire ? 1 : 0, size * dpr), x - w / 2, y + size * 0.42 - h * 0.94, w, h);
      this.drawRank(x, y + T * 0.42, t.rank);
      c.globalAlpha = 1;
    }
  }
  drawRank(x, y, rank) {
    const { c, tile: T } = this, r = T * 0.072, w = rank * r * 1.9 + r * 1.3;
    c.fillStyle = 'rgba(16,20,48,.82)'; c.beginPath(); c.roundRect(x - w / 2, y - r * 1.35, w, r * 2.7, r * 1.35); c.fill();
    for (let k = 0; k < rank; k++) star(c, x + (k - (rank - 1) / 2) * r * 1.9, y + r * 0.08, r, rank === 5 ? '#ffb648' : '#ffe9a8');
  }

  drawEnemies(b) {
    const { c, tile: T, dpr } = this, list = this.sorted;
    list.length = 0;
    for (const e of b.enemies) if (!e.dead) list.push(e);
    list.sort((a, d) => a.y - d.y);
    for (const e of list) {
      const x = this.px(e.x) + (e.boss ? 0 : Math.sin(e.id * 2.3) * T * 0.09), y = this.py(e.y), s = T * e.size * 1.2;
      const step = this.t * (4 + e.speed * 7) + e.id;
      const flying = e.type === 'bat' || e.type === 'bird';
      const frame = flying ? (Math.sin(step * 2.2) > 0 ? 1 : 0) : e.boss && e.phase ? 1 : 0;
      const wob = e.stunT > 0 ? 0 : Math.sin(step) * (flying ? 0.03 : 0.07);
      c.fillStyle = 'rgba(6,8,24,.34)'; c.beginPath(); c.ellipse(x, y + s * 0.4, s * 0.32, s * 0.09, 0, 0, 7); c.fill();
      const w = s * (1 + wob), h = s * (1 - wob), lift = flying ? T * 0.07 + Math.sin(step) * 2 : Math.abs(Math.sin(step)) * 2;
      if (e.elite) { c.globalAlpha = 0.5; c.drawImage(glowSprite('#ff6f86', 128), x - s * 0.8, y - s * 0.8, s * 1.6, s * 1.6); c.globalAlpha = 1; }
      c.drawImage(sprite('enemy', e.type, frame, s * dpr, e.hurtT > 0.06), x - w / 2, y - h / 2 - lift, w, h);
      if (e.slowT > 0) { c.fillStyle = 'rgba(127,227,234,.85)'; for (let k = -1; k <= 1; k++) { c.beginPath(); c.arc(x + k * s * 0.22, y + s * 0.4, 2.2, 0, 7); c.fill(); } }
      if (e.burnT > 0) emblem(c, 'fire', x + s * 0.3, y - s * 0.32 - lift, 4.4 + Math.sin(this.t * 12) * 0.8, '#ff9a3c');
      if (e.stunT > 0) for (let k = 0; k < 2; k++) star(c, x + Math.cos(this.t * 6 + k * 3.14) * s * 0.3, y - s * 0.46 + Math.sin(this.t * 6 + k * 3.14) * 3, 3.6, '#ffe9a8');
      if (e.boss || e.hp < e.maxHp) {
        const bw = Math.max(20, s * 0.72), bh = e.boss ? 6 : 4, by = y - s * 0.55 - lift - 3;
        c.fillStyle = 'rgba(10,12,32,.85)'; c.beginPath(); c.roundRect(x - bw / 2 - 1, by - 1, bw + 2, bh + 2, 3); c.fill();
        c.fillStyle = e.boss ? '#ff5c7a' : e.elite ? '#ff9a6b' : '#f2a0bd'; c.beginPath(); c.roundRect(x - bw / 2, by, Math.max(1, bw * (e.hp / e.maxHp)), bh, 2); c.fill();
      }
    }
  }

  drawShots(b) {
    const { c, tile: T } = this;
    for (const s of b.shots) {
      if (s.delay > 0) continue;
      const x = this.px(s.x), y = this.py(s.y), fox = s.kind === 'fox', r = T * (fox ? 0.075 : 0.105) * (1 + s.t.rank * 0.07);
      c.globalAlpha = 0.6; c.drawImage(glowSprite(fox ? TC.fire : TC.frost, 64), x - r * 2.6, y - r * 2.6, r * 5.2, r * 5.2); c.globalAlpha = 1;
      c.fillStyle = fox ? '#ffd28a' : '#d7fbff'; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill();
    }
  }

  drawFx(dt, b) {
    const { c, tile: T } = this;
    let k = 0;
    for (const f of this.fx) {
      f.life -= dt;
      if (f.life <= 0) continue;
      this.fx[k++] = f;
      const q = f.life / f.max;
      if (f.k === 'ring') { c.strokeStyle = f.col; c.globalAlpha = q * 0.9; c.lineWidth = 2 + q * 4; c.beginPath(); c.arc(f.x, f.y, f.r * (1 - q * q * 0.75), 0, 7); c.stroke(); } else if (f.k === 'bolt') {
        c.globalAlpha = Math.min(1, q * 1.5); c.lineCap = 'round'; c.lineJoin = 'round';
        const pts = [[cellX(f.from), cellY(f.from) - 0.2], ...f.pts];
        for (const [w, col] of [[5, 'rgba(255,224,102,.45)'], [2, '#fffbe0']]) {
          c.strokeStyle = col; c.lineWidth = w; c.beginPath();
          for (let i = 0; i < pts.length - 1; i++) {
            const [x1, y1] = pts[i], [x2, y2] = pts[i + 1];
            c.moveTo(this.px(x1), this.py(y1));
            for (let j = 1; j < 4; j++) { const t = j / 4, o = ((j * 7 + i * 5) % 3 - 1) * 0.1; c.lineTo(this.px(x1 + (x2 - x1) * t + o), this.py(y1 + (y2 - y1) * t - o)); }
            c.lineTo(this.px(x2), this.py(y2));
          }
          c.stroke();
        }
      } else if (f.k === 'gust') {
        const x = this.px(cellX(f.cell)), y = this.py(cellY(f.cell)), d = f.up ? -1 : 1, head = (1 - q) * f.len * T;
        c.globalAlpha = q * 0.85; c.strokeStyle = '#e4dbff'; c.lineWidth = 3; c.lineCap = 'round'; c.beginPath();
        for (const o of [-0.16, 0, 0.16]) { c.moveTo(x + o * T, y + d * Math.max(0, head - T * 1.1)); c.lineTo(x + o * T, y + d * (head + (o ? 0 : T * 0.25))); }
        c.stroke();
      } else if (f.k === 'meteor') {
        const h = Math.max(0, q - 0.35) / 0.65;
        c.globalAlpha = q; c.strokeStyle = 'rgba(255,233,168,.9)'; c.lineCap = 'round'; c.lineWidth = T * 0.34 * q;
        c.beginPath(); c.moveTo(f.x + this.w * 0.5, f.y - this.w * 0.9); c.lineTo(f.x, f.y); c.stroke();
        c.strokeStyle = '#fff'; c.lineWidth = T * 0.13 * q; c.stroke();
        c.globalAlpha = h; c.drawImage(glowSprite(TC.star, 256), f.x - T * 2.6, f.y - T * 2.6, T * 5.2, T * 5.2);
        star(c, f.x, f.y, T * (0.5 + (1 - q) * 0.5), '#fff6cf');
      } else if (f.k === 'wall') {
        c.globalAlpha = Math.min(1, f.life * 2) * 0.3;
        for (let i = 0; i < 9; i++) { const y = this.oy + T * (0.7 + i * 0.75), x = ((i * 97 + this.t * 26) % (this.w + T * 2)) - T; c.fillStyle = '#eaf0ff'; c.beginPath(); c.ellipse(x, y, T * 0.8, T * 0.2, 0, 0, 7); c.ellipse(x + T * 0.4, y - T * 0.12, T * 0.45, T * 0.2, 0, 0, 7); c.fill(); }
      } else if (f.k === 'fan') {
        c.globalAlpha = q; c.strokeStyle = 'rgba(255,226,196,.85)'; c.lineWidth = 5; c.lineCap = 'round'; c.beginPath();
        for (let i = 0; i < 10; i++) { const x = ((i + 0.5) * this.w) / 10, y = this.py(7) - (1 - q) * T * 6 - ((i * 53) % 90); c.moveTo(x, y); c.quadraticCurveTo(x + 14, y - T * 0.5, x, y - T); }
        c.stroke();
      } else if (f.k === 'hurt') { c.globalAlpha = q * (this.reduce ? 0.12 : 0.3); c.fillStyle = '#ff3d5e'; c.fillRect(0, this.py(6.2), this.w, this.h); }
      c.globalAlpha = 1;
    }
    this.fx.length = k;
    k = 0;
    for (const p of this.parts) {
      p.life -= dt;
      if (p.life <= 0) { this.partPool.push(p); continue; }
      this.parts[k++] = p;
      p.x += p.vx * dt; p.y += p.vy * dt; p.vy += p.g * dt;
      c.globalAlpha = p.life / p.max; c.fillStyle = p.col; c.beginPath(); c.arc(p.x, p.y, p.r, 0, 7); c.fill();
    }
    this.parts.length = k;
    k = 0;
    c.textAlign = 'center'; c.textBaseline = 'middle';
    for (const f of this.floats) {
      f.life -= dt;
      if (f.life <= 0) continue;
      this.floats[k++] = f;
      f.y -= 26 * dt;
      c.globalAlpha = Math.min(1, f.life * 3);
      c.font = `800 ${f.weak ? 14 : f.star ? 15 : 11}px ${THEME.font}`;
      const txt = f.txt || (f.v > 9999 ? `${Math.round(f.v / 1000)}k` : String(f.v));
      c.fillStyle = 'rgba(10,12,32,.75)'; c.fillText(txt, f.x + 1, f.y + 1);
      c.fillStyle = f.col || (f.weak ? '#ffd35c' : '#e8ecff'); c.fillText(txt, f.x, f.y);
      if (f.star) star(c, f.x + 16, f.y - 1, 6, TC.star);
    }
    this.floats.length = k;
    c.globalAlpha = 1;
    void b;
  }
  drawFog() {
    const { c, tile: T } = this;
    for (let i = 0; i < 9; i++) {
      const x = ((i * 113 + this.t * (9 + i)) % (this.w + T * 3)) - T * 1.5, y = this.oy + T * (0.12 + ((i * 29) % 62) / 100);
      c.fillStyle = 'rgba(176,168,236,.30)'; c.beginPath(); c.ellipse(x, y, T * 1.15, T * 0.3, 0, 0, 7); c.ellipse(x + T * 0.4, y - T * 0.16, T * 0.6, T * 0.26, 0, 0, 7); c.fill();
    }
  }

  // ── 조작 표시
  drawDropHints(b, d) {
    const { c, tile: T } = this, from = b.grid[d.from];
    if (!from) return;
    for (let i = 0; i < CELLS; i++) {
      if (i === d.from) continue;
      const t = b.grid[i], merge = canMerge(from, t);
      if (t && !merge && i !== d.over) continue;
      const bad = t && !merge, hot = i === d.over;
      const col = bad ? '#ff6f86' : '#7fe0b0';
      const x = this.px(cellX(i) - 0.5) + 3, y = this.py(cellY(i) - 0.5) + 3, s = T - 6;
      c.beginPath(); c.roundRect(x, y, s, s, T * 0.2);
      c.fillStyle = hexA(col, hot ? 0.42 : merge ? 0.26 : 0.10); c.fill();
      if (hot || merge) { c.strokeStyle = col; c.lineWidth = hot ? 4 : 2.5; c.stroke(); }
    }
  }
  drawGhost(b, d) {
    const t = b.grid[d.from];
    if (!t) return;
    const { c, tile: T, dpr } = this, s = T * 1.04;
    c.globalAlpha = 0.95;
    c.drawImage(sprite('tower', t.rank === 5 ? `${t.type}5` : t.type, 0, s * dpr), d.x - s / 2, d.y - 32 - s / 2, s, s);
    this.drawRank(d.x, d.y - 32 + T * 0.44, t.rank);
    c.globalAlpha = 1;
  }
  drawAim(a) {
    const { c, tile: T } = this;
    c.fillStyle = 'rgba(8,10,28,.34)'; c.fillRect(-20, -20, this.w + 40, this.h + 40);
    for (let l = 0; l < 5; l++) {
      const hot = l === a.lane;
      c.fillStyle = hot ? 'rgba(255,182,72,.28)' : 'rgba(255,233,168,.06)';
      c.beginPath(); c.roundRect(this.px(l) + 4, this.oy + 4, T - 8, T * 7 - 8, 14); c.fill();
      c.strokeStyle = hot ? '#ffb648' : 'rgba(255,233,168,.4)'; c.lineWidth = hot ? 3 : 1.5; c.stroke();
    }
    if (a.lane >= 0) { c.strokeStyle = '#fff1c4'; c.lineWidth = 3; c.setLineDash([8, 7]); c.beginPath(); c.arc(this.px(a.lane + 0.5), this.py(a.y), B.hero.posil.radius * T, 0, 7); c.stroke(); c.setLineDash([]); }
  }
  drawMark(cells) {
    const { c, tile: T } = this, k = 0.5 + 0.5 * Math.sin(this.t * 5);
    for (const i of cells) { c.strokeStyle = `rgba(255,217,119,${0.6 + k * 0.4})`; c.lineWidth = 4; c.beginPath(); c.roundRect(this.px(cellX(i) - 0.5) + 2 - k * 2, this.py(cellY(i) - 0.5) + 2 - k * 2, T - 4 + k * 4, T - 4 + k * 4, T * 0.22); c.stroke(); }
  }
}

export const SYN_COLOR = { bond: '#ffd977', steam: '#ff9db0', gale: '#a6f0ff', grace: '#c8f59a' };

// ── 로비 장면: 별지기 언덕과 마을, 지금까지 모은 친구들
export class LobbyScene {
  constructor(canvas) { this.cv = canvas; this.c = canvas.getContext('2d'); this.t = 0; this.shoot = 3; }
  /** ground: 친구들이 설 땅의 높이(px). 버튼 위에 맞춘다 */
  resize(w, h, dpr, ground) {
    dpr = Math.min(3, dpr || 1); ground = Math.round(ground || h * 0.66);
    if (w === this.w && h === this.h && dpr === this.dpr && ground === this.ground) return;
    this.w = w; this.h = h; this.dpr = dpr; this.ground = ground; this.cv.width = Math.round(w * dpr); this.cv.height = Math.round(h * dpr); this.bg = null;
  }
  background() {
    const { w, h, dpr, ground: G } = this, cv = makeCanvas(w * dpr, h * dpr), c = cv.getContext('2d'); c.scale(dpr, dpr);
    const g = c.createLinearGradient(0, 0, 0, G); g.addColorStop(0, '#0b1029'); g.addColorStop(0.5, '#1b2a62'); g.addColorStop(1, '#4a559c');
    c.fillStyle = g; c.fillRect(0, 0, w, h);
    const r = new Rng(9);
    for (let i = 0; i < 130; i++) { c.fillStyle = `rgba(255,240,205,${r.range(0.2, 0.9)})`; c.beginPath(); c.arc(r.range(0, w), Math.pow(r.next(), 1.4) * (G - 90), r.range(0.5, 1.7), 0, 7); c.fill(); }
    const hill = (y, amp, k, ph, col) => { c.fillStyle = col; c.beginPath(); c.moveTo(0, h); for (let x = 0; x <= w; x += 5) c.lineTo(x, y - Math.sin((x / w) * Math.PI * k + ph) * amp); c.lineTo(w, h); c.fill(); };
    hill(G - 96, 30, 1.6, 0.4, '#33468a');
    hill(G - 62, 26, 1.3, 2.4, '#263a74');
    this.wins = [];
    for (const [fx, dy, s] of [[0.09, -66, 0.95], [0.25, -62, 1.15], [0.78, -62, 1.15], [0.93, -70, 0.9]]) {
      const hw = 42 * s, hh = 24 * s, x = w * fx, y = G + dy + 14; drawHouse(c, x, y, hw, hh, '#7c3b4f', '#30386f');
      for (const k of [-0.22, 0.22]) this.wins.push([x + hw * k, y - hh * 0.5, 3.8 * s]);
    }
    hill(G - 34, 14, 1.05, 0.1, '#1f4a63');
    // 노천탕
    const wy = G - 40, water = c.createLinearGradient(0, wy, 0, h); water.addColorStop(0, '#8fd0cd'); water.addColorStop(0.16, '#4f9aa8'); water.addColorStop(0.5, '#23566f'); water.addColorStop(1, '#122a48');
    c.fillStyle = water; c.beginPath(); c.moveTo(0, h); c.lineTo(0, wy + 10); c.quadraticCurveTo(w / 2, wy - 16, w, wy + 10); c.lineTo(w, h); c.fill();
    c.strokeStyle = 'rgba(255,248,230,.75)'; c.lineWidth = 2.5; c.beginPath(); c.moveTo(0, wy + 10); c.quadraticCurveTo(w / 2, wy - 16, w, wy + 10); c.stroke();
    for (let i = 0; i < 9; i++) { const sx = r.range(0, w), sr = r.range(9, 19); c.fillStyle = i % 2 ? '#2c3a66' : '#3a4a7c'; c.beginPath(); c.ellipse((i / 8) * w, wy + 8 - Math.sin((i / 8) * Math.PI) * 13, sr * 1.3, sr * 0.62, 0, 0, 7); c.fill(); void sx; }
    const low = c.createLinearGradient(0, G, 0, h); low.addColorStop(0, 'rgba(16,22,46,0)'); low.addColorStop(0.55, 'rgba(16,22,46,.5)'); low.addColorStop(1, 'rgba(16,22,46,.9)');
    c.fillStyle = low; c.fillRect(0, G, w, h - G);
    this.bg = cv;
  }
  draw(dt, friends, reduce) {
    if (!this.w) return;
    if (!this.bg) this.background();
    this.t += dt;
    const { c, w, h, dpr } = this;
    c.setTransform(1, 0, 0, 1, 0, 0); c.drawImage(this.bg, 0, 0); c.setTransform(dpr, 0, 0, dpr, 0, 0);
    const g = glowSprite(TC.lantern, 64);
    this.wins.forEach(([x, y, s], i) => { c.globalAlpha = 0.5 + 0.12 * Math.sin(this.t * 1.6 + i); c.drawImage(g, x - s * 4, y - s * 4, s * 8, s * 8); c.globalAlpha = 1; c.fillStyle = '#ffd977'; c.fillRect(x - s, y - s, s * 2, s * 2); });
    if (!reduce) {
      this.shoot -= dt;
      if (this.shoot < 0.7 && this.shoot > 0) { const k = 1 - this.shoot / 0.7, x = w * (0.85 - k * 0.6), y = h * (0.06 + k * 0.17); c.globalAlpha = Math.sin(k * Math.PI); c.strokeStyle = '#fff1c4'; c.lineWidth = 2.4; c.lineCap = 'round'; c.beginPath(); c.moveTo(x, y); c.lineTo(x + 54, y - 15); c.stroke(); star(c, x, y, 6, '#fff6cf'); c.globalAlpha = 1; }
      if (this.shoot <= 0) this.shoot = 5 + Math.random() * 5;
    }
    // 가운데에 영웅, 양옆으로 지금까지 모은 수호령. 멀어질수록 작게 언덕 뒤로 선다
    const room = Math.max(90, this.ground - (this.top || 0)), big = Math.min(178, w * 0.43, room * 0.8);
    const L = friends.map((f, i) => {
      const k = Math.ceil(i / 2), side = i % 2 ? -1 : 1, s = i ? big * (0.68 - k * 0.07) : big;
      const x = w / 2 + (i ? side * (big * 0.49 + (k - 1) * big * 0.215) : 0), y = this.ground - 26 - s * 0.36 - (k ? 6 + k * 13 : 0) + Math.sin(this.t * 2 + i * 1.3) * 1.8;
      return { ...f, x, y, s, k };
    }).sort((a, b) => b.k - a.k);
    if (!reduce) for (let i = 0; i < 6; i++) { const q = (this.t * 0.09 + i / 6) % 1, x = w * (0.12 + ((i * 37) % 80) / 100) + Math.sin(this.t + i) * 8; c.globalAlpha = Math.sin(q * Math.PI) * 0.2; const z = 60 + q * 70; c.drawImage(glowSprite('#ffffff', 96), x - z / 2, this.ground - 50 - q * 170 - z / 2, z, z); }
    c.globalAlpha = 1;
    for (const f of L) {
      c.globalCompositeOperation = 'lighter'; c.globalAlpha = 0.22; c.drawImage(glowSprite(TC[f.glow] || TC.lantern, 160), f.x - f.s, f.y - f.s * 0.85, f.s * 2, f.s * 2); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over';
      c.drawImage(sprite(f.kind, f.id, 0, f.s * dpr), f.x - f.s / 2, f.y - f.s / 2, f.s, f.s);
      // 물에 잠긴 아랫부분과 물결
      const wy = f.y + f.s * 0.36;
      c.fillStyle = 'rgba(94,168,178,.78)'; c.beginPath(); c.ellipse(f.x, wy + f.s * 0.07, f.s * 0.5, f.s * 0.125, 0, 0, 7); c.fill();
      c.strokeStyle = 'rgba(255,255,255,.85)'; c.lineWidth = 2.4; c.lineCap = 'round'; c.beginPath(); c.moveTo(f.x - f.s * 0.52, wy); c.quadraticCurveTo(f.x, wy + f.s * 0.2, f.x + f.s * 0.52, wy); c.stroke();
    }
  }
}
export { ELEMENT };
