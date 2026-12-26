// main.js ── 진입점. 화면 상태 머신, 전투 세션, 입력, 저장 시점, 광고 주입(ctx.ads).
import { ADS_CONFIG, SHOP_CONFIG, THEME, BALANCE as B } from './config.js';
import { Ads } from './ads.js';
import { Shop } from './shop.js';
import { SaveStore } from './save.js';
import { Battle } from './engine.js';
import { STAGES, stageById } from './stages.js';
import { TOWER_IDS, canMerge } from './towers.js';
import { Renderer, LobbyScene } from './render.js';
import { clearSprites, preloadCast } from './art.js';
import { GameAudio } from './audio.js';
import { UI } from './ui.js';
import { dayKey, dailySeed } from './rng.js';
import * as P from './progress.js';

const DT = 1 / B.tickRate;
const query = new URLSearchParams(location.search);

class App {
  constructor() {
    this.qa = query.get('qa') === '1';
    const at = this.qa ? query.get('clock') : null;
    this.clockShift = at ? (Number(at) || Date.parse(at) || Date.now()) - Date.now() : 0;
    this.now = () => Date.now() + this.clockShift;

    let storage = null;
    try { storage = window.localStorage; storage.getItem('x'); } catch { storage = null; }
    this.store = new SaveStore({ storage, qa: this.qa, now: this.now, onError: (kind) => { if (kind === 'write' && this.ui) this.ui.toast(this.ui.t('saveFail'), true); } });
    const fresh = !storage || !storage.getItem(this.store.key);
    this.store.load();
    if (fresh && !(navigator.language || 'ko').toLowerCase().startsWith('ko')) this.save.settings.lang = 'en';

    this.ui = new UI(this);
    this.audio = new GameAudio();
    this.renderer = new Renderer(document.getElementById('field'));
    this.scene = new LobbyScene(document.getElementById('scene'));
    this.applySettings();

    // 광고·결제는 여기서 한 번만 만들어 주입한다. 다른 모듈은 this.ads · this.shop 만 안다.
    this.ads = new Ads(ADS_CONFIG, { now: this.now });
    this.shop = new Shop(SHOP_CONFIG);
    this.canPreview = !this.ads.isNative() && SHOP_CONFIG.webTrial; // 광고 자리 미리보기는 웹의 확인용 기능

    this.view = 'lobby'; this.session = null; this.pending = null;
    this.holds = new Set(); this.aim = null; this.drag = null;
    this.last = 0; this.frame = 0; this.acc = 0;
    this.stats = { frames: 0, gaps: [] };
  }
  get save() { return this.store.data; }
  get battle() { return this.session ? this.session.battle : null; }
  get covered() { return this.ads.busy() || this.shop.busy(); }
  get fighting() { return !!this.battle && this.battle.active; }

  async boot() {
    this.bind();
    this.resize();
    const host = () => document.getElementById('app'), text = (k) => this.ui.t(k);
    this.ads.init(() => this.save.adStats, () => this.store.save(), {
      mockHost: host, mockText: text,
      pause: () => { this.hold('ad'); this.audio.pause(); },
      resume: () => { this.audio.resume(); this.release('ad'); if (this.fighting) this.countdown(); },
    });
    if (this.canPreview && this.save.adStats.preview) this.ads.preview(true);
    this.shop.init(this.store, (got) => this.granted(got), { host, text });
    await Promise.race([preloadCast(), new Promise((r) => setTimeout(r, 1500))]);
    const login = P.claimLogin(this.save, this.now());
    this.grants(false);
    const temp = this.save.runTemp;
    this.save.runTemp = null;
    this.store.save();
    this.go('lobby');
    if (this.store.readOnly) this.ui.toast(this.ui.t('saveNewer'), true);
    if (this.store.restored) this.ui.toast(this.ui.t('saveRestored'), true);
    if (temp && temp.v === 1) this.askResume(temp);
    else if (login && (this.save.player.cleared.length || login.streak > 1)) this.showLogin(login);
    this.start();
    try { if (location.protocol.startsWith('http')) navigator.serviceWorker?.register('sw.js').catch(() => {}); } catch { /* 샌드박스 창에서는 오프라인 저장 없이 그대로 실행 */ }
    document.documentElement.dataset.ready = '1';
  }

  // ── 설정
  applySettings() {
    const s = this.save.settings;
    this.ui.applyLang(); this.ui.calm(s.reduceFx); this.renderer.reduce = s.reduceFx;
    this.audio.set(s.music, s.sfx);
  }
  buzz(ms) { if (this.save.settings.vibrate && navigator.vibrate && navigator.userActivation?.hasBeenActive) navigator.vibrate(ms); }

  // ── 화면 이동
  go(view) {
    if (view !== 'battle' && this.view === 'battle') this.session = null;
    this.view = view;
    this.ui.close(); this.ui.show(view);
    this.audio.mode = view === 'battle' ? 'battle' : 'lobby';
    if (view === 'shop') this.shop.refresh().then(() => { if (this.view === 'shop') this.ui.refresh('shop'); });
    document.getElementById('scene').hidden = view === 'battle';
    if (view !== 'lobby') this.guardBack();
    this.resize();
  }
  /** 브라우저·안드로이드 뒤로가기를 게임 안에서 처리하기 위한 기록 한 칸 */
  guardBack() { if (!history.state || !history.state.sbs) { try { history.pushState({ sbs: 1 }, ''); } catch { /* 샌드박스 */ } } }
  handleBack() {
    const k = this.ui.overlayKind;
    if (this.covered) return true;
    if (this.aim) { this.setAim(false); return true; }
    if (k === 'result') { this.act('result-lobby', {}); return true; }
    if (k === 'boon') return true;
    if (k === 'buy') { this.act('buy-close', {}); return true; }
    if (k === 'pause') { this.act('resume', {}); return true; }
    if (k) { this.act('overlay-close', {}); return true; }
    if (this.view === 'battle') { this.pause(); return true; }
    if (this.view === 'deck') { this.go(this.pending && this.pending.mode === 'stage' ? 'stages' : 'lobby'); return true; }
    if (this.view !== 'lobby') { this.go('lobby'); return true; }
    return false;
  }

