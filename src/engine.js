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
    KeyS: 'atk',        // 약공격
    KeyA: 'heavy',      // 강공격
    KeyL: 'dash',       // 회피
    KeyJ: 'atk', KeyK: 'heavy',        // 예전 배치도 계속 통하게 남겨둔다
    KeyI: 'guard', ShiftLeft: 'wire', ShiftRight: 'wire',
    KeyQ: 'swap', KeyE: 'use', Tab: 'menu', Escape: 'menu',
    Enter: 'confirm', KeyF: 'magi'
  },
  // e.code 를 제공하지 않는 입력 경로를 위한 e.key 폴백
  keymap: {
    ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down',
    ' ': 'jump', Spacebar: 'jump',
    s: 'atk', a: 'heavy', l: 'dash',
    j: 'atk', k: 'heavy',
    i: 'guard', Shift: 'wire',
    q: 'swap', e: 'use', Tab: 'menu', Escape: 'menu', Enter: 'confirm', f: 'magi'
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
    'mob_bow', 'mob_mage', 'yomul'];
  // 애니메이션 행 정의 — spritegen.py 의 ANIM_ORDER 와 일치해야 한다
  var order = ['idle', 'walk', 'run', 'jump', 'fall', 'atk1', 'atk2', 'atk3',
    'dash', 'guard', 'hurt', 'death', 'wire', 'cast'];
  var counts = { idle: 4, walk: 6, run: 6, jump: 2, fall: 2, atk1: 4, atk2: 4, atk3: 6, dash: 4, guard: 2, hurt: 2, death: 6, wire: 3, cast: 4 };
  var anims = {};
  order.forEach(function (n, i) { anims[n] = { row: i, frames: counts[n] }; });

  return Promise.all(names.map(function (n) {
    return U.loadImage('assets/sprites/' + n + '.png').then(function (img) {
      U.sprites[n] = new U.Sprite(img, anims);
    });
  }));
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
        x: x, y: y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - (opt.lift || 0),
        life: opt.life || 0.4, max: opt.life || 0.4,
        col: opt.col || '#e8dca8', size: opt.size || 2, grav: opt.grav === undefined ? 240 : opt.grav
      });
    }
  },
  slash: function (x, y, dir, col, size) {
    size = size || 1;
    this.list.push({
      slash: true, x: x, y: y, dir: dir, size: size,
      life: .13 * size, max: .13 * size, col: col || 'rgba(230,240,255,.95)'
    });
    // 참격 궤적을 따라 흩어지는 불꽃
    this.spawn(x, y, Math.round(7 * size), {
      col: '#fdf6e0', spd: 190 * size, life: .28, grav: 60,
      ang: dir > 0 ? 0 : Math.PI, spread: 1.9, size: 2
    });
  },
  text: function (x, y, s, col) {
    this.list.push({ txt: s, x: x, y: y, vy: -30, life: .7, max: .7, col: col || '#fff' });
  },
  stop: function (t) { this.hitstop = Math.max(this.hitstop, t); },
  bang: function (c, t) { this.flash = t || .08; this.flashCol = c || '#fff'; },

  update: function (dt) {
    if (this.flash > 0) this.flash -= dt;
    for (var i = this.list.length - 1; i >= 0; i--) {
      var p = this.list[i];
      p.life -= dt;
      if (p.life <= 0) { this.list.splice(i, 1); continue; }
      if (p.txt) { p.y += p.vy * dt; p.vy *= 0.92; continue; }
      if (p.slash) continue;
      p.x += p.vx * dt; p.y += p.vy * dt;
      p.vy += p.grav * dt; p.vx *= 0.96;
    }
  },

  draw: function (ctx, cx, cy) {
    for (var i = 0; i < this.list.length; i++) {
      var p = this.list[i], t = p.life / p.max;
      ctx.save();
      ctx.globalAlpha = Math.min(1, t * 1.6);
      if (p.txt) {
        ctx.fillStyle = p.col; ctx.font = '8px "Malgun Gothic"'; ctx.textAlign = 'center';
        ctx.fillText(p.txt, Math.round(p.x - cx), Math.round(p.y - cy));
      } else if (p.slash) {
        // 참격 — 바깥 궤적 + 안쪽 흰 심지 2겹으로 그려 훨씬 강렬하게 보이게 한다
        var S = p.size || 1;
        var px = Math.round(p.x - cx), py = Math.round(p.y - cy);
        var r = (20 + (1 - t) * 18) * S;
        var a0 = p.dir > 0 ? -1.15 : Math.PI + 1.15;
        var a1 = p.dir > 0 ? 1.15 : Math.PI - 1.15;
        ctx.lineCap = 'round';
        ctx.globalAlpha = Math.min(.85, t * 1.3);
        ctx.strokeStyle = p.col; ctx.lineWidth = (1.5 + 5 * t) * S;
        ctx.beginPath(); ctx.arc(px, py, r, a0, a1, p.dir < 0); ctx.stroke();
        ctx.globalAlpha = Math.min(.95, t * 1.6);
        ctx.strokeStyle = '#ffffff'; ctx.lineWidth = (0.6 + 1.6 * t) * S;
        ctx.beginPath(); ctx.arc(px, py, r * 1.02, a0 * .78, a1 * .78, p.dir < 0); ctx.stroke();
      } else {
        ctx.fillStyle = p.col;
        var s = p.size * (0.4 + t);
        ctx.fillRect(Math.round(p.x - cx), Math.round(p.y - cy), s, s);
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
