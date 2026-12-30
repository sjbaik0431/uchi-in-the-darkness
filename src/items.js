/* items.js — 아이템(물약)·MP·푸른 검기
   · 초록 물약 = 체력 회복, 파란 물약 = MP 회복. 장을 시작할 때 맵 곳곳에 무작위로 놓이고, 적이 가끔 떨어뜨린다.
   · MP 는 새 자원(최대 100, 천천히 차오름). 푸른 검기 [S] 가 MP 를 쓴다. (마기와는 별개)
   · 푸른 검기: 적을 뚫고 날아가는 검기. 날아오는 적 투사체도 베어 없앤다. */
(function () {
  var G = U.Game.prototype, P = U.Player.prototype, PK = U.Pickup.prototype;
  var MP_MAX = 100, QI_COST = 12, QI_CD = .4, RAIN_DELAY = 2, RAIN_LEN = 3, RAIN_TOTAL = 5;
  U.MP_MAX = MP_MAX; U.QI_COST = QI_COST;

  /* ───────── MP 저장 항목 ───────── */
  function ensureMp(s) { if (s.mpMax === undefined) s.mpMax = MP_MAX; if (s.mp === undefined) s.mp = s.mpMax; }
  var ns = U.newSave;
  U.newSave = function () { var s = ns.apply(this, arguments); ensureMp(s); return s; };

  /* ───────── 물약 ───────── */
  var POTION = {
    hp: { name: '초록 물약', col: '#58e07a', dk: '#1f7a3a', glow: 'rgba(110,255,150,.55)', val: 40 },
    mp: { name: '파란 물약', col: '#5aa8ff', dk: '#1f4aa0', glow: 'rgba(120,180,255,.6)', val: 45 }
  };
  U.POTION = POTION;

  var pkUpd = PK.update, pkDraw = PK.draw;
  PK.update = function (dt, g) {
    var pt = POTION[this.type === 'potion_hp' ? 'hp' : this.type === 'potion_mp' ? 'mp' : ''];
    if (!pt) return pkUpd.apply(this, arguments);
    this.t += dt;
    if (this.taken) return;
    if (this.life !== undefined) { this.life -= dt; if (this.life <= 0) { this.taken = true; return; } }   // 적이 떨군 물약은 오래 두면 사라진다
    var p = g.player;
    if (p.dead) return;
    if (U.aabb({ x: this.x - 6, y: this.y - 8, w: 24, h: 28 }, p) && U.zHit(this, p, .5)) {
      this.taken = true;
      var s = g.save; ensureMp(s);
      if (this.type === 'potion_hp') {
        var before = s.hp; s.hp = Math.min(s.hpMax, s.hp + pt.val);
        U.fx.text(this.x + 6, this.y - 6, '체력 +' + Math.round(s.hp - before), pt.col);
      } else {
        var b2 = s.mp; s.mp = Math.min(s.mpMax, s.mp + pt.val);
        U.fx.text(this.x + 6, this.y - 6, 'MP +' + Math.round(s.mp - b2), pt.col);
      }
      U.audio.sfx('ok');
      U.fx.ring(this.x + 6, this.y + 4, { z: this.z, r0: 3, r1: 26, life: .35, col: pt.col, lw: 2 });
      U.fx.spawn(this.x + 6, this.y + 4, 12, { col: pt.col, spd: 90, life: .5, grav: -30, z: this.z });
      U.fx.halo(this.x + 6, this.y + 4, { r: 30, col: pt.col, life: .3, z: this.z, a: .7 });
    }
  };
  PK.draw = function (ctx, cx, cy) {
    var pt = POTION[this.type === 'potion_hp' ? 'hp' : this.type === 'potion_mp' ? 'mp' : ''];
    if (!pt) return pkDraw.apply(this, arguments);
    if (this.taken) return;
    var blink = this.life !== undefined && this.life < 3 && Math.floor(this.t * 8) % 2;
    if (blink) return;
    cy += this.z * U.DEPTH;
    var x = this.x - cx, y = this.y - cy + Math.sin(this.t * 2.4) * 2, sc = U.zsc(this.z);
    ctx.save();
    ctx.fillStyle = 'rgba(0,0,0,.28)';
    ctx.beginPath(); ctx.ellipse(x + 5, this.y + 12 - cy, 6 * sc, 2.4, 0, 0, 6.3); ctx.fill();
    // 후광
    var gl = ctx.createRadialGradient(x + 5, y + 6, 1, x + 5, y + 6, 15);
    gl.addColorStop(0, pt.glow); gl.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.globalAlpha = .65 + .25 * Math.sin(this.t * 4); ctx.fillStyle = gl; ctx.fillRect(x - 10, y - 9, 30, 30); ctx.globalAlpha = 1;
    // 병 — 목·마개·몸통·액체·반사
    ctx.fillStyle = '#d8c8a8'; ctx.fillRect(x + 3, y - 1, 4, 2);                 // 마개
    ctx.fillStyle = 'rgba(220,235,245,.9)'; ctx.fillRect(x + 3.5, y + 1, 3, 3);    // 목
    ctx.fillStyle = 'rgba(210,230,245,.85)';
    ctx.beginPath(); ctx.arc(x + 5, y + 8, 5.2, 0, 6.3); ctx.fill();               // 몸통
    ctx.fillStyle = pt.dk; ctx.beginPath(); ctx.arc(x + 5, y + 8.6, 4.2, 0, 6.3); ctx.fill();
    ctx.fillStyle = pt.col; ctx.beginPath(); ctx.arc(x + 5, y + 8.2, 4.2, Math.PI * .1, Math.PI * .9 + Math.PI * .9); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.85)'; ctx.fillRect(x + 2.6, y + 5.5, 1.6, 2.6);   // 반사
    ctx.restore();
  };

  /* ───────── 맵 곳곳에 무작위 배치 ───────── */
  var load = G.loadChapter;
  G.loadChapter = function (n) {
    var r = load.apply(this, arguments);
    ensureMp(this.save);
    var w = this.world, tw = w.tw, T = U.TILE, placed = 0, tries = 0;
    var want = 8 + Math.floor(tw / 50);            // 장 길이에 비례 — 보통 10~14개
    var bx = this.bossSpawn ? this.bossSpawn.x / T : tw;
    while (placed < want && tries++ < want * 30) {
      var x = Math.floor(14 + Math.random() * (Math.min(tw - 14, bx - 6) - 14));
      if (x < 14 || !w.hasGround[x - 1] || !w.hasGround[x] || !w.hasGround[x + 1]) continue;
      var px = x * T + Math.random() * T, py = w.groundY(px) - 18;
      // 이웃한 물약과 너무 붙지 않게
      var near = false;
      for (var i = 0; i < this.pickups.length; i++) { var q = this.pickups[i]; if (q.type.indexOf('potion') === 0 && Math.abs(q.x - px) < 80) { near = true; break; } }
      if (near) continue;
      this.pickups.push(new U.Pickup(Math.random() < .58 ? 'potion_hp' : 'potion_mp', px, py));
      placed++;
    }
    return r;
  };

  /* 적이 떨어뜨리는 물약 */
  var kill = G.onKill;
  G.onKill = function (e) {
    var r = kill.apply(this, arguments);
    var chance = e.isBoss ? 1 : .09, hp = this.save.hp / this.save.hpMax, mp = this.save.mp / (this.save.mpMax || MP_MAX);
    if (Math.random() < chance) {
      var type = (hp < mp ? 'potion_hp' : 'potion_mp');           // 더 모자란 쪽을 준다
      if (Math.random() < .3) type = type === 'potion_hp' ? 'potion_mp' : 'potion_hp';
      var pk = new U.Pickup(type, e.x + 2, e.y + 6); pk.z = e.z || 0; pk.life = 14;
      this.pickups.push(pk);
      U.fx.spawn(e.x + 6, e.y + 8, 6, { col: POTION[type === 'potion_hp' ? 'hp' : 'mp'].col, spd: 80, life: .4, z: e.z });
    }
    return r;
  };

  /* ───────── MP 자연 회복 + HUD ───────── */
  var upd = G.update;
  G.update = function (dt) {
    var r = upd.apply(this, arguments);
    var s = this.save; ensureMp(s);
    if (!this.paused && !this.player.dead && s.mp < s.mpMax) s.mp = Math.min(s.mpMax, s.mp + 1.8 * dt);
    return r;
  };
  var hud = G.drawHUD;
  G.drawHUD = function (ctx) {
    var r = hud.apply(this, arguments), s = this.save; ensureMp(s);
    var bw = 108, k = U.clamp(s.mp / s.mpMax, 0, 1);
    ctx.save();
    ctx.fillStyle = 'rgba(0,0,0,.55)'; ctx.fillRect(8, 47, bw + 2, 6);
    ctx.fillStyle = '#2f6fd8'; ctx.fillRect(9, 48, bw * k, 4);
    ctx.fillStyle = 'rgba(255,255,255,.3)'; ctx.fillRect(9, 48, bw * k, 1);
    ctx.fillStyle = '#9ec4ff'; ctx.font = '7px "Malgun Gothic"'; ctx.textAlign = 'left';
    ctx.fillText("MP " + Math.round(s.mp), 122, 53);
    ctx.restore();
    return r;
  };

  /* ───────── 푸른 검기 ───────── */
  U.QiWave = function (x, y, dir, z, dmg, big) {
    this.x = x; this.y = y; this.w = 28; this.h = 22; this.dir = dir; this.vx = dir * 430; this.vy = 0;
    this.z = z || 0; this.dmg = dmg; this.life = .95; this.dead = false; this.hitList = []; this.t = 0; this.big = !!big;
    this.owner = 'player'; this.kind = 'qi';
  };
  U.QiWave.prototype.update = function (dt, w, g) {
    this.t += dt; this.life -= dt;
    this.x += this.vx * dt;
    if (this.life <= 0) this.dead = true;
    var cx = this.x + this.w / 2, cy = this.y + this.h / 2;
    if (this.x < 0 || this.x > w.w) { this.dead = true; return; }      // 검기는 지형을 통과한다
    // 꼬리 불티
    U.fx.spawn(cx - this.dir * 8, cy + (Math.random() - .5) * 14, 1, { col: Math.random() < .5 ? '#9fd8ff' : '#ffffff', spd: 40, life: .28, z: this.z });
    var box = { x: this.x, y: this.y - 4, w: this.w, h: this.h + 8 }, i, e;
    for (i = 0; i < g.enemies.length; i++) {
      e = g.enemies[i];
      if (e.dead || this.hitList.indexOf(e) >= 0) continue;
      if (U.aabb(box, e) && U.zHit(this, e, .5)) {
        this.hitList.push(e);                                    // 관통 — 한 번 맞힌 적은 다시 맞히지 않는다
        e.hurt(this.dmg, this.dir, .12);
        U.fx.ring(e.x + e.w / 2, e.y + e.h * .45, { z: this.z, r0: 3, r1: 20, life: .22, col: '#bfe4ff', lw: 2 });
        U.fx.spawn(e.x + e.w / 2, e.y + e.h * .45, 7, { col: '#bfe4ff', spd: 130, life: .3, z: this.z });
        U.camera.kick(1.5);
      }
    }
    for (i = 0; i < g.projectiles.length; i++) {                  // 날아오는 적 투사체를 벤다
      var pr = g.projectiles[i];
      if (pr === this || pr.dead || pr.owner === 'player' || pr.kind === 'qi') continue;
      if (U.aabb(box, { x: pr.x - 4, y: pr.y - 4, w: 8, h: 8 }) && U.zHit(this, pr, .6)) {
        pr.dead = true; U.fx.spawn(pr.x, pr.y, 6, { col: '#bfe4ff', spd: 90, life: .25, z: this.z });
      }
    }
  };
  U.QiWave.prototype.draw = function (ctx, cx, cy) {
    cy += this.z * U.DEPTH;
    var x = this.x - cx + this.w / 2, y = this.y - cy + this.h / 2, d = this.dir, sc = U.zsc(this.z) * (this.big ? 1.2 : 1);
    var fade = Math.min(1, this.life * 4), pulse = .85 + .15 * Math.sin(this.t * 40);
    ctx.save(); ctx.translate(x, y); ctx.scale(d * sc, sc); ctx.globalAlpha = fade;
    ctx.globalCompositeOperation = 'lighter';
    // 긴 잔광 꼬리
    var tail = ctx.createLinearGradient(-46, 0, 6, 0);
    tail.addColorStop(0, 'rgba(40,120,255,0)'); tail.addColorStop(1, 'rgba(90,180,255,.55)');
    ctx.fillStyle = tail; ctx.beginPath(); ctx.moveTo(-46, 0); ctx.lineTo(4, -9); ctx.lineTo(4, 9); ctx.closePath(); ctx.fill();
    // 초승달 검기 — 큰 호에서 작은 호를 뺀 모양
    ctx.fillStyle = 'rgba(70,160,255,.9)';
    ctx.beginPath(); ctx.arc(-6, 0, 15 * pulse, -1.15, 1.15); ctx.arc(-12, 0, 13 * pulse, 1.05, -1.05, true); ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(200,235,255,.95)';
    ctx.beginPath(); ctx.arc(-6, 0, 15 * pulse, -1.0, 1.0); ctx.arc(-9, 0, 13.5 * pulse, .92, -.92, true); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ffffff'; ctx.fillRect(-2, -1, 16, 2);                                          // 중심 흰 선
    var gl = ctx.createRadialGradient(8, 0, 1, 8, 0, 18);
    gl.addColorStop(0, 'rgba(180,225,255,.8)'); gl.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = gl; ctx.fillRect(-10, -18, 36, 36);
    ctx.restore();
  };


  /* ───────── 길동 [S] 폭발 화살 — 맞으면(또는 사거리 끝) 폭발해 범위 안의 적을 3초 기절시킨다 ───────── */
  U.BOMB_W = 72;                                  // 폭발 가로폭 — 캐릭터 3명 너비
  U.BombArrow = function (x, y, dir, z, dmg) {
    this.x = x; this.y = y; this.w = 10; this.h = 5; this.dir = dir; this.vx = dir * 330; this.vy = -8;
    this.z = z || 0; this.dmg = dmg; this.life = 1.1; this.dead = false; this.t = 0;
    this.owner = 'player'; this.kind = 'bomb';
  };
  U.BombArrow.prototype.update = function (dt, w, g) {
    this.t += dt; this.life -= dt; this.x += this.vx * dt; this.y += this.vy * dt; this.vy += 40 * dt;
    U.fx.spawn(this.x - this.dir * 4, this.y + 2, 1, { col: Math.random() < .5 ? '#ff9a3c' : '#ffd890', spd: 30, life: .25, z: this.z });
    var i, e, hit = this.life <= 0;
    if (!hit) for (i = 0; i < g.enemies.length; i++) {
      e = g.enemies[i];
      if (!e.dead && U.aabb({ x: this.x - 3, y: this.y - 4, w: 14, h: 12 }, e) && U.zHit(this, e, .5)) { hit = true; break; }
    }
    if (!hit && w.solidAt(this.x + (this.dir > 0 ? 8 : 0), this.y - this.z * 0 )) { /* 깊이 보정 전 좌표라 지형은 무시 */ }
    if (hit) { this.explode(g); this.dead = true; }
  };
  U.BombArrow.prototype.explode = function (g) {
    var cx = this.x + 5, cy = this.y, half = U.BOMB_W / 2, n = 0;
    U.audio.sfx('boom'); U.camera.kick(6);
    U.fx.halo(cx, cy, { r: 60, col: '#ffb050', life: .4, z: this.z, a: .9 });
    U.fx.ring(cx, cy, { z: this.z, r0: 6, r1: half + 6, life: .38, col: '#ffd070', lw: 4, flat: .7 });
    U.fx.ring(cx, cy, { z: this.z, r0: 3, r1: half - 8, life: .3, col: '#ff6a30', lw: 3, flat: .7 });
    U.fx.spawn(cx, cy, 26, { col: '#ff8a30', spd: 190, life: .55, z: this.z, grav: 40 });
    U.fx.spawn(cx, cy, 14, { col: '#fff0c0', spd: 120, life: .35, z: this.z });
    for (var i = 0; i < g.enemies.length; i++) {
      var e = g.enemies[i];
      if (e.dead) continue;
      var ex = e.x + e.w / 2;
      if (Math.abs(ex - cx) <= half + e.w / 2 && Math.abs((e.y + e.h / 2) - cy) < 60 && U.zHit(this, e, .6)) {
        var dir = ex >= cx ? 1 : -1;
        e.hurt(this.dmg, dir, 3, { brk: true });                  // 방패도 부수는 폭발
        if (!e.dead) {
          e.stun = Math.max(e.stun || 0, e.isBoss ? 1.5 : 3);      // 3초 기절 (보스는 1.5초)
          e.vx = 0;
          U.fx.text(e.x + 6, e.y - 18, '기절!', '#ffe36a');
          U.fx.ring(e.x + e.w / 2, e.y - 4, { z: e.z, r0: 4, r1: 14, life: .5, col: '#ffe36a', lw: 2 });
        }
        n++;
      }
    }
  };
  U.BombArrow.prototype.draw = function (ctx, cx, cy) {
    cy += this.z * U.DEPTH;
    var x = this.x - cx, y = this.y - cy, sc = U.zsc(this.z);
    ctx.save(); ctx.translate(x, y); ctx.scale(this.dir * sc, sc);
    var gl = ctx.createRadialGradient(4, 0, 1, 4, 0, 12);
    gl.addColorStop(0, 'rgba(255,170,60,.75)'); gl.addColorStop(1, 'rgba(255,100,0,0)');
    ctx.fillStyle = gl; ctx.fillRect(-10, -12, 28, 24);
    ctx.fillStyle = '#d8c090'; ctx.fillRect(-8, -1, 12, 2);                  // 살대
    ctx.fillStyle = '#c03020'; ctx.beginPath(); ctx.arc(6, 0, 3.4, 0, 6.3); ctx.fill();   // 화약통
    ctx.fillStyle = '#ffd070'; ctx.fillRect(5, -1, 2, 2);
    ctx.fillStyle = '#e8e8f0'; ctx.fillRect(-9, -2, 2, 1); ctx.fillRect(-9, 1, 2, 1);      // 깃
    ctx.restore();
  };

  /* ───────── 화상 — 붉은 교도(sword)의 칼에 베이면 3초간 불에 타며 피해를 입는다 ───────── */
  var BURN_LEN = 3, BURN_DPS = 3;
  U.ENEMY.sword.burn = true;
  var eMelee = U.Enemy.prototype.meleeHit;
  U.Enemy.prototype.meleeHit = function () {
    var n0 = this.g.hits.length, r = eMelee.apply(this, arguments);
    if (this.d.burn && this.g.hits.length > n0) this.g.hits[this.g.hits.length - 1].status = 'burn';
    return r;
  };
  var pStatus = P.applyStatus;
  P.applyStatus = function (kind) {
    if (kind !== 'burn') return pStatus.apply(this, arguments);
    if (!(this.burnT > 0)) { U.fx.text(this.x + 6, this.y - 22, '화상!', '#ff8a30'); U.audio.sfx('warn'); }
    this.burnT = BURN_LEN; this.burnTick = 0;
  };
  var pCure = P.cure;
  P.cure = function () { if (this.burnT > 0) { this.burnT = 0; U.fx.text(this.x + 6, this.y - 26, '불길이 꺼졌다', '#9ae8b0'); } return pCure.apply(this, arguments); };
  var pUpd2 = P.update;
  P.update = function (dt, w) {
    if (this.burnT > 0 && !this.dead) {
      this.burnT -= dt; this.burnTick = (this.burnTick || 0) + dt;
      if (Math.random() < dt * 22) U.fx.spawn(this.x + 3 + Math.random() * 10, this.y + 6 + Math.random() * 18, 1, { col: Math.random() < .5 ? '#ff7a20' : '#ffd060', spd: 25, life: .45, grav: -90, z: this.z });
      if (this.burnTick >= .5) {                                // 0.5초마다 1.5씩 = 초당 3
        this.burnTick -= .5;
        var s = this.g.save; s.hp -= BURN_DPS * .5;
        U.fx.text(this.x + 6, this.y - 14, '-' + (BURN_DPS * .5), '#ff8a30');
        if (s.hp <= 0) { s.hp = 0; this.die('화상'); }
      }
      if (this.burnT <= 0) this.burnT = 0;
    }
    return pUpd2.apply(this, arguments);
  };
  var pDraw2 = P.draw;
  P.draw = function (ctx, cx, cy) {
    var r = pDraw2.apply(this, arguments);
    if (this.burnT > 0) { ctx.fillStyle = 'rgba(255,110,20,' + (.14 + .08 * Math.sin(Date.now() / 30)) + ')'; ctx.fillRect(this.x - cx - 2, this.y - cy - 2 - this.z * U.DEPTH, this.w + 4, this.h + 4); }
    return r;
  };

  /* ───────── 길동 [S] 화살비 — 화면 중앙으로 신호 화살 한 발 → 2초 뒤 보이는 화면 전체에 3초간 화살비 ───────── */
  U.ArrowRain = function (x, y, z, dmg) {
    this.x = x; this.y = y; this.w = 1; this.h = 1; this.z = z || 0; this.dmg = dmg;
    this.t = 0; this.acc = 0; this.dead = false; this.owner = 'player'; this.kind = 'rain'; this.drops = [];
    this.sx = x; this.sy = y;
  };
  U.ArrowRain.prototype.update = function (dt, w, g) {
    this.t += dt;
    var cam = U.camera, i, d;
    // 비 시작 — 3초 동안 초당 약 48발. 절반은 화면 안의 적을 조준한다.
    if (this.t >= RAIN_DELAY && this.t < RAIN_DELAY + RAIN_LEN) {
      this.acc += dt * 48;
      while (this.acc >= 1) {
        this.acc -= 1;
        var tx, tz, ty, tgt = null;
        if (Math.random() < .5) {
          var vis = g.enemies.filter(function (e) { return !e.dead && e.x > cam.x - 10 && e.x < cam.x + U.W + 10; });
          if (vis.length) tgt = vis[Math.floor(Math.random() * vis.length)];
        }
        if (tgt) { tx = tgt.x + tgt.w / 2 + (Math.random() - .5) * 10; tz = tgt.z; ty = tgt.y + tgt.h - 4; }
        else { tx = cam.x + Math.random() * U.W; tz = Math.random(); ty = w.groundY(tx) - 6; }
        this.drops.push({ x: tx + 14, y: cam.y - 30 - Math.random() * 40, tx: tx, ty: ty, z: tz, vx: -14, vy: 420 + Math.random() * 80, hit: false });
      }
    }
    for (i = this.drops.length - 1; i >= 0; i--) {
      d = this.drops[i];
      d.x += d.vx * dt; d.y += d.vy * dt;
      if (d.y >= d.ty) { this.land(d, g); this.drops.splice(i, 1); }
    }
    if (this.t > RAIN_DELAY + RAIN_LEN && !this.drops.length) this.dead = true;
  };
  U.ArrowRain.prototype.land = function (d, g) {
    U.fx.spawn(d.x, d.ty, 3, { col: '#e8dcb0', spd: 60, life: .2, z: d.z, ang: -Math.PI / 2, spread: 1.6 });
    for (var i = 0; i < g.enemies.length; i++) {
      var e = g.enemies[i];
      if (e.dead) continue;
      if (Math.abs(e.x + e.w / 2 - d.x) < e.w / 2 + 6 && Math.abs(e.z - d.z) < .4 && d.ty > e.y - 6 && d.ty < e.y + e.h + 14) {
        e.hurt(this.dmg, d.vx < 0 ? -1 : 1, .3);
        U.fx.spawn(d.x, d.ty - 6, 4, { col: '#ffe0a0', spd: 80, life: .22, z: d.z });
        break;
      }
    }
  };
  U.ArrowRain.prototype.draw = function (ctx, cx, cy) {
    var i, d, t = this.t;
    // 신호 화살 — 플레이어 위치에서 화면 중앙 위쪽으로 솟는다
    if (t < RAIN_DELAY) {
      var k = Math.min(1, t / .55), mx = U.camera.x + U.W / 2, my = U.camera.y + U.H * .18;
      var ax = this.sx + (mx - this.sx) * k, ay = this.sy + (my - this.sy) * k - Math.sin(k * Math.PI) * 18;
      var fade = t < .55 ? 1 : Math.max(0, 1 - (t - .55) / 1.2);
      ctx.save(); ctx.globalAlpha = fade; ctx.translate(ax - cx, ay - cy);
      ctx.rotate(Math.atan2(my - this.sy, mx - this.sx) - Math.PI * .1 * k);
      var gl = ctx.createRadialGradient(4, 0, 1, 4, 0, 14);
      gl.addColorStop(0, 'rgba(255,240,170,.8)'); gl.addColorStop(1, 'rgba(255,200,80,0)');
      ctx.fillStyle = gl; ctx.fillRect(-12, -14, 32, 28);
      ctx.fillStyle = '#e8dcb0'; ctx.fillRect(-8, -1, 16, 2); ctx.fillStyle = '#fff'; ctx.fillRect(8, -1.5, 4, 3);
      ctx.restore();
      // 경고: 비가 오기 직전 화면 위가 어두워진다
      var wv = Math.max(0, (t - .6) / (RAIN_DELAY - .6));
      ctx.save(); ctx.globalAlpha = .22 * wv; ctx.fillStyle = '#1a1020'; ctx.fillRect(0, 0, U.W, U.H);
      ctx.globalAlpha = .55 * wv; ctx.fillStyle = '#ffe9a0'; ctx.font = '9px "Malgun Gothic"'; ctx.textAlign = 'center';
      ctx.fillText('— 화살비 —', U.W / 2, 30); ctx.restore();
    }
    ctx.save();
    for (i = 0; i < this.drops.length; i++) {
      d = this.drops[i];
      var sx = d.x - cx, sy = d.y - cy - d.z * U.DEPTH;
      ctx.strokeStyle = 'rgba(240,226,176,.9)'; ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.moveTo(sx + 1.2, sy - 10); ctx.lineTo(sx, sy); ctx.stroke();
      ctx.fillStyle = '#fff'; ctx.fillRect(sx - 1, sy - 1, 2, 3);
    }
    ctx.restore();
  };

  P.qi = function () {
    if (this.dead || this.stun > 0 || this.freezeT > 0) return;
    var s = this.g.save; ensureMp(s);
    if (this.qiCd > 0) { if (this.who === 'gildong' && !this.rainMsgT) { this.rainMsgT = 1; U.fx.text(this.x + 6, this.y - 14, '화살비 준비 중', '#c8b890'); } return; }
    if (s.mp < QI_COST) {
      U.audio.sfx('cancel'); U.fx.text(this.x + 6, this.y - 14, 'MP 부족', '#7fa8e8');
      this.qiCd = .25; return;
    }
    s.mp -= QI_COST; this.qiCd = this.who === 'gildong' ? RAIN_TOTAL + 1 : QI_CD;
    // 제자리에서 베어 올린다 — 이동하지 않는다. 공격 모션만 빌리고(magiMove) 판정은 검기가 맡는다.
    this.vx = 0;
    if (this.who === 'gildong') { this.setState('atk1'); this.airAtk = !this.onGround; this.tumbleT = 0; this.atkIdx = 0; this.magiMove = true; this.attacked = true; this.qiPend = .12; U.audio.sfx('bow'); return; }
    this.setState(this.who === 'uchi' ? 'atk1' : 'atk1'); this.atkIdx = 0; this.magiMove = true; this.attacked = true;
    this.qiPend = .12;
    U.audio.sfx('slash2');
  };
  P.qiFire = function () {
    if (this.who === 'gildong') {
      var bx = this.x + this.w / 2, by = this.y + this.h * .3;
      this.g.projectiles.push(new U.ArrowRain(bx, by, this.z, 6 * this.dmgMul()));
      U.audio.sfx('bow'); U.audio.sfx('whoosh'); U.camera.kick(1);
      U.fx.spawn(bx, by, 8, { col: '#ffe9a0', spd: 100, life: .3, z: this.z });
      return;
    }
    var cx = this.x + this.w / 2 + this.face * 12, cy = this.y + this.h * .45 - 11;
    var dmg = (this.who === 'uchi' ? 15 : 12) * this.dmgMul();
    this.g.projectiles.push(new U.QiWave(cx, cy, this.face, this.z, dmg, this.who === 'uchi'));
    U.audio.sfx('magi'); U.camera.kick(2);
    U.fx.halo(cx, cy + 11, { r: 26, col: '#7fc0ff', life: .22, z: this.z });
    U.fx.beam(cx - this.face * 6, cy + 11, this.face, { len: 70, w: 5, col: '#7fc0ff', life: .2, z: this.z });
    U.fx.spawn(cx, cy + 11, 8, { col: '#bfe4ff', spd: 110, life: .3, z: this.z });
  };
  var pu = P.update;
  P.update = function (dt, w) {
    if (this.qiCd > 0) this.qiCd -= dt; if (this.rainMsgT > 0) { this.rainMsgT -= dt; if (this.rainMsgT <= 0) this.rainMsgT = 0; }
    if (this.qiPend > 0) { this.qiPend -= dt; if (this.qiPend <= 0 && !this.dead) this.qiFire(); }
    return pu.apply(this, arguments);
  };
})();
