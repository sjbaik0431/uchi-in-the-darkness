/* 우치 인 더 다크니스 — 월드
   시드 기반 절차적 스테이지 생성 · 타일 충돌 · 3레이어 패럴랙스 배경 */

/* 지형은 캐릭터보다 반드시 어둡고 채도가 낮아야 한다 — 그래야 인물이 화면에서 읽힌다 */
U.THEMES = {
  ruin:    { sky: ['#1a1420', '#2b2030'], hill: ['#241c2c', '#2e2436', '#3a2e42'],
             ground: '#2a2220', top: '#463a30', deco: 'ruin',  mist: 'rgba(140,120,150,.10)' },
  mountain:{ sky: ['#101828', '#1e2c40'], hill: ['#16202e', '#1e2c3c', '#2a3c4e'],
             ground: '#20261f', top: '#3a5238', deco: 'pine',  mist: 'rgba(150,180,200,.12)' },
  river:   { sky: ['#141c2a', '#26364c'], hill: ['#1a2432', '#243244', '#324456'],
             ground: '#282720', top: '#4e4a36', deco: 'reed',  mist: 'rgba(170,190,210,.16)' },
  liaodong:{ sky: ['#1c1420', '#32203a'], hill: ['#221830', '#2e2040', '#3c2a50'],
             ground: '#251e2c', top: '#43334c', deco: 'banner', mist: 'rgba(107,45,92,.14)' },
  altar:   { sky: ['#0c0a12', '#1e1024'], hill: ['#140e1c', '#1c1226', '#281a34'],
             ground: '#1a1522', top: '#33263f', deco: 'pillar', mist: 'rgba(107,45,92,.22)' }
};

U.World = function (cfg) {
  this.cfg = cfg;
  this.theme = U.THEMES[cfg.theme] || U.THEMES.mountain;
  this.rng = new U.RNG(cfg.seed);
  this.tw = cfg.len; this.th = 26;
  this.w = this.tw * U.TILE; this.h = this.th * U.TILE;
  this.grid = [];
  this.spawns = [];
  this.anchors = [];
  this.deco = [];
  this.build();
};

