/* 우치 인 더 다크니스 — 오프닝 시네마틱
   장엄한 내레이션(35.9초, data/narr.js 에 base64 로 내장) + 절차적 효과음 + 캔버스 연출.
   모든 장면의 시각은 내레이션의 쉼(pause)에 맞춰 둔다.
   내레이션을 못 불러오면 브라우저 음성합성(speechSynthesis)으로 자막을 읽는다. */

// [시작, 끝, 자막]  — ffmpeg silencedetect 로 잰 실제 발화 구간
U.INTRO_SUBS = [
  [0.0, 1.6, '서기 1705년.'],
  [2.2, 3.3, '조선의 하늘 아래,'], [3.6, 5.2, '마가 깨어났다.'],
  [5.7, 8.0, '사랑하는 이를 잃은 검객, 우치.'],
  [8.7, 11.2, '그의 검은 어둠을 먹으며 자라난다.'],
  [12.0, 14.5, '벗이었던 수일은 마교의 교주가 되어,'],
  [14.8, 17.3, '만주 벌판 끝에서 그를 기다린다.'],
  [18.0, 19.8, '묘향산의 안개를 지나,'], [20.0, 21.3, '압록강을 건너,'], [21.6, 23.2, '백두의 설산을 넘어.'],
  [23.8, 26.2, '검을 휘두를수록 마기는 차오르고,'], [26.6, 28.0, '마기가 차오를수록,'], [28.2, 29.8, '사람은 멀어진다.'],
  [30.3, 31.4, '싸울 것인가.'], [31.7, 33.0, '삼켜질 것인가.']
];
U.INTRO_END = 44;

// 효과음 큐 [시각, 효과음] — 쉼 직전·직후에 쾅 하고 때려서 목소리를 받친다
U.INTRO_CUES = [
  [0.1, 'gong'], [0.3, 'heart'], [1.0, 'heart'], [1.7, 'heart'], [2.4, 'heart'],
  [2.6, 'boom'], [3.6, 'horn'], [4.7, 'thunder'], [4.8, 'boom'],
  [5.6, 'sworddraw'], [6.6, 'whoosh'], [8.6, 'taiko'], [10.4, 'clang'], [11.0, 'taiko'], [11.6, 'taiko'],
  [11.9, 'horn'], [12.4, 'taiko'], [13.0, 'taiko'], [13.6, 'taiko'], [14.2, 'taiko'],
  [14.8, 'horn_hi'], [15.4, 'taiko'], [16.0, 'taiko'], [16.6, 'taiko'], [17.2, 'boom'],
  [18.0, 'whoosh'], [18.05, 'taiko'], [20.0, 'whoosh'], [20.05, 'taiko'], [21.55, 'whoosh'], [21.6, 'taiko'],
  [22.9, 'boom'],
  [23.7, 'magi'], [24.4, 'slash3'], [25.1, 'slash2'], [25.8, 'slash3'], [26.6, 'magi'], [27.2, 'slash3'],
  [27.8, 'slash2'], [28.2, 'slash3'], [28.8, 'taiko'], [29.2, 'taiko'], [29.6, 'taiko'],
  [30.2, 'boom'], [31.6, 'boom'], [33.4, 'taiko'], [33.5, 'taiko'],
  [33.55, 'boom'], [33.55, 'thunder'], [33.6, 'horn_hi'], [33.6, 'gong'], [34.0, 'taiko'], [34.05, 'boom'], [34.4, 'taiko'], [34.45, 'boom'], [34.9, 'whoosh'], [35.0, 'slash3'], [35.5, 'sworddraw'], [35.55, 'whoosh'], [36.0, 'purify'], [37.5, 'thunder']
];

U.IntroScene = function () {
  var self = this;
  this.phase = 'gate';      // gate(아무 키) → play → out
  this.T = 0; this.g = 0;
  this.ci = 0; this.si = 0; this.flash = 0; this.shake = 0; this.fade = 0;
  this.any = false; this.starting = false; this.narrOK = false; this.speech = false;
  this._kd = function () { self.any = true; };
  if (typeof addEventListener === 'function') {
    addEventListener('keydown', this._kd); addEventListener('mousedown', this._kd);
    addEventListener('touchstart', this._kd);
  }
};

U.IntroScene.prototype.begin = function () {
  var self = this, A = U.audio;
  this.starting = true;
  A.init();
  try { if (A.ctx && A.ctx.resume) A.ctx.resume(); } catch (e) {}
  var started = false;
  function go() {
    if (started) return; started = true;
    self.phase = 'play'; self.T = 0;
    A.play('intro');
    if (self.narrOK && A.playNarr('a', 1.7)) { /* 내레이션 재생 */ }
    else self.speech = true;
  }
  var d = (typeof U.NARR === 'object' && U.NARR) || {};
  A.loadNarr('b', d.b);                       // 새 게임 시작용(기다리지 않는다)
  A.loadNarr('a', d.a, function (ok) { self.narrOK = ok; go(); });
  setTimeout(go, 2500);                       // 디코드가 늦으면 음성합성으로 대체
};

