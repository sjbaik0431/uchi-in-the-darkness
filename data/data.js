/* 우치 인 더 다크니스 — 게임 데이터
   밸런스·대사·스테이지 구성은 전부 이 파일에 모여 있다.
   코드를 몰라도 여기 숫자와 문장만 고치면 게임이 바뀐다. */
var U = window.U || {};
window.U = U;

// ───────────────────────────────────────────── 캐릭터 기본 능력치
U.CHARSTATS = {
  uchi:    { name: '우치',  speed: 150, jump: 340, scale: 1.0,
             desc: '근접 · 고화력 · 마기 소모' },
  gildong: { name: '길동',  speed: 164, jump: 356, scale: 1.3,
             desc: '원거리 · 저화력 · 마기 없음' }   // 개별 확대 130%
};

// ───────────────────────────────────────────── 공격 데이터 (3연참)
/* 우치 4연격 — STAFF #2 "WEAKENING CHARGE" 포즈 시트를 콤보 체인으로 옮긴 것.
   motion 필드가 동작 종류를 정하고, 각 단계는 서로 다른 판정·이동·연출을 갖는다.
   anim = 스프라이트 애니메이션 행(기존 atk1~3 재사용). */
U.ATK = {
  uchi: [
    // ① 휘돌려 백스핀 — 광역 오프너. 양옆을 한 번에 쓸어 다수 타격
    { motion: 'backspin', anim: 'atk1', dur: .40, hit: .17, dmg: 11, reach: 34,
      kb: 120, stun: .22, height: 46, aoe: true },
    // ② 코크스크류 슬램 — 도약 후 수직 강타. 착지에 붉은 충격파 + 넉백
    { motion: 'slam', anim: 'atk3', dur: .60, hit: .34, dmg: 21, reach: 40,
      kb: 210, stun: .42, height: 58, aoe: true, leap: 250 },
    // ③ 돌진 발차기 — 갭클로저. 낮은 피해, 넉백 없는 스턴으로 ④를 보장
    { motion: 'kick', anim: 'atk2', dur: .32, hit: .11, dmg: 8, reach: 30,
      kb: 0, stun: .4, height: 30, lunge: 300 },
    // ④ 연속 찌르기 — 3단 피니셔. 직선 스피드라인, 마지막 타에 강넉백
    { motion: 'thrust', anim: 'atk2', dur: .50, hit: .10, dmg: 7, reach: 48,
      kb: 60, stun: .16, height: 22, jabs: 3, jabGap: .12, dmgFinal: 17, kbFinal: 240 }
  ],
  gildong: [
    { dur: .34, hit: .14, dmg: 7,  reach: 0, kb: 60, stun: .16 },
    { dur: .34, hit: .14, dmg: 7,  reach: 0, kb: 60, stun: .16 },
    { dur: .46, hit: .18, dmg: 13, reach: 0, kb: 90, stun: .3 },
    // 강공격 [A] — 갈래 화살: 세 줄(앞·가운데·뒤 깊이)로 퍼져 날아간다
    { dur: .50, hit: .20, dmg: 6, reach: 0, kb: 70, stun: .2, fan: true }
  ]
};

// ───────────────────────────────────────────── 광역 스킬 [D]
U.SKILL = {
  uchi:    { name: '칠성검진', cd: 9,  dmg: 15 },   // 일곱 빛기둥 · 마기 +8 · 방패 파괴
  gildong: { name: '영역전개',   cd: 12, dmg: 8 }     // 위에서 쏟아지는 화살 · 방패 무시
};

