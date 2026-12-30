/* 우치 인 더 다크니스 — 엔진 코어
   게임 루프 · 입력 · 스프라이트 · 카메라 · 파티클 · 화면효과 */
var U = window.U || {};
window.U = U;

U.W = 480; U.H = 270; U.TILE = 16;
U.CELL = 48;                       // 스프라이트 원본 셀 크기
U.S = 1.5;                         // ★ 캐릭터 확대 배율 — 그림·충돌·공격 사거리에 모두 적용된다
U.DRAW = U.CELL * U.S;             // 화면에 그려지는 실제 크기 (72px)
U.STEP = 1 / 60;                   // 고정 타임스텝

// ───────────────────────────────────────────── 수학 유틸
U.clamp = function (v, a, b) { return v < a ? a : v > b ? b : v; };
U.lerp = function (a, b, t) { return a + (b - a) * t; };
U.sign = function (v) { return v < 0 ? -1 : v > 0 ? 1 : 0; };
/* ── 깊이 축(z) ────────────────────────────────────────────────
   바닥은 평면이 아니라 앞뒤로 걸어 들어갈 수 있는 '띠'다.
   z = 0 (화면 앞, 크게·아래) ~ 1 (화면 안쪽, 작게·위)
   화면상 위치는 y - z*DEPTH 로 밀어 올리고 크기는 ZSC 만큼 줄인다.  */
U.DEPTH = 46;                       // 바닥 띠의 화면상 높이(px)
U.ZSCALE = 0.18;                    // 안쪽 끝에서 줄어드는 비율
U.zsc = function (z) { return 1 - (z || 0) * U.ZSCALE; };
// 같은 깊이대에 있어야 공격이 닿는다
U.ZTOL = 0.34;
U.zHit = function (a, b, tol) {
  return Math.abs((a.z || 0) - (b.z || 0)) <= (tol || U.ZTOL);
};

U.aabb = function (a, b) {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
};
U.dist = function (a, b) {
  var dx = (a.x + a.w / 2) - (b.x + b.w / 2), dy = (a.y + a.h / 2) - (b.y + b.h / 2);
  return Math.sqrt(dx * dx + dy * dy);
};

// 시드 난수 — 스테이지 생성을 결정적으로 만든다
U.RNG = function (seed) {
  var s = seed >>> 0 || 1;
  this.next = function () {
    s ^= s << 13; s >>>= 0; s ^= s >> 17; s ^= s << 5; s >>>= 0;
    return s / 4294967296;
  };
  this.range = function (a, b) { return a + this.next() * (b - a); };
  this.int = function (a, b) { return Math.floor(this.range(a, b + 1)); };
  this.pick = function (arr) { return arr[this.int(0, arr.length - 1)]; };
  this.chance = function (p) { return this.next() < p; };
};

// ───────────────────────────────────────────── 입력
U.input = {
  down: {}, pressed: {}, released: {},
  /* 이동은 방향키 전용.
     A·S 를 공격에 배정했으므로 WASD 이동 별칭은 두지 않는다 (같은 키를 두 용도로 쓸 수 없다) */
  map: {
    ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down',
    Space: 'jump',
    KeyA: 'atk',        // 기본 공격 (제자리)
    KeyS: 'qi',         // 푸른 검기
    KeyL: 'dash',       // 회피
    KeyJ: 'atk', KeyH: 'heavy',        // 강공격(슬램)은 H
    KeyK: 'view',       // 2D ↔ 3D 탑뷰 전환 (src/view3d.js)
    KeyI: 'guard', ShiftLeft: 'wire', ShiftRight: 'wire',
    KeyQ: 'swap', KeyE: 'use', Tab: 'menu', Escape: 'menu',
    Enter: 'confirm', KeyF: 'magi', KeyD: 'skill'
  },
  // e.code 를 제공하지 않는 입력 경로를 위한 e.key 폴백
  keymap: {
    ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down',
    ' ': 'jump', Spacebar: 'jump',
    a: 'atk', s: 'qi', l: 'dash',
    j: 'atk', h: 'heavy', k: 'view',
    i: 'guard', Shift: 'wire',
    q: 'swap', e: 'use', Tab: 'menu', Escape: 'menu', Enter: 'confirm', f: 'magi', d: 'skill'
  },
  act: function (e) {
    return this.map[e.code] ||
      this.keymap[e.key] ||
      (e.key ? this.keymap[String(e.key).toLowerCase()] : null);
  },

  init: function () {
    var self = this;
    addEventListener('keydown', function (e) {
      var a = self.act(e);
      if (a) {
        if (!self.down[a]) self.pressed[a] = true;
        self.down[a] = true;
        e.preventDefault();
      }
    });
    addEventListener('keyup', function (e) {
      var a = self.act(e);
      if (a) { self.down[a] = false; self.released[a] = true; e.preventDefault(); }
    });
    addEventListener('blur', function () { self.down = {}; });
  },
  hit: function (a) { return !!this.pressed[a]; },
  held: function (a) { return !!this.down[a]; },
  flush: function () { this.pressed = {}; this.released = {}; }
};

