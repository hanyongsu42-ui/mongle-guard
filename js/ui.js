// ui.js ── DOM 화면(HUD·로비·목록·덮는 창)과 문안 적용. 값이 바뀔 때만 DOM 을 고친다.
import { BALANCE as B, THEME, VERSION } from './config.js';
import { STAGES, WORLDS } from './stages.js';
import { TOWER_IDS, SYNERGY_IDS, towerDps, computeDamage } from './towers.js';
import { ENEMY_IDS } from './enemies.js';
import { spriteURL } from './art.js';
import { itemPic } from './cast.js';
import {
  NODE_IDS, HERO_IDS, ITEM_IDS, ACHIEVEMENTS, nodeCost, canBuy, totalStars, isUnlocked, endlessOpen, dailyOpen, speed2Open, recommendDeck, assistOf,
} from './progress.js';

const svg = (d, extra = '') => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" ${extra}>${d}</svg>`;
const solid = (d) => `<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">${d}</svg>`;
export const ICONS = {
  dust: solid('<path d="M12 1.6c1 5.900 3.700 8.900 9.800 10.400-6.100 1.500-8.800 4.500-9.800 10.400-1-5.900-3.700-8.900-9.800-10.400 6.100-1.500 8.800-4.500 9.800-10.400z"/>'),
  shard: solid('<path d="M12 2l6 7-6 13L6 9z"/><path d="M12 2l6 7H6z" fill="#fff" opacity=".45"/>'),
  star: solid('<path d="M12 1.800l3.100 6.700 7.300.9-5.400 5 1.400 7.200L12 18l-6.400 3.600L7 14.400l-5.400-5 7.300-.9z"/>'),
  gate: solid('<path d="M12 2c4 0 7 3 7 7v12h-5v-7a2 2 0 0 0-4 0v7H5V9c0-4 3-7 7-7z"/>'),
  pause: solid('<rect x="5" y="4" width="5" height="16" rx="1.500"/><rect x="14" y="4" width="5" height="16" rx="1.500"/>'),
  back: svg('<path d="M15 5l-7 7 7 7"/>'), lock: svg('<rect x="5" y="10.500" width="14" height="10" rx="2.500"/><path d="M8 10.500V7.500a4 4 0 0 1 8 0v3"/>'),
  map: svg('<path d="M3 6.500l6-2.500 6 2.500 6-2.500v13.500l-6 2.500-6-2.500-6 2.500z"/><path d="M9 4v13.500M15 6.500V20"/>'),
  constel: svg('<path d="M4 17l5-9 6 4 5-7"/><circle cx="4" cy="17" r="1.800" fill="currentColor"/><circle cx="9" cy="8" r="1.800" fill="currentColor"/><circle cx="15" cy="12" r="1.800" fill="currentColor"/><circle cx="20" cy="5" r="1.800" fill="currentColor"/>'),
  book: svg('<path d="M4 5.500C7 4 10 4.500 12 6.500 14 4.500 17 4 20 5.500v13c-3-1.500-6-1-8 1-2-2-5-2.500-8-1z"/><path d="M12 6.500v13"/>'),
  gear: svg('<circle cx="12" cy="12" r="3.200"/><path d="M12 2.500v3M12 18.500v3M2.500 12h3M18.500 12h3M5.300 5.300l2.100 2.100M16.600 16.600l2.100 2.100M18.700 5.300l-2.100 2.100M7.400 16.600l-2.100 2.100"/>'),
  film: svg('<rect x="3" y="5" width="18" height="14" rx="3"/><path d="M10 9l5 3-5 3z" fill="currentColor"/>'),
  bag: svg('<path d="M5.500 8.500h13l1 11.500h-15z"/><path d="M9 11V7a3 3 0 0 1 6 0v4"/>'),
  gift: svg('<path d="M4 11h16v9H4zM3 7.500h18V11H3zM12 7.500V20"/><path d="M12 7.500C9 7.500 7 6.500 7.500 4.500S11 3 12 7.500C13 3 16 2.500 16.500 4.500S15 7.500 12 7.500z"/>'),
  crown: solid('<path d="M3 19h18l1.500-12-6 4.500L12 4 7.500 11.500 1.500 7z"/>'),
  b_cheer: solid('<path d="M12 1.800l3.100 6.700 7.300.9-5.400 5 1.400 7.200L12 18l-6.400 3.600L7 14.400l-5.400-5 7.300-.9z"/>'),
  b_swift: svg('<path d="M4 6l7 6-7 6M13 6l7 6-7 6"/>'), b_door: solid('<path d="M12 2c4 0 7 3 7 7v12h-5v-7a2 2 0 0 0-4 0v7H5V9c0-4 3-7 7-7z"/>'),
  b_fount: solid('<path d="M12 2c4 5 7 8.500 7 12.500a7 7 0 0 1-14 0C5 10.500 8 7 12 2z"/>'), b_merger: svg('<circle cx="8" cy="12" r="5.500"/><circle cx="16" cy="12" r="5.500"/>'),
  b_hunter: svg('<circle cx="12" cy="12" r="8"/><path d="M12 1.500v5M12 17.500v5M1.500 12h5M17.500 12h5"/>'), b_frost: svg('<path d="M12 2v20M3.500 7l17 10M20.500 7l-17 10"/>'),
  b_chain: solid('<path d="M13.500 1.500L5 13.500h5.500L9 22.500 19 9.500h-6z"/>'), b_aura: solid('<path d="M15.500 3A9.500 9.500 0 1 0 21 15.500 8 8 0 0 1 15.500 3z"/>'),
  b_meteor: svg('<path d="M20 4l-8 8M21 10l-5 5M14 3L9 8"/><circle cx="8" cy="16" r="4.500" fill="currentColor"/>'),
};
const ic = (n, cls = '') => `<span class="ic ${cls}">${ICONS[n]}</span>`;
const pic = (kind, id, sil = false) => `<img src="${spriteURL(kind, id, sil)}" alt="" width="72" height="72" draggable="false">`;
const stars = (n) => [1, 2, 3].map((i) => ic('star', i <= n ? 'star-on' : 'star-off')).join('');
const num = (v) => (Math.abs(v) >= 100 ? String(Math.round(v)) : String(Math.round(v * 10) / 10));