// ───────────────────────────────────────────── 적
U.ENEMY = {
  // moves: [패턴 이름, 가중치] — 패턴의 동작은 entities.js 의 U.EMOVE 참고
  sword:      { sprite: 'mob_sword',      hp: 34, dmg: 9,  speed: 64, sight: 165, range: 26,
                cd: 1.4, wind: .34, dur: .62, reach: 24, exp: 12,
                moves: [['slash', 3], ['combo', 2], ['dash', 2], ['leap', 1]] },
  sword_dark: { sprite: 'mob_sword_dark', title: '무사', titleCol: '#d8c8a0', hp: 54, dmg: 11, speed: 74, sight: 190, range: 28,
                cd: 1.2, wind: .30, dur: .58, reach: 26, exp: 26, heavy: true,
                moves: [['slash', 2], ['combo3', 3], ['slam', 2], ['dash', 2], ['leap', 2]] },
  bow:        { sprite: 'mob_bow',        hp: 24, dmg: 8,  speed: 58, sight: 215, range: 140,
                cd: 2.0, wind: .40, dur: .82, reach: 0, exp: 14, ranged: true,
                moves: [['shot', 3], ['rapid', 2], ['volley', 2], ['rain', 1]] },
  mage:       { sprite: 'mob_mage',       hp: 30, dmg: 9, speed: 46, sight: 225, range: 160,
                cd: 2.4, wind: .50, dur: .95, reach: 0, exp: 20, ranged: true,
                moves: [['curse', 3], ['curse3', 2], ['nova', 2]] },
  yomul:      { sprite: 'yomul',          hp: 18, dmg: 11, speed: 105, sight: 190, range: 0,
                cd: 0, wind: 0, dur: 0, reach: 0, exp: 10, w: 14, h: 14 },
  // 방패병 — 정면 공격을 막는다. 강공격·패링·뒷잡기·화살비로 깬다
  shield:     { sprite: 'mob_shield',     hp: 52, dmg: 9,  speed: 54, sight: 170, range: 28,
                cd: 1.5, wind: .38, dur: .70, reach: 24, exp: 22, shield: 40,
                moves: [['bash', 3], ['slash', 2], ['dash', 2]] },

  // ── 마교의 계급: 교도(졸개) → 무사 → 호법 → 장로. 위로 갈수록 강하고, 중상·빙결 기술을 쓴다 ──
  hobeop:     { sprite: 'mob_hobeop', title: '호법', titleCol: '#c890f0',
                hp: 86, dmg: 13, speed: 80, sight: 205, range: 28, cd: 1.0, wind: .28, dur: .58, reach: 28, exp: 44, heavy: true,
                moves: [['combo3', 3], ['rend', 3], ['slam', 2], ['rendleap', 2], ['dash', 1]] },
  elder:      { sprite: 'mob_elder', title: '장로', titleCol: '#ffd860',
                hp: 150, dmg: 16, speed: 72, sight: 220, range: 30, cd: .9, wind: .26, dur: .60, reach: 30, exp: 90, heavy: true, shield: 70,
                moves: [['bash', 2], ['combo3', 3], ['rend', 3], ['slam', 2], ['rendleap', 2]] },
  bow_elite:  { sprite: 'mob_bow_elite', title: '신궁', titleCol: '#ff9a7a',
                hp: 44, dmg: 11, speed: 62, sight: 235, range: 150, cd: 1.6, wind: .36, dur: .78, reach: 0, exp: 30, ranged: true,
                moves: [['volley', 3], ['rapid', 3], ['rain', 2], ['shot', 1]] },
  frost:      { sprite: 'mob_frost', title: '빙술사', titleCol: '#8fe0ff',
                hp: 36, dmg: 8, speed: 48, sight: 230, range: 165, cd: 2.2, wind: .5, dur: .95, reach: 0, exp: 34, ranged: true,
                moves: [['frost', 4], ['icenova', 2], ['curse', 1]] },
  ice_guard:  { sprite: 'mob_ice_guard', title: '빙갑병', titleCol: '#bfeaff',
                hp: 66, dmg: 10, speed: 52, sight: 175, range: 28, cd: 1.4, wind: .38, dur: .70, reach: 24, exp: 36, shield: 50,
                moves: [['bash', 3], ['slash', 2], ['icenova', 1]] },
  // 지옥문의 마지막 — 염라장로. 방패·중상·도약을 모두 쓴다
  hell_lord:  { sprite: 'mob_hell', title: '염라장로', titleCol: '#ff4a50',
                hp: 620, dmg: 20, speed: 78, sight: 260, range: 32, cd: .75, wind: .24, dur: .58, reach: 34, exp: 300, heavy: true, shield: 110,
                moves: [['bash', 2], ['combo3', 3], ['rend', 3], ['slam', 3], ['rendleap', 3], ['dash', 2]] }
};