U.IntroScene.prototype.finish = function () {
  if (this.phase === 'out') return;
  this.phase = 'out'; this.fade = 0;
  U.audio.stopNarr();
  try { if (this.speech && typeof speechSynthesis !== 'undefined') speechSynthesis.cancel(); } catch (e) {}
};

U.IntroScene.prototype.leave = function () {
  if (typeof removeEventListener === 'function') {
    removeEventListener('keydown', this._kd); removeEventListener('mousedown', this._kd);
    removeEventListener('touchstart', this._kd);
  }
  U.setScene(new U.TitleScene());
};

U.IntroScene.prototype.update = function (dt) {
  var In = U.input;
  this.g += dt;
  if (this.phase === 'gate') {
    if (this.any && !this.starting) this.begin();
    return;
  }
  if (this.phase === 'out') {
    this.fade += dt * 2.2;
    if (this.fade >= 1) this.leave();
    return;
  }
  this.T += dt;
  var T = this.T, cues = U.INTRO_CUES;
  while (this.ci < cues.length && cues[this.ci][0] <= T) {
    var nm = cues[this.ci][1];
    U.audio.sfx(nm);
    if (nm === 'boom' || nm === 'thunder') { this.shake = 7; this.flash = nm === 'thunder' ? 1 : .35; }
    if (nm === 'taiko') this.shake = Math.max(this.shake, 3);
    if (nm === 'slash3' || nm === 'slash2') { this.flash = .5; this.shake = 6; }
    this.ci++;
  }
  var subs = U.INTRO_SUBS;
  while (this.si < subs.length && subs[this.si][0] <= T) {
    if (this.speech) this.say(subs[this.si][2]);
    this.si++;
  }
  this.flash = Math.max(0, this.flash - dt * 2.4);
  this.shake = Math.max(0, this.shake - dt * 14);
  if ((In.hit('confirm') || In.hit('menu')) && T > .8 && T < U.INTRO_END - 1) this.finish();
  else if (T > U.INTRO_END) this.finish();
};

U.IntroScene.prototype.say = function (txt) {
  try {
    if (typeof speechSynthesis === 'undefined' || typeof SpeechSynthesisUtterance === 'undefined') return;
    var u = new SpeechSynthesisUtterance(txt);
    u.lang = 'ko-KR'; u.rate = .85; u.pitch = .6;
    speechSynthesis.speak(u);
  } catch (e) {}
};

