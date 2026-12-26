// config.js ── 바꿀 것은 전부 여기 있다.
//   ADS_CONFIG : 광고 ID 와 빈도 규칙(지금은 ID 가 비어 있어 광고 없음)
//   SHOP_CONFIG: 매점 상품과 값
//   BALANCE    : 모든 게임 수치
//   THEME      : 이름·색·문안(ko/en). 이름을 바꿀 때는 THEME 만 고친다.

export const VERSION = '1.1.0';

// ───────────────────────────────────────────── 광고: 몽글탕과 같은 방식
// 콘솔에서 발급받은 본인 광고 단위 ID 를 넣기 전까지는 비워 둔다. 비어 있으면 광고 코드는 아무것도 하지 않는다.
// 앱 ID 는 여기가 아니라 안드로이드 설정에 넣는다. 가짜·예시 ID 는 넣지 않는다.
export const ADS_CONFIG = {
  interstitialId: '',
  rewardedId: '',
  rules: {
    firstStage: 6,             // 다섯 번째 스테이지까지는 전면 광고 없음
    minClears: 3,              // 전면 광고는 지켜낸 판 3번에 한 번. 더 뜸하게 하려면 키운다
    minSeconds: 60,            // 광고 사이 최소 1분
    afterRewardedSeconds: 120, // 보상형 광고를 본 뒤 2분은 전면 광고 없음
    quietMinutes: 30,          // '광고 쉬어가기' 한 번에 30분
    freePerDay: 5,             // 광고가 없을 때 하루에 그냥 주는 보상 수
  },
  // 하루 상한(0 = 무제한). 몽글탕에는 없지만, 별조각처럼 쌓이는 보상이 있어 이 게임에만 둔다
  rewardedPerDay: { revive: 0, double_wave: 10, free_summon: 5, free_shard: 3, speed_boost: 5, boon_reroll: 5, item: 5, quiet: 0 },
};

// ───────────────────────────────────────────── 매점: 몽글탕과 같은 가격·같은 묶음
// 실제 가격은 구글 플레이 콘솔에서 정하고, 앱은 구글이 알려 주는 가격을 그대로 보여 준다.
// unit 은 콘솔에 넣을 값이자 시험 구매 화면에 보이는 값이다. 상품 id 는 한 번 만들면 바꾸거나 다시 쓸 수 없다.
export const SHOP_CONFIG = {
  items: ['yuzu', 'soap', 'invite', 'fan', 'towel'],
  unit: 200, pack: 10, off: 10,  // 낱개 200원, 10개 묶음은 10% 할인
  webTrial: false,                // 웹에서만: 돈이 나가지 않는 시험 구매와 '광고 자리 미리보기'. 공개 배포본은 build 가 false 로 바꾼다
};