U.World.prototype.build = function () {
  var r = this.rng, T = this.tw, H = this.th;
  var g = this.grid;
  for (var y = 0; y < H; y++) { g[y] = []; for (var x = 0; x < T; x++) g[y][x] = 0; }

  // ── 지형: 높이맵 워크
  // 한 칸당 높이 변화를 ±1타일로 제한한다 → 어떤 경사든 반드시 걸어서 넘을 수 있다.
  // (한 번에 여러 타일 솟구치면 점프로도 못 넘는 막다른 길이 생긴다)
  var gh = [], h = 18, target = 18, hold = 0, x;
  for (x = 0; x < T; x++) {
    if (x > 6 && x < T - 18) {
      if (--hold <= 0) {
        target = U.clamp(h + r.int(-4, 4), 9, 21);
        hold = r.int(5, 16);
      }
      if (h < target) h++; else if (h > target) h--;
    }
    gh.push(h);
  }
  // 보스 아레나: 마지막 16타일은 평평하게
  for (x = T - 16; x < T; x++) gh[x] = gh[T - 17];
  for (x = 0; x < 8; x++) gh[x] = gh[8];

  // ── 낭떠러지(구덩이)
  var pits = [];
  if (this.cfg.pits !== false) {
    // 구덩이 폭은 점프 사거리(약 90px = 5.6타일) 안쪽으로 제한한다
    for (x = 14; x < T - 22; x += r.int(16, 30)) {
      var pw = r.int(2, 3);
      pits.push([x, x + pw]);
      x += pw;
    }
    // 구덩이 양쪽을 같은 높이로 평탄화한다.
    // (건너편이 더 높으면 점프로 절대 못 넘는 구간이 생긴다)
    var level = function () {
      for (var q = 0; q < pits.length; q++) {
        var a = pits[q][0], b = pits[q][1];
        var lv = gh[U.clamp(a - 1, 0, T - 1)];
        for (var c = Math.max(0, a - 3); c < Math.min(T, b + 3); c++) gh[c] = lv;
      }
    };
    level();
    for (x = 1; x < T; x++) {              // 경사 재보정 (한 칸당 ±1 유지)
      if (gh[x] > gh[x - 1] + 1) gh[x] = gh[x - 1] + 1;
      else if (gh[x] < gh[x - 1] - 1) gh[x] = gh[x - 1] - 1;
    }
    level();
  }
  var inPit = function (px) {
    for (var i = 0; i < pits.length; i++) if (px >= pits[i][0] && px < pits[i][1]) return true;
    return false;
  };

  this.hasGround = [];
  for (x = 0; x < T; x++) {
    this.hasGround[x] = !inPit(x);
    if (inPit(x)) continue;
    for (var yy = gh[x]; yy < H; yy++) g[yy][x] = (yy === gh[x]) ? 2 : 1;  // 2 = 지표면
  }
  this.gh = gh;

  // ── 떠 있는 발판
  var pd = this.cfg.platforms === undefined ? .5 : this.cfg.platforms;
  for (x = 10; x < T - 18; x++) {
    if (!r.chance(.055 * pd * 2)) continue;
    var py = gh[x] - r.int(4, 8), pw2 = r.int(3, 6);
    if (py < 4) continue;
    for (var k = 0; k < pw2 && x + k < T; k++) g[py][x + k] = 3;   // 3 = 통과 가능 발판
    x += pw2 + 2;
  }

  // ── 경공 앵커 (구덩이 위 · 높은 곳)
  for (var i = 0; i < pits.length; i++) {
    var cxp = Math.floor((pits[i][0] + pits[i][1]) / 2);
    this.anchors.push({ x: cxp * U.TILE + 8, y: (gh[cxp] - 9) * U.TILE });
  }
  for (x = 12; x < T - 18; x += r.int(16, 30)) {
    this.anchors.push({ x: x * U.TILE + 8, y: (gh[x] - r.int(7, 10)) * U.TILE });
  }

  // ── 적 배치
  var mix = this.cfg.enemies || ['sword'];
  var count = this.cfg.enemyCount || 14;
  var placed = 0, tries = 0;
  while (placed < count && tries++ < 600) {
    x = r.int(16, T - 20);
    if (inPit(x) || inPit(x + 1)) continue;
    var ty = gh[x];
    var tooClose = this.spawns.some(function (s) { return Math.abs(s.x / U.TILE - x) < 5; });
    if (tooClose) continue;
    this.spawns.push({ type: r.pick(mix), x: x * U.TILE, y: (ty - 3) * U.TILE });
    placed++;
  }

  // ── 광물 · 회복
  for (i = 0; i < (this.cfg.ore || 6); i++) {
    x = r.int(10, T - 20);
    if (inPit(x)) continue;
    this.spawns.push({ type: 'ore', x: x * U.TILE, y: (gh[x] - 1) * U.TILE - 4 });
  }
  for (i = 0; i < 5; i++) {
    x = r.int(12, T - 20);
    if (inPit(x)) continue;
    this.spawns.push({ type: 'herb', x: x * U.TILE, y: (gh[x] - 1) * U.TILE - 4 });
  }
  // 정화천 — 마기를 씻는 샘
  if (this.cfg.spring !== false) {
    x = Math.floor(T * 0.55);
    while (inPit(x)) x++;
    this.spawns.push({ type: 'spring', x: x * U.TILE, y: (gh[x] - 2) * U.TILE });
  }

  // ── 보스
  if (this.cfg.boss) {
    this.spawns.push({ type: 'boss:' + this.cfg.boss, x: (T - 8) * U.TILE, y: (gh[T - 8] - 4) * U.TILE });
    this.bossGate = (T - 20) * U.TILE;
  }
  this.exitX = (T - 3) * U.TILE;

  // ── 장식
  for (x = 2; x < T; x += 2) {
    if (inPit(x)) continue;
    if (!r.chance(.34)) continue;
    this.deco.push({ x: x * U.TILE + r.int(-6, 6), y: gh[x] * U.TILE, k: r.int(0, 2), s: r.range(.7, 1.35) });
  }
  // 배경 능선 3겹
  this.ridges = [];
  for (var L = 0; L < 3; L++) {
    var pts = [], yBase = 120 + L * 26, amp = 46 - L * 12;
    for (var p = 0; p <= 40; p++) {
      pts.push(yBase - Math.abs(Math.sin(p * (0.4 + L * .21) + L * 2.1)) * amp - r.range(0, 10));
    }
    this.ridges.push(pts);
  }
};