// ───────────────────────────────────────────── 스프라이트
U.sprites = {};
U.manifest = null;

U.Sprite = function (img, anims) { this.img = img; this.anims = anims; };
U.Sprite.prototype.draw = function (ctx, x, y, anim, frame, flip, alpha, scale) {
  var a = this.anims[anim] || this.anims.idle;
  if (!a) return;
  var f = Math.floor(frame) % a.frames;
  var sx = f * U.CELL, sy = a.row * U.CELL, D = U.DRAW * (scale || 1);
  ctx.save();
  if (alpha !== undefined) ctx.globalAlpha = alpha;
  if (flip) {
    ctx.translate(Math.round(x) + D, Math.round(y));
    ctx.scale(-1, 1);
    ctx.drawImage(this.img, sx, sy, U.CELL, U.CELL, 0, 0, D, D);
  } else {
    ctx.drawImage(this.img, sx, sy, U.CELL, U.CELL,
      Math.round(x), Math.round(y), D, D);
  }
  ctx.restore();
};

U.loadImage = function (src) {
  return new Promise(function (res, rej) {
    var i = new Image();
    i.onload = function () { res(i); };
    i.onerror = function () { rej(src); };
    i.src = src;
  });
};

U.loadSprites = function () {
  var names = ['uchi', 'uchi_magi', 'gildong', 'janggeum', 'janggeum_spirit',
    'mooyoung', 'seolran', 'suil', 'mob_sword', 'mob_sword_dark',
    'mob_bow', 'mob_mage', 'mob_shield', 'mob_hobeop', 'mob_elder', 'mob_bow_elite',
    'mob_frost', 'mob_ice_guard', 'mob_hell', 'yomul'];
  // 애니메이션 행 정의 — spritegen.py 의 ANIM_ORDER 와 일치해야 한다
  var order = ['idle', 'walk', 'run', 'jump', 'fall', 'atk1', 'atk2', 'atk3',
    'dash', 'guard', 'hurt', 'death', 'wire', 'cast', 'turn'];
  var counts = { idle: 4, walk: 6, run: 6, jump: 2, fall: 2, atk1: 4, atk2: 4, atk3: 6, dash: 4, guard: 2, hurt: 2, death: 6, wire: 3, cast: 4, turn: 5 };
  var anims = {};
  order.forEach(function (n, i) { anims[n] = { row: i, frames: counts[n] }; });

  return Promise.all(names.map(function (n) {
    return U.loadImage('assets/sprites/' + n + '.png').then(function (img) {
      U.sprites[n] = new U.Sprite(img, anims);
    });
  })).then(function () {
    // 적은 종류마다 복식·무기·색이 다른 고유 도트(assets/sprites/mob_*.png)를 쓴다.
    // 요물만 비인간형이라 색조 변환으로 독초빛을 입힌다.
    // 공중 공격 — 72px 칸 전용 시트(tools/spritegen.py build_air). 없으면 평소 공격 그림을 쓴다
    return Promise.all(['uchi_air', 'uchi_air_magi', 'gildong_air'].map(function (n) {
      return U.loadImage('assets/sprites/' + n + '.png').then(function (img) {
        U.sprites[n] = new U.Sprite(img, { air: { row: 0, frames: 6 } });
      }, function () {});
    }));
  }).then(function () {
    var R = U.recolorSprite;
    R('yomul',          'yomul',        '#c8ff10', .55);   // 요물 — 독초 연두빛 노랑
  });
};