  daily() {
    const c = P.todayChallenge(this.now());
    return { mode: 'daily', ...c, stage: stageById(c.stageId) };
  }

  // ── 전투 시작
  startBattle(p, snap = null) {
    const s = this.save;
    const deck = p.mode === 'daily' ? p.deck : s.towers.deck.slice();
    const seed = p.mode === 'daily' ? dailySeed(p.key) : (Math.random() * 4294967296) >>> 0;
    const opts = {
      mode: p.mode, stageId: p.stage ? p.stage.id : null, seed, deck, events: true, meta: { ...s.meta.nodes },
      heroes: { owned: s.hero.owned.slice(), selected: s.hero.selected },
      rules: p.mode === 'daily' ? p.rule : p.mode === 'stage' ? { hp: 1 - P.assistOf(s, p.stage.id) } : {}, hpMul: p.mode === 'daily' ? P.dailyHpMul(s, p.stage) : undefined,
    };
    const b = snap ? Battle.restore(snap, { events: true }) : new Battle(opts);
    b.keepSnap = true;
    this.pending = p;
    this.session = {
      battle: b, p, applied: snap ? structuredClone(snap.stats) : {}, waveShards: snap ? snap.shards : 0,
      freeWave: -1, doubleWave: -1, resultDoubled: false, ended: false, endT: 0, tut: null, result: null,
    };
    clearInterval(this.cdTimer); this.holds.clear(); this.aim = null; this.drag = null; this.touch = null; this.pid = null; this.acc = 0;
    this.go('battle');
    this.renderer.reset(); this.renderer.setWorld(b.world);
    this.ui.resetHud(); this.resize();
    if (p.mode === 'stage' && p.stage.n === 1 && !s.tutorial.done && !snap) this.tutorial(0);
    if (b.phase === 'boon') this.openBoon();
    if (p.mode === 'stage' && p.stage.n > 1 && !s.tutorial.bag && !snap) { s.tutorial.bag = true; this.store.save(); this.ui.open(this.ui.introSheet(), 'intro'); }
    this.syncHud();
  }
  hold(why) { this.holds.add(why); }
  release(why) { this.holds.delete(why); }

  // ── 튜토리얼: 소환 → 합성 → 스킬
  tutorial(step) {
    const S = this.session, b = S.battle;
    document.getElementById('b-summon').classList.toggle('pulse', step === 0);
    document.getElementById('b-posil').classList.toggle('pulse', step === 2);
    if (step === null || step > 2) {
      S.tut = null; this.release('tut'); this.ui.hint(null);
      this.save.tutorial.done = true; this.save.tutorial.step = 3; this.store.save();
      return;
    }
    S.tut = step; this.save.tutorial.step = step;
    if (step === 0) { this.hold('tut'); this.ui.hint(this.ui.t('tut0'), { skip: 'tut-skip' }); }
    if (step === 1) this.ui.hint(this.ui.t('tut1'), { skip: 'tut-skip' });
    if (step === 2) { b.dust = Math.max(b.dust, 8); this.release('tut'); this.ui.hint(null); S.tutWait = true; }
  }
  tutorialTick() {
    const S = this.session, b = S.battle;
    if (S.tut === 0 && Object.values(b.stats.summons).reduce((a, c) => a + c, 0) >= 2) this.tutorial(1);
    else if (S.tut === 1 && b.stats.merges > 0) this.tutorial(2);
    else if (S.tut === 2) {
      if (S.tutWait && b.enemies.some((e) => e.y > 1.4)) { S.tutWait = false; this.hold('tut'); this.ui.hint(this.ui.t('tut2'), { skip: 'tut-skip' }); }
      if (b.stats.skillUses > 0) this.tutorial(null);
    }
  }
  tutorialMarks() {
    const S = this.session;
    if (!S || S.tut !== 1) return null;
    const g = S.battle.grid, on = [];
    g.forEach((t, i) => { if (t && t.rank === 1 && on.length < 2) on.push(i); });
    return on;
  }