// ───────────────────────────────────────────── 그리기 도구
U.IntroScene.prototype.hash = function (i) { var s = Math.sin(i * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };

U.IntroScene.prototype.ridge = function (ctx, y, amp, col, seed, scroll, freq) {
  ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(0, U.H);
  for (var x = 0; x <= U.W + 8; x += 8) {
    var u = (x + scroll) * (freq || .012);
    ctx.lineTo(x, y - (Math.abs(Math.sin(u + seed)) * .7 + Math.abs(Math.sin(u * 2.3 + seed * 1.7)) * .3) * amp);
  }
  ctx.lineTo(U.W, U.H); ctx.fill();
};

U.IntroScene.prototype.sky = function (ctx, top, bot) {
  var g = ctx.createLinearGradient(0, 0, 0, U.H);
  g.addColorStop(0, top); g.addColorStop(1, bot);
  ctx.fillStyle = g; ctx.fillRect(0, 0, U.W, U.H);
};

U.IntroScene.prototype.spr = function (ctx, name, x, y, anim, fr, flip, sc, al) {
  var s = U.sprites[name]; if (!s) return;
  var D = U.DRAW * (sc || 1);
  s.draw(ctx, x - D / 2, y - D, anim, fr, flip, al, sc);
};

U.IntroScene.prototype.bolt = function (ctx, x, seed, col) {
  ctx.strokeStyle = col; ctx.lineWidth = 2; ctx.beginPath();
  var px = x, py = 0; ctx.moveTo(px, py);
  for (var i = 1; i < 9; i++) {
    px += (this.hash(seed + i) - .5) * 46; py = i * 22;
    ctx.lineTo(px, py);
  }
  ctx.stroke();
};

U.IntroScene.prototype.rays = function (ctx, cx, cy, n, len, col, rot) {
  ctx.fillStyle = col;
  for (var i = 0; i < n; i++) {
    var a = rot + i / n * 6.2832, w = .05 + this.hash(i) * .05;
    ctx.beginPath(); ctx.moveTo(cx, cy);
    ctx.lineTo(cx + Math.cos(a - w) * len, cy + Math.sin(a - w) * len);
    ctx.lineTo(cx + Math.cos(a + w) * len, cy + Math.sin(a + w) * len);
    ctx.fill();
  }
};

U.IntroScene.prototype.txt = function (ctx, s, x, y, size, col, a) {
  ctx.globalAlpha = U.clamp(a === undefined ? 1 : a, 0, 1);
  ctx.font = size + 'px "Malgun Gothic"'; ctx.textAlign = 'center';
  ctx.fillStyle = '#000'; ctx.fillText(s, x + 1, y + 1);
  ctx.fillStyle = col; ctx.fillText(s, x, y);
  ctx.globalAlpha = 1;
};

// ───────────────────────────────────────────── 장면
// A. 0 ~ 5.7  마기가 깨어난다
U.IntroScene.prototype.sceneA = function (ctx, T) {
  var k = U.clamp(T / 5.7, 0, 1);
  this.sky(ctx, '#05030a', '#1a0a22');
  for (var i = 0; i < 50; i++) {                       // 별
    ctx.fillStyle = 'rgba(255,240,220,' + (.25 + .5 * this.hash(i + 9) * (.6 + .4 * Math.sin(T * 3 + i))) + ')';
    ctx.fillRect(this.hash(i) * U.W, this.hash(i + 50) * 150, 1, 1);
  }
  var my = 190 - k * 105, mx = 330;                    // 달이 떠오른다 (점점 붉게)
  var mg = ctx.createRadialGradient(mx, my, 6, mx, my, 70 + k * 40);
  mg.addColorStop(0, 'rgba(255,' + Math.round(220 - k * 150) + ',' + Math.round(200 - k * 150) + ',.9)');
  mg.addColorStop(1, 'rgba(120,20,60,0)');
  ctx.fillStyle = mg; ctx.fillRect(0, 0, U.W, U.H);
  ctx.fillStyle = 'rgb(255,' + Math.round(235 - k * 150) + ',' + Math.round(215 - k * 150) + ')';
  ctx.beginPath(); ctx.arc(mx, my, 22, 0, 6.3); ctx.fill();
  // 마기 소용돌이
  ctx.lineWidth = 2;
  for (var r = 0; r < 9; r++) {
    ctx.strokeStyle = 'rgba(' + (150 + r * 10) + ',40,' + (170 - r * 6) + ',' + (.1 + k * .35) + ')';
    ctx.beginPath();
    ctx.ellipse(mx, my, 26 + r * 14 * (.5 + k), 10 + r * 6 * (.5 + k), T * (.6 + r * .07), 0, 5.2);
    ctx.stroke();
  }
  this.ridge(ctx, 215, 70, '#120a1c', 1.3, T * 3);
  this.ridge(ctx, 245, 48, '#0a0612', 4.1, T * 7, .02);
  if (T > 4.7 && T < 5.3) {                            // 번개
    this.bolt(ctx, 250 + this.hash(Math.floor(T * 30)) * 100, 5, '#fff');
    this.bolt(ctx, 90 + this.hash(7) * 60, 11, '#d8b8ff');
  }
  this.txt(ctx, '西紀 1705', U.W / 2, 112, 30, '#e8dcc8', T < 1.6 ? T / .6 : 1 - (T - 1.6) * 1.6);
  if (T > 3.5) this.txt(ctx, '魔', U.W / 2, 120, 64 + (T - 3.5) * 20, '#c0206a', (T - 3.5) * 1.6 - (T > 5 ? (T - 5) * 3 : 0));
};

// B. 5.7 ~ 11.9  검객 우치
U.IntroScene.prototype.sceneB = function (ctx, T) {
  var t = T - 5.7;
  this.sky(ctx, '#1a0612', '#5a1830');
  var mg = ctx.createRadialGradient(150, 100, 8, 150, 100, 130);
  mg.addColorStop(0, 'rgba(255,120,100,.9)'); mg.addColorStop(1, 'rgba(255,60,80,0)');
  ctx.fillStyle = mg; ctx.fillRect(0, 0, U.W, U.H);
  this.ridge(ctx, 200, 90, '#2a0c1c', 2.2, t * 2);
  ctx.save();
  var z = 1 + t * .05; ctx.translate(U.W * .62, U.H * .72); ctx.scale(z, z); ctx.translate(-U.W * .62, -U.H * .72);
  ctx.fillStyle = '#0a0410'; ctx.beginPath();            // 절벽
  ctx.moveTo(220, U.H); ctx.lineTo(240, 205); ctx.lineTo(380, 198); ctx.lineTo(U.W + 20, 215); ctx.lineTo(U.W + 20, U.H); ctx.fill();
  this.spr(ctx, 'uchi', 310, 206, 'idle', t * 4, true, 1.8);
  ctx.restore();
  for (var i = 0; i < 26; i++) {                         // 흩날리는 꽃잎
    var px = (this.hash(i) * 600 - t * (40 + this.hash(i + 3) * 40) + 600) % 520 - 20;
    var py = (this.hash(i + 20) * 300 + t * (24 + this.hash(i + 5) * 20)) % 280;
    ctx.fillStyle = 'rgba(255,170,190,.7)'; ctx.fillRect(px, py, 2, 2);
  }
  if (t > 2.9 && t < 3.3) {                              // 검광
    ctx.fillStyle = 'rgba(255,255,255,' + (1 - (t - 2.9) * 2.5) + ')';
    ctx.fillRect(0, 120 + (t - 2.9) * 40, U.W, 2);
  }
  this.txt(ctx, '劍客', 120, 214, 22, '#ffd8c0', t < 1.5 ? 0 : (t - 1.5));
  if (t > 3.1) this.txt(ctx, '— 그의 검은 어둠을 먹는다 —', 120, 232, 10, '#c89aa8', t - 3.1);
};

// C. 11.9 ~ 18.0  마교와 수일
U.IntroScene.prototype.sceneC = function (ctx, T) {
  var t = T - 11.9, pulse = Math.max(0, 1 - ((t * 1.667) % 1) * 2.2);
  this.sky(ctx, '#200308', '#6a0a14');
  this.rays(ctx, U.W / 2, 120, 16, 340, 'rgba(255,80,40,' + (.06 + pulse * .08) + ')', t * .15);
  this.ridge(ctx, 190, 55, '#2a0408', 3.3, t * 2);
  ctx.save(); ctx.translate(U.W / 2, U.H * .7); var z = 1 + t * .03 + pulse * .015; ctx.scale(z, z); ctx.translate(-U.W / 2, -U.H * .7);
  for (var s = 0; s < 6; s++) {                           // 제단 계단
    ctx.fillStyle = 'rgb(' + (38 + s * 6) + ',8,12)'; ctx.fillRect(110 + s * 14, 150 + s * 14, 260 - s * 28, 14);
  }
  for (var i = 0; i < 2; i++) {                           // 깃발
    var fx = i ? 380 : 90, wv = Math.sin(t * 4 + i) * 6;
    ctx.fillStyle = '#1a0408'; ctx.fillRect(fx, 60, 3, 120);
    ctx.fillStyle = '#9a0f22'; ctx.beginPath(); ctx.moveTo(fx + 3, 64); ctx.lineTo(fx + 40 + wv, 74); ctx.lineTo(fx + 36 + wv, 104); ctx.lineTo(fx + 3, 112); ctx.fill();
  }
  var rows = ['mob_sword_dark', 'mob_shield', 'mob_sword_dark', 'mob_bow'];
  for (i = 0; i < 8; i++) {                               // 교도 행렬 — 시간이 갈수록 입장
    var ex = 50 + i * 54, show = U.clamp((t - i * .25) * 3, 0, 1);
    if (show > 0) this.spr(ctx, rows[i % 4], ex, 236, 'idle', t * 4 + i, i > 3, 1.1, show);
  }
  this.spr(ctx, 'suil', U.W / 2, 198, 'idle', t * 3, false, 1.35 + pulse * .05);
  ctx.restore();
  this.txt(ctx, '魔敎', U.W / 2, 56, 34 + pulse * 3, '#ff5a40', U.clamp(t * 2, 0, 1));
  if (t > 2.8) this.txt(ctx, '교주 수일 · 만주 벌판의 끝', U.W / 2, 78, 10, '#ffc0a8', t - 2.8);
};

// D. 18.0 ~ 23.8  묘향산 → 압록강 → 백두
U.IntroScene.prototype.sceneD = function (ctx, T) {
  var idx = T < 20.0 ? 0 : (T < 21.6 ? 1 : 2);
  var st = [18.0, 20.0, 21.6][idx], t = T - st, sc = t * 160;
  var sky = [['#2a3a48', '#8aa0b0'], ['#18304a', '#5a88a8'], ['#9ab8d8', '#f0f6ff']][idx];
  this.sky(ctx, sky[0], sky[1]);
  if (idx === 0) {                                         // 안개 낀 산
    this.ridge(ctx, 150, 80, '#5a7080', 1.1, sc * .2, .008);
    this.ridge(ctx, 190, 60, '#3a5060', 2.4, sc * .4);
    for (var m = 0; m < 6; m++) { ctx.fillStyle = 'rgba(210,225,235,.18)'; ctx.fillRect(((m * 130 - sc * .8) % 620 + 620) % 620 - 70, 120 + m * 14, 160, 16); }
  } else if (idx === 1) {                                  // 강
    this.ridge(ctx, 140, 40, '#2a4058', 3.7, sc * .2);
    ctx.fillStyle = '#1a3a5a'; ctx.fillRect(0, 170, U.W, 100);
    for (m = 0; m < 22; m++) {
      ctx.strokeStyle = 'rgba(190,225,255,.35)';
      ctx.beginPath(); var wx = ((m * 47 - sc * 1.4) % 560 + 560) % 560 - 40, wy = 180 + (m % 6) * 14;
      ctx.moveTo(wx, wy); ctx.lineTo(wx + 22, wy); ctx.stroke();
    }
  } else {                                                 // 백두 설산
    this.ridge(ctx, 150, 120, '#e8f0fa', .6, sc * .15, .006);
    this.ridge(ctx, 205, 70, '#c0d2e6', 5.2, sc * .35);
    for (m = 0; m < 70; m++) {
      ctx.fillStyle = 'rgba(255,255,255,.85)';
      ctx.fillRect((this.hash(m) * 520 + t * 30 - sc * .2 + 520) % 500, (this.hash(m + 90) * 300 + t * 90) % 270, 2, 2);
    }
  }
  ctx.fillStyle = ['#1a2a22', '#102030', '#aec4dc'][idx]; ctx.fillRect(0, 232, U.W, 40);
  var rx = -40 + t * (idx === 2 ? 180 : 250) % 560;
  this.spr(ctx, 'uchi', U.clamp(rx, -40, 360), 238, 'run', t * 12, false, 1.3);
  this.txt(ctx, ['妙香山', '鴨綠江', '白頭山'][idx], 90, 70 + (idx === 2 ? 0 : 0), 28, idx === 2 ? '#20406a' : '#f0f6ff', U.clamp(t * 3, 0, 1));
  this.txt(ctx, ['묘향산', '압록강', '백두산'][idx], 90, 90, 10, idx === 2 ? '#385a88' : '#c0d0dc', U.clamp(t * 3, 0, 1));
  ctx.fillStyle = 'rgba(255,255,255,' + Math.max(0, .6 - t * 4) + ')'; ctx.fillRect(0, 0, U.W, U.H);   // 전환 섬광
};

// E. 23.8 ~ 30.3  마기
U.IntroScene.prototype.sceneE = function (ctx, T) {
  var t = T - 23.8, k = U.clamp(t / 6, 0, 1);
  this.sky(ctx, '#0a0210', 'rgb(' + Math.round(50 + k * 110) + ',6,' + Math.round(40 + k * 20) + ')');
  this.rays(ctx, 240, 150, 22, 340, 'rgba(255,40,90,' + (.05 + k * .14) + ')', -t * .5 * (1 + k));
  ctx.lineWidth = 2;
  for (var r = 0; r < 12; r++) {                           // 소용돌이 마기
    ctx.strokeStyle = 'rgba(200,40,140,' + (.12 + k * .3) + ')';
    ctx.beginPath(); ctx.ellipse(240, 160, 30 + r * 18, 14 + r * 7, t * (1 + r * .08), 0, 4.8); ctx.stroke();
  }
  var side = t > 4.4;                                      // 4.4초부터 길동이 멀어진다
  ctx.fillStyle = '#0c0410'; ctx.fillRect(0, 232, U.W, 40);
  var sw = Math.floor((t - .6) / .7);                      // 연속 베기
  if (t > .6 && t < 5.6) {
    var ph = ((t - .6) % .7) / .7;
    ctx.strokeStyle = 'rgba(255,255,255,' + (1 - ph) + ')'; ctx.lineWidth = 5 * (1 - ph) + 1;
    ctx.beginPath(); ctx.arc(240, 170, 62 + ph * 18, sw % 2 ? 2.2 : -1.0, sw % 2 ? 4.2 : 1.2); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,50,110,' + (1 - ph) + ')'; ctx.lineWidth = 9 * (1 - ph);
    ctx.beginPath(); ctx.arc(240, 170, 56 + ph * 18, sw % 2 ? 2.2 : -1.0, sw % 2 ? 4.2 : 1.2); ctx.stroke();
  }
  if (side) {
    var ga = U.clamp(1 - (t - 4.4) / 1.6, 0, 1), gx = 130 - (t - 4.4) * 60;
    this.spr(ctx, 'gildong', gx, 238, 'walk', t * 6, true, 1.1, ga);
  }
  var sh = (this.hash(Math.floor(t * 40)) - .5) * 4 * k;
  this.spr(ctx, 'uchi_magi', 240 + sh, 238, 'atk3', t * 9, false, 1.9);
  // 마기 게이지
  ctx.fillStyle = 'rgba(0,0,0,.6)'; ctx.fillRect(110, 50, 260, 9);
  var gg = ctx.createLinearGradient(110, 0, 370, 0); gg.addColorStop(0, '#6b2d5c'); gg.addColorStop(1, '#ff2a6a');
  ctx.fillStyle = gg; ctx.fillRect(111, 51, 258 * k, 7);
  this.txt(ctx, '魔氣 ' + Math.round(k * 100) + '%', U.W / 2, 44, 11, '#ffb0d0', 1);
};