// 색조 교체 — 명암은 그대로 두고 색(hue·채도)만 바꾸고 lift 만큼 밝힌다. 투명 부분은 건드리지 않는다.
U.recolorSprite = function (from, to, hex, lift) {
  try {
    var src = U.sprites[from]; if (!src) return;
    var c = document.createElement('canvas');
    c.width = src.img.width; c.height = src.img.height;
    var x = c.getContext('2d');
    x.drawImage(src.img, 0, 0);
    x.globalCompositeOperation = 'color'; x.fillStyle = hex; x.fillRect(0, 0, c.width, c.height);
    if (lift) { x.globalCompositeOperation = 'lighter'; x.globalAlpha = lift; x.fillRect(0, 0, c.width, c.height); x.globalAlpha = 1; }
    x.globalCompositeOperation = 'destination-in'; x.drawImage(src.img, 0, 0);
    U.sprites[to] = new U.Sprite(c, src.anims);
  } catch (err) { if (!U.sprites[to]) U.sprites[to] = U.sprites[from]; }
};

// 적 윤곽 발광색 — 한눈에 '적'임을 알아보게 한다
U.SHIELDSKIN = {   // 방패 무늬 — 종류별 색
  mob_shield:    { ring: ['#e04a30', '#f0c020', '#3ab840', '#3a78c8'], face: '#2f9a90' },
  mob_ice_guard: { ring: ['#bfeaff', '#ffffff', '#7cc8f0', '#e8f8ff'], face: '#8cc8ec' },
  mob_elder:     { ring: ['#ffd860', '#c02a2a', '#fff0a0', '#7a4a10'], face: '#c8901c' },
  mob_hell:      { ring: ['#c80c66', '#1e1018', '#ff3060', '#e8b040'], face: '#5a1030' }
};
U.TEAMCOL = { mob_sword: '#ff2038', mob_sword_dark: '#ff8a00', mob_bow: '#50e040', mob_mage: '#ff30e0', yomul: '#c8ff10',
  mob_shield: '#00d8b0', mob_hobeop: '#a030ff', mob_elder: '#ffc000', mob_frost: '#10c8ff', mob_ice_guard: '#d8f6ff',
  mob_bow_elite: '#ff5a14', mob_hell: '#ff1480' };

U.tintSprite = function (from, to, rgba) {
  try {
    var src = U.sprites[from]; if (!src) return;
    var c = document.createElement('canvas');
    c.width = src.img.width; c.height = src.img.height;
    var x = c.getContext('2d');
    x.drawImage(src.img, 0, 0);
    x.globalCompositeOperation = 'source-atop';      // 투명 픽셀은 건드리지 않고 몸에만 색을 입힌다
    x.fillStyle = rgba; x.fillRect(0, 0, c.width, c.height);
    U.sprites[to] = new U.Sprite(c, src.anims);
  } catch (e) { U.sprites[to] = U.sprites[from]; }
};

