/* 우치 인 더 다크니스 — 보스
   최무영(그림자 분리) · 수일의 잔영 · 설란(부적 탄막) · 김수일(3페이즈) */

U.Boss = function (g, kind, x, y) {
  var d = U.BOSSES[kind];
  this.g = g; this.kind = kind; this.d = d;
  this.spr = U.sprites[d.sprite];
  this.x = x; this.y = y; this.w = d.w * U.S; this.h = d.h * U.S;
  this.vx = 0; this.vy = 0; this.face = -1;
  this.hpMax = d.hp * (1 + (g.save.difficulty - 1) * 0.25);
  this.hp = this.hpMax;
  this.state = 'idle'; this.t = 0; this.frame = 0; this.ft = 0;
  this.act = null; this.actT = 0; this.cd = 1.4; this.stun = 0;
  this.phase = 1; this.dead = false; this.invuln = 0;
  this.rng = new U.RNG(kind.length * 3733 + 7);
  this.isBoss = true;
  this.shadow = null;
  this.z = 0.45;
};

U.Boss.prototype.hurt = function (dmg, dir) {
  if (this.dead || this.invuln > 0) return;
  // 최무영: 그림자가 살아 있는 동안 본체 피해 반감
  if (this.kind === 'mooyoung' && this.shadow && !this.shadow.dead) {
    dmg *= .7;
    U.fx.text(this.x + 6, this.y - 14, '반감', '#3FBFA0');
  }
  this.hp -= dmg;
  this.stun = Math.min(.18, .10 + dmg * .002);
  U.audio.sfx('hit'); U.fx.stop(.06); U.camera.kick(3);
  if ((this.voiceCd || 0) <= 0) {
    this.voiceCd = .55;
    U.audio.sfx(this.kind === 'seolran' ? 'scream_f' : 'scream');
  }
  U.fx.spawn(this.x + this.w / 2, this.y + 12, 6,
    { col: '#c04858', spd: 110, life: .3, ang: dir > 0 ? 0 : Math.PI, spread: 2 });
  U.fx.text(this.x + 6, this.y - 6, '' + Math.round(dmg), '#ffd070');

  var r = this.hp / this.hpMax;
  if (this.kind === 'suil') {
    if (this.phase === 1 && r <= .66) this.toPhase(2);
    else if (this.phase === 2 && r <= .30) this.toPhase(3);
  } else if (this.phase === 1 && r <= .5) {
    this.phase = 2; this.cd = .6;
    U.fx.bang('#6B2D5C', .12); U.audio.sfx('boss'); U.camera.kick(6);
  }
  if (this.hp <= 0) this.kill();
};

U.Boss.prototype.toPhase = function (p) {
  this.phase = p; this.invuln = 1.2; this.act = null; this.cd = 1.0;
  this.state = 'idle'; this.vx = 0;
  U.camera.kick(8); U.fx.bang(p === 3 ? '#dfe8ff' : '#6B2D5C', .22);
  U.audio.sfx('boss');
  if (p === 2) {
    U.fx.spawn(this.x + 7, this.y + 14, 34, { col: '#6B2D5C', spd: 200, life: .8, grav: 0 });
    this.g.say('', '', '수일이 마기를 끌어올린다.');
  }
  if (p === 3) {
    U.fx.spawn(this.x + 7, this.y + 14, 40, { col: '#dfe8ff', spd: 180, life: 1.0, grav: 0 });
    U.audio.play('boss3');
    this.g.startDialogue('ch4_phase3');
  }
};

U.Boss.prototype.kill = function () {
  this.dead = true; this.state = 'death'; this.t = 0; this.ft = 0;
  this.vx = 0;
  if (this.shadow) this.shadow.dead = true;
  U.audio.sfx('die');
  U.audio.sfx(this.kind === 'seolran' ? 'scream_f' : 'scream_die'); U.camera.kick(7); U.fx.bang('#fff', .2);
  U.fx.spawn(this.x + 7, this.y + 14, 30, { col: '#2a2030', spd: 150, life: 1.1, grav: 40 });
  this.g.onBossDead(this);
};