export class UI {
  constructor(app) {
    this.app = app;
    this.$ = (id) => document.getElementById(id);
    this.screen = this.$('screen'); this.overlay = this.$('overlay'); this.battle = this.$('battle');
    this.hud = {}; this.tab = { world: 0, codex: 'tower' };
    document.querySelectorAll('[data-ic]').forEach((e) => { e.innerHTML = ICONS[e.dataset.ic]; });
  }

  // ── 문안
  get lang() { return this.app.save.settings.lang === 'en' ? 'en' : 'ko'; }
  t(key, v = {}) { let s = THEME.strings[this.lang][key] ?? key; for (const k in v) s = s.replaceAll(`{${k}}`, v[k]); return s; }
  name(group, id) { return THEME.names[this.lang][group][id]; }
  text(group, id) { return THEME.texts[this.lang][group][id]; }
  get title() { return `${THEME.title[this.lang]} ${THEME.working[this.lang]}`.trim(); }
  applyLang() {
    document.documentElement.lang = this.lang; document.title = this.title;
    this.$('h-pause').setAttribute('aria-label', this.t('paused'));
    this.$('field').setAttribute('aria-label', this.t('gate'));
    this.$('b-summon').querySelector('.lbl').textContent = this.t('summon');
    this.$('b-bag').setAttribute('aria-label', this.t('bag'));
    this.hud = {};
    this.skillHTML();
  }
  calm(on) { this.$('app').classList.toggle('calm', on); }

  // ── 화면
  show(name) {
    const html = { lobby: () => this.lobby(), stages: () => this.stages(), deck: () => this.deck(), meta: () => this.meta(), codex: () => this.codex(), settings: () => this.settings(), shop: () => this.shop(), battle: () => '' }[name]();
    this.screen.innerHTML = html;
    this.battle.hidden = name !== 'battle';
    this.screen.dataset.name = name;
    const sc = this.screen.querySelector('.scroll');
    if (sc) { sc.scrollTop = this.keep === name ? this.keepTop : 0; }
    this.keep = null;
  }
  /** 스크롤 위치를 지키며 다시 그린다 */
  refresh(name) { const sc = this.screen.querySelector('.scroll'); this.keep = name; this.keepTop = sc ? sc.scrollTop : 0; this.show(name); }
  header(title, right = '') {
    return `<header><button class="icon-btn" data-act="back" aria-label="${this.t('back')}">${ic('back')}</button><h2>${title}</h2>${right}</header>`;
  }
  shards() { return `<span class="shards">${ic('shard')}${this.app.save.meta.starShards}</span>`; }

  lobby() {
    const s = this.app.save, a = this.app, next = STAGES[Math.min(s.player.unlockedStages, 20) - 1], done = s.player.cleared.length >= 20;
    const eo = endlessOpen(s), dop = dailyOpen(s), dc = a.daily(), claimed = s.daily.clearedKey === dc.key;
    const words = THEME.title[this.lang].split(' ');
    const canStar = NODE_IDS.some((id) => canBuy(s, id));
    const free = a.adReady('free_shard');
    return `<div class="lobby">
      <div class="top"><span class="best">${s.endless.bestWave ? this.t('best', { n: s.endless.bestWave }) : ''}</span>${this.shards()}</div>
      ${free ? this.adBtn('free_shard', 'ad-shard', this.t('freeShard', { n: B.reward.freeShard }), 'small free') : ''}
      <div class="logo"><h1>${words.map((w) => `<span>${w}</span>`).join('')}</h1>${THEME.working[this.lang] ? `<small>${THEME.working[this.lang]}</small>` : ''}<p>${this.t('tagline')}</p></div>
      <div class="grow"></div>
      <button class="btn primary play" data-act="play">${this.t('play')}<small>${done ? this.t('playDone') : this.t('playNext', { id: next.id })}</small></button>
      <div class="duo">
        <button class="btn" data-act="endless" ${eo ? '' : 'data-locked'}>${this.t('endless')}<small>${eo ? this.t('best', { n: s.endless.bestWave }) : this.t('lockEndless')}</small></button>
        <button class="btn" data-act="daily" ${dop ? '' : 'data-locked'}>${this.t('daily')}<small>${!dop ? this.t('lockDaily') : claimed ? this.t('dailyDone') : this.t('dailyGo', { n: B.reward.daily })}</small></button>
      </div>
      <nav class="tabs">
        <button data-act="go" data-id="stages">${ic('map')}${this.t('tabStages')}</button>
        <button data-act="go" data-id="meta" class="${canStar ? 'dot' : ''}">${ic('constel')}${this.t('tabMeta')}</button>
        <button data-act="go" data-id="shop">${ic('bag')}${this.t('shop')}</button>
        <button data-act="go" data-id="codex">${ic('book')}${this.t('tabCodex')}</button>
        <button data-act="go" data-id="settings">${ic('gear')}${this.t('tabSettings')}</button>
      </nav>
    </div>`;
  }