// F. 30.3 ~  선택 · 타이틀 폭발
U.IntroScene.prototype.sceneF = function (ctx, T) {
  var t = T - 30.3;
  if (T < 31.7) {
    ctx.fillStyle = '#000'; ctx.fillRect(0, 0, U.W, U.H);
    var pu = Math.max(0, 1 - t * 2);
    this.big(ctx, '싸울 것인가', U.W / 2 + (this.hash(Math.floor(t * 30)) - .5) * 3, 140, 38 + t * 4, { a: U.clamp(t * 5, 0, 1), sc: 1 + Math.max(0, .3 - t) * 2, ca: 4, cols: ['#ffffff', '#e8f0ff', '#9ab8ff', '#3858b0'], glow: 'rgba(120,170,255,.9)' });
    ctx.fillStyle = 'rgba(255,255,255,' + pu * .2 + ')'; ctx.fillRect(0, 0, U.W, U.H);
  } else if (T < 33.5) {
    var u = T - 31.7;
    ctx.fillStyle = '#16020a'; ctx.fillRect(0, 0, U.W, U.H);
    this.rays(ctx, U.W / 2, 135, 18, 360, 'rgba(255,30,70,' + (.06 + u * .08) + ')', u);
    this.big(ctx, '삼켜질 것인가', U.W / 2 + (this.hash(Math.floor(u * 40)) - .5) * 5, 140, 38 + u * 5, { a: U.clamp(u * 5, 0, 1), sc: 1 + Math.max(0, .3 - u) * 2.5, ca: 6, cols: ['#ffd0d8', '#ff4a66', '#c01030', '#500010'], glow: 'rgba(255,20,60,1)', blur: 20 });
    if (u > 1.0) { ctx.fillStyle = 'rgba(0,0,0,' + (u - 1.0) * 1.1 + ')'; ctx.fillRect(0, 0, U.W, U.H); }
  } else {
    this.sceneTitle(ctx, T - 33.5);
  }
};

