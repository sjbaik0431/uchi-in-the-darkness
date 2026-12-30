/* 우치 인 더 다크니스 — 엔티티
   플레이어(우치/길동) · 적 AI · 투사체 · 습득물 */

U.GRAV = 900;
U.MAXFALL = 520;

// ───────────────────────────────────────────── 히트박스
U.Hit = function (o) {
  this.x = o.x; this.y = o.y; this.w = o.w; this.h = o.h;
  this.dmg = o.dmg; this.kb = o.kb || 90; this.dir = o.dir;
  this.owner = o.owner; this.life = o.life || 0.09;
  this.magi = o.magi || 0; this.hits = []; this.pierce = o.pierce || 1;
  this.z = o.z || 0; this.ztol = o.ztol || U.ZTOL;
  this.stun = o.stun || 0.25;
  this.brk = !!o.brk;            // 방패를 부수는 타격(강공격·광역기)
};

// ───────────────────────────────────────────── 플레이어
U.TUMBLE_DUR = .46;
U.Player = function (game, who) {
  this.g = game;
  this.setChar(who || 'uchi');
  this.x = 80; this.y = 100;
  this.vx = 0; this.vy = 0; this.face = 1;
  this.state = 'idle'; this.t = 0; this.frame = 0; this.ft = 0;
  this.combo = 0; this.comboWin = 0; this.iframe = 0; this.stun = 0;
  this.dashCd = 0; this.parryWin = 0; this.wireT = 0; this.anchor = null;
  this.attacked = false; this.coyote = 0; this.jumpBuf = 0; this.dead = false;
  this.z = 0.40; this.zLand = 0.40;      // 깊이(0=앞, 1=안쪽)
  this.healCd = 0;                       // 회복 스킬 쿨다운
  this.freezeT = 0; this.freezeImm = 0; this.maimT = 0;   // 상태이상: 빙결 · 면역 · 중상
  this.skCd = 0;                         // 광역 스킬 [D] 쿨다운
  this.rainT = 0; this.rainX = 0; this.rainAcc = 0;   // 길동 화살비
};

/* 회복 스킬 [E] — 최대 체력 30% 즉시 회복.
   대가: 우치는 몸을 아물리려 마기를 태운다(+14). 마기가 오를수록 타락 페널티가
   커지므로 회복 남발이 곧 자멸이 되는 자기 제약 구조 — 이 게임의 마기 테마와 직결된다.
   길동은 마기가 없는 대신 회복이 더뎌 쿨다운이 길다. */
U.Player.prototype.HEAL_CD = { uchi: 22, gildong: 32 };
U.Player.prototype.heal = function () {
  if (this.dead) return;
  var s = this.g.save;
  if (this.healCd > 0) {
    U.audio.sfx('cancel');
    U.fx.text(this.x + 6, this.y - 14, '회복 준비 ' + Math.ceil(this.healCd) + '초', '#8ad0a0');
    return;
  }
  if (s.hp >= s.hpMax) {
    U.audio.sfx('cancel');
    U.fx.text(this.x + 6, this.y - 14, '이미 가득', '#8ad0a0');
    return;
  }
  // 마기가 이미 너무 높으면 회복이 폭주를 부른다 — 막는다
  if (this.who === 'uchi' && s.magi > 82) {
    U.audio.sfx('warn');
    U.fx.text(this.x + 6, this.y - 14, '마기가 너무 높다', '#c98ad8');
    return;
  }
  var amt = Math.round(s.hpMax * 0.30);
  s.hp = Math.min(s.hpMax, s.hp + amt);
  if (this.who === 'uchi') this.addMagi(14);         // 회복의 대가 — 마기 상승
  this.healCd = this.HEAL_CD[this.who] || 24;
  this.cure();
  U.audio.sfx('purify');
  U.fx.text(this.x + 6, this.y - 16, '+' + amt, '#7ef0b0');
  // 회복 VFX — 몸을 감싸며 솟아오르는 청록 기운 + 링
  var cx = this.x + this.w / 2, cy = this.y + this.h * .5;
  U.fx.ring(cx, cy, { z: this.z, r0: 6, r1: 34, life: .5, col: 'rgba(120,240,180,.8)', lw: 3, flat: .9 });
  U.fx.spawn(cx, this.y + this.h * .75, 16, { col: '#7ef0b0', spd: 70, life: .7, grav: -95, size: 2, z: this.z });
  U.fx.spawn(cx, this.y + this.h * .75, 8, { col: '#d8fff0', spd: 42, life: .6, grav: -65, size: 1, z: this.z });
  U.fx.bang('rgba(120,240,180,.5)', .07);
};

U.Player.prototype.setChar = function (who) {
  this.who = who;
  var s = U.CHARSTATS[who];
  this.spr = (U.heroSprite ? U.heroSprite(who, U.curOutfit && U.curOutfit(this.g.save)) : null) || U.sprites[who];
  this.speed = s.speed; this.jumpV = s.jump;
  // 캐릭터별 개별 확대 배율. 몸집이 바뀌어도 발바닥 위치는 유지한다
  var foot = (this.y !== undefined && this.h !== undefined) ? this.y + this.h : null;
  this.sc = s.scale || 1;
  this.w = 12 * U.S * this.sc;
  this.h = 26 * U.S * this.sc;
  if (foot !== null) this.y = foot - this.h;
};

U.Player.prototype.hpMax = function () { return this.g.save.hpMax; };

/* 마기 단계: 0=청 1=자 2=홍 3=흑 */
U.Player.prototype.magiTier = function () {
  var m = this.g.save.magi;
  return m >= 90 ? 3 : m >= 60 ? 2 : m >= 30 ? 1 : 0;
};
U.Player.prototype.dmgMul = function () {
  var maimK = (this.maimT > 0 ? .85 : 1) * (this.g.save.weapon === 'cheon' ? 1.5 : 1);
  return [1.0, 1.3, 1.6, 2.0][this.magiTier()] * (1 + this.g.save.lv * 0.03)
    * (1 + this.g.save.enh * 0.06) * maimK * (U.gearAtk ? U.gearAtk(this.g.save) : 1);
};
U.Player.prototype.addMagi = function (v) {
  if (this.who === 'gildong' && v > 0) return;      // 길동은 마기를 쓰지 않는다
  var s = this.g.save;
  var prev = s.magi;
  s.magi = U.clamp(s.magi + v * (1 - (U.hasStar(s, 'sim') && v > 0 ? .2 : 0)), 0, 100);
  U.audio.setMagi(s.magi);
  if (prev < 60 && s.magi >= 60) { U.audio.sfx('warn'); U.fx.text(this.x, this.y - 18, '마기 침식', '#c98ad8'); }
  if (prev < 90 && s.magi >= 90) { U.audio.sfx('warn'); U.fx.bang('#6B2D5C', .2); }
  if (s.magi >= 100 && !this.dead) this.berserk();
};

U.Player.prototype.berserk = function () {
  // 마기 100% — 폭주. 사망과 동일하게 취급한다
  this.die('마기 폭주');
};

U.Player.prototype.setState = function (s) {
  if (this.state === s) return;
  this.state = s; this.t = 0; this.frame = 0; this.ft = 0; this.attacked = false;
};

U.Player.prototype.hurt = function (dmg, dir, status) {
  if (this.iframe > 0 || this.dead) return false;
  // 패링 성공
  if (this.state === 'guard' && this.parryWin > 0) {
    U.audio.sfx('parry'); U.fx.bang('#dff', .07); U.fx.stop(.10);
    U.camera.kick(3);
    this.addMagi(-4);
    U.fx.text(this.x + 6, this.y - 12, '패링!', '#bfe8ff');
    this.g.onParry();
    return 'parry';
  }
  if (this.state === 'guard') {
    dmg *= .35; U.audio.sfx('clang');
    // 가드 성공 피드백 — 스파크 + 작은 링 (막히는 게 눈에 보여야 한다)
    var gx = this.x + this.w / 2 + dir * this.w * .5, gy = this.y + this.h * .5;
    U.fx.spawn(gx, gy, 8, { col: '#cfe0ff', spd: 150, life: .2, ang: dir > 0 ? Math.PI : 0, spread: 1.3, size: 2, z: this.z });
    U.fx.ring(gx, gy, { z: this.z, r0: 4, r1: 20, life: .22, col: 'rgba(200,225,255,.85)', lw: 2, flat: .9 });
    U.camera.kick(1.5);
  }
  var s = this.g.save, guarded = this.state === 'guard';
  if (U.gearDef) dmg *= U.gearDef(s);                 // 어전 백포 — 받는 피해 경감
  if (this.freezeT > 0) dmg *= 1.25;                  // 얼어붙은 몸은 깨지기 쉽다
  s.hp -= dmg;
  this.addMagi(dmg * 0.12);   // 피격으로 오르는 마기 — 죽음의 악순환을 막기 위해 낮게 잡는다
  this.iframe = .55; this.stun = .28;
  this.vx = dir * 110; this.vy = -110;
  this.setState('hurt');
  U.audio.sfx('hurt'); U.audio.sfx('grunt'); U.camera.kick(5); U.fx.stop(.06);
  U.fx.spawn(this.x + 6, this.y + 10, 8, { col: '#a03040', spd: 90, life: .35 });
  if (status && !this.dead && s.hp > 0) {
    if (guarded) U.fx.text(this.x + 6, this.y - 22, '막아냈다', '#bfe8ff');   // 가드하면 상태이상은 걸리지 않는다
    else this.applyStatus(status);
  }
  if (s.hp <= 0) this.die('전투 불능');
  return true;
};

/* 상태이상
   freeze(빙결): 1.7초간 꼼짝 못 한다. 공격·점프·회피 연타로 얼음을 깨면 빨리 풀린다. 풀린 뒤 3초는 면역.
   maim(중상):  30초간 이동 -30%·공격력 -15%. 회복 스킬[E]·약초·샘물로 치료한다. */
U.Player.prototype.applyStatus = function (kind) {
  if (kind === 'freeze') {
    if (this.freezeT > 0 || this.freezeImm > 0) return;
    this.freezeT = 1.7; this.vx = 0; this.setState('hurt');
    U.audio.sfx('clang'); U.fx.text(this.x + 6, this.y - 22, '빙결! 연타로 깨라', '#8fe0ff');
    U.fx.ring(this.x + 8, this.y + 12, { z: this.z, r0: 6, r1: 30, life: .35, col: 'rgba(160,230,255,.95)', lw: 3, flat: .8 });
  } else if (kind === 'maim') {
    if (this.maimT <= 0) U.fx.text(this.x + 6, this.y - 22, '중상!', '#ff5050');
    this.maimT = 30; U.audio.sfx('warn');
  }
};
U.Player.prototype.cure = function () {
  if (this.maimT > 0) { this.maimT = 0; U.fx.text(this.x + 6, this.y - 26, '상처가 아물었다', '#9ae8b0'); }
};