  // ── 전투 진행
  tick(dt) {
    const S = this.session, b = S.battle;
    if (!this.holds.size && !this.ui.overlayKind) {
      const speed = this.speed();
      if (speed === 3 && this.save.adStats.speedBoostMs > 0 && b.active) this.save.adStats.speedBoostMs = Math.max(0, this.save.adStats.speedBoostMs - dt * 1000);
      this.acc = Math.min(this.acc + dt * speed * (this.aim ? B.speed.aiming : 1), 0.1 * speed + DT);
      while (this.acc >= DT) { this.acc -= DT; b.step(); if (!b.active) { this.acc = 0; break; } }
    }
    if (b.events.length) this.consume(b);
    if (S.tut !== null) this.tutorialTick();
    if ((b.phase === 'won' || b.phase === 'lost') && !S.ended) { S.endT += dt; if (S.endT > (b.phase === 'won' ? 0.9 : 0.8)) this.finish(); }
    this.syncHud();
  }
  consume(b) {
    const ev = b.events, A = this.audio;
    this.renderer.handle(ev, b);
    for (const e of ev) {
      switch (e.t) {
        case 'summon': A.play('summon'); break;
        case 'merge': A.play('merge', e.rank); this.buzz(e.rank >= 4 ? 30 : 12); break;
        case 'fire': A.play(e.type); break;
        case 'bolt': case 'gust': case 'quake': case 'kill': A.play(e.t); break;
        case 'meteor': A.play('meteor'); this.buzz(40); break;
        case 'wall': A.play('wall'); break;
        case 'gate': if (e.dmg) { A.play('gate'); this.buzz(25); } break;
        case 'waveStart': A.play('wave'); this.renderer.setWorld(b.world); break;
        case 'bossIn': A.play('boss'); this.ui.toast(e.elite ? this.ui.t('eliteIn', { name: this.ui.name('enemy', e.type) }) : this.ui.t('bossIn')); break;
        case 'bossPhase': this.ui.toast(this.ui.t(`bossPhase${e.phase}`)); break;
        case 'revive': this.ui.toast(this.ui.t('revived')); break;
        case 'waveClear': this.waveCleared(e); break;
        case 'won': this.bank(false); A.play('win'); break;
        case 'lost': this.record(false); A.play('lose'); this.buzz([40, 60, 80]); this.setAim(false); this.drag = null; break;
        default:
      }
    }
    ev.length = 0;
  }
  record(talk = true) {
    const b = this.battle;
    P.recordBattle(this.save, b, this.session.applied); P.noteSynergies(this.save, b.links);
    if (talk) this.grants(true);
  }
  /** 웨이브 보상을 바로 지급·저장한다(판을 잃어도 남는다) */
  bank(talk = true) {
    const S = this.session, b = S.battle; let got = 0;
    if (b.lastWaveShards) {
      got = b.mode === 'endless' ? P.endlessWaveShards(this.save, b.lastWaveShards, this.now()) : P.addShards(this.save, b.lastWaveShards);
      S.waveShards += got;
    }
    S.lastGot = got;
    if (b.mode === 'endless') P.noteEndless(this.save, b.wave);
    this.record(talk);
    this.store.save();
    return got;
  }
  waveCleared(e) {
    const got = this.bank(), u = this.ui;
    u.toast(got ? `${u.t('waveClear', { n: e.wave })}, ${u.t('shardsGot', { n: got })}` : u.t('waveClear', { n: e.wave }));
    if (e.boon && this.battle.phase === 'boon') this.openBoon();
  }
  openBoon() { this.setAim(false); this.drag = null; this.ui.open(this.ui.boonSheet(this.battle), 'boon'); this.audio.play('boon'); }

  /** 새 도감·업적을 확인해 별조각을 준다 */
  grants(talk) {
    const codex = P.claimCodex(this.save), ach = P.claimAchievements(this.save);
    if (!talk) return { codex, ach };
    if (codex.length) this.ui.toast(this.ui.t('codexNew', { n: codex.length * B.reward.codex }));
    for (const a of ach) this.ui.toast(this.ui.t('achGot', { name: this.ui.text('ach', a.id)[0] }));
    return { codex, ach };
  }

  // ── 판 끝: 결과 확정 → 저장 → 결과 화면
  finish({ ads = true } = {}) {
    const S = this.session, b = S.battle, u = this.ui, s = this.save, won = b.phase === 'won';
    S.ended = true;
    const r = { won, stars: b.stars(), rows: [[u.t('rowWaves'), S.waveShards]], gifts: [], next: false, title: won ? u.t('win') : u.t('lose'), sub: u.t('loseTip'), firstBossClear: false };
    if (won && b.mode === 'stage') {
      const had2 = P.speed2Open(s);
      const w = P.applyWin(s, b.stageId, r.stars, this.now());
      r.firstBossClear = w.firstBossClear;
      r.rows.push([u.t(w.first ? 'rowClear' : 'rowReclear'), w.clear], [u.t('rowBonus'), w.bonus]);
      if (w.item) r.gifts.push({ item: w.item, text: u.t('gotItem', { i: u.item(w.item)[0], n: B.items.perClear }) });
      if (w.tower) r.gifts.push({ kind: 'tower', id: w.tower, text: u.t('unlockTower', { name: u.name('tower', w.tower) }) });
      if (w.hero) r.gifts.push({ kind: 'hero', id: w.hero, text: u.t('unlockHero', { name: u.name('hero', w.hero) }) });
      if (w.world) r.gifts.push({ icon: 'map', text: u.t('unlockWorld', { name: u.name('world', w.world) }) });
      if (!had2 && P.speed2Open(s)) r.gifts.push({ icon: 'b_swift', text: u.t('unlockSpeed') });
      r.next = S.p.stage.n < STAGES.length;
    } else if (won && b.mode === 'daily') {
      const got = P.applyDailyWin(s, S.p.key);
      r.title = u.t('dailyWin'); r.rows.push([u.t('rowDaily'), got]);
      if (got) r.gifts.push({ item: 'yuzu', text: u.t('gotItem', { i: u.item('yuzu')[0], n: 1 }) });
    } else if (b.mode === 'endless') {
      const cleared = b.wave - 1;
      r.title = u.t('endlessEnd', { n: cleared });
      r.sub = cleared > 0 && cleared >= s.endless.bestWave ? u.t('newRecord') : u.t('best', { n: s.endless.bestWave });
    }
    r.canRevive = !won && !b.revived && !(b.mode === 'stage' && S.p.stage.n < B.revive.minStage);
    r.canTowel = !won && b.itemLeft('towel') > 0;
    S.result = r;
    // 도감·업적은 결과 창 안에 적는다(알림이 버튼을 가리지 않게)
    const g = this.grants(false), extra = [];
    if (g.codex.length) extra.push({ icon: 'book', text: u.t('codexNew', { n: g.codex.length * B.reward.codex }) });
    for (const a of g.ach) extra.push({ icon: 'star', text: `${u.t('achGot', { name: u.text('ach', a.id)[0] })} (+${a.shards})` });
    r.gifts.push(...extra.slice(0, 2));
    if (extra.length > 2) r.gifts.push({ icon: 'star', text: u.t('andMore', { n: extra.length - 2 }) });
    this.store.save();
    const show = () => {
      if (S !== this.session) return;
      this.showResult();
      if (won && !s.settings.reduceFx) for (let i = 0; i < r.stars; i++) setTimeout(() => this.audio.play('star', i), 160 + i * 160);
    };
    // 전면 광고는 여기 한 곳뿐이다: 결과가 저장된 뒤, 결과 화면이 나오기 전(몽글탕과 같은 자리)
    if (won && ads) this.ads.afterClear(b.mode === 'stage' ? S.p.stage.n : null).then(show); else show();
  }
  showResult() { this.ui.open(this.ui.resultSheet(this.session.result), 'result'); }