// 굵은 타이틀 글자 — 색수차 · 외곽선 · 불꽃 그라디언트 · 번쩍이는 빛줄기
U.IntroScene.prototype.big = function (ctx, s, x, y, size, o) {
  o = o || {};
  var a = U.clamp(o.a === undefined ? 1 : o.a, 0, 1); if (a <= 0) return;
  var sc = o.sc || 1, ca = o.ca || 0;
  ctx.save();
  ctx.globalAlpha = a; ctx.translate(x, y); ctx.scale(sc, sc * (o.sy || 1));
  ctx.font = 'bold ' + size + 'px "Malgun Gothic", sans-serif'; ctx.textAlign = 'center';
  ctx.lineJoin = 'round';
  if (ca > .3) {                                         // 색수차
    ctx.fillStyle = 'rgba(255,20,60,.7)'; ctx.fillText(s, -ca, 0);
    ctx.fillStyle = 'rgba(40,200,255,.6)'; ctx.fillText(s, ca, 0);
  }
  ctx.shadowColor = o.glow || 'rgba(255,60,40,.9)'; ctx.shadowBlur = o.blur === undefined ? 14 : o.blur;
  ctx.lineWidth = Math.max(2, size / 9); ctx.strokeStyle = '#2a0610'; ctx.strokeText(s, 0, 0);
  ctx.shadowBlur = 0;
  var g = ctx.createLinearGradient(0, -size * .85, 0, size * .1);
  var c = o.cols || ['#fffbe8', '#ffc24a', '#e8302a', '#8a0c28'];
  g.addColorStop(0, c[0]); g.addColorStop(.35, c[1]); g.addColorStop(.7, c[2]); g.addColorStop(1, c[3]);
  ctx.fillStyle = g; ctx.fillText(s, 0, 0);
  if (o.glint !== undefined) {                           // 칼날 빛줄기가 글자 위로 지나간다
    var gx = o.glint, gl = ctx.createLinearGradient(gx - 26, -size, gx + 26, size * .2);
    gl.addColorStop(0, 'rgba(255,255,255,0)'); gl.addColorStop(.5, 'rgba(255,255,255,.95)');
    gl.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = gl; ctx.fillText(s, 0, 0);
  }
  ctx.restore();
};

