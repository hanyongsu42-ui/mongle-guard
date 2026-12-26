// ads.js ── 광고 브리지. 몽글탕(js/ads.js)과 같은 방식·같은 규칙. 게임은 ctx.ads 의 afterClear() 와 reward() 만 부른다.
//   native  앱 안에서 AdMob 플러그인이 있고 광고 ID 가 채워져 있을 때
//   mock    웹에서 ?ads=mock 으로 열었거나 설정의 '광고 자리 미리보기'를 켰을 때. 자리와 빈도만 확인하며 광고 요청은 없다
//   none    그 밖의 모든 경우. 보상은 광고 없이 하루 몫까지 그냥 준다
// 배너는 쓰지 않는다. SDK 를 import 하지 않고 앱에 설치된 플러그인을 이름으로 부른다.

export const REWARDED_SLOTS = ['revive', 'double_wave', 'free_summon', 'free_shard', 'speed_boost', 'boon_reroll', 'item', 'quiet'];

const dayOf = (ms) => { const d = new Date(ms); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; };

export class Ads {
  constructor(cfg, { now = () => Date.now(), root = globalThis } = {}) {
    this.cfg = cfg; this.rules = cfg.rules; this.now = now; this.root = root;
    this.kind = 'none'; this.plugin = null; this.showing = false;
    this.loaded = { interstitial: false, rewarded: false };
    this.stateOf = () => ({}); this.save = () => {}; this.hooks = {};
  }
  get S() { return this.stateOf(); }
  isNative() { const C = this.root.Capacitor; return !!(C && C.isNativePlatform && C.isNativePlatform()); }
  mockAsked() { return !this.isNative() && /[?&]ads=mock\b/.test((this.root.location || {}).search || ''); }

  /** stateOf: 저장 속 광고 상태를 돌려주는 함수, save: 저장, hooks: { pause, resume, mockHost, mockText } */
  init(stateOf, save, hooks = {}) {
    this.stateOf = stateOf; this.save = save; this.hooks = hooks;
    if (this.isNative()) {
      const C = this.root.Capacitor;
      if (this.cfg.interstitialId && this.cfg.rewardedId && C.isPluginAvailable('AdMob')) {
        this.plugin = (this.root.capacitorExports || C).registerPlugin('AdMob'); this.kind = 'native';
        return this.startNative().catch(() => { this.kind = 'none'; });
      }
    } else if (this.mockAsked()) this.kind = 'mock';
    return Promise.resolve();
  }
  /** 웹에서만: 광고 자리 미리보기를 켜고 끈다 */
  preview(on) { if (!this.isNative()) this.kind = on || this.mockAsked() ? 'mock' : 'none'; }

  // 동의(UMP) 확인 → 초기화 → 미리 불러오기
  async startNative() {
    let info = await this.plugin.requestConsentInfo();
    if (info.isConsentFormAvailable && info.status === 'REQUIRED') info = await this.plugin.showConsentForm();
    if (info && info.canRequestAds === false) { this.kind = 'none'; return; }
    await this.plugin.initialize({ initializeForTesting: false });
    this.load('interstitial'); this.load('rewarded');
  }
  load(kind) {
    this.loaded[kind] = false;
    const p = kind === 'interstitial'
      ? this.plugin.prepareInterstitial({ adId: this.cfg.interstitialId, immersiveMode: true })
      : this.plugin.prepareRewardVideoAd({ adId: this.cfg.rewardedId, immersiveMode: true });
    return p.then(() => { this.loaded[kind] = true; }, () => { this.root.setTimeout(() => { if (this.kind === 'native') this.load(kind); }, 60000); });
  }

