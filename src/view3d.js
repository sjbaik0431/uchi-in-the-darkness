/* view3d.js — 3D 탑뷰 ([K] 로 2D ↔ 3D 전환)
   · 게임 규칙·판정은 2D 와 완전히 같다. 같은 월드(x·y·깊이 z)를 높은 곳의 원근 카메라로 다시 그릴 뿐이다.
   · 지형 = 윗면·앞면·옆면을 가진 입체 블록, 나무·기둥 = 입체, 캐릭터 = 카메라를 보고 서는 도트(빌보드) + 바닥 그림자.
   · 좌표: X = x, 높이 = -y, 깊이 Z = z * DZ (z=0 이 카메라 쪽) */
(function () {
  var T = U.TILE;
  var DZ = 120;                       // 걸을 수 있는 띠의 실제 깊이
  var ZF = -120, ZB = DZ + 170;       // 앞마당 끝 · 뒷산 끝
  var WALL = 2 * T;                   // 뒷산 높이
  var DIST = 430, PITCH = 56 * Math.PI / 180, PITCH0 = 14 * Math.PI / 180;
  var DUR = .55;                      // 전환 시간

  var V = U.view3d = { on: false, k: 0, x: 0, y: 0, z: DZ / 2, pop: 0, ready: false };
  var sn = Math.sin(PITCH), cs = Math.cos(PITCH), ox = 0, oy = 0;

  // ───────────────────────── 투영. 결과는 PX, PY, PS(배율)
  var PX = 0, PY = 0, PS = 1;
  function proj(x, y, Z) {
    var dx = x - V.x, dy = V.y - y, dz = Z - V.z;
    var d = DIST + dz * cs - dy * sn;
    if (d < 60) d = 60;
    PS = DIST / d;
    PX = U.W / 2 + dx * PS + ox;
    PY = U.H * .54 - (dy * cs + dz * sn) * PS + oy;
  }
  V.project = function (x, y, z) { proj(x, y, (z || 0) * DZ); return { x: PX, y: PY, s: PS }; };

  function quad(c, col, x0, y0, z0, x1, y1, z1, x2, y2, z2, x3, y3, z3) {
    c.fillStyle = col; c.beginPath();
    proj(x0, y0, z0); c.moveTo(PX, PY); proj(x1, y1, z1); c.lineTo(PX, PY);
    proj(x2, y2, z2); c.lineTo(PX, PY); proj(x3, y3, z3); c.lineTo(PX, PY);
    c.closePath(); c.fill();
  }
  function top(c, col, xa, xb, y, za, zb) { quad(c, col, xa, y, za, xb, y, za, xb, y, zb, xa, y, zb); }
  function front(c, col, xa, xb, y0, y1, Z) { quad(c, col, xa, y0, Z, xb, y0, Z, xb, y1, Z, xa, y1, Z); }
  function side(c, col, x, y0, y1, za, zb) { quad(c, col, x, y0, za, x, y0, zb, x, y1, zb, x, y1, za); }
  // 상자 — 보이는 면(윗면·앞면·카메라 쪽 옆면)만 그린다. y = 바닥, h = 높이
  function box(c, x, y, Z, w, h, d, cT, cF, cS) {
    var xa = x - w / 2, xb = x + w / 2, za = Z - d / 2, zb = Z + d / 2;
    if (xa > V.x) side(c, cS, xa, y, y - h, za, zb); else if (xb < V.x) side(c, cS, xb, y, y - h, za, zb);
    front(c, cF, xa, xb, y, y - h, za); top(c, cT, xa, xb, y - h, za, zb);
  }
  function disc(c, col, x, y, Z, r) {
    proj(x, y, Z); c.fillStyle = col;
    c.beginPath(); c.ellipse(PX, PY, r * PS, Math.max(.5, r * PS * sn), 0, 0, 6.3); c.fill();
  }
  function hash(a, b) { var h = Math.imul(a * 374761393 + b * 668265263, 1274126177); return ((h ^ (h >>> 15)) >>> 0) / 4294967296; }

  // ───────────────────────── 테마별 색 (한 번만 계산)
  function pal(th) {
    if (th._v3) return th._v3;
    var M = U.mixRGB, tp = M(th.top, '#dfe8ff', .10);
    return (th._v3 = {
      rows: [M(tp, '#ffffff', .07), tp, M(tp, '#000000', .05), M(tp, '#000000', .11), M(tp, '#000000', .18)],
      out: M(tp, '#000000', .34), out2: M(tp, '#000000', .44), back: M(tp, '#000000', .28), back2: M(tp, '#000000', .42),
      lit: M(tp, '#ffffff', .26), dot: M(tp, '#000000', .26), dot2: M(tp, '#ffffff', .16),
      face: M(th.ground, '#000000', .12), face2: M(th.ground, '#000000', .42), face3: M(th.ground, '#000000', .72),
      sideL: M(th.ground, '#000000', .30), sideR: M(th.ground, '#dfe8ff', .06),
      sky: M(th.sky[0], '#000000', .35), sky2: M(th.sky[1], '#000000', .2), fog: M(th.sky[1], th.hill[2], .5)
    });
  }

  // ───────────────────────── 나무·기둥·바위
  var LEAF = {
    pine: ['#2c4a2b', '#24402a', '#365534'], forest: ['#24442a', '#1d3a22', '#2f5232'], snowpine: ['#35546e', '#2d4b66', '#3f6180']
  };
  function tree(c, x, y, Z, s, kind, k) {
    var col = LEAF[kind][k % 3], n = kind === 'forest' ? 4 : 3;
    disc(c, 'rgba(0,0,0,.26)', x - 5 * s, y, Z - 3 * s, 13 * s);
    proj(x, y, Z); var bx = PX, by = PY; proj(x, y - 16 * s, Z);
    c.strokeStyle = '#241c1a'; c.lineWidth = Math.max(1, 3.4 * s * PS); c.beginPath(); c.moveTo(bx, by); c.lineTo(PX, PY); c.stroke();
    for (var i = 0; i < n; i++) {                       // 아래 가지부터 위로 쌓는 원뿔
      var r = (15 - i * 3.3) * s, h0 = (9 + i * 9) * s;
      proj(x, y - h0, Z); var ex = PX, ey = PY, q = PS;
      proj(x, y - h0 - 15 * s, Z);
      c.fillStyle = U.mixRGB(col, '#000000', .28 - i * .07);
      c.beginPath(); c.ellipse(ex, ey, r * q, r * q * sn, 0, 0, 6.3); c.fill();
      c.fillStyle = U.mixRGB(col, '#ffffff', i * .05);
      c.beginPath(); c.moveTo(ex - r * q, ey); c.quadraticCurveTo(ex, ey + r * q * sn * 1.5, ex + r * q, ey); c.lineTo(PX, PY); c.closePath(); c.fill();
      c.fillStyle = kind === 'snowpine' ? 'rgba(240,247,255,.85)' : 'rgba(214,232,255,.13)';      // 달빛 받는 쪽(쌓인 눈)
      c.beginPath(); c.moveTo(PX, PY); c.lineTo(ex + r * q * .92, ey); c.lineTo(ex + r * q * .15, ey + r * q * sn * .35); c.closePath(); c.fill();
    }
  }
  function decor(c, w, x, y, Z, s, k, th) {
    var kd = th.deco;
    if (LEAF[kd]) return tree(c, x, y, Z, s, kd, k);
    if (kd === 'ruin' || kd === 'pillar') {
      var P = kd === 'pillar', h = (P ? 34 : 15) * s, wd = (P ? 10 : 9) * s, b = P ? ['#3c2c46', '#483258', '#33263c'][k % 3] : ['#544852', '#463a46', '#5e525a'][k % 3];
      disc(c, 'rgba(0,0,0,.28)', x - 4 * s, y, Z - 2, 9 * s);
      box(c, x, y, Z, wd, h, wd, U.mixRGB(b, '#e6eeff', .25), b, U.mixRGB(b, '#000000', .35));
      if (P) box(c, x, y - h, Z, wd + 4, 3, wd + 4, '#8c3d78', '#6B2D5C', '#4a1f40');
      return;
    }
    if (kd === 'fall') {
      var rk = ['#435254', '#394648', '#4d5e60'][k % 3];
      disc(c, 'rgba(0,0,0,.28)', x - 3, y, Z - 2, 11 * s);
      box(c, x, y, Z, 17 * s, 9 * s, 13 * s, U.mixRGB(rk, '#dff2ff', .25), rk, U.mixRGB(rk, '#000000', .35));
      box(c, x + 3 * s, y - 9 * s, Z + 1, 9 * s, 4 * s, 8 * s, U.mixRGB(rk, '#dff2ff', .34), rk, U.mixRGB(rk, '#000000', .3));
      return;
    }
    proj(x, y, Z);                                       // 풀·갈대·깃발 — 서 있는 판
    if (kd === 'banner') { disc(c, 'rgba(0,0,0,.28)', x, y, Z, 4); proj(x, y, Z); }
    c.save(); c.translate(PX, PY); c.scale(PS, PS);
    w.drawDeco(c, 0, 0, { s: s * 1.15, k: k % 3 }, th, 1);
    c.restore();
  }

  // ───────────────────────── 지형
  function bg(c, w, g) {
    var P = pal(w.themeAt(V.x)), gr = c.createLinearGradient(0, 0, 0, U.H);
    gr.addColorStop(0, P.sky2); gr.addColorStop(1, P.sky);
    c.fillStyle = gr; c.fillRect(0, 0, U.W, U.H);
  }
  function runs(w, a, b) {                                // 높이·테마가 같은 칸을 한 덩어리로 묶는다
    var out = [], r = null;
    for (var x = a; x <= b; x++) {
      if (!w.hasGround[x]) { r = null; continue; }
      var th = w.themeAt(x * T);
      if (r && r.h === w.gh[x] && r.th === th) r.b = x + 1;
      else out.push(r = { a: x, b: x + 1, h: w.gh[x], th: th });
    }
    return out;
  }
  function pitFloor(c, w, a, b) {                         // 구덩이 = 깊은 어둠, 도하 구간 = 흐르는 강
    for (var x = a; x <= b; x++) {
      if (w.hasGround[x]) continue;
      var e = x; while (e + 1 <= b && !w.hasGround[e + 1]) e++;
      var river = w.crossing && x >= w.crossing.x0 - 1 && x <= w.crossing.x1, th = w.themeAt(x * T);
      var y = (w.gh[Math.max(0, x - 1)] + (river ? 3 : 7)) * T, xa = x * T, xb = (e + 1) * T;
      if (river || th.water) {
        top(c, '#1d3f58', xa, xb, y, ZF, ZB);
        var tt = U.now();
        for (var i = 0; i < 26; i++) {
          var zz = ZB - ((i * 47 + tt * 34) % (ZB - ZF)), xx = xa + hash(i, 5) * Math.max(4, xb - xa - 24);
          top(c, 'rgba(190,226,246,.28)', xx, Math.min(xb, xx + 9 + i % 4 * 5), y - 1, zz, zz + 2.4);
        }
      } else top(c, '#07050b', xa, xb, y, ZF, ZB);
      x = e;
    }
  }
  function ground(c, w, r) {
    var P = pal(r.th), y = r.h * T, xa = r.a * T, xb = r.b * T, xe = xb + .6, i, x;
    var L = w.hasGround[r.a - 1] ? w.gh[r.a - 1] : r.h + 8, R = w.hasGround[r.b] ? w.gh[r.b] : r.h + 8;
    // 옆면 — 카메라 쪽을 보는 면만
    if (xa > V.x && L > r.h) { side(c, P.sideL, xa, y, L * T, ZF, DZ); side(c, P.face2, xa, y - WALL, L * T, DZ, ZB); if (L - r.h > 4) side(c, P.face3, xa, y + 3 * T, L * T, ZF, ZB); }
    if (xb < V.x && R > r.h) { side(c, P.sideR, xb, y, R * T, ZF, DZ); side(c, P.face2, xb, y - WALL, R * T, DZ, ZB); if (R - r.h > 4) side(c, P.face3, xb, y + 3 * T, R * T, ZF, ZB); }
    // 뒷산: 윗면 → 절벽 앞면
    top(c, P.back2, xa, xe, y - WALL, DZ + 80, ZB); top(c, P.back, xa, xe, y - WALL, DZ, DZ + 81);
    front(c, P.face2, xa, xe, y, y - WALL, DZ); front(c, P.face, xa, xe, y - WALL * .5, y - WALL, DZ);
    top(c, P.lit, xa, xe, y - WALL, DZ, DZ + 2.4);
    // 앞마당 + 앞 절벽
    front(c, P.face3, xa, xe, y + 6 * T, y, ZF); front(c, P.face2, xa, xe, y + 2 * T, y, ZF);
    top(c, P.out2, xa, xe, y, ZF, -56); top(c, P.out, xa, xe, y, -57, 0);
    // 걷는 길 5단
    for (i = 4; i >= 0; i--) top(c, P.rows[i], xa, xe, y, i * DZ / 5, (i + 1) * DZ / 5 + .6);
    // 바닥 결 — 판석·흙·풀 얼룩
    for (x = r.a; x < r.b; x++) for (i = 0; i < 5; i++) {
      var q = hash(x, i);
      if (q < .30) top(c, 'rgba(0,0,0,.07)', x * T, x * T + T, y, i * DZ / 5, (i + 1) * DZ / 5);
      if (q > .55) {
        var dx = x * T + hash(i, x) * 11, zz = (i + hash(x + 7, i)) * DZ / 5 * .96;
        top(c, q > .8 ? P.dot2 : P.dot, dx, dx + 3 + q * 3, y, zz, zz + 2.2);
      }
    }
    top(c, 'rgba(0,0,0,.30)', xa, xe, y, -2, 0);  top(c, 'rgba(0,0,0,.26)', xa, xe, y, DZ - 7, DZ);       // 길 가장자리 · 절벽 그늘
    if (xa > V.x ? L > r.h : false) top(c, P.lit, xa, xa + 1.6, y, 0, DZ);                                   // 턱 모서리 빛
    if (xb < V.x && R > r.h) top(c, P.lit, xb - 1.6, xb, y, 0, DZ);
  }
  function scenery(c, w, a, b, isBack) {
    for (var x = a; x <= b; x++) {
      if (!w.hasGround[x] || !w.hasGround[x + 1]) continue;
      var q = hash(x, isBack ? 91 : 37), th = w.themeAt(x * T), y = w.gh[x] * T;
      if (isBack) {
        if (q < .55) decor(c, w, x * T + 8, y - WALL, DZ + 62 + q * 130, 1.1 + hash(x, 3) * .6, x, th);
        if (hash(x, 17) < .42) decor(c, w, x * T + 8, y - WALL, DZ + 14 + hash(x, 5) * 34, .8 + hash(x, 9) * .5, x + 1, th);
      } else {
        if (q < .30) decor(c, w, x * T + 8, y, -52 - hash(x, 6) * 20, .6 + hash(x, 8) * .3, x, th);
        if (hash(x, 23) < .34) decor(c, w, x * T + 8, y, -88 - hash(x, 4) * 22, .8 + hash(x, 2) * .4, x + 2, th);
      }
    }
  }
  function platList(w, a, b) {
    if (!w._v3p) {
      w._v3p = [];
      for (var y = 0; y < w.th; y++) for (var x = 0; x < w.tw; x++) if (w.grid[y][x] === 3) {
        var e = x; while (e + 1 < w.tw && w.grid[y][e + 1] === 3) e++;
        w._v3p.push({ a: x * T, b: (e + 1) * T, y: y * T }); x = e;
      }
    }
    return w._v3p.filter(function (p) { return p.b > a * T && p.a < b * T; });
  }
  function drawPlat(c, w, p, ghost) {
    var stone = w.crossing && p.a >= w.crossing.x0 * T && p.b <= (w.crossing.x1 + 1) * T;
    var A = stone ? ['#8b8f96', '#5c6068', '#474b53'] : ['#8a6a48', '#5a4230', '#443224'];
    c.save(); if (ghost) c.globalAlpha = ghost;
    box(c, (p.a + p.b) / 2, p.y + 6, DZ / 2, p.b - p.a, 6, DZ, A[0], A[1], A[2]);
    for (var x = p.a + 8; x < p.b; x += 8) top(c, 'rgba(0,0,0,.22)', x, x + 1, p.y, 0, DZ);
    top(c, 'rgba(255,255,255,.20)', p.a, p.b, p.y, 0, 2);
    c.restore();
  }

  // ───────────────────────── 캐릭터 · 투사체 · 이펙트
  function footY(e) { return e instanceof U.Pickup ? e.y + 12 : e.y + e.h; }
  function floorUnder(w, x, y) {                           // 그림자가 떨어질 높이
    var tx = U.clamp(Math.floor(x / T), 0, w.tw - 1), g = w.hasGround[tx] ? w.gh[tx] * T : null;
    for (var ty = Math.max(0, Math.floor((y - 2) / T)); ty < w.th; ty++) if (w.grid[ty][tx] === 3) { var py = ty * T; return g === null ? py : Math.min(py, g); }
    return g;
  }
  function shadow(c, w, x, y, z, r) {
    var g = floorUnder(w, x, y); if (g === null) return;
    var k = U.clamp(1 - (g - y) / 160, .35, 1);
    disc(c, 'rgba(0,0,0,' + (.40 * k).toFixed(2) + ')', x, g, z * DZ, r * k);
  }
  // 2D 용 draw() 를 그대로 불러 쓴다: 기준점(ax, ay)이 화면의 투영점에 오도록 좌표계를 옮긴다
  function billboard(c, it, ax, ay, z) {
    proj(ax, ay, z * DZ);
    if (PX < -90 || PX > U.W + 90 || PY < -60 || PY > U.H + 110) return;
    var k = PS / U.zsc(z);
    c.save(); c.translate(PX, PY); c.scale(k, k);
    it.draw(c, ax, ay - z * U.DEPTH);
    c.restore();
  }
  function rain(c, r) {                                    // 길동 화살비 — 하늘에서 떨어지는 입체 화살
    var i, d, t = r.t;
    if (t < 2) {
      var k = Math.min(1, t / .55), y = r.sy - 300 * k, a = t < .55 ? 1 : Math.max(0, 1 - (t - .55) / .5);
      c.save(); c.globalAlpha = a; c.strokeStyle = '#ffe9a0'; c.lineWidth = 2.4;
      proj(r.sx, y + 26, r.z * DZ); c.beginPath(); c.moveTo(PX, PY); proj(r.sx, y, r.z * DZ); c.lineTo(PX, PY); c.stroke();
      c.fillStyle = '#fff'; c.beginPath(); c.arc(PX, PY, 2.6, 0, 6.3); c.fill(); c.restore();
      var wv = Math.max(0, (t - .6) / 1.4);
      c.save(); c.globalAlpha = .22 * wv; c.fillStyle = '#1a1020'; c.fillRect(0, 0, U.W, U.H);
      c.globalAlpha = .55 * wv; c.fillStyle = '#ffe9a0'; c.font = '9px "Malgun Gothic"'; c.textAlign = 'center'; c.fillText('— 화살비 —', U.W / 2, 30); c.restore();
    }
    c.save(); c.lineWidth = 1.5;
    for (i = 0; i < r.drops.length; i++) {
      d = r.drops[i];
      disc(c, 'rgba(255,230,150,.22)', d.tx, d.ty + 4, d.z * DZ, 3);
      c.strokeStyle = 'rgba(244,230,180,.92)';
      proj(d.x + 1.5, d.y - 24, d.z * DZ); c.beginPath(); c.moveTo(PX, PY); proj(d.x, d.y, d.z * DZ); c.lineTo(PX, PY); c.stroke();
      c.fillStyle = '#fff'; c.fillRect(PX - 1, PY - 1, 2, 3);
    }
    c.restore();
  }
  // 깊이를 적지 않은 이펙트(숫자·먼지)는 가장 가까운 인물의 깊이를 물려받는다
  function fxZ(g, p) {
    if (p.z) return p.z;
    if (p._z === undefined) {
      var best = 70, z = g.player.z, i, e, d;
      d = Math.abs(p.x - g.player.x - 6) + Math.abs(p.y - g.player.y - 10) * .4; if (d < best) best = d;
      for (i = 0; i < g.enemies.length; i++) { e = g.enemies[i]; d = Math.abs(p.x - e.x - 6) + Math.abs(p.y - e.y - 10) * .4; if (d < best) { best = d; z = e.z; } }
      p._z = z || 0;
    }
    return p._z;
  }
  function effects(c, g) {
    var F = U.fx, list = F.list, one = [null];
    F.list = one;
    try {
      for (var i = 0; i < list.length; i++) {
        var p = list[i]; one[0] = p;
        proj(p.x, p.y, fxZ(g, p) * DZ);
        if (PX < -120 || PX > U.W + 120 || PY < -120 || PY > U.H + 120) continue;
        c.save(); c.translate(PX, PY); c.scale(PS, PS);
        F.draw(c, p.x, p.y - (p.z || 0) * U.DEPTH);
        c.restore();
      }
    } finally { F.list = list; }
  }
  function weather(c, w) {
    var th = w.themeAt(V.x), t = U.now(), i;
    if (th.snow) {
      c.fillStyle = 'rgba(245,250,255,.8)';
      for (i = 0; i < 80; i++) { var s = .6 + i % 5 * .3; c.fillRect(((i * 97 + t * 26 * s - V.x * s) % 500 + 500) % 500 - 10, (i * 53 + t * 40 * s) % 280, s > 1.2 ? 2 : 1, s > 1.2 ? 2 : 1); }
    } else {
      for (i = 0; i < 4; i++) {                             // 낮게 깔린 안개 — 가장자리가 풀리는 타원
        c.save(); c.translate(((i * 171 + t * (7 + i * 3) - V.x * 1.15) % 760 + 760) % 760 - 140, 40 + i * 66); c.scale(1, .22);
        var m = c.createRadialGradient(0, 0, 10, 0, 0, 140); m.addColorStop(0, th.mist); m.addColorStop(1, 'rgba(0,0,0,0)');
        c.fillStyle = m; c.fillRect(-140, -140, 280, 280); c.restore();
      }
    }
  }

  // ───────────────────────── 한 장면
  function render(g, c) {
    var w = g.world, p = g.player, i, it;
    var half = U.W / 2 * 1.5, a = Math.max(0, Math.floor((V.x - half) / T)), b = Math.min(w.tw - 1, Math.ceil((V.x + half) / T));
    ox = U.camera.ox(); oy = U.camera.oy();
    c.save(); c.imageSmoothingEnabled = false;
    bg(c, w, g); pitFloor(c, w, a, b);
    var rs = runs(w, a, b);                                 // 바깥쪽 → 가운데 순서로 그려야 앞이 뒤를 가린다
    rs.sort(function (m, n) { return Math.abs((n.a + n.b) * T / 2 - V.x) - Math.abs((m.a + m.b) * T / 2 - V.x); });
    for (i = 0; i < rs.length; i++) ground(c, w, rs[i]);
    scenery(c, w, a, b, true);
    var P = pal(w.themeAt(V.x)), fg = c.createLinearGradient(0, 0, 0, 80);   // 먼 쪽 공기
    fg.addColorStop(0, P.fog); fg.addColorStop(1, 'rgba(0,0,0,0)');
    c.save(); c.globalAlpha = .75; c.fillStyle = fg; c.fillRect(0, 0, U.W, 80); c.restore();

    // 출구 · 경공 고리
    if (!g.bossSpawn) {
      proj(w.exitX, w.groundY(w.exitX), DZ / 2);
      if (PX > -20 && PX < U.W + 20) {
        top(c, 'rgba(190,215,255,' + (.28 + .12 * Math.sin(U.now() * 4)).toFixed(2) + ')', w.exitX - 5, w.exitX + 5, w.groundY(w.exitX) - .5, 0, DZ);
        proj(w.exitX, w.groundY(w.exitX) - 30, DZ / 2); c.fillStyle = 'rgba(220,232,255,.9)'; c.font = '12px "Malgun Gothic"'; c.textAlign = 'center'; c.fillText('→', PX, PY);
      }
    }

    // 그릴 것 모으기 → 발판 아래 / 위로 나눈다
    var plats = platList(w, a, b), list = [], rains = [];
    function under(x, y) { for (var q = 0; q < plats.length; q++) if (x > plats[q].a - 4 && x < plats[q].b + 4 && y > plats[q].y + 3) return true; return false; }
    function add(o, x, y, z, k) { list.push({ o: o, x: x, y: y, z: z, k: k, u: under(x, y) }); }
    for (i = 0; i < w.deco.length; i++) { it = w.deco[i]; if (it.x > V.x - half && it.x < V.x + half) add(it, it.x, it.y, it.z, 0); }
    for (i = 0; i < g.pickups.length; i++) { it = g.pickups[i]; if (!it.taken) add(it, it.x + 4, footY(it), it.z || 0, 1); }
    for (i = 0; i < g.enemies.length; i++) { it = g.enemies[i]; add(it, it.x + it.w / 2, footY(it), it.z || 0, 2); }
    for (i = 0; i < g.projectiles.length; i++) { it = g.projectiles[i]; if (it.kind === 'rain' && it.drops) rains.push(it); else add(it, it.x + (it.w || 0) / 2, it.y + (it.h || 0) / 2, it.z || 0, 3); }
    add(p, p.x + p.w / 2, footY(p), p.z || 0, 2);
    list.sort(function (m, n) { return n.z - m.z; });

    var keep = U.drawShadow; U.drawShadow = function () {};     // 2D 그림자 대신 바닥에 눕는 그림자를 쓴다
    try {
      var pass = function (u) {
        var j, e;
        for (j = 0; j < list.length; j++) { e = list[j]; if (e.u === u && e.k > 1 && !e.o.dead) shadow(c, w, e.x, e.y, e.z, e.k === 3 ? 4 : e.o.w * .72); }
        for (j = 0; j < list.length; j++) {
          e = list[j]; if (e.u !== u) continue;
          if (e.k === 0) { proj(e.x, e.y, e.z * DZ); if (PX > -40 && PX < U.W + 40) decor(c, w, e.x, e.y, e.z * DZ, e.o.s * .8, e.o.k, w.themeAt(e.x)); }
          else billboard(c, e.o, e.x, e.y, e.z);
        }
      };
      for (i = 0; i < plats.length; i++) {                     // 발판 그림자
        var fy = floorUnder(w, (plats[i].a + plats[i].b) / 2, plats[i].y + T + 4);
        if (fy !== null && !(w.crossing && plats[i].a >= w.crossing.x0 * T && plats[i].b <= (w.crossing.x1 + 1) * T)) top(c, 'rgba(0,0,0,.20)', plats[i].a - 6, plats[i].b - 6, fy, 0, DZ);
      }
      pass(true);
      // 발판이 아래의 인물을 가리지 않게 — 플레이어가 밑에 있으면 거의 투명, 적이 있으면 반투명
      var ghostOf = function (pl) {
        var a2 = 0, j, e, up;
        for (j = 0; j < list.length; j++) {
          e = list[j]; if (e.k !== 2 || e.o.dead || e.y <= pl.y + 3) continue;
          up = (e.y - pl.y) * .7;                              // 높은 발판일수록 화면에서 옆·위로 더 비껴 보인다
          if (e.x < pl.a - 26 - up * .4 || e.x > pl.b + 26 + up * .4) continue;
          if (e.o === p) return .28; a2 = .5;
        }
        return a2;
      };
      for (i = 0; i < plats.length; i++) drawPlat(c, w, plats[i], ghostOf(plats[i]));
      pass(false);
    } finally { U.drawShadow = keep; }

    for (i = 0; i < w.anchors.length; i++) {                  // 경공 고리 — 플레이어와 같은 깊이에 띄운다
      it = w.anchors[i]; if (Math.abs(it.x - V.x) > half) continue;
      proj(it.x, it.y, p.z * DZ); c.strokeStyle = 'rgba(190,220,255,.55)'; c.lineWidth = 1.2;
      c.beginPath(); c.arc(PX, PY, 4 * PS, 0, 6.3); c.stroke();
    }
    if (p.state === 'wire' && p.anchor) {
      c.strokeStyle = 'rgba(220,235,255,.85)'; c.lineWidth = 1; c.beginPath();
      proj(p.x + 6, p.y + 8, p.z * DZ); c.moveTo(PX, PY); proj(p.anchor.x, p.anchor.y, p.z * DZ); c.lineTo(PX, PY); c.stroke();
    }
    if (U.drawGates3D) U.drawGates3D(c, g, V);
    scenery(c, w, a, b, false);
    effects(c, g);
    for (i = 0; i < rains.length; i++) rain(c, rains[i]);
    weather(c, w);
    if (g.save.magi > 30) {                                   // 마기 침식
      var v = c.createRadialGradient(U.W / 2, U.H / 2, 60, U.W / 2, U.H / 2, 250);
      v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(107,45,92,' + ((g.save.magi - 30) / 70 * .55).toFixed(3) + ')');
      c.fillStyle = v; c.fillRect(0, 0, U.W, U.H);
    }
    c.restore();
  }

  // ───────────────────────── 카메라 · 전환
  V.step = function (g, dt) {
    var p = g.player, w = g.world; if (!p || !w) return;
    var gx = U.clamp(p.x + p.w / 2, U.W / 2, Math.max(U.W / 2, w.w - U.W / 2)), gy = footY(p), gz = DZ / 2 + (p.z - .5) * DZ * .4;
    var f = p.dead || gy > w.h ? null : floorUnder(w, p.x + p.w / 2, gy);
    if (f !== null) gy = gy * .45 + f * .55; else gy = V.y;       // 점프할 때 카메라가 덜 출렁이게, 추락은 따라가지 않는다
    if (V.world !== w || Math.abs(gx - V.x) > 420) { V.world = w; V.x = gx; V.y = f !== null ? gy : footY(p); V.z = gz; return; }
    V.x = U.lerp(V.x, gx, 1 - Math.pow(.001, dt)); V.y = U.lerp(V.y, gy, 1 - Math.pow(.02, dt)); V.z = U.lerp(V.z, gz, 1 - Math.pow(.02, dt));
  };
  V.toggle = function () { V.on = !V.on; V.pop = 1.8; U.audio.sfx('star'); };

  var buf = null, bctx = null;
  /* game.js 의 draw 가 부른다. true 를 돌려주면 3D 가 화면을 다 덮은 것 */
  V.draw = function (g, c, draw2D) {
    if (V.k <= 0) { draw2D(); return; }
    var e = V.k * V.k * (3 - 2 * V.k), an = PITCH0 + (PITCH - PITCH0) * e;
    sn = Math.sin(an); cs = Math.cos(an);                     // 전환 중에는 카메라가 옆에서 위로 솟아오른다
    if (V.world !== g.world) V.step(g, 0);
    if (V.k >= 1) { render(g, c); return; }
    draw2D();
    if (!buf) { buf = document.createElement('canvas'); buf.width = U.W; buf.height = U.H; bctx = buf.getContext('2d'); }
    render(g, bctx);
    c.save(); c.globalAlpha = U.clamp(V.k * 2.2, 0, 1); c.drawImage(buf, 0, 0); c.restore();
  };

  // K 는 히트스톱·대사·메뉴 중에도 듣도록, 입력을 비우는 순간에 확인한다
  var flush = U.input.flush;
  U.input.flush = function () {
    var g = U.scene;
    if (g instanceof U.Game) {
      if (this.pressed.view) V.toggle();
      V.k = U.clamp(V.k + (V.on ? 1 : -1) * U.STEP / DUR, 0, 1);
      if (V.pop > 0) V.pop -= U.STEP;
      if (V.k > 0) V.step(g, U.STEP);
    }
    return flush.apply(this, arguments);
  };
  var gd = U.Game.prototype.draw;
  U.Game.prototype.draw = function (c) {
    var r = gd.apply(this, arguments);
    if (V.pop > 0) {
      c.save(); c.globalAlpha = Math.min(1, V.pop * 2); c.font = 'bold 9px "Malgun Gothic"'; c.textAlign = 'center';
      c.fillStyle = 'rgba(8,6,12,.75)'; c.fillRect(U.W / 2 - 70, 76, 140, 14);
      c.fillStyle = '#bfe0ff'; c.fillText((V.on ? '3D 탑뷰' : '2D 횡스크롤') + '   ([K] 전환)', U.W / 2, 86); c.restore();
    }
    return r;
  };
})();