// ───────────────────────────────────────────── 충돌
U.World.prototype.tile = function (tx, ty) {
  if (ty < 0) return 0;
  if (ty >= this.th) return 0;          // 맵 아래는 비어 있다 — 구덩이는 낙사 처리된다
  if (tx < 0 || tx >= this.tw) return 1; // 좌우 끝은 벽
  return this.grid[ty][tx];
};
U.World.prototype.solidAt = function (px, py, dropping) {
  var t = this.tile(Math.floor(px / U.TILE), Math.floor(py / U.TILE));
  if (t === 1 || t === 2) return true;
  return false;
};
// 통과 가능 발판: 아래에서 위로는 통과, 위에서 내려올 때만 지지
U.World.prototype.platformAt = function (px, py) {
  return this.tile(Math.floor(px / U.TILE), Math.floor(py / U.TILE)) === 3;
};

/* 엔티티 이동 + 타일 충돌 해결. e = {x,y,w,h,vx,vy,onGround,dropThru} */
U.World.prototype.move = function (e, dt) {
  var i, steps, sx, sy;
  // 안전 장치 — 낙하 속도와 좌표를 반드시 유한하게 묶는다.
  // (월드 밖으로 떨어지면 vy 가 무한히 커지고 이동 분할 루프가 폭주한다)
  if (!(e.vy < U.MAXFALL)) e.vy = U.MAXFALL;
  if (!(e.vx > -900)) e.vx = -900;
  if (!(e.vx < 900)) e.vx = 900;
  e.x = U.clamp(e.x, 0, this.w - e.w);

  // 끼임 해제 — 지형 안에 파묻힌 엔티티는 위로 밀어낸다.
  // (넉백·리스폰으로 벽 안에 박히면 공격이 닿지 않아 진행이 멈춘다)
  if (this.hitSolid(e)) {
    for (var u = 0; u < 48 && this.hitSolid(e); u++) e.y -= 3;
    e.vy = 0;
  }
  // 수평
  var mx = e.vx * dt;
  steps = Math.min(40, Math.ceil(Math.abs(mx) / 6) || 1); sx = mx / steps;
  for (i = 0; i < steps; i++) {
    e.x += sx;
    if (this.hitSolid(e)) {
      // 계단 보정 — 1타일 이하의 턱은 자동으로 올라선다
      var lifted = false;
      for (var up = 2; up <= 18; up += 2) {
        e.y -= up;
        if (!this.hitSolid(e)) { lifted = true; break; }
        e.y += up;
      }
      if (!lifted) { e.x -= sx; e.vx = 0; break; }
    }
  }
  // 수직
  var my = e.vy * dt;
  steps = Math.min(40, Math.ceil(Math.abs(my) / 6) || 1); sy = my / steps;
  e.onGround = false;
  for (i = 0; i < steps; i++) {
    var prevBottom = e.y + e.h;
    e.y += sy;
    if (this.hitSolid(e)) {
      e.y -= sy;
      if (sy > 0) e.onGround = true;
      e.vy = 0; break;
    }
    // 발판 착지 판정 (하강 중 + 이전 프레임엔 발판 위였을 때)
    if (sy > 0 && !e.dropThru) {
      var b = e.y + e.h;
      var tyNow = Math.floor(b / U.TILE);
      if (Math.floor(prevBottom / U.TILE) < tyNow) {
        for (var px = e.x + 2; px <= e.x + e.w - 2; px += 6) {
          if (this.platformAt(px, b)) {
            e.y = tyNow * U.TILE - e.h; e.vy = 0; e.onGround = true; break;
          }
        }
      }
    }
  }
  // 접지 확인 — 속도가 0이면 위 루프에서 충돌이 안 잡혀 onGround 가 깜빡인다
  if (!e.onGround && e.vy >= 0) {
    var by = e.y + e.h + 1;
    for (var gx = e.x + 2; gx <= e.x + e.w - 2; gx += 5) {
      if (this.solidAt(gx, by) || (!e.dropThru && this.platformAt(gx, by))) { e.onGround = true; break; }
    }
  }
  if (e.y > this.h + 60) e.fell = true;
};

U.World.prototype.hitSolid = function (e) {
  for (var px = e.x + 1; px <= e.x + e.w - 1; px += 6)
    for (var py = e.y + 1; py <= e.y + e.h - 1; py += 6)
      if (this.solidAt(px, py)) return true;
  // 모서리 보정
  return this.solidAt(e.x + e.w - 1, e.y + e.h - 1) || this.solidAt(e.x + 1, e.y + e.h - 1);
};