// ───────────────────────────────────────────── 게임 수치
export const BALANCE = {
  tickRate: 60,

  field: {
    cols: 5, rows: 8,
    buildTop: 2, buildBottom: 6,   // 배치 가능한 행(포함)
    spawnY: -0.5,                  // 적이 등장하는 높이(칸)
    gateY: 7.15,                   // 이 선을 넘으면 게이트 피해
    entryUntil: 1.0, entryRush: 1.6, // 진입로에서는 빠르게 걸어 들어와 기다리는 시간을 줄인다
  },

  pool: { enemies: 120, shots: 160, particles: 200 },

  dust: {
    start: 8, cap: 20, regenPerSec: 1 / 1.5,
    killsPerBonus: 4, killBonus: 1, eliteBonus: 2, bossBonus: 5,
    summonCost: 4,
  },

  gate: { baseHp: 20 },

  rank: {
    max: 5,
    mul: [0, 1, 1.9, 3.6, 7.0, 14.0],  // [랭크] 공격력 배율
    rangePerRank: 0.1,
  },

  damage: {
    weakBonus: 0.30,       // 약점 속성(가산 그룹)
    addCap: 1.5,           // 가산 그룹 합계 상한 +150%
    bossRank5Mul: 1.15,    // 보스 × 랭크5 (곱연산)
  },

  towers: {
    fox: {
      element: 'fire', dmg: 12, interval: 0.55, range: 2.2, shotSpeed: 9,
      burnFromRank: 3, burnDps: 6, burnSec: 2,
      r5: { volley: 3, volleyDmg: 0.55 },            // 3연발, 1발당 55%
    },
    toad: {
      element: 'frost', dmg: 7, interval: 1.1, range: 2.5, shotSpeed: 6,
      radius: 1.0, slow: 0.30, slowSec: 1.8,
      r5: { slow: 0.45, slowSec: 2.5, radiusMul: 1.3 },
    },
    squirrel: {
      element: 'bolt', dmg: 9, interval: 0.8, range: 2.0,
      chain: 3, chainMul: 0.7, jump: 1.5,
      r5: { chain: 5 },
    },
    owl: {
      element: 'wind', dmg: 16, interval: 0.9, range: 4.0,
      pierce: 2, halfWidth: 0.5,
      r5: { pierce: 5, knock: 0.3 },
    },
    deer: {
      element: 'moon', dmg: 0, interval: 0, range: 0,
      aura: [0, 0.10, 0.15, 0.21, 0.28, 0.36], auraExtra: 0.5,
      r5: { diagonal: true, gateHealPerWave: 1 },
    },
    turtle: {
      element: 'earth', dmg: 5, interval: 2.2, range: 1.5,
      targets: 3, stun: 0.6, knock: 0.5, bossStun: 0.2,
      r5: { stun: 1.5, knock: 2.0 },
    },
  },
  knockGapSec: 2.0,        // 같은 적이 다시 밀려나기까지 최소 시간(영구 정체 방지)
  moveLockSec: 0.3,        // 타워 이동 후 공격 정지
  summonLockSec: 0.4,      // 소환 등장 연출 동안 공격 정지

  synergy: {
    bond:  { speed: 0.10 },
    steam: { dmg: 0.20, toadRadius: 0.2 },
    gale:  { chain: 1, pierce: 1 },
    grace: { dmg: 0.15 },
  },

  enemies: {
    bean:     { hp: 30, speed: 0.55, weak: 'fire',  gate: 1, size: 0.62 },
    bird:     { hp: 16, speed: 1.10, weak: 'bolt',  gate: 1, size: 0.58 },
    mole:     { hp: 90, speed: 0.35, weak: 'fire',  gate: 2, size: 0.74, armor: 0.75, slowResist: 0.5 },
    mushroom: { hp: 45, speed: 0.45, weak: 'fire',  gate: 1, size: 0.68, heal: 3, healRadius: 1.5 },
    slime:    { hp: 50, speed: 0.50, weak: 'frost', gate: 1, size: 0.70, split: 2 },
    mini:     { hp: 12, speed: 0.70, weak: 'frost', gate: 1, size: 0.44, minion: true },
    bat:      { hp: 35, speed: 0.80, weak: 'bolt',  gate: 1, size: 0.62, knockImmune: true, boltExtra: 0.25 },
    boss:     { hp: 600, speed: 0.30, weak: null,   gate: 5, size: 1.4, knockImmune: true, slowResist: 0.5, boss: true },
  },
  elite: { hpMul: 2, sizeMul: 1.5, gateMul: 2 },
  boss: {
    levelMul: [0, 1, 1, 1, 1, 1],        // 보스 단계 추가 배율(스테이지 HP 배율에 곱함)
    phase1: { at: 0.5, summon: 6, speed: 1.3 },
    phase2: { at: 0.2, speed: 1.5 },
  },

  hero: {
    posil: { regen: 0.10, damage: 120, bossDamage: 150, radius: 2.5, stun: 0.5, cooldown: 25, charges: 2, hpScalePow: 0.75 },
    mongi: { gateHp: 0.10, slow: 0.5, slowSec: 4, shield: 5, cooldown: 40 },
  },

  boons: {
    everyWave: 3, maxPerRun: 3, choices: 3, skipDust: 2,
    cheer:   { dmg: 0.12 },
    swift:   { speed: 0.10 },
    door:    { gate: 4 },
    fount:   { regen: 0.20 },
    merger:  { dust: 2 },
    hunter:  { boss: 0.25 },
    frost:   { slowSec: 0.30 },
    chain:   { extra: 1 },
    aura:    { mul: 0.30 },
    meteor:  { cooldown: 0.20 },
  },

  stage: {
    hpBase: 1.17,                       // HP 배율 = 1.17^(스테이지-1)
    countBase: 8, countPerWave: 2, stagePerCount: 3,
    spawnBase: 0.80, spawnPerStage: 0.018, spawnMin: 0.40, spawnJitter: 0.15,
    prepSec: 3, firstPrepSec: 4,
    tutorial: { prepSec: 1.2, gap: 0.5 }, // 1-1 만: 45초 안에 끝나도록 준비·스폰 간격 단축
    escortBoss: 0.5, escortElite: 0.75, // 보스·엘리트 웨이브의 호위 비율
    hpScale: 1.8,                       // 적 HP 전체 보정(적 표·HP 배율 곡선은 기획서 값 그대로)
    // 봇 시뮬로 맞춘 스테이지별 압박 계수(1-1 … 3-6): 적 수 ×p, 스폰 간격 ÷p → 판 길이는 그대로
    pressure: [
      0.30, 0.60, 0.95, 1.10, 1.15, 1.15, 1.20,
      1.20, 1.10, 0.86, 1.12, 1.08, 2.00, 1.78,
      1.30, 1.28, 1.22, 1.06, 0.82, 0.78],
  },
  world: {
    fogRow: 1.0,                        // 2세계: 이 높이 위의 적은 구름에 가려 조준 불가
    currentSpeed: 1.2,                  // 3세계: 물살 레인의 적 속도
  },

  endless: {
    hpStart: 2.8, hpEarly: 1.13, hpLate: 1.08, earlyWaves: 10,
    countBase: 8, countPerWave: 3, countMax: 100,
    spawnBase: 0.8, waveSec: 13,        // 적이 많아져도 한 웨이브 스폰은 13초를 넘기지 않는다
    speedPerWave: 0.03, speedMax: 1.8,  // 웨이브마다 적이 조금씩 빨라진다
    killsPerBonus: 16,                  // 적이 많은 만큼 처치 보너스는 드물게(별가루 눈덩이 방지)
    bossEvery: 5, boonEvery: 5, shardEvery: 5, shard: 10, shardDailyCap: 100,
  },

  // 가방에서 꺼내 쓰는 아이템(매점 상품과 같은 5종). 봇 밸런스에는 쓰지 않는다
  items: {
    start: 2, perRun: 3,             // 처음에 둘씩, 한 판에 종류마다 3번까지
    soap: { stun: 3, boss: 1 },
    invite: { rank: 3 },
    fan: { push: 2.5, boss: 0.6 },
    towel: { heal: 0.4 },
    refill: 2,                       // 광고(또는 무료 몫)로 채우는 유자 수
    perClear: 1,                     // 스테이지 첫 클리어마다 돌아가며 하나
  },

  meta: {
    power:  { max: 15, cost: 30, step: 15, dmg: 0.02 },
    gate:   { max: 10, cost: 40, step: 20, hp: 4 },
    fount:  { max: 8,  cost: 50, step: 25, dustLevels: 5, dust: 1, regen: 0.03 },
    merge:  { max: 5,  cost: 60, step: 30, dust: 1 },
    lesson: { max: 5,  cost: 70, step: 35, cooldown: 0.04, fourChoicesAt: 3 },
    luck:   { max: 4,  cost: 80, step: 40, chance: 0.05 },
  },

  reward: {
    perWave: 2, firstClear: 30, star: [0, 10, 15, 20],
    reclear: 5, reclearDailyCap: 10,
    daily: 50, codex: 5, freeShard: 30,
    login: [10, 10, 15, 15, 20, 20, 50],
  },
  assist: { after: 2, step: 0.06, max: 0.30 },   // 같은 스테이지에서 2번 넘게 지면 질 때마다 적 HP -6%(최대 -30%). max:0 이면 끔
  star: { two: 0.5 },
  speed: { freeAfterStage: 3, boostMinutes: 20, aiming: 0.35 },  // 레인을 고르는 동안은 천천히 흐른다
  revive: { gate: 0.5, killRatio: 0.5, breakSec: 3, minStage: 3 },
};