U.Player.prototype.die = function (reason) {
  if (this.dead) return;
  this.dead = true; this.deadReason = reason;
  this.setState('death'); this.vx = 0;
  U.audio.sfx('die');
  this.g.onDeath(reason);
};

U.Player.prototype.attack = function (heavy) {
  var chain = U.ATK[this.who], last = this.who === 'gildong' ? 2 : chain.length - 1;
  var now;
  // 콤보 윈도우가 살아 있고 아직 피니셔가 아니면 다음 단계로, 아니면 처음(백스핀)으로
  if (this.who === 'uchi') {
    if (heavy) now = 1;                                    // 강공격(A) = 곧장 코크스크류 슬램
    else now = (this.comboWin > 0 && this.combo < last) ? this.combo + 1 : 0;
  } else {
    now = heavy ? 3 : ((this.comboWin > 0 && this.combo < last) ? this.combo + 1 : 0);   // 강공격 = 갈래 화살
  }
  this.combo = now;
  this.atkIdx = now;
  var d = chain[now];
  this.thrustN = 0;
  this.state = '';                                 // 이어지는 공격에서도 동작을 처음부터
  this.setState(d.anim || ('atk' + Math.min(3, now + 1)));
  this.airAtk = !this.onGround || d.motion === 'slam';       // 공중 공격 모션 (땅에서 쓴 강공격도 도약한다)
  var wasAir = !this.onGround; this.tumbleT = 0;
  U.audio.sfx('slash' + Math.min(3, now + 1));

  // 모션별 초기 이동 — 포즈 시트의 동선을 그대로 옮긴다
  var m = d.motion;
  if (m === 'slam') { this.vy = -(d.leap || 250); this.onGround = false; this.vx += this.face * 70; }      // 강공격(H)만 도약한다
  else if (wasAir) { this.vy = Math.min(this.vy, 40) * .5; if (m === 'kick') this.iframe = Math.max(this.iframe, .1); }  // 공중에서는 뛰던 힘을 살리고 잠깐 떠 있는다
  else { this.vx = 0; if (m === 'kick') this.iframe = Math.max(this.iframe, .1); }                          // 기본 공격은 제자리에서 휘두른다
};

U.Player.prototype.spawnHit = function () {
  var d = U.ATK[this.who][this.atkIdx];
  if (this.who === 'gildong') {           // 길동 — 화살 발사 (자동 조준 + 깊이 추적)
    this.fireArrows(!!d.fan, d);
    return;
  }
  var reach = d.reach * U.S * 1.25;   // 확대 배율 + 판정 확장
  var cxp = this.x + this.w / 2, cyp = this.y + this.h * .45;
  var col = this.magiTier() >= 2 ? 'rgba(215,130,235,.95)' : 'rgba(235,245,255,.95)';
  var m = d.motion;

  if (m === 'backspin') {
    // ① 백스핀 — 양옆을 한 번에 쓸어버리는 광역 판정 (공중에서는 아래로 조금 더 길게 내려벤다)
    var inAir = this.airAtk && !this.onGround;
    this.g.hits.push(new U.Hit({
      x: this.x - reach, y: this.y - 12 * U.S, w: reach * 2 + this.w, h: (d.height || 44) * U.S + (inAir ? 22 : 0),
      dmg: d.dmg * this.dmgMul(), kb: d.kb, dir: this.face, owner: 'player',
      life: .16, stun: d.stun, pierce: 99, z: this.z, ztol: .5
    }));
    if (inAir) {                       // 자세가 보이도록 고리 없이 앞쪽 검광 하나만
      U.fx.slash(cxp + this.face * 10, cyp + 6, this.face, col, 1.5, { arc: 1.7, z: this.z });
      U.camera.kick(3); return;
    }
    U.fx.slash(cxp, cyp, this.face, col, 1.35, { arc: 2.4, z: this.z });          // 대회전 트레일
    U.fx.slash(cxp, cyp, -this.face, 'rgba(220,235,255,.8)', 1.15, { arc: 2.4, z: this.z });
    U.fx.ring(cxp, cyp, { z: this.z, r0: 8, r1: 62, life: .4, col: 'rgba(235,245,255,.7)', lw: 3 });
    U.camera.kick(3);
    return;
  }
  if (m === 'slam') {
    // ② 코크스크류 슬램 — 착지 광역 강타 + 붉은 지면 충격파
    var fy = this.y + this.h;
    this.g.hits.push(new U.Hit({
      x: cxp - reach - 4, y: this.y - 6 * U.S, w: reach * 2 + 8, h: (d.height || 58) * U.S,
      dmg: d.dmg * this.dmgMul(), kb: d.kb, dir: this.face, owner: 'player',
      life: .16, stun: d.stun, pierce: 99, z: this.z, ztol: .6, brk: true
    }));
    U.fx.slash(cxp, cyp, this.face, this.magiTier() >= 2 ? col : 'rgba(255,245,235,.95)', 1.6, { arc: 1.1, z: this.z });
    U.fx.shock(cxp, fy, this.z);       // 붉은 충격파 (레퍼런스의 붉은 폭발)
    U.fx.bang('#ff6040', .1); U.fx.stop(.05); U.camera.kick(6);
    U.audio.sfx('slash3');
    return;
  }
  if (m === 'kick') {
    // ③ 돌진 발차기 — 넉백 없는 스턴 (다음 찌르기를 보장)
    this.g.hits.push(new U.Hit({
      x: this.face > 0 ? this.x + this.w - 4 : this.x + 4 - reach, y: this.y + 4 * U.S,
      w: reach, h: (d.height || 30) * U.S, dmg: d.dmg * this.dmgMul(), kb: d.kb, dir: this.face,
      owner: 'player', life: .14, stun: d.stun, pierce: 99, z: this.z, ztol: .45
    }));
    U.fx.spawn(cxp + this.face * 16, cyp + 6, 7,
      { col: '#fff0d0', spd: 160, life: .22, ang: this.face > 0 ? 0 : Math.PI, spread: .6, size: 2, z: this.z });
    U.fx.streak(cxp + this.face * 14, cyp + 4, this.face, 30, 'rgba(255,240,210,.8)');
    U.camera.kick(2); U.audio.sfx('slash2');
    return;
  }
  // 기본 베기(길동 근접 등)
  this.g.hits.push(new U.Hit({
    x: this.face > 0 ? this.x + this.w - 6 : this.x + 6 - reach,
    y: this.y - 10 * U.S, w: reach, h: (d.height || 34) * U.S,
    dmg: d.dmg * this.dmgMul(), kb: d.kb, dir: this.face, owner: 'player',
    life: .15, stun: d.stun, pierce: 99, z: this.z, ztol: .45
  }));
  U.fx.slash(cxp + this.face * 20, cyp, this.face, col, 1.05, { z: this.z });
  U.camera.kick(2);
};

/* ④ 연속 찌르기 — jab 한 번. n=0..jabs-1, 마지막 타는 강넉백·강피해. */
U.Player.prototype.spawnThrust = function (n, d) {
  var final = (n === d.jabs - 1);
  var reach = d.reach * U.S * 1.2;
  var cyp = this.y + this.h * .42;
  this.g.hits.push(new U.Hit({
    x: this.face > 0 ? this.x + this.w - 6 : this.x + 6 - reach, y: cyp - 8 * U.S,
    w: reach, h: 20 * U.S,
    dmg: (final ? d.dmgFinal : d.dmg) * this.dmgMul(),
    kb: final ? d.kbFinal : d.kb, dir: this.face, owner: 'player',
    life: .10, stun: final ? .3 : d.stun, pierce: 99, z: this.z, ztol: .4, brk: final
  }));
  var col = this.magiTier() >= 2 ? 'rgba(230,150,240,.95)' : 'rgba(255,255,255,.92)';
  U.fx.streak(this.x + this.w / 2 + this.face * (10 + n * 6), cyp, this.face, 46 + n * 12, col);
  this.vx += this.face * 70;           // 매 찌르기마다 전진 (레퍼런스의 돌진 찌르기)
  U.camera.kick(final ? 4 : 1.5);
  U.audio.sfx(final ? 'slash3' : 'slash1');
  if (final) { U.fx.stop(.05); U.fx.slash(this.x + this.w / 2 + this.face * 22, cyp, this.face, col, 1.2, { z: this.z }); }
};


/* ── 길동 조준 ─────────────────────────────────────────────
   예전 버그: 화살이 깊이(z)를 모르고 항상 맨 앞줄(z=0)로만 날아가
   안쪽에 선 적은 절대 맞지 않았고, 수평으로만 날아 방향을 잡기 어려웠다.
   고침: ① 쏘는 사람의 깊이에서 출발 ② 바라보는 쪽의 가장 가까운 적을 자동 조준
         (거리 + 깊이 차이로 점수) ③ 화살이 날아가며 표적의 깊이로 슬며시 이동 */
U.Player.prototype.aimTarget = function () {
  var best = null, bs = 1e9, cx = this.x + this.w / 2, es = this.g.enemies;
  for (var i = 0; i < es.length; i++) {
    var e = es[i];
    if (e.dead || e.gone || e.w === undefined) continue;
    var dx = ((e.x + e.w / 2) - cx) * this.face;
    if (dx < -10 || dx > 380) continue;
    var dz = Math.abs((e.z || 0) - this.z);
    if (dz > .8) continue;
    var sc = dx + dz * 150;
    if (sc < bs) { bs = sc; best = e; }
  }
  return best;
};
U.Player.prototype.aimVy = function (t, sx, sy, spd) {
  if (!t) return -12;
  var tx = t.x + t.w / 2, ty = t.y + t.h * .45;
  var T = Math.max(.08, Math.abs(tx - sx) / spd);
  return U.clamp((ty - sy) / T - 19 * T, -260, 260);        // 중력(38) 보정
};
U.Player.prototype.fireArrows = function (fan, d) {
  var face = this.face, sx = this.x + this.w / 2 + face * 14, sy = this.y + this.h * .35;
  var spd = 560, mul = this.dmgMul(), t = this.aimTarget();
  var vy0 = this.aimVy(t, sx, sy, spd), tz = t ? (t.z || 0) : undefined;
  if (fan) {
    // 갈래 화살 — 세 줄(앞·가운데·뒤 깊이)로 퍼져 날아가 여러 적을 한꺼번에 노린다
    var angs = [-.2, 0, .2], lanes = [-.34, 0, .34];
    for (var i = 0; i < 3; i++) {
      var z0 = U.clamp((tz !== undefined ? tz : this.z) + lanes[i], 0, 1);
      this.g.projectiles.push(new U.Arrow(sx, sy, face * spd, vy0 + angs[i] * spd, d.dmg * mul,
        'player', 'arrow', this.z, { zt: z0 }));
    }
    U.fx.ring(sx, sy, { z: this.z, r0: 4, r1: 26, life: .25, col: 'rgba(255,240,190,.85)', lw: 2 });
    U.audio.sfx('bow'); U.audio.sfx('arrow');
    U.camera.kick(2.5);
  } else {
    var heavy = this.atkIdx === 2;                  // 3타째는 두 명을 꿰뚫는다
    this.g.projectiles.push(new U.Arrow(sx, sy, face * spd, vy0, d.dmg * mul, 'player', 'arrow',
      this.z, { zt: tz, pierce: heavy ? 2 : 1 }));
    U.audio.sfx('bow');
    U.camera.kick(1.5);
  }
  U.fx.spawn(sx + face * 2, sy, 5, { col: '#e8dcb8', spd: 130, life: .2, ang: face > 0 ? 0 : Math.PI, spread: .7, z: this.z });
};