// ───────────────────────────────────────────── 카메라
U.camera = {
  x: 0, y: 0, shake: 0, shakeMag: 0,
  follow: function (tx, ty, bounds, dt) {
    var gx = tx - U.W / 2, gy = ty - U.H / 2 - 10;
    this.x = U.lerp(this.x, gx, 1 - Math.pow(0.001, dt));
    this.y = U.lerp(this.y, gy, 1 - Math.pow(0.005, dt));
    if (bounds) {
      this.x = U.clamp(this.x, 0, Math.max(0, bounds.w - U.W));
      this.y = U.clamp(this.y, -40, Math.max(0, bounds.h - U.H));
    }
    if (this.shake > 0) this.shake -= dt;
  },
  kick: function (mag) { this.shake = Math.max(this.shake, 0.18); this.shakeMag = Math.max(this.shakeMag, mag); },
  ox: function () { return this.shake > 0 ? (Math.random() - 0.5) * this.shakeMag : 0; },
  oy: function () { return this.shake > 0 ? (Math.random() - 0.5) * this.shakeMag : 0; }
};

// ───────────────────────────────────────────── 파티클 / 이펙트
U.fx = {
  list: [], hitstop: 0, flash: 0, flashCol: '#fff',

  spawn: function (x, y, n, opt) {
    opt = opt || {};
    for (var i = 0; i < n; i++) {
      var a = opt.ang !== undefined ? opt.ang + (Math.random() - .5) * (opt.spread || 1.2)
        : Math.random() * Math.PI * 2;
      var sp = (opt.spd || 60) * (0.4 + Math.random() * 0.9);
      this.list.push({
        x: x, y: y, z: opt.z || 0, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - (opt.lift || 0),
        life: opt.life || 0.4, max: opt.life || 0.4,
        col: opt.col || '#e8dca8', size: opt.size || 2, grav: opt.grav === undefined ? 240 : opt.grav
      });
    }
  },
  /* 참격 궤적. opt.arc 로 휘두르는 각(1=기본 베기, 2.4=백스핀 대회전) 조절.
     opt.z 로 깊이 정렬(안쪽일수록 화면 위로). 트레일 폭·지속을 5~6배로 과장한다. */
  slash: function (x, y, dir, col, size, opt) {
    size = size || 1; opt = opt || {};
    var arc = opt.arc || 1;
    this.list.push({
      slash: true, x: x, y: y, dir: dir, size: size, arc: arc, z: opt.z || 0,
      life: .13 * size * (arc > 1.5 ? 1.5 : 1),
      max: .13 * size * (arc > 1.5 ? 1.5 : 1),
      col: col || 'rgba(230,240,255,.95)'
    });
    this.spawn(x, y, Math.round(7 * size), {
      col: '#fdf6e0', spd: 190 * size, life: .28, grav: 60,
      ang: dir > 0 ? 0 : Math.PI, spread: 1.9, size: 2, z: opt.z || 0
    });
  },
  /* 임팩트 링 웨이브 — 버블처럼 팽창하며 사라지는 링. 스윙 정점·착지에 얹는다. */
  ring: function (x, y, opt) {
    opt = opt || {};
    this.list.push({
      ring: true, x: x, y: y, z: opt.z || 0,
      r0: opt.r0 || 4, r1: opt.r1 || 42, flat: opt.flat === undefined ? 1 : opt.flat,
      life: opt.life || .4, max: opt.life || .4,
      col: opt.col || 'rgba(230,240,255,.8)', lw: opt.lw || 3
    });
  },
  /* 붉은 지면 충격파 — 코크스크류 슬램 착지. 레퍼런스의 붉은 폭발 표시를 재현. */
  shock: function (x, y, z) {
    z = z || 0;
    this.ring(x, y, { z: z, r0: 6, r1: 74, life: .45, col: 'rgba(255,90,70,.9)', lw: 4, flat: .42 });
    this.ring(x, y, { z: z, r0: 4, r1: 54, life: .5, col: 'rgba(255,180,60,.85)', lw: 3, flat: .44 });
    this.list.push({ shock: true, x: x, y: y, z: z, life: .34, max: .34, col: '#ff4030' });
    this.spawn(x, y, 18, { col: '#c23020', spd: 240, life: .5, grav: 130, size: 2, z: z });
    this.spawn(x, y, 10, { col: '#ffb040', spd: 190, life: .42, grav: 110, size: 2, z: z });
  },
  /* 스피드 라인 — 연속 찌르기의 날카로운 직선 잔상. */
  streak: function (x, y, dir, len, col) {
    this.list.push({
      streak: true, x: x, y: y, z: 0, dir: dir, len: len || 44,
      life: .16, max: .16, col: col || 'rgba(255,255,255,.9)'
    });
  },
  /* 빛기둥 — 칠성검진·낙뢰. 위에서 내리꽂히는 수직 광선. */
  pillar: function (x, y, z, col, h) {
    this.list.push({ pillar: true, x: x, y: y, z: z || 0, h: h || 120, life: .34, max: .34,
      col: col || 'rgba(190,225,255,.9)' });
  },
  text: function (x, y, s, col, size, life) {
    this.list.push({ txt: s, x: x, y: y, vy: -30, life: life || .7, max: life || .7, col: col || '#fff', size: size || 8 });
  },
  /* 후광 — 겹쳐 그리는(가산) 방사형 빛. 타격·예고·폭발에 얹는다. */
  halo: function (x, y, o) {
    o = o || {}; var k = U.fxLite ? .5 : 1;
    this.list.push({ halo: true, x: x, y: y, z: o.z || 0, r: o.r || 40, life: o.life || .3, max: o.life || .3,
      col: o.col || '#ffffff', a: (o.a === undefined ? .85 : o.a) * k });
  },
  /* 광선 — 한 방향으로 길게 뻗는 빛줄기. 광폭 공격의 궤적. */
  beam: function (x, y, dir, o) {
    o = o || {}; var k = U.fxLite ? .6 : 1;
    this.list.push({ beam: true, x: x, y: y, z: o.z || 0, dir: dir || 1, len: o.len || 90, w: (o.w || 8) * k,
      life: o.life || .22, max: o.life || .22, col: o.col || '#ffffff', a: U.fxLite ? .6 : 1 });
  },
  /* 방사선 — 타격점에서 사방으로 터지는 빛살. */
  rays: function (x, y, o) {
    o = o || {};
    this.list.push({ rays: true, x: x, y: y, z: o.z || 0, n: o.n || 10, len: o.len || 40, col: o.col || '#ffffff',
      life: o.life || .28, max: o.life || .28, seed: Math.random() * 6.28, a: U.fxLite ? .55 : 1 });
  },
  vig: 0, vigCol: '#ff2030', vigMax: .3,
  vignette: function (col, t) { if (U.fxLite) t *= .5; this.vig = Math.max(this.vig, t); this.vigMax = Math.max(.001, this.vig); this.vigCol = col || '#ff2030'; },
  stop: function (t) { this.hitstop = Math.max(this.hitstop, t); },
  bang: function (c, t) { this.flash = t || .08; this.flashCol = c || '#fff'; },

  update: function (dt) {
    if (this.flash > 0) this.flash -= dt;
    if (this.vig > 0) this.vig -= dt;
    for (var i = this.list.length - 1; i >= 0; i--) {
      var p = this.list[i];
      p.life -= dt;
      if (p.life <= 0) { this.list.splice(i, 1); continue; }
      if (p.txt) { p.y += p.vy * dt; p.vy *= 0.92; continue; }
      if (p.slash || p.ring || p.shock || p.streak || p.pillar || p.halo || p.beam || p.rays) continue;   // 반지름·알파는 draw 에서 계산
      p.x += p.vx * dt; p.y += p.vy * dt;
      p.vy += p.grav * dt; p.vx *= 0.96;
    }
  },

  draw: function (ctx, cx, cy) {
    for (var i = 0; i < this.list.length; i++) {
      var p = this.list[i], t = p.life / p.max;
      var cyz = cy + (p.z || 0) * U.DEPTH;          // 깊이 정렬 — 안쪽일수록 위로
      var px = Math.round(p.x - cx), py = Math.round(p.y - cyz);
      ctx.save();
      ctx.globalAlpha = Math.min(1, t * 1.6);
      if (p.txt) {
        ctx.font = (p.size || 8) + 'px "Malgun Gothic"'; ctx.textAlign = 'center';
        if (p.size > 10) { ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(20,6,10,.85)'; ctx.lineJoin = 'round'; ctx.strokeText(p.txt, px, py); }
        ctx.fillStyle = p.col;
        ctx.fillText(p.txt, px, py);
      } else if (p.slash) {
        // 참격 — 바깥 궤적 + 안쪽 흰 심지 2겹. arc>1 이면 대회전(백스핀)
        var S = p.size || 1, arc = p.arc || 1;
        var r = (20 + (1 - t) * 18) * S;
        var spread = 1.15 * arc;                     // 휘두르는 각
        var a0 = p.dir > 0 ? -spread : Math.PI + spread;
        var a1 = p.dir > 0 ? spread : Math.PI - spread;
        ctx.lineCap = 'round';
        ctx.globalAlpha = Math.min(.85, t * 1.3);
        ctx.strokeStyle = p.col; ctx.lineWidth = (1.5 + 6.5 * t) * S;   // 트레일 폭 과장
        ctx.beginPath(); ctx.arc(px, py, r, a0, a1, p.dir < 0); ctx.stroke();
        ctx.globalAlpha = Math.min(.95, t * 1.6);
        ctx.strokeStyle = '#ffffff'; ctx.lineWidth = (0.6 + 1.8 * t) * S;
        ctx.beginPath(); ctx.arc(px, py, r * 1.02, a0 * .78, a1 * .78, p.dir < 0); ctx.stroke();
      } else if (p.ring) {
        var rr = p.r0 + (p.r1 - p.r0) * (1 - t);      // 팽창
        ctx.globalAlpha = Math.min(.8, t * 1.5);
        ctx.strokeStyle = p.col; ctx.lineWidth = p.lw * (0.35 + t);
        ctx.beginPath(); ctx.ellipse(px, py, rr, rr * p.flat, 0, 0, 6.3); ctx.stroke();
      } else if (p.shock) {
        var R = 20 + (1 - t) * 48;                     // 붉은 지면 폭발(별 모양)
        ctx.globalAlpha = Math.min(.9, t * 1.5);
        ctx.fillStyle = p.col;
        ctx.beginPath();
        for (var k = 0; k < 14; k++) {
          var ang = k / 14 * 6.2832, rad = (k % 2) ? R : R * .48;
          var xx = px + Math.cos(ang) * rad, yy = py + Math.sin(ang) * rad * .42;
          if (k === 0) ctx.moveTo(xx, yy); else ctx.lineTo(xx, yy);
        }
        ctx.closePath(); ctx.fill();
      } else if (p.pillar) {
        var pw = (4 + 20 * t), ph = p.h;
        var pg = ctx.createLinearGradient(px, py - ph, px, py);
        pg.addColorStop(0, 'rgba(255,255,255,0)'); pg.addColorStop(.5, p.col);
        pg.addColorStop(1, 'rgba(255,255,255,.95)');
        ctx.globalAlpha = Math.min(1, t * 1.8);
        ctx.fillStyle = pg; ctx.fillRect(px - pw / 2, py - ph, pw, ph);
        ctx.fillStyle = '#fff'; ctx.fillRect(px - pw * .18, py - ph, pw * .36, ph);
        ctx.globalAlpha = Math.min(.8, t * 1.4);
        ctx.strokeStyle = p.col; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.ellipse(px, py, 8 + (1 - t) * 26, 3 + (1 - t) * 9, 0, 0, 6.3); ctx.stroke();
      } else if (p.halo) {
        var hr = p.r * (1 + (1 - t) * .45);
        ctx.globalCompositeOperation = 'lighter';
        var hg = ctx.createRadialGradient(px, py, 1, px, py, hr);
        hg.addColorStop(0, '#ffffff'); hg.addColorStop(.25, p.col); hg.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.globalAlpha = Math.min(1, t * 1.4) * p.a; ctx.fillStyle = hg;
        ctx.fillRect(px - hr, py - hr, hr * 2, hr * 2);
      } else if (p.beam) {
        ctx.globalCompositeOperation = 'lighter';
        var bx1 = px + p.dir * p.len;
        var bg = ctx.createLinearGradient(px, py, bx1, py);
        bg.addColorStop(0, '#ffffff'); bg.addColorStop(.2, p.col); bg.addColorStop(1, 'rgba(0,0,0,0)');
        var bw = p.w * (.35 + t * .9), x0 = Math.min(px, bx1);
        ctx.globalAlpha = Math.min(.8, t * 1.4) * p.a; ctx.fillStyle = bg;
        ctx.fillRect(x0, py - bw, p.len, bw * 2);
        ctx.globalAlpha = Math.min(1, t * 1.8) * p.a;
        ctx.fillRect(x0, py - bw * .3, p.len * .8, bw * .6);
        ctx.fillStyle = '#ffffff'; ctx.globalAlpha = Math.min(.9, t * 1.6) * p.a;
        ctx.fillRect(Math.min(px, px + p.dir * p.len * .55), py - 0.6, p.len * .55, 1.2);
      } else if (p.rays) {
        ctx.globalCompositeOperation = 'lighter';
        ctx.strokeStyle = p.col; ctx.lineCap = 'round'; ctx.globalAlpha = Math.min(1, t * 1.5) * p.a;
        for (var ri = 0; ri < p.n; ri++) {
          var ra = p.seed + ri / p.n * 6.2832, r0 = 4 + (1 - t) * p.len * .35, r1 = 6 + (1 - t) * p.len * (ri % 2 ? .7 : 1);
          ctx.lineWidth = (ri % 2 ? 1 : 2) * (.5 + t);
          ctx.beginPath(); ctx.moveTo(px + Math.cos(ra) * r0, py + Math.sin(ra) * r0 * .8);
          ctx.lineTo(px + Math.cos(ra) * r1, py + Math.sin(ra) * r1 * .8); ctx.stroke();
        }
      } else if (p.streak) {
        ctx.globalAlpha = Math.min(.9, t * 1.6);
        ctx.strokeStyle = p.col; ctx.lineCap = 'round'; ctx.lineWidth = 2 + 2.4 * t;
        ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px + p.dir * p.len, py); ctx.stroke();
      } else {
        ctx.fillStyle = p.col;
        var s = p.size * (0.4 + t);
        ctx.fillRect(px, py, s, s);
      }
      ctx.restore();
    }
  }
};