  stages() {
    const s = this.app.save, open = STAGES[Math.min(s.player.unlockedStages, 20) - 1];
    const w = this.tab.world || open.world; this.tab.world = w;
    const list = STAGES.filter((x) => x.world === w);
    const face = (x) => (x.boss ? 'boss' : x.isNew || x.waves[x.waveCount - 1].mains[0]);
    return `<div class="page">${this.header(this.t('tabStages'), `<span class="shards">${ic('star', 'star-on')}${totalStars(s)}/60</span>`)}
      <div class="seg" role="tablist">${WORLDS.map((q) => `<button role="tab" aria-selected="${q.id === w}" data-act="world" data-id="${q.id}">${this.name('world', q.id)}</button>`).join('')}</div>
      <div class="scroll">
        ${!isUnlocked(s, list[0].n) ? `<p class="muted world-note">${this.t('worldLocked')}</p>` : w > 1 ? `<p class="muted world-note">${this.t(`worldRule${w}`)}</p>` : ''}
        <div class="stages">${list.map((x) => {
    const un = isUnlocked(s, x.n), now = un && !s.player.cleared.includes(x.id);
    return `<button class="stage ${un ? '' : 'locked'} ${now ? 'now' : ''} ${x.boss ? 'boss' : ''}" data-act="stage" data-id="${x.id}" ${un ? '' : 'aria-disabled="true"'}>
            <span><span class="no">${x.id}</span><span class="st" aria-label="${this.t('firstStar', { n: s.player.stars[x.id] || 0 })}">${un ? stars(s.player.stars[x.id] || 0) : ic('lock')}</span></span>
            <span class="meta">${now ? this.t('newMark') : this.t('waves', { n: x.waveCount })}</span>${pic('enemy', face(x), !un)}</button>`;
  }).join('')}</div>
      </div></div>`;
  }

  deck() {
    const a = this.app, s = a.save, p = a.pending, daily = p.mode === 'daily';
    const st = p.stage, deck = daily ? p.deck : s.towers.deck;
    const foes = p.mode === 'endless' ? ENEMY_IDS : [...st.pool, ...(st.boss ? ['boss'] : [])];
    const heading = p.mode === 'endless' ? this.t('endless') : daily ? this.t('daily') : `${st.id} ${this.name('world', st.world)}`;
    const rec = recommendDeck(s, st);
    const rule = daily ? this.text('rule', p.rule.id) : null;
    const help = st && !daily ? assistOf(s, st.id) : 0;
    const slots = [0, 1, 2, 3, 4].map((i) => (deck[i]
      ? `<button class="slot on" data-act="${daily ? 'none' : 'deck-toggle'}" data-id="${deck[i]}" aria-label="${this.name('tower', deck[i])}">${pic('tower', deck[i])}</button>`
      : '<div class="slot"></div>')).join('');
    return `<div class="page">${this.header(heading, this.shards())}
      <div class="scroll">
        ${rule ? `<div class="row"><div class="body"><h3>${rule[0]}</h3><p>${rule[1]}</p></div></div>` : ''}
        ${st && !daily && st.world > 1 ? `<p class="muted">${this.t(`worldRule${st.world}`)}</p>` : ''}
        ${help ? `<div class="row"><span class="ic star-on" style="font-size:26px">${ICONS.star}</span><div class="body"><h3>${this.t('assist', { n: Math.round(help * 100) })}</h3></div></div>` : ''}
        <div class="sec"><h3>${this.t('foes')}</h3>${st ? `<span class="muted">${this.t('waves', { n: st.waveCount })}</span>` : ''}</div>
        <div class="foes">${foes.map((id) => { const w = B.enemies[id].weak; return `<div class="foe">${pic('enemy', id)}<span>${this.name('enemy', id)}<small style="color:${w ? THEME.colors[w] : 'var(--mist)'}">${w ? this.t('weakTo', { el: this.name('element', w) }) : this.t('noWeak')}</small></span></div>`; }).join('')}</div>
        <div class="sec"><h3>${this.t('deckTitle')}</h3>${daily ? '' : `<button class="btn small" data-act="deck-rec">${this.t('deckRec')}</button>`}</div>
        <div class="slots">${slots}</div>
        <p class="muted" style="margin-top:8px">${daily ? this.t('borrowed') : this.t('deckHint', { n: Math.round(100 / deck.length) })}</p>
        ${daily ? '' : `<p class="muted">${s.towers.owned.length > 5 ? this.t('recLine', { list: rec.map((t) => this.name('tower', t)).join(', ') }) : this.t('recNone')}</p>
        <div class="sec"><h3>${this.t('deckOwned')}</h3></div>
        <div class="cards">${TOWER_IDS.map((id) => { const own = s.towers.owned.includes(id), at = STAGES.find((x) => x.tower === id);
    return own ? `<button class="tcard" aria-pressed="${deck.includes(id)}" data-act="deck-toggle" data-id="${id}">${pic('tower', id)}${this.name('tower', id)}<small style="color:${THEME.colors[B.towers[id].element]}">${this.name('element', B.towers[id].element)}</small></button>`
      : `<div class="tcard off">${pic('tower', id, true)}${this.name('tower', id)}<small>${at.id}</small></div>`; }).join('')}</div>`}
        <div class="sec"><h3>${this.t('heroPick')}</h3></div>
        <div class="heroes">${HERO_IDS.map((id) => { const own = s.hero.owned.includes(id);
    return `<button class="hcard" aria-pressed="${s.hero.selected === id}" data-act="hero" data-id="${id}" ${own ? '' : 'disabled'}>${pic('hero', id, !own)}<span>${this.name('hero', id)}<small>${own ? this.text('hero', id)[0].split('. ')[1] : '2-1'}</small></span></button>`; }).join('')}</div>
      </div>
      <div class="foot"><button class="btn primary" data-act="depart">${this.t('depart')}</button></div></div>`;
  }