// ─────────────────────────────── 행동 선택
U.Boss.prototype.choose = function (dist, dx) {
  var r = this.rng, P = this.phase;
  var opts;
  switch (this.kind) {
    case 'mooyoung':
      opts = ['slam', 'curse'];
      if (dist > 70) opts.push('dashcut');
      if (P >= 2 && (!this.shadow || this.shadow.dead)) opts.push('summon', 'summon');
      break;
    case 'shade':
      opts = dist > 60 ? ['dashcut', 'dashcut', 'leap'] : ['combo', 'combo', 'leap'];
      break;
    case 'seolran':
      opts = ['barrage', 'barrage', 'bell', 'blink'];
      if (P >= 2) opts.push('storm');
      break;
    case 'suil':
      if (P === 1) opts = dist > 60 ? ['dashcut', 'leap'] : ['combo', 'combo', 'dashcut'];
      else if (P === 2) opts = ['magicut', 'magicut', 'storm', 'dashcut', 'leap'];
      else opts = dist > 60 ? ['dashcut'] : ['combo', 'leap'];
      break;
  }
  return r.pick(opts);
};

U.Boss.prototype.start = function (name) {
  this.act = name; this.actT = 0; this.fired = 0;
  var p = this.g.player;
  this.face = U.sign((p.x + 6) - (this.x + this.w / 2)) || this.face;
  switch (name) {
    case 'slam': this.state = 'atk3'; this.dur = .95; break;
    case 'curse': this.state = 'cast'; this.dur = .90; break;
    case 'dashcut': this.state = 'dash'; this.dur = .70; break;
    case 'combo': this.state = 'atk1'; this.dur = 1.05; break;
    case 'leap': this.state = 'jump'; this.dur = .95;
      this.vy = -360; this.vx = this.face * 150; break;
    case 'summon': this.state = 'cast'; this.dur = 1.0; break;
    case 'barrage': this.state = 'cast'; this.dur = 1.30; break;
    case 'storm': this.state = 'cast'; this.dur = 1.60; break;
    case 'bell': this.state = 'cast'; this.dur = 1.05; break;
    case 'blink': this.state = 'cast'; this.dur = .55; break;
    case 'magicut': this.state = 'atk3'; this.dur = 1.05; break;
  }
  this.t = 0; this.ft = 0;
};

U.Boss.prototype.swing = function (reach, dmg, h, kb) {
  reach *= U.S;
  this.g.hits.push(new U.Hit({
    x: this.face > 0 ? this.x + this.w : this.x - reach,
    y: this.y + 2, w: reach, h: (h || 24) * U.S,
    dmg: dmg, kb: kb || 150, dir: this.face, owner: 'enemy', life: .11, z: this.z, ztol: .42
  }));
  U.audio.sfx('slash2');
  U.fx.slash(this.x + this.w / 2 + this.face * 22, this.y + this.h * .45, this.face,
    this.phase >= 2 && this.kind === 'suil' ? 'rgba(210,110,230,.95)' : 'rgba(255,175,175,.9)', 1.35);
};

U.Boss.prototype.shoot = function (kind, ang, spd, dmg) {
  var a = new U.Arrow(this.x + 7, this.y + 12, Math.cos(ang) * spd, Math.sin(ang) * spd,
    dmg, 'enemy', kind, this.z);
  if (kind === 'talis' && this.g.save.magi >= 50) a.homing = true;
  this.g.projectiles.push(a);
};

