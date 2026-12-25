/* 우치 인 더 다크니스 — 절차적 사운드
   Web Audio API 로 BGM·SFX 를 실시간 합성한다.
   외부 음원을 쓰지 않으므로 저작권 문제가 원천적으로 없다.
   국악 음계(평조/계면조) + 저음 드론 + 장구 리듬 구성. */
U.audio = {
  ctx: null, master: null, musicGain: null, sfxGain: null,
  ready: false, magi: 0, track: null, timer: null, step: 0, muted: false,

  // 음계: 평조(밝음) / 계면조(어두움)
  SCALES: { pyeong: [0, 2, 4, 7, 9], gyemyeon: [0, 3, 5, 7, 10] },

  /* 트랙 — 구역마다 다른 곡이 흐른다.
     layers: taiko(북) horn(나발) pad(깔개) bell(종) wind(바람) water(물소리) gallop(말발굽 리듬)
     값은 0~1 의 세기. 레이어를 쌓아 같은 음계로도 곡마다 색이 달라진다. */
  TRACKS: {
    title:   { bpm: 62, scale: 'pyeong', root: 57, lead: 'flute', drone: .30, perc: 0,   dens: .30, pad: 0.7, bell: 0.4 },
    field:   { bpm: 84, scale: 'pyeong',   root: 55, lead: 'pluck', drone: .18, perc: .25, dens: .55, wind: .4 },
    ruin:    { bpm: 78, scale: 'pyeong', root: 55, lead: 'flute',   drone: .28, perc: .10, dens: .40, wind: .6, bell: .4 },
    battle:  { bpm: 138, scale: 'pyeong', root: 60, lead: 'pluck', drone: .22, perc: .85, dens: .80, taiko: .6 },
    boss1:   { bpm: 118, scale: 'gyemyeon', root: 54, lead: 'flute', drone: .34, perc: .70, dens: .70, taiko: .8, horn: 0.8 },
    boss2:   { bpm: 126, scale: 'gyemyeon', root: 55, lead: 'bow',   drone: .30, perc: .75, dens: .75, taiko: .9, horn: .7 },
    boss3:   { bpm: 108, scale: 'pyeong',   root: 55, lead: 'flute', drone: .26, perc: .60, dens: .65, taiko: 1, horn: .9, pad: .6 },
    memory:  { bpm: 56, scale: 'pyeong',   root: 60, lead: 'pluck', drone: .14, perc: 0,   dens: .35, pad: .4 },
    forge:   { bpm: 96, scale: 'pyeong',   root: 58, lead: 'pluck', drone: .12, perc: .45, dens: .60 },
    ending:  { bpm: 58, scale: 'pyeong',   root: 57, lead: 'flute', drone: .20, perc: 0,   dens: .32, pad: .6, bell: .5 },
    intro:   { bpm: 66, scale: 'gyemyeon', root: 50, lead: 'flute',   drone: .55, perc: .55, dens: .45, taiko: .8, horn: .5 },
    // ── 구역별 곡 ──
    forest:  { bpm: 76, scale: 'pyeong',   root: 52, lead: 'flute', drone: .16, perc: .12, dens: .50, wind: .7, pad: .3 },
    waterfall:{ bpm: 88, scale: 'pyeong',  root: 57, lead: 'pluck', drone: .14, perc: .30, dens: .62, water: .9, pad: .4 },
    summit:  { bpm: 92, scale: 'pyeong',   root: 50, lead: 'flute', drone: .30, perc: .40, dens: .55, taiko: .55, horn: .65, pad: .5, wind: .5 },
    plain:   { bpm: 96, scale: 'pyeong',   root: 55, lead: 'pluck', drone: .16, perc: .50, dens: .60, wind: .4, gallop: .5 },
    river:   { bpm: 72, scale: 'pyeong', root: 57, lead: 'flute', drone: .30, perc: .20, dens: .45, water: 1, taiko: .35, pad: .5, bell: .3 },
    baekdu:  { bpm: 68, scale: 'pyeong', root: 57, lead: 'flute', drone: .40, perc: .08, dens: .38, bell: 1, pad: .8, horn: .45, wind: 1 },
    steppe:  { bpm: 104, scale: 'pyeong',  root: 53, lead: 'bow',   drone: .26, perc: .65, dens: .65, taiko: .5, horn: .8, gallop: 1, wind: .6 },
    cult:    { bpm: 100, scale: 'gyemyeon', root: 52, lead: 'flute',  drone: .36, perc: .70, dens: .60, taiko: .85, horn: .75, bell: .3 },
    blackmtn:{ bpm: 84, scale: 'pyeong', root: 53, lead: 'flute',   drone: .42, perc: .45, dens: .50, taiko: .6, horn: .5, wind: .8 },
    bloodfall:{ bpm: 92, scale: 'gyemyeon', root: 50, lead: 'pluck',  drone: .45, perc: .55, dens: .55, taiko: .8, water: .6, horn: .4 },
    feast:   { bpm: 108, scale: 'pyeong', root: 57, lead: 'pluck', drone: .12, perc: .7, dens: .75, taiko: .4, bell: .6, pad: .4, gallop: .3 },
    altar:   { bpm: 78, scale: 'gyemyeon', root: 50, lead: 'flute',   drone: .55, perc: .60, dens: .52, taiko: 1, horn: 1, pad: .9, bell: .6 }
  },

  init: function () {
    if (this.ready) return;
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain(); this.master.gain.value = 0.62;
    this.master.connect(this.ctx.destination);
    this.musicGain = this.ctx.createGain(); this.musicGain.gain.value = 0.5;
    this.sfxGain = this.ctx.createGain(); this.sfxGain.gain.value = 1.25;
    this.musicGain.connect(this.master); this.sfxGain.connect(this.master);
    this.ready = true;
  },

  hz: function (midi) { return 440 * Math.pow(2, (midi - 69) / 12); },

  // 마기가 높을수록 음이 내려앉고 탁해진다 → BGM 자체가 마기 게이지가 된다
  warp: function () { return this.magi / 100; },

  // ─────────────────────────────── 악기
  note: function (midi, t, dur, kind, gain) {
    if (!this.ready || this.muted) return;
    var c = this.ctx, w = this.warp();
    var f = this.hz(midi) * (1 - w * 0.03);
    var o = c.createOscillator(), g = c.createGain(), lp = c.createBiquadFilter();
    lp.type = 'lowpass';
    g.gain.value = 0;

    if (kind === 'pluck') {           // 가야금 — 뜯는 소리
      o.type = 'triangle';
      o.frequency.setValueAtTime(f * 1.01, t);
      o.frequency.exponentialRampToValueAtTime(f, t + 0.05);
      lp.frequency.setValueAtTime(2600 - w * 1500, t);
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(gain, t + 0.008);
      g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
    } else if (kind === 'flute') {    // 대금 — 부는 소리
      o.type = 'sine';
      o.frequency.setValueAtTime(f, t);
      lp.frequency.setValueAtTime(3200 - w * 1800, t);
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(gain, t + 0.09);
      g.gain.setValueAtTime(gain, t + dur * 0.6);
      g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
      var v = c.createOscillator(), vg = c.createGain();   // 비브라토
      v.frequency.value = 5.2; vg.gain.value = f * 0.012;
      v.connect(vg); vg.connect(o.frequency); v.start(t); v.stop(t + dur);
    } else {                          // 해금 — 켜는 소리
      o.type = 'sawtooth';
      o.frequency.setValueAtTime(f, t);
      lp.frequency.setValueAtTime(1500 - w * 900, t);
      lp.Q.value = 3;
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(gain * 0.8, t + 0.13);
      g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
    }
    o.connect(lp); lp.connect(g); g.connect(this.bus || this.musicGain);
    o.start(t); o.stop(t + dur + 0.05);
  },

  drone: function (midi, t, dur, gain) {
    if (!this.ready || this.muted) return;
    var c = this.ctx, w = this.warp();
    for (var k = 0; k < 2; k++) {
      var o = c.createOscillator(), g = c.createGain(), lp = c.createBiquadFilter();
      o.type = 'sawtooth';
      o.frequency.value = this.hz(midi - 12) * (1 + (k ? 0.006 : -0.006) + w * 0.01);
      lp.type = 'lowpass'; lp.frequency.value = 340 + w * 180;
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(gain * 0.5 * (U.musicBright === false ? 1 : .55), t + 0.4);
      g.gain.linearRampToValueAtTime(0, t + dur);
      o.connect(lp); lp.connect(g); g.connect(this.bus || this.musicGain);
      o.start(t); o.stop(t + dur + .1);
    }
  },

  noise: function (t, dur, freq, q, gain, dest) {
    if (!this.ready || this.muted) return;
    var c = this.ctx, n = Math.floor(c.sampleRate * dur);
    var buf = c.createBuffer(1, Math.max(1, n), c.sampleRate), d = buf.getChannelData(0);
    for (var i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n);
    var s = c.createBufferSource(); s.buffer = buf;
    var bp = c.createBiquadFilter();
    bp.type = q > 1 ? 'bandpass' : 'lowpass'; bp.frequency.value = freq; bp.Q.value = q;
    var g = c.createGain();
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.0005, t + dur);
    s.connect(bp); bp.connect(g); g.connect(dest || this.sfxGain);
    s.start(t); s.stop(t + dur);
  },

  blip: function (t, f0, f1, dur, type, gain, dest) {
    if (!this.ready || this.muted) return;
    var c = this.ctx, o = c.createOscillator(), g = c.createGain();
    o.type = type || 'square';
    o.frequency.setValueAtTime(f0, t);
    o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.0005, t + dur);
    o.connect(g); g.connect(dest || this.sfxGain);
    o.start(t); o.stop(t + dur);
  },

  /* 비명 — 성대(톱니파) + 포먼트(밴드패스 3개) + 거친 숨(노이즈)
     v.break 가 있으면 음이 중간에 갈라진다(목이 꺾이는 소리). */
  voice: function (t, v) {
    if (!this.ready || this.muted) return;
    var c = this.ctx, dur = v.dur, gain = v.gain;
    var o = c.createOscillator(), g = c.createGain();
    o.type = v.wave || 'sawtooth';
    o.frequency.setValueAtTime(v.f0, t);
    if (v.brk) {                       // 갈라지는 비명
      o.frequency.exponentialRampToValueAtTime(v.f0 * 1.35, t + dur * 0.18);
      o.frequency.exponentialRampToValueAtTime(v.f0 * 0.55, t + dur * 0.34);
      o.frequency.exponentialRampToValueAtTime(Math.max(40, v.f1), t + dur);
    } else {
      o.frequency.exponentialRampToValueAtTime(Math.max(40, v.f1), t + dur);
    }
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(gain, t + (v.atk || 0.02));
    g.gain.exponentialRampToValueAtTime(0.0006, t + dur);

    var vib = c.createOscillator(), vg = c.createGain();   // 목소리 떨림
    vib.frequency.value = (v.vib || 18) + Math.random() * 10;
    vg.gain.value = v.f0 * (v.vibDepth || 0.05);
    vib.connect(vg); vg.connect(o.frequency); vib.start(t); vib.stop(t + dur);

    var mix = c.createGain();
    var F = v.formants || [700, 1180, 2600], A = v.famp || [1, .65, .3];
    F.forEach(function (fq, i) {
      var bp = c.createBiquadFilter();
      bp.type = 'bandpass'; bp.frequency.value = fq * (0.92 + Math.random() * 0.16);
      bp.Q.value = 7 - i * 1.6;
      var fg = c.createGain(); fg.gain.value = A[i] || .3;
      o.connect(bp); bp.connect(fg); fg.connect(mix);
    });
    mix.connect(g); g.connect(this.sfxGain);
    o.start(t); o.stop(t + dur + .05);
    if (v.rasp) this.noise(t, dur * .8, v.raspHz || 1500, 1.2, gain * v.rasp);
  },

  /* 비명 변주 — 같은 소리가 반복되면 금방 질리므로 여러 종류를 섞어 쓴다.
     R(a,b) 로 매번 음높이·길이를 흔든다. */
  SCREAMS: {
    // 남성/중성 — 잡몹·보스
    m: [
      { name: '날카로운 악!', f0: [330, 420], f1: .38, dur: [.24, .34], gain: .52,
        formants: [780, 1300, 2900], famp: [1, .7, .38], rasp: .5, vib: 22 },
      { name: '굵은 커억', f0: [150, 200], f1: .42, dur: [.34, .46], gain: .56,
        formants: [520, 950, 2100], famp: [1, .55, .22], rasp: .62, raspHz: 900, vib: 12 },
      { name: '갈라지는 끄악', f0: [240, 310], f1: .34, dur: [.30, .42], gain: .54,
        formants: [680, 1450, 2700], famp: [1, .75, .42], rasp: .58, brk: true, vib: 26 },
      { name: '짧은 윽', f0: [175, 225], f1: .55, dur: [.13, .19], gain: .46,
        formants: [560, 1050, 2200], famp: [1, .5, .2], rasp: .35, vib: 10, atk: .012 }
    ],
    // 여성 — 설란
    f: [
      { name: '높은 비명', f0: [520, 640], f1: .42, dur: [.30, .40], gain: .50,
        formants: [980, 1750, 3200], famp: [1, .8, .45], rasp: .38, vib: 24 },
      { name: '흐느끼는 아…', f0: [400, 480], f1: .5, dur: [.38, .50], gain: .46,
        formants: [860, 1550, 2900], famp: [1, .65, .3], rasp: .3, vib: 16, atk: .05 }
    ],
    // 단말마 — 길게 꺼진다
    die: [
      { name: '단말마', f0: [280, 360], f1: .22, dur: [.75, .95], gain: .58,
        formants: [720, 1300, 2600], famp: [1, .7, .35], rasp: .6, brk: true, vib: 14 },
      { name: '숨 끊김', f0: [200, 260], f1: .25, dur: [.60, .80], gain: .55,
        formants: [560, 1050, 2300], famp: [1, .6, .28], rasp: .7, raspHz: 800, vib: 9 }
    ]
  },

  scream: function (set) {
    if (!this.ready || this.muted) return;
    var list = this.SCREAMS[set] || this.SCREAMS.m;
    var v = list[Math.floor(Math.random() * list.length)];
    var R = function (a) { return a[0] + Math.random() * (a[1] - a[0]); };
    var f0 = R(v.f0), dur = R(v.dur);
    this.voice(this.ctx.currentTime, {
      f0: f0, f1: f0 * v.f1, dur: dur, gain: v.gain, wave: v.wave,
      formants: v.formants, famp: v.famp, rasp: v.rasp, raspHz: v.raspHz,
      vib: v.vib, vibDepth: v.vibDepth, brk: v.brk, atk: v.atk
    });
    if (set === 'die') this.noise(this.ctx.currentTime + dur * .55, .5, 480, .8, .26);
  },

  /* 나발(긴 나팔) — 톱니파 3겹 + 로우패스. 장엄한 도입부용 */
  horn: function (t, dur, hz, gain, dest) {
    if (!this.ready || this.muted) return;
    var c = this.ctx, lp = c.createBiquadFilter(), g = c.createGain();
    lp.type = 'lowpass'; lp.frequency.setValueAtTime(380, t);
    lp.frequency.linearRampToValueAtTime(1500, t + dur * .55);
    lp.frequency.linearRampToValueAtTime(500, t + dur);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gain, t + dur * .3);
    g.gain.linearRampToValueAtTime(gain * .8, t + dur * .7); g.gain.linearRampToValueAtTime(0, t + dur);
    [1, 1.5, 2.003].forEach(function (m, i) {
      var o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.value = hz * m * (1 + i * .002);
      o.connect(lp); o.start(t); o.stop(t + dur + .1);
    });
    lp.connect(g); g.connect(dest || this.sfxGain);
  },

  /* 상승음(리저) — 클라이맥스 직전의 긴장 */
  riser: function (t, dur, f0, f1, gain) {
    if (!this.ready || this.muted) return;
    var c = this.ctx, o = c.createOscillator(), g = c.createGain(), lp = c.createBiquadFilter();
    o.type = 'sawtooth'; o.frequency.setValueAtTime(f0, t);
    o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    lp.type = 'lowpass'; lp.frequency.setValueAtTime(300, t); lp.frequency.exponentialRampToValueAtTime(5000, t + dur);
    g.gain.setValueAtTime(0.0005, t); g.gain.exponentialRampToValueAtTime(gain, t + dur * .95);
    g.gain.linearRampToValueAtTime(0, t + dur + .05);
    o.connect(lp); lp.connect(g); g.connect(this.sfxGain);
    o.start(t); o.stop(t + dur + .1);
    this.noise(t, dur, 3000, 1.2, gain * .6);
  },

  /* 내레이션 mp3(base64) 디코드 — 미리 한 번만 */
  loadNarr: function (key, b64, cb) {
    var A = this;
    this.narr = this.narr || {};
    if (!this.ready || !b64) { cb && cb(false); return; }
    try {
      var bin = atob(b64), n = bin.length, u = new Uint8Array(n);
      for (var i = 0; i < n; i++) u[i] = bin.charCodeAt(i);
      var done = function (buf) { A.narr[key] = buf; cb && cb(true); };
      var fail = function () { cb && cb(false); };
      var pr = this.ctx.decodeAudioData(u.buffer, done, fail);
      if (pr && pr.catch) pr.catch(fail);
    } catch (e) { cb && cb(false); }
  },
  playNarr: function (key, gain) {
    if (!this.ready || this.muted || !this.narr || !this.narr[key]) return false;
    try {
      var c = this.ctx, s = c.createBufferSource(), g = c.createGain();
      s.buffer = this.narr[key]; g.gain.value = gain || 1.7;
      s.connect(g); g.connect(this.master);
      s.start(c.currentTime + .05); this.narrSrc = s; return true;
    } catch (e) { return false; }
  },
  stopNarr: function () { try { if (this.narrSrc) this.narrSrc.stop(); } catch (e) {} this.narrSrc = null; },

  // ─────────────────────────────── 효과음
  sfx: function (name) {
    if (!this.ready || this.muted) return;
    var t = this.ctx.currentTime, A = this;
    switch (name) {
      case 'slash1': A.noise(t, .16, 2800, 2.5, .62); A.blip(t, 1050, 220, .12, 'sawtooth', .20);
                     A.blip(t + .01, 300, 110, .16, 'square', .12); break;
      case 'slash2': A.noise(t, .18, 2300, 2.5, .66); A.blip(t, 880, 180, .14, 'sawtooth', .22);
                     A.blip(t + .01, 260, 90, .18, 'square', .13); break;
      case 'slash3': A.noise(t, .30, 1500, 1.6, .88); A.blip(t, 560, 70, .26, 'sawtooth', .34);
                     A.blip(t + .01, 170, 48, .38, 'sine', .40);
                     A.blip(t + .03, 2400, 700, .22, 'square', .20); break;
      case 'hit':    A.noise(t, .14, 620, 1, .70); A.blip(t, 240, 60, .14, 'square', .28);
                     A.blip(t + .01, 90, 45, .20, 'sine', .24); break;
      case 'hurt':   A.noise(t, .16, 480, .8, .40); A.blip(t, 300, 90, .16, 'sawtooth', .14); break;
      case 'clang':  A.blip(t, 3200, 1600, .16, 'square', .14); A.blip(t + .01, 2100, 900, .22, 'triangle', .12); break;
      case 'parry':  A.blip(t, 2400, 3600, .10, 'square', .16); A.blip(t + .05, 3600, 1200, .22, 'sine', .14);
                     A.noise(t, .18, 5200, 3, .22); break;
      case 'dash':   A.noise(t, .18, 1100, .7, .28); break;
      case 'jump':   A.blip(t, 300, 620, .10, 'square', .12); break;
      case 'land':   A.noise(t, .09, 320, .8, .26); break;
      case 'bow':    A.noise(t, .07, 3000, 2, .22); A.blip(t, 700, 260, .07, 'triangle', .10); break;
      case 'arrow':  A.noise(t, .12, 1800, 2, .18); break;
      case 'talis':  A.blip(t, 1400, 2200, .12, 'triangle', .12); A.noise(t, .10, 4000, 2, .14); break;
      case 'magi':   A.blip(t, 120, 48, .55, 'sawtooth', .24); A.blip(t + .03, 300, 70, .45, 'square', .12);
                     A.noise(t, .45, 380, .6, .22); break;
      case 'warn':   A.blip(t, 180, 180, .30, 'sine', .16); A.blip(t + .16, 150, 150, .34, 'sine', .14); break;
      case 'heart':  A.blip(t, 70, 40, .16, 'sine', .30); A.blip(t + .22, 62, 36, .18, 'sine', .24); break;
      case 'star':   for (var i = 0; i < 4; i++) A.blip(t + i * .07, 880 * Math.pow(1.26, i), 1600, .22, 'triangle', .10); break;
      case 'forge':  A.noise(t, .10, 900, 1.4, .40); A.blip(t, 1500, 400, .14, 'square', .12); break;
      case 'ok':     A.blip(t, 660, 990, .12, 'triangle', .14); A.blip(t + .09, 990, 1320, .16, 'triangle', .12); break;
      case 'fail':   A.blip(t, 400, 180, .28, 'sawtooth', .16); break;
      case 'menu':   A.blip(t, 900, 900, .04, 'square', .07); break;
      case 'confirm':A.blip(t, 700, 1100, .10, 'square', .11); break;
      case 'cancel': A.blip(t, 500, 300, .10, 'square', .09); break;
      case 'text':   A.blip(t, 1500, 1500, .015, 'square', .035); break;
      case 'boss':   A.blip(t, 90, 40, 1.4, 'sawtooth', .34); A.noise(t, 1.2, 240, .5, .30);
                     A.blip(t + .3, 160, 55, 1.0, 'square', .14); break;
      case 'die':    A.blip(t, 340, 60, .9, 'sawtooth', .26); A.noise(t, .7, 500, .7, .30); break;
      case 'purify': for (var k = 0; k < 6; k++) A.blip(t + k * .12, 523 * Math.pow(1.19, k), 2400, .5, 'sine', .11); break;
      case 'wire':   A.blip(t, 1800, 600, .16, 'triangle', .12); A.noise(t, .12, 2400, 2, .16); break;
      case 'ore':    A.blip(t, 1200, 1800, .10, 'triangle', .12); A.blip(t + .07, 1800, 2400, .12, 'triangle', .10); break;
      case 'bell':   A.blip(t, 2000, 1900, .5, 'sine', .14); A.blip(t + .02, 3000, 2850, .45, 'sine', .09); break;
      // ── 인트로·연출용 대형 효과음 ──
      case 'taiko':  A.blip(t, 150, 42, .42, 'sine', .75); A.blip(t, 95, 38, .55, 'sine', .55);
                     A.noise(t, .10, 380, 1, .55); break;
      case 'boom':   A.blip(t, 78, 26, 1.7, 'sine', .85); A.noise(t, 1.5, 190, .6, .6);
                     A.blip(t + .02, 52, 24, 1.9, 'triangle', .35); break;
      case 'whoosh': A.noise(t, .65, 900, 1.4, .55); A.noise(t + .08, .5, 2400, 1.8, .25); break;
      case 'sworddraw': A.noise(t, .55, 5400, 3.2, .42); A.blip(t, 2300, 5600, .38, 'sawtooth', .07);
                     A.blip(t + .05, 3900, 4300, .7, 'sine', .10); break;
      case 'thunder': A.noise(t, 2.0, 170, .5, .95); A.noise(t + .05, 1.1, 650, .8, .55);
                     A.blip(t, 60, 28, 1.8, 'sawtooth', .35); break;
      case 'gong':   [180, 271, 359, 468, 612].forEach(function (f, i) {
                       A.blip(t, f, f * .985, 3.2 - i * .4, 'sine', .20 / (1 + i * .5)); });
                     A.noise(t, .4, 1800, 1, .18); break;
      case 'horn':   A.horn(t, 2.4, 110, .26); break;
      case 'horn_hi':A.horn(t, 3.2, 165, .30); break;
      // ── 비명 (SCREAMS 변주표에서 무작위 선택) ──
      case 'scream':     A.scream('m'); break;
      case 'scream_f':   A.scream('f'); break;
      case 'scream_die': A.scream('die'); break;
      case 'grunt':      A.voice(t, { f0: 155 + Math.random() * 55, f1: 95, dur: .20,
                           gain: .38, formants: [520, 980, 2000], famp: [1, .5, .18],
                           rasp: .3, vib: 9 }); break;
    }
  },

  // ─────────────────────────────── BGM 시퀀서
  /* 곡 전환은 크로스페이드 — 곡마다 전용 버스(GainNode)를 두고 이전 버스를 서서히 끈다 */
  play: function (name) {
    if (!this.ready || this.track === name) return;
    var cfg = this.TRACKS[name];
    if (!cfg) return;
    var c = this.ctx, A = this, t0 = c.currentTime, first = !this.track;
    this.track = name; this.step = 0;
    clearInterval(this.timer);
    if (this.bus) {                                   // 이전 곡 페이드아웃
      var old = this.bus;
      try { old.gain.setTargetAtTime(0, t0, .35); } catch (e) {}
      setTimeout(function () { try { old.disconnect(); } catch (e) {} }, 2600);
    }
    var bus = c.createGain();
    bus.gain.value = 0; bus.connect(this.musicGain); this.bus = bus;
    try { bus.gain.setTargetAtTime(1, t0 + (first ? 0 : .5), first ? .05 : .5); } catch (e) { bus.gain.value = 1; }

    var hs = 0; for (var q = 0; q < name.length; q++) hs = (hs * 31 + name.charCodeAt(q)) | 0;
    var rng = new U.RNG(Math.abs(hs) % 99991 + 13);
    var beat = 60 / cfg.bpm, scale = this.SCALES[cfg.scale], nS = scale.length;

    // 선율 — 무작위 점프 대신 '걸어가는' 윤곽(대부분 인접음, 가끔 도약)으로 4개 악구를 만든다.
    // 악구 A 는 A·A'·B·C 순으로 변주해 8마디 안에서는 같은 곡이 반복되지 않는다.
    function phrase(startDeg, climb) {
      var out = [], deg = startDeg;
      for (var i = 0; i < 16; i++) {
        if (!rng.chance(cfg.dens * (i % 4 === 0 ? 1.4 : 1))) { out.push(null); continue; }
        var r = rng.next();
        deg += r < .62 ? (rng.chance(.5) ? 1 : -1) : r < .88 ? (rng.chance(.5) ? 2 : -2) : (rng.chance(.5) ? 4 : -3);
        deg += climb && i > 10 ? 1 : 0;
        deg = U.clamp(deg, -2, nS * 2 - 1);
        var oct = Math.floor(deg / nS), d = ((deg % nS) + nS) % nS;
        out.push(scale[d] + 12 * oct);
      }
      return out;
    }
    var mA = phrase(2, false), mB = phrase(4, true), mC = phrase(0, false);
    var mAp = mA.map(function (n, i) { return (n !== null && i > 11) ? n + (rng.chance(.5) ? 2 : 3) : n; });
    var order = [mA, mAp, mB, mC];

    var chordDeg = [0, 2, 4];
    this.timer = setInterval(function () {
      if (!A.ready || A.muted) return;
      var t = A.ctx.currentTime + 0.05;
      var s = A.step % 16, bar = Math.floor(A.step / 16), w = A.warp();
      var mel = order[bar % 4];

      if (s === 0) {
        A.drone(cfg.root, t, beat * 16, cfg.drone);
        if (cfg.pad) chordDeg.forEach(function (d, i) {      // 깔개 — 화음을 길게 깐다
          A.note(cfg.root + 12 + scale[(d + (bar % 4 === 2 ? 1 : 0)) % nS], t, beat * 15, 'bow', .035 * cfg.pad);
        });
        if (cfg.horn && bar % 2 === 0)                       // 나발 — 두 마디마다 한 번 길게
          A.horn(t, beat * 7, A.hz(cfg.root - 12 + (bar % 4 === 2 ? scale[2] : 0)), .13 * cfg.horn, A.bus);
        if (cfg.wind) A.noise(t, beat * 12, 520, .5, .05 * cfg.wind, A.bus);
      }
      var n = mel[s];
      if (n !== null) {
        var oct = (bar % 4 === 3 && rng.chance(.4)) ? 12 : 0;
        A.note(cfg.root + n + oct, t, beat * (1.4 + Math.random() * .8), cfg.lead, 0.11 + w * 0.03);
      }
      if (cfg.perc > 0) {
        if (s % 4 === 0) A.noise(t, .12, 200, .8, .16 * cfg.perc, A.bus);   // 장구 궁편
        if (s % 4 === 2) A.noise(t, .06, 1800, 2, .10 * cfg.perc, A.bus);   // 채편
        if (cfg.perc > .6 && s % 8 === 7) A.noise(t, .05, 3200, 3, .09, A.bus);
      }
      if (cfg.taiko) {                                        // 북 — 박마다 가슴을 치는 저음
        var hit = (s === 0) ? 1 : (s === 8) ? .8 : (cfg.taiko > .7 && s % 4 === 0) ? .45 : (cfg.taiko > .9 && s === 14) ? .6 : 0;
        if (hit) { A.blip(t, 140, 40, .38, 'sine', .55 * cfg.taiko * hit, A.bus); A.noise(t, .08, 320, 1, .22 * cfg.taiko * hit, A.bus); }
      }
      if (cfg.gallop && (s % 8 === 0 || s % 8 === 3 || s % 8 === 4))   // 말발굽 따그닥-따그닥
        A.noise(t, .07, 260, .9, .17 * cfg.gallop, A.bus);
      if (cfg.bell && s === 8 && bar % 2 === 1) {             // 종 — 길게 울린다
        var bn = cfg.root + 24 + scale[(bar * 2) % nS];
        A.blip(t, A.hz(bn), A.hz(bn) * .995, 2.2, 'sine', .07 * cfg.bell, A.bus);
        A.blip(t, A.hz(bn) * 2.76, A.hz(bn) * 2.74, 1.2, 'sine', .03 * cfg.bell, A.bus);
      }
      if (cfg.water && Math.random() < .28 * cfg.water)       // 물방울·여울
        A.blip(t + Math.random() * .1, 900 + Math.random() * 1400, 500, .05, 'sine', .035 * cfg.water, A.bus);
      if (cfg.water && s % 8 === 2) A.noise(t, beat * 3, 1400, .7, .03 * cfg.water, A.bus);
      A.step++;
    }, (60 / cfg.bpm) * 1000 / 2);   // 8분음표 간격
  },

  stop: function () { clearInterval(this.timer); this.track = null; },
  setMagi: function (v) { this.magi = v; },
  toggleMute: function () {
    this.muted = !this.muted;
    if (this.master) this.master.gain.value = this.muted ? 0 : 0.62;
    return this.muted;
  }
};