  meta() {
    const s = this.app.save, N = s.meta.nodes;
    const pos = { power: [44, 112], gate: [98, 52], fount: [166, 92], merge: [222, 34], lesson: [284, 78], luck: [328, 28] };
    const seq = NODE_IDS.map((k) => pos[k]);
    const sky = `<svg class="sky" viewBox="0 0 368 146" aria-hidden="true"><path d="M${seq.map((p) => p.join(' ')).join('L')}" stroke="#5a69b8" stroke-width="2" stroke-dasharray="2 6" stroke-linecap="round" fill="none"/>${NODE_IDS.map((k) => {
      const q = N[k] / B.meta[k].max, [x, y] = pos[k], r = 7 + q * 11;
      let d = ''; for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i * Math.PI) / 5, rr = i % 2 ? r * 0.48 : r; d += `${i ? 'L' : 'M'}${(x + Math.cos(a) * rr).toFixed(1)} ${(y + Math.sin(a) * rr).toFixed(1)}`; }
      return `<circle cx="${x}" cy="${y}" r="${r * 2.1}" fill="#ffe9a8" opacity="${(q * 0.28).toFixed(2)}"/><path d="${d}Z" fill="${N[k] ? '#ffe9a8' : '#33407f'}" stroke="${N[k] ? '#ffb648' : '#5a69b8'}" stroke-width="2" stroke-linejoin="round"/>`;
    }).join('')}</svg>`;
    return `<div class="page">${this.header(this.t('metaTitle'), this.shards())}
      <div class="scroll">${sky}<p class="muted" style="margin-bottom:12px">${this.t('metaHint')}</p><div class="rows">${NODE_IDS.map((k) => {
      const lv = N[k], M = B.meta[k], cost = nodeCost(k, lv), [nm, de] = this.text('node', k), max = lv >= M.max;
      return `<div class="row"><div class="body"><h3>${nm}</h3><p>${de}</p><div class="pips" role="img" aria-label="${this.t('level', { n: lv, m: M.max })}">${Array.from({ length: M.max }, (_, i) => `<i class="${i < lv ? 'on' : ''}"></i>`).join('')}</div></div>
        <button class="btn ${canBuy(s, k) ? 'primary' : ''}" data-act="buy" data-id="${k}" ${max ? 'disabled' : ''} aria-label="${nm} ${max ? this.t('maxed') : `${this.t('buy')} ${cost}`}">${max ? this.t('maxed') : `${this.t('buy')}<small>${ic('shard')}${cost}</small>`}</button></div>`;
    }).join('')}</div></div></div>`;
  }