U.Boss.prototype.update = function (dt, w, g) {
  this.t += dt; this.actT += dt;
  if (this.stun > 0) this.stun -= dt;
  if (this.cd > 0) this.cd -= dt;
  if (this.invuln > 0) this.invuln -= dt;
  if (this.voiceCd > 0) this.voiceCd -= dt;

  if (this.dead) {
    this.vx *= .86; this.vy += U.GRAV * dt; w.move(this, dt);
    this.animate(dt); return;
  }

  var p = g.player;
  var dx = (p.x + 6) - (this.x + this.w / 2), dist = Math.abs(dx);
  var speedMul = this.kind === 'suil' ? [1, 1.0, 1.15, 0.9][this.phase] : 1;

  // 깊이 추격 — 보스는 느리게 따라붙는다(깊이로 완전히 도망칠 수는 없되, 회피 여지는 남긴다)
  var bdz = p.z - this.z;
  if (!this.act && this.stun <= 0 && Math.abs(bdz) > 0.05)
    this.z = U.clamp(this.z + U.sign(bdz) * 0.42 * speedMul * dt, 0, 1);

  if (!this.act && this.cd <= 0 && !g.dialogue) this.start(this.choose(dist, dx));

  if (this.act) {
    var A = this.act, at = this.actT;
    switch (A) {
      case 'slam':
        if (at > .48 && !this.fired) {
          this.fired = 1;
          this.swing(40, 14, 30, 190);
          U.camera.kick(5);
          // 지면 충격파
          for (var s = 0; s < 2; s++) {
            this.g.projectiles.push(new U.Arrow(this.x + 7, w.groundY(this.x) - 8,
              (s ? 1 : -1) * 170, 0, 9, 'enemy', 'curse'));
          }
          U.fx.spawn(this.x + 7, this.y + this.h, 16, { col: '#4a3a52', spd: 130, life: .5 });
        }
        break;
      case 'curse':
        if (at > .45 && this.fired < 3) {
          this.fired++;
          var base = Math.atan2((p.y + 10) - (this.y + 12), (p.x + 6) - (this.x + 7));
          this.shoot('curse', base + (this.fired - 2) * .28, 165, 8);
          U.audio.sfx('talis');
          this.actT += .12;
        }
        break;
      case 'dashcut':
        if (at < .30) { this.vx *= .8; }
        else if (at < .55) {
          this.vx = this.face * 340 * speedMul;
          if (!this.fired) { this.fired = 1; U.audio.sfx('dash'); }
          this.swingTick = (this.swingTick || 0) + dt;
          if (this.swingTick > .09) {
            this.swingTick = 0;
            this.g.hits.push(new U.Hit({ z: this.z, ztol: .5, x: this.x - 6, y: this.y, w: this.w + 12, h: this.h,
              dmg: 10, kb: 170, dir: this.face, owner: 'enemy', life: .07 }));
          }
        } else this.vx *= .84;
        break;
      case 'combo':
        if (at > .28 && this.fired < 1) { this.fired = 1; this.state = 'atk1'; this.swing(30, 9, 22, 120); }
        if (at > .58 && this.fired < 2) { this.fired = 2; this.state = 'atk2'; this.t = 0; this.ft = 0; this.swing(30, 10, 22, 130); }
        if (at > .86 && this.fired < 3) { this.fired = 3; this.state = 'atk3'; this.t = 0; this.ft = 0; this.swing(38, 16, 26, 230); }
        this.vx += this.face * 60 * dt;
        break;
      case 'leap':
        if (this.onGround && at > .35 && !this.fired) {
          this.fired = 1;
          this.swing(46, 13, 34, 200);
          U.camera.kick(5); U.audio.sfx('hit');
          U.fx.spawn(this.x + 7, this.y + this.h, 14, { col: '#6a5a72', spd: 140, life: .45 });
        }
        break;
      case 'summon':
        if (at > .55 && !this.fired) {
          this.fired = 1;
          this.shadow = new U.Shadow(g, this, this.x + this.face * -30, this.y);
          g.enemies.push(this.shadow);
          U.audio.sfx('magi'); U.fx.bang('#3FBFA0', .1);
          g.say('최무영', 'mooyoung', '그림자는 둘이다.');
        }
        break;
      case 'barrage':
        if (at > .40 && this.fired < 6) {
          this.fired++;
          var a2 = Math.atan2((p.y + 10) - (this.y + 12), (p.x + 6) - (this.x + 7));
          this.shoot('talis', a2 + (Math.random() - .5) * .5, 190, 8);
          U.audio.sfx('talis');
          this.actT += .10;
        }
        break;
      case 'storm':
        if (at > .35 && this.fired < 14) {
          this.fired++;
          this.shoot(this.kind === 'suil' ? 'curse' : 'talis',
            (this.fired / 14) * Math.PI * 2, 150, 7);
          this.actT += .045;
          if (this.fired % 4 === 0) U.audio.sfx('bell');
        }
        break;
      case 'bell':
        if (at > .50 && !this.fired) {
          this.fired = 1;
          U.audio.sfx('bell'); U.camera.kick(4); U.fx.bang('#C9A227', .1);
          this.g.hits.push(new U.Hit({ z: this.z, ztol: .99, x: this.x - 58, y: this.y - 30, w: 130, h: 80,
            dmg: 12, kb: 200, dir: U.sign(dx), owner: 'enemy', life: .14 }));
          U.fx.spawn(this.x + 7, this.y + 12, 24, { col: '#C9A227', spd: 200, life: .6, grav: 0 });
        }
        break;
      case 'blink':
        if (at > .25 && !this.fired) {
          this.fired = 1;
          var nx = p.x + (Math.random() < .5 ? -64 : 64);
          this.x = U.clamp(nx, 24, w.w - 40);
          this.y = w.groundY(this.x) - this.h - 2;
          U.fx.spawn(this.x + 7, this.y + 12, 12, { col: '#6B2D5C', spd: 120, life: .4 });
          U.audio.sfx('talis');
        }
        break;
      case 'magicut':
        if (at > .42 && !this.fired) {
          this.fired = 1;
          this.swing(52, 18, 34, 240);
          U.camera.kick(6); U.audio.sfx('magi');
          for (var q = -1; q <= 1; q++)
            this.shoot('curse', (this.face > 0 ? 0 : Math.PI) + q * .26, 210, 8);
        }
        break;
    }
    if (this.actT > this.dur) { this.act = null; this.fired = 0; this.cd = this.restCd(); }
  } else {
    // 접근 / 거리 유지
    if (this.kind === 'seolran') {
      this.vx = U.lerp(this.vx, dist < 70 ? -U.sign(dx) * 60 : U.sign(dx) * 30, 3 * dt);
    } else {
      this.face = U.sign(dx) || this.face;
      this.vx = U.lerp(this.vx, dist > 40 ? this.face * 90 * speedMul : 0, 5 * dt);
    }
    this.state = Math.abs(this.vx) > 20 ? 'walk' : 'idle';
  }

  this.vy += U.GRAV * dt;
  w.move(this, dt);
  // 보스가 월드 밖으로 떨어지면 아레나로 되돌린다 (보스는 죽거나 사라지면 안 된다)
  if (this.fell || this.y > w.h) {
    this.fell = false;
    var sx2 = U.clamp(p.x + (p.x > w.w / 2 ? -70 : 70), 40, w.w - 60);
    this.x = sx2; this.y = w.groundY(sx2) - this.h - 4;
    this.vx = 0; this.vy = 0; this.act = null; this.cd = 1.0;
  }
  this.animate(dt);
};