/* ── 광역 스킬 [D] ──────────────────────────────────────────
   우치 = 칠성검진(七星劍陣): 일곱 줄기 빛기둥이 가운데부터 바깥으로 내리꽂힌다. 깊이 무관 광역, 방패 파괴.
   길동 = 화살비: 전방 넓은 구역에 화살이 쏟아진다. 위에서 내려오므로 방패를 무시한다. */
U.Player.prototype.skill = function () {
  if (this.dead) return;
  if (this.skCd > 0) {
    U.audio.sfx('cancel');
    U.fx.text(this.x + 6, this.y - 14, '스킬 준비 ' + Math.ceil(this.skCd) + '초', '#9fb8d8');
    return;
  }
  if (this.who === 'uchi') this.skillUchi(); else this.skillGildong();
};
U.Player.prototype.skillUchi = function () {
  var s = this.g.save;
  if (s.magi > 90) { U.audio.sfx('warn'); U.fx.text(this.x + 6, this.y - 14, '마기가 너무 높다', '#c98ad8'); return; }
  this.addMagi(8);
  this.skCd = U.SKILL.uchi.cd;
  this.setState('atk3'); this.atkIdx = 1; this.magiMove = true;
  this.iframe = Math.max(this.iframe, .55);
  U.audio.sfx('magi'); U.camera.kick(5); U.fx.bang('#9fd0ff', .09);
  U.fx.text(this.x + 6, this.y - 18, '칠성검진', '#bfe0ff');
  var g = this.g, self = this, mul = this.dmgMul();
  var cx = this.x + this.w / 2, fy = this.y + this.h;
  var order = [0, 1, -1, 2, -2, 3, -3];
  for (var i = 0; i < order.length; i++) (function (k, i) {
    g.after(i * .06, function () {
      var px = cx + k * 38 + (k === 0 ? 0 : self.face * 10);
      g.hits.push(new U.Hit({
        x: px - 26, y: fy - 100, w: 52, h: 112, dmg: U.SKILL.uchi.dmg * mul, kb: 210,
        dir: k === 0 ? self.face : U.sign(k), owner: 'player', life: .14, stun: .45,
        pierce: 99, z: self.z, ztol: 1.0, brk: true
      }));
      U.fx.pillar(px, fy, self.z, self.magiTier() >= 2 ? 'rgba(220,150,255,.9)' : 'rgba(170,215,255,.9)', 150);
      U.fx.spawn(px, fy - 4, 6, { col: '#e8f4ff', spd: 150, life: .4, grav: 120, size: 2, z: self.z });
      U.audio.sfx(i % 2 ? 'slash2' : 'slash3'); U.camera.kick(3);
    });
  })(order[i], i);
};
U.Player.prototype.skillGildong = function () {
  this.skCd = U.SKILL.gildong.cd;
  this.setState('atk3'); this.atkIdx = 2; this.magiMove = true;
  this.rainT = 1.5; this.rainAcc = 0;
  this.rainX = this.x + this.w / 2 + this.face * 150;
  U.audio.sfx('bow'); U.audio.sfx('warn'); U.camera.kick(3);
  U.fx.text(this.x + 6, this.y - 18, '영역전개', '#ffe8a8');
  U.fx.ring(this.rainX, this.y + this.h, { z: this.z, r0: 10, r1: 130, life: .6, col: 'rgba(255,230,160,.6)', lw: 2, flat: .4 });
};
U.Player.prototype.tickRain = function (dt) {
  if (this.rainT <= 0) return;
  this.rainT -= dt; this.rainAcc += dt;
  while (this.rainAcc > .045) {
    this.rainAcc -= .045;
    // 화살비는 '유도 비' — 절반 이상은 범위 안의 적 머리 위로 떨어진다 (무작위로만 뿌리면 빗나가서 쓸모가 없다)
    var x = this.rainX + (Math.random() * 2 - 1) * 130, z = Math.random(), tgt = null, rx = this.rainX;
    if (Math.random() < .6) {
      var cand = this.g.enemies.filter(function (e) { return !e.dead && Math.abs(e.x - rx) < 190; });
      if (cand.length) tgt = cand[Math.floor(Math.random() * cand.length)];
    }
    if (tgt) { x = tgt.x + tgt.w / 2 + (Math.random() * 2 - 1) * 8; z = tgt.z; }
    this.g.projectiles.push(new U.Arrow(x, this.y - 190 - Math.random() * 60, 0, 420 + Math.random() * 90,
      U.SKILL.gildong.dmg * this.dmgMul(), 'player', 'arrow', z, { top: true }));
  }
};

U.Player.prototype.magiBurst = function () {
  // 마기 해방 — 광역 강타. 강력하지만 마기가 크게 오른다
  if (this.who !== 'uchi' || this.g.save.magi > 96) return;
  this.setState('atk3'); this.atkIdx = 2; this.magiMove = true;
  this.addMagi(14);
  U.audio.sfx('magi'); U.camera.kick(6); U.fx.bang('#6B2D5C', .12);
  this.g.hits.push(new U.Hit({
    x: this.x - 60, y: this.y - 18, w: 138, h: 66,
    dmg: 26 * this.dmgMul(), kb: 240, dir: this.face, owner: 'player',
    life: .16, stun: .5, pierce: 99, z: this.z, ztol: .55, brk: true   // 광역기는 깊이 판정도 넓다
  }));
  U.fx.spawn(this.x + 6, this.y + 12, 26, { col: '#6B2D5C', spd: 190, life: .55, grav: 40 });
  U.fx.spawn(this.x + 6, this.y + 12, 12, { col: '#3FBFA0', spd: 150, life: .45, grav: 20 });
};

