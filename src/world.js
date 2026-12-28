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
             ground: '#1a1522', top: '#33263f', deco: 'pillar', mist: 'rgba(107,45,92,.22)' },

  // ── 추가 전장 ──────────────────────────────────────────────
  waterfall: { sky: ['#0e1a26', '#1c3242'], hill: ['#132330', '#1b3242', '#264354'],
             ground: '#232a2e', top: '#3a5a52', deco: 'fall',
             mist: 'rgba(190,225,240,.20)', water: true },
  // 숲은 어둡되 층 사이 명암차를 남긴다 — 다 어두우면 입체가 사라진다
  forest:  { sky: ['#101d16', '#27402e'], hill: ['#1a2c20', '#26402c', '#38583e'],
             ground: '#1d2419', top: '#33512f', deco: 'forest', mist: 'rgba(150,195,160,.16)' },
  grass:   { sky: ['#141d24', '#2a3a3a'], hill: ['#1a2620', '#24342a', '#334834'],
             ground: '#2a2a1e', top: '#4d6236', deco: 'grass', mist: 'rgba(200,210,160,.10)' },

  // 백두산 설산 — 푸른 밤하늘 아래 흰 능선, 눈보라
  snow:    { sky: ['#142038', '#5a7898'], hill: ['#8aa0bc', '#a8bcd4', '#c8d8ea'],
             ground: '#7e90a8', top: '#e6eef8', deco: 'snowpine', mist: 'rgba(230,240,255,.26)', snow: true },
  // 만주 고원 — 끝없이 트인 지평선, 바람에 눕는 풀
  plateau: { sky: ['#1a2a4a', '#9a7a5e'], hill: ['#3a4a38', '#4e6040', '#68804a'],
             ground: '#4a4a26', top: '#8c9a46', deco: 'steppe', mist: 'rgba(235,205,150,.14)', wind: true }
};

/* 색 보간 — 구역 경계의 배경색 전환과 대기 원근(하늘색에 섞기)에 쓴다.
   '#rrggbb' 와 'rgb(r,g,b)' 를 모두 받는다. */
