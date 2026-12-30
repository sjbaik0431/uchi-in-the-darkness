/* gates.js — 결계 : 직진만으로 보스에게 닿지 못하게 한다
   · 구역 끝마다 결계가 서 있고, 그 구역의 적을 정해진 수만큼 쓰러뜨리면 풀린다.
   · 나무판자 위의 '봉인 부적'을 찾으면 필요한 수가 2 줄어든다(찾지 않아도 된다).
   · 남은 적이 모자라면 결계 앞에서 매복이 나타나므로, 길이 막히는 일은 없다. */
(function () {
  var G = U.Game.prototype, T = U.TILE;
  U.GATE_MIN = { 1: 4, 2: 5, 3: 6 };          // 난이도(순·상·역)별 최소 처치 수
  U.GATE_RATE = { 1: .6, 2: .75, 3: .9 };     // 그 구역 적 중 쓰러뜨려야 하는 비율
  var FALLBACK = ['sword', 'shield', 'bow_elite', 'sword_dark', 'hobeop'];

  function build(g) {
    var w = g.world, s = g.save, df = s.difficulty || 2; g.gates = [];
    if (g.stage.hell) return;
    var end = (g.bossSpawn && w.bossGate) ? w.bossGate - 14 : w.exitX - 34;
    w.zones.forEach(function (z, i) {
      var last = i === w.zones.length - 1 || z.x1 >= end, x = last ? end : w.safeGround(z.x1).x;
      if (g.gates.length && x < g.gates[g.gates.length - 1].x + 160) return;
      if (g.gates.length && g.gates[g.gates.length - 1].last) return;
      if (w.crossing && x > (w.crossing.x0 - 3) * T && x < (w.crossing.x1 + 3) * T) x = w.safeGround((w.crossing.x1 + 5) * T).x;
      var x0 = g.gates.length ? g.gates[g.gates.length - 1].x : 0;
      var own = g.enemies.filter(function (e) { return e.x >= x0 && e.x < x; });
      var gt = { x: x, x0: x0, last: last, zone: z, kills: 0, open: false, t: 0, seen: false, wait: 0,
        types: own.map(function (e) { return e.type; }).filter(function (t) { return t !== 'yomul' && t !== 'elder'; }),
        need: Math.max(U.GATE_MIN[df], Math.ceil(own.length * U.GATE_RATE[df])) };
      if (!gt.types.length) gt.types = [FALLBACK[Math.min(4, s.chapter)]];
      own.forEach(function (e) { e.gate = gt; });
      g.gates.push(gt);
      // 부적 — 이 구역에서 가장 높은 판자 위
      var best = null;
      for (var ty = 0; ty < w.th; ty++) for (var tx = Math.ceil(x0 / T) + 2; tx < x / T - 2; tx++) {
        if (w.grid[ty][tx] !== 3 || w.grid[ty][tx + 1] !== 3) continue;
        if (w.crossing && tx >= w.crossing.x0 && tx <= w.crossing.x1) continue;
        var up = w.gh[tx] - ty; if (!best || up > best.up) best = { up: up, x: (tx + 1) * T, y: ty * T };
      }
      if (best) { var k = new U.Pickup('talisman', best.x - 4, best.y - 14); k.gate = gt; k.z = .45; g.pickups.push(k); }
    });
  }
  function next(g) { for (var i = 0; i < (g.gates || []).length; i++) if (!g.gates[i].open) return g.gates[i]; return null; }
  U.nextGate = next;
  function alive(g, gt) { return g.enemies.filter(function (e) { return e.gate === gt && !e.dead; }); }

  function openGate(g, gt) {
    if (gt.open) return;
    gt.open = true; gt.t = 0;
    var s = g.save, y = g.world.groundY(gt.x);
    s.hp = Math.min(s.hpMax, s.hp + Math.round(s.hpMax * .15));
    U.audio.sfx('purify'); U.camera.kick(4); U.fx.bang('rgba(150,200,255,.6)', .1);
    U.fx.spawn(gt.x, y - 50, 30, { col: '#9fd0ff', spd: 190, life: .8, grav: -40, z: .5 });
    g.say('', '', gt.last && g.bossSpawn ? '마지막 결계가 풀렸다. 이 앞에 강한 기운이 있다…' : '결계가 풀렸다!  → 앞으로');
  }
  function check(g, gt) { if (!gt.open && gt.kills >= gt.need) openGate(g, gt); }

  function ambush(g, gt) {                              // 모자란 만큼 결계 앞에 나타난다
    var lack = Math.min(3, gt.need - gt.kills - alive(g, gt).length); if (lack <= 0) return;
    for (var i = 0; i < lack; i++) {
      var sx = Math.max(gt.x0 + 40, gt.x - 60 - i * 46), sp = g.world.safeGround(sx);
      if (sp.x > gt.x - 20) sp = g.world.safeGround(gt.x - 80);
      var e = new U.Enemy(g, gt.types[Math.floor(Math.random() * gt.types.length)], sp.x, sp.y - 70);
      e.gate = gt; e.alert = 6; e.cd = 1 + i * .4; g.enemies.push(e);
      U.fx.spawn(sp.x + 8, sp.y - 30, 14, { col: '#6B2D5C', spd: 120, life: .5, z: e.z });
    }
    U.audio.sfx('warn'); g.say('', '', '매복이다! 결계를 지키는 자들이 나타났다.');
  }

  var load = G.loadChapter;
  G.loadChapter = function () { var r = load.apply(this, arguments); build(this); return r; };
  var kill = G.onKill;
  G.onKill = function (e) {
    var r = kill.apply(this, arguments), gt = e && e.gate;
    if (gt && !gt.open) { gt.kills++; gt.pulse = 1; check(this, gt); }
    return r;
  };

  // 부적
  var pu = U.Pickup.prototype.update, pd = U.Pickup.prototype.draw;
  U.Pickup.prototype.update = function (dt, g) {
    if (this.type !== 'talisman') return pu.apply(this, arguments);
    if (this.taken) return; this.t = (this.t || 0) + dt;
    var p = g.player; if (p.dead) return;
    if (Math.abs(p.x + p.w / 2 - this.x - 4) < 20 && p.y < this.y + 16 && p.y + p.h > this.y - 6) {
      this.taken = true; U.audio.sfx('star');
      U.fx.text(this.x, this.y - 12, '봉인 부적!', '#ffe08a');
      if (this.gate.open) { g.save.mp = Math.min(g.save.mpMax || 100, (g.save.mp || 0) + 50); return; }
      this.gate.need = Math.max(this.gate.kills, Math.min(this.gate.need, 2), this.gate.need - 2); this.gate.pulse = 1;
      g.say('', '', '봉인 부적을 찾았다. 결계가 약해졌다. (필요한 적 -2)'); check(g, this.gate);
    }
  };
  U.Pickup.prototype.draw = function (c, cx, cy) {
    if (this.type !== 'talisman') return pd.apply(this, arguments);
    if (this.taken) return;
    var x = this.x - cx + 4, y = this.y - cy - (this.z || 0) * U.DEPTH + Math.sin(U.now() * 3) * 2;
    c.save(); c.shadowColor = '#ffd860'; c.shadowBlur = 10; c.fillStyle = '#ffe9a0'; c.fillRect(x - 5, y - 8, 10, 18); c.shadowBlur = 0;
    c.fillStyle = '#c0282e'; c.fillRect(x - 3, y - 5, 6, 2); c.fillRect(x - 1, y - 5, 2, 12); c.fillRect(x - 3, y, 6, 2); c.restore();
  };

  var upd = G.update;
  G.update = function (dt) {
    var p0 = this.player, x0 = p0 ? p0.x : 0, r = upd.apply(this, arguments);
    var p = this.player, gs = this.gates; if (!gs || !p || this.paused || this.dialogue) return r;
    for (var i = 0; i < gs.length; i++) {
      var gt = gs[i]; gt.t += dt; if (gt.pulse > 0) gt.pulse -= dt * 2;
      if (gt.open) continue;
      var near = gt.x - (p.x + p.w);
      if (near < 170 && near > -30 && !p.dead) {
        if (!gt.seen) { gt.seen = true; this.say('', '', '결계가 길을 막고 있다. 적 ' + (gt.need - gt.kills) + '명을 더 물리쳐야 풀린다.'); gt.wait = 1.4; }
        if (gt.wait > 0) gt.wait -= dt;
        else if (alive(this, gt).length < Math.min(1, gt.need - gt.kills)) { ambush(this, gt); gt.wait = 2.5; }
      }
      // 왼쪽에서 넘어가려는 순간에만 막는다
      if (p === p0 && x0 + p.w <= gt.x + 1 && p.x + p.w > gt.x) {
        p.x = gt.x - p.w; if (p.vx > 0) p.vx = 0;
        if (p.state === 'wire') { p.state = 'fall'; p.anchor = null; }
        if (!(gt.hit > 0)) { gt.hit = .5; U.audio.sfx('clang'); U.fx.spawn(gt.x, p.y + 20, 5, { col: '#9fd0ff', spd: 80, life: .3, z: p.z }); }
      }
      if (gt.hit > 0) gt.hit -= dt;
    }
    return r;
  };

  // ───── 그리기
  function alpha(gt) { return gt.open ? Math.max(0, 1 - gt.t / .8) : .8 + .2 * Math.sin(U.now() * 3) ; }
  function wall(c, a, b, gt, al) {                       // a = 앞쪽 바닥, b = 안쪽 바닥 (화면 좌표, h = 높이)
    var g = c.createLinearGradient(0, a.y, 0, b.y - b.h);
    g.addColorStop(0, 'rgba(120,180,255,' + (.62 * al).toFixed(2) + ')'); g.addColorStop(1, 'rgba(120,90,255,0)');
    c.fillStyle = g; c.beginPath(); c.moveTo(a.x, a.y); c.lineTo(b.x, b.y); c.lineTo(b.x, b.y - b.h); c.lineTo(a.x, a.y - a.h); c.closePath(); c.fill();
    c.strokeStyle = 'rgba(200,228,255,' + (.9 * al).toFixed(2) + ')'; c.lineWidth = 1.4;
    c.beginPath(); c.moveTo(a.x, a.y - a.h); c.lineTo(a.x, a.y); c.lineTo(b.x, b.y); c.lineTo(b.x, b.y - b.h); c.stroke();
    var mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2 - a.h * .55;
    c.globalAlpha = al; c.textAlign = 'center'; c.lineJoin = 'round'; c.strokeStyle = '#0c1430'; c.lineWidth = 3;
    c.font = 'bold 16px "Malgun Gothic",serif'; c.strokeText('封', mx, my); c.fillStyle = '#dff0ff'; c.fillText('封', mx, my);
    if (!gt.open) { c.font = 'bold 10px "Malgun Gothic"'; var s = '적 ' + Math.min(gt.kills, gt.need) + ' / ' + gt.need; c.strokeText(s, mx, my + 15); c.fillStyle = '#ffe08a'; c.fillText(s, mx, my + 15); }
    c.globalAlpha = 1;
  }
  function each(g, fn) { (g.gates || []).forEach(function (gt) { var al = alpha(gt); if (al > 0) fn(gt, al, g.world.groundY(gt.x)); }); }
  var dw = G.drawWorld;
  G.drawWorld = function (c) {
    var r = dw.apply(this, arguments), cx = U.camera.x - U.camera.ox(), cy = U.camera.y - U.camera.oy();
    each(this, function (gt, al, y) {
      var x = gt.x - cx; if (x < -60 || x > U.W + 60) return;
      c.save(); wall(c, { x: x - 5, y: y - cy, h: 105 }, { x: x + 9, y: y - cy - U.DEPTH, h: 105 }, gt, al); c.restore();
    });
    return r;
  };
  U.drawGates3D = function (c, g, V) {
    each(g, function (gt, al, y) {
      var a = V.project(gt.x, y, 0), b = V.project(gt.x, y, 1); if (a.x < -80 || a.x > U.W + 80) return;
      var a2 = V.project(gt.x, y - 90, 0), b2 = V.project(gt.x, y - 90, 1);
      var f = [V.project(gt.x - 2, y, 0), V.project(gt.x - 2, y, 1), V.project(gt.x + 20, y, 1), V.project(gt.x + 20, y, 0)];
      c.save(); c.fillStyle = 'rgba(130,185,255,' + (.55 * al).toFixed(2) + ')';            // 바닥에 깔린 빛 띠
      c.beginPath(); f.forEach(function (q, i) { if (i) c.lineTo(q.x, q.y); else c.moveTo(q.x, q.y); }); c.closePath(); c.fill();
      wall(c, { x: a.x, y: a.y, h: a.y - a2.y }, { x: b.x, y: b.y, h: b.y - b2.y }, gt, al); c.restore();
    });
  };
  var hud = G.drawHUD;
  G.drawHUD = function (c) {
    var r = hud.apply(this, arguments), gt = next(this), p = this.player;
    if (!gt || this.boss) return r;
    c.save(); c.textAlign = 'right'; c.font = 'bold ' + (9 + 3 * Math.max(0, gt.pulse || 0)) + 'px "Malgun Gothic"';
    c.fillStyle = 'rgba(8,10,26,.6)'; c.fillRect(U.W - 78, 40, 72, 14);
    c.fillStyle = '#ffe08a'; c.fillText('封 결계 ' + gt.kills + '/' + gt.need, U.W - 10, 50.5);
    // 결계 앞에서 남은 적이 화면 밖이면 방향을 알려 준다
    if (gt.seen && gt.kills < gt.need && !this.dialogue) {
      var best = null; alive(this, gt).forEach(function (e) { var d = Math.abs(e.x - p.x); if (!best || d < best.d) best = { d: d, l: e.x < p.x }; });
      if (best && best.d > 250) { c.textAlign = best.l ? 'left' : 'right'; c.globalAlpha = .6 + .4 * Math.sin(U.now() * 6); c.font = 'bold 12px "Malgun Gothic"'; c.fillStyle = '#ff9a8a'; c.fillText(best.l ? '◀ 남은 적' : '남은 적 ▶', best.l ? 10 : U.W - 10, U.H / 2); }
    }
    c.restore(); return r;
  };
})();