  // 전체 화면 광고 하나를 띄우고 닫힐 때까지 기다린다. 어떤 경우에도 반드시 끝난다
  showNative(kind) {
    const full = kind === 'interstitial';
    const ev = full ? { done: 'interstitialAdDismissed', fail: 'interstitialAdFailedToShow' }
      : { done: 'onRewardedVideoAdDismissed', fail: 'onRewardedVideoAdFailedToShow', earn: 'onRewardedVideoAdReward' };
    return new Promise((resolve) => {
      const subs = []; let earned = false, over = false;
      const end = (r) => {
        if (over) return; over = true;
        subs.forEach((s) => Promise.resolve(s).then((x) => x.remove()));
        this.load(kind); resolve(r);
      };
      subs.push(this.plugin.addListener(ev.done, () => end(full || earned ? 'shown' : 'closed')));
      subs.push(this.plugin.addListener(ev.fail, () => end('unavailable')));
      if (ev.earn) subs.push(this.plugin.addListener(ev.earn, () => { earned = true; }));
      // 닫힘 신호 없이 게임 화면이 다시 눌리면 광고는 이미 사라진 것이다. 멈춰 있지 않게 마무리하고, 그 누름은 삼킨다
      const since = this.now(), d = this.root.document;
      if (d && d.addEventListener) {
        const tap = (e) => {
          if (over) { d.removeEventListener('click', tap, true); return; }
          if (this.now() - since < 5000) return;
          e.stopPropagation(); e.preventDefault();
          d.removeEventListener('click', tap, true); end(full || earned ? 'shown' : 'closed');
        };
        d.addEventListener('click', tap, true);
      }
      (full ? this.plugin.showInterstitial() : this.plugin.showRewardVideoAd()).catch(() => end('unavailable'));
    });
  }
  showMock(kind) {
    return new Promise((resolve) => {
      const d = this.root.document, el = d.createElement('div'), T = this.hooks.mockText || ((k) => k), full = kind === 'interstitial';
      el.className = 'ad-mock'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true');
      el.innerHTML = `<p>${T(full ? 'mockFull' : 'mockReward')}</p><small>${T('mockNote')}</small><button data-r="shown">${T(full ? 'close' : 'mockSeen')}</button>${full ? '' : `<button data-r="closed">${T('mockQuit')}</button>`}`;
      el.addEventListener('click', (e) => { const r = e.target.getAttribute('data-r'); if (r) { el.remove(); resolve(r); } });
      (this.hooks.mockHost ? this.hooks.mockHost() : d.body).appendChild(el); el.querySelector('button').focus();
    });
  }
  show(kind) {
    if (this.showing || this.kind === 'none' || (this.kind === 'native' && !this.loaded[kind])) return Promise.resolve('unavailable');
    this.showing = true; this.hooks.pause?.();
    return (this.kind === 'mock' ? this.showMock(kind) : this.showNative(kind)).then((r) => { this.showing = false; this.hooks.resume?.(kind, r); return r; });
  }

  /** 전면 광고를 지금 띄워도 되는지. 이유를 함께 돌려줘 시험할 수 있다. stage 가 null 이면 일일 도전 */
  gate(stage) {
    const t = this.now(), S = this.S, R = this.rules;
    if ((stage === null ? S.best : stage) < R.firstStage) return 'early-stage';
    if (t < S.quietUntil) return 'quiet-pass';
    if (S.clears < R.minClears) return 'too-few-clears';
    if (t - S.lastFull < R.minSeconds * 1000 && t >= S.lastFull) return 'too-soon';
    if (t - S.lastReward < R.afterRewardedSeconds * 1000 && t >= S.lastReward) return 'after-rewarded';
    return 'ok';
  }
  /** 스테이지·일일 도전을 지켜낸 직후, 결과를 저장한 다음 결과 화면이 나오기 전에 부른다 */
  async afterClear(stage) {
    const S = this.S;
    S.clears++;
    if (stage !== null && stage > S.best) S.best = stage;
    this.save();
    if (this.kind === 'none' || this.gate(stage) !== 'ok') return false;
    const r = await this.show('interstitial');
    if (r !== 'shown') return false;
    this.S.clears = 0; this.S.lastFull = this.now(); this.save();
    return true;
  }

  // ── 보상형. 하루 상한은 별조각처럼 쌓이는 보상이 풀리지 않게 하기 위한 것(0 = 무제한)
  today() { const S = this.S, day = dayOf(this.now()); if (S.usedDay !== day) { S.usedDay = day; S.used = {}; } return S.used; }
  slotLeft(slot) { const cap = this.cfg.rewardedPerDay[slot] || 0; return cap ? Math.max(0, cap - (this.today()[slot] || 0)) : Infinity; }
  freeLeft() { const S = this.S; return Math.max(0, this.rules.freePerDay - (S.freeDay === dayOf(this.now()) ? S.freeUsed : 0)); }
  /** 단추를 보여도 되는지 */
  available(slot) { return REWARDED_SLOTS.includes(slot) && this.slotLeft(slot) > 0 && (this.kind !== 'none' || this.freeLeft() > 0); }
  /** 'earned' 끝까지 봄 · 'free' 광고 없이 지급 · 'closed' 중간에 닫음 · 'none' 지금은 줄 수 없음. 지급은 부른 쪽이 한다 */
  async reward(slot) {
    if (this.showing || !REWARDED_SLOTS.includes(slot) || this.slotLeft(slot) <= 0) return 'none';
    const r = await this.show('rewarded'), S = this.S;
    if (r === 'closed') return 'closed';
    if (r === 'shown') S.lastReward = this.now();
    else {
      const day = dayOf(this.now());
      if (S.freeDay !== day) { S.freeDay = day; S.freeUsed = 0; }
      if (S.freeUsed >= this.rules.freePerDay) return 'none';
      S.freeUsed++;
    }
    const u = this.today(); u[slot] = (u[slot] || 0) + 1; this.save();
    return r === 'shown' ? 'earned' : 'free';
  }

  quiet() { this.S.quietUntil = this.now() + this.rules.quietMinutes * 60000; this.save(); }
  quietLeft() { return Math.max(0, Math.ceil((this.S.quietUntil - this.now()) / 60000)); }
  active() { return this.kind !== 'none'; }
  provider() { return this.kind; }
  busy() { return this.showing; }
  privacyOptions() { return this.kind === 'native' ? this.plugin.showPrivacyOptionsForm() : Promise.resolve(); }
}