// ───────────────────────────────────────────── 화면 · 루프
U.setupCanvas = function () {
  U.cv = document.getElementById('cv');
  U.ctx = U.cv.getContext('2d');
  U.ctx.imageSmoothingEnabled = false;
  function fit() {
    var s = Math.max(1, Math.min(innerWidth / U.W, innerHeight / U.H));
    // 정수배 스케일이 가능하면 정수배로 (픽셀 선명도)
    if (s >= 2) s = Math.floor(s);
    U.cv.style.width = (U.W * s) + 'px';
    U.cv.style.height = (U.H * s) + 'px';
  }
  addEventListener('resize', fit); fit();
};

U.scene = null;
U.setScene = function (s) {
  U.scene = s;
  if (s && s.enter) s.enter();
};

U.startLoop = function () {
  var last = performance.now(), acc = 0;
  function frame(now) {
    requestAnimationFrame(frame);
    var dt = Math.min(0.1, (now - last) / 1000); last = now;
    acc += dt;
    var guard = 0;
    while (acc >= U.STEP && guard++ < 5) {
      acc -= U.STEP;
      if (U.fx.hitstop > 0) { U.fx.hitstop -= U.STEP; }
      else if (U.scene && U.scene.update) U.scene.update(U.STEP);
      U.fx.update(U.STEP);
      U.input.flush();
    }
    if (U.scene && U.scene.draw) U.scene.draw(U.ctx);
  }
  requestAnimationFrame(frame);
};