  leaveResult(to) {
    const S = this.session;
    if (!S || S.leaving) return;
    S.leaving = true;
    if (!S.result.won) P.noteLoss(this.save, S.battle.mode === 'stage' ? S.battle.stageId : null);
    this.store.save();
    if (to === 'lobby') this.go('lobby');
    else if (to === 'next') { this.pending = { mode: 'stage', stage: STAGES[S.p.stage.n] }; this.ui.tab.world = this.pending.stage.world; this.go('deck'); } else this.startBattle(S.p);
  }

  // ── 배속
  speedOptions() {
    const o = [1];
    if (P.speed2Open(this.save) || this.qa) o.push(2);
    if (o.length > 1 && (this.save.adStats.speedBoostMs > 0 || this.adReady('speed_boost'))) o.push(3);
    if (this.qa) o.push(5);
    return o;
  }
  speed() {
    const v = this.save.settings.speed || 1;
    if (v === 3 && this.save.adStats.speedBoostMs <= 0) return 2;
    if (v === 2 && !P.speed2Open(this.save) && !this.qa) return 1;
    if (v === 5 && !this.qa) return 1;
    return v;
  }
  async cycleSpeed() {
    const o = this.speedOptions();
    if (o.length < 2) { this.ui.toast(this.ui.t('speedLocked')); return; }
    const n = o[(o.indexOf(this.speed()) + 1) % o.length];
    if (n === 3 && this.save.adStats.speedBoostMs <= 0) {
      const ok = await this.reward('speed_boost', () => { this.save.adStats.speedBoostMs = B.speed.boostMinutes * 60000; });
      this.save.settings.speed = ok ? 3 : this.qa ? 5 : 1;
    } else this.save.settings.speed = n;
    this.store.save(); this.syncHud();
  }

  // ── 보상형: 받게 되면 지급 → 저장 → 화면 갱신. 광고가 없으면 하루 몫까지 그냥 준다
  adReady(slot) { return this.ads.available(slot); }
  async reward(slot, grant) {
    const r = await this.ads.reward(slot), u = this.ui;
    if (r === 'closed') { u.toast(u.t('adClosed'), true); return false; }
    if (r === 'none') { u.toast(u.t(this.ads.active() ? 'adNone' : 'freeDone'), true); return false; }
    if (r === 'free' && this.ads.active()) u.toast(u.t('adFree'));
    grant();
    this.store.save();
    return true;
  }

  // ── 매점·가방
  /** 아이템이 들어온 직후(구매·시험 구매). 어느 화면에 있든 숫자를 맞춘다 */
  granted(got) {
    const u = this.ui;
    this.audio.play('buy');
    u.toast(u.t('gotItems', { l: Object.entries(got).map(([k, n]) => u.t('gotItem', { i: u.item(k)[0], n })).join(', ') }));
    if (this.view === 'shop') u.refresh('shop');
  }
  async buyItem(id) {
    const u = this.ui, S = this.session, r = await this.shop.buy(id);
    if (r === 'pending') u.toast(u.t('payPending')); else if (r === 'error') u.toast(u.t('payError'), true); else if (r === 'unavailable') u.toast(u.t('payOff'), true);
    if (r === 'bought' && u.overlayKind === 'buy' && S === this.session) this.closeBuy(true);
  }
  openBuy(k, from) { this.buyFrom = from; this.ui.open(this.ui.buySheet(k), 'buy'); if (!this.shop.active()) this.shop.refresh().then(() => { if (this.shop.active() && this.ui.overlayKind === 'buy') this.ui.open(this.ui.buySheet(k), 'buy'); }); }
  /** 샀으면 하던 일을 이어서 하고, 그냥 닫으면 제자리로 */
  closeBuy(bought) {
    const from = this.buyFrom; this.buyFrom = null; this.ui.close();
    if (from === 'bag' && this.fighting) this.openBag();
    else if (from === 'lose' && this.session && this.session.result) { if (bought && this.save.items.towel) this.carryOn(); else this.showResult(); }
  }
  openBag() { if (!this.fighting) return; this.setAim(false); this.drag = null; this.ui.open(this.ui.bagSheet(), 'bag'); }
  useItem(k) {
    const b = this.battle, u = this.ui, s = this.save;
    if (!this.fighting) return;
    if (s.items[k] <= 0) { this.openBuy(k, 'bag'); return; }
    const r = b.useItem(k);
    if (!r.ok) { this.audio.play('nope'); u.toast(u.t(r.reason === 'full' ? `no_full_${k}` : `no_${r.reason}`)); return; }
    s.items[k]--; this.store.save();              // 줄어든 수를 바로 저장한다
    u.close(); u.toast(u.t(`did_${k}`)); this.audio.play({ yuzu: 'boon', soap: 'wall', invite: 'summon', fan: 'wall', towel: 'buy' }[k]); this.buzz(20);
  }
  /** 수건 아이템으로 진 판을 이어서 */
  carryOn() {
    const S = this.session, s = this.save;
    if (!S || !s.items.towel || !S.battle.revive({ towel: true })) return;
    s.items.towel--; S.ended = false; S.endT = 0; S.result = null; this.store.save();
    this.ui.close(); this.countdown();
  }