U.IntroScene.prototype.slashLine = function (ctx, x0, y0, x1, y1, k, w) {
  if (k <= 0 || k >= 1) return;
  var f = Math.min(1, k * 5), al = 1 - k;
  ctx.save(); ctx.lineCap = 'round';
  ctx.strokeStyle = 'rgba(255,60,80,' + al * .7 + ')'; ctx.lineWidth = w * 3 * al + 1;
  ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x0 + (x1 - x0) * f, y0 + (y1 - y0) * f); ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,' + al + ')'; ctx.lineWidth = w * al + .5;
  ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x0 + (x1 - x0) * f, y0 + (y1 - y0) * f); ctx.stroke();
  ctx.restore();
};

// 타이틀 — L 은 33.5초부터의 경과 시간
U.IntroScene.prototype.sceneTitle = function (ctx, L) {
  var W = U.W, cx = W / 2, g = this.g, i;
  this.sky(ctx, '#05020a', '#2a0a30');
  var pulse = .5 + .5 * Math.sin(g * 3);
  // 거대한 魔 — 뒤에서 이글거린다
  var ms = 1 + Math.max(0, .5 - L) * 3;
  ctx.save(); ctx.translate(cx, 150); ctx.scale(ms, ms);
  ctx.font = 'bold 210px "Malgun Gothic", serif'; ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(120,10,40,' + U.clamp(L * 2, 0, 1) * (.22 + .08 * pulse) + ')'; ctx.fillText('魔', 0, 70);
  ctx.restore();
  // 회전하는 광선 2겹
  this.rays(ctx, cx, 120, 28, 440, 'rgba(255,110,50,' + (.2 * U.clamp(L * 2, 0, 1) * (.7 + .3 * pulse)) + ')', L * .22);
  this.rays(ctx, cx, 120, 14, 440, 'rgba(170,60,230,.16)', -L * .18);
  // 폭발 충격파 링
  for (i = 0; i < 3; i++) {
    var rk = L - i * .18; if (rk < 0 || rk > 1.4) continue;
    ctx.strokeStyle = 'rgba(255,' + (200 - i * 50) + ',150,' + Math.max(0, 1 - rk / 1.4) + ')';
    ctx.lineWidth = 5 - i; ctx.beginPath(); ctx.ellipse(cx, 120, rk * 300, rk * 170, 0, 0, 6.3); ctx.stroke();
  }
  // 사방으로 튀는 불티 (초반) + 계속 솟아오르는 불씨
  for (i = 0; i < 70; i++) {
    var a = this.hash(i) * 6.2832, d = Math.min(L, 2.2) * (50 + this.hash(i + 70) * 190);
    var al2 = Math.max(0, 1 - L * .35);
    if (al2 <= 0) break;
    ctx.fillStyle = 'rgba(255,' + Math.round(150 + this.hash(i) * 100) + ',80,' + al2 + ')';
    ctx.fillRect(cx + Math.cos(a) * d, 120 + Math.sin(a) * d * .62 + L * L * 8, 2, 2);
  }
  for (i = 0; i < 46; i++) {
    var sp = 14 + this.hash(i + 200) * 34;
    var ey = U.H - ((g * sp + this.hash(i + 300) * 400) % 300) + 20;
    var ex = this.hash(i + 100) * W + Math.sin(g * 1.7 + i) * 9;
    var ea = U.clamp((ey - 20) / 200, 0, 1) * U.clamp(L * 1.5, 0, 1);
    ctx.fillStyle = 'rgba(255,' + (120 + (i % 5) * 28) + ',60,' + ea * .85 + ')';
    ctx.fillRect(ex, ey, i % 3 ? 1 : 2, i % 3 ? 1 : 2);
  }
  // 칼질 3번 — 화면을 가른다
  this.slashLine(ctx, -10, 40, W + 10, 200, (L - .45) / .4, 5);
  this.slashLine(ctx, W + 10, 50, -10, 210, (L - .85) / .4, 5);
  this.slashLine(ctx, -10, 190, W + 10, 70, (L - 1.45) / .4, 4);

  // 우 · 치 — 내리꽂힌다
  var hit = Math.max(0, .35 - Math.abs(L - .5)) , hit2 = Math.max(0, .35 - Math.abs(L - .9));
  var k1 = U.clamp((L - .45) / .22, 0, 1), k2 = U.clamp((L - .85) / .22, 0, 1);
  var ease = function (k) { return 1 + 3.2 * Math.pow(1 - k, 2); };
  var breath = 1 + .012 * Math.sin(g * 2.4);
  var ca1 = hit * 14, ca2 = hit2 * 14;
  var glintX = -120 + ((L - 2.1) / .9) * (W + 240);
  var gOn = L > 2.1 && L < 3.0;
  this.big(ctx, '우', cx - 46, 128 - (1 - k1) * 70, 80, { a: k1 * 3, sc: ease(k1) * breath, ca: ca1 + 1.5, blur: 16 + 10 * pulse, glint: gOn ? glintX - (cx - 46) : undefined });
  this.big(ctx, '치', cx + 46, 128 - (1 - k2) * 70, 80, { a: k2 * 3, sc: ease(k2) * breath, ca: ca2 + 1.5, blur: 16 + 10 * pulse, glint: gOn ? glintX - (cx + 46) : undefined });
  // 충격 직후 지면 균열 빛
  if (L > .5 && L < .9) { ctx.fillStyle = 'rgba(255,200,120,' + (.9 - L) * 1.2 + ')'; ctx.fillRect(cx - 100, 129, 200, 2); }

  // 인 더 다크니스 — 한 글자씩 양옆에서 날아든다
  var chars = ['인', ' ', '더', ' ', '다', '크', '니', '스'], sx = cx - 7 * 13;
  var n = 0;
  for (i = 0; i < chars.length; i++) {
    if (chars[i] === ' ') { n += .6; continue; }
    var ck = U.clamp((L - 1.5 - i * .07) / .25, 0, 1);
    var from = (i % 2 ? 1 : -1) * 260 * Math.pow(1 - ck, 2);
    var lx = sx + i * 26;
    this.big(ctx, chars[i], lx + from, 170, 32, { a: ck * 3, ca: (1 - ck) * 8, blur: 9,
      cols: ['#ffffff', '#ffd9a0', '#ff6a50', '#9c1838'],
      glint: (L > 2.2 && L < 3.1) ? glintX - lx : undefined });
  }
  // 영문 · 연도
  var ek = U.clamp((L - 2.3) / .6, 0, 1);
  var en = 'UCHI  IN  THE  DARKNESS', sp2 = 10.5, ex0 = cx - (en.length - 1) * sp2 / 2;
  for (i = 0; i < en.length; i++) {
    var ci = U.clamp(ek * 1.6 - i / en.length * .6, 0, 1);
    this.txt(ctx, en.charAt(i), ex0 + i * sp2, 190 + (1 - ci) * 8, 11, '#e0b8f0', ci);
  }
  // 칼날 한 줄이 글자 아래를 훑고 지나간다
  var lk = U.clamp((L - 2.2) / .5, 0, 1);
  if (lk > 0) { ctx.fillStyle = 'rgba(255,230,200,' + (.9 - lk * .5) + ')'; ctx.fillRect(cx - 130 * lk, 177, 260 * lk, 1.5); }
  this.txt(ctx, '— 1705년 6월 21일, 사시(巳時) —', cx, 208, 9, '#a090b0', L - 3.0);
  if (L > 3.6 && Math.floor(g * 2) % 2 === 0) this.txt(ctx, '[ Enter ]', cx, 232, 9, '#c8b8d8', 1);
  // 간헐 번개 섬광 + 도입 섬광
  if (L > 3 && Math.floor(g * 1.3) % 4 === 0 && (g * 1.3) % 1 < .08) { ctx.fillStyle = 'rgba(255,200,230,.25)'; ctx.fillRect(0, 0, W, U.H); }
  if (L < .14) { ctx.fillStyle = 'rgba(255,255,255,' + (1 - L / .14) + ')'; ctx.fillRect(0, 0, W, U.H); }
};