U.Player.prototype.update = function (dt, w) {
  var In = U.input, s = this.g.save;

  this.t += dt;
  // 콤보 카운터는 공격 중에는 유지된다 (윈도우는 공격이 끝난 뒤부터 센다)
  if (this.comboWin > 0) this.comboWin -= dt;
  else if (!this.state.startsWith('atk')) this.combo = 0;
  if (this.iframe > 0) this.iframe -= dt;
  if (this.stun > 0) this.stun -= dt;
  if (this.dashCd > 0) this.dashCd -= dt;
  if (this.parryWin > 0) this.parryWin -= dt;
  if (this.coyote > 0) this.coyote -= dt;
  if (this.jumpBuf > 0) this.jumpBuf -= dt;
  if (this.healCd > 0) this.healCd -= dt;
  if (this.skCd > 0) this.skCd -= dt;
  if (this.freezeImm > 0) this.freezeImm -= dt;
  if (this.maimT > 0) {
    this.maimT -= dt;
    if (Math.random() < dt * 6) U.fx.spawn(this.x + 6, this.y + 10, 1, { col: '#a01828', spd: 20, life: .5, grav: 160, z: this.z });
  }
  if (this.freezeT > 0 && !this.dead) {              // 빙결 — 연타로 깬다
    this.freezeT -= dt; this.vx *= .8;
    if (In.hit('atk') || In.hit('jump') || In.hit('dash') || In.hit('heavy')) {
      this.freezeT -= .28; U.audio.sfx('clang'); U.camera.kick(1.2);
      U.fx.spawn(this.x + 6, this.y + 12, 4, { col: '#cfeeff', spd: 90, life: .3, z: this.z });
    }
    if (this.freezeT <= 0) {
      this.freezeImm = 3; U.audio.sfx('slash2');
      U.fx.spawn(this.x + 6, this.y + 12, 14, { col: '#cfeeff', spd: 160, life: .45, z: this.z });
      U.fx.text(this.x + 6, this.y - 22, '얼음이 깨졌다', '#cfeeff');
    }
  }
  this.tickRain(dt);

  // 마기 흑단계 — 지속 피해
  if (this.magiTier() === 3 && !this.dead) {
    this.magiDot = (this.magiDot || 0) + dt;
    if (this.magiDot > 10) {
      this.magiDot = 0; s.hp -= 6; U.audio.sfx('heart');
      U.fx.text(this.x + 6, this.y - 10, '-6', '#c060c0');
      if (s.hp <= 0) this.die('마기 침식');
    }
  }

  if (this.dead) { this.animate(dt); this.vx *= 0.86; w.move(this, dt); this.vy += U.GRAV * dt; return; }

  var ctrl = this.stun <= 0 && this.freezeT <= 0 && !this.state.startsWith('atk') && this.state !== 'dash' && this.state !== 'wire';

  // ── 경공 (와이어)
  if (this.state === 'wire') {
    this.wireT -= dt;
    var a = this.anchor;
    var dx = (a.x) - (this.x + this.w / 2), dy = (a.y + 14) - (this.y + this.h / 2);
    var d = Math.hypot(dx, dy) || 1;
    this.vx = dx / d * 400; this.vy = dy / d * 400;
    if (d < 16 || this.wireT <= 0) {
      this.state = 'fall'; this.anchor = null;
      this.vy = -180; this.vx = this.face * 130;
    }
    w.move(this, dt);
    this.animate(dt);
    if (In.hit('atk')) { this.setState('atk3'); this.atkIdx = 2; U.audio.sfx('slash3'); }
    return;
  }

  if (ctrl) {
    var ax = (In.held('right') ? 1 : 0) - (In.held('left') ? 1 : 0);
    if (ax !== 0) {
      if (ax !== this.face && this.onGround && (this.state === 'idle' || this.state === 'walk' || this.state === 'run')) {
        this.turnT = U.TURN_DUR; this.turnOld = this.face;       // 몸을 돌리는 연출 시작
      }
      this.face = ax;
    }
    var target = ax * this.speed * (this.maimT > 0 ? .7 : 1);
    this.vx = U.lerp(this.vx, target, (this.onGround ? 14 : 7) * dt);

    // 안쪽/앞쪽 이동 — 발이 땅에 붙어 있을 때만. 공중에서는 깊이가 유지된다
    var az = (In.held('up') ? 1 : 0) - (In.held('down') ? 1 : 0);
    if (az !== 0 && this.onGround) {
      this.z = U.clamp(this.z + az * 1.05 * dt, 0, 1);
      this.zLand = this.z;
      if (this.state === 'idle' || this.state === 'walk' || this.state === 'run')
        this.setState('walk');
    }

    var busyAir = this.state.charAt(0) === 'a' || this.state === 'dash' || this.state === 'wire' || this.state === 'hurt' || this.state === 'guard';
    // ↓ + 점프 = 판자에서 내려오기
    if (this.dropT > 0) { this.dropT -= dt; if (this.dropT <= 0) this.dropThru = false; }
    if (In.hit('jump') && In.held('down') && this.onGround && this.onPlank(w)) {
      this.dropThru = true; this.dropT = .28; this.onGround = false; this.coyote = 0; this.airJumps = 1; this.vy = 60;
    } else if (In.hit('jump')) this.jumpBuf = .12;
    if (!this.onGround && !this.dropThru) this.mantle(w);
    if (this.onGround) { this.airJumps = 1; this.tumbleT = 0; }
    if (this.tumbleT > 0) this.tumbleT = Math.max(0, this.tumbleT - dt);
    if (this.jumpBuf > 0 && !this.onGround && !(this.coyote > 0) && this.airJumps > 0 && !busyAir) {      // 2단 점프 — 공중제비
      this.airJumps--; this.vy = -this.jumpV * .92; this.jumpBuf = 0; this.tumbleT = U.TUMBLE_DUR;
      U.audio.sfx('dash');
      U.fx.ring && U.fx.ring(this.x + 6, this.y + this.h, '#cfe8ff', 14);
      U.fx.spawn(this.x + 6, this.y + this.h, 8, { col: '#dfeaff', spd: 70, life: .3, z: this.z });
    }
    if (this.jumpBuf > 0 && (this.onGround || this.coyote > 0)) {
      this.vy = -this.jumpV; this.jumpBuf = 0; this.coyote = 0;
      U.audio.sfx('jump');
      U.fx.spawn(this.x + 6, this.y + this.h, 5, { col: '#8a7a6a', spd: 50, life: .25 });
    }
    if (!In.held('jump') && this.vy < -90 && !(this.tumbleT > 0)) this.vy = -90;   // 가변 점프 높이

    if (In.hit('dash') && this.dashCd <= 0) {
      this.setState('dash'); this.dashCd = .55; this.iframe = .16;
      this.vx = this.face * 330; this.vy = 0;
      U.audio.sfx('dash');
      U.fx.spawn(this.x + 6, this.y + 16, 8, { col: '#b0a0c0', spd: 70, life: .3, grav: 30 });
    } else if (In.hit('atk')) { this.attack(false); this.spawnHitPending = true; }
    else if (In.hit('heavy')) { this.attack(true); this.spawnHitPending = true; }
    else if (In.hit('magi')) { this.magiBurst(); }
    else if (In.hit('qi')) { this.qi(); }              // [S] 푸른 검기
    else if (In.hit('skill')) { this.skill(); }        // [D] 광역 스킬
    else if (In.hit('use')) { this.heal(); }          // [E] 회복 스킬
    else if (In.hit('wire')) {
      var an = w.nearestAnchor(this.x + this.w / 2, this.y, this.face);
      if (an) {
        this.anchor = an; this.setState('wire'); this.wireT = .8;
        U.audio.sfx('wire');
      }
    } else if (In.held('guard')) {
      if (this.state !== 'guard') this.parryWin = .16;
      this.setState('guard'); this.vx *= .4;
    } else if (this.state === 'guard' && !In.held('guard')) {
      this.setState('idle');
    }
  }

  // 공격 상태 진행 — 모션별로 판정 타이밍이 다르다
  if (this.state.startsWith('atk') && this.atkIdx !== undefined) {
    var ad = U.ATK[this.who][this.atkIdx];
    var m = ad.motion;
    if (m === 'slam') {
      // 코크스크류 슬램 — 공중에서 떨어지며, 착지하거나 하강 정점에 강타
      this.vx *= 0.985;
      if (!this.attacked && ((this.onGround && this.t > .12) || this.t >= ad.hit)) {
        this.attacked = true;
        if (!this.magiMove) this.spawnHit();
      }
    } else if (m === 'thrust') {
      // 연속 찌르기 — jab 3회를 시간 간격으로 순차 발동
      this.vx *= 0.86;
      var gap = ad.jabGap || .12;
      while (this.thrustN < ad.jabs && this.t >= ad.hit + this.thrustN * gap) {
        if (!this.magiMove) this.spawnThrust(this.thrustN, ad);
        this.thrustN++;
      }
    } else {
      this.vx *= 0.90;
      if (!this.attacked && this.t >= ad.hit) { this.attacked = true; if (!this.magiMove) this.spawnHit(); }
    }
    if (this.t >= ad.dur) {
      this.magiMove = false; this.setState('idle');
      this.comboWin = 0.45;              // 다음 콤보 입력 유예 — 공격이 끝난 뒤부터 센다
    }
  }
  if (this.state === 'dash') {
    this.vx *= 0.93;
    if (this.t > .22) this.setState('idle');
  }
  if (this.state === 'hurt' && this.t > .26) this.setState('idle');

  // 중력
  this.vy += U.GRAV * dt;
  if (this.vy > U.MAXFALL) this.vy = U.MAXFALL;
  var wasGround = this.onGround;
  w.move(this, dt);
  if (this.onGround) { this.coyote = .1; if (!wasGround && this.vy >= 0) U.audio.sfx('land'); }

  // 낭떠러지 추락
  if (this.fell) {
    this.fell = false;
    s.hp -= 12;                                  // 추락은 마기를 올리지 않는다
    var sp = w.safeGround(this.safeX !== undefined ? this.safeX : this.x);
    this.x = sp.x; this.y = sp.y - this.h - 24;
    this.safeX = sp.x;
    this.vy = 0; this.vx = 0; this.iframe = 1.0;
    U.fx.text(this.x + 6, this.y - 10, '추락', '#d88');
    if (s.hp <= 0) this.die('추락');
    else if (this.g.onFall) this.g.onFall();
  }
  // 안전 지점은 앞뒤로 땅이 이어진 곳에서만 기록한다 (가장자리에 기록하면 되살아나자마자 또 떨어진다)
  if (this.onGround && this.state.charAt(0) !== 'a') {
    var stx = Math.floor((this.x + this.w / 2) / U.TILE);
    if (w.hasGround && w.hasGround[stx - 1] && w.hasGround[stx] && w.hasGround[stx + 1] &&
        Math.abs((this.y + this.h) - w.groundY(this.x + this.w / 2)) < 6) this.safeX = this.x;
  }

  // 상태 → 애니메이션
  // 이번 프레임에 공격·회피·경공이 시작됐다면 이동 상태로 덮어쓰면 안 된다
  var busy = this.state.charAt(0) === 'a' || this.state === 'dash' ||
             this.state === 'wire' || this.state === 'hurt' || this.state === 'guard';
  if (ctrl && !busy) {
    if (!this.onGround) this.setState(this.vy < 0 ? 'jump' : 'fall');
    else if (Math.abs(this.vx) > 130) this.setState('run');
    else if (Math.abs(this.vx) > 12) this.setState('walk');
    else this.setState('idle');
  }
  this.animate(dt);
};

U.TURN_DUR = 0.28;      // 몸 돌리기 연출 시간(초) — 옆모습→정면→반대쪽 옆모습, 9프레임
U.Player.prototype.animate = function (dt) {
  if (this.turnT > 0) {
    this.turnT -= dt;
    if (!this.onGround || !(this.state === 'idle' || this.state === 'walk' || this.state === 'run')) this.turnT = 0;
  }
  var speed = { idle: 6, walk: 10, run: 13, atk1: 16, atk2: 16, atk3: 13,
    dash: 16, hurt: 8, death: 8, guard: 5, wire: 10, jump: 6, fall: 6 }[this.state] || 8;
  this.ft += dt * speed;
  var a = this.spr.anims[this.state] || this.spr.anims.idle;
  if (this.state === 'death') this.frame = Math.min(a.frames - 1, this.ft);
  else this.frame = this.ft % a.frames;
};

/* 그림자 — 깊이 공간에서 '어디에 서 있는지' 알려주는 유일한 단서.
   그림자가 없으면 안쪽으로 걸어간 건지 위로 뜬 건지 구분되지 않는다. */
U.drawShadow = function (ctx, e, cx, cy) {
  var sy = e.y + e.h - cy - (e.z || 0) * U.DEPTH;
  var sx = e.x + e.w / 2 - cx;
  var air = e.onGround === false ? U.clamp(1 - (e.airH || 0) / 90, .35, 1) : 1;
  var rw = e.w * .62 * U.zsc(e.z) * air, rh = rw * .38;
  ctx.save();
  ctx.fillStyle = 'rgba(0,0,0,' + (0.34 * air).toFixed(2) + ')';
  ctx.beginPath(); ctx.ellipse(sx, sy, rw, rh, 0, 0, 6.3); ctx.fill();
  ctx.restore();
};

/* 판자 위에 서 있는가 / 판자 끝에 발이 살짝 못 미치면 올라타기 */
U.Player.prototype.onPlank = function (w) {
  var by = this.y + this.h + 1, px, on = false;
  for (px = this.x + 2; px <= this.x + this.w - 2; px += 5) {
    if (w.solidAt(px, by)) return false;
    if (w.platformAt(px, by)) on = true;
  }
  return on;
};
U.Player.prototype.mantle = function (w) {
  if (this.vy < -40 || this.vy > 130) return;                    // 점프 정점 부근에서만
  var feet = this.y + this.h, ty = Math.floor(feet / U.TILE), top = ty * U.TILE;
  if (feet - top > 14 || feet - top <= 0) return;
  for (var px = this.x + 2; px <= this.x + this.w - 2; px += 5) {
    if (!w.platformAt(px, feet)) continue;
    this.y = top - this.h; this.vy = 0; this.onGround = true;
    U.fx.spawn(this.x + this.w / 2, top, 5, { col: '#c8b090', spd: 50, life: .25, z: this.z });
    return;
  }
};