U.World.prototype.groundY = function (px) {
  var tx = U.clamp(Math.floor(px / U.TILE), 0, this.tw - 1);
  return (this.gh[tx] || 18) * U.TILE;
};

/* 추락 후 복귀 지점 — 구덩이 가장자리가 아니라, 앞뒤로 여유가 있는 확실한 땅을 찾는다.
   (가장자리에 되살리면 곧바로 다시 떨어져 무한 추락 루프가 된다) */
U.World.prototype.safeGround = function (x) {
  var tx = U.clamp(Math.floor(x / U.TILE), 2, this.tw - 3);
  for (var d = 0; d < this.tw; d++) {
    for (var s = 0; s < 2; s++) {
      var t = s ? tx + d : tx - d;
      if (t < 2 || t > this.tw - 3) continue;
      if (this.hasGround[t - 2] && this.hasGround[t - 1] && this.hasGround[t] &&
          this.hasGround[t + 1] && this.hasGround[t + 2])
        return { x: t * U.TILE + 2, y: this.gh[t] * U.TILE };
    }
  }
  return { x: 64, y: this.groundY(64) };
};

U.World.prototype.nearestAnchor = function (x, y, dir) {
  var best = null, bd = 1e9;
  for (var i = 0; i < this.anchors.length; i++) {
    var a = this.anchors[i];
    if (a.y > y + 8) continue;                       // 위쪽만
    if (dir && U.sign(a.x - x) === -dir && Math.abs(a.x - x) > 24) continue;
    var d = Math.hypot(a.x - x, (a.y - y) * .8);
    if (d < 150 && d < bd) { bd = d; best = a; }
  }
  return best;
};

// ───────────────────────────────────────────── 렌더
U.World.prototype.drawBG = function (ctx, cx, cy, magi) {
  var th = this.theme;
  var grd = ctx.createLinearGradient(0, 0, 0, U.H);
  grd.addColorStop(0, th.sky[0]); grd.addColorStop(1, th.sky[1]);
  ctx.fillStyle = grd; ctx.fillRect(0, 0, U.W, U.H);

  // 마기 침식 — 화면 가장자리가 자주색으로 물든다
  if (magi > 30) {
    var a = (magi - 30) / 70;
    var v = ctx.createRadialGradient(U.W / 2, U.H / 2, 60, U.W / 2, U.H / 2, 250);
    v.addColorStop(0, 'rgba(0,0,0,0)');
    v.addColorStop(1, 'rgba(107,45,92,' + (a * .55).toFixed(3) + ')');
    ctx.fillStyle = v; ctx.fillRect(0, 0, U.W, U.H);
  }

  // 능선 3겹 (패럴랙스)
  for (var L = 0; L < 3; L++) {
    var par = 0.12 + L * 0.16;
    var off = -cx * par;
    ctx.fillStyle = th.hill[L];
    ctx.beginPath();
    ctx.moveTo(0, U.H);
    var pts = this.ridges[L], span = 42;
    for (var p = 0; p < pts.length; p++) {
      var X = off % (span * 2) + p * span;
      ctx.lineTo(X, pts[p] + 40 - cy * par * .35);
    }
    ctx.lineTo(U.W + 60, U.H); ctx.closePath(); ctx.fill();
  }
  ctx.fillStyle = th.mist;
  ctx.fillRect(0, U.H * 0.45, U.W, U.H * 0.55);
};

