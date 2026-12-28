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
    ['', '', '1705년 6월 21일. 사시(巳時).'],
    ['', '', '마(魔)에 잠식된 검객이 한 여인을 잃었다.'],
    ['', '', '그로부터 3년.'],
    ['우치', 'uchi', '…아직도 이 냄새가 난다.'],
    ['우치', 'uchi', '재와, 피와, 내 손의 냄새가.'],
    ['', '', '[ ← → 이동  ·  Space 점프  ·  A 공격  ·  S 기술  ·  H 강공격  ·  L 회피  ·  I 막기  ·  K 2D↔3D 시점 ]']
  ],
  ch0_end: [
    ['길동', 'gildong', '우치야! 살아 있었구나. 3년을 찾았다, 이 자식아.'],
    ['우치', 'uchi', '…길동.'],
    ['길동', 'gildong', '그 팔. 아직 번지고 있구나.'],
    ['우치', 'uchi', '마교 본단이 요동에 있다더군. 거기 가면 답이 있을 거다.'],
    ['길동', 'gildong', '혼자 갈 생각 마라. 나도 간다. …그리고 우치야,'],
    ['길동', 'gildong', '힘이 급하다고 그거 쓰지 마라. 그거, 널 먹는다.'],
    ['', '', '[ Q 교체  ·  Shift 경공  ·  E 회복  ·  D 광역 스킬  ·  F 마기 해방 ]']
  ],
  ch1_boss: [
    ['최무영', 'mooyoung', '…….'],
    ['길동', 'gildong', '말을 안 해? 갓 쓴 게 사람은 맞나?'],
    ['최무영', 'mooyoung', '교주께서 부르신다. 산 채로도, 죽여서도 좋다 하셨다.'],
    ['우치', 'uchi', '수일이가.'],
    ['최무영', 'mooyoung', '…그 이름을 아직 부르는가.']
  ],
  ch1_end: [
    ['최무영', 'mooyoung', '그림자는… 주인을 고르지 않는다…'],
    ['우치', 'uchi', '알고 있다.'],
    ['우치', 'uchi', '나도 내 그림자를 고른 적이 없으니까.']
  ],
  ch2_memory: [
    ['', '', '— 회상 · 1705년 봄 —'],
    ['장금', 'janggeum', '또 그 검을 닦고 있어요.'],
    ['우치', 'uchi', '별이 흐려지면 검이 운다.'],
    ['장금', 'janggeum', '그럼 스물여덟 개를 다 닦으면, 검이 웃나요?'],
    ['우치', 'uchi', '…글쎄.'],
    ['장금', 'janggeum', '저는 검이 웃는 건 관심 없어요. 당신이 웃는 게 보고 싶어요.']
  ],
  ch2_boss: [
    ['', '', '강 건너에서, 낯익은 그림자가 걸어온다.'],
    ['수일의 잔영', 'suil', '우치야. 아직도 그 검을 들고 다니는구나.'],
    ['우치', 'uchi', '…수일이 아니다. 너는.'],
    ['수일의 잔영', 'suil', '아니지. 나는 네가 기억하는 수일이다.'],
    ['수일의 잔영', 'suil', '네가 버리지 못한 쪽의.']
  ],
  ch2_end: [
    ['우치', 'uchi', '…….'],
    ['길동', 'gildong', '우치야. 저건 네 기억이지 수일이가 아니다.'],
    ['길동', 'gildong', '진짜는 강 건너에 있어. 가자.']
  ],
  ch3_boss: [
    ['설란', 'seolran', '어서 오세요. 멀리서 오셨네요.'],
    ['설란', 'seolran', '이 부적, 낯익지 않나요?'],
    ['우치', 'uchi', '…어디서 났나.'],
    ['설란', 'seolran', '같은 유파랍니다. 당신의 여인도 이런 걸 썼겠지요.'],
    ['설란', 'seolran', '그런데도 죽었잖아요. 부적이란, 참 무력하지요.'],
    ['우치', 'uchi', '입을 닫아라.']
  ],
  ch3_end: [
    ['설란', 'seolran', '아아… 방울이, 멎었네요…'],
    ['설란', 'seolran', '교주님은… 당신을 기다리고 계셔요. 3년을… 내내…']
  ],
  ch4_boss: [
    ['김수일', 'suil', '왔구나.'],
    ['우치', 'uchi', '수일아.'],
    ['김수일', 'suil', '그 얼굴 하지 마라. 나는 후회한 적 없다.'],
    ['김수일', 'suil', '네 옆에 서면 나는 늘 그림자였어. 검은 내가 위였는데.'],
    ['김수일', 'suil', '요력만은, 네가 가졌지.'],
    ['우치', 'uchi', '그래서 장금이를 죽였나.'],
    ['김수일', 'suil', '…네가 죽인 걸로 해라, 우치야.'],
    ['김수일', 'suil', '그래야 네가 나보다 약해지지.']
  ],
  ch4_phase3: [
    ['김수일', 'suil', '…어째서. 힘이, 벗겨진다…'],
    ['우치', 'uchi', '빌린 것이었으니까.'],
    ['우치', 'uchi', '수일아. 마지막은 네 검으로 와라.'],
    ['김수일', 'suil', '……그래. 그러자.']
  ],
  ending: [
    ['', '', '사인검의 별들이 하나씩 눈을 뜬다.'],
    ['', '', '검신을 타고 흐르던 검은 것이, 재가 되어 흩어진다.'],
    ['', '', '그 빛 속에서, 낯익은 사람이 걸어 나온다.'],

    ['장금', 'janggeum', '늦었네요.'],
    ['우치', 'uchi', '…….'],
    ['장금', 'janggeum', '3년이나 기다리게 해놓고 첫마디가 침묵이에요?'],
    ['장금', 'janggeum', '여전하시네요. 말은 늘 검보다 느리셨죠, 당신은.'],
    ['우치', 'uchi', '…내가 널 죽였다.'],

    ['장금', 'janggeum', '아니요.'],
    ['장금', 'janggeum', '저는 당신을 막아섰어요. 제가 고른 자리였고,'],
    ['장금', 'janggeum', '저는 그 자리를 후회한 적이 없어요. 한 번도.'],
    ['우치', 'uchi', '…그래도.'],
    ['장금', 'janggeum', '그래도, 라니요.'],
    ['장금', 'janggeum', '제가 당신 옆에 선 게 그날 하루였나요?'],

    ['', '', '우치가 고개를 든다.'],
    ['장금', 'janggeum', '열두 살에 나무에서 떨어진 당신을 업고 내려온 것도 저예요.'],
    ['장금', 'janggeum', '검 잡다 손 베고 울던 것도, 제가 싸매 줬고요.'],
    ['장금', 'janggeum', '스물여덟 개 별 이름을 다 외우는 사람도 저 하나뿐이었죠.'],
    ['우치', 'uchi', '…각, 항, 저, 방, 심, 미, 기…'],
    ['장금', 'janggeum', '보세요. 결국 외웠잖아요.'],

    ['', '', '장금이 웃는다.'],
    ['장금', 'janggeum', '그거면 됐어요. 저는 당신을 원망하러 온 게 아니라,'],
    ['장금', 'janggeum', '당신이 아직 사람인지 보러 온 거니까요.'],
    ['우치', 'uchi', '…사람인가, 내가.'],
    ['장금', 'janggeum', '사람이 아니면 이렇게 오래 미안해하지도 못해요.'],

    ['장금', 'janggeum', '우치 님.'],
    ['우치', 'uchi', '……응.'],
    ['장금', 'janggeum', '저는 검이 웃는 건 관심 없다고 했죠.'],
    ['장금', 'janggeum', '지금도 그래요. 딱 하나만 보고 갈게요.'],

    ['', '', '우치가, 아주 오랜만에 웃는다.'],
    ['장금', 'janggeum', '……네. 그거예요.'],
    ['장금', 'janggeum', '그거 보려고 3년 기다렸어요.'],

    ['장금', 'janggeum', '이제 가요. 길동이가 밖에서 얼어 죽겠다고 난리예요.'],
    ['우치', 'uchi', '…그놈은 늘 그런다.'],
    ['장금', 'janggeum', '알아요. 저도 20년을 봤는걸요.'],
    ['', '', '장금의 모습이 아침빛에 스민다.'],
    ['장금', 'janggeum', '잘 살아요, 우치 님. 그게 제 몫까지예요.'],
    ['우치', 'uchi', '…간다. 잘 가라, 금아.'],
    ['', '', '새벽이 왔다.']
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
