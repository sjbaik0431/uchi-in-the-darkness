/* easy.js — 쉬운 조작 (기본값)
   외울 것은 ← → · Space · A · S 뿐이고, 나머지는 알아서 해 준다.
   · 공격할 때 가까운 적을 바라보고 앞뒤 줄도 저절로 맞춘다
   · 가만히 서 있으면 저절로 막는다 · 체력이 35% 아래면 저절로 회복한다(재사용 대기는 같다)
   · 방패는 A 로 세 번 때리면 깨진다 · Space 를 길게 누르면 저절로 2단 점프한다
   전체 조작의 키는 쉬운 조작에서도 모두 그대로 쓸 수 있다. [C] 로 언제든 바꾼다. */
(function () {
  var KEY = 'uchi_easy_v1', P = U.Player.prototype, G = U.Game.prototype;
  U.easy = true; try { U.easy = localStorage.getItem(KEY) !== '0'; } catch (e) {}
  U.setEasy = function (v) {
    U.easy = !!v; try { localStorage.setItem(KEY, v ? '1' : '0'); } catch (e) {}
    if (U.touchLayout) U.touchLayout();
    if (U.scene instanceof U.Game) U.scene.say('', '', v ? '쉬운 조작 — 조준·막기·회복이 자동입니다.' : '전체 조작 — 모든 기술을 직접 씁니다.');
  };
  if (typeof addEventListener === 'function') addEventListener('keydown', function (e) { if (e.code === 'KeyC' && !e.repeat && !e.ctrlKey && !e.metaKey) U.setEasy(!U.easy); });

  function aim(p, range) {
    var want = (U.input.held('right') ? 1 : 0) - (U.input.held('left') ? 1 : 0), best = null, i, e, dx, sc;
    for (i = 0; i < p.g.enemies.length; i++) {
      e = p.g.enemies[i]; if (e.dead) continue;
      dx = e.x + e.w / 2 - p.x - p.w / 2; if (Math.abs(dx) > range || Math.abs(e.y + e.h - p.y - p.h) > 90) continue;
      if (want && dx * want < 0) continue;                    // 누르고 있는 방향을 우선한다
      sc = Math.abs(dx) + Math.abs(e.z - p.z) * 30; if (!best || sc < best.s) best = { s: sc, e: e, dx: dx };
    }
    if (!best) return;
    if (Math.abs(best.dx) > 3) p.face = U.sign(best.dx);
    p.aimZ = best.e.z; p.aimT = .3;
  }
  var atk = P.attack, qi = P.qi, upd = P.update, hurt = P.hurt;
  P.attack = function () { if (U.easy) aim(this, this.who === 'gildong' ? 280 : 130); return atk.apply(this, arguments); };
  P.qi = function () { if (U.easy) aim(this, 280); return qi.apply(this, arguments); };
  P.update = function (dt) {
    if (U.easy && !this.dead) {
      var s = this.g.save;
      if (this.aimT > 0) { this.aimT -= dt; this.z += U.clamp(this.aimZ - this.z, -7 * dt, 7 * dt); this.zLand = this.z; }
      if (s.hp > 0 && s.hp < s.hpMax * .35 && !(this.healCd > 0)) this.heal();
      if (this.onGround) this.jumpUp = false;
      if (U.input.hit('jump')) this.jumpUp = true;
      if (this.jumpUp && !this.onGround && U.input.held('jump') && this.airJumps > 0 && this.vy > -40 && this.vy < 80) this.jumpBuf = .05;
    }
    return upd.apply(this, arguments);
  };
  P.hurt = function () {
    if (U.easy && this.onGround && this.stun <= 0 && !(this.freezeT > 0) && this.state === 'idle' && !(this.iframe > 0)) { this.state = 'guard'; this.t = 0; this.parryWin = 0; }
    return hurt.apply(this, arguments);
  };
  var eh = U.Enemy.prototype.hurt;
  U.Enemy.prototype.hurt = function (dmg, dir, stun, opt) {
    if (U.easy && this.shieldUp && this.shieldUp(dir)) {
      this.easyBlk = (this.easyBlk || 0) + 1;
      if (this.easyBlk >= 3) { opt = Object.assign({}, opt || {}, { brk: true }); this.easyBlk = 0; }
    }
    return eh.call(this, dmg, dir, stun, opt);
  };

  // ───── 해 보면서 배우기: 한 번에 하나씩, 직접 해야 다음으로 넘어간다
  var TK = 'uchi_learn_v1', STEPS = [
    { k: '← →', t: '걸어 보세요', touch: '왼쪽 스틱', done: function (g) { return Math.abs(g.player.vx) > 40; } },
    { k: 'Space', t: '뛰어 보세요  (길게 누르면 더 높이)', touch: '점프', done: function (g) { return !g.player.onGround && g.player.vy < 0; } },
    { k: 'A', t: '공격해 보세요  (적은 저절로 겨눕니다)', touch: '공격', done: function (g) { return g.player.state.indexOf('atk') === 0; } },
    { k: 'S', t: '특수 기술을 써 보세요', touch: '기술', done: function (g) { return g.player.qiPend > 0 || g.player.qiCd > 0; } },
    { k: '封', t: '적을 물리쳐 결계를 풀고 나아가세요', touch: '封', done: function (g, t) { return t > 5; } }
  ];
  U.learned = false; try { U.learned = localStorage.getItem(TK) === '1'; } catch (e) {}
  var gu = G.update;
  G.update = function (dt) {
    var r = gu.apply(this, arguments);
    if (!U.easy || U.learned || this.save.chapter > 0 || this.paused || this.dialogue || this.titleCard > 0) return r;
    var L = this.learn || (this.learn = { i: 0, t: 0, ok: 0 }); this.tip = null; this.tipClock = 0; L.t += dt;
    if (L.ok > 0) { L.ok -= dt; if (L.ok <= 0) { L.i++; L.t = 0; if (L.i >= STEPS.length) { U.learned = true; try { localStorage.setItem(TK, '1'); } catch (e) {} } } }
    else if (L.t > .5 && STEPS[L.i].done(this, L.t)) { L.ok = .7; U.audio.sfx('confirm'); }
    return r;
  };
  var gd = G.draw;
  G.draw = function (c) {
    var r = gd.apply(this, arguments), L = this.learn;
    if (U.easy && !U.learned && L && STEPS[L.i] && !this.paused && !this.dialogue && !(this.titleCard > 0) && !this.rewardUI && !this.gameOver) {
      var q = STEPS[L.i], k = U.isTouch ? q.touch : q.k, x = U.W / 2, y = U.H - 58, kw, tw;
      c.save(); c.font = 'bold 13px "Malgun Gothic"'; kw = Math.max(28, c.measureText(k).width + 16); tw = c.measureText(q.t).width || 150;
      var w = kw + tw + 30, x0 = x - w / 2;
      c.fillStyle = 'rgba(8,12,34,.88)'; c.fillRect(x0, y - 16, w, 32); c.fillStyle = L.ok > 0 ? '#4fd08a' : '#5f8fff'; c.fillRect(x0, y + 14, w * (L.i + (L.ok > 0 ? 1 : 0)) / STEPS.length, 2);
      c.fillStyle = L.ok > 0 ? '#4fd08a' : '#fff'; c.fillRect(x0 + 8, y - 11 + (L.ok > 0 ? 2 : 0), kw, 21); c.textAlign = 'center'; c.fillStyle = '#0c2050'; c.fillText(L.ok > 0 ? '✓' : k, x0 + 8 + kw / 2, y + 5);
      c.textAlign = 'left'; c.fillStyle = '#fff'; c.fillText(q.t, x0 + kw + 18, y + 5); c.restore();
    }
    return r;
  };
})();
