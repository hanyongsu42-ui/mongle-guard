// shop.js ── 결제 브리지. 몽글탕(js/shop.js)과 같은 방식. 게임은 buy() 만 부르고, 산 아이템은 add() 한 곳에서만 늘어난다.
//   native  앱 안. 구글 플레이 결제(몽글탕 앱의 BillingPlugin.java 와 같은 이름·같은 약속)
//   trial   웹에서 webTrial 이 켜져 있을 때. 돈이 나가지 않는 시험 구매
//   none    그 밖의 모든 경우. 살 수 없다
//
// 서버가 없으므로 순서가 중요하다: 구매 확인 → 장부와 아이템을 함께 저장 → 구글에 '소비' 알림.
// 저장 전에 꺼지면 다음에 켤 때 구글이 같은 구매를 다시 알려 주고, 저장 뒤에 꺼지면 장부가 두 번 넣는 것을 막는다.

export const MAX_ITEM = 999;
const KEEP = 60; // 소비까지 끝난 구매는 최근 60개만 장부에 남긴다
export const won = (v) => `${String(v).replace(/\B(?=(\d{3})+$)/g, ',')}원`;

/** 상품 목록: 낱개 5종, 10개 묶음 5종, 골고루 꾸러미 1종 */
export function buildProducts({ items, unit, pack, off }) {
  const bundle = (unit * pack * (100 - off)) / 100;
  return [
    ...items.map((k) => ({ id: `${k}_1`, item: k, gives: { [k]: 1 }, krw: unit })),
    ...items.map((k) => ({ id: `${k}_10`, item: k, gives: { [k]: pack }, krw: bundle })),
    { id: 'mix_10', item: 'mix', gives: Object.fromEntries(items.map((k) => [k, pack / items.length])), krw: bundle },
  ];
}

export class Shop {
  constructor(cfg, { root = globalThis } = {}) {
    this.cfg = cfg; this.root = root; this.products = buildProducts(cfg);
    this.byId = Object.fromEntries(this.products.map((p) => [p.id, p])); this.ids = this.products.map((p) => p.id);
    this.kind = 'none'; this.plugin = null; this.prices = {}; this.buying = null; this.granted = () => {}; this.store = null; this.hooks = {};
  }
  isNative() { const C = this.root.Capacitor; return !!(C && C.isNativePlatform && C.isNativePlatform()); }

  /** store: { data:{items, bought}, save(), saveBoth(), working() }, onGrant({soap:10}): 아이템이 들어온 직후 */
  init(store, onGrant, hooks = {}) {
    this.store = store; this.granted = onGrant || this.granted; this.hooks = hooks;
    if (this.isNative()) {
      const C = this.root.Capacitor;
      if (!C.isPluginAvailable('Billing')) return Promise.resolve();
      this.plugin = (this.root.capacitorExports || C).registerPlugin('Billing'); this.kind = 'native';
      this.plugin.addListener('purchases', (r) => this.settle(r.purchases)); // 나중에 확인된 결제(대기 결제, 다른 기기 등)
      return this.refresh();
    }
    if (this.cfg.webTrial) { this.kind = 'trial'; for (const p of this.products) this.prices[p.id] = { text: won(p.krw), micros: p.krw * 1e6 }; }
    return Promise.resolve();
  }
  /** 가격을 받아 오고, 끝맺지 못한 구매를 마무리한다. 켤 때, 매점을 열 때, 앱으로 돌아올 때 부른다 */
  refresh() {
    if (this.kind !== 'native') return Promise.resolve();
    return Promise.all([
      this.plugin.products({ ids: this.ids }).then((r) => { this.prices = {}; for (const p of r.products || []) if (this.byId[p.id]) this.prices[p.id] = { text: p.price, micros: p.micros }; }, () => {}),
      this.restore(),
    ]);
  }
  restore() { return this.kind === 'native' ? this.plugin.purchases().then((r) => { this.settle(r.purchases); }, () => {}) : Promise.resolve(); }
  entry(token) { return this.store.data.bought.find((x) => x[0] === token); }