  codex() {
    const s = this.app.save, tab = this.tab.codex, tabs = [['tower', 'cTowers'], ['enemy', 'cEnemies'], ['synergy', 'cSynergy'], ['hero', 'cHeroes'], ['ach', 'cAch']];
    let body = '';
    const row = (img, h, p, facts = '', off = false, more = '') => `<div class="row ${off ? 'off' : ''}">${img}<div class="body"><h3>${h}</h3><p>${p}</p>${facts ? `<p class="facts">${facts}</p>` : ''}${more}</div></div>`;
    if (tab === 'tower') body = TOWER_IDS.map((id) => {
      const own = s.towers.owned.includes(id), d = B.towers[id], [de, r5] = this.text('tower', id);
      const facts = d.dmg ? `${this.t('stat_dmg')} ${d.dmg}, ${this.t('sec', { n: d.interval })}, ${this.t('stat_range')} ${this.t('cells', { n: d.range })}` : `${this.t('stat_aura')} +${d.aura[1] * 100}~${d.aura[5] * 100}%`;
      return own ? row(`<span class="pairs big">${pic('tower', id)}${pic('tower', `${id}5`)}</span>`, `${this.name('tower', id)} <small class="to5">${this.name('tower5', id)}</small>`, de, `<span style="color:${THEME.colors[d.element]}">${this.name('element', d.element)}</span> ${facts}`, false, `<p class="r5">${this.t('r5')}: ${r5}</p><p>${this.t('summons', { n: s.towers.summons[id] || 0 })}</p>`)
        : row(pic('tower', id, true), this.name('tower', id), this.t('unseen'), STAGES.find((x) => x.tower === id).id, true);
    }).join('');
    else if (tab === 'enemy') body = [...ENEMY_IDS, 'boss'].map((id) => {
      const n = s.codex.enemies[id] || 0, d = B.enemies[id];
      return n ? row(pic('enemy', id), this.name('enemy', id), this.text('enemy', id), `<span style="color:${d.weak ? THEME.colors[d.weak] : 'inherit'}">${d.weak ? this.t('weakTo', { el: this.name('element', d.weak) }) : this.t('noWeak')}</span>, ${this.t('stat_hp')} ${d.hp}, ${this.t('stat_spd')} ${d.speed}`, false, `<p>${this.t('kills', { n })}</p>`)
        : row(pic('enemy', id, true), this.name('enemy', id), this.t('unseen'), '', true);
    }).join('');
    else if (tab === 'synergy') body = SYNERGY_IDS.map((id) => {
      const pair = { bond: ['fox', 'fox'], steam: ['fox', 'toad'], gale: ['squirrel', 'owl'], grace: ['deer', 'fox'] }[id], [a, b] = this.text('synergy', id), on = !!s.codex.synergies[id];
      return row(`<span class="pairs">${pic('tower', pair[0], !on)}${pic('tower', pair[1], !on)}</span>`, this.name('synergy', id), a, b, !on);
    }).join('');
    else if (tab === 'hero') body = HERO_IDS.map((id) => {
      const own = s.hero.owned.includes(id), [p, k] = this.text('hero', id), cd = B.hero[id].cooldown;
      return row(pic('hero', id, !own), this.name('hero', id), own ? p : this.t('skillLocked', { name: this.name('hero', id) }), own ? `${this.name('skill', id)}, ${this.t('sec', { n: cd })}` : '', !own, own ? `<p>${k}</p>` : '');
    }).join('');
    else body = ACHIEVEMENTS.map((a) => {
      const [n, d] = this.text('ach', a.id), got = !!s.achievements[a.id], v = Math.min(a.goal, a.value(s));
      return `<div class="row ${got ? '' : 'off'}"><span class="ic ${got ? 'star-on' : 'star-off'}" style="font-size:28px">${ICONS.star}</span><div class="body"><h3>${n}</h3><p>${d}</p>${a.goal > 1 ? `<div class="prog"><i style="width:${got ? 100 : (v / a.goal) * 100}%"></i></div>` : ''}</div><span class="shards" style="font-size:15px">${ic('shard')}${a.shards}</span></div>`;
    }).join('');
    return `<div class="page">${this.header(this.t('codexTitle'), this.shards())}
      <div class="seg" role="tablist">${tabs.map(([id, k]) => `<button role="tab" aria-selected="${id === tab}" data-act="codex-tab" data-id="${id}">${this.t(k)}</button>`).join('')}</div>
      <div class="scroll"><div class="rows">${body}</div></div></div>`;
  }

  toggles() {
    const S = this.app.save.settings;
    return ['music', 'sfx', 'vibrate', 'reduceFx'].map((k) => `<button class="switch" role="switch" aria-checked="${S[k]}" data-act="toggle" data-id="${k}"><span>${this.t(k)}</span><i></i></button>`).join('');
  }
  settings() {
    const a = this.app;
    return `<div class="page">${this.header(this.t('setTitle'))}<div class="scroll"><div class="rows">${this.toggles()}
      <div class="sec"><h3>${this.t('lang')}</h3></div>
      <div class="seg" style="padding:0">${['ko', 'en'].map((l) => `<button aria-selected="${this.lang === l}" role="tab" data-act="lang" data-id="${l}">${l === 'ko' ? '한국어' : 'English'}</button>`).join('')}</div>
      <div style="height:6px"></div>
      ${this.quietBox(true)}
      ${a.canPreview ? `<button class="switch" role="switch" aria-checked="${a.save.adStats.preview}" data-act="preview"><span>${this.t('preview')}</span><i></i></button>` : ''}
      <button class="btn" data-act="policy">${this.t('policy')}</button>
      ${a.ads.provider() === 'native' ? `<button class="btn" data-act="privacy">${this.t('privacyAds')}</button>` : ''}
      <button class="btn" data-act="export">${this.t('export')}</button>
      <button class="btn danger" data-act="reset">${this.t('reset')}</button>
      ${a.qa ? `<div class="sec"><h3>${this.t('qa')}</h3></div><button class="btn" data-act="qa-unlock">${this.t('qaUnlock')}</button><button class="btn" data-act="qa-shards">${this.t('qaShards')}</button>
        <div class="sec"><h3>${this.t('qaJump')}</h3></div><div class="cards" style="grid-template-columns:repeat(4,1fr)">${STAGES.map((x) => `<button class="btn small" data-act="qa-jump" data-id="${x.id}">${x.id}</button>`).join('')}</div>` : ''}
      <p class="fine">${this.t('version', { v: VERSION })}<br>${this.t('credits')}</p></div></div></div>`;
  }

  // ── 광고·무료 몫 단추. 광고가 켜져 있으면 필름, 아니면 선물 그림과 오늘 남은 무료 횟수
  adBtn(slot, act, label, cls = '') {
    const A = this.app.ads, on = A.active();
    return `<button class="btn ad ${cls}" data-act="${act}">${ic(on ? 'film' : 'gift')}<span>${label}${on || cls.includes('mini') ? '' : `<small>${this.t('freeLeft', { n: A.freeLeft() })}</small>`}</span></button>`;
  }
  quietBox(sub) {
    const A = this.app.ads;
    if (!A.active()) return '';
    return A.quietLeft() ? `<p class="quiet">${this.t('quietOn', { n: A.quietLeft() })}</p>` : `<button class="btn ad" data-act="quiet">${ic('film')}${this.t('quiet')}</button>${sub ? `<p class="fine">${this.t('quietSub')}</p>` : ''}`;
  }