  // ── 일시정지·부활 뒤 카운트다운
  pause() {
    if (!this.fighting || this.ui.overlayKind) return;
    this.setAim(false); this.drag = null;
    this.ui.open(this.ui.pauseSheet(), 'pause');
  }
  countdown() {
    if (this.ui.overlayKind) return;
    clearInterval(this.cdTimer);
    const el = document.getElementById('count'); let n = 3;
    this.hold('count'); el.hidden = false; el.textContent = n;
    this.cdTimer = setInterval(() => { n--; if (n > 0) { el.textContent = n; return; } clearInterval(this.cdTimer); el.hidden = true; this.release('count'); }, 500);
  }

  // ── 버튼
  act(name, d) {
    const u = this.ui, s = this.save, b = this.battle, S = this.session;
    switch (name) {
      case 'back': this.handleBack(); break;
      case 'go': if (d.id === 'stages') u.tab.world = 0; this.go(d.id); break;
      case 'play': this.pending = { mode: 'stage', stage: STAGES[Math.min(s.player.unlockedStages, 20) - 1] }; u.tab.world = this.pending.stage.world; if (this.pending.stage.n === 1 && !s.tutorial.done) this.startBattle(this.pending); else this.go('deck'); break;
      case 'endless': if (!P.endlessOpen(s)) { u.toast(u.t('lockEndless')); break; } this.pending = { mode: 'endless', stage: null }; this.go('deck'); break;
      case 'daily': if (!P.dailyOpen(s)) { u.toast(u.t('lockDaily')); break; } this.pending = this.daily(); this.go('deck'); break;
      case 'world': u.tab.world = Number(d.id); u.show('stages'); break;
      case 'stage': { const st = stageById(d.id); if (!P.isUnlocked(s, st.n)) { u.toast(u.t('locked')); break; } this.pending = { mode: 'stage', stage: st }; this.go('deck'); break; }
      case 'deck-toggle': {
        const cur = s.towers.deck, has = cur.includes(d.id);
        if (has && cur.length === 1) { u.toast(u.t('deckMin')); break; }
        if (!has && cur.length >= 5) { u.toast(u.t('deckFull')); break; }
        P.setDeck(s, has ? cur.filter((x) => x !== d.id) : [...cur, d.id]); this.store.save(); u.refresh('deck'); break;
      }
      case 'deck-rec': P.setDeck(s, P.recommendDeck(s, this.pending.stage)); this.store.save(); u.refresh('deck'); break;
      case 'hero': if (s.hero.owned.includes(d.id)) { s.hero.selected = d.id; this.store.save(); u.refresh('deck'); } break;
      case 'depart': this.startBattle(this.pending); break;
      case 'buy':
        if (P.buyNode(s, d.id)) { this.audio.play('buy'); this.store.save(); u.refresh('meta'); } else u.toast(u.t('needShards', { n: P.nodeCost(d.id, s.meta.nodes[d.id]) - s.meta.starShards }));
        break;
      case 'codex-tab': u.tab.codex = d.id; u.show('codex'); break;
      case 'toggle': s.settings[d.id] = !s.settings[d.id]; this.applySettings(); this.store.save(); if (this.view === 'settings') u.refresh('settings'); else u.overlay.querySelector(`[data-act="toggle"][data-id="${d.id}"]`)?.setAttribute('aria-checked', String(s.settings[d.id])); break;
      case 'preview': s.adStats.preview = !s.adStats.preview; this.ads.preview(s.adStats.preview); this.store.save(); u.refresh('settings'); break;
      case 'quiet': this.reward('quiet', () => this.ads.quiet()).then((ok) => { if (!ok) return; if (this.view === 'settings') u.refresh('settings'); else if (u.overlayKind === 'result') this.showResult(); }); break;
      case 'policy': u.open(u.policySheet(), 'policy'); break;
      case 'privacy': this.ads.privacyOptions().catch(() => {}); break;
      case 'buy-item': this.buyItem(d.id); break;
      case 'buy-close': this.closeBuy(false); break;
      case 'shop-retry': this.shop.refresh().then(() => { if (this.view === 'shop') u.refresh('shop'); if (!this.shop.active()) u.toast(u.t('payOff'), true); }); break;
      case 'bag': if (S && S.tut === null) this.openBag(); break;
      case 'use-item': this.useItem(d.id); break;
      case 'intro-ok': u.close(); break;
      case 'lang': s.settings.lang = d.id; this.applySettings(); this.store.save(); u.refresh('settings'); break;
      case 'export': this.exportSave(); break;
      case 'reset': u.open(u.confirmSheet({ title: u.t('resetAsk'), body: u.t('resetBody', { a: P.totalStars(s), b: s.meta.starShards }), yes: u.t('resetGo'), act: 'reset-2', danger: true }), 'confirm'); break;
      case 'reset-2': u.open(u.confirmSheet({ title: u.t('resetAsk2'), body: u.t('resetBody', { a: P.totalStars(s), b: s.meta.starShards }), yes: u.t('resetGo'), act: 'reset-3', danger: true }), 'confirm'); break;
      case 'reset-3': this.store.reset(); this.applySettings(); this.go('lobby'); u.toast(u.t('resetDone')); break;
      case 'overlay-close': { const k = u.overlayKind; u.close(); if (k === 'giveup') this.countdown(); break; }
      case 'login-ok': u.close(); break;
      case 'resume-run': { const t = this.temp; this.temp = null; u.close(); this.startBattle(this.fromSnap(t), t); break; }

      // 전투
      case 'summon': {
        if (!this.fighting || this.holds.has('ad') || this.holds.has('count')) break;
        if (S.tut === 1) break;
        const r = b.summon();
        if (!r.ok) { this.audio.play('nope'); u.toast(u.t(r.reason === 'full' ? 'full' : 'needDust')); }
        break;
      }
      case 'skill': this.pressSkill(d.id); break;
      case 'aim-cancel': this.setAim(false); break;
      case 'speed': this.cycleSpeed(); break;
      case 'pause': this.pause(); break;
      case 'resume': u.close(); this.countdown(); break;
      case 'restart': P.noteLoss(s); this.startBattle(S.p); break;
      case 'give-up': u.open(u.confirmSheet({ title: u.t('giveUpAsk'), body: u.t('giveUpBody'), yes: u.t('giveUp'), no: u.t('resume'), act: 'give-up-2', danger: true }), 'giveup'); break;
      case 'give-up-2': this.record(); P.noteLoss(s); this.store.save(); this.go('lobby'); break;
      case 'start-now': if (this.fighting && S.tut === null) b.startNow(); break;
      case 'tut-skip': this.tutorial(null); break;
      case 'boon': if (b.chooseBoon(d.id)) { u.close(); this.audio.play('boon'); } break;
      case 'boon-skip': if (b.skipBoon()) u.close(); break;

      case 'result-next': this.leaveResult('next'); break;
      case 'result-retry': this.leaveResult('retry'); break;
      case 'result-lobby': this.leaveResult('lobby'); break;

      // 보상형 광고 6개 슬롯
      case 'ad-shard': this.reward('free_shard', () => P.addShards(s, B.reward.freeShard)).then((ok) => { if (this.view === 'lobby') { this.go('lobby'); if (ok) u.toast(u.t('shardsGot', { n: B.reward.freeShard })); } }); break;
      case 'ad-boon': this.reward('boon_reroll', () => b.rerollBoons()).then(() => { if (b === this.battle && b.phase === 'boon') u.open(u.boonSheet(b), 'boon'); }); break;
      case 'ad-double': this.reward('double_wave', () => { P.addShards(s, S.lastGot); S.waveShards += S.lastGot; S.doubleWave = b.wave; }).then((ok) => ok && u.toast(u.t('shardsGot', { n: S.lastGot }))); break;
      case 'ad-summon': this.reward('free_summon', () => { S.freeWave = b.wave; b.summon({ free: true }); }); break;
      case 'ad-double-result': this.reward('double_wave', () => { const r = S.result, sum = r.rows.reduce((n, x) => n + x[1], 0); P.addShards(s, sum); r.rows.push([u.t('rowDouble'), sum]); r.doubled = true; }).then(() => { if (S === this.session) this.showResult(); }); break;
      case 'ad-item': this.reward('item', () => P.addItem(s, 'yuzu', B.items.refill)).then((ok) => { if (ok) { this.granted({ yuzu: B.items.refill }); this.closeBuy(true); } }); break;
      case 'towel-on': this.carryOn(); break;
      case 'towel-buy': this.openBuy('towel', 'lose'); break;
      case 'ad-revive': this.reward('revive', () => { b.revive(); S.ended = false; S.endT = 0; S.result = null; }).then((ok) => { if (ok && S === this.session) { u.close(); this.countdown(); } }); break;

      // 검수 도구(?qa=1)
      case 'qa-unlock': if (this.qa) { for (const x of STAGES) { if (!s.player.cleared.includes(x.id)) s.player.cleared.push(x.id); } s.player.unlockedStages = 20; s.towers.owned = TOWER_IDS.slice(); s.towers.deck = TOWER_IDS.slice(0, 5); s.hero.owned = ['posil', 'mongi']; s.tutorial.done = true; this.store.save(); this.applySettings(); u.toast('OK'); } break;
      case 'qa-shards': if (this.qa) { P.addShards(s, 500); this.store.save(); u.toast('OK'); } break;
      case 'qa-jump': if (this.qa) this.startBattle({ mode: 'stage', stage: stageById(d.id) }); break;
      case 'qa-win': if (this.qa) { u.close(); this.forceEnd(true); } break;
      case 'qa-lose': if (this.qa) { u.close(); this.forceEnd(false); } break;
      default:
    }
  }
  forceEnd(win) {
    const b = this.battle;
    if (!b || !b.active) return;
    if (win) { if (b.waveTotal !== Infinity) b.wave = b.waveTotal; b.queueAt = b.queue.length; for (const e of b.enemies) e.dead = true; b.clearWave(); } else { b.gateHp = 0; b.phase = 'lost'; b.emit('lost', {}); }
  }

