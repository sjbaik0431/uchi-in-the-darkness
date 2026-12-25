/* music2.js — BGM 레퍼토리 확대
   · 음계 추가: 장조(major)·믹솔리디안·리디안·도리안 → 밝고 씩씩한 곡도 가능
   · 악기 추가: 피리(piri)·금관(brass)·종(chime)·해금 합주(strings)
   · 곡마다 화성 진행(prog), 베이스(bass), 아르페지오(arp), 화음 겹침(harm) 레이어
   · 새 곡 15개 + 구역마다 3곡 안팎의 '플레이리스트' — 같은 구역에 다시 들어가면 다른 곡이 흐른다 */
(function () {
  var A = U.audio;
  A.SCALES.major = [0, 2, 4, 5, 7, 9, 11];
  A.SCALES.mixo = [0, 2, 4, 5, 7, 9, 10];
  A.SCALES.lydian = [0, 2, 4, 6, 7, 9, 11];
  A.SCALES.dorian = [0, 2, 3, 5, 7, 9, 10];

  var T = A.TRACKS;
  // ── 밝은 곡 ──
  T.morning  = { bpm: 88,  scale: 'major',  root: 60, lead: 'flute',  drone: .06, perc: .15, dens: .60, pad: .5, bass: .5, arp: .6, prog: [0, 3, 4, 0] };
  T.village  = { bpm: 92,  scale: 'pyeong', root: 57, lead: 'piri',   drone: .06, perc: .35, dens: .62, bass: .6, harm: .4, prog: [0, 0, 3, 4] };
  T.festival = { bpm: 112, scale: 'major',  root: 58, lead: 'pluck',  drone: .05, perc: .60, dens: .80, bass: .7, harm: .5, gallop: .3, prog: [0, 4, 5, 3] };
  T.lantern  = { bpm: 72,  scale: 'lydian', root: 62, lead: 'chime',  drone: .06, perc: 0,   dens: .45, pad: .8, bell: .6, arp: .5, prog: [0, 4, 1, 4] };
  T.moonlit  = { bpm: 64,  scale: 'pyeong', root: 59, lead: 'flute',  drone: .08, perc: 0,   dens: .40, pad: .6, arp: .7, wind: .3, prog: [0, 3, 0, 4] };
  T.temple   = { bpm: 60,  scale: 'pyeong', root: 55, lead: 'piri',   drone: .10, perc: .10, dens: .35, pad: .7, bell: 1,  wind: .4, prog: [0, 0, 3, 0] };
  T.misty    = { bpm: 66,  scale: 'lydian', root: 57, lead: 'flute',  drone: .08, perc: 0,   dens: .42, pad: .9, chime: .6, wind: .7, prog: [0, 1, 4, 1] };
  // ── 씩씩한·장엄한 곡 ──
  T.hero     = { bpm: 108, scale: 'mixo',   root: 55, lead: 'brass',  drone: .08, perc: .55, dens: .65, taiko: .7, horn: .5, bass: .8, harm: .5, prog: [0, 5, 3, 4] };
  T.triumph  = { bpm: 100, scale: 'major',  root: 57, lead: 'brass',  drone: .06, perc: .50, dens: .70, taiko: .6, horn: .8, bell: .6, bass: .8, harm: .6, prog: [0, 4, 5, 3] };
  T.dawn     = { bpm: 76,  scale: 'major',  root: 60, lead: 'strings', drone: .06, perc: .10, dens: .50, pad: .9, arp: .5, bell: .4, prog: [0, 5, 3, 4] };
  T.gureum   = { bpm: 70,  scale: 'major',  root: 62, lead: 'flute',  drone: .05, perc: 0,   dens: .45, pad: .7, arp: .6, wind: .5, prog: [0, 4, 5, 3] };
  T.sunset   = { bpm: 80,  scale: 'mixo',   root: 56, lead: 'strings', drone: .06, perc: .12, dens: .48, pad: .8, bass: .4, bell: .5, prog: [0, 3, 5, 4] };
  T.march    = { bpm: 116, scale: 'major',  root: 55, lead: 'brass',  drone: .07, perc: .75, dens: .70, taiko: .8, bass: .9, harm: .5, prog: [0, 0, 4, 0] };
  T.tavern   = { bpm: 104, scale: 'pyeong', root: 57, lead: 'piri',   drone: .04, perc: .45, dens: .78, bass: .6, harm: .5, gallop: .2, prog: [0, 4, 0, 3] };
  // ── 긴장·추격 ──
  T.chase    = { bpm: 140, scale: 'dorian', root: 52, lead: 'piri',   drone: .12, perc: .90, dens: .85, taiko: .7, bass: .9, arp: .7, prog: [0, 0, 3, 4] };
  T.duel     = { bpm: 124, scale: 'dorian', root: 50, lead: 'strings', drone: .14, perc: .80, dens: .72, taiko: .85, horn: .4, bass: .8, prog: [0, 6, 5, 4] };
  T.storm    = { bpm: 132, scale: 'dorian', root: 48, lead: 'strings', drone: .18, perc: .85, dens: .70, taiko: 1, horn: .6, wind: 1, bass: .9, harm: .3, prog: [0, 5, 6, 4] };
  T.lament   = { bpm: 56,  scale: 'pyeong', root: 52, lead: 'strings', drone: .12, perc: 0,   dens: .35, pad: .8, bell: .4, prog: [0, 5, 3, 4] };
  T.bazaar   = { bpm: 118, scale: 'mixo',   root: 56, lead: 'pluck',  drone: .05, perc: .65, dens: .85, bass: .6, arp: .6, harm: .4, gallop: .4, prog: [0, 3, 0, 4] };

  /* 구역 곡 → 같은 분위기로 번갈아 흐르는 플레이리스트 */
  A.PLAYLIST = {
    title:    ['title', 'dawn', 'hero'],
    ruin:     ['ruin', 'misty', 'lament'],
    field:    ['field', 'morning', 'village', 'gureum'],
    forest:   ['forest', 'moonlit', 'misty'],
    waterfall:['waterfall', 'lantern', 'temple'],
    summit:   ['summit', 'hero', 'triumph', 'sunset'],
    plain:    ['plain', 'hero', 'bazaar', 'march'],
    river:    ['river', 'moonlit', 'temple'],
    baekdu:   ['baekdu', 'misty', 'temple'],
    steppe:   ['steppe', 'chase', 'festival', 'march'],
    cult:     ['cult', 'duel', 'storm'],
    blackmtn: ['blackmtn', 'storm', 'duel'],
    bloodfall:['bloodfall', 'storm', 'lament'],
    battle:   ['battle', 'chase', 'duel'],
    boss1:    ['boss1', 'duel'],
    boss2:    ['boss2', 'storm'],
    forge:    ['forge', 'village', 'tavern'],
    ending:   ['ending', 'triumph', 'dawn', 'lantern', 'sunset'],
    feast:    ['feast', 'festival', 'bazaar']
  };
  A.listIdx = {};
  A.resolveTrack = function (name) {
    var pl = this.PLAYLIST[name];
    if (!pl) return name;
    if (this.listIdx[name] === undefined) this.listIdx[name] = Math.floor(Math.random() * pl.length);
    else this.listIdx[name] = (this.listIdx[name] + 1) % pl.length;
    return pl[this.listIdx[name]];
  };

  // ── 새 악기 ──
  var baseNote = A.note;
  A.note = function (midi, t, dur, kind, gain) {
    if (kind !== 'piri' && kind !== 'brass' && kind !== 'chime' && kind !== 'strings') return baseNote.apply(this, arguments);
    if (!this.ready || this.muted) return;
    var c = this.ctx, w = this.warp(), f = this.hz(midi) * (1 - w * 0.03);
    var o = c.createOscillator(), g = c.createGain(), lp = c.createBiquadFilter();
    g.gain.value = 0;
    if (kind === 'piri') {            // 피리 — 쇳소리 섞인 겹받침 리드
      o.type = 'square'; lp.type = 'bandpass'; lp.Q.value = 2.2; lp.frequency.setValueAtTime(f * 2.2, t);
      o.frequency.setValueAtTime(f * 1.02, t); o.frequency.exponentialRampToValueAtTime(f, t + .06);
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gain * .8, t + .05);
      g.gain.setValueAtTime(gain * .8, t + dur * .6); g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
      var v = c.createOscillator(), vg = c.createGain(); v.frequency.value = 5.8; vg.gain.value = f * .014;
      v.connect(vg); vg.connect(o.frequency); v.start(t); v.stop(t + dur);
    } else if (kind === 'brass') {    // 금관 — 나발 같은 밝은 진입
      o.type = 'sawtooth'; lp.type = 'lowpass'; lp.Q.value = 1.2;
      lp.frequency.setValueAtTime(600, t); lp.frequency.linearRampToValueAtTime(2400 - w * 1200, t + .12);
      o.frequency.setValueAtTime(f, t);
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gain * .7, t + .07);
      g.gain.setValueAtTime(gain * .7, t + dur * .55); g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
    } else if (kind === 'chime') {    // 종 — 맑은 금속성(비조화 배음 둘)
      o.type = 'sine'; lp.type = 'lowpass'; lp.frequency.value = 5200;
      o.frequency.setValueAtTime(f, t);
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gain * .9, t + .004);
      g.gain.exponentialRampToValueAtTime(0.0008, t + Math.max(.8, dur * 1.6));
      var o2 = c.createOscillator(), g2 = c.createGain(); o2.type = 'sine'; o2.frequency.value = f * 2.76;
      g2.gain.setValueAtTime(gain * .25, t); g2.gain.exponentialRampToValueAtTime(0.0008, t + .6);
      o2.connect(g2); g2.connect(this.bus || this.musicGain); o2.start(t); o2.stop(t + .7);
      dur = Math.max(.8, dur * 1.6);
    } else {                          // 해금 합주 — 느리게 차오르는 현
      o.type = 'sawtooth'; lp.type = 'lowpass'; lp.Q.value = 1; lp.frequency.setValueAtTime(1200 - w * 600, t);
      o.frequency.setValueAtTime(f, t);
      var o3 = c.createOscillator(); o3.type = 'sawtooth'; o3.frequency.value = f * 1.007; o3.connect(lp); o3.start(t); o3.stop(t + dur + .05);
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gain * .5, t + .22);
      g.gain.setValueAtTime(gain * .5, t + dur * .6); g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
    }
    o.connect(lp); lp.connect(g); g.connect(this.bus || this.musicGain);
    o.start(t); o.stop(t + dur + .05);
  };

  // ── 재생기 ──
  A.play = function (name) {
    if (!this.ready || this.base === name) return;
    var real = this.resolveTrack(name), cfg = this.TRACKS[real];
    if (!cfg) return;
    var c = this.ctx, self = this, t0 = c.currentTime, first = !this.track;
    this.base = name; this.track = real; this.step = 0;
    clearInterval(this.timer);
    if (this.bus) {
      var old = this.bus;
      try { old.gain.setTargetAtTime(0, t0, .35); } catch (e) {}
      setTimeout(function () { try { old.disconnect(); } catch (e) {} }, 2600);
    }
    var bus = c.createGain(); bus.gain.value = 0; bus.connect(this.musicGain); this.bus = bus;
    try { bus.gain.setTargetAtTime(1, t0 + (first ? 0 : .5), first ? .05 : .5); } catch (e) { bus.gain.value = 1; }

    var hs = 0; for (var q = 0; q < real.length; q++) hs = (hs * 31 + real.charCodeAt(q)) | 0;
    var rng = new U.RNG(Math.abs(hs) % 99991 + 13);
    var beat = 60 / cfg.bpm, scale = this.SCALES[cfg.scale], nS = scale.length;
    var prog = cfg.prog || [0, 0, 0, 0];
    function pitch(deg) { var o = Math.floor(deg / nS), d = ((deg % nS) + nS) % nS; return scale[d] + 12 * o; }

    function phrase(startDeg, climb, chordDeg) {
      var out = [], deg = startDeg;
      for (var i = 0; i < 16; i++) {
        if (!rng.chance(cfg.dens * (i % 4 === 0 ? 1.4 : 1))) { out.push(null); continue; }
        var r = rng.next();
        deg += r < .62 ? (rng.chance(.5) ? 1 : -1) : r < .88 ? (rng.chance(.5) ? 2 : -2) : (rng.chance(.5) ? 4 : -3);
        deg += climb && i > 10 ? 1 : 0;
        deg = U.clamp(deg, -2, nS * 2 - 1);
        deg = U.clamp(deg, -2, nS * 2 - 1);
        out.push(pitch(deg));
      }
      return out;
    }
    var mA = phrase(2, false), mB = phrase(4, true), mC = phrase(0, false);
    var mAp = mA.map(function (n, i) { return (n !== null && i > 11) ? n + (rng.chance(.5) ? 2 : 3) : n; });
    var order = [mA, mAp, mB, mC];
    var beatLevel = this.step;

    this.timer = setInterval(function () {
      if (!self.ready || self.muted) return;
      var t = self.ctx.currentTime + 0.05;
      var s = self.step % 16, bar = Math.floor(self.step / 16), w = self.warp();
      var mel = order[bar % 4], cd = prog[bar % prog.length];
      if (s === 0) {
        self.drone(cfg.root + pitch(cd) % 12, t, beat * 16, cfg.drone);
        if (cfg.pad) [0, 2, 4].forEach(function (d) {      // 화음 깔개 — 진행에 따라 움직인다
          self.note(cfg.root + 12 + pitch(cd + d), t, beat * 15, cfg.lead === 'strings' ? 'strings' : 'bow', .035 * cfg.pad);
        });
        if (cfg.horn && bar % 2 === 0) self.horn(t, beat * 7, self.hz(cfg.root - 12 + pitch(cd)), .13 * cfg.horn, self.bus);
        if (cfg.wind) self.noise(t, beat * 12, 520, .5, .05 * cfg.wind, self.bus);
      }
      var n = mel[s];
      if (n !== null) {
        var oct = (bar % 4 === 3 && rng.chance(.4)) ? 12 : 0, d = beat * (1.4 + Math.random() * .8);
        self.note(cfg.root + n + oct, t, d, cfg.lead, 0.11 + w * 0.03);
        if (cfg.harm && rng.chance(.55 * cfg.harm))        // 3도 위 화음
          self.note(cfg.root + n + oct + (scale.indexOf(((n % 12) + 12) % 12) >= 0 ? 4 : 3), t, d, cfg.lead, .05);
      }
      if (cfg.bass && (s % 8 === 0 || (cfg.bass > .7 && s % 8 === 6) || (cfg.bass > .55 && s === 12)))   // 베이스 — 화음 뿌리음
        self.note(cfg.root - 12 + pitch(cd), t, beat * 1.6, 'pluck', .13 * cfg.bass);
      if (cfg.arp && s % 2 === 0) {                        // 아르페지오 — 화음음을 풀어 낸다
        var ad = [0, 2, 4, 2][(s / 2) % 4];
        self.note(cfg.root + 12 + pitch(cd + ad), t, beat * .9, cfg.lead === 'chime' ? 'chime' : 'pluck', .045 * cfg.arp);
      }
      if (cfg.chime && s % 8 === 4 && rng.chance(.7))
        self.note(cfg.root + 24 + pitch(cd + [0, 2, 4, 1][bar % 4]), t, beat * 2, 'chime', .06 * cfg.chime);
      if (cfg.perc > 0) {
        if (s % 4 === 0) self.noise(t, .12, 200, .8, .16 * cfg.perc, self.bus);
        if (s % 4 === 2) self.noise(t, .06, 1800, 2, .10 * cfg.perc, self.bus);
        if (cfg.perc > .6 && s % 8 === 7) self.noise(t, .05, 3200, 3, .09, self.bus);
      }
      if (cfg.taiko) {
        var hit = (s === 0) ? 1 : (s === 8) ? .8 : (cfg.taiko > .7 && s % 4 === 0) ? .45 : (cfg.taiko > .9 && s === 14) ? .6 : 0;
        if (hit) { self.blip(t, 140, 40, .38, 'sine', .55 * cfg.taiko * hit, self.bus); self.noise(t, .08, 320, 1, .22 * cfg.taiko * hit, self.bus); }
      }
      if (cfg.gallop && (s % 8 === 0 || s % 8 === 3 || s % 8 === 4)) self.noise(t, .07, 260, .9, .17 * cfg.gallop, self.bus);
      if (cfg.bell && s === 8 && bar % 2 === 1) {
        var bn = cfg.root + 24 + scale[(bar * 2) % nS];
        self.blip(t, self.hz(bn), self.hz(bn) * .995, 2.2, 'sine', .07 * cfg.bell, self.bus);
        self.blip(t, self.hz(bn) * 2.76, self.hz(bn) * 2.74, 1.2, 'sine', .03 * cfg.bell, self.bus);
      }
      if (cfg.water && Math.random() < .28 * cfg.water) self.blip(t + Math.random() * .1, 900 + Math.random() * 1400, 500, .05, 'sine', .035 * cfg.water, self.bus);
      if (cfg.water && s % 8 === 2) self.noise(t, beat * 3, 1400, .7, .03 * cfg.water, self.bus);
      self.step++;
    }, (60 / cfg.bpm) * 1000 / 2);
  };
  var origStop = A.stop;
  A.stop = function () { this.base = null; return origStop.apply(this, arguments); };
})();