  /** 구글이 알려 준 구매를 하나씩 처리한다. 몇 번을 불러도 아이템은 한 번만 들어온다 */
  settle(list) {
    let any = false;
    for (const p of list || []) {
      if (p.state !== 'purchased' || !p.token) continue;            // 대기 중인 결제는 아직 주지 않는다
      const known = (p.ids || []).filter((id) => this.byId[id]);
      if (!known.length) continue;
      if (!this.entry(p.token)) {
        const got = {}, S = this.store.data, qty = Math.max(1, Math.min(10, p.quantity || 1));
        for (const id of known) for (const [k, n] of Object.entries(this.byId[id].gives)) got[k] = (got[k] || 0) + n * qty;
        S.bought.push([p.token, false]); this.add(got);
        const spent = S.bought.filter((x) => x[1]);
        if (spent.length > KEEP) S.bought.splice(S.bought.indexOf(spent[0]), 1);
        any = true;
        const saved = this.store.saveBoth();
        this.granted(got);
        // 저장이 막혀 있으면 소비하지 않는다. 구글이 구매를 간직하므로 다음에 다시 받을 수 있고, 사흘이 지나면 환불된다
        if (!saved) continue;
      } else if (!this.store.working()) continue;
      if (this.kind === 'native') this.plugin.consume({ token: p.token }).then(() => { const e = this.entry(p.token); if (e) { e[1] = true; this.store.save(); } }, () => {}); // 실패하면 다음 refresh 에서 다시 한다
    }
    return any;
  }
  add(got) { const I = this.store.data.items; for (const [k, n] of Object.entries(got)) I[k] = Math.min(MAX_ITEM, (I[k] || 0) + n); }

  /** 'bought' | 'pending' 결제 대기 | 'canceled' 그만둠 | 'error' | 'unavailable' 지금은 살 수 없음 */
  buy(id) {
    if (this.buying || !this.prices[id]) return Promise.resolve('unavailable');
    if (this.kind === 'trial') return this.trial(this.byId[id]);
    return new Promise((resolve) => {
      let over = false; const d = this.root.document;
      const end = (r) => { if (over) return; over = true; this.buying = null; if (d) d.removeEventListener('visibilitychange', seen); resolve(r); };
      // 결제 창이 닫혔는데 답이 오지 않으면 구매 목록을 직접 확인하고 끝낸다. 멈춰 있지 않게 하기 위해서다
      const seen = () => { if (!d.hidden) this.root.setTimeout(() => { if (!over) this.restore().then(() => end('canceled')); }, 5000); };
      this.buying = end; if (d) d.addEventListener('visibilitychange', seen);
      this.plugin.buy({ id }).then((r) => {
        if (r.status === 'ok') { this.settle(r.purchases); end((r.purchases || []).some((p) => p.state === 'pending') ? 'pending' : 'bought'); } else if (r.status === 'owned') this.restore().then(() => end('bought')); // 지난번에 소비하지 못한 같은 상품이 남아 있던 경우
        else end(r.status === 'canceled' ? 'canceled' : 'error');
      }, () => end('error'));
    });
  }
  trial(p) {
    return new Promise((resolve) => {
      const d = this.root.document, el = d.createElement('div'), T = this.hooks.text || ((k) => k); this.buying = resolve;
      el.className = 'pay-mock'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true');
      el.innerHTML = `<div><p>${T('payTrial')}</p><small>${T('payTrialNote')}</small><b>${p.id}, ${this.prices[p.id].text}</b><button data-r="bought">${T('payDo')}</button><button data-r="canceled">${T('cancel')}</button></div>`;
      el.addEventListener('click', (e) => {
        const r = e.target.getAttribute('data-r'); if (!r || !this.buying) return;
        el.remove(); this.buying = null;
        if (r === 'bought') { this.add(p.gives); this.store.saveBoth(); this.granted(p.gives); }
        resolve(r);
      });
      (this.hooks.host ? this.hooks.host() : d.body).appendChild(el); el.querySelector('button').focus();
    });
  }
  /** 묶음이 낱개보다 몇 % 싼지. 구글이 알려 준 실제 가격으로 계산한다 */
  saving(item) {
    const a = this.prices[`${item === 'mix' ? this.cfg.items[0] : item}_1`], b = this.prices[`${item}_10`];
    return a && b && a.micros ? Math.max(0, Math.round(100 - (b.micros / (a.micros * this.cfg.pack)) * 100)) : 0;
  }
  price(id) { return this.prices[id] ? this.prices[id].text : ''; }
  active() { return this.ids.some((id) => this.prices[id]); }
  provider() { return this.kind; }
  busy() { return !!this.buying; }
}