/* ── 공중 공격 모션 ── 0 도사림 · 1~2 치켜든 자세(활은 만작) · 3 타격 · 4~5 마무리. 땅에 닿으면 평소 그림으로 돌아간다 */
U.Player.prototype.airFrame = function () {
  if (!this.airAtk || this.onGround || this.dead || this.state.indexOf('atk') !== 0) return -1;
  var d = U.ATK[this.who][this.atkIdx] || {}, hit = this.qiPend > 0 || this.magiMove ? .12 : d.hit || .15, dur = Math.max(hit + .16, d.dur || .4), t = this.t;
  if (t < hit) { var k = t / hit; return k < .22 ? 0 : k < .6 ? 1 : 2; }
  return Math.min(5, 3 + Math.floor((t - hit) / (dur - hit) * 3));
};
U.Player.prototype.airSprite = function () {
  var id = this.who + '_air', base = U.sprites[id], oc = U.curOutfit && U.curOutfit(this.g.save);
  if (!base) return null;
  if (!oc || !U.GEAR[oc]) return base;
  if (!U.sprites[id + '@' + oc]) U.recolorSprite(id, id + '@' + oc, U.GEAR[oc].col, U.GEAR[oc].lift || .12);
  return U.sprites[id + '@' + oc] || base;
};
U.drawAir = function (ctx, spr, x, y, D, f, flip, al) {      // 48px 그림과 같은 축척: 사방으로 12px(=D/4)씩 넓다
  var N = 72, S = D * 1.5, dx = Math.round(x - D / 4), dy = Math.round(y - D / 4);
  ctx.save(); if (al !== undefined) ctx.globalAlpha = al;
  if (flip) { ctx.translate(dx + S, dy); ctx.scale(-1, 1); dx = dy = 0; }
  ctx.drawImage(spr.img, f * N, 0, N, N, dx, dy, S, S); ctx.restore();
};

U.Player.prototype.draw = function (ctx, cx, cy) {
  U.drawShadow(ctx, this, cx, cy);
  cy += this.z * U.DEPTH;                       // 깊이만큼 화면 위로 민다
  var sc = this.sc * U.zsc(this.z);             // 안쪽일수록 작게
  var D = U.DRAW * sc;
  var x = this.x + this.w / 2 - D / 2 - cx, y = this.y + this.h - D + 4 * U.S * sc - cy;
  var flick = this.iframe > 0 && Math.floor(this.iframe * 30) % 2 === 0;
  if (flick) ctx.globalAlpha = .45;
  var drawAnim = this.state, drawFrame = this.frame, drawFlip = this.face < 0;
  if (this.turnT > 0 && this.spr.anims.turn && !this.dead) {
    var N = this.spr.anims.turn.frames, tot = N * 2 - 1;
    var k = Math.min(tot - 1, Math.floor((1 - this.turnT / U.TURN_DUR) * tot));
    drawAnim = 'turn';
    if (k < N) { drawFrame = k; drawFlip = this.turnOld < 0; }          // 이전 방향 → 정면
    else { drawFrame = tot - 1 - k; drawFlip = this.face < 0; }          // 정면 → 새 방향
  }
  var tum = this.tumbleT > 0 && !this.dead;
  if (tum) {                                       // 공중제비 — 몸통 중심으로 한 바퀴
    ctx.save(); ctx.translate(x + D / 2, y + D * .62);
    ctx.rotate((1 - this.tumbleT / U.TUMBLE_DUR) * Math.PI * 2 * (this.face > 0 ? 1 : -1));
    ctx.translate(-(x + D / 2), -(y + D * .62));
  }
  var air = this.airFrame(), aSpr = air >= 0 ? this.airSprite() : null;
  if (aSpr) U.drawAir(ctx, aSpr, x, y, D, air, drawFlip);
  else this.spr.draw(ctx, x, y, drawAnim, drawFrame, drawFlip, undefined, sc);
  // 마기 문양 오버레이 — 마기가 오를수록 진해진다
  if (this.who === 'uchi') {
    var m = this.g.save.magi;
    if (m > 8) {
      var al = U.clamp((m - 8) / 70, 0, 1);
      if (aSpr) { if (U.sprites.uchi_air_magi) U.drawAir(ctx, U.sprites.uchi_air_magi, x, y, D, air, drawFlip, al); }
      else U.sprites.uchi_magi.draw(ctx, x, y, drawAnim, drawFrame, drawFlip, al, sc);
    }
  }
  if (tum) ctx.restore();
  ctx.globalAlpha = 1;
  var oc = U.curOutfit && U.curOutfit(this.g.save);
  if (oc && U.GEAR[oc] && !this.dead) {                 // 제복의 반짝임
    var spc = U.GEAR[oc].spark || '#ffd860', tt = performance.now() / 1000;
    for (var q = 0; q < 4; q++) {
      var ph = (tt * .9 + q * .25) % 1;
      ctx.globalAlpha = Math.sin(ph * 3.14) * .95; ctx.fillStyle = spc;
      ctx.fillRect(x + D * (.3 + .4 * ((q * 37) % 10) / 10), y + D * (.2 + .6 * ph), 2, 2);
    }
    ctx.globalAlpha = 1;
  }
  if (this.freezeT > 0) {                          // 얼음 덩어리
    var fx0 = this.x - cx - 3, fy0 = this.y - cy - 4, fw = this.w + 6, fh = this.h + 8;
    ctx.fillStyle = 'rgba(150,220,255,.5)'; ctx.fillRect(fx0, fy0, fw, fh);
    ctx.strokeStyle = 'rgba(235,250,255,.9)'; ctx.lineWidth = 1.5; ctx.strokeRect(fx0, fy0, fw, fh);
    ctx.beginPath(); ctx.moveTo(fx0 + 3, fy0 + 4); ctx.lineTo(fx0 + fw * .5, fy0 + fh * .3); ctx.lineTo(fx0 + fw - 3, fy0 + 6); ctx.stroke();
  }
  if (this.maimT > 0) { ctx.fillStyle = 'rgba(180,20,40,.18)'; ctx.fillRect(this.x - cx - 2, this.y - cy - 2, this.w + 4, this.h + 4); }
};

// ───────────────────────────────────────────── 투사체
U.Arrow = function (x, y, vx, vy, dmg, owner, kind, z, opt) {
  opt = opt || {};
  this.x = x; this.y = y; this.w = 6; this.h = 3;
  this.vx = vx; this.vy = vy; this.dmg = dmg; this.owner = owner;
  this.life = 3.4; this.kind = kind || 'arrow'; this.dead = false;
  this.z = z || 0;                 // 쏜 사람의 깊이대를 따라 날아간다
  this.zt = opt.zt;                // 날아가며 이 깊이대로 서서히 옮겨간다(표적 추적)
  this.pierce = opt.pierce || 1;   // 관통 수
  this.hitList = [];
  this.top = !!opt.top;            // 위에서 떨어지는 화살 — 방패를 무시한다
};
U.Arrow.prototype.update = function (dt, w, g) {
  this.life -= dt;
  if (this.kind === 'arrow') this.vy += (this.owner === 'player' ? 38 : 240) * dt;
  if (this.zt !== undefined) this.z += U.clamp(this.zt - this.z, -1.4 * dt, 1.4 * dt);
  this.x += this.vx * dt; this.y += this.vy * dt;
  if (this.life <= 0) this.dead = true;
  if (w.solidAt(this.x, this.y)) {
    this.dead = true;
    U.fx.spawn(this.x, this.y, 4, { col: '#9a8a7a', spd: 60, life: .25, z: this.z });
    return;
  }
  var box = { x: this.x - 6, y: this.y - 6, w: 14, h: 13 };   // 명중 판정도 넉넉히
  if (this.owner === 'player') {
    for (var i = 0; i < g.enemies.length; i++) {
      var e = g.enemies[i];
      if (e.dead || this.hitList.indexOf(e) >= 0) continue;
      if (U.aabb(box, e) && U.zHit(this, e, .45)) {
        this.hitList.push(e);
        e.hurt(this.dmg, this.top ? 0 : U.sign(this.vx), .18);
        if (--this.pierce <= 0) { this.dead = true; break; }
      }
    }
  } else {
    if (!g.player.dead && U.aabb(box, g.player) && U.zHit(this, g.player)) {
      var r = g.player.hurt(this.dmg, U.sign(this.vx), this.status);
      if (r) this.dead = true;
    }
  }
};
U.Arrow.prototype.draw = function (ctx, cx, cy) {
  ctx.save();
  cy += this.z * U.DEPTH;          // 깊이만큼 화면 위로
  if (this.kind === 'talis') {
    ctx.fillStyle = '#e8dca8'; ctx.fillRect(this.x - cx - 3, this.y - cy - 4, 6, 8);
    ctx.fillStyle = '#a03040'; ctx.fillRect(this.x - cx - 1, this.y - cy - 2, 2, 4);
  } else if (this.kind === 'frost') {
    var fxx = this.x - cx, fyy = this.y - cy;
    ctx.fillStyle = 'rgba(170,235,255,.35)'; ctx.beginPath(); ctx.arc(fxx, fyy, 8, 0, 6.3); ctx.fill();
    ctx.fillStyle = '#d8f6ff'; ctx.beginPath();
    ctx.moveTo(fxx, fyy - 5); ctx.lineTo(fxx + 4, fyy); ctx.lineTo(fxx, fyy + 5); ctx.lineTo(fxx - 4, fyy); ctx.closePath(); ctx.fill();
  } else if (this.kind === 'curse') {
    ctx.fillStyle = '#6B2D5C';
    ctx.beginPath(); ctx.arc(this.x - cx, this.y - cy, 4, 0, 6.3); ctx.fill();
    ctx.fillStyle = '#3FBFA0';
    ctx.beginPath(); ctx.arc(this.x - cx, this.y - cy, 1.6, 0, 6.3); ctx.fill();
  } else {
    var ax = this.x - cx, ay = this.y - cy;
    var tx = ax - this.vx * .026, ty = ay - this.vy * .026;
    ctx.strokeStyle = 'rgba(255,240,190,.35)'; ctx.lineWidth = 4;   // 잔광
    ctx.beginPath(); ctx.moveTo(tx, ty); ctx.lineTo(ax, ay); ctx.stroke();
    ctx.strokeStyle = '#e8d8a8'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(tx * .5 + ax * .5, ty * .5 + ay * .5); ctx.lineTo(ax, ay); ctx.stroke();
    ctx.fillStyle = '#fff6d8';                                       // 촉
    ctx.beginPath(); ctx.arc(ax, ay, 2.4, 0, 6.3); ctx.fill();
  }
  ctx.restore();
};

// ───────────────────────────────────────────── 적
/* 공격 패턴표 — cat: close 근접 · gap 거리 좁히기 · far 원거리
   wind = 예고 시간(이 동안 머리 위에 표식이 뜬다), dur = 전체 시간, tele = 예고 색.
   어떤 적이 어떤 패턴을 쓰는지는 data.js 의 U.ENEMY[종류].moves 에 [이름, 가중치] 로 적혀 있다. */