U.World.prototype.draw = function (ctx, cx, cy) {
  var th = this.theme, T = U.TILE;
  var x0 = Math.max(0, Math.floor(cx / T) - 1), x1 = Math.min(this.tw - 1, Math.ceil((cx + U.W) / T));
  var y0 = Math.max(0, Math.floor(cy / T) - 1), y1 = Math.min(this.th - 1, Math.ceil((cy + U.H) / T));

  // 장식 (지형 뒤)
  for (var i = 0; i < this.deco.length; i++) {
    var d = this.deco[i];
    if (d.x < cx - 40 || d.x > cx + U.W + 40) continue;
    this.drawDeco(ctx, d.x - cx, d.y - cy, d);
  }

  for (var y = y0; y <= y1; y++) {
    for (var x = x0; x <= x1; x++) {
      var t = this.grid[y][x];
      if (!t) continue;
      var px = x * T - cx, py = y * T - cy;
      if (t === 3) {                       // 발판
        ctx.fillStyle = th.top; ctx.fillRect(px, py, T, 4);
        ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.fillRect(px, py + 4, T, 2);
        continue;
      }
      ctx.fillStyle = t === 2 ? th.top : th.ground;
      ctx.fillRect(px, py, T, T);
      if (t === 2) {
        ctx.fillStyle = 'rgba(255,255,255,.09)'; ctx.fillRect(px, py, T, 2);
        ctx.fillStyle = th.ground; ctx.fillRect(px, py + 6, T, T - 6);
        if ((x * 7 + y) % 3 === 0) { ctx.fillStyle = 'rgba(0,0,0,.20)'; ctx.fillRect(px + 5, py + 2, 4, 3); }
      } else {
        // 깊이감 — 아래로 갈수록 어두워진다
        var depth = Math.min(.45, (y - this.gh[x]) * .05);
        ctx.fillStyle = 'rgba(0,0,0,' + depth.toFixed(2) + ')';
        ctx.fillRect(px, py, T, T);
        if ((x + y) % 5 === 0) { ctx.fillStyle = 'rgba(0,0,0,.22)'; ctx.fillRect(px + 3, py + 4, 6, 4); }
      }
    }
  }

  // 경공 앵커
  for (i = 0; i < this.anchors.length; i++) {
    var a = this.anchors[i];
    if (a.x < cx - 20 || a.x > cx + U.W + 20) continue;
    ctx.save();
    ctx.strokeStyle = 'rgba(200,220,255,.55)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.arc(a.x - cx, a.y - cy, 4, 0, 6.3); ctx.stroke();
    ctx.fillStyle = 'rgba(200,220,255,.25)';
    ctx.beginPath(); ctx.arc(a.x - cx, a.y - cy, 2, 0, 6.3); ctx.fill();
    ctx.restore();
  }
};

U.World.prototype.drawDeco = function (ctx, x, y, d) {
  var k = this.theme.deco, s = d.s;
  ctx.save();
  if (k === 'pine') {                       // 소나무
    ctx.fillStyle = '#241c1a';
    ctx.fillRect(x - 1, y - 22 * s, 3, 22 * s);
    ctx.fillStyle = ['#22301f', '#1b2818', '#2a3a24'][d.k];
    for (var i = 0; i < 3; i++) {
      var w = (14 - i * 3) * s, h = 9 * s, yy = y - (12 + i * 8) * s;
      ctx.beginPath(); ctx.moveTo(x, yy - h); ctx.lineTo(x - w, yy); ctx.lineTo(x + w, yy);
      ctx.closePath(); ctx.fill();
    }
  } else if (k === 'ruin') {                // 무너진 기둥·기와
    ctx.fillStyle = ['#3a3038', '#2e262e', '#443a40'][d.k];
    ctx.fillRect(x - 4 * s, y - 16 * s, 8 * s, 16 * s);
    ctx.fillStyle = 'rgba(0,0,0,.3)'; ctx.fillRect(x - 4 * s, y - 16 * s, 8 * s, 3);
  } else if (k === 'reed') {                // 갈대
    ctx.strokeStyle = ['#5a5a3a', '#6a6444', '#4a4a30'][d.k]; ctx.lineWidth = 1;
    for (var j = 0; j < 4; j++) {
      ctx.beginPath(); ctx.moveTo(x + j * 3 - 4, y);
      ctx.quadraticCurveTo(x + j * 3 - 2, y - 10 * s, x + j * 3 + 3, y - 15 * s);
      ctx.stroke();
    }
  } else if (k === 'banner') {              // 마교 깃발
    ctx.fillStyle = '#1a1420'; ctx.fillRect(x, y - 30 * s, 2, 30 * s);
    ctx.fillStyle = '#6B2D5C'; ctx.fillRect(x + 2, y - 28 * s, 9 * s, 15 * s);
    ctx.fillStyle = '#3FBFA0'; ctx.fillRect(x + 5 * s, y - 23 * s, 3, 3);
  } else {                                  // 제단 기둥
    ctx.fillStyle = ['#2a1e30', '#342444', '#241a2c'][d.k];
    ctx.fillRect(x - 5 * s, y - 34 * s, 10 * s, 34 * s);
    ctx.fillStyle = '#6B2D5C'; ctx.fillRect(x - 5 * s, y - 34 * s, 10 * s, 3);
  }
  ctx.restore();
};
