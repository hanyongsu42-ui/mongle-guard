// art.js ── 그림 도구. 캐릭터는 몽글탕의 벡터 그림(cast.js)을 불러와 필요한 크기로 구워 캔버스에 쓴다.
// 별·빛·속성 문양은 도형으로 그린다. 외부 이미지 파일은 쓰지 않는다.
import { castSvg, castShadow, ENEMY_KEYS } from './cast.js';
import { THEME } from './config.js';

const INK = '#141833';

// ── 붓
function brush(c) {
  const done = (fill, line = INK, w = 3.6) => {
    if (fill) { c.fillStyle = fill; c.fill(); }
    if (line) { c.strokeStyle = line; c.lineWidth = w; c.lineJoin = 'round'; c.lineCap = 'round'; c.stroke(); }
  };
  return {
    ell(x, y, rx, ry, fill, line, w, rot = 0) { c.beginPath(); c.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2); done(fill, line, w); },
    poly(pts, fill, line, w) { c.beginPath(); pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.closePath(); done(fill, line, w); },
    /** 곡선: [x,y] 시작, 이후 [cx,cy,x,y] 2차 곡선 */
    curve(start, segs, fill, line, w, close = true) {
      c.beginPath(); c.moveTo(...start);
      for (const s of segs) (s.length === 2 ? c.lineTo(...s) : s.length === 4 ? c.quadraticCurveTo(...s) : c.bezierCurveTo(...s));
      if (close) c.closePath();
      done(fill, line, w);
    },
    line(pts, color, w) { c.beginPath(); pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); done(null, color, w); },
    round(x, y, w, h, r, fill, line, lw) { c.beginPath(); c.roundRect(x, y, w, h, r); done(fill, line, lw); },
  };
}

// ── 속성 문양
export function emblem(c, element, x, y, r, color = '#fff') {
  const b = brush(c);
  c.save(); c.translate(x, y); c.scale(r / 10, r / 10);
  if (element === 'fire') b.curve([0, -11], [[8, -3, 8, 3], [8, 10, 0, 10], [-8, 10, -8, 3], [-8, -1, -3, -4], [-1, -6, 0, -11]], color, null);
  else if (element === 'frost') for (let i = 0; i < 3; i++) { const a = (i * Math.PI) / 3 + Math.PI / 2; b.line([[Math.cos(a) * 10, Math.sin(a) * 10], [-Math.cos(a) * 10, -Math.sin(a) * 10]], color, 3.2); }
  else if (element === 'bolt') b.poly([[3, -11], [-7, 2], [-1, 2], [-3, 11], [7, -3], [1, -3]], color, null);
  else if (element === 'wind') { c.beginPath(); for (let t = 0; t < 26; t++) { const a = t * 0.42, q = 1 + t * 0.36; c.lineTo(Math.cos(a) * q, Math.sin(a) * q); } c.strokeStyle = color; c.lineWidth = 3; c.lineCap = 'round'; c.stroke(); }
  else if (element === 'moon') { c.beginPath(); c.arc(0, 0, 10, -1.1, 2.7, false); c.arc(-4.5, -3.2, 8.6, 2.45, -0.75, true); c.closePath(); c.fillStyle = color; c.fill(); }
  else if (element === 'earth') b.poly([[0, -10], [9, 0], [0, 10], [-9, 0]], color, null);
  c.restore();
}

export function star(c, x, y, r, fill, line = null, points = 5, inner = 0.48) {
  c.beginPath();
  for (let i = 0; i < points * 2; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / points, q = i % 2 ? r * inner : r;
    c.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q);
  }
  c.closePath();
  if (fill) { c.fillStyle = fill; c.fill(); }
  if (line) { c.strokeStyle = line; c.lineWidth = Math.max(1, r * 0.22); c.lineJoin = 'round'; c.stroke(); }
}


// ── 벡터 그림 → <img>. 게임을 시작할 때 한 번 모두 불러 두면 그 뒤로는 기다리지 않는다
const svgURL = (svg) => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
const images = new Map();
function image(kind, id, frame) {
  const key = `${kind}/${id}/${frame}`;
  let im = images.get(key);
  if (!im) { im = new Image(); im.src = svgURL(castSvg(kind, id, frame, kind === 'tower')); images.set(key, im); }
  return im;
}
/** 전투·로비에 나오는 그림을 모두 준비한다 */
export function preloadCast() {
  const all = [];
  for (const id of Object.keys(THEME.cast.tower)) for (const v of ['', '5']) for (const f of [0, 1]) all.push(image('tower', id + v, f));
  for (const id of ENEMY_KEYS) for (const f of [0, 1]) all.push(image('enemy', id, f));
  for (const id of Object.values(THEME.cast.hero)) all.push(image('friend', id, 0));
  for (const [id] of Object.values(THEME.cast.tower)) all.push(image('friend', id, 0));
  return Promise.all(all.map((im) => im.decode().catch(() => {})));
}

// ── 스프라이트 캐시
const cache = new Map();
function make(px) { const cv = document.createElement('canvas'); cv.width = cv.height = Math.max(2, Math.ceil(px)); return cv; }

/** kind: tower|enemy|hero, frame: 표정·날갯짓 0/1, px: 실제 픽셀 크기, flash: 하얗게 번쩍이는 판 */
export function sprite(kind, id, frame, px, flash = false) {
  px = Math.round(px);
  const key = `${kind}/${id}/${frame}/${px}/${flash ? 1 : 0}`;
  let cv = cache.get(key);
  if (cv) return cv;
  cv = make(px);
  const im = image(kind, id, frame);
  if (!im.complete || !im.naturalWidth) return cv;          // 아직 준비 전이면 빈 칸(저장하지 않아 다음 프레임에 다시 굽는다)
  const c = cv.getContext('2d');
  c.drawImage(im, 0, 0, px, px);
  if (flash) { c.globalCompositeOperation = 'source-atop'; c.fillStyle = 'rgba(255,255,255,.72)'; c.fillRect(0, 0, px, px); }
  cache.set(key, cv);
  return cv;
}
/** 부드러운 빛 웅덩이 */
export function glowSprite(color, px) {
  px = Math.round(px);
  const key = `glow/${color}/${px}`;
  let cv = cache.get(key);
  if (cv) return cv;
  cv = make(px);
  const c = cv.getContext('2d'), r = px / 2;
  const g = c.createRadialGradient(r, r, 0, r, r, r);
  g.addColorStop(0, color); g.addColorStop(0.35, hexA(color, 0.42)); g.addColorStop(1, hexA(color, 0));
  c.fillStyle = g; c.fillRect(0, 0, px, px);
  cache.set(key, cv);
  return cv;
}
export function hexA(hex, a) { const n = parseInt(hex.slice(1), 16); return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})`; }
export function clearSprites() { cache.clear(); }

const urls = new Map();
/** DOM 카드용 그림 주소. 벡터라서 어느 크기에서도 선명하다. silhouette 이면 아직 못 만난 항목 */
export function spriteURL(kind, id, silhouette = false) {
  const key = `${kind}/${id}/${silhouette}`;
  if (!urls.has(key)) urls.set(key, svgURL(silhouette ? castShadow(kind, id) : castSvg(kind, id, 0)));
  return urls.get(key);
}