  // ── 매점(몽글탕과 같은 짜임)
  item(k) { return this.text('item', k); }
  priceBtn(id, count, item) {
    const S = this.app.shop, p = S.price(id), off = id.endsWith('_10') ? S.saving(item) : 0;
    return `<button class="price ${off ? 'pack' : ''}" data-act="buy-item" data-id="${id}" ${p ? '' : 'disabled'} aria-label="${this.item(item)[0]} ${count}, ${p}"><span>${count}${off ? `<em>${this.t('sale', { n: off })}</em>` : ''}</span><b>${p || '-'}</b></button>`;
  }
  ware(k, sell) {
    const [n, d] = this.item(k);
    return `<div class="ware">${itemPic(k)}<div><h3>${n}${k === 'mix' ? '' : `<small>${this.t('have', { n: this.app.save.items[k] })}</small>`}</h3><p>${d}</p></div></div>${sell ? `<div class="prices">${k === 'mix' ? '' : this.priceBtn(`${k}_1`, this.t('one'), k)}${this.priceBtn(`${k}_10`, this.t('ten'), k)}</div>` : ''}`;
  }
  trialNote() { return this.app.shop.provider() === 'trial' ? `<p class="trial">${this.t('trialNote')}</p>` : ''; }
  shopFine() { return `<ul class="fine">${[1, 2, 3, 4].map((i) => `<li>${this.t(`fine${i}`)}</li>`).join('')}</ul>`; }
  shop() {
    const S = this.app.shop, open = S.active(), native = S.provider() === 'native';
    return `<div class="page shop">${this.header(this.t('shop'))}<div class="scroll">
      <div class="keeper">${pic('friend', THEME.cast.shop)}<p>${this.t('shopSub')}</p></div>${this.trialNote()}
      ${open ? '' : `<section class="panel"><p>${this.t(native ? 'payOff' : 'payWeb')}</p>${native ? `<button class="btn small" data-act="shop-retry">${this.t('payRetry')}</button>` : ''}</section>`}
      ${[...(open ? ['mix'] : []), ...ITEM_IDS].map((k) => `<section class="panel ${k === 'mix' ? 'mix' : ''}">${this.ware(k, open)}</section>`).join('')}
      <p class="lead">${this.t('earn')}</p>${open ? this.shopFine() : ''}</div></div>`;
  }
  /** 다 떨어진 아이템을 눌렀을 때 */
  buySheet(k) {
    const S = this.app.shop, open = S.active(), A = this.app.ads;
    return `<div class="sheet buy" role="dialog" aria-modal="true"><h2>${this.item(k)[0]}</h2>${this.trialNote()}<section class="panel">${this.ware(k, open)}</section>
      ${open ? `<section class="panel mix">${this.ware('mix', true)}</section>` : `<p>${this.t(S.provider() === 'native' ? 'payOff' : 'payWeb')}</p>`}
      ${k === 'yuzu' && A.available('item') ? this.adBtn('item', 'ad-item', this.t(A.active() ? 'itemAd' : 'itemFree', { n: B.items.refill })) : `<p class="fine">${this.t('earn')}</p>`}
      <button class="btn" data-act="buy-close">${this.t('close')}</button>${open ? this.shopFine() : ''}</div>`;
  }
  bagSheet() {
    const I = this.app.save.items;
    return `<div class="sheet bagbox" role="dialog" aria-modal="true"><h2>${this.t('bag')}</h2><p class="muted">${this.t('bagSub', { n: B.items.perRun })}</p>
      <div class="bag-grid">${ITEM_IDS.map((k) => `<button class="bag-item ${I[k] ? '' : 'empty'}" data-act="use-item" data-id="${k}">${itemPic(k)}<span><b>${this.item(k)[0]}</b><small>${this.item(k)[1].split('. ')[0].replace(/\.$/, '')}.</small></span><i>${I[k] ? I[k] : '+'}</i></button>`).join('')}</div>
      <button class="btn" data-act="overlay-close">${this.t('close')}</button></div>`;
  }
  introSheet() {
    return `<div class="sheet" role="dialog" aria-modal="true"><h2>${this.t('introTitle')}</h2><div class="five">${ITEM_IDS.map((k) => itemPic(k)).join('')}</div><p>${this.t('introBody')}</p><button class="btn primary" data-act="intro-ok">${this.t('ok')}</button></div>`;
  }
  policySheet() {
    return `<div class="sheet" role="dialog" aria-modal="true"><h2>${this.t('policy')}</h2><p class="left">${this.t('policyBody')}</p><p class="left">${this.t('policyAds')}</p><p class="left">${this.t('policyPay')}</p><button class="btn" data-act="overlay-close">${this.t('close')}</button></div>`;
  }

  // ── 덮는 창
  open(html, kind) { this.overlay.innerHTML = html; this.overlay.dataset.kind = kind || ''; }
  close() { this.overlay.innerHTML = ''; this.overlay.dataset.kind = ''; }
  get overlayKind() { return this.overlay.innerHTML ? this.overlay.dataset.kind || 'x' : ''; }

