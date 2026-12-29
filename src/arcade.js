/* 우치 인 더 다크니스 — 아케이드 규칙
   ① 목숨(장마다 3개·난이도별)  ② 점수·콤보·보너스·등급  ③ 게임 오버  ④ 결과 카드
   기존 코드는 건드리지 않고 U.Game 의 함수를 감싸서 끼워 넣는다 (rewards.js 와 같은 방식). */

(function () {
  // ───────────────────────────────────────────── 규칙 값
  U.LIVES_BY_DIFF = { 1: 5, 2: 3, 3: 2 };            // 순 / 상 / 역
  U.SCORE_MUL = { 1: .8, 2: 1, 3: 1.5 };             // 난이도 점수 배율
  U.LIFE_MAX = 5;
  U.MILESTONES = [
    { at: 5000,   msg: 'HP 완전 회복' },
    { at: 15000,  msg: '능력 포인트 +1' },
    { at: 30000,  msg: '목숨 +1' },
    { at: 60000,  msg: '포상금 +2,000냥 · 마기 -20' },
    { at: 100000, msg: '목숨 +1 · 칭호 「조선제일검」' }
  ];
  var PAR_TIME = [260, 480, 480, 540, 360];          // 속도 보너스 기준(초)
  var BEST_KEY = 'uchi_best_v1', CHSTART_KEY = 'uchi_chstart_v1';

  U.fmt = function (n) { return String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ','); };
  U.maxLives = function (s) { return U.LIVES_BY_DIFF[s.difficulty] || 3; };

  U.best = {
    get: function () { try { return JSON.parse(localStorage.getItem(BEST_KEY)) || { score: 0 }; } catch (e) { return { score: 0 }; } },
    put: function (score, extra) {
      var b = U.best.get(), rec = score > (b.score || 0);
      if (rec) { try { localStorage.setItem(BEST_KEY, JSON.stringify({ score: Math.round(score), grade: extra && extra.grade, ch: extra && extra.ch })); } catch (e) {} }
      return rec;
    }
  };

  U.arcadeInit = function (s) {              // 옛 세이브에도 필드를 채운다
    if (s.score == null) s.score = 0;
    if (s.lives == null) s.lives = U.maxLives(s);
    if (s.lifeCh == null) s.lifeCh = -1;
    if (!s.msGot) s.msGot = [];
    if (s.hitsTaken == null) s.hitsTaken = 0;
    if (s.livesLost == null) s.livesLost = 0;
    if (s.ch0Score == null) s.ch0Score = s.score;
    if (s.chTime == null) s.chTime = s.time || 0;
    if (!s.grades) s.grades = [];
    return s;
  };
  var origNew = U.newSave;
  U.newSave = function (diff) { return U.arcadeInit(origNew.call(U, diff)); };

  // ───────────────────────────────────────────── 장 시작 — 목숨 · 기록 초기화
  var origLoad = U.Game.prototype.loadChapter;
  U.Game.prototype.loadChapter = function (n) {
    var s = U.arcadeInit(this.save);
    this.comboN = 0; this.comboT = 0; this.gameOver = false; this.scorePulse = 0;
    this.lifeFlash = 0;
    var r = origLoad.apply(this, arguments);
    if (s.lifeCh !== n) {                    // 새 장에 들어올 때만 리셋 — 이어하기로 목숨을 되살리지 못하게
      s.lifeCh = n; s.lives = U.maxLives(s);
      s.hitsTaken = 0; s.livesLost = 0; s.ch0Score = s.score; s.chTime = s.time;
      try { localStorage.setItem(CHSTART_KEY, JSON.stringify(s)); } catch (e) {}
    }
    return r;
  };

  // ───────────────────────────────────────────── 점수
  U.Game.prototype.comboMul = function () { return Math.min(3, 1 + .5 * Math.floor(this.comboN / 10)); };
  U.Game.prototype.addScore = function (pts, x, y, opt) {
    opt = opt || {};
    var s = this.save, mul = opt.raw ? 1 : this.comboMul() * (U.SCORE_MUL[s.difficulty] || 1);
    var v = Math.round(pts * mul);
    s.score += v; this.scorePulse = .25;
    if (x !== undefined && !opt.quiet) {
      var cm = this.comboMul();
      U.fx.text(x, y, '+' + U.fmt(v), cm >= 3 ? '#ff7a50' : cm >= 2 ? '#ffb84a' : '#ffe38a', opt.size || (cm >= 2 ? 10 : 8), opt.life);
    }
    this.checkMilestones();
    return v;
  };
  U.Game.prototype.checkMilestones = function () {
    var s = this.save, p = this.player;
    for (var i = 0; i < U.MILESTONES.length; i++) {
      var m = U.MILESTONES[i];
      if (s.score < m.at || s.msGot.indexOf(m.at) >= 0) continue;
      s.msGot.push(m.at);
      if (i === 0) s.hp = s.hpMax;
      else if (i === 1) s.points++;
      else if (i === 2) s.lives = Math.min(U.LIFE_MAX, s.lives + 1);
      else if (i === 3) { s.gold = (s.gold || 0) + 2000; p.addMagi(-20); }
      else if (i === 4) { s.lives = Math.min(U.LIFE_MAX, s.lives + 1); var mt = U.meta.load(); mt.title = true; U.meta.save(mt); }
      this.milestone = { t: 3.2, txt: U.fmt(m.at) + '점 돌파', sub: m.msg };
      U.audio.sfx('star'); U.audio.sfx('gong'); U.fx.bang('#ffe9a0', .2); U.camera.kick(3);
      U.fx.ring(p.x + 8, p.y + 14, { z: p.z, r0: 8, r1: 70, life: .7, col: 'rgba(255,224,140,.9)', lw: 3, flat: .6 });
    }
  };

  // 타격 성공 — 적에게 실제 피해가 들어간 순간
  U.Game.prototype.onScoreHit = function (e, dmg) {
    var base = dmg >= 30 ? 30 : dmg >= 18 ? 20 : 10;
    this.comboN++; this.comboT = 2.2;
    this.addScore(base, e.x + e.w / 2 - 6, e.y - 20);
    if (this.comboN % 10 === 0) {
      U.audio.sfx('star');
      U.fx.text(e.x + e.w / 2 - 8, e.y - 34, this.comboN + ' COMBO!', '#fff0a0', 12, 1.0);
    }
  };
  function wrapHurt(proto) {
    var o = proto.hurt;
    proto.hurt = function () {
      var hp0 = this.hp, dead0 = this.dead, blk0 = this.blockT || 0;
      var r = o.apply(this, arguments);
      if (!dead0 && this.g && this.g.onScoreHit && this.g.player && !this.g.player.dead) {
        var blocked = (this.blockT || 0) > blk0 && (this.blockT || 0) >= .17;
        var dealt = hp0 - this.hp;
        if (!blocked && dealt > 0) this.g.onScoreHit(this, arguments[0]);
      }
      return r;
    };
  }
  wrapHurt(U.Enemy.prototype);
  if (U.Boss) wrapHurt(U.Boss.prototype);
  if (U.Shadow) wrapHurt(U.Shadow.prototype);

  var origKill = U.Game.prototype.onKill;
  U.Game.prototype.onKill = function (e) {
    origKill.apply(this, arguments);
    var pts = (e.d && e.d.exp ? e.d.exp : 15) * 8;
    this.addScore(pts, e.x + e.w / 2 - 8, e.y - 34, { size: 10 });
  };
  var origBossDead = U.Game.prototype.onBossDead;
  U.Game.prototype.onBossDead = function (b) {
    origBossDead.apply(this, arguments);
    this.addScore(3000 + 500 * this.save.chapter, b.x + b.w / 2 - 20, b.y - 24, { raw: true, size: 14, life: 1.6 });
  };
  var origParry = U.Game.prototype.onParry;
  U.Game.prototype.onParry = function () {
    origParry.apply(this, arguments);
    var p = this.player;
    this.addScore(100, p.x + 4, p.y - 26, { raw: true, size: 10 });
  };

  // 피격 — 콤보가 끊긴다 (가드·패링은 제외)
  var origPHurt = U.Player.prototype.hurt;
  U.Player.prototype.hurt = function () {
    var guarding = this.state === 'guard';
    var r = origPHurt.apply(this, arguments);
    if (r === true && !guarding) {
      var g = this.g;
      if (g.comboN >= 5) U.fx.text(this.x + 2, this.y - 30, '콤보 끊김', '#c0a0b8');
      g.comboN = 0; g.comboT = 0;
      g.save.hitsTaken = (g.save.hitsTaken || 0) + 1;
    }
    return r;
  };

  // 콤보 타이머 · 점수 펄스
  var origUpdate = U.Game.prototype.update;
  U.Game.prototype.update = function (dt) {
    if (!this.paused && !this.rewardUI && !this.dialogue) {
      if (this.comboT > 0) { this.comboT -= dt; if (this.comboT <= 0) this.comboN = 0; }
      if (this.scorePulse > 0) this.scorePulse -= dt;
      if (this.milestone) { this.milestone.t -= dt; if (this.milestone.t <= 0) this.milestone = null; }
      if (this.lifeFlash > 0) this.lifeFlash -= dt;
    }
    return origUpdate.call(this, dt);
  };

  // ───────────────────────────────────────────── 목숨
  U.Game.prototype.lifeLostFx = function (why) {
    var p = this.player, s = this.save;
    s.livesLost = (s.livesLost || 0) + 1;
    this.comboN = 0; this.comboT = 0;
    this.lifeFlash = 1.4;
    U.audio.sfx('warn'); U.camera.kick(5); U.fx.bang('#a01020', .22);
    U.fx.text(p.x - 4, p.y - 24, '목숨 -1', '#ff6a7a', 13, 1.5);
    if (s.lives === 1) this.say('', '', '마지막 목숨이다!');
  };
  U.Game.prototype.onFall = function () {                 // 낭떠러지에 떨어졌다
    var s = this.save;
    if (s.lives <= 1) { this.player.die('추락'); return; }   // 마지막 목숨이면 사망 처리(→ 게임 오버)
    s.lives--; this.lifeLostFx('추락');
    this.say('', '', '추락 — 남은 목숨 ' + s.lives);
  };
  var origDeath = U.Game.prototype.onDeath;
  U.Game.prototype.onDeath = function (reason) {
    var s = this.save, self = this;
    s.lives--; this.lifeLostFx(reason);
    if (s.lives <= 0) {
      s.deaths++; this.gameOver = true;
      this.after(1.8, function () {
        self.fadeDir = 1;
        self.pending = function () { U.setScene(new U.GameOverScene(s)); };
      });
      return;
    }
    return origDeath.call(this, reason);
  };

  // ───────────────────────────────────────────── 장 클리어 — 보너스 · 등급
  var origReward = U.Game.prototype.openReward;
  U.Game.prototype.openReward = function (r, done) {
    var s = this.save, ch = s.chapter, st = this.stage;
    var earned = s.score - s.ch0Score;
    var par = (st.enemyCount || 12) * 190 + 3000 + 500 * ch;
    var ratio = earned / par - .12 * (s.livesLost || 0);
    var grade = ratio >= 1.1 ? 'S' : ratio >= .8 ? 'A' : ratio >= .5 ? 'B' : 'C';
    var mul = { S: 1.5, A: 1.25, B: 1, C: .8 }[grade];
    var bonus = 0, extra = [];
    if (!s.livesLost) { bonus += 2000; extra.push(['무사망', '+2,000', '#b8f0b8']); }
    if (!s.hitsTaken) { bonus += 1500; extra.push(['무피격', '+1,500', '#b8f0b8']); }
    var sec = s.time - s.chTime;
    if (sec < (PAR_TIME[ch] || 400)) { bonus += 1000; extra.push(['속도', '+1,000 (' + Math.round(sec) + '초)', '#b8f0b8']); }
    if (bonus) this.addScore(bonus, undefined, undefined, { raw: true });
    s.grades[ch] = grade;
    var gc = { S: '#ffd860', A: '#ffb84a', B: '#cfe0ff', C: '#b0a8b8' }[grade];
    extra.push(['등급 ' + grade, '×' + mul, gc]);
    extra.push(['총점', U.fmt(s.score), '#ffe9a0']);
    var r2 = {};
    for (var k in r) r2[k] = r[k];
    r2.gold = Math.round(r.gold * mul); r2.exp = Math.round(r.exp * mul); r2.extra = extra; r2.grade = grade;
    this.checkMilestones();
    return origReward.call(this, r2, done);
  };

  // ───────────────────────────────────────────── HUD
  var HEART = ['.XX.XX.', 'XXXXXXX', 'XXXXXXX', '.XXXXX.', '..XXX..', '...X...'];
  function heart(ctx, x, y, col, k) {
    k = k || 1;
    ctx.fillStyle = col;
    for (var j = 0; j < HEART.length; j++) for (var i = 0; i < 7; i++)
      if (HEART[j].charAt(i) === 'X') ctx.fillRect(x + i * k, y + j * k, k, k);
  }
  var origHUD = U.Game.prototype.drawHUD;
  U.Game.prototype.drawHUD = function (ctx) {
    origHUD.call(this, ctx);
    var s = this.save, max = Math.max(U.maxLives(s), s.lives);
    ctx.save();
    // 목숨
    var blink = s.lives === 1 && Math.floor(s.time * 4) % 2 === 0;
    for (var i = 0; i < max; i++) {
      var on = i < s.lives;
      heart(ctx, 9 + i * 10, 39, on ? (blink ? '#ffd0d6' : '#e0405a') : 'rgba(90,70,86,.6)', 1);
    }
    if (this.lifeFlash > 0) {
      ctx.globalAlpha = U.clamp(this.lifeFlash, 0, .55); ctx.fillStyle = '#a01020';
      ctx.fillRect(0, 0, U.W, 6); ctx.fillRect(0, U.H - 6, U.W, 6); ctx.fillRect(0, 0, 6, U.H); ctx.fillRect(U.W - 6, 0, 6, U.H);
      ctx.globalAlpha = 1;
    }
    // 점수 (상단 가운데)
    var pulse = this.scorePulse > 0 ? 1 + this.scorePulse * .5 : 1;
    ctx.textAlign = 'center';
    ctx.font = '7px "Malgun Gothic"'; ctx.fillStyle = '#8a8298';
    ctx.fillText('SCORE', U.W / 2, 9);
    ctx.save(); ctx.translate(U.W / 2, 22); ctx.scale(pulse, pulse);
    ctx.font = 'bold 13px "Malgun Gothic"'; ctx.lineWidth = 3; ctx.lineJoin = 'round';
    ctx.strokeStyle = 'rgba(14,8,18,.85)'; ctx.strokeText(U.fmt(s.score), 0, 0);
    ctx.fillStyle = '#ffe9b0'; ctx.fillText(U.fmt(s.score), 0, 0);
    ctx.restore();
    // 콤보
    if (this.comboN >= 2) {
      var cm = this.comboMul(), cc = cm >= 3 ? '#ff7a50' : cm >= 2 ? '#ffb84a' : '#ffe38a';
      ctx.font = 'bold 9px "Malgun Gothic"'; ctx.fillStyle = cc;
      ctx.fillText(this.comboN + ' COMBO  ×' + cm.toFixed(1), U.W / 2, 34);
      ctx.fillStyle = 'rgba(0,0,0,.55)'; ctx.fillRect(U.W / 2 - 30, 37, 60, 3);
      ctx.fillStyle = cc; ctx.fillRect(U.W / 2 - 30, 37, 60 * U.clamp(this.comboT / 2.2, 0, 1), 3);
    }
    // 점수 구간 돌파 배너
    if (this.milestone) {
      var m = this.milestone, a = U.clamp(m.t > 2.6 ? (3.2 - m.t) / .5 : m.t / .7, 0, 1);
      ctx.globalAlpha = a;
      ctx.fillStyle = 'rgba(30,18,6,.82)'; ctx.fillRect(U.W / 2 - 100, 64, 200, 30);
      ctx.strokeStyle = 'rgba(255,214,120,.85)'; ctx.strokeRect(U.W / 2 - 99.5, 64.5, 199, 29);
      ctx.fillStyle = '#ffe08a'; ctx.font = 'bold 11px "Malgun Gothic"'; ctx.fillText('★ ' + m.txt + ' ★', U.W / 2, 78);
      ctx.fillStyle = '#e8dcc8'; ctx.font = '8px "Malgun Gothic"'; ctx.fillText(m.sub, U.W / 2, 89);
      ctx.globalAlpha = 1;
    }
    ctx.restore();
  };

  // ───────────────────────────────────────────── 게임 오버
  U.GameOverScene = function (save) {
    this.s = save; this.t = 0; this.idx = 0;
    this.newRec = U.best.put(save.score, { ch: save.chapter });
    this.best = U.best.get().score;
  };
  U.GameOverScene.prototype.enter = function () { U.audio.play('ending'); U.audio.sfx('die'); };
  U.GameOverScene.prototype.retry = function () {
    var s2 = null;
    try { s2 = JSON.parse(localStorage.getItem(CHSTART_KEY)); } catch (e) {}
    if (!s2) s2 = U.newSave(this.s.difficulty);
    U.arcadeInit(s2);
    s2.score = Math.round(s2.ch0Score * .7); s2.ch0Score = s2.score;          // 장 시작 점수의 70%로 재도전
    s2.lifeCh = -1; s2.hp = s2.hpMax;
    U.setScene(new U.Game(s2));
  };
  U.GameOverScene.prototype.update = function (dt) {
    this.t += dt;
    if (this.t < 1.2) return;
    var In = U.input;
    if (In.hit('up')) { this.idx = (this.idx + 2) % 3; U.audio.sfx('menu'); }
    if (In.hit('down')) { this.idx = (this.idx + 1) % 3; U.audio.sfx('menu'); }
    if (In.hit('confirm') || In.hit('atk') || In.hit('jump')) {
      U.audio.sfx('confirm');
      if (this.idx === 0) this.retry();
      else if (this.idx === 1) U.showResultCard(this.s, 'over');
      else U.setScene(new U.TitleScene());
    }
  };
  U.GameOverScene.prototype.draw = function (ctx) {
    var t = this.t, s = this.s, W = U.W, H = U.H;
    var g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#12040a'); g.addColorStop(1, '#2a0a14');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    for (var i = 0; i < 26; i++) {                         // 흩날리는 재
      var px = (i * 47 + t * (10 + i % 6) * 3) % W, py = (H - (i * 61 + t * (14 + i % 4) * 4) % H);
      ctx.fillStyle = 'rgba(180,60,80,' + (.12 + (i % 4) * .07) + ')'; ctx.fillRect(px, py, 2, 2);
    }
    ctx.textAlign = 'center';
    var k = U.clamp(t * 1.6, 0, 1);
    ctx.save(); ctx.translate(W / 2, 62); ctx.scale(1 + (1 - k) * .8, 1 + (1 - k) * .8); ctx.globalAlpha = k;
    ctx.font = 'bold 30px "Malgun Gothic"'; ctx.lineWidth = 5; ctx.lineJoin = 'round';
    ctx.strokeStyle = '#1a0408'; ctx.shadowColor = 'rgba(220,40,60,.9)'; ctx.shadowBlur = 14;
    ctx.strokeText('敗 · GAME OVER', 0, 0);
    ctx.fillStyle = '#ffd0d4'; ctx.fillText('敗 · GAME OVER', 0, 0);
    ctx.restore();
    ctx.globalAlpha = U.clamp(t - .6, 0, 1);
    ctx.font = '9px "Malgun Gothic"'; ctx.fillStyle = '#a89098';
    ctx.fillText('목숨을 모두 잃었다…', W / 2, 84);
    ctx.font = 'bold 20px "Malgun Gothic"'; ctx.fillStyle = '#ffe9b0'; ctx.fillText(U.fmt(s.score) + ' 점', W / 2, 116);
    ctx.font = '9px "Malgun Gothic"'; ctx.fillStyle = this.newRec ? '#ffd860' : '#8a8298';
    ctx.fillText(this.newRec ? '★ 신기록! ★' : '최고 기록 ' + U.fmt(this.best) + ' 점', W / 2, 130);
    ctx.fillStyle = '#a89cb0';
    ctx.fillText((U.STAGES[s.chapter] ? U.STAGES[s.chapter].title : '') + '   ·   처치 ' + s.kills + '   ·   레벨 ' + s.lv, W / 2, 146);
    ctx.globalAlpha = U.clamp(t - 1.2, 0, 1);
    var items = ['이 장 처음부터 다시  (장 시작 점수의 70%)', '결과 카드 보기', '타이틀로'];
    ctx.font = '11px "Malgun Gothic"';
    for (i = 0; i < 3; i++) {
      ctx.fillStyle = i === this.idx ? '#ffe8b0' : '#7a6e84';
      ctx.fillText((i === this.idx ? '· ' : '') + items[i] + (i === this.idx ? ' ·' : ''), W / 2, 178 + i * 22);
    }
    ctx.globalAlpha = 1;
  };

  // ───────────────────────────────────────────── 엔딩 — 총점 · 최종 등급
  U.finalGrade = function (s) {
    var tot = s.score, rank = tot >= 80000 ? 'S' : tot >= 50000 ? 'A' : tot >= 25000 ? 'B' : 'C';
    return rank;
  };
  var origEnd = U.EndScene;
  U.EndScene = function (save) {
    origEnd.call(this, save);
    this.grade = U.finalGrade(save);
    this.newRec = U.best.put(save.score, { grade: this.grade, ch: 5 });
    this.best = U.best.get().score;
    this.cardShown = false;
  };
  U.EndScene.prototype = origEnd.prototype;
  var origEndDraw = origEnd.prototype.draw, origEndUpd = origEnd.prototype.update;
  U.EndScene.prototype.draw = function (ctx) {
    origEndDraw.call(this, ctx);
    var s = this.s;
    ctx.save(); ctx.textAlign = 'center';
    ctx.globalAlpha = U.clamp((this.t - 3.4) / 2, 0, 1);
    ctx.font = 'bold 10px "Malgun Gothic"'; ctx.fillStyle = '#ffe9b0';
    ctx.fillText('총점 ' + U.fmt(s.score) + '   등급 ' + this.grade + (this.newRec ? '   ★ 신기록' : ''), U.W / 2, 198);
    if (this.t > 4 && Math.floor(this.t * 2) % 2 === 0) {
      ctx.font = '8px "Malgun Gothic"'; ctx.fillStyle = '#7a7488';
      ctx.fillText('[ C ] 결과 카드', U.W / 2 + 70, U.H - 16);
    }
    ctx.restore();
  };
  U.EndScene.prototype.update = function (dt) {
    if (this.t > 4 && U.input.hit('card')) { U.showResultCard(this.s, 'end', this.grade); return; }
    return origEndUpd.call(this, dt);
  };
  U.input.map.KeyC = 'card'; U.input.keymap.c = 'card';

  // ───────────────────────────────────────────── 결과 카드 — 이미지로 만들어 길게 눌러 저장
  U.showResultCard = function (s, kind, grade) {
    var cv = document.createElement('canvas'); cv.width = 720; cv.height = 400;
    var c = cv.getContext('2d');
    var g = c.createLinearGradient(0, 0, 0, 400); g.addColorStop(0, '#0d0614'); g.addColorStop(1, '#2a0e22');
    c.fillStyle = g; c.fillRect(0, 0, 720, 400);
    c.fillStyle = '#140c1e'; c.beginPath(); c.moveTo(0, 400);
    for (var x = 0; x <= 720; x += 24) c.lineTo(x, 330 - Math.abs(Math.sin(x * .011)) * 70);
    c.lineTo(720, 400); c.fill();
    c.strokeStyle = 'rgba(232,200,140,.7)'; c.lineWidth = 3; c.strokeRect(14, 14, 692, 372);
    c.textAlign = 'center'; c.lineJoin = 'round';
    c.font = 'bold 40px "Malgun Gothic", sans-serif'; c.fillStyle = '#e8dcc8'; c.fillText('우치 인 더 다크니스', 360, 76);
    c.font = '16px "Malgun Gothic", sans-serif'; c.fillStyle = '#8a7a92'; c.fillText('UCHI IN THE DARKNESS  ·  1705', 360, 100);
    c.font = 'bold 76px "Malgun Gothic", sans-serif'; c.lineWidth = 8; c.strokeStyle = '#1a0a10';
    c.strokeText(U.fmt(s.score), 360, 200); c.fillStyle = '#ffe28a'; c.fillText(U.fmt(s.score), 360, 200);
    c.font = '20px "Malgun Gothic", sans-serif'; c.fillStyle = '#c8bfd0'; c.fillText('점', 360 + c.measureText(U.fmt(s.score)).width / 2 + 0, 200);
    var tag = kind === 'end' ? '엔딩 달성 · 등급 ' + (grade || U.finalGrade(s)) : (U.STAGES[s.chapter] ? U.STAGES[s.chapter].title : '') + ' 에서 쓰러지다';
    c.font = 'bold 24px "Malgun Gothic", sans-serif'; c.fillStyle = kind === 'end' ? '#ffd860' : '#e09098'; c.fillText(tag, 360, 250);
    var title = (U.meta.load().title) ? '  ·  칭호 「조선제일검」' : '';
    c.font = '18px "Malgun Gothic", sans-serif'; c.fillStyle = '#a89cb0';
    c.fillText('처치 ' + s.kills + '  ·  레벨 ' + s.lv + '  ·  별자리 ' + (s.stars ? s.stars.length : 0) + '/12  ·  난이도 ' + ['순', '상', '역'][(s.difficulty || 2) - 1] + title, 360, 292);
    c.font = '15px "Malgun Gothic", sans-serif'; c.fillStyle = '#6a5e74'; c.fillText('최고 기록 ' + U.fmt(U.best.get().score) + ' 점', 360, 330);
    c.fillStyle = '#5a4e64'; c.fillText('원안 백종운(파르페) · 기획 백상진 · 제작 Claude', 360, 366);
    var url = cv.toDataURL('image/png');
    var ov = document.createElement('div');
    ov.style.cssText = 'position:fixed;left:0;top:0;right:0;bottom:0;background:rgba(6,4,10,.9);z-index:99;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px;padding:12px;';
    var im = document.createElement('img'); im.src = url; im.style.cssText = 'max-width:96vw;max-height:76vh;border-radius:4px;';
    var tx = document.createElement('div'); tx.style.cssText = 'color:#cfc6d8;font:14px "Malgun Gothic",sans-serif;text-align:center;';
    tx.textContent = '이미지를 길게 누르거나 우클릭해서 저장하세요 · 화면을 누르면 닫힙니다';
    ov.appendChild(im); ov.appendChild(tx);
    var close = function () { if (ov.parentNode) ov.parentNode.removeChild(ov); removeEventListener('keydown', onk, true); };
    var onk = function (e) { if (e.code === 'Escape' || e.code === 'Enter') { e.preventDefault(); e.stopPropagation(); close(); } };
    ov.addEventListener('click', close); addEventListener('keydown', onk, true);
    document.body.appendChild(ov);
  };
})();