// ───────────────────────────────────────────── 28수 별자리 (구현 12개)
U.STARS = [
  { id: 'gak',  name: '각(角)', desc: '3연참 마지막 타 위력 +15%' },
  { id: 'hang', name: '항(亢)', desc: '완벽 회피 직후 첫 타 +30%' },
  { id: 'sim',  name: '심(心)', desc: '마기 상승량 -20%' },
  { id: 'gi',   name: '기(箕)', desc: '경공 중 공격 가능' },
  { id: 'gyu',  name: '규(奎)', desc: '패링 성공 시 체력 +4' },
  { id: 'ru',   name: '루(婁)', desc: '최대 체력 +25' },
  { id: 'wi',   name: '위(胃)', desc: '약초 회복량 +50%' },
  { id: 'myo',  name: '묘(昴)', desc: '처치 시 마기 상승 없음' },
  { id: 'pil',  name: '필(畢)', desc: '회피 무적 시간 +40%' },
  { id: 'sam',  name: '삼(參)', desc: '공격력 +8%' },
  { id: 'jin',  name: '진(軫)', desc: '강화 성공률 +10%' },
  { id: 'heo',  name: '허(虛)', desc: '마기 해방 소모 -40%' }
];
U.hasStar = function (save, id) { return save.stars.indexOf(id) >= 0; };

// ───────────────────────────────────────────── 강화 확률
U.ENH_RATE = [1, 1, 1, .7, .7, .7, .4, .4, .4, .15];
U.ENH_COST = function (lv) {
  if (lv < 3) return { '철': 2 + lv };
  if (lv < 6) return { '철': 3, '강철': 1 + (lv - 3) };
  return { '강철': 2, '운철': 1 + (lv - 6) };
};

// ───────────────────────────────────────────── 스테이지 (5챕터)
/* zones: 한 스테이지 안에서 배경과 지명이 바뀌는 구역.
   at = 스테이지 길이 대비 시작 지점(0~1). 플레이어가 넘어가면 지명 현판이 뜬다. */
U.STAGES = [
  { id: 0, title: '序 · 재(灰)', place: '한양 근교', theme: 'ruin',
    seed: 1705, len: 96, enemies: ['sword', 'sword', 'bow'], enemyCount: 10, ore: 4, platforms: .4,
    pits: false, spring: false, boss: null, bgm: 'ruin',
    zones: [
      { at: 0,    theme: 'ruin',   name: '불탄 마을',      sub: '한양 근교', bgm: 'ruin' },
      { at: .40,  theme: 'grass',  name: '재가 내린 들',   sub: '마을 밖 벌판', bgm: 'field' },
      { at: .72,  theme: 'forest', name: '성 밖 솔숲',     sub: '북으로 가는 길', bgm: 'forest' }
    ] },

  { id: 1, title: '一章 · 그림자 없는 자', place: '묘향산', theme: 'forest',
    seed: 621, len: 168, enemies: ['sword', 'bow', 'shield'], enemyCount: 21, ore: 7, platforms: .8,
    boss: 'mooyoung', bgm: 'field',
    zones: [
      { at: 0,    theme: 'forest',    name: '묘향산 초입',   sub: '솔숲', bgm: 'forest' },
      { at: .34,  theme: 'waterfall', name: '구룡폭(九龍瀑)', sub: '묘향산 서편', bgm: 'waterfall' },
      { at: .68,  theme: 'mountain',  name: '묘향산 상봉',   sub: '해발 천구백 척', bgm: 'summit' }
    ] },

  { id: 2, title: '二章 · 압록의 밤', place: '의주', theme: 'grass',
    seed: 1708, len: 156, enemies: ['sword', 'bow', 'bow_elite', 'yomul', 'shield'], enemyCount: 22, ore: 7, platforms: .9,
    boss: 'shade', bgm: 'plain', crossing: { at: .72, w: 14 },
    zones: [
      { at: 0,    theme: 'grass',     name: '의주 벌판',     sub: '평안도 북단', bgm: 'plain' },
      { at: .38,  theme: 'waterfall', name: '삭주 물목',     sub: '압록 지류', bgm: 'waterfall' },
      { at: .70,  theme: 'river',     name: '압록강 나루',   sub: '국경 · 징검돌을 밟고 강을 건너라', bgm: 'river' }
    ] },

  { id: 3, title: '三章 · 방울 소리', place: '청 · 요동', theme: 'forest',
    seed: 909, len: 176, enemies: ['sword_dark', 'hobeop', 'bow_elite', 'mage', 'yomul', 'shield'], enemyCount: 24,
    zoneMix: { snow: ['frost', 'frost', 'ice_guard', 'ice_guard', 'sword_dark', 'bow_elite'],
               plateau: ['sword_dark', 'hobeop', 'bow_elite', 'bow_elite', 'yomul', 'shield'],
               liaodong: ['hobeop', 'hobeop', 'elder', 'shield', 'mage'] }, ore: 9,
    platforms: 1.0, boss: 'seolran', bgm: 'field',
    zones: [
      { at: 0,    theme: 'forest',   name: '자작나무 숲',   sub: '요동 변경', bgm: 'forest' },
      { at: .27,  theme: 'snow',     name: '백두산 설산',   sub: '천지 아래 눈보라', bgm: 'baekdu' },
      { at: .55,  theme: 'plateau',  name: '만주 고원',     sub: '끝없이 트인 초원', bgm: 'steppe' },
      { at: .80,  theme: 'liaodong', name: '마교 외단',     sub: '요동성 북문', bgm: 'cult' }
    ] },

  { id: 4, title: '終章 · 벗', place: '마교 제단', theme: 'mountain',
    seed: 1111, len: 104, enemies: ['hobeop', 'sword_dark', 'mage', 'shield', 'frost'], enemyCount: 17,
    zoneMix: { mountain: ['sword_dark', 'hobeop', 'mage', 'shield'], waterfall: ['hobeop', 'frost', 'bow_elite', 'shield'],
               altar: ['elder', 'hobeop', 'hobeop', 'elder', 'mage'] }, ore: 4,
    platforms: .5, boss: 'suil', bgm: 'ruin',
    zones: [
      { at: 0,   theme: 'mountain', name: '제단 오르는 길', sub: '흑산(黑山)', bgm: 'blackmtn' },
      { at: .42, theme: 'waterfall', name: '혈폭(血瀑)',    sub: '붉게 언 폭포', bgm: 'bloodfall' },
      { at: .74, theme: 'altar',    name: '마교 제단',      sub: '교주가 기다린다', bgm: 'altar' }
    ] },

  // ── 지옥문(地獄門) — 대단원 뒤에 열리는 선택 구간. 다섯 파도 + 염라장로 ──
  { id: 5, title: '地獄門 · 지옥 관문', place: '지옥문', theme: 'altar', hell: true,
    seed: 666, len: 40, enemies: ['hobeop'], enemyCount: 0, ore: 0, platforms: .15,
    pits: false, spring: false, boss: null, bgm: 'bloodfall',
    zones: [ { at: 0, theme: 'altar', name: '지옥문(地獄門)', sub: '다섯 파도를 넘어라', bgm: 'bloodfall' } ] }
];

