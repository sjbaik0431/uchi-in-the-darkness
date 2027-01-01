/* cutscene.js — 대사를 컷신으로 보여 준다
   · 뒤: 게임 화면이 인물 쪽으로 당겨지고, 말 상대가 걸어 들어와 마주 선다(머리 위 말풍선은 지금 말하는 사람).
   · 앞: 양옆에 큰 상반신 초상(표정별 그림) + 흰 말풍선 + 이름표 + 감정 표시. 말하지 않는 쪽은 어둡게.
   · 넘기기: 화면 누르기 / Enter / Space / A.   통째로 건너뛰기: [건너뛰기] 버튼 또는 Esc.
   대사 줄 형식: [이름, 초상, 글, { f: 표정 번호, e: 감정 글자, set: {초상: 표정} }]
   화면(DOM)이 없는 곳(테스트)에서는 game.js 의 기본 대사창으로 그린다. */
(function () {
  var G = U.Game.prototype, HERO = { uchi: 1, gildong: 1 }, FACES = { uchi: 4, gildong: 3, janggeum: 3, suil: 3, mooyoung: 2, seolran: 2 };
  var COL = { uchi: '#2f5fc4', gildong: '#1f7fd0', janggeum: '#c2447c', suil: '#7a45c0', mooyoung: '#1f8f84', seolran: '#9a4bb0' };
  var dom = typeof document !== 'undefined' && document.body && document.body.appendChild ? 1 : 0, ui = null, img = {};

  function path(n, f) { var s = 'assets/portraits/' + n + '_' + f + '.webp', m = window.__UCHI_ASSET_MAP__; return m && m[s] ? m[s] : s; }
  function el(c, p, t) { var n = document.createElement(t || 'div'); n.className = c; if (p) p.appendChild(n); return n; }

  function build() {
    if (ui || !dom) return ui;
    var css = document.createElement('style');
    css.textContent =
      '#cine{position:fixed;inset:0;z-index:12;opacity:0;visibility:hidden;transition:opacity .25s,visibility .25s;cursor:pointer;touch-action:manipulation;user-select:none;-webkit-user-select:none;font-family:"Malgun Gothic","Apple SD Gothic Neo","Noto Sans KR",sans-serif}' +
      '#cine.on{opacity:1;visibility:visible}body.cine #touchui{display:none}' +
      '#cine .st{position:absolute;overflow:hidden}' +
      '#cine .vg{position:absolute;inset:0;background:linear-gradient(180deg,rgba(6,8,24,.5) 0,rgba(6,8,24,0) 26%,rgba(6,8,24,0) 52%,rgba(6,8,24,.72) 100%)}' +
      '#cine .pt{position:absolute;bottom:-2%;height:80%;width:44%;transition:transform .32s cubic-bezier(.2,1.3,.5,1),filter .25s,opacity .25s;opacity:0;will-change:transform}' +
      '#cine .pt.l{left:-4%;transform:translateX(-60%);transform-origin:30% 100%}#cine .pt.r{right:-4%;transform:translateX(60%);transform-origin:70% 100%}' +
      '#cine .pt.in{opacity:1;transform:scale(.93);filter:brightness(.6) saturate(.85)}#cine .pt.in.say{transform:scale(1);filter:none}' +
      '#cine .pt img{position:absolute;bottom:0;height:100%;max-width:none;animation:cineb 3.2s ease-in-out infinite;transform-origin:50% 100%}' +
      '#cine .pt.l img{left:50%;--t:translateX(-50%)}#cine .pt.r img{left:50%;--t:translateX(-50%) scaleX(-1)}' +
      '@keyframes cineb{0%,100%{transform:var(--t) scaleY(1)}50%{transform:var(--t) scaleY(1.012)}}' +
      '#cine .em{position:absolute;top:-15%;font-weight:900;font-size:5.6em;line-height:1;color:#ffb21c;-webkit-text-stroke:.16em #fff;paint-order:stroke fill;filter:drop-shadow(0 .06em 0 rgba(20,30,80,.55));opacity:0}' +
      '#cine .l .em{right:26%;--r:10deg}#cine .r .em{left:26%;--r:-10deg}' +
      '#cine .em.go{animation:cinee .45s cubic-bezier(.2,1.6,.5,1) forwards}@keyframes cinee{0%{opacity:0;transform:scale(.2) rotate(0)}100%{opacity:1;transform:scale(1) rotate(var(--r))}}' +
      '#cine .bb{position:absolute;left:23%;width:54%;bottom:5%;min-height:22%;box-sizing:border-box;background:#fffdf7;border-radius:1.1em;padding:1.3em 1.6em 1em;box-shadow:0 .28em 0 #c9b995,0 .6em 1.4em rgba(0,0,0,.4);color:#2a2130;display:flex;align-items:center}' +
      '#cine .bb p{margin:0;font-size:1.66em;line-height:1.36;font-weight:700;word-break:keep-all;text-wrap:balance}#cine .bb i{font-style:normal;visibility:hidden}' +
      '#cine .nm{position:absolute;top:-1em;padding:.28em 1.1em .34em;border-radius:.7em;color:#fff;font-weight:800;font-size:1.12em;box-shadow:0 .16em 0 rgba(0,0,0,.28);white-space:nowrap}' +
      '#cine .bb.l .nm{left:1.2em}#cine .bb.r .nm{right:1.2em}' +
      '#cine .tl{position:absolute;top:1.6em;width:0;height:0;border:.75em solid transparent}#cine .bb.l .tl{left:-1.35em;border-right-color:#fffdf7}#cine .bb.r .tl{right:-1.35em;border-left-color:#fffdf7}' +
      '#cine .nx{position:absolute;right:1em;bottom:.45em;width:0;height:0;border:.42em solid transparent;border-top:.56em solid #d9852b;border-bottom:0;opacity:0;animation:cinen .7s ease-in-out infinite alternate}#cine .ok .nx{opacity:1}@keyframes cinen{to{transform:translateY(.28em)}}' +
      '#cine .bb.na{background:rgba(10,14,40,.86);color:#fff;box-shadow:none;border:.1em solid rgba(190,210,255,.5);left:16%;width:68%;min-height:15%;justify-content:center;text-align:center}#cine .na .nm,#cine .na .tl{display:none}' +
      '#cine .bb.pop{animation:cinep .24s cubic-bezier(.2,1.5,.5,1)}@keyframes cinep{0%{transform:scale(.9)}100%{transform:scale(1)}}' +
      '#cine button{position:absolute;right:1.2%;top:2.4%;font:800 1.05em "Malgun Gothic","Noto Sans KR",sans-serif;color:#23305c;background:#fff;border:0;border-radius:.8em;padding:.5em .95em .55em;min-height:40px;box-shadow:0 .18em 0 #9fb0d8;cursor:pointer}' +
      '#cine button:focus-visible{outline:3px solid #ffb21c}' +
      '@media (prefers-reduced-motion:reduce){#cine *{animation-duration:.01s!important;animation-iteration-count:1!important;transition-duration:.01s!important}}';
    document.head.appendChild(css);
    ui = { root: el('', document.body) }; ui.root.id = 'cine';
    ui.st = el('st', ui.root); el('vg', ui.st);
    ['l', 'r'].forEach(function (k) { var p = el('pt ' + k, ui.st); ui[k] = { box: p, im: el('', p, 'img'), em: el('em', p), who: '', key: '' }; ui[k].im.alt = ''; });
    ui.bb = el('bb', ui.st); ui.tl = el('tl', ui.bb); ui.nm = el('nm', ui.bb); ui.p = el('', ui.bb, 'p'); ui.nx = el('nx', ui.bb);
    ui.skip = el('', ui.st, 'button'); ui.skip.type = 'button'; ui.skip.textContent = '건너뛰기 ▸▸';
    ui.skip.addEventListener('pointerdown', function (e) { e.stopPropagation(); });
    ui.skip.addEventListener('click', function (e) { e.stopPropagation(); ui.skip.blur(); if (U.scene && U.scene.dialogue) U.scene.skipDialogue(); });
    ui.root.addEventListener('pointerdown', function (e) { U.input.pressed.confirm = true; e.preventDefault(); });
    addEventListener('resize', fit);
    for (var n in FACES) for (var f = 0; f < FACES[n]; f++) { var i = new Image(); i.src = path(n, f); img[n + f] = i; }
    return ui;
  }
  function fit() {
    if (!ui) return; var r = U.cv.getBoundingClientRect(), s = ui.st.style;
    s.left = r.left + 'px'; s.top = r.top + 'px'; s.width = r.width + 'px'; s.height = r.height + 'px';
    s.fontSize = Math.max(10.5, r.width / 60) + 'px';
  }
  function face(k, who, f) {
    var q = ui[k], key = who + f; if (q.key === key) return;
    q.im.src = img[key] ? img[key].src : path(who, f); q.who = who; q.key = key;
  }

  /* 누가 어느 쪽에 서는가 — 우치는 늘 왼쪽. 길동은 적이 있으면 같은 편(왼쪽), 둘만 있으면 오른쪽 */
  function side(c, who) { return who === 'uchi' || (who === 'gildong' && c.foe) ? 'l' : 'r'; }

  G.cineStart = function () {
    var L = this.dialogue, p = this.player, c = this.cine = { k: 0, idx: -1, actors: [], foe: false, f: {} }, seen = {}, self = this;
    L.forEach(function (l) { if (l[1] && !HERO[l[1]] && l[1] !== 'janggeum') c.foe = true; });
    L.forEach(function (l) {
      var w = l[1]; if (!w || seen[w]) return; seen[w] = 1;
      if (w === self.save.who || !U.sprites[w]) return;
      var ally = HERO[w] && c.foe, d = p.face || 1;
      c.actors.push({ who: w, spr: U.sprites[w], off: (ally ? -46 : 78) * d, from: (ally ? -170 : 210) * d, t: 0, flip: ally ? d < 0 : d > 0, ghost: w === 'janggeum', hurt: self.chapterDone && c.foe && !HERO[w] });
    });
    if (!dom) return; build(); fit();
    ui.l.box.className = 'pt l'; ui.r.box.className = 'pt r'; ui.l.key = ui.r.key = ''; ui.l.who = ui.r.who = '';
    ['l', 'r'].forEach(function (k) {                                   // 처음부터 양쪽이 다 보이게 세워 둔다
      for (var i = 0; i < L.length; i++) if (L[i][1] && FACES[L[i][1]] && side(c, L[i][1]) === k) { face(k, L[i][1], (L[i][3] || {}).f || 0); break; }
    });
    document.body.classList.add('cine'); ui.root.classList.add('on');
  };
  G.cineEnd = function () { this.cine = null; if (ui) { ui.root.classList.remove('on'); document.body.classList.remove('cine'); } };
  G.skipDialogue = function () {
    if (!this.dialogue) return; U.audio.sfx('confirm'); this.dialogue = null; this.cineEnd();
    if (this.afterDialogue) { var f = this.afterDialogue; this.afterDialogue = null; f.call(this); }
  };

  function show(g) {                                                    // 새 대사 줄로 바뀌었을 때
    var c = g.cine, l = g.dialogue[g.dlgIdx], o = l[3] || {}, w = l[1]; c.idx = g.dlgIdx;
    for (var s in o.set || {}) if (ui[side(c, s)].who === s) face(side(c, s), s, o.set[s]);
    ['l', 'r'].forEach(function (k) {
      var q = ui[k], on = w && side(c, w) === k;
      if (on && FACES[w]) face(k, w, o.f || 0);
      var lit = on || (o.set && q.who in o.set);
      q.box.className = 'pt ' + k + (q.key ? ' in' : '') + (lit ? ' say' : '');
      q.em.className = 'em'; if (on && o.e && o.e !== '…') { q.em.textContent = o.e; q.em.style.color = { '♥': '#ff4f7d', '!!': '#ff3b30', '?': '#2f8cff' }[o.e] || '#ffb21c'; void q.em.offsetWidth; q.em.className = 'em go'; }
    });
    ui.bb.className = 'bb ' + (w ? side(c, w) : 'na'); void ui.bb.offsetWidth; ui.bb.className += ' pop';
    ui.nm.textContent = l[0]; ui.nm.style.background = COL[w] || '#4a5578'; ui.n = -1;
  }

  var upd = G.updateDialogue;
  G.updateDialogue = function (dt) {
    if (!this.cine || this.cine.lines !== this.dialogue) { this.cineStart(); this.cine.lines = this.dialogue; }
    var c = this.cine, p = this.player; c.k = Math.min(1, c.k + dt * 1.8);
    c.actors.forEach(function (a) { a.t += dt; });
    if (p && !p.dead && (p.onGround || (c.fall = (c.fall || 0) + dt) < .9)) {      // 대사 중에도 숨 쉬고, 공중이었다면 내려앉는다
      var In = U.input, d = In.down, q = In.pressed; In.down = {}; In.pressed = {};
      try { p.update(dt, this.world); } catch (e) {} In.down = d; In.pressed = q;
    }
    if (c.k < .45) return;                                              // 시작하자마자 누르던 키로 첫 줄이 넘어가지 않게
    var r = upd.apply(this, arguments);
    if (!this.dialogue) this.cineEnd(); else if (this.cine && this.cine.lines !== this.dialogue) this.cine = null;
    return r;
  };
  var gu = G.update;
  G.update = function (dt) {                                            // Esc·Tab 은 메뉴 대신 건너뛰기
    if (this.dialogue && !this.paused && U.input.hit('menu')) { U.input.pressed.menu = false; this.skipDialogue(); return; }
    return gu.apply(this, arguments);
  };

  var dd = G.drawDialogue;
  G.drawDialogue = function (ctx) {
    if (!ui || !this.cine) { if (!dom) dd.apply(this, arguments); return; }
    var l = this.dialogue[this.dlgIdx]; if (!l) return;
    if (this.cine.idx !== this.dlgIdx) show(this);
    if (ui.n !== this.dlgChar) {
      ui.n = this.dlgChar; ui.p.textContent = l[2].slice(0, ui.n);
      var rest = document.createElement('i'); rest.textContent = l[2].slice(ui.n); ui.p.appendChild(rest);
      ui.bb.classList.toggle('ok', ui.n >= l[2].length);
    }
  };
  var hud = G.drawHUD;
  G.drawHUD = function (c) { if (this.cine && this.dialogue && dom) return; return hud.apply(this, arguments); };

  function bubble(c, x, y, t) {                                         // 작은 인물 머리 위 '…' 말풍선
    c.save(); c.translate(Math.round(x), Math.round(y + Math.sin(t * 4))); c.fillStyle = '#fff'; c.fillRect(-11, -12, 22, 11); c.fillRect(-12, -11, 24, 9); c.fillRect(-3, -1, 5, 2); c.fillRect(-2, 1, 3, 2);
    c.fillStyle = '#3a4268'; for (var i = 0; i < 3; i++) if (t * 3 % 4 > i) c.fillRect(-7 + i * 5, -8, 3, 3); c.restore();
  }
  var dw = G.drawWorld;
  G.drawWorld = function (c) {
    var q = this.cine; if (!q || !this.dialogue) return dw.apply(this, arguments);
    var p = this.player, e = q.k * q.k * (3 - 2 * q.k), z = 1 + .55 * e, cx = Math.round(U.camera.x), cy = Math.round(U.camera.y);
    var other = null;
    q.actors.forEach(function (a) { if (a.off * p.face > 0) other = a; });
    var px = p.x + p.w / 2, ox = other ? px + other.off : px;
    var sy = p.y + p.h - cy - p.z * U.DEPTH, fx = (px + ox) / 2 - cx, fy = sy - 26, W = U.W, H = U.H;
    var tx = U.clamp(W / 2 - fx * z, W - W * z, 0), ty = U.clamp(H * .46 - fy * z, H - H * z, 0);
    c.save(); c.translate(tx * (z > 1 ? 1 : 0), ty); c.scale(z, z);
    var all = this.enemies; this.enemies = [];                           // 컷신에는 나오는 사람만 보인다(보스도 걸어 나와 마주 선다)
    try { dw.apply(this, arguments); } finally { this.enemies = all; }
    var wd = this.world; function foot(wx) { var g = wd.groundY(wx) - cy - p.z * U.DEPTH; return Math.abs(g - sy) < 56 ? g : sy; }
    var sc = U.zsc(p.z), D = U.DRAW * sc, l = this.dialogue[this.dlgIdx], sp = l && l[1], bx = null, by = sy - 58 * sc;
    q.actors.forEach(function (a) {
      var u = Math.min(1, a.t / .8), x = px + a.from + (a.off - a.from) * u - cx, ay = foot(x + cx), an = u < 1 ? 'run' : a.hurt ? 'hurt' : 'idle';
      c.save(); if (a.ghost) { u = 1; x = px + a.off - cx; an = 'idle'; c.shadowColor = '#fff2c8'; c.shadowBlur = 12; } else { c.fillStyle = 'rgba(0,0,0,.35)'; c.beginPath(); c.ellipse(x, ay, 13, 3.5, 0, 0, 7); c.fill(); }
      a.spr.draw(c, x - D / 2, ay - D + 4 * U.S * sc, an, a.t * (an === 'run' ? 12 : 4), a.flip, a.ghost ? Math.min(1, a.t / 1.2) : undefined, sc); c.restore();
      if (sp === a.who && a.t > .8) { bx = x; by = ay - 58 * sc; }
    });
    if (bx === null && sp === this.save.who) bx = px - cx;
    if (bx !== null) bubble(c, bx, by, this.save.time);
    c.restore();
  };
  var gd = G.draw;
  G.draw = function () {                                                // 컷신은 늘 옆에서 보는 화면으로
    var V = U.view3d, k = V && V.k; if (this.cine && this.dialogue && V) V.k = 0;
    try { return gd.apply(this, arguments); } finally { if (V) V.k = k; }
  };
  if (dom) build();
})();