U.EMOVE = {
  slash:  { cat: 'close', anim: 'atk1', tele: '#ff5060' },
  combo:  { cat: 'close', anim: 'atk1', wind: .30, dur: .95, tele: '#ff5060' },
  combo3: { cat: 'close', anim: 'atk1', wind: .28, dur: 1.45, tele: '#ff3050' },
  bash:   { cat: 'close', anim: 'atk1', wind: .36, dur: .72, tele: '#ffc040' },
  slam:   { cat: 'close', anim: 'atk1', wind: .60, dur: 1.0, tele: '#ff2040' },
  dash:   { cat: 'gap',   anim: 'atk1', wind: .42, dur: .90, tele: '#ffa040' },
  leap:   { cat: 'gap',   anim: 'atk1', wind: .50, dur: 1.15, tele: '#ff4060' },
  shot:   { cat: 'far',   anim: 'cast', tele: '#ffe080' },
  rapid:  { cat: 'far',   anim: 'cast', wind: .38, dur: 1.15, tele: '#ffe080' },
  volley: { cat: 'far',   anim: 'cast', wind: .55, dur: 1.0, tele: '#ffb040' },
  rain:   { cat: 'far',   anim: 'cast', wind: .50, dur: 1.5, tele: '#ff7040' },
  curse:  { cat: 'far',   anim: 'cast', tele: '#c070ff' },
  curse3: { cat: 'far',   anim: 'cast', wind: .60, dur: 1.15, tele: '#c070ff' },
  nova:   { cat: 'close', anim: 'cast', wind: .75, dur: 1.25, tele: '#d060ff' },
  frost:  { cat: 'far',   anim: 'cast', wind: .65, dur: 1.1, tele: '#8fe0ff' },     // 빙결 탄
  icenova:{ cat: 'close', anim: 'cast', wind: .80, dur: 1.3, tele: '#8fe0ff' },     // 빙결 파동
  rend:   { cat: 'close', anim: 'atk1', wind: .55, dur: .95, tele: '#ff2020' },     // 중상 일격
  rendleap:{ cat: 'gap',  anim: 'atk1', wind: .55, dur: 1.2, tele: '#ff2020' }      // 중상 도약
};

U.Enemy = function (g, type, x, y) {
  this.g = g; this.type = type;
  var d = U.ENEMY[type];
  this.d = d;
  this.spr = U.sprites[d.sprite] || U.sprites.mob_sword;
  this.x = x; this.y = y; this.w = (d.w || 12) * U.S; this.h = (d.h || 26) * U.S;
  this.vx = 0; this.vy = 0; this.face = -1;
  this.hp = d.hp * (1 + g.save.chapter * .12); this.hpMax = this.hp;
  this.state = 'idle'; this.t = 0; this.frame = 0; this.ft = 0;
  this.cd = Math.random() * 1.2; this.stun = 0; this.dead = false;
  this.homeX = x; this.alert = 0;
  this.z = 0.15 + Math.random() * 0.7;    // 적마다 다른 깊이대에 선다
  this.mv = null; this.shieldHp = d.shield || 0; this.shieldBroken = false; this.blockT = 0;
};

/* ── 방패 ─────────────────────────────────────────────
   정면에서 오는 평타·화살은 방패가 받는다(피해 8%). 깨는 법:
   ① 강공격·돌진 찌르기 마지막 타·광역기(brk) ② 패링 ③ 뒤로 돌아가 치기 ④ 위에서 떨어지는 화살비 */
U.Enemy.prototype.shieldUp = function (dir) {
  if (!this.d.shield || this.shieldBroken || this.dead || this.stun > 0 || !dir) return false;
  // 공격을 내지르는 순간에는 방패가 열린다 — 그 틈이 반격 기회
  if (this.mv && this.t > this.wind - .05 && this.t < this.wind + .30) return false;
  return dir === -this.face;
};
U.Enemy.prototype.breakShield = function () {
  if (this.shieldBroken) return;
  this.shieldBroken = true; this.shieldHp = 0;
  this.stun = Math.max(this.stun, .9); this.mv = null; this.state = 'hurt'; this.t = 0;
  U.audio.sfx('parry'); U.fx.stop(.08); U.camera.kick(4);
  var fx = this.x + this.w / 2 + this.face * this.w * .5, fy = this.y + this.h * .45;
  U.fx.spawn(fx, fy, 14, { col: '#9cb8e0', spd: 170, life: .5, z: this.z, size: 2 });
  U.fx.ring(fx, fy, { z: this.z, r0: 4, r1: 30, life: .3, col: 'rgba(200,225,255,.9)', lw: 3 });
  U.fx.text(this.x + 6, this.y - 12, '방패 파괴!', '#bfe0ff');
};

U.Enemy.prototype.hurt = function (dmg, dir, stun, opt) {
  if (this.dead) return;
  opt = opt || {};
  var d = this.d;
  if (d.shield && !this.shieldBroken) {
    if (this.shieldUp(dir)) {
      if (opt.brk) { this.breakShield(); dmg *= .6; }
      else {
        this.shieldHp -= dmg; this.blockT = .18;
        U.audio.sfx('clang'); U.camera.kick(1.5);
        var bx = this.x + this.w / 2 + this.face * this.w * .55, by = this.y + this.h * .42;
        U.fx.spawn(bx, by, 7, { col: '#e6f0ff', spd: 130, life: .22, z: this.z, size: 2,
          ang: this.face > 0 ? 0 : Math.PI, spread: 1.4 });
        U.fx.text(this.x + 6, this.y - 6, '막힘', '#cfe0ff');
        this.vx = dir * 45;
        if (this.shieldHp <= 0) this.breakShield();
        else {
          this.hp -= dmg * .08;
          if (this.hp <= 0) this.kill();
          return;
        }
      }
    }
  }
  // 방패병의 등 뒤 — 약점
  if (d.shield && dir && dir === this.face) { dmg *= 1.25; U.fx.text(this.x + 6, this.y - 18, '배후!', '#ffd080'); }
  this.hp -= dmg;
  this.stun = stun || .25;
  this.mv = null;
  this.vx = dir * (d.heavy ? 40 : 120);
  if (!d.heavy) this.vy = -60;
  this.state = 'hurt'; this.t = 0; this.ft = 0;
  this.alert = 6;
  U.audio.sfx('hit'); U.fx.stop(.06); U.camera.kick(3);
  // 비명 — 너무 잦으면 시끄러우니 쿨다운을 둔다
  if (this.type !== 'yomul' && (this.voiceCd || 0) <= 0) {
    this.voiceCd = .45;
    U.audio.sfx('scream');
  }
  U.fx.spawn(this.x + this.w / 2, this.y + 10, 7,
    { col: '#c04858', spd: 110, life: .35, ang: dir > 0 ? 0 : Math.PI, spread: 2 });
  U.fx.text(this.x + 6, this.y - 6, '' + Math.round(dmg), '#ffe0a0');
  if (this.hp <= 0) this.kill();
};

U.Enemy.prototype.kill = function () {
  this.dead = true; this.state = 'death'; this.t = 0; this.ft = 0; this.mv = null;
  U.audio.sfx('die');
  if (this.type !== 'yomul') U.audio.sfx('scream_die');
  U.fx.spawn(this.x + 6, this.y + 12, 14, { col: '#2a2030', spd: 120, life: .6, grav: 60 });
  this.g.onKill(this);
};

/* ── 패턴 선택 ─────────────────────────────────────────── */
U.Enemy.prototype.pickMove = function (cat) {
  var list = this.d.moves || [[this.d.ranged ? (this.type === 'mage' ? 'curse' : 'shot') : 'slash', 1]];
  var pool = [], tot = 0, i;
  for (i = 0; i < list.length; i++) {
    var m = U.EMOVE[list[i][0]];
    if (!m || m.cat !== cat) continue;
    pool.push(list[i]); tot += list[i][1];
  }
  if (!pool.length) return null;
  var r = Math.random() * tot;
  for (i = 0; i < pool.length; i++) { r -= pool[i][1]; if (r <= 0) return pool[i][0]; }
  return pool[0][0];
};
U.Enemy.prototype.nextCd = function () {
  // 장이 깊어질수록 공격 간격이 짧아진다
  return this.d.cd * (0.7 + Math.random() * .7) * (1 - Math.min(.3, this.g.save.chapter * .06));
};
U.Enemy.prototype.beginMove = function (name) {
  var m = U.EMOVE[name], d = this.d;
  this.mv = name; this.mvd = m;
  this.state = m.anim; this.t = 0; this.ft = 0; this.attacked = false; this.step = 0; this.landed = false;
  this.wind = m.wind || d.wind; this.mdur = m.dur || d.dur;
  if (m.anim === 'cast') U.audio.sfx(this.type === 'mage' || this.type === 'frost' ? 'talis' : 'bow');
  else if (m.cat === 'gap') U.audio.sfx('dash');
};

U.Enemy.prototype.meleeHit = function (mul, reach, kb, o) {
  o = o || {};
  var d = this.d, R = reach || d.reach * U.S;
  this.g.hits.push(new U.Hit({
    x: this.face > 0 ? this.x + this.w - 2 : this.x + 2 - R,
    y: this.y + 4, w: R, h: (o.h || 20) * U.S,
    dmg: d.dmg * mul, kb: kb || 120, dir: this.face, owner: 'enemy', life: o.life || .10,
    z: this.z, ztol: o.ztol || U.ZTOL, stun: o.stun
  }));
  if (o.quiet) return;
  U.audio.sfx(o.sfx || 'slash1');
  U.fx.slash(this.x + 6 + this.face * 12, this.y + 12, this.face, o.col || 'rgba(255,180,180,.75)', o.size || 1, { z: this.z });
};
U.Enemy.prototype.areaHit = function (mul, pad, kb, tol) {
  this.g.hits.push(new U.Hit({
    x: this.x - pad, y: this.y - 10, w: this.w + pad * 2, h: this.h + 16,
    dmg: this.d.dmg * mul, kb: kb || 220, dir: this.face, owner: 'enemy', life: .13,
    z: this.z, ztol: tol || .5
  }));
};
U.Enemy.prototype.fireAt = function (p, spd, lift, kind, off) {
  var sx = this.x + this.w / 2 + this.face * 8, sy = this.y + 14;
  var a = Math.atan2((p.y + p.h * .4) - sy, (p.x + p.w / 2) - sx) + (off || 0);
  var curse = kind !== 'arrow';
  var ar = new U.Arrow(sx, sy, Math.cos(a) * spd, curse ? Math.sin(a) * spd : Math.sin(a) * spd * .35 + lift,
    this.d.dmg, 'enemy', kind, this.z, { zt: p.z });
  if (this.d.onHitStatus) ar.status = this.d.onHitStatus;
  this.g.projectiles.push(ar);
  return ar;
};