// ───────────────────────────────────────────── 이름·색·문안
// 이름을 바꿀 때는 title·names 만 고치고 `node tools/build.mjs` 를 실행하면 manifest·<title> 도 함께 바뀐다.
export const THEME = {
  title: { ko: '몽글 수호대', en: 'Wisp Keepers' },
  working: { ko: '', en: '' },   // 제목 뒤에 붙는 꼬리표(예: 베타). 비워 두면 보이지 않는다
  font: '"Pretendard","Apple SD Gothic Neo","Noto Sans KR","Malgun Gothic",system-ui,sans-serif',
  // 배역표: 숫자는 몽글탕 친구 번호(mongle-art.js 의 FRIENDS). 수호령은 [평소, 랭크 5]
  cast: {
    tower: { fox: [14, 25], toad: [15, 27], squirrel: [16, 9], owl: [8, 23], deer: [26, 24], turtle: [12, 20] },
    hero: { posil: 0, mongi: 5 },
    shop: 7,
  },
  colors: {
    night: '#10162e', dusk: '#1b2450', star: '#ffe9a8', lantern: '#ffb648',
    // 자리를 비추는 빛
    fox: '#ff9a5c', toad: '#9ad8ff', squirrel: '#ffe27a', owl: '#c0a6ff', deer: '#fff0a8', turtle: '#b9dc6e', posil: '#ffffff', mongi: '#e6f0ff',
    // 글자·탄
    fire: '#ff9a6b', frost: '#8fdcf7', bolt: '#ffe066', wind: '#c9b6ff', moon: '#fff0a8', earth: '#c3e07c',
    // 속성 표시 바탕
    fireMark: '#e05a2b', frostMark: '#3d93cf', boltMark: '#d99a00', windMark: '#7a5cc9', moonMark: '#b58a1e', earthMark: '#5f8f2c',
  },
  names: {
    ko: {
      tower: { fox: '단풍', toad: '눈꽃', squirrel: '먹구름', owl: '라벤더', deer: '달님', turtle: '말차' },
      tower5: { fox: '아침해', toad: '오로라', squirrel: '밤김', owl: '은하', deer: '탕장님', turtle: '솔잎' },
      enemy: { bean: '식은 김', bird: '찬바람', mole: '얼음모자', mushroom: '달래는 김', slime: '쌍둥이 김', mini: '꼬마 김', bat: '밤날개', boss: '한파 대왕' },
      hero: { posil: '몽글', mongi: '솜이' },
      skill: { posil: '별똥별', mongi: '구름 방벽' },
      element: { fire: '불꽃', frost: '서리', bolt: '번개', wind: '바람', moon: '달빛', earth: '대지' },
      synergy: { bond: '결속', steam: '증기', gale: '돌풍', grace: '별빛 가호' },
      world: { 1: '별지기 언덕', 2: '구름 숲', 3: '은하 나루' },
      dust: '별가루', shard: '별조각',
    },
    en: {
      tower: { fox: 'Maple', toad: 'Snowflake', squirrel: 'Stormy', owl: 'Lavender', deer: 'Moonlight', turtle: 'Matcha' },
      tower5: { fox: 'Daybreak', toad: 'Aurora', squirrel: 'Dusk', owl: 'Galaxy', deer: 'The Boss', turtle: 'Pine' },
      enemy: { bean: 'Chilled Wisp', bird: 'Cold Draft', mole: 'Ice Cap', mushroom: 'Soother', slime: 'Twin Wisp', mini: 'Tiny Wisp', bat: 'Nightwing', boss: 'Cold Snap King' },
      hero: { posil: 'Wispy', mongi: 'Cotton' },
      skill: { posil: 'Starfall', mongi: 'Cloud wall' },
      element: { fire: 'Fire', frost: 'Frost', bolt: 'Bolt', wind: 'Wind', moon: 'Moon', earth: 'Earth' },
      synergy: { bond: 'Bond', steam: 'Steam', gale: 'Squall', grace: 'Star grace' },
      world: { 1: 'Keeper Hill', 2: 'Cloud Woods', 3: 'Galaxy Ferry' },
      dust: 'stardust', shard: 'star shards',
    },
  },
  strings: {
    ko: {
      // 매점·가방·광고(몽글탕과 같은 말씨)
      shop: '매점', shopSub: '막힌 밤에 하나씩 꺼내 쓰세요.', bag: '가방', bagSub: '눌러서 바로 써요. 한 판에 종류마다 {n}번까지', bagLeft: '이번 판 {n}번 더', have: '가진 수 {n}', one: '1개', ten: '10개', sale: '{n}% 할인',
      earn: '스테이지를 처음 지켜낼 때마다, 그리고 일일 도전에서도 하나씩 생겨요.', buyTowel: '수건 사서 이어서', useTowel: '수건 쓰고 이어서 ({n}개 있어요)', itemAd: '광고 보고 유자 {n}개', itemFree: '유자 {n}개 받기', gotItems: '{l} 받았어요', gotItem: '{i} {n}개',
      introTitle: '가방에 아이템이 있어요', introBody: '막힐 때 꺼내 쓰세요. 다섯 가지를 두 개씩 드려요.', items: '아이템',
      no_limit: '이번 판에는 더 쓸 수 없어요. 아이템은 그대로예요', no_full_yuzu: '별가루가 이미 가득해요. 아이템은 그대로예요', no_full_towel: '수호석이 아직 멀쩡해요. 아이템은 그대로예요', no_space: '빈자리가 없어요. 아이템은 그대로예요', no_none: '아직 적이 없어요. 아이템은 그대로예요',
      did_yuzu: '별가루가 가득 찼어요', did_soap: '적이 미끄러져 멈췄어요', did_invite: '몽글이가 초대받아 왔어요', did_fan: '적을 뒤로 날려 보냈어요', did_towel: '수호석이 보송해졌어요',
      payPending: '결제를 기다리고 있어요. 확인되면 아이템이 들어와요', payError: '결제하지 못했어요. 조금 뒤에 다시 해 주세요', payOff: '지금은 살 수 없어요. 인터넷 연결과 구글 플레이 로그인을 확인해 주세요.', payWeb: '웹에서는 아이템을 팔지 않아요. 밤을 지켜내면서 하나씩 모아 주세요.', payRetry: '다시 확인',
      trialNote: '시험 구매 화면이에요. 돈은 나가지 않아요.', payTrial: '시험 구매', payTrialNote: '확인용 화면이에요. 실제로 결제되지 않아요.<br>앱에서는 이 자리에 구글 플레이 결제 창이 떠요.', payDo: '구매하기',
      fine1: '결제는 구글 플레이가 처리해요. 카드 번호 같은 결제 정보는 이 앱에 오지 않아요.', fine2: '쓰지 않은 아이템은 산 날부터 7일 안에 구매를 취소할 수 있어요. 이미 쓴 아이템은 취소가 안 될 수 있어요.', fine3: '미성년자가 보호자 동의 없이 샀다면 본인이나 보호자가 취소할 수 있어요.', fine4: '산 아이템은 이 기기에만 저장돼요. 앱을 지우면 함께 사라져요.',
      adNone: '지금은 광고를 불러올 수 없어요. 조금 뒤에 다시 해 주세요', adFree: '광고가 없어서 그냥 드려요', freeDone: '오늘 그냥 드릴 수 있는 몫을 다 썼어요', freeLeft: '오늘 무료 {n}번',
      quiet: '광고 30분 쉬기', quietSub: '짧은 광고 하나를 보면 30분 동안 판 사이 광고가 없어요', quietOn: '판 사이 광고 쉬는 중, {n}분 남음',
      preview: '광고 자리 미리보기 (확인용)', mockFull: '전면 광고 자리', mockReward: '보상형 광고 자리', mockNote: '확인용 화면이에요. 실제 광고는 요청하지 않아요.', mockSeen: '끝까지 봤어요', mockQuit: '중간에 닫기', privacyAds: '광고 개인정보 설정',
      policy: '개인정보와 결제 안내', policyBody: '회원 가입이 없고, 이름이나 연락처를 묻지 않아요. 진행과 설정은 이 기기에 저장되고, 개발자에게 보내지 않아요.', policyAds: '앱에 광고가 켜져 있으면 구글 AdMob이 광고를 보여 주려고 광고 ID, 기기 정보, 대략적인 위치(IP 주소)를 처리해요. 기기 설정에서 광고 ID를 지울 수 있어요.', policyPay: '아이템 결제는 구글 플레이가 처리해요. 앱은 어떤 상품을 샀는지만 기기에 적어 두고, 개발자에게 보내지 않아요.',
      tagline: '몽글이를 부르고, 합치고, 밤을 지켜요',
      play: '모험 시작', playNext: '{id}부터', playDone: '모든 스테이지 완료', endless: '무한 웨이브', daily: '일일 도전',
      lockEndless: '1-7 클리어 후 열려요', lockDaily: '1-4 클리어 후 열려요', best: '최고 {n}웨이브', dailyDone: '오늘 완료', dailyGo: '보상 {n}',
      tabStages: '스테이지', tabMeta: '별자리', tabCodex: '도감', tabSettings: '설정', back: '뒤로', close: '닫기', ok: '확인', cancel: '취소',
      freeShard: '무료 별조각 +{n}', freeShardLeft: '오늘 {n}번 남음',
      waves: '{n}웨이브', bossMark: '보스', locked: '잠김', newMark: '다음 도전', worldLocked: '앞 세계를 모두 지켜내면 열려요',
      deckTitle: '덱 편성', deckHint: '소환하면 덱에서 같은 확률({n}%)로 한 친구가 나와요', deckOwned: '함께하는 수호령', deckRec: '추천 덱', depart: '출발', deckMin: '적어도 한 친구는 있어야 해요', deckFull: '덱은 다섯 자리예요. 먼저 한 친구를 빼 주세요',
      foes: '나타나는 적', weakTo: '약점 {el}', noWeak: '약점 없음', hpMul: '적 체력 ×{n}', heroPick: '함께할 영웅', borrowed: '오늘은 정해진 덱을 빌려 써요',
      recLine: '{list} 친구가 잘 맞아요', recNone: '지금 가진 친구들로 충분해요',
      assist: '별이 도와줘요. 이번엔 적 체력이 {n}% 줄어요', worldRule2: '진입로가 구름에 가려 첫 줄의 적은 조준할 수 없어요', worldRule3: '웨이브마다 한 레인에 물살이 흘러 적이 빨라져요',
      wave: '웨이브', next: '다음', prep: '웨이브 {n} 준비', prepBoss: '웨이브 {n} 보스가 와요', startNow: '바로 시작', summon: '소환', gate: '수호석',
      full: '자리가 가득 찼어요. 같은 친구를 합쳐 보세요', needDust: '별가루가 모자라요', cantMerge: '같은 종류, 같은 랭크끼리만 합칠 수 있어요', maxRank: '이미 최고 랭크예요',
      pickLane: '별똥별을 떨어뜨릴 레인을 골라 주세요', speedLocked: '1-3을 지켜내면 2배속이 열려요', skillLocked: '2-1을 지켜내면 {name}도 함께해요', skillWait: '{n}초 뒤에 쓸 수 있어요',
      waveClear: '웨이브 {n} 막아냄', shardsGot: '별조각 +{n}', bossIn: '한파 대왕이 나타났어요', eliteIn: '엘리트 {name} 등장', bossPhase1: '식은 김을 불러냈어요', bossPhase2: '한파 대왕이 날뛰어요', revived: '수호석이 다시 빛나요',
      paused: '잠시 멈춤', resume: '계속하기', restart: '다시 시작', giveUp: '포기하기', settings: '설정',
      boonTitle: '별의 가호', boonHint: '이번 판 동안 함께할 가호를 하나 고르세요', boonSkip: '건너뛰기 (별가루 +{n})', boonReroll: '다시 뽑기',
      win: '밤을 지켜냈어요', lose: '수호석의 빛이 꺼졌어요', loseTip: '별조각을 모아 별자리를 밝히면 다음엔 더 오래 버텨요', endlessEnd: '{n}웨이브까지 막았어요', newRecord: '최고 기록', dailyWin: '오늘의 도전 성공',
      rowWaves: '웨이브 보상', rowClear: '첫 클리어', rowReclear: '다시 클리어', rowBonus: '보스 보너스', rowDaily: '일일 도전', rowDouble: '보상 2배', total: '모두',
      nextStage: '다음 스테이지', retry: '다시 도전', toLobby: '로비로', revive: '부활하기', reviveUsed: '부활은 한 판에 한 번', double: '보상 2배', freeSummon: '무료 소환', speed3: '3배속 20분',
      unlockTower: '새 수호령 {name}', unlockHero: '새 영웅 {name}', unlockWorld: '{name} 길이 열렸어요', unlockSpeed: '이제 2배속을 쓸 수 있어요',
      metaTitle: '별자리', metaHint: '별조각으로 별을 밝히면 모든 판에 힘이 돼요', level: '레벨 {n}/{m}', maxed: '완성', buy: '밝히기', needShards: '별조각이 {n}개 모자라요',
      codexTitle: '도감', cTowers: '수호령', cEnemies: '적', cSynergy: '시너지', cHeroes: '영웅', cAch: '업적', unseen: '아직 만나지 못했어요', summons: '소환 {n}회', kills: '물리친 수 {n}', codexNew: '도감에 새로 기록했어요 (별조각 +{n})', achGot: '업적 달성: {name}',
      stat_dmg: '공격력', stat_dps: '초당 피해', stat_rank: '랭크 {n}', stat_range: '사거리', stat_int: '공격 간격', stat_hp: '체력', stat_spd: '속도', stat_gate: '수호석 피해', stat_aura: '오라', sec: '{n}초', cells: '{n}칸', r5: '랭크 5',
      setTitle: '설정', music: '음악', sfx: '효과음', vibrate: '진동', reduceFx: '효과 줄이기', lang: '언어', on: '켜짐', off: '꺼짐', export: '저장 내보내기', exported: '저장 내용을 복사했어요', exportFail: '복사하지 못했어요', reset: '저장 초기화', resetAsk: '정말 초기화할까요?', resetBody: '별 {a}개와 별조각 {b}개가 사라져요. 되돌릴 수 없어요. 가진 아이템은 남아요.', resetAsk2: '마지막 확인이에요', resetGo: '초기화', resetDone: '처음부터 다시 시작해요', version: '버전 {v}', credits: '그림과 소리는 모두 코드로 만들었어요. 저장은 이 기기에만 남아요.',
      loginTitle: '{n}일째 밤이에요', loginBody: '별조각 {n}개를 받았어요', loginStreak: '7일을 이어 오면 50개를 드려요',
      resumeTitle: '지키던 밤이 남아 있어요', resumeBody: '{name} {n}웨이브부터 이어서 할 수 있어요', resumeGo: '이어하기', resumeNo: '그만두기',
      saveFail: '저장하지 못했어요. 이 창을 닫으면 진행이 사라질 수 있어요', saveRestored: '저장이 손상돼 직전 기록으로 되돌렸어요', saveNewer: '더 새로운 버전에서 만든 저장이에요. 지금 버전에서는 읽기만 해요',
      adClosed: '광고를 끝까지 보면 받을 수 있어요',
      tutSkip: '건너뛰기', tut0: '소환을 눌러 단풍이를 둘 불러 보세요', tut1: '같은 단풍이끼리 끌어다 겹치면 더 강해져요', tut2: '적이 와요. 별똥별을 누르고 레인을 골라 떨어뜨려 보세요',
      giveUpAsk: '이 판을 그만둘까요?', giveUpBody: '이미 받은 웨이브 보상은 그대로 남아요.',
      qa: '검수 도구', qaUnlock: '전체 해금', qaJump: '스테이지 점프', qaWin: '바로 승리', qaLose: '바로 패배', qaShards: '별조각 +500',
      firstStar: '별 {n}개', andMore: '그 밖에 {n}개 더',
    },
    en: {
      shop: 'Shop', shopSub: 'Take one out when the night gets hard.', bag: 'Bag', bagSub: 'Tap to use right away. Up to {n} of each per run', bagLeft: '{n} more this run', have: 'You have {n}', one: '1', ten: '10', sale: '{n}% off',
      earn: 'You earn one with every first clear and with the daily challenge.', buyTowel: 'Buy a towel and carry on', useTowel: 'Use a towel and carry on ({n} left)', itemAd: 'Watch an ad for {n} yuzu', itemFree: 'Take {n} yuzu', gotItems: 'You got {l}', gotItem: '{i} +{n}',
      introTitle: 'There are items in your bag', introBody: 'Use them when you are stuck. Here are two of each.', items: 'Items',
      no_limit: 'No more this run. The item is still yours', no_full_yuzu: 'Stardust is already full. The item is still yours', no_full_towel: 'The gate is fine. The item is still yours', no_space: 'No free spot. The item is still yours', no_none: 'No enemies yet. The item is still yours',
      did_yuzu: 'Stardust is full', did_soap: 'They slipped and stopped', did_invite: 'An invited wisp is here', did_fan: 'Blew them back', did_towel: 'The gate is fluffy again',
      payPending: 'Waiting for the payment. The items arrive once it clears', payError: 'The purchase did not go through. Try again in a little while', payOff: 'Purchases are not available right now. Check your connection and your Google Play sign-in.', payWeb: 'Items are not sold on the web version. Earn them by guarding the night.', payRetry: 'Check again',
      trialNote: 'This is a trial shop. No money is charged.', payTrial: 'Trial purchase', payTrialNote: 'A test screen. Nothing is charged.<br>The app shows the Google Play payment window here.', payDo: 'Buy',
      fine1: 'Payments are handled by Google Play. Card details never reach this app.', fine2: 'You can cancel a purchase within 7 days if the items are unused. Used items may not be refundable.', fine3: "If a minor buys without a guardian's consent, the minor or the guardian can cancel the purchase.", fine4: 'Items are stored on this device only. They are lost if you uninstall the app.',
      adNone: 'No ad is available right now. Try again in a little while', adFree: 'No ad right now, so it is on the house', freeDone: 'That is all we can give away today', freeLeft: '{n} free today',
      quiet: 'No ads for 30 minutes', quietSub: 'Watch one short ad and skip the ads between runs for 30 minutes', quietOn: 'No ads between runs, {n} min left',
      preview: 'Preview ad slots (for review)', mockFull: 'Full-screen ad slot', mockReward: 'Rewarded ad slot', mockNote: 'A test screen. No real ad is requested.', mockSeen: 'I watched it all', mockQuit: 'Close early', privacyAds: 'Ad privacy choices',
      policy: 'Privacy and payments', policyBody: 'There are no accounts, and we never ask for your name or contact details. Progress and settings stay on this device and are never sent to the developer.', policyAds: 'If ads are on in the app, Google AdMob processes your advertising ID, device information and approximate location (IP address) to show them. You can delete the advertising ID in your device settings.', policyPay: 'Item purchases are handled by Google Play. The app only notes on this device which product was bought and never sends it to the developer.',
      tagline: 'Call the wisps, merge, guard the night',
      play: 'Start adventure', playNext: 'Stage {id}', playDone: 'All stages cleared', endless: 'Endless', daily: 'Daily challenge',
      lockEndless: 'Clear 1-7 to open', lockDaily: 'Clear 1-4 to open', best: 'Best wave {n}', dailyDone: 'Done today', dailyGo: 'Reward {n}',
      tabStages: 'Stages', tabMeta: 'Stars', tabCodex: 'Codex', tabSettings: 'Settings', back: 'Back', close: 'Close', ok: 'OK', cancel: 'Cancel',
      freeShard: 'Free shards +{n}', freeShardLeft: '{n} left today',
      waves: '{n} waves', bossMark: 'Boss', locked: 'Locked', newMark: 'Up next', worldLocked: 'Guard the world before this to open it',
      deckTitle: 'Your deck', deckHint: 'Each summon picks one deck friend with equal odds ({n}%)', deckOwned: 'Guardians', deckRec: 'Suggested', depart: 'Set out', deckMin: 'You need at least one guardian', deckFull: 'The deck holds five. Take one out first',
      foes: 'Enemies here', weakTo: 'Weak to {el}', noWeak: 'No weakness', hpMul: 'Enemy HP ×{n}', heroPick: 'Your hero', borrowed: 'Today you borrow this fixed deck',
      recLine: 'Good picks: {list}', recNone: 'The friends you have are enough',
      assist: 'The stars help you: enemy HP is {n}% lower this time', worldRule2: 'Clouds hide the entry, so the first row cannot be targeted', worldRule3: 'Each wave a current speeds up one lane',
      wave: 'Wave', next: 'Next', prep: 'Get ready for wave {n}', prepBoss: 'Wave {n}: boss ahead', startNow: 'Start now', summon: 'Summon', gate: 'Gate',
      full: 'No free spot. Merge a matching pair', needDust: 'Not enough stardust', cantMerge: 'Only the same guardian at the same rank can merge', maxRank: 'Already at the top rank',
      pickLane: 'Pick a lane for Starfall', speedLocked: 'Clear 1-3 to unlock 2× speed', skillLocked: 'Clear 2-1 and {name} joins you', skillWait: 'Ready in {n}s',
      waveClear: 'Wave {n} held', shardsGot: 'Shards +{n}', bossIn: 'The Cold Snap King is here', eliteIn: 'Elite {name} appears', bossPhase1: 'It called more shades', bossPhase2: 'The Cold Snap King is raging', revived: 'The gate glows again',
      paused: 'Paused', resume: 'Resume', restart: 'Restart', giveUp: 'Give up', settings: 'Settings',
      boonTitle: 'Star blessing', boonHint: 'Pick one blessing for this run', boonSkip: 'Skip (stardust +{n})', boonReroll: 'Draw again',
      win: 'The night is safe', lose: 'The gate went dark', loseTip: 'Collect shards and light your stars to hold out longer', endlessEnd: 'You held {n} waves', newRecord: 'New record', dailyWin: 'Daily challenge done',
      rowWaves: 'Wave rewards', rowClear: 'First clear', rowReclear: 'Repeat clear', rowBonus: 'Boss bonus', rowDaily: 'Daily challenge', rowDouble: 'Doubled', total: 'Total',
      nextStage: 'Next stage', retry: 'Try again', toLobby: 'Lobby', revive: 'Revive', reviveUsed: 'One revive per run', double: 'Double reward', freeSummon: 'Free summon', speed3: '3× for 20 min',
      unlockTower: 'New guardian: {name}', unlockHero: 'New hero: {name}', unlockWorld: '{name} is open', unlockSpeed: '2× speed is now yours',
      metaTitle: 'Constellation', metaHint: 'Spend shards to light stars that help every run', level: 'Level {n}/{m}', maxed: 'Complete', buy: 'Light up', needShards: '{n} more shards needed',
      codexTitle: 'Codex', cTowers: 'Allies', cEnemies: 'Foes', cSynergy: 'Pairs', cHeroes: 'Heroes', cAch: 'Feats', unseen: 'Not met yet', summons: 'Summoned {n}×', kills: 'Defeated {n}', codexNew: 'New codex entry (shards +{n})', achGot: 'Feat earned: {name}',
      stat_dmg: 'Damage', stat_dps: 'DPS', stat_rank: 'Rank {n}', stat_range: 'Range', stat_int: 'Interval', stat_hp: 'HP', stat_spd: 'Speed', stat_gate: 'Gate damage', stat_aura: 'Aura', sec: '{n}s', cells: '{n} cells', r5: 'Rank 5',
      setTitle: 'Settings', music: 'Music', sfx: 'Sound effects', vibrate: 'Vibration', reduceFx: 'Reduce effects', lang: 'Language', on: 'On', off: 'Off', export: 'Export save', exported: 'Save copied', exportFail: 'Could not copy', reset: 'Reset save', resetAsk: 'Reset everything?', resetBody: 'You will lose {a} stars and {b} shards. This cannot be undone. Your items stay.', resetAsk2: 'Last check', resetGo: 'Reset', resetDone: 'Starting fresh', version: 'Version {v}', credits: 'All art and sound is made in code. Your save stays on this device.',
      loginTitle: 'Night {n}', loginBody: 'You received {n} star shards', loginStreak: 'Come back 7 nights in a row for 50',
      resumeTitle: 'Your last watch is waiting', resumeBody: 'Continue {name} from wave {n}', resumeGo: 'Continue', resumeNo: 'Drop it',
      saveFail: 'Could not save. Progress may be lost when you close this window', saveRestored: 'The save was damaged, so the previous one was restored', saveNewer: 'This save comes from a newer version and is read-only here',
      adClosed: 'Watch to the end to get the reward',
      tutSkip: 'Skip', tut0: 'Tap Summon twice to call two Maples', tut1: 'Drag one Maple onto the other to make it stronger', tut2: 'They are coming. Tap Starfall, then pick a lane',
      giveUpAsk: 'Leave this run?', giveUpBody: 'You keep the wave rewards you already earned.',
      qa: 'QA tools', qaUnlock: 'Unlock all', qaJump: 'Jump to stage', qaWin: 'Win now', qaLose: 'Lose now', qaShards: 'Shards +500',
      firstStar: '{n} stars', andMore: 'and {n} more',
    },
  },
  // 설명이 붙는 항목: [이름, 설명]
  texts: {
    ko: {
      item: { yuzu: ['유자', '별가루를 가득 채워요.'], soap: ['비누', '모든 적이 3초 동안 미끄러져 멈춰요. 보스는 1초.'], invite: ['초대장', '랭크 3 몽글이 하나가 바로 들어와요.'], fan: ['부채', '모든 적을 두 칸 반 뒤로 날려 보내요.'], towel: ['수건', '수호석을 40% 회복해요. 진 뒤에도 이어서 할 수 있어요. 쓴 판은 별 2개까지.'], mix: ['골고루 꾸러미', '다섯 가지를 두 개씩, 모두 10개'] },
      tower: {
        fox: ['가장 가까운 적 하나를 빠르게 쏴요. 랭크 3부터 불을 붙여요.', '아침해로 피어나 한 번에 세 발을 쏴요'],
        toad: ['눈송이를 던져 넓은 곳의 적을 느리게 해요.', '오로라로 피어나 더 넓게, 더 오래, 45% 늦춰요'],
        squirrel: ['번개가 가까운 적 셋에게 이어져요.', '밤김으로 피어나 번개가 다섯까지 이어져요'],
        owl: ['자기 레인을 따라 멀리 꿰뚫는 바람을 보내요.', '은하로 피어나 다섯을 꿰뚫고 뒤로 밀어요'],
        deer: ['싸우지 않고 옆에 붙은 친구의 공격력을 올려요.', '탕장님이 되어 대각선까지 돕고, 웨이브마다 수호석을 1 고쳐요'],
        turtle: ['땅을 울려 가까운 적을 멈추고 밀어내요.', '솔잎으로 피어나 두 칸 밀고 1.5초 멈춰요'],
      },
      enemy: {
        bean: '찬 밤바람에 식어 버린 김이에요. 물리치면 다시 포근해져요.', bird: '약하지만 아주 빨라요.', mole: '얼음 투구 덕분에 피해를 25% 덜 받고, 잘 느려지지 않아요.',
        mushroom: '곁에 있는 적을 달래서 낫게 해요. 먼저 물리치세요.', slime: '물리치면 꼬마 김 둘로 나뉘어요.', bat: '밀려나지 않아요. 번개에 특히 약해요.', boss: '절반쯤 지치면 부하를 부르고, 마지막엔 날뛰어요. 랭크 5 친구에게 약해요.',
      },
      synergy: { bond: ['같은 종류가 나란히', '둘 다 공격 속도 +10%'], steam: ['불꽃 옆에 서리', '둘 다 공격력 +20%, 눈꽃 범위 +0.2칸'], gale: ['번개 옆에 바람', '먹구름과 라벤더가 하나씩 더 맞혀요'], grace: ['달빛 옆에 다른 친구', '그 친구 공격력 +15%'] },
      hero: { posil: ['몽글탕에서 놀러 왔어요. 별가루가 10% 빨리 모여요.', '고른 레인에 별을 떨어뜨려 넓게 피해를 줘요. 두 번까지 모아 둘 수 있어요.'], mongi: ['폭신한 솜구름이에요. 수호석이 10% 단단해져요.', '4초 동안 모든 적을 절반으로 늦추고 수호석에 보호막 5를 둘러요.'] },
      boon: {
        cheer: ['별의 응원', '모든 공격력 +12%'], swift: ['빠른 손', '모든 공격 속도 +10%'], door: ['단단한 문', '수호석 체력 +4'], fount: ['별빛 샘물', '별가루 회복 +20%'], merger: ['합성의 달인', '합칠 때마다 별가루 +2'],
        hunter: ['보스 사냥꾼', '보스에게 주는 피해 +25%'], frost: ['서리 확산', '느려지는 시간 +30%'], chain: ['연쇄의 별', '번개와 바람이 하나 더 맞혀요'], aura: ['오라 증폭', '달님 오라 +30%'], meteor: ['별똥별 비', '영웅 스킬 대기 -20%'],
      },
      node: { power: ['수호자의 길', '모든 공격력 +2%'], gate: ['수호 성벽', '수호석 체력 +4'], fount: ['별빛 샘', '시작 별가루 +1, 6레벨부터 회복 +3%'], merge: ['합성의 손길', '합칠 때 별가루 +1'], lesson: ['별의 가르침', '영웅 스킬 대기 -4%, 3레벨부터 가호가 네 장'], luck: ['행운의 별', '랭크 2로 소환될 확률 +5%'] },
      rule: { twinBoss: ['두 대왕의 밤', '서리가 통하지 않고, 3웨이브와 7웨이브에 보스가 와요'], richDust: ['별가루 소나기', '별가루 회복 1.5배, 적 체력 1.3배'], rush: ['서두르는 밤', '적이 20% 빠르지만 조금 약해요'], swarm: ['그림자 무리', '적이 1.4배 몰려오지만 약해요'], glass: ['유리 등불', '공격력 +35%, 수호석 체력 절반'], blessing: ['축복의 밤', '2웨이브마다 가호, 적 체력 1.25배'], comet: ['혜성의 밤', '영웅 스킬 대기 절반, 적 체력 1.15배'], bargain: ['값싼 소환', '소환에 별가루 3개, 적 체력 1.2배'] },
      ach: {
        first_star: ['첫 별', '스테이지 하나를 지켜내기'], streak10: ['지지 않는 밤', '10번 연속으로 이기기'], rank5: ['합성 장인', '랭크 5 친구 만들기'], rank5x3: ['세 개의 큰 별', '한 판에 랭크 5 친구 셋'], flawless5: ['무결점', '별 3개 스테이지 5곳'], flawless10: ['완벽한 파수꾼', '별 3개 스테이지 10곳'],
        skill100: ['별의 손', '별똥별로 적 100 물리치기'], skill1000: ['유성우', '별똥별로 적 1000 물리치기'], endless10: ['끝없는 밤 10', '무한 10웨이브 막기'], endless20: ['끝없는 밤 20', '무한 20웨이브 막기'], endless30: ['끝없는 밤 30', '무한 30웨이브 막기'], codex_full: ['도감 완성', '도감 19칸 모두 채우기'],
        world1: ['언덕의 수호자', '별지기 언덕 지켜내기'], world2: ['숲의 수호자', '구름 숲 지켜내기'], world3: ['은하의 수호자', '은하 나루 지켜내기'], boss1: ['첫 대왕', '한파 대왕 물리치기'], boss10: ['대왕 사냥꾼', '한파 대왕 10번 물리치기'], kill500: ['그림자 청소부', '적 500 물리치기'],
        kill5000: ['새벽을 부르는 자', '적 5000 물리치기'], merge100: ['합치고 또 합치고', '합성 100번'], merge1000: ['합성의 신', '합성 1000번'], all_towers: ['여섯 친구', '수호령 6종 모으기'], daily3: ['매일의 약속', '일일 도전 3번 성공'], login7: ['일곱 밤', '7일 연속 찾아오기'],
      },
    },
    en: {
      item: { yuzu: ['Yuzu', 'Fills your stardust to the top.'], soap: ['Soap', 'Every enemy slips and stops for 3s. Bosses 1s.'], invite: ['Invite', 'A rank 3 wisp walks right in.'], fan: ['Fan', 'Blows every enemy back two and a half cells.'], towel: ['Towel', 'Heals the gate by 40%. Also lets you carry on after a loss. Up to 2 stars on that run.'], mix: ['Mixed bundle', 'Two of each of the five, 10 in all'] },
      tower: {
        fox: ['Fires fast at the nearest enemy. Burns from rank 3.', 'Fires three shots at once'],
        toad: ['Lobs snow that slows a wide area.', 'Wider, longer, 45% slow'],
        squirrel: ['Lightning jumps across three enemies.', 'Lightning jumps across five'],
        owl: ['Sends a long piercing gust down its lane.', 'Pierces five and pushes them back'],
        deer: ['Does not attack. Raises damage of friends beside it.', 'Helps diagonals too and mends the gate by 1 each wave'],
        turtle: ['Stomps to stun and push nearby enemies.', 'Pushes two cells and stuns 1.5s'],
      },
      enemy: {
        bean: 'A wisp gone cold in the night wind. Beat it to warm it up.', bird: 'Frail but very fast.', mole: 'Its helmet cuts damage by 25% and it resists slowing.',
        mushroom: 'Heals enemies near it. Take it down first.', slime: 'Splits into two tiny wisps.', bat: 'Cannot be pushed. Bolts hurt it extra.', boss: 'Calls helpers at half HP and rages near the end. Rank 5 friends hit it harder.',
      },
      synergy: { bond: ['Same guardian side by side', 'Both attack 10% faster'], steam: ['Fire next to frost', 'Both +20% damage, Snowflake radius +0.2'], gale: ['Bolt next to wind', 'Stormy and Lavender hit one more'], grace: ['Moon next to anyone', 'That friend gets +15% damage'] },
      hero: { posil: ['Visiting from Wisp Springs. Stardust fills 10% faster.', 'Drops a star on the lane you pick for wide damage. Stores two charges.'], mongi: ['A fluffy cotton cloud. The gate is 10% sturdier.', 'Slows every enemy by half for 4s and shields the gate for 5.'] },
      boon: {
        cheer: ['Star cheer', 'All damage +12%'], swift: ['Quick paws', 'Attack speed +10%'], door: ['Sturdy gate', 'Gate HP +4'], fount: ['Star spring', 'Stardust +20%'], merger: ['Merge master', '+2 stardust per merge'],
        hunter: ['Boss hunter', 'Boss damage +25%'], frost: ['Deep frost', 'Slows last +30%'], chain: ['Chain star', 'Bolt and wind hit +1'], aura: ['Aura boost', 'Moonlight aura +30%'], meteor: ['Star shower', 'Skill cooldown -20%'],
      },
      node: { power: ['Path of guardians', 'All damage +2%'], gate: ['Guardian wall', 'Gate HP +4'], fount: ['Star spring', 'Starting stardust +1, from level 6 refill +3%'], merge: ['Merging touch', '+1 stardust per merge'], lesson: ['Star lessons', 'Skill cooldown -4%, four blessings from level 3'], luck: ['Lucky star', '+5% chance to summon at rank 2'] },
      rule: { twinBoss: ['Two kings', 'Frost does nothing, bosses on waves 3 and 7'], richDust: ['Stardust shower', 'Stardust ×1.5, enemy HP ×1.3'], rush: ['Hasty night', 'Enemies 20% faster but weaker'], swarm: ['Shade swarm', '1.4× enemies, each weaker'], glass: ['Glass lantern', 'Damage +35%, gate HP halved'], blessing: ['Blessed night', 'A blessing every 2 waves, enemy HP ×1.25'], comet: ['Comet night', 'Skill cooldown halved, enemy HP ×1.15'], bargain: ['Cheap summons', 'Summons cost 3, enemy HP ×1.2'] },
      ach: {
        first_star: ['First star', 'Guard one stage'], streak10: ['Unbroken nights', 'Win 10 in a row'], rank5: ['Merge artisan', 'Make a rank 5 friend'], rank5x3: ['Three great stars', 'Three rank 5 friends in one run'], flawless5: ['Flawless', '3 stars on 5 stages'], flawless10: ['Perfect watch', '3 stars on 10 stages'],
        skill100: ['Star hand', 'Defeat 100 with Starfall'], skill1000: ['Meteor shower', 'Defeat 1000 with Starfall'], endless10: ['Long night 10', 'Hold 10 endless waves'], endless20: ['Long night 20', 'Hold 20 endless waves'], endless30: ['Long night 30', 'Hold 30 endless waves'], codex_full: ['Codex complete', 'Fill all 19 codex entries'],
        world1: ['Hill keeper', 'Guard Keeper Hill'], world2: ['Woods keeper', 'Guard Cloud Woods'], world3: ['Galaxy keeper', 'Guard Galaxy Ferry'], boss1: ['First king', 'Defeat the Cold Snap King'], boss10: ['King hunter', 'Defeat the Cold Snap King 10 times'], kill500: ['Shade sweeper', 'Defeat 500 enemies'],
        kill5000: ['Dawn bringer', 'Defeat 5000 enemies'], merge100: ['Merge and merge', 'Merge 100 times'], merge1000: ['Merge legend', 'Merge 1000 times'], all_towers: ['Six friends', 'Collect all 6 guardians'], daily3: ['Daily promise', 'Win 3 daily challenges'], login7: ['Seven nights', 'Visit 7 days in a row'],
      },
    },
  },
};