U.Boss.prototype.restCd = function () {
  var base = { mooyoung: 1.55, shade: 1.05, seolran: 1.30, suil: 1.10 }[this.kind] || 1;
  if (this.kind === 'suil') base *= [1, 1.0, .85, 1.05][this.phase];
  else if (this.phase >= 2) base *= .85;
  return base * (0.75 + this.rng.next() * .6) / this.g.save.difficulty;
};

U.Boss.prototype.animate = function (dt) {
  var sp = { idle: 5, walk: 7, atk1: 11, atk2: 11, atk3: 9, cast: 7, dash: 14, jump: 5, hurt: 8, death: 7 }[this.state] || 7;
  this.ft += dt * sp;
  var a = this.spr.anims[this.state] || this.spr.anims.idle;
  this.frame = this.state === 'death' ? Math.min(a.frames - 1, this.ft) : this.ft % a.frames;
};

U.Boss.prototype.draw = function (ctx, cx, cy) {
  if (!this.dead) U.drawShadow(ctx, this, cx, cy);
  cy += this.z * U.DEPTH;
  var zs = U.zsc(this.z), DD = U.DRAW * zs;
  var x = this.x + this.w / 2 - DD / 2 - cx, y = this.y + this.h - DD + 4 * U.S * zs - cy;
  // 예비 동작 경고
  if (this.act && this.fired === 0 && this.actT > .1) {
    ctx.save(); ctx.globalAlpha = .35 + Math.sin(this.actT * 34) * .25;
    ctx.fillStyle = this.phase >= 2 ? '#c060d0' : '#ff5060';
    ctx.fillRect(x + 14, y - 4, 20, 2); ctx.restore();
  }
  if (this.invuln > 0) { ctx.save(); ctx.globalAlpha = .5 + Math.sin(this.t * 40) * .3; }
  this.spr.draw(ctx, x, y, this.state, this.frame, this.face < 0, undefined, zs);
  if (this.invuln > 0) ctx.restore();
  // 수일 2페이즈 — 마기 아우라
  if (this.kind === 'suil' && this.phase === 2) {
    ctx.save(); ctx.globalAlpha = .3 + Math.sin(this.t * 6) * .12;
    ctx.fillStyle = '#6B2D5C';
    ctx.beginPath(); ctx.arc(x + U.DRAW / 2, y + U.DRAW * .62, 28, 0, 6.3); ctx.fill(); ctx.restore();
  }
};