  pauseSheet() {
    return `<div class="sheet" role="dialog" aria-modal="true"><h2>${this.t('paused')}</h2>
      <button class="btn primary" data-act="resume">${this.t('resume')}</button>
      <div class="two"><button class="btn" data-act="restart">${this.t('restart')}</button><button class="btn" data-act="give-up">${this.t('giveUp')}</button></div>
      <div class="rows">${this.toggles()}</div>
      ${this.app.qa ? `<div class="two"><button class="btn small" data-act="qa-win">${this.t('qaWin')}</button><button class="btn small" data-act="qa-lose">${this.t('qaLose')}</button></div>` : ''}
    </div>`;
  }
  confirmSheet({ title, body, yes, act, danger, no }) {
    return `<div class="sheet" role="alertdialog" aria-modal="true"><h2>${title}</h2><p>${body}</p><div class="two"><button class="btn" data-act="overlay-close">${no || this.t('cancel')}</button><button class="btn ${danger ? 'danger' : 'primary'}" data-act="${act}">${yes}</button></div></div>`;
  }
  boonSheet(battle) {
    const list = battle.boonChoices, ad = !battle.boonRerolled && this.app.adReady('boon_reroll');
    return `<div class="boons" role="dialog" aria-modal="true"><div><h2>${this.t('boonTitle')}</h2><p>${this.t('boonHint')}</p></div>
      <div class="boon-grid ${list.length === 4 ? 'four' : ''}">${list.map((id) => { const [n, d] = this.text('boon', id); return `<button class="boon" data-act="boon" data-id="${id}">${ic(`b_${id}`)}<b>${n}</b><span>${d}</span></button>`; }).join('')}</div>
      <div class="acts">${ad ? this.adBtn('boon_reroll', 'ad-boon', this.t('boonReroll')) : ''}<button class="btn quiet" data-act="boon-skip">${this.t('boonSkip', { n: B.boons.skipDust })}</button></div></div>`;
  }
  resultSheet(r) {
    const a = this.app, bill = r.rows.filter((x) => x[1] > 0);
    const total = bill.reduce((n, x) => n + x[1], 0);
    const gifts = r.gifts.map((g) => `<div class="gift ${g.kind || g.item ? '' : 'slim'}">${g.item ? itemPic(g.item) : g.kind ? pic(g.kind, g.id) : ic(g.icon)}<span>${g.text}</span></div>`).join('');
    const ad = (slot, act, label) => (a.adReady(slot) ? this.adBtn(slot, act, label) : '');
    const own = a.save.items.towel, towel = !r.won && r.canTowel;
    const head = r.won ? `<div class="bigstars" role="img" aria-label="${this.t('firstStar', { n: r.stars })}">${stars(r.stars)}</div><h2>${r.title}</h2>` : `<h2>${r.title}</h2><p class="muted">${r.sub}</p>`;
    return `<div class="sheet" role="dialog" aria-modal="true" data-won="${r.won ? 1 : 0}">${head}
      ${bill.length ? `<div class="bill">${bill.map((x) => `<div><span>${x[0]}</span><span>+${x[1]}</span></div>`).join('')}${bill.length > 1 ? `<div class="sum"><span>${this.t('total')}</span><span class="shards">${ic('shard')}+${total}</span></div>` : ''}</div>` : ''}
      ${gifts}
      ${r.won && !r.doubled && total ? ad('double_wave', 'ad-double-result', this.t('double')) : ''}
      ${!r.won && r.canRevive ? ad('revive', 'ad-revive', this.t('revive')) : ''}
      ${towel && own ? `<button class="btn ad" data-act="towel-on">${itemPic('towel')}<span>${this.t('useTowel', { n: own })}</span></button>` : towel && a.shop.active() ? `<button class="btn ad" data-act="towel-buy">${itemPic('towel')}<span>${this.t('buyTowel')}</span></button>` : ''}
      ${r.next ? `<button class="btn primary" data-act="result-next">${this.t('nextStage')}</button>` : ''}
      ${r.won ? this.quietBox(false) : ''}
      <div class="two"><button class="btn" data-act="result-lobby">${this.t('toLobby')}</button><button class="btn ${r.next ? '' : 'primary'}" data-act="result-retry">${this.t('retry')}</button></div></div>`;
  }