U.IntroScene.prototype.draw = function (ctx) {
  if (this.phase === 'gate') {
    ctx.fillStyle = '#05030a'; ctx.fillRect(0, 0, U.W, U.H);
    for (var i = 0; i < 24; i++) {
      ctx.fillStyle = 'rgba(107,45,92,' + (.15 + (i % 4) * .08) + ')';
      ctx.fillRect((i * 53 + this.g * 14) % U.W, 30 + (i * 37 + this.g * 9) % 200, 2, 2);
    }
    this.txt(ctx, '우치 인 더 다크니스', U.W / 2, 110, 20, '#e8dcc8', 1);
    this.txt(ctx, this.starting ? '불러오는 중…' : '아무 키나 눌러 시작  (소리가 납니다)', U.W / 2, 160, 10,
      '#9a8ea8', .55 + .45 * Math.sin(this.g * 4));
    this.txt(ctx, '재생 중 Enter: 건너뛰기', U.W / 2, 250, 8, '#4a4458', 1);
    return;
  }
  var T = this.T;
  ctx.save();
  if (this.shake > .2) ctx.translate((Math.random() - .5) * this.shake, (Math.random() - .5) * this.shake);
  if (T < 5.7) this.sceneA(ctx, T);
  else if (T < 11.9) this.sceneB(ctx, T);
  else if (T < 18.0) this.sceneC(ctx, T);
  else if (T < 23.8) this.sceneD(ctx, T);
  else if (T < 30.3) this.sceneE(ctx, T);
  else this.sceneF(ctx, T);
  ctx.restore();

  // 비네트 + 번개 섬광
  var vg = ctx.createRadialGradient(U.W / 2, U.H / 2, 90, U.W / 2, U.H / 2, 300);
  vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,.65)');
  ctx.fillStyle = vg; ctx.fillRect(0, 0, U.W, U.H);
  if (this.flash > 0) { ctx.fillStyle = 'rgba(255,255,255,' + Math.min(.9, this.flash) + ')'; ctx.fillRect(0, 0, U.W, U.H); }

  // 시네마 바 + 자막
  var bar = 26 * U.clamp(T / 1.2, 0, 1);
  ctx.fillStyle = '#000'; ctx.fillRect(0, 0, U.W, bar); ctx.fillRect(0, U.H - bar - 6, U.W, bar + 6);
  var subs = U.INTRO_SUBS;
  for (var s = 0; s < subs.length; s++) {
    if (T >= subs[s][0] && T < subs[s][1] + .35) {
      var a = Math.min(1, (T - subs[s][0]) * 6, (subs[s][1] + .35 - T) * 6);
      this.txt(ctx, subs[s][2], U.W / 2, U.H - 14, 12, '#f0e8da', a);
    }
  }
  if (this.phase === 'out') { ctx.fillStyle = 'rgba(0,0,0,' + Math.min(1, this.fade) + ')'; ctx.fillRect(0, 0, U.W, U.H); }
};