// ─────────────────────────────── 최무영의 그림자
U.Shadow = function (g, owner, x, y) {
  this.g = g; this.owner = owner;
  this.spr = U.sprites.mooyoung;
  this.d = { exp: 30 };
  this.x = x; this.y = y; this.w = 13 * U.S; this.h = 27 * U.S;
  this.vx = 0; this.vy = 0; this.face = 1;
  this.hp = 45; this.hpMax = 45;
  this.state = 'idle'; this.t = 0; this.frame = 0; this.ft = 0;
  this.cd = .8; this.stun = 0; this.dead = false; this.isShadow = true;
  this.z = owner ? owner.z : 0.45;
};
U.Shadow.prototype.hurt = function (dmg, dir, stun) {
  if (this.dead) return;
  this.hp -= dmg; this.stun = stun || .2;
  this.vx = dir * 130; this.state = 'hurt'; this.t = 0;
  U.audio.sfx('hit'); U.fx.stop(.04);
  U.fx.spawn(this.x + 6, this.y + 10, 6, { col: '#3FBFA0', spd: 100, life: .3 });
  U.fx.text(this.x + 6, this.y - 6, '' + Math.round(dmg), '#8fe8d0');
  if (this.hp <= 0) {
    this.dead = true; this.state = 'death'; this.t = 0; this.ft = 0;
    U.fx.spawn(this.x + 6, this.y + 12, 18, { col: '#3FBFA0', spd: 140, life: .7, grav: 20 });
    U.fx.text(this.x + 6, this.y - 16, '그림자 소멸', '#3FBFA0');
    this.g.onKill(this);
  }
};
U.Shadow.prototype.update = function (dt, w, g) {
  this.t += dt;
  if (this.stun > 0) this.stun -= dt;
  if (this.cd > 0) this.cd -= dt;
  if (this.dead) { this.vy += U.GRAV * dt; this.vx *= .9; w.move(this, dt); this.animate(dt);
    if (this.t > 1.2) this.gone = true; return; }
  var p = g.player, dx = (p.x + 6) - (this.x + 6), dist = Math.abs(dx);
  if (this.stun <= 0) {
    this.face = U.sign(dx) || this.face;
    var sdz = p.z - this.z;
    if (Math.abs(sdz) > 0.05) this.z = U.clamp(this.z + U.sign(sdz) * 0.5 * dt, 0, 1);
    if (dist > 30) { this.vx = U.lerp(this.vx, this.face * 130, 6 * dt); this.state = 'walk'; }
    else {
      this.vx *= .85;
      if (this.cd <= 0) {
        this.cd = 1.1; this.state = 'atk1'; this.t = 0; this.ft = 0; this.attacked = false;
      } else if (this.state !== 'atk1') this.state = 'idle';
    }
  }
  if (this.state === 'atk1' && !this.attacked && this.t > .28) {
    this.attacked = true;
    g.hits.push(new U.Hit({ x: this.face > 0 ? this.x + this.w : this.x - 26 * U.S,
      y: this.y + 3, w: 26 * U.S, h: 22 * U.S, dmg: 8, kb: 130, dir: this.face, owner: 'enemy', life: .1, z: this.z }));
    U.audio.sfx('slash1');
  }
  if (this.state === 'atk1' && this.t > .6) this.state = 'idle';
  if (this.state === 'hurt' && this.t > .3) this.state = 'idle';
  this.vy += U.GRAV * dt;
  w.move(this, dt);
  this.animate(dt);
};
U.Shadow.prototype.animate = U.Enemy.prototype.animate;
U.Shadow.prototype.draw = function (ctx, cx, cy) {
  U.drawShadow(ctx, this, cx, cy);
  cy += this.z * U.DEPTH;
  var zs = U.zsc(this.z), DD = U.DRAW * zs;
  var x = this.x + this.w / 2 - DD / 2 - cx, y = this.y + this.h - DD + 4 * U.S * zs - cy;
  ctx.save();
  ctx.globalAlpha = .85;
  if (ctx.filter !== undefined) ctx.filter = 'brightness(0.2) saturate(0)';
  this.spr.draw(ctx, x, y, this.state, this.frame, this.face < 0, undefined, zs);
  ctx.filter = 'none';
  ctx.restore();
  // 요녹 눈
  ctx.fillStyle = '#3FBFA0';
  ctx.fillRect(x + (this.face < 0 ? 30 : 40), y + 26, 3, 3);
  if (this.hp < this.hpMax) {
    ctx.fillStyle = 'rgba(0,0,0,.6)'; ctx.fillRect(this.x - cx - 3, this.y - cy - 9, 24, 3);
    ctx.fillStyle = '#3FBFA0';
    ctx.fillRect(this.x - cx - 3, this.y - cy - 9, 24 * U.clamp(this.hp / this.hpMax, 0, 1), 3);
  }
};