/* ── 패턴 실행 ─────────────────────────────────────────── */
U.Enemy.prototype.tickMove = function (dt, w, g, p) {
  var mv = this.mv, t = this.t, wd = this.wind, f = this.face, d = this.d, self = this, nhit, last;
  switch (mv) {
    case 'slash':
      this.vx *= .88;
      if (!this.attacked && t > wd) { this.attacked = true; this.meleeHit(1); }
      break;
    case 'combo': case 'combo3':
      this.vx *= .9;
      nhit = mv === 'combo' ? 2 : 3;
      if (this.step < nhit && t > wd + this.step * .30) {
        this.face = U.sign((p.x + p.w / 2) - (this.x + this.w / 2)) || this.face;   // 연타 사이에 다시 조준
        last = this.step === nhit - 1;
        this.meleeHit(last ? 1.3 : .75, 0, last ? 240 : 100);
        this.vx = this.face * 95;
        this.step++;
      }
      break;
    case 'bash':
      this.vx *= .9;
      if (!this.attacked && t > wd) {
        this.attacked = true; this.vx = f * 190;
        this.meleeHit(.85, d.reach * U.S * .9, 300, { stun: .5, col: 'rgba(255,225,130,.85)', sfx: 'clang' });
      }
      break;
    case 'slam':
      this.vx *= .9;
      if (!this.attacked && t > wd) {
        this.attacked = true; this.areaHit(1.5, 36, 270);
        U.fx.shock(this.x + this.w / 2, this.y + this.h, this.z); U.camera.kick(4); U.audio.sfx('slash3');
      }
      break;
    case 'rend':
      this.vx *= .9;
      if (!this.attacked && t > wd) {
        this.attacked = true;
        this.meleeHit(1.25, d.reach * U.S * 1.15, 220, { col: 'rgba(255,60,60,.9)', size: 1.3, sfx: 'slash3' });
        this.g.hits[this.g.hits.length - 1].status = 'maim';
      }
      break;
    case 'dash':
      if (t < wd) this.vx *= .8;
      else if (t < wd + .26) {
        if (!this.attacked) { this.attacked = true; U.audio.sfx('slash2'); }
        this.vx = f * 360;
        this.dashT = (this.dashT || 0) - dt;
        if (this.dashT <= 0) { this.dashT = .07; this.meleeHit(1.1, 0, 170, { life: .08, ztol: .38, quiet: true }); }
      } else this.vx *= .85;
      break;
    case 'leap': case 'rendleap':
      if (t < wd) this.vx *= .8;
      else if (!this.attacked) {
        this.attacked = true;
        var dx = (p.x + p.w / 2) - (this.x + this.w / 2);
        this.vy = -330; this.vx = U.clamp(dx * 1.5, -280, 280); this.face = U.sign(dx) || f;
        this.airT = 0; U.audio.sfx('jump');
      } else {
        this.airT += dt;
        if (this.onGround && this.airT > .15 && !this.landed) {
          this.landed = true; this.vx = 0;
          this.areaHit(mv === 'leap' ? 1.35 : 1.2, 30, 240);
          if (mv === 'rendleap') g.hits[g.hits.length - 1].status = 'maim';
          U.fx.shock(this.x + this.w / 2, this.y + this.h, this.z); U.camera.kick(4);
          U.audio.sfx('land'); U.audio.sfx('slash3');
        }
      }
      break;
    case 'shot':
      if (!this.attacked && t > wd) { this.attacked = true; this.fireAt(p, 260, -40, 'arrow'); }
      break;
    case 'rapid':
      if (this.step < 3 && t > wd + this.step * .2) { this.fireAt(p, 310, -20, 'arrow'); U.audio.sfx('bow'); this.step++; }
      break;
    case 'volley':
      if (!this.attacked && t > wd) {
        this.attacked = true;
        for (var k = -1; k <= 1; k++) this.fireAt(p, 250, -30, 'arrow', k * .24);
        U.audio.sfx('arrow');
      }
      break;
    case 'rain':
      if (!this.attacked && t > wd) {
        this.attacked = true;
        var tx = p.x + p.w / 2, pz = p.z, gy = p.y + p.h;
        for (var q = 0; q < 5; q++) (function (q) {
          var ax = tx + (q - 2) * 30 + (Math.random() * 10 - 5);
          U.fx.ring(ax, gy, { z: pz, r0: 2, r1: 14, life: .7, col: 'rgba(255,120,60,.8)', lw: 2, flat: .4 });  // 낙하 예고
          g.after(.55 + q * .14, function () {
            g.projectiles.push(new U.Arrow(ax, p.y - 200, 0, 380, d.dmg, 'enemy', 'arrow', pz, { top: true }));
          });
        })(q);
        U.audio.sfx('warn');
      }
      break;
    case 'curse':
      if (!this.attacked && t > wd) { this.attacked = true; this.fireAt(p, 150, 0, 'curse'); }
      break;
    case 'curse3':
      if (!this.attacked && t > wd) {
        this.attacked = true;
        for (var c = -1; c <= 1; c++) this.fireAt(p, 140, 0, 'curse', c * .3);
      }
      break;
    case 'frost':
      if (!this.attacked && t > wd) {
        this.attacked = true;
        var fa = this.fireAt(p, 175, 0, 'frost'); fa.status = 'freeze';
      }
      break;
    case 'nova':
      if (!this.attacked && t > wd) {
        this.attacked = true; this.areaHit(1.2, 56, 230, .6);
        var ox = this.x + this.w / 2, oy = this.y + this.h * .6;
        U.fx.ring(ox, oy, { z: this.z, r0: 8, r1: 74, life: .45, col: 'rgba(210,90,255,.9)', lw: 4, flat: .6 });
        U.fx.spawn(ox, oy, 14, { col: '#b050e0', spd: 170, life: .45, z: this.z });
        U.camera.kick(3); U.audio.sfx('magi');
      }
      break;
    case 'icenova':
      if (!this.attacked && t > wd) {
        this.attacked = true; this.areaHit(1.1, 62, 160, .6);
        this.g.hits[this.g.hits.length - 1].status = 'freeze';
        var ix = this.x + this.w / 2, iy = this.y + this.h * .6;
        U.fx.ring(ix, iy, { z: this.z, r0: 8, r1: 84, life: .5, col: 'rgba(150,230,255,.95)', lw: 4, flat: .6 });
        U.fx.spawn(ix, iy, 16, { col: '#cfeeff', spd: 180, life: .5, z: this.z });
        U.camera.kick(3); U.audio.sfx('clang'); U.audio.sfx('magi');
      }
      break;
  }
  if (t > this.mdur) { this.mv = null; this.state = 'idle'; }
};

U.Enemy.prototype.update = function (dt, w, g) {
  this.t += dt;
  if (this.stun > 0) this.stun -= dt;
  if (this.cd > 0) this.cd -= dt;
  if (this.alert > 0) this.alert -= dt;
  if (this.voiceCd > 0) this.voiceCd -= dt;
  if (this.blockT > 0) this.blockT -= dt;

  if (this.dead) {
    this.vx *= .88; this.vy += U.GRAV * dt; w.move(this, dt);
    this.animate(dt);
    if (this.t > 1.4) this.gone = true;
    return;
  }

  var p = g.player, d = this.d;
  var dx = (p.x + p.w / 2) - (this.x + this.w / 2);
  var dist = Math.abs(dx), vdist = Math.abs(p.y - this.y);

  if (this.type === 'yomul') return this.updateYomul(dt, w, g, dx, dist, vdist);

  if (dist < d.sight && vdist < 70 && !p.dead) this.alert = 4;

  // 깊이 추격 — 플레이어와 같은 깊이대로 파고든다
  var dz = p.z - this.z;
  if (this.alert > 0 && this.stun <= 0 && Math.abs(dz) > 0.05) {
    this.z = U.clamp(this.z + U.sign(dz) * 0.5 * dt, 0, 1);
  }

  if (this.stun <= 0 && this.state !== 'atk1' && this.state !== 'cast') {
    this.mv = null;
    if (this.alert > 0) {
      this.face = U.sign(dx) || this.face;
      if (d.ranged) {
        if (dist > d.range) {
          this.vx = U.lerp(this.vx, this.face * d.speed, 8 * dt);
          this.state = 'walk';
        } else if (dist < d.range * .38 && this.cd > 0) {
          // 너무 가까우면 뒤로 물러나 거리를 벌린다
          this.vx = U.lerp(this.vx, -this.face * d.speed * .9, 8 * dt);
          this.state = 'walk';
        } else {
          this.vx = U.lerp(this.vx, 0, 12 * dt);
          this.state = 'idle';
          if (this.cd <= 0) {
            var rm = (dist < d.range * .45 ? this.pickMove('close') : null) || this.pickMove('far') || 'shot';
            this.cd = this.nextCd();
            this.beginMove(rm);
          }
        }
      } else if (dist > d.range) {
        this.vx = U.lerp(this.vx, this.face * d.speed, 8 * dt);
        this.state = 'walk';
        if (this.cd <= 0 && dist < d.range + 190 && Math.abs(dz) < .3) {
          var gm = this.pickMove('gap');
          if (gm && Math.random() < .55) { this.cd = this.nextCd(); this.beginMove(gm); }
          else this.cd = .35;                       // 이번엔 쓰지 않고 잠시 뒤 다시 본다
        }
      } else {
        this.vx = U.lerp(this.vx, 0, 12 * dt);
        this.state = 'idle';
        if (this.cd <= 0) {
          this.cd = this.nextCd();
          this.beginMove(this.pickMove('close') || 'slash');
        }
      }
    } else {
      // 순찰
      if (Math.abs(this.x - this.homeX) > 44) this.face = U.sign(this.homeX - this.x);
      if (Math.random() < .006) this.face *= -1;
      this.vx = U.lerp(this.vx, this.face * d.speed * .35, 6 * dt);
      this.state = 'walk';
      if (Math.abs(this.vx) < 8) this.state = 'idle';
    }
  } else if (this.stun > 0) {
    this.state = 'hurt'; this.vx *= .9;
  }

  // 공격 실행
  if (this.mv && (this.state === 'atk1' || this.state === 'cast')) this.tickMove(dt, w, g, p);
  else if (this.state === 'atk1' || this.state === 'cast') this.state = 'idle';
  if (this.state === 'hurt' && this.t > .3 && this.stun <= 0) this.state = 'idle';

  this.vy += U.GRAV * dt;
  // 절벽 앞에서 멈춘다
  if (this.onGround && this.state === 'walk') {
    var ahead = this.x + (this.face > 0 ? this.w + 6 : -6);
    if (!w.solidAt(ahead, this.y + this.h + 4) && !w.platformAt(ahead, this.y + this.h + 4)) {
      this.vx = 0; this.face *= -1;
    }
  }
  w.move(this, dt);
  if (this.fell) this.gone = true;      // 구덩이에 빠진 적은 제거
  this.animate(dt);
};