// ───────────────────────────────────────────── 보스
U.BOSSES = {
  mooyoung: { name: '최무영', sprite: 'mooyoung', hp: 290, w: 14, h: 28,
    title: '崔無影 — 그림자 없는 자', bgm: 'boss1' },
  shade:    { name: '수일의 잔영', sprite: 'suil', hp: 260, w: 13, h: 27,
    title: '殘影 — 기억 속의 벗', bgm: 'boss2' },
  seolran:  { name: '설란', sprite: 'seolran', hp: 470, w: 14, h: 28,
    title: '雪蘭 — 방울 소리', bgm: 'boss2' },
  suil:     { name: '김수일', sprite: 'suil', hp: 700, w: 14, h: 28,
    title: '金守一 — 벗', bgm: 'boss3' }
};

// ───────────────────────────────────────────── 대사
// speaker: 이름 / 초상화 키 / 텍스트
U.DIALOGUE = {
  intro: [
    ['', '', '마(魔)에 물든 검객이 사랑하는 이를 잃고, 3년이 지났다.'],
    ['우치', 'uchi', '3년이 지나도, 내 손의 피 냄새가 가시질 않는군.', { f: 2, e: '…' }]
  ],
  ch0_end: [
    ['길동', 'gildong', '우치야! 살아 있었구나. 3년을 찾았다, 이 자식아!', { f: 0, e: '!' }],
    ['우치', 'uchi', '길동. 나는 요동의 마교 본단으로 간다.', { f: 0 }],
    ['길동', 'gildong', '나도 간다! 대신 마기는 아껴 써라. 그거, 널 먹는다.', { f: 1, e: '!' }],
    ['', '', '길동 합류!  Q 키(교대 버튼)로 두 사람을 바꿀 수 있다.']
  ],
  ch1_boss: [
    ['최무영', 'mooyoung', '교주께서 부르신다. 산 채로든, 죽여서든.', { f: 0 }],
    ['길동', 'gildong', '갓 쓴 게 사람은 맞나?', { f: 1, e: '?' }],
    ['우치', 'uchi', '수일이가 보냈군. 비켜라.', { f: 1 }]
  ],
  ch1_end: [
    ['최무영', 'mooyoung', '그림자는… 주인을 고르지 않는다…', { f: 1, e: '…' }],
    ['우치', 'uchi', '나도 내 그림자를 고른 적 없다.', { f: 0 }]
  ],
  ch2_memory: [
    ['', '', '1705년 봄, 기억 속.'],
    ['장금', 'janggeum', '또 그 검을 닦고 있어요?', { f: 0, e: '?' }],
    ['우치', 'uchi', '다 닦으면, 검이 웃을지도 모르지.', { f: 0 }],
    ['장금', 'janggeum', '검 말고, 당신이 웃는 게 보고 싶어요.', { f: 1, e: '♥' }]
  ],
  ch2_boss: [
    ['수일의 잔영', 'suil', '우치야. 아직도 그 검을 들고 다니는구나.', { f: 0 }],
    ['우치', 'uchi', '너는 수일이 아니다!', { f: 1, e: '!' }],
    ['수일의 잔영', 'suil', '그래. 네가 버리지 못한 기억이지.', { f: 0 }]
  ],
  ch2_end: [
    ['길동', 'gildong', '저건 네 기억일 뿐이야. 진짜는 강 건너에 있어. 가자!', { f: 2, e: '!' }]
  ],
  ch3_boss: [
    ['설란', 'seolran', '이 부적, 낯익지요? 당신의 여인도 썼답니다.', { f: 0 }],
    ['설란', 'seolran', '그런데도 죽었지요. 참 무력하게.', { f: 0 }],
    ['우치', 'uchi', '입을 닫아라!', { f: 1, e: '!!' }]
  ],
  ch3_end: [
    ['설란', 'seolran', '교주님은… 3년 내내, 당신을 기다리셨어요…', { f: 1, e: '…' }]
  ],
  ch4_boss: [
    ['김수일', 'suil', '왔구나. 네 옆에서 나는 늘 그림자였다.', { f: 0 }],
    ['우치', 'uchi', '그래서 장금이를 죽였나!', { f: 1, e: '!!' }],
    ['김수일', 'suil', '네가 죽인 걸로 해라. 그래야 네가 나보다 약해지지!', { f: 1, e: '!' }]
  ],
  ch4_phase3: [
    ['김수일', 'suil', '어째서… 힘이, 벗겨진다…', { f: 2, e: '…' }],
    ['우치', 'uchi', '수일아. 마지막은 네 검으로 와라.', { f: 2 }]
  ],
  ending: [
    ['', '', '사인검의 빛 속에서, 낯익은 사람이 걸어 나온다.'],
    ['장금', 'janggeum', '늦었네요. 3년이나 기다렸는데, 첫마디가 침묵이에요?', { f: 0, e: '?' }],
    ['우치', 'uchi', '내가… 널 죽였다.', { f: 2, e: '…' }],
    ['장금', 'janggeum', '아니요. 제가 고른 자리였어요. 후회한 적 없어요.', { f: 1 }],
    ['우치', 'uchi', '나는 아직, 사람인가.', { f: 2, e: '?' }],
    ['장금', 'janggeum', '사람이 아니면 이렇게 오래 미안해하지도 못해요.', { f: 1 }],
    ['장금', 'janggeum', '딱 하나만 보고 갈게요. 당신이 웃는 거.', { f: 0, e: '♥' }],
    ['', '', '우치가, 아주 오랜만에 웃는다.', { set: { uchi: 3 } }],
    ['장금', 'janggeum', '네, 그거예요. 잘 살아요, 우치 님. 제 몫까지.', { f: 2 }],
    ['우치', 'uchi', '잘 가라, 금아.', { f: 3 }]
  ]
};

// 에필로그 — 엔딩은 하나지만 마지막 문장만 최종 마기에 따라 달라진다
U.EPILOGUE = [
  { max: 30, text: '우치는 검을 짚고 산을 내려왔다.\n그 뒤로, 아무것도 따라오지 않았다.' },
  { max: 65, text: '우치는 산을 내려왔다.\n왼팔의 문양은, 옅게 남았다.' },
  { max: 101, text: '우치는 산을 내려왔다.\n이따금, 새벽에 눈이 붉어졌다.' }
];

// 챕터 진입 시 자동 재생할 대사 키
U.CHAPTER_INTRO = ['intro', null, 'ch2_memory', null, null];      // 2장(인덱스 1) 시작 대화는 삭제
U.BOSS_INTRO = [null, 'ch1_boss', 'ch2_boss', 'ch3_boss', 'ch4_boss'];
U.CHAPTER_OUTRO = ['ch0_end', 'ch1_end', 'ch2_end', 'ch3_end', null];