  // ── 스킬·조준
  pressSkill(id) {
    const b = this.battle, u = this.ui;
    if (!this.fighting || this.holds.has('ad') || this.holds.has('count')) return;
    if (!b.heroes.owned.includes(id)) { u.toast(u.t('skillLocked', { name: u.name('hero', id) })); return; }
    if (!b.canCast(id)) { u.toast(u.t('skillWait', { n: Math.ceil(id === 'mongi' ? b.wallCd : B.hero.posil.cooldown * b.cooldownMul - b.chargeT) })); return; }
    if (id === 'mongi') { b.castWall(); return; }
    this.setAim(!this.aim);
  }
  setAim(on) {
    this.aim = on ? { lane: -1, y: 3.5 } : null;
    document.getElementById('b-posil').classList.toggle('aiming', !!on);
    if (on) this.ui.hint(this.ui.t('pickLane'), { skip: 'aim-cancel', aim: true });
    else if (this.session && this.session.tut === 2 && !this.session.tutWait) this.ui.hint(this.ui.t('tut2'), { skip: 'tut-skip' });
    else if (!this.session || this.session.tut === null || this.session.tut === undefined) this.ui.hint(null);
    this.syncHud();
  }

  // ── 입력(마우스·터치 통일, 첫 손가락만)
  bind() {
    const app = document.getElementById('app'), cv = document.getElementById('field');
    app.addEventListener('click', (e) => {
      const el = e.target.closest('[data-act]');
      if (!el || el.disabled || this.covered) return;
      this.audio.unlock();
      if (!['summon', 'skill'].includes(el.dataset.act)) this.audio.play('tap');
      this.act(el.dataset.act, el.dataset);
    });
    const at = (e) => { const r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
    cv.addEventListener('pointerdown', (e) => {
      if (this.pid !== undefined && this.pid !== null) return;
      this.audio.unlock(); this.ui.info(null);
      if (!this.fighting || this.holds.has('ad') || this.holds.has('count')) return;
      this.pid = e.pointerId;
      try { cv.setPointerCapture(e.pointerId); } catch { /* 합성 이벤트 */ }
      const [x, y] = at(e);
      if (this.aim) { this.aimAt(x, y); return; }
      const cell = this.renderer.cellAtPoint(x, y);
      this.touch = cell >= 0 && this.battle.grid[cell] ? { cell, x, y } : null;
    });
    cv.addEventListener('pointermove', (e) => {
      if (e.pointerId !== this.pid) return;
      const [x, y] = at(e);
      if (this.aim) { this.aimAt(x, y); return; }
      if (!this.touch || !this.battle) return;
      if (!this.drag && Math.hypot(x - this.touch.x, y - this.touch.y) >= 8 && this.battle.grid[this.touch.cell]) this.drag = { from: this.touch.cell, x, y, over: -1 };
      if (this.drag) { this.drag.x = x; this.drag.y = y; this.drag.over = this.renderer.cellAtPoint(x, y); }
    });
    const up = (cancel) => (e) => {
      if (e.pointerId !== this.pid) return;
      this.pid = null;
      const b = this.battle, t = this.touch, d = this.drag;
      this.touch = null; this.drag = null;
      if (!b || !b.active) return;
      const [x, y] = at(e);
      if (this.aim) {
        if (cancel) return;
        this.aimAt(x, y);
        const { lane, y: ly } = this.aim; this.setAim(false); this.release('tut'); b.castMeteor(lane, ly);
        return;
      }
      if (cancel || !t) return;
      if (!d) { this.ui.info(b.grid[t.cell]); this.audio.play('tap'); clearTimeout(this.infoT); this.infoT = setTimeout(() => this.ui.info(null), 4500); return; }
      const to = this.renderer.cellAtPoint(x, y), A = b.grid[d.from], C = to >= 0 ? b.grid[to] : null;
      if (this.session.tut === 1 && !(C && canMerge(A, C))) return;
      if (b.drop(d.from, to) === 'blocked') { this.audio.play('nope'); this.renderer.quake(3); this.ui.toast(this.ui.t(A.type === C.type && A.rank === C.rank ? 'maxRank' : 'cantMerge')); }
    };
    cv.addEventListener('pointerup', up(false)); cv.addEventListener('pointercancel', up(true));
    cv.addEventListener('contextmenu', (e) => e.preventDefault());

    window.addEventListener('resize', () => this.resize());
    document.addEventListener('visibilitychange', () => (document.hidden ? this.sleep() : this.wake()));
    window.addEventListener('pagehide', () => this.sleep());
    window.addEventListener('popstate', () => { if (this.handleBack()) this.guardBack(); });
    window.addEventListener('keydown', (e) => {
      if (e.repeat || e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === 'Escape') { this.handleBack(); return; }
      if (this.view !== 'battle' || this.ui.overlayKind || e.target.closest?.('button')) return;
      if (e.key === ' ') { e.preventDefault(); this.act('summon', {}); } else if (e.key === '1') this.pressSkill('posil'); else if (e.key === '2') this.pressSkill('mongi'); else if (e.key === 'b') this.act('bag', {}); else if (e.key === 'p') this.pause();
    });
    // Capacitor 로 감쌌을 때만 있는 뒤로가기. 웹에서는 아무 일도 하지 않는다.
    const nativeApp = globalThis.Capacitor?.Plugins?.App;
    nativeApp?.addListener?.('backButton', () => { if (!this.handleBack()) nativeApp.exitApp(); });
  }
  aimAt(x, y) { const f = this.renderer.toField(x, y); this.aim.lane = this.renderer.laneAtPoint(x); this.aim.y = Math.max(0.5, Math.min(6.5, f.y)); }

  // ── 앱 전환: 진행 중 판을 웨이브 시작 시점으로 임시 보관
  sleep() {
    const b = this.battle;
    if (b && (b.active || b.phase === 'boon') && this.session.tut === null) this.save.runTemp = { ...(b.phase === 'wave' ? b.waveSnap : b.snapshot()), daily: this.session.p.key || null };
    // 이겼거나 진 직후(결과 창이 뜨기 전)에 꺼져도 결과가 사라지지 않게 바로 확정한다
    if (b && (b.phase === 'won' || b.phase === 'lost') && !this.session.ended) { this.consume(b); this.finish({ ads: false }); }
    this.store.save();
    this.audio.pause(); this.stop();
  }
  wake() {
    this.save.runTemp = null;
    if (!this.covered) { this.audio.resume(); if (this.fighting) this.pause(); }   // 광고·결제 창이 덮은 동안은 그쪽이 처리한다
    if (!this.shop.busy()) this.shop.restore();                                    // 앱 밖에서 끝난 결제가 있으면 넣어 준다
    this.store.save(); this.resize(); this.start();
  }
  fromSnap(t) {
    if (t.mode === 'daily') { const st = stageById(t.stageId); return { mode: 'daily', key: t.daily, stage: st, stageId: t.stageId, rule: t.rules, deck: t.deck }; }
    return { mode: t.mode, stage: t.stageId ? stageById(t.stageId) : null };
  }
  askResume(t) {
    this.temp = t;
    const name = t.mode === 'endless' ? this.ui.t('endless') : t.mode === 'daily' ? this.ui.t('daily') : t.stageId;
    this.ui.open(this.ui.confirmSheet({ title: this.ui.t('resumeTitle'), body: this.ui.t('resumeBody', { name, n: t.wave + 1 }), yes: this.ui.t('resumeGo'), no: this.ui.t('resumeNo'), act: 'resume-run' }), 'resume');
  }
  showLogin(l) {
    const u = this.ui;
    u.open(`<div class="sheet" role="dialog" aria-modal="true"><h2>${u.t('loginTitle', { n: l.streak })}</h2><p>${u.t('loginBody', { n: l.shards })}</p><p class="muted">${u.t('loginStreak')}</p><button class="btn primary" data-act="login-ok">${u.t('ok')}</button></div>`, 'login');
  }
  async exportSave() {
    const text = this.store.exportText();
    try { await navigator.clipboard.writeText(text); this.ui.toast(this.ui.t('exported')); } catch { this.ui.toast(this.ui.t('exportFail'), true); }
  }

  // ── 그리기 루프
  resize() {
    const dpr = window.devicePixelRatio || 1;
    if (this.view === 'battle') { const r = document.getElementById('field-box').getBoundingClientRect(); if (r.width) { const w = this.renderer.w; this.renderer.resize(Math.round(r.width), Math.round(r.height), dpr); if (w && w !== this.renderer.w) clearSprites(); } } else if (this.view === 'lobby') {
      const a = document.getElementById('app'), play = document.querySelector('.play'), logo = document.querySelector('.logo');
      this.scene.top = logo ? logo.offsetTop + logo.offsetHeight : 0;
      this.scene.resize(a.clientWidth, a.clientHeight, dpr, play ? play.offsetTop - 6 : 0);
    }
  }
  friends() {
    const s = this.save;
    return [{ kind: 'friend', id: THEME.cast.hero[s.hero.selected], glow: s.hero.selected }, ...s.towers.owned.map((id) => ({ kind: 'friend', id: THEME.cast.tower[id][0], glow: id }))].slice(0, 7);
  }
  syncHud() {
    const S = this.session; if (!S) return;
    const b = S.battle, prep = b.phase === 'prep' && S.tut === null && b.wave > 0;
    this.ui.updateHud(b);
    this.ui.updateSpeed(this.speed(), this.speed() === 3 ? this.save.adStats.speedBoostMs : 0, this.speedOptions().length > 1);
    this.ui.prepPanel(this.ui.overlayKind || S.tut !== null || this.aim ? { phase: 'x' } : b, {
      double: prep && S.lastGot > 0 && S.doubleWave !== b.wave && this.adReady('double_wave'),
      free: prep && S.freeWave !== b.wave && b.grid.includes(null) && this.adReady('free_summon'),
    });
  }
  start() { if (this.frame) return; this.last = 0; this.frame = requestAnimationFrame((t) => this.loop(t)); }
  stop() { cancelAnimationFrame(this.frame); this.frame = 0; }
  loop(ts) {
    this.frame = requestAnimationFrame((t) => this.loop(t));
    const raw = this.last ? ts - this.last : 16.7; this.last = ts;
    if (this.probe) this.probe.push(raw);
    const dt = Math.min(0.1, raw / 1000);
    if (this.view === 'battle' && this.session) {
      this.tick(dt);
      if (this.session && this.renderer.w) this.renderer.draw(this.ui.overlayKind === 'pause' || this.holds.has('ad') ? 0 : dt, this.battle, { drag: this.drag, aim: this.aim, mark: this.tutorialMarks() });
    } else if (this.view === 'lobby') {
      if (!this.friendCache || this.friendKey !== this.save.towers.owned.length + this.save.hero.selected) { this.friendCache = this.friends(); this.friendKey = this.save.towers.owned.length + this.save.hero.selected; }
      this.scene.draw(dt, this.friendCache, this.save.settings.reduceFx);
    }
  }
}

const app = new App();
app.boot();

// 자동 검수용 손잡이. ?qa=1 일 때만 열린다.
if (app.qa) {
  window.__sbs = {
    app,
    advanceClock: (ms) => { app.clockShift += ms; },
    probe: { start: () => { app.probe = []; }, stop: () => { const p = app.probe; app.probe = null; return p; } },
    counts: () => ({ enemies: app.battle ? app.battle.enemies.length : 0, shots: app.battle ? app.battle.shots.length : 0, parts: app.renderer.parts.length, fx: app.renderer.fx.length, floats: app.renderer.floats.length }),
  };
}