U.Enemy.prototype.updateYomul = function (dt, w, g, dx, dist, vdist) {
  // 요물 — 부유하며 돌진 자폭
  var p = g.player;
  if (dist < 190 && !p.dead) this.alert = 5;
  if (this.alert > 0 && this.stun <= 0) {
    var dy = (p.y + 8) - (this.y + 8);
    var d = Math.hypot(dx, dy) || 1;
    this.vx = U.lerp(this.vx, dx / d * this.d.speed, 3 * dt);
    this.vy = U.lerp(this.vy, dy / d * this.d.speed, 3 * dt);
    this.face = U.sign(dx) || this.face;
    if (d < 20 && this.cd <= 0) {           // 자폭
      this.cd = 99;
      g.hits.push(new U.Hit({ x: this.x - 14, y: this.y - 14, w: 40, h: 40,
        dmg: this.d.dmg, kb: 200, dir: U.sign(dx), owner: 'enemy', life: .12 }));
      U.fx.spawn(this.x + 6, this.y + 6, 20, { col: '#3FBFA0', spd: 170, life: .5, grav: 0 });
      U.fx.bang('#3FBFA0', .07);
      U.audio.sfx('hit');
      this.hp = 0; this.kill();
      return;
    }
  } else {
    this.vy = Math.sin(this.t * 2) * 22; this.vx *= .95;
  }
  this.x += this.vx * dt; this.y += this.vy * dt;
  this.state = this.stun > 0 ? 'hurt' : 'idle';
  this.animate(dt);
};

U.Enemy.prototype.animate = function (dt) {
  var sp = { idle: 6, walk: 8, atk1: 12, cast: 8, hurt: 8, death: 8 }[this.state] || 8;
  this.ft += dt * sp;
  var a = this.spr.anims[this.state] || this.spr.anims.idle;
  this.frame = this.state === 'death' ? Math.min(a.frames - 1, this.ft) : this.ft % a.frames;
};

U.Enemy.prototype.draw = function (ctx, cx, cy) {
  if (!this.dead) U.drawShadow(ctx, this, cx, cy);
  var cy0 = cy, d = this.d;
  cy += this.z * U.DEPTH;
  var sc = U.zsc(this.z), D = U.DRAW * sc;
  var x = this.x + this.w / 2 - D / 2 - cx, y = this.y + this.h - D + 4 * U.S * sc - cy;
  if (this.frozen > 0) { ctx.save(); ctx.globalAlpha = .9; }
  var tc = U.TEAMCOL && U.TEAMCOL[d.sprite];
  if (tc && !this.dead) { ctx.save(); ctx.shadowColor = tc; ctx.shadowBlur = 6; }
  this.spr.draw(ctx, x, y, this.state, this.frame, this.face < 0, undefined, sc);
  if (tc && !this.dead) ctx.restore();
  if (this.frozen > 0) ctx.restore();
  if (d.shield && !this.shieldBroken && !this.dead) {          // 방패 — 수문군의 호랑이 둥근 방패
    var sk = (U.SHIELDSKIN && U.SHIELDSKIN[d.sprite]) || U.SHIELDSKIN.mob_shield;
    var scx = (this.face > 0 ? this.x + this.w + 1 : this.x - 1) - cx, scy = this.y + 14 - cy, R0 = 11;
    var flash = this.blockT > 0;
    ctx.save();
    ctx.fillStyle = '#17151b'; ctx.beginPath(); ctx.arc(scx, scy, R0 + 1, 0, 6.3); ctx.fill();
    for (var q = 0; q < 8; q++) {                                  // 오색 테두리
      ctx.fillStyle = flash ? '#ffffff' : sk.ring[q % sk.ring.length];
      ctx.beginPath(); ctx.moveTo(scx, scy); ctx.arc(scx, scy, R0, q * .785, (q + 1) * .785); ctx.closePath(); ctx.fill();
    }
    ctx.fillStyle = flash ? '#ffffff' : sk.face; ctx.beginPath(); ctx.arc(scx, scy, R0 - 3, 0, 6.3); ctx.fill();
    if (!flash) {                                                  // 호랑이 얼굴: 눈 · 코 · 입
      ctx.fillStyle = '#fff'; ctx.fillRect(scx - 5, scy - 4, 3, 2); ctx.fillRect(scx + 2, scy - 4, 3, 2);
      ctx.fillStyle = '#d02828'; ctx.fillRect(scx - 3, scy + 1, 6, 3);
      ctx.fillStyle = '#fff'; ctx.fillRect(scx - 3, scy + 1, 1, 1); ctx.fillRect(scx + 2, scy + 1, 1, 1);
      ctx.fillStyle = '#17151b'; ctx.fillRect(scx - 1, scy - 2, 2, 2);
    }
    ctx.restore();
  }
  if (this.mv && !this.dead && this.t < this.wind) {            // 공격 예고 — 머리 위 표식
    ctx.save();
    var k = this.t / this.wind;
    ctx.globalAlpha = .55 + Math.sin(this.t * 38) * .35;
    ctx.fillStyle = this.mvd.tele || '#ff5060';
    ctx.font = 'bold ' + Math.round(11 + k * 4) + 'px "Malgun Gothic"'; ctx.textAlign = 'center';
    ctx.fillText('!', this.x + this.w / 2 - cx, this.y - cy - 12);
    ctx.fillRect(this.x - cx, this.y + this.h - cy - 1, this.w * k, 2);   // 차오르는 예고선
    ctx.restore();
  }
  if (!this.dead && this.hp < this.hpMax) {        // 체력바
    var bw = 24, r = U.clamp(this.hp / this.hpMax, 0, 1);
    ctx.fillStyle = 'rgba(0,0,0,.6)';
    ctx.fillRect(this.x - cx - 3, this.y - cy - 9, bw, 3);
    ctx.fillStyle = '#c04858';
    ctx.fillRect(this.x - cx - 3, this.y - cy - 9, bw * r, 3);
    if (d.shield && !this.shieldBroken) {
      ctx.fillStyle = '#7fa8e0';
      ctx.fillRect(this.x - cx - 3, this.y - cy - 6, bw * U.clamp(this.shieldHp / d.shield, 0, 1), 1.5);
    }
  }
  if (d.title && !this.dead) {                       // 계급 표시
    ctx.save(); ctx.font = '7px "Malgun Gothic"'; ctx.textAlign = 'center';
    ctx.fillStyle = d.titleCol || '#e8d8a8';
    ctx.fillText(d.title, this.x + this.w / 2 - cx, this.y - cy - 14);
    ctx.restore();
  }
  if (this.frozen > 0) {                             // 얼음에 갇힘
    ctx.save(); ctx.fillStyle = 'rgba(160,225,255,.35)';
    ctx.fillRect(this.x - cx - 2, this.y - cy - 2, this.w + 4, this.h + 4);
    ctx.restore();
  }
};

// ───────────────────────────────────────────── 습득물
U.Pickup = function (type, x, y) {
  this.type = type; this.x = x; this.y = y; this.w = 12; this.h = 12;
  this.t = Math.random() * 6; this.taken = false;
  this.z = 0.1 + Math.random() * 0.8;      // 광물·약초도 깊이대에 흩어져 있다
};
U.Pickup.prototype.update = function (dt, g) {
  this.t += dt;
  if (this.taken) return;
  var p = g.player;
  if (U.aabb({ x: this.x - 4, y: this.y - 6, w: 20, h: 24 }, p) && U.zHit(this, p, .34)) {
    if (this.type === 'spring') {
      if (g.save.magi > 0) {
        g.save.magi = Math.max(0, g.save.magi - 22 * dt);
        U.audio.setMagi(g.save.magi);
        if (Math.random() < .2) U.fx.spawn(this.x + 6, this.y, 1, { col: '#bfe8ff', spd: 30, life: .6, grav: -20 });
      }
      return;
    }
    this.taken = true;
    if (this.type === 'ore') {
      var kinds = ['철', '강철', '운철'];
      var k = g.save.chapter >= 3 ? U.pickRnd(kinds) : (Math.random() < .75 ? '철' : '강철');
      g.save.ore[k] = (g.save.ore[k] || 0) + 1;
      U.audio.sfx('ore'); U.fx.text(this.x + 6, this.y - 4, k + ' +1', '#a8d8f0');
    } else if (this.type === 'herb') {
      var heal = 30 * (g.save.magi >= 30 ? .75 : 1);
      g.save.hp = Math.min(g.save.hpMax, g.save.hp + heal);
      U.audio.sfx('ok'); U.fx.text(this.x + 6, this.y - 4, '+' + Math.round(heal), '#90e090');
      g.player.cure();
    }
  }
};
U.Pickup.prototype.draw = function (ctx, cx, cy) {
  if (this.taken) return;
  cy += this.z * U.DEPTH;
  var x = this.x - cx, y = this.y - cy + Math.sin(this.t * 2) * 2;
  ctx.save();
  ctx.scale(1, 1);
  // 바닥 자국 — 어느 깊이에 놓였는지 보이게
  ctx.fillStyle = 'rgba(0,0,0,.28)';
  ctx.beginPath(); ctx.ellipse(x + 4, this.y + 12 - cy, 6 * U.zsc(this.z), 2.4, 0, 0, 6.3); ctx.fill();
  if (this.type === 'ore') {
    ctx.fillStyle = '#7a8a9a'; ctx.fillRect(x, y, 9, 8);
    ctx.fillStyle = '#aebcc8'; ctx.fillRect(x + 1, y + 1, 4, 3);
    ctx.fillStyle = '#4a5a6a'; ctx.fillRect(x, y + 6, 9, 2);
  } else if (this.type === 'herb') {
    ctx.fillStyle = '#3a7a4a'; ctx.fillRect(x + 3, y + 2, 2, 7);
    ctx.fillStyle = '#7ad07a';
    ctx.beginPath(); ctx.arc(x + 4, y + 2, 3.5, 0, 6.3); ctx.fill();
  } else if (this.type === 'spring') {
    var g2 = ctx.createRadialGradient(x + 8, y + 10, 2, x + 8, y + 10, 26);
    g2.addColorStop(0, 'rgba(190,230,255,.55)'); g2.addColorStop(1, 'rgba(190,230,255,0)');
    ctx.fillStyle = g2; ctx.fillRect(x - 20, y - 14, 56, 48);
    ctx.fillStyle = 'rgba(160,210,240,.8)';
    ctx.fillRect(x - 6, y + 12, 28, 4);
    ctx.fillStyle = '#dff2ff'; ctx.font = '7px "Malgun Gothic"'; ctx.textAlign = 'center';
    ctx.fillText('정화천', x + 8, y + 6);
  }
  ctx.restore();
};

U.pickRnd = function (a) { return a[Math.floor(Math.random() * a.length)]; };