  // ── 전투 HUD: 값이 달라졌을 때만 고친다
  set(id, key, value, fn) { const k = `${id}.${key}`; if (this.hud[k] === value) return; this.hud[k] = value; fn(this.$(id), value); }
  resetHud() { this.hud = {}; this.$('prep').hidden = true; this.$('info').hidden = true; this.$('hint').hidden = true; this.$('count').hidden = true; this.skillHTML(); }
  skillHTML() {
    const own = this.app.save.hero.owned;
    for (const id of HERO_IDS) {
      const el = this.$(`b-${id}`), has = own.includes(id);
      el.innerHTML = `${pic('hero', id, !has)}<span>${this.name('skill', id)}</span><span class="ch" hidden></span><span class="cd" hidden></span>`;
      el.classList.toggle('locked', !has); el.setAttribute('aria-label', this.name('skill', id));
    }
  }
  updateHud(b) {
    const hp = Math.ceil(b.gateHp);
    this.set('h-hp', 't', `${hp}/${b.gateMax}`, (e, v) => { e.textContent = v; });
    this.set('h-hpbar', 'w', Math.round((b.gateHp / b.gateMax) * 100), (e, v) => { e.style.transform = `scaleX(${v / 100})`; e.parentNode.classList.toggle('low', v <= 35); });
    this.set('h-shield', 't', Math.ceil(b.shield), (e, v) => { e.hidden = !v; e.textContent = `+${v}`; });
    const w = Math.max(1, b.phase === 'prep' ? b.wave + 1 : b.wave);
    this.set('h-wave', 't', b.waveTotal === Infinity ? `${this.t('wave')} ${w}` : `${this.t('wave')} ${w}/${b.waveTotal}`, (e, v) => { e.textContent = v; });
    this.set('h-next', 'w', b.nextWave ? b.wave + 1 : 0, (e, v) => { e.innerHTML = v ? this.foesOf(b.nextWave) : ''; });
    const dust = Math.floor(b.dust);
    this.set('h-dust', 't', dust, (e, v) => { e.textContent = `${v}/${B.dust.cap}`; });
    const full = !b.grid.includes(null);
    this.set('b-summon', 'r', dust >= b.summonCost && !full, (e, v) => { e.classList.toggle('ready', v); e.setAttribute('aria-disabled', String(!v)); });
    this.set('b-cost', 't', b.summonCost, (e, v) => { e.textContent = v; });
    this.set('b-fill', 'f', full ? 0 : Math.min(20, Math.floor((b.dust / b.summonCost) * 20)), (e, v) => { e.style.transform = `scaleY(${v / 20})`; });
    const own = b.heroes.owned;
    if (own.includes('posil')) {
      this.set('b-posil', 'c', b.charges, (e, v) => { const c = e.querySelector('.ch'); c.hidden = !v; c.textContent = v; });
      this.set('b-posil', 'cd', b.charges ? 0 : Math.ceil(B.hero.posil.cooldown * b.cooldownMul - b.chargeT), (e, v) => { const c = e.querySelector('.cd'); c.hidden = !v; c.textContent = v; });
    }
    if (own.includes('mongi')) this.set('b-mongi', 'cd', Math.ceil(b.wallCd), (e, v) => { const c = e.querySelector('.cd'); c.hidden = !v; c.textContent = v; });
  }
  foesOf(w) {
    const ids = [...(w.boss ? ['boss'] : []), ...w.mains].slice(0, 3);
    return ids.map((id) => { const k = B.enemies[id].weak; return `<span title="${this.name('enemy', id)}"><img src="${spriteURL('enemy', id)}" alt="${this.name('enemy', id)}">${k ? `<i style="background:${THEME.colors[k]}"></i>` : ''}</span>`; }).join('');
  }
  updateSpeed(speed, boostMs, open) {
    this.set('b-speed', 's', `${speed}|${Math.ceil(boostMs / 60000)}|${open}`, (e) => {
      e.innerHTML = open ? `${speed}×${boostMs > 0 ? `<small>${Math.ceil(boostMs / 60000)}m</small>` : ''}` : `${ic('lock')}2×`;
      e.classList.toggle('fast', open && speed > 1); e.classList.toggle('locked', !open); e.setAttribute('aria-label', `${speed}×`);
    });
  }
  prepPanel(b, { double, free }) {
    const el = this.$('prep'), w = b.nextWave;
    const key = b.phase === 'prep' && w ? `${b.wave}|${double}|${free}` : '';
    if (this.hud.prep === key) return;
    this.hud.prep = key; el.hidden = !key;
    if (!key) return;
    const ids = [...(w.boss ? ['boss'] : []), ...w.mains].slice(0, 3);
    el.innerHTML = `<div class="pill"><span>${this.t(w.boss ? 'prepBoss' : 'prep', { n: b.wave + 1 })}</span><span class="who">${ids.map((id) => `<img src="${spriteURL('enemy', id)}" alt="">`).join('')}</span><button class="btn small" data-act="start-now">${this.t('startNow')}</button></div>
      ${double || free ? `<div class="ads">${double ? this.adBtn('double_wave', 'ad-double', this.t('double'), 'small mini') : ''}${free ? this.adBtn('free_summon', 'ad-summon', this.t('freeSummon'), 'small mini') : ''}</div>` : ''}`;
  }
  hint(text, { skip = null, aim = false } = {}) {
    const el = this.$('hint');
    if (!text) { el.hidden = true; return; }
    el.hidden = false; el.classList.toggle('aim', aim);
    el.innerHTML = `<span>${text}</span>${skip ? `<button data-act="${skip}">${aim ? this.t('cancel') : this.t('tutSkip')}</button>` : ''}`;
  }
  info(t) {
    const el = this.$('info');
    if (!t) { el.hidden = true; return; }
    const d = B.towers[t.type], syn = SYNERGY_IDS.filter((k) => t.syn && t.syn[k]).map((k) => this.name('synergy', k)).join(', ');
    const line = d.dmg ? `${this.t('stat_dmg')} ${num(computeDamage({ base: d.dmg, rank: t.rank, add: t.add }))}, ${this.t('stat_dps')} ${num(towerDps(t))}, ${this.t('stat_range')} ${this.t('cells', { n: num(t.range) })}` : `${this.t('stat_aura')} +${num(d.aura[t.rank] * 100)}%`;
    el.innerHTML = `${pic('tower', t.rank === 5 ? `${t.type}5` : t.type)}<div><b>${this.name(t.rank === 5 ? 'tower5' : 'tower', t.type)}</b> ${this.t('stat_rank', { n: t.rank })}<p>${line}</p>${syn ? `<p class="syn">${syn}</p>` : ''}</div>`;
    el.hidden = false;
  }

  toast(text, bad = false) {
    const box = this.$('toasts');
    if ([...box.children].some((c) => c.textContent === text)) return;
    while (box.children.length > 2) box.firstChild.remove();
    const el = document.createElement('div'); el.className = `toast ${bad ? 'bad' : ''}`; el.textContent = text; box.append(el);
    setTimeout(() => el.remove(), bad ? 3600 : 2200);
  }
}