U.parseCol = function (c) {
  if (c.charAt(0) === '#') {
    var v = parseInt(c.slice(1), 16);
    return [(v >> 16) & 255, (v >> 8) & 255, v & 255];
  }
  var m = c.match(/\d+/g);
  return m ? [+m[0], +m[1], +m[2]] : [0, 0, 0];
};
U.mixRGB = function (a, b, t) {
  var A = U.parseCol(a), B = U.parseCol(b);
  return 'rgb(' + Math.round(A[0] * (1 - t) + B[0] * t) + ',' +
                  Math.round(A[1] * (1 - t) + B[1] * t) + ',' +
                  Math.round(A[2] * (1 - t) + B[2] * t) + ')';
};
U.mixHex = U.mixRGB;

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
  // ── 강 건너기(도하) — 넓은 물목 위에 징검돌 발판만 놓는다.
  //    구덩이 양쪽을 같은 높이로 맞추고, 발판 간격은 점프 사거리 안(1~2칸)으로 제한한다.
  var cross = this.cfg.crossing, crossPlat = [];
  if (cross) {
    var ca = Math.round(cross.at * T), cb = ca + cross.w;
    pits = pits.filter(function (pp) { return pp[1] < ca - 5 || pp[0] > cb + 5; });
    var lv0 = gh[ca - 1];
    for (x = ca - 4; x < cb + 4; x++) gh[x] = lv0;
    for (x = ca - 5; x >= 1; x--) gh[x] = U.clamp(gh[x], gh[x + 1] - 1, gh[x + 1] + 1);
    for (x = cb + 4; x < T; x++) gh[x] = U.clamp(gh[x], gh[x - 1] - 1, gh[x - 1] + 1);
    for (x = T - 16; x < T; x++) gh[x] = gh[T - 17];
    pits.push([ca, cb]);
    // 징검돌: 폭 4칸, 간격 1칸, 높이는 모두 지면 위 2칸(32px) — 가볍게 점프 한 번으로 오른다
    for (var cp = 0; ca + 1 + cp * 5 + 4 <= cb + 1; cp++) crossPlat.push([ca + 1 + cp * 5, lv0 - 2]);
    this.crossing = { x0: ca, x1: cb };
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
    // 사람이 오를 수 있는 높이로 낮춘다: 3칸(1단 점프) · 4~5칸(2단 점프). 판자 폭 안에서 가장 높은 땅이 기준
    var hiG = 99, upH = [3, 3, 4, 5, 5][gh[x] - py - 4];
    for (var hk = 0; hk < pw2 && x + hk < T; hk++) hiG = Math.min(hiG, gh[x + hk]);
    py = Math.max(4, hiG - upH);
    if (this.crossing && x > this.crossing.x0 - 8 && x < this.crossing.x1 + 8) continue;   // 도하 구간 위에는 다른 발판을 두지 않는다 (난수 소비는 그대로 둔다)
    for (var k = 0; k < pw2 && x + k < T; k++) g[py][x + k] = 3;   // 3 = 통과 가능 발판
    x += pw2 + 2;
  }
  crossPlat.forEach(function (cp2) {            // 도하 징검돌 — 폭 4칸
    for (var kk = 0; kk < 4; kk++) g[cp2[1]][cp2[0] + kk] = 3;
  });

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
    var mixHere = mix, zm = this.cfg.zoneMix;                 // 구역마다 다른 적이 나온다 (설산=빙술사, 제단=장로)
    if (zm && this.cfg.zones) {
      var zth = this.cfg.zones[0].theme;
      for (var zq = 0; zq < this.cfg.zones.length; zq++) if (this.cfg.zones[zq].at * T <= x) zth = this.cfg.zones[zq].theme;
      if (zm[zth]) mixHere = zm[zth];
    }
    this.spawns.push({ type: r.pick(mixHere), x: x * U.TILE, y: (ty - 3) * U.TILE });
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
    this.deco.push({ x: x * U.TILE + r.int(-6, 6), y: gh[x] * U.TILE, k: r.int(0, 2),
      s: r.range(.7, 1.35), z: r.range(0, 1), isDeco: true });
  }
  // ── 구역(zone) — 배경과 지명이 바뀌는 구간
  this.zones = [];
  var zc = this.cfg.zones ||
    [{ at: 0, theme: this.cfg.theme, name: this.cfg.place || '', sub: '' }];
  for (var zi = 0; zi < zc.length; zi++) {
    var z = zc[zi];
    this.zones.push({
      x0: Math.round(z.at * this.w),
      x1: zi + 1 < zc.length ? Math.round(zc[zi + 1].at * this.w) : this.w + 64,
      theme: z.theme, name: z.name, sub: z.sub || '', bgm: z.bgm,
      th: U.THEMES[z.theme] || this.theme
    });
  }

  // ── 원경 능선 4겹 + 배경/전경 소품 (입체감의 핵심)
  this.ridges = [];
  for (var L = 0; L < 4; L++) {
    var pts = [], yBase = 84 + L * 26, amp = 58 - L * 11;
    for (var p = 0; p <= 44; p++)
      pts.push(yBase - Math.abs(Math.sin(p * (0.33 + L * .19) + L * 2.7)) * amp - r.range(0, 12));
    this.ridges.push(pts);
  }
  // 배경 소품 — 플레이 평면 '뒤'에 서서 공간의 깊이를 만든다
  this.backProps = [];
  for (x = 0; x < T; x += r.int(3, 8))
    this.backProps.push({ x: x * U.TILE + r.int(-8, 8), s: r.range(.8, 1.9), k: r.int(0, 2) });
  // 전경 소품 — 플레이어 '앞'을 스쳐 지나간다
  this.fgProps = [];
  for (x = 6; x < T; x += r.int(14, 28))
    this.fgProps.push({ x: x * U.TILE, s: r.range(1.1, 2.4), k: r.int(0, 2), top: r.chance(.5) });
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
      // 발이 판자 윗면에 '딱 붙어 있던' 경우도 받쳐야 한다 — 빼먹으면 착지 직후 서서히 가라앉아 떨어진다
      if (prevBottom <= tyNow * U.TILE + .01) {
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
/* 현재 위치의 구역 / 배경 테마 */
U.World.prototype.zoneAt = function (px) {
  for (var i = 0; i < this.zones.length; i++)
    if (px >= this.zones[i].x0 && px < this.zones[i].x1) return this.zones[i];
  return this.zones[this.zones.length - 1];
};
U.World.prototype.themeAt = function (px) { return this.zoneAt(px).th; };

/* 구역 경계에서는 두 배경을 섞어 갑자기 색이 튀지 않게 한다 */
U.World.prototype.bgBlend = function (cx) {
  var c = cx + U.W / 2, z = this.zoneAt(c), i = this.zones.indexOf(z);
  var band = 220, other = z, t = 0;
  if (c > z.x1 - band && i + 1 < this.zones.length) {
    other = this.zones[i + 1]; t = (c - (z.x1 - band)) / band * .5;
  } else if (c < z.x0 + band && i > 0) {
    other = this.zones[i - 1]; t = ((z.x0 + band) - c) / band * .5;
  }
  return { a: z.th, b: other.th, t: U.clamp(t, 0, .5), zone: z };
};

U.now = function () { return performance.now() / 1000; };

/* ═══════════════════════════════════════════════════════════════
   입체 배경 — 캔버스 2D 위에 깊이를 만든다.
   원경일수록 (1) 느리게 흐르고 (2) 하늘색에 섞이고 (3) 대비가 낮아진다.
   레이어: 하늘 → 달(광원) → 능선 4겹 → 안개 → 폭포 → 빛기둥
           → [뒷벽·배경소품] → 지형·캐릭터(플레이 평면) → 전경소품
   ═══════════════════════════════════════════════════════════════ */
U.World.prototype.drawBG = function (ctx, cx, cy, magi) {
  var bl = this.bgBlend(cx), A = bl.a, B = bl.b, k = bl.t, TT = U.now();
  var sky0 = U.mixHex(A.sky[0], B.sky[0], k), sky1 = U.mixHex(A.sky[1], B.sky[1], k);

  // 1. 하늘
  var grd = ctx.createLinearGradient(0, 0, 0, U.H);
  grd.addColorStop(0, sky0); grd.addColorStop(1, sky1);
  ctx.fillStyle = grd; ctx.fillRect(0, 0, U.W, U.H);

  // 2. 달 — 화면의 광원. 모든 면의 명암 기준이 된다
  var mx = U.W * 0.76 - cx * 0.015, my = 44 - cy * 0.02;
  var halo = ctx.createRadialGradient(mx, my, 4, mx, my, 96);
  halo.addColorStop(0, 'rgba(226,236,255,.30)');
  halo.addColorStop(.35, 'rgba(190,205,240,.10)');
  halo.addColorStop(1, 'rgba(190,205,240,0)');
  ctx.fillStyle = halo; ctx.fillRect(mx - 100, my - 100, 200, 200);
  ctx.fillStyle = 'rgba(232,240,255,.85)';
  ctx.beginPath(); ctx.arc(mx, my, 9, 0, 6.3); ctx.fill();

  // 3. 능선 4겹 — 대기 원근(멀수록 하늘에 녹아든다)
  for (var L = 0; L < 4; L++) {
    var par = 0.035 + L * 0.072;
    var haze = 0.60 - L * 0.185;
    var base = U.mixHex(A.hill[Math.min(2, L)], B.hill[Math.min(2, L)], k);
    var col = U.mixRGB(base, sky1, haze);
    var yOff = 26 + L * 20 - cy * par * 0.35;
    var pts = this.ridges[L], span = 40, off = -cx * par;

    ctx.fillStyle = col;
    ctx.beginPath(); ctx.moveTo(-40, U.H);
    for (var p = 0; p < pts.length; p++)
      ctx.lineTo(off % (span * 2) + p * span - 40, pts[p] + yOff);
    ctx.lineTo(U.W + 60, U.H); ctx.closePath(); ctx.fill();

    // 능선 위 달빛 — 능선이 '면'으로 읽히게 하는 결정적 요소
    ctx.strokeStyle = U.mixRGB(col, '#dfe8ff', 0.30 - L * 0.055);
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (p = 0; p < pts.length; p++) {
      var X = off % (span * 2) + p * span - 40;
      if (p === 0) ctx.moveTo(X, pts[p] + yOff); else ctx.lineTo(X, pts[p] + yOff);
    }
    ctx.stroke();
  }

  // 4. 안개 띠 — 능선 사이 공기를 채워 층을 분리한다
  for (var b = 0; b < 3; b++) {
    var fy = 96 + b * 34 - cy * (0.06 + b * 0.05);
    var drift = (TT * (5 + b * 4) - cx * (0.05 + b * 0.06)) % (U.W + 300) - 150;
    var fg = ctx.createLinearGradient(0, fy - 16, 0, fy + 20);
    fg.addColorStop(0, 'rgba(255,255,255,0)');
    fg.addColorStop(.5, A.mist);
    fg.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = fg;
    ctx.fillRect(drift - 200, fy - 16, U.W + 400, 36);
  }

  // 5. 폭포 — 배경 절벽에서 쏟아지는 물기둥 + 낙하지점 물보라
  if (A.water || B.water) {
    ctx.save();
    ctx.globalAlpha = (A.water ? 1 - k : k);
    for (var f = 0; f < 4; f++) {
      var fx = ((f * 151 - cx * 0.16) % (U.W + 260)) - 130;
      var fw = 20 + (f % 3) * 14, ftop = 52 + (f % 2) * 14 - cy * 0.16;
      var wg = ctx.createLinearGradient(0, ftop, 0, U.H);
      wg.addColorStop(0, 'rgba(212,240,252,.50)');
      wg.addColorStop(.6, 'rgba(168,212,236,.26)');
      wg.addColorStop(1, 'rgba(150,200,225,.04)');
      ctx.fillStyle = wg; ctx.fillRect(fx, ftop, fw, U.H - ftop);
      ctx.fillStyle = 'rgba(255,255,255,.20)';
      ctx.fillRect(fx + fw * .28, ftop, 2, U.H - ftop);
      ctx.fillRect(fx + fw * .68, ftop, 1, U.H - ftop);
      var sy = ftop + (U.H - ftop) * .82;
      var sg = ctx.createRadialGradient(fx + fw / 2, sy, 2, fx + fw / 2, sy, 34);
      sg.addColorStop(0, 'rgba(226,246,255,.30)');
      sg.addColorStop(1, 'rgba(226,246,255,0)');
      ctx.fillStyle = sg; ctx.fillRect(fx - 34, sy - 34, fw + 68, 68);
    }
    ctx.restore();
  }

  // 6. 빛기둥 — 공기의 부피감
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (var r2 = 0; r2 < 3; r2++) {
    var rx = mx - 40 + r2 * 34 - cx * 0.03;
    ctx.globalAlpha = 0.045 + r2 * 0.012;
    ctx.fillStyle = '#cfe0ff';
    ctx.beginPath();
    ctx.moveTo(rx, 0); ctx.lineTo(rx + 26, 0);
    ctx.lineTo(rx - 60 + r2 * 10, U.H); ctx.lineTo(rx - 118 + r2 * 10, U.H);
    ctx.closePath(); ctx.fill();
  }
  ctx.restore();

  // 6.5 눈보라 · 고원 바람 — 구역에 들어서면 서서히 짙어진다
  if (A.snow || B.snow) {
    var sa = A.snow ? 1 - k : k;
    ctx.fillStyle = 'rgba(245,250,255,' + (.8 * sa) + ')';
    for (var q = 0; q < 90; q++) {
      var qs = .6 + (q % 5) * .35, qx = ((q * 97 + TT * (22 + q % 7 * 6) * qs - cx * .25 * qs) % (U.W + 40) + U.W + 40) % (U.W + 40) - 20;
      var qy = (q * 53 + TT * (30 + q % 9 * 8) * qs) % (U.H + 20);
      ctx.fillRect(qx + Math.sin(TT * 1.4 + q) * 4, qy, qs > 1.2 ? 2 : 1, qs > 1.2 ? 2 : 1);
    }
    ctx.fillStyle = 'rgba(235,245,255,' + (.10 * sa) + ')';          // 몰아치는 눈안개
    ctx.fillRect(0, 0, U.W, U.H);
  }
  if (A.wind || B.wind) {
    var wa = A.wind ? 1 - k : k;
    ctx.strokeStyle = 'rgba(255,236,190,' + (.18 * wa) + ')'; ctx.lineWidth = 1;
    for (var q2 = 0; q2 < 16; q2++) {
      var wx = ((q2 * 71 + TT * (140 + q2 % 4 * 40) - cx * .4) % (U.W + 120) + U.W + 120) % (U.W + 120) - 60;
      var wy = 120 + (q2 * 37) % 130;
      ctx.beginPath(); ctx.moveTo(wx, wy); ctx.lineTo(wx + 26 + q2 % 3 * 10, wy - 2); ctx.stroke();
    }
  }

  // 7. 마기 침식
  if (magi > 30) {
    var a2 = (magi - 30) / 70;
    var v = ctx.createRadialGradient(U.W / 2, U.H / 2, 60, U.W / 2, U.H / 2, 250);
    v.addColorStop(0, 'rgba(0,0,0,0)');
    v.addColorStop(1, 'rgba(107,45,92,' + (a2 * .55).toFixed(3) + ')');
    ctx.fillStyle = v; ctx.fillRect(0, 0, U.W, U.H);
  }
};

/* 플레이 평면 '뒤' — 배경 소품과 뒷벽.
   지형 실루엣을 위-오른쪽으로 밀어 어둡게 깔면 땅이 두께를 가진 덩어리로 읽힌다. */
U.World.prototype.drawBack = function (ctx, cx, cy) {
  var T = U.TILE;
  var x0 = Math.max(0, Math.floor(cx / T) - 2), x1 = Math.min(this.tw - 1, Math.ceil((cx + U.W) / T) + 2);

  // 배경 소품 (나무·바위 실루엣) — 시차 0.62 로 느리게 흐른다
  ctx.save();
  for (var i = 0; i < this.backProps.length; i++) {
    var bp = this.backProps[i];
    var sx = bp.x - cx * 0.62;
    if (sx < -70 || sx > U.W + 70) continue;
    this.drawBackProp(ctx, sx, this.groundY(bp.x) - cy - U.DEPTH - 2, bp, this.themeAt(bp.x));
  }
  ctx.restore();

  // 뒷벽 — 지형의 두께
  ctx.save();
  ctx.globalAlpha = .9;
  for (var x = x0; x <= x1; x++) {
    if (!this.hasGround[x]) continue;
    var th2 = this.themeAt(x * T);
    var px = x * T - cx, py = this.gh[x] * T - cy - U.DEPTH;
    ctx.fillStyle = U.mixRGB(th2.ground, '#000000', .45);
    ctx.fillRect(px, py, T, U.H - py + 60);
    ctx.fillStyle = U.mixRGB(th2.top, '#000000', .5);
    ctx.fillRect(px, py, T, 4);
  }
  ctx.restore();
};

/* 바닥 띠 — 걸어 들어갈 수 있는 평면.
   지표면(z=0, 화면 앞)에서 U.DEPTH 만큼 위로 물러난 곳이 z=1(안쪽 끝)이다.
   단색 계단 5단으로 칠해 물러나는 면처럼 보이게 한다 (그라디언트는 열마다 새로 만들어야 해서 비싸다). */
U.World.prototype.floorCols = function (th) {
  if (!th._fc) {
    th._fc = [];
    for (var i = 0; i < 5; i++) {
      var t = i / 4;
      // 안쪽(i=0)은 어둡고 공기가 끼고, 앞쪽(i=4)은 달빛을 받아 밝다
      th._fc.push(U.mixRGB(U.mixRGB(th.top, '#000000', .46),
                           U.mixRGB(th.top, '#e8f0ff', .14), t));
    }
  }
  return th._fc;
};

U.World.prototype.drawFloor = function (ctx, cx, cy) {
  var T = U.TILE, D = U.DEPTH, step = D / 5;
  var x0 = Math.max(0, Math.floor(cx / T) - 1), x1 = Math.min(this.tw - 1, Math.ceil((cx + U.W) / T));
  for (var x = x0; x <= x1; x++) {
    if (!this.hasGround[x]) continue;
    var th = this.themeAt(x * T), cols = this.floorCols(th);
    var px = x * T - cx, gy = this.gh[x] * T - cy, top = gy - D;

    for (var i = 0; i < 5; i++) {
      ctx.fillStyle = cols[i];
      ctx.fillRect(px, top + i * step, T, step + 1);
    }
    // 단 경계 — 면이 물러나는 걸 눈에 보이게 하는 가로선
    ctx.fillStyle = 'rgba(0,0,0,.16)';
    for (i = 1; i < 5; i++) ctx.fillRect(px, top + i * step, T, 1);
    // 안쪽 끝 — 공간의 뒷벽이 시작되는 선
    ctx.fillStyle = 'rgba(0,0,0,.42)'; ctx.fillRect(px, top, T, 2);
    ctx.fillStyle = 'rgba(232,240,255,.10)'; ctx.fillRect(px, top + 2, T, 1);
    // 세로 결 — 깊이 방향 질감
    if ((x % 3) === 0) { ctx.fillStyle = 'rgba(0,0,0,.10)'; ctx.fillRect(px + 6, top + 3, 1, D - 4); }
  }
};

U.World.prototype.drawBackProp = function (ctx, x, y, bp, th) {
  var s = bp.s, kind = th.deco;
  ctx.globalAlpha = .5;
  ctx.fillStyle = U.mixRGB(th.hill[2], '#000000', .25);
  if (kind === 'forest' || kind === 'pine' || kind === 'snowpine') {
    ctx.fillRect(x - 1, y - 26 * s, 3 * s, 26 * s);
    for (var i = 0; i < 4; i++) {
      var w = (17 - i * 3.4) * s, h = 11 * s, yy = y - (14 + i * 10) * s;
      ctx.beginPath(); ctx.moveTo(x, yy - h); ctx.lineTo(x - w, yy); ctx.lineTo(x + w, yy);
      ctx.closePath(); ctx.fill();
    }
  } else if (kind === 'fall') {
    ctx.beginPath();
    ctx.moveTo(x - 16 * s, y); ctx.lineTo(x - 9 * s, y - 30 * s);
    ctx.lineTo(x + 7 * s, y - 34 * s); ctx.lineTo(x + 17 * s, y);
    ctx.closePath(); ctx.fill();
  } else if (kind === 'grass' || kind === 'steppe') {
    ctx.beginPath(); ctx.ellipse(x, y, kind === 'steppe' ? 34 * s : 22 * s, 9 * s, 0, Math.PI, 0); ctx.fill();
  } else if (kind === 'banner' || kind === 'pillar') {
    ctx.fillRect(x - 6 * s, y - 46 * s, 12 * s, 46 * s);
  } else {
    ctx.fillRect(x - 7 * s, y - 22 * s, 14 * s, 22 * s);
  }
  ctx.globalAlpha = 1;
};

/* 플레이어 '앞' — 스쳐 지나가는 전경. 시차를 1보다 크게 줘 속도감을 만든다 */
U.World.prototype.drawFG = function (ctx, cx, cy) {
  ctx.save();
  for (var i = 0; i < this.fgProps.length; i++) {
    var fp = this.fgProps[i];
    var x = fp.x - cx * 1.55;
    if (x < -160 || x > U.W + 160) continue;
    var th = this.themeAt(fp.x), s = fp.s;
    ctx.globalAlpha = .7;
    ctx.fillStyle = U.mixRGB(th.ground, '#000000', .62);
    ctx.strokeStyle = ctx.fillStyle;
    if (th.deco === 'forest' || th.deco === 'pine' || th.deco === 'snowpine') {
      if (fp.top) {                         // 위에서 드리운 가지
        ctx.fillRect(x, -10, 7 * s, 26 * s);
        for (var b = 0; b < 3; b++) {
          ctx.beginPath();
          ctx.moveTo(x + 3 * s, 6 + b * 16 * s);
          ctx.quadraticCurveTo(x + 34 * s, 2 + b * 16 * s, x + 60 * s, 16 + b * 17 * s);
          ctx.lineWidth = 5 * s; ctx.stroke();
        }
      } else {                              // 앞을 가로지르는 나무 기둥
        ctx.fillRect(x, -20, 13 * s, U.H + 40);
      }
    } else if (th.deco === 'grass' || th.deco === 'steppe') {       // 화면 아래 풀숲
      for (var g2 = 0; g2 < 14; g2++) {
        var gx = x + g2 * 7 * s;
        ctx.beginPath();
        ctx.moveTo(gx, U.H + 6);
        ctx.quadraticCurveTo(gx + 4 * s, U.H - 22 * s, gx + 11 * s, U.H - 34 * s);
        ctx.lineWidth = 3.4 * s; ctx.stroke();
      }
    } else {                                // 바위 모서리
      ctx.beginPath();
      ctx.moveTo(x - 20 * s, U.H + 10); ctx.lineTo(x + 6 * s, U.H - 26 * s);
      ctx.lineTo(x + 34 * s, U.H - 8 * s); ctx.lineTo(x + 52 * s, U.H + 10);
      ctx.closePath(); ctx.fill();
    }
  }
  ctx.restore();
};

U.World.prototype.draw = function (ctx, cx, cy) {
  var th = this.theme, T = U.TILE;
  var x0 = Math.max(0, Math.floor(cx / T) - 1), x1 = Math.min(this.tw - 1, Math.ceil((cx + U.W) / T));
  var y0 = Math.max(0, Math.floor(cy / T) - 1), y1 = Math.min(this.th - 1, Math.ceil((cy + U.H) / T));

  // 장식은 game.js 의 깊이 정렬 목록에서 그린다 (나무 뒤로 지나갈 수 있어야 하므로)

  // 지형 — 윗면(빛) · 접합부(그늘) · 앞면 · 좌우 절단면으로 나눠 두께를 만든다
  for (var x = x0; x <= x1; x++) {
    th = this.themeAt(x * T);
    var lit = U.mixRGB(th.top, '#e8f0ff', .22);
    var shade = U.mixRGB(th.ground, '#000000', .18);
    for (var y = y0; y <= y1; y++) {
      var t = this.grid[y][x];
      if (!t) continue;
      var px = x * T - cx, py = y * T - cy;

      if (t === 3) {                       // 통과 가능 발판
        // 바닥처럼 안쪽으로 U.DEPTH 만큼 물러나는 널판 — 캐릭터가 어느 깊이에 서도 판자 위에 있게 보인다
        var stn = this.crossing && x >= this.crossing.x0 && x <= this.crossing.x1;
        var wd = stn ? ['#4c5058', '#6a6f78', '#8b8f96', '#3a3e46'] : ['#4e3826', '#6b4f36', '#8a6a48', '#38281b'];
        for (var bi = 0; bi < 4; bi++) { ctx.fillStyle = bi < 2 ? wd[0] : wd[1]; ctx.fillRect(px, py - U.DEPTH + bi * U.DEPTH / 4, T, U.DEPTH / 4 + .5); }
        ctx.fillStyle = 'rgba(0,0,0,.28)';                                  // 널 이음매
        ctx.fillRect(px, py - U.DEPTH * .75, T, 1); ctx.fillRect(px, py - U.DEPTH * .5, T, 1); ctx.fillRect(px, py - U.DEPTH * .25, T, 1);
        if (this.tile(x - 1, y) !== 3) ctx.fillRect(px, py - U.DEPTH, 1, U.DEPTH);
        if (this.tile(x + 1, y) !== 3) ctx.fillRect(px + T - 1, py - U.DEPTH, 1, U.DEPTH);
        ctx.fillStyle = wd[2]; ctx.fillRect(px, py, T, 3);                  // 앞 모서리와 두께
        ctx.fillStyle = wd[3]; ctx.fillRect(px, py + 3, T, 5);
        continue;
      }
      if (t === 2) {                       // 지표면
        ctx.fillStyle = lit; ctx.fillRect(px, py, T, 2);
        ctx.fillStyle = th.top; ctx.fillRect(px, py + 2, T, 4);
        ctx.fillStyle = 'rgba(0,0,0,.30)'; ctx.fillRect(px, py + 6, T, 2);
        ctx.fillStyle = th.ground; ctx.fillRect(px, py + 8, T, T - 8);
        if ((x * 7 + y) % 3 === 0) {
          ctx.fillStyle = 'rgba(0,0,0,.20)'; ctx.fillRect(px + 5, py + 3, 4, 2);
        }
      } else {                             // 속흙
        ctx.fillStyle = shade; ctx.fillRect(px, py, T, T);
        var depth = Math.min(.5, (y - this.gh[x]) * .055);
        ctx.fillStyle = 'rgba(0,0,0,' + depth.toFixed(2) + ')';
        ctx.fillRect(px, py, T, T);
        if ((x + y) % 5 === 0) { ctx.fillStyle = 'rgba(0,0,0,.22)'; ctx.fillRect(px + 3, py + 4, 6, 4); }
      }
      if (!this.tile(x - 1, y)) { ctx.fillStyle = 'rgba(255,255,255,.10)'; ctx.fillRect(px, py, 1, T); }
      if (!this.tile(x + 1, y)) { ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.fillRect(px + T - 1, py, 1, T); }
    }
  }

  // 경공 앵커
  for (i = 0; i < this.anchors.length; i++) {
    var a = this.anchors[i];
    if (a.x < cx - 20 || a.x > cx + U.W + 20) continue;
    ctx.save();
    var pulse = 3.4 + Math.sin(U.now() * 3 + i) * 1.0;
    ctx.strokeStyle = 'rgba(200,220,255,.55)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.arc(a.x - cx, a.y - cy, pulse + 1.5, 0, 6.3); ctx.stroke();
    ctx.fillStyle = 'rgba(200,220,255,.30)';
    ctx.beginPath(); ctx.arc(a.x - cx, a.y - cy, 2, 0, 6.3); ctx.fill();
    ctx.restore();
  }
};

U.World.prototype.drawDeco = function (ctx, x, y, d, th, zs) {
  th = th || this.theme;
  var k = th.deco, s = d.s * (zs === undefined ? 1 : zs);
  ctx.save();
  // 안쪽일수록 옅게 — 공기가 끼어든다
  if (zs !== undefined && zs < 1) ctx.globalAlpha = 0.55 + zs * 0.45;
  if (k === 'pine' || k === 'forest' || k === 'snowpine') {     // 소나무 / 자작나무 / 눈 덮인 침엽수
    var dense = k === 'forest', snowy = k === 'snowpine';
    var body = snowy ? ['#2c4258', '#264058', '#34506a'][d.k] : dense ? ['#1b2d1c', '#162616', '#22381f'][d.k] : ['#22301f', '#1b2818', '#2a3a24'][d.k];
    ctx.fillStyle = '#241c1a';
    ctx.fillRect(x - 1, y - 24 * s, 3, 24 * s);
    for (var i = 0; i < (dense ? 4 : 3); i++) {
      var w = (15 - i * 3) * s, h = 9 * s, yy = y - (12 + i * 8) * s;
      ctx.fillStyle = body;
      ctx.beginPath(); ctx.moveTo(x, yy - h); ctx.lineTo(x - w, yy); ctx.lineTo(x + w, yy);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = U.mixRGB(body, '#cfe0ff', .14);   // 가지 윗면 달빛
      ctx.fillRect(x - w * .5, yy - h * .35, w * .5, 1);
      if (snowy) { ctx.fillStyle = '#eef4fc'; ctx.beginPath(); ctx.moveTo(x, yy - h); ctx.lineTo(x - w * .55, yy - h * .42); ctx.lineTo(x + w * .55, yy - h * .42); ctx.fill(); }
    }
  } else if (k === 'ruin') {                // 무너진 기둥
    ctx.fillStyle = ['#3a3038', '#2e262e', '#443a40'][d.k];
    ctx.fillRect(x - 4 * s, y - 16 * s, 8 * s, 16 * s);
    ctx.fillStyle = 'rgba(232,240,255,.16)'; ctx.fillRect(x - 4 * s, y - 16 * s, 8 * s, 2);
    ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.fillRect(x + 2 * s, y - 16 * s, 2 * s, 16 * s);
  } else if (k === 'reed') {                // 갈대
    ctx.strokeStyle = ['#5a5a3a', '#6a6444', '#4a4a30'][d.k]; ctx.lineWidth = 1;
    for (var j = 0; j < 4; j++) {
      ctx.beginPath(); ctx.moveTo(x + j * 3 - 4, y);
      ctx.quadraticCurveTo(x + j * 3 - 2, y - 10 * s, x + j * 3 + 3, y - 15 * s);
      ctx.stroke();
    }
  } else if (k === 'grass' || k === 'steppe') {               // 초원 — 풀포기와 들꽃 (고원은 키 큰 풀이 바람에 눕는다)
    var st = k === 'steppe', lean = st ? Math.sin(U.now() * 1.6 + x * .05) * 3 + 5 : 0;
    ctx.strokeStyle = st ? ['#9aa648', '#b4b458', '#82923c'][d.k] : ['#4f6c33', '#5d7c3c', '#43602c'][d.k]; ctx.lineWidth = 1.4;
    for (var g = 0; g < 6; g++) {
      var gx = x + g * 2.6 - 6;
      ctx.beginPath(); ctx.moveTo(gx, y);
      ctx.quadraticCurveTo(gx + 2 * s, y - (st ? 14 : 8) * s, gx + 6 * s + lean, y - (st ? 21 : 12) * s);
      ctx.stroke();
    }
    if (d.k === 1) {
      ctx.fillStyle = '#d8c8e8';
      ctx.beginPath(); ctx.arc(x + 5 * s, y - 12 * s, 1.6, 0, 6.3); ctx.fill();
    }
  } else if (k === 'fall') {                // 폭포 — 젖은 바위
    ctx.fillStyle = ['#2e3a3c', '#263032', '#374446'][d.k];
    ctx.beginPath();
    ctx.moveTo(x - 9 * s, y); ctx.lineTo(x - 5 * s, y - 11 * s);
    ctx.lineTo(x + 5 * s, y - 13 * s); ctx.lineTo(x + 10 * s, y);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(206,238,250,.24)';
    ctx.fillRect(x - 5 * s, y - 12 * s, 8 * s, 2);
  } else if (k === 'banner') {              // 마교 깃발
    ctx.fillStyle = '#1a1420'; ctx.fillRect(x, y - 30 * s, 2, 30 * s);
    ctx.fillStyle = '#6B2D5C'; ctx.fillRect(x + 2, y - 28 * s, 9 * s, 15 * s);
    ctx.fillStyle = '#3FBFA0'; ctx.fillRect(x + 5 * s, y - 23 * s, 3, 3);
  } else {                                  // 제단 기둥
    ctx.fillStyle = ['#2a1e30', '#342444', '#241a2c'][d.k];
    ctx.fillRect(x - 5 * s, y - 34 * s, 10 * s, 34 * s);
    ctx.fillStyle = '#6B2D5C'; ctx.fillRect(x - 5 * s, y - 34 * s, 10 * s, 3);
    ctx.fillStyle = 'rgba(232,240,255,.12)'; ctx.fillRect(x - 5 * s, y - 34 * s, 3, 34 * s);
  }
  ctx.restore();
};
