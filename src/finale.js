/* 우치 인 더 다크니스 — 대단원
   임무 완수 포상 → 대잔치(大宴) → 지옥문(地獄門) 도전 여부.
   잔치의 분위기는 엔딩 시점의 마기에 따라 달라진다(낮을수록 밝고, 높을수록 우치만 겉돈다). */

// 메타 진행 — 한 번 해금하면 새 게임에서도 유지된다 (세이브는 엔딩에서 지워지므로 따로 둔다)
U.META_KEY = 'uchi_darkness_meta_v1';
U.meta = {
  load: function () { try { return JSON.parse(localStorage.getItem(U.META_KEY)) || {}; } catch (e) { return {}; } },
  save: function (m) { try { localStorage.setItem(U.META_KEY, JSON.stringify(m)); } catch (e) {} },
  hell: function () { return !!U.meta.load().hell; }
};

U.FEAST_LINES = {
  bright: [
    ['길동', '우치야! 오늘만큼은 사양 말고 먹어라.'],
    ['장금', '약방 솜씨로 빚은 술이에요. 독은 안 탔어요.'],
    ['우치', '…맛있군. 이 맛을 잊고 있었다.'],
    ['설란', '방울 소리가 이렇게 즐거운 줄은 몰랐어.'],
    ['길동', '자, 건배! 조선을 위하여!'],
    ['장금', '그거예요. 우치 님, 지금 웃는 거예요.']
  ],
  mid: [
    ['길동', '자, 한 잔 받아라, 우치야.'],
    ['장금', '많이 드세요. 마른 걸 보니 한 해는 굶었네요.'],
    ['우치', '…고맙다. 모두.'],
    ['설란', '아직 어둠이 다 가신 건 아니지만… 오늘은 잊자.'],
    ['길동', '내일 일은 내일 걱정하자.']
  ],
  dark: [
    ['길동', '…우치야, 잔을 들어라.'],
    ['장금', '그 눈빛으로 웃어 봐야 소용없어요.'],
    ['우치', '…나는 이 자리에 어울리지 않는다.'],
    ['길동', '그래도 앉아라. 오늘만큼은 사람으로.'],
    ['장금', '검은 내려놓아요. 딱 한 밤만.']
  ]
};

U.FinaleScene = function (save) {
  this.s = save; this.t = 0; this.phase = 'reward'; this.pt = 0;
  this.idx = 0; this.fw = []; this.fwT = 0; this.lineI = 0;
  var s = save, m = s.magi;
  this.tone = m < 30 ? 'bright' : m < 70 ? 'mid' : 'dark';
  // 포상 — 무엇을 어떻게 해냈는지에 따라 달라진다
  var r = [];
  r.push(['운철', 3]); r.push(['강철', 4]);
  r.push(['대공(大功) 포상금', 5000, '냥']);
  r.push(['하사품 · 주작검(朱雀劍)', 1, '자루']);
  if (s.deaths <= 3) r.push(['무쌍(無雙) 포상', 5, '점']);
  else r.push(['공훈 포상', 2, '점']);
  if (m < 30) r.push(['무마(無魔)의 상', 3, '강철']);
  if (s.time < 3600) r.push(['신속(神速)의 상', 2, '운철']);
  this.rewards = r;
  var self = this;
  r.forEach(function (x) {
    if (x[0] === '운철' || x[2] === '운철') s.ore['운철'] += x[1];
    else if (x[0] === '강철' || x[2] === '강철') s.ore['강철'] += x[1];
    else if (x[2] === '점') s.points += x[1];
  });
  s.exp += 200;
  s.gold = (s.gold || 0) + 5000;
  if (U.GEAR && U.GEAR.jujak) { s.owned = s.owned || []; if (s.owned.indexOf('jujak') < 0) s.owned.push('jujak'); }
  this.ep = (function () {
    var ep = U.EPILOGUE[0];
    for (var i = 0; i < U.EPILOGUE.length; i++) if (m < U.EPILOGUE[i].max) { ep = U.EPILOGUE[i]; break; }
    return ep;
  })();
};

U.FinaleScene.prototype.enter = function () { U.audio.play('ending'); U.audio.sfx('purify'); };

U.FinaleScene.prototype.goFeast = function () {
  this.phase = 'feast'; this.pt = 0; this.lineI = 0; this.fw = [];
  U.audio.play('feast'); U.audio.sfx('boom');
};

U.FinaleScene.prototype.update = function (dt) {
  var In = U.input;
  this.t += dt; this.pt += dt;
  if (this.phase === 'reward') {
    var shown = Math.floor(this.pt / .8);
    if (shown !== this.lastShown && shown <= this.rewards.length) { this.lastShown = shown; U.audio.sfx('ore'); }
    if (this.pt > .8 * this.rewards.length + 2.2 && (In.hit('confirm') || In.hit('atk'))) this.goFeast();
    else if (this.pt > 12) this.goFeast();
  } else if (this.phase === 'feast') {
    this.fwT -= dt;
    if (this.fwT <= 0) {                                  // 불꽃놀이
      this.fwT = .5 + Math.random() * .6;
      var cx = 70 + Math.random() * 340, cy = 40 + Math.random() * 60, hue = Math.floor(Math.random() * 360);
      for (var i = 0; i < 26; i++) {
        var a = i / 26 * 6.2832;
        this.fw.push({ x: cx, y: cy, vx: Math.cos(a) * (50 + Math.random() * 30), vy: Math.sin(a) * (50 + Math.random() * 30),
          life: 1.4, hue: hue });
      }
      U.audio.sfx(Math.random() < .5 ? 'whoosh' : 'star');
      if (Math.random() < .5) U.audio.sfx('taiko');
    }
    for (var k = this.fw.length - 1; k >= 0; k--) {
      var f = this.fw[k]; f.x += f.vx * dt; f.y += f.vy * dt; f.vy += 40 * dt; f.life -= dt;
      if (f.life <= 0) this.fw.splice(k, 1);
    }
    var n = U.FEAST_LINES[this.tone].length;
    var li = Math.floor(this.pt / 3.4);
    if (li !== this.lineI && li < n) { this.lineI = li; U.audio.sfx('ok'); }
    if (this.pt > 3.4 * n + 1 || (this.pt > 2 && In.hit('confirm'))) { this.phase = 'choice'; this.pt = 0; this.idx = 0; U.audio.sfx('boss'); }
  } else if (this.phase === 'choice') {
    if (In.hit('up') || In.hit('down')) { this.idx = 1 - this.idx; U.audio.sfx('menu'); }
    if (this.pt > .6 && (In.hit('confirm') || In.hit('atk'))) {
      U.audio.sfx('confirm');
      if (this.idx === 0) {                               // 지옥문 — 같은 세이브로 6번째 스테이지에 입장
        this.s.chapter = 5; U.store.save(this.s);
        U.setScene(new U.Game(this.s));
      } else U.setScene(new U.EndScene(this.s));
    }
  }
};

U.FinaleScene.prototype.spr = function (ctx, name, x, y, anim, fr, flip, sc) {
  var sp = U.sprites[name]; if (!sp) return;
  var D = U.DRAW * (sc || 1);
  sp.draw(ctx, x - D / 2, y - D, anim, fr, flip, 1, sc);
};

U.FinaleScene.prototype.draw = function (ctx) {
  var T = this.t;
  if (this.phase === 'reward') {
    var g = ctx.createLinearGradient(0, 0, 0, U.H);
    g.addColorStop(0, '#0a0810'); g.addColorStop(1, '#241638');
    ctx.fillStyle = g; ctx.fillRect(0, 0, U.W, U.H);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffe8b0'; ctx.font = '24px "Malgun Gothic"';
    ctx.globalAlpha = U.clamp(this.pt * 2, 0, 1); ctx.fillText('任務完遂', U.W / 2, 56);
    ctx.fillStyle = '#c8bfd0'; ctx.font = '10px "Malgun Gothic"'; ctx.fillText('임무 완수 — 어명(御命)에 따른 포상', U.W / 2, 74);
    ctx.globalAlpha = 1;
    for (var i = 0; i < this.rewards.length; i++) {
      var r = this.rewards[i], a = U.clamp((this.pt - i * .8) * 3, 0, 1);
      if (a <= 0) continue;
      ctx.globalAlpha = a; ctx.font = '11px "Malgun Gothic"'; ctx.textAlign = 'left';
      ctx.fillStyle = '#e8dcc8'; ctx.fillText(r[0], 120, 104 + i * 18);
      ctx.textAlign = 'right'; ctx.fillStyle = '#ffd860';
      ctx.fillText('+' + r[1] + (r[2] ? ' ' + r[2] : ''), 360, 104 + i * 18);
    }
    ctx.globalAlpha = 1; ctx.textAlign = 'center'; ctx.font = '9px "Malgun Gothic"'; ctx.fillStyle = '#9a8ea8';
    var ex = U.clamp(this.pt - this.rewards.length * .8, 0, 1);
    ctx.globalAlpha = ex; ctx.fillText('경험 +200', U.W / 2, 104 + this.rewards.length * 18 + 14);
    if (this.pt > .8 * this.rewards.length + 2.2 && Math.floor(T * 2) % 2 === 0) ctx.fillText('[ Enter ]', U.W / 2, U.H - 18);
    ctx.globalAlpha = 1;
    return;
  }

  // ── 잔치 / 선택 (같은 배경)
  var tone = this.tone;
  var sky = tone === 'bright' ? ['#12102a', '#4a2a50'] : tone === 'mid' ? ['#0e0c1e', '#38244a'] : ['#08060e', '#241830'];
  var gg = ctx.createLinearGradient(0, 0, 0, U.H);
  gg.addColorStop(0, sky[0]); gg.addColorStop(1, sky[1]);
  ctx.fillStyle = gg; ctx.fillRect(0, 0, U.W, U.H);
  for (var q = 0; q < 40; q++) {                         // 별
    ctx.fillStyle = 'rgba(255,245,220,' + (.3 + .4 * Math.sin(T * 2 + q)) + ')';
    ctx.fillRect((q * 83) % U.W, (q * 47) % 110, 1, 1);
  }
  // 지붕 · 기둥 (궁궐 마당)
  ctx.fillStyle = '#1a0e18'; ctx.fillRect(0, 110, U.W, 6);
  ctx.beginPath(); ctx.moveTo(0, 112); ctx.lineTo(60, 92); ctx.lineTo(U.W - 60, 92); ctx.lineTo(U.W, 112); ctx.fill();
  ctx.fillStyle = '#2a1620'; ctx.fillRect(40, 112, 6, 90); ctx.fillRect(U.W - 46, 112, 6, 90);
  // 등롱
  var warm = tone === 'bright' ? 1 : tone === 'mid' ? .75 : .45;
  for (var l = 0; l < 7; l++) {
    var lx = 40 + l * 66, ly = 120 + Math.sin(T * 1.6 + l) * 2;
    var lg = ctx.createRadialGradient(lx, ly, 2, lx, ly, 40);
    lg.addColorStop(0, 'rgba(255,170,80,' + .5 * warm + ')'); lg.addColorStop(1, 'rgba(255,120,40,0)');
    ctx.fillStyle = lg; ctx.fillRect(lx - 40, ly - 40, 80, 80);
    ctx.fillStyle = tone === 'dark' ? '#8a3030' : '#e0502a'; ctx.fillRect(lx - 5, ly - 4, 10, 12);
  }
  // 바닥 + 긴 상
  ctx.fillStyle = '#20141c'; ctx.fillRect(0, 200, U.W, 70);
  ctx.fillStyle = '#4a2c24'; ctx.fillRect(70, 196, 340, 10);
  ctx.fillStyle = '#6a4030'; ctx.fillRect(70, 194, 340, 3);
  var dish = ['#d8a040', '#c04030', '#80b060', '#e8e0c0', '#a060a0', '#d07030'];
  for (var d2 = 0; d2 < 12; d2++) {
    ctx.fillStyle = dish[d2 % 6]; ctx.beginPath(); ctx.arc(88 + d2 * 27, 192, 5, 0, 6.3); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.15)'; ctx.fillRect(84 + d2 * 27, 188, 4, 1);
  }
  // 인물 — 마기가 높으면 우치만 멀찍이 떨어져 앉는다
  var ux = tone === 'dark' ? 420 : 240;
  this.spr(ctx, 'gildong', 150, 202, 'idle', T * 3, false, 1.25);
  this.spr(ctx, 'janggeum', 330, 202, 'idle', T * 3 + 1, true, 1.25);
  this.spr(ctx, 'seolran', 90, 202, 'idle', T * 3 + 2, false, 1.25);
  this.spr(ctx, tone === 'dark' ? 'uchi_magi' : 'uchi', ux, 202, 'idle', T * 3, tone === 'dark', 1.4);
  // 불꽃
  for (var f = 0; f < this.fw.length; f++) {
    var fp = this.fw[f];
    ctx.fillStyle = 'hsla(' + fp.hue + ',90%,70%,' + U.clamp(fp.life, 0, 1) + ')';
    ctx.fillRect(fp.x, fp.y, 2, 2);
  }
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffe8b0'; ctx.font = '18px "Malgun Gothic"';
  if (this.phase === 'feast') {
    ctx.globalAlpha = U.clamp(this.pt, 0, 1) * .9; ctx.fillText('大宴 · 대잔치', U.W / 2, 34); ctx.globalAlpha = 1;
    var ln = U.FEAST_LINES[tone][Math.min(this.lineI, U.FEAST_LINES[tone].length - 1)];
    var la = U.clamp((this.pt - this.lineI * 3.4) * 4, 0, 1);
    ctx.fillStyle = 'rgba(0,0,0,.6)'; ctx.fillRect(40, 220, U.W - 80, 36);
    ctx.globalAlpha = la; ctx.textAlign = 'left';
    ctx.fillStyle = '#ffd860'; ctx.font = '10px "Malgun Gothic"'; ctx.fillText(ln[0], 52, 236);
    ctx.fillStyle = '#f0e8da'; ctx.fillText(ln[1], 52, 250);
    ctx.globalAlpha = 1;
  } else {
    ctx.fillStyle = 'rgba(0,0,0,.72)'; ctx.fillRect(0, 0, U.W, U.H);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ff4a50'; ctx.font = '26px "Malgun Gothic"'; ctx.fillText('地獄門', U.W / 2, 72);
    ctx.fillStyle = '#e8dcc8'; ctx.font = '10px "Malgun Gothic"';
    ctx.fillText('잔치의 끝, 마당 한가운데 붉은 문이 열렸다.', U.W / 2, 96);
    ctx.fillStyle = '#9a8ea8';
    ctx.fillText('다섯 파도를 넘어 염라장로를 쓰러뜨리면 천검(天劍)을 얻는다.', U.W / 2, 112);
    ctx.fillText('(천검은 다음 새 게임부터 쓸 수 있다 · 쓰러지면 그 파도부터 재도전)', U.W / 2, 126);
    var items = ['지옥문에 도전한다', '여정을 마친다'];
    ctx.font = '12px "Malgun Gothic"';
    for (var i2 = 0; i2 < 2; i2++) {
      ctx.fillStyle = i2 === this.idx ? '#ffe8b0' : '#7a7488';
      ctx.fillText((i2 === this.idx ? '· ' : '') + items[i2] + (i2 === this.idx ? ' ·' : ''), U.W / 2, 166 + i2 * 24);
    }
  }
};

// ═══════════════════════════════════════════════ 지옥문 (다섯 파도)
U.HELL_WAVES = [
  ['sword_dark', 'sword_dark', 'bow_elite', 'shield'],
  ['hobeop', 'hobeop', 'frost', 'ice_guard'],
  ['hobeop', 'elder', 'bow_elite', 'bow_elite', 'mage'],
  ['elder', 'elder', 'hobeop', 'hobeop', 'frost'],
  ['hell_lord', 'hobeop', 'hobeop', 'frost']
];

U.Game.prototype.hellStart = function () {
  this.hell = { wave: 0, state: 'wait', t: 2.8, done: false };
  U.audio.play('bloodfall');
};
U.Game.prototype.hellSpawn = function () {
  var h = this.hell, w = this.world, p = this.player, list = U.HELL_WAVES[h.wave];
  this.enemies = [];
  for (var i = 0; i < list.length; i++) {
    var side = i % 2 ? 1 : -1;
    var x = U.clamp(p.x + side * (170 + i * 26), 90, w.w - 90);
    var e = new U.Enemy(this, list[i], x, w.groundY(x) - 50);
    e.z = (i * .37) % 1; e.alert = 1;
    this.enemies.push(e);
  }
  h.state = 'fight';
  this.say('', '', '地獄 ' + (h.wave + 1) + ' / ' + U.HELL_WAVES.length + (h.wave === 4 ? ' — 염라장로' : ''));
  U.audio.sfx('boss'); U.camera.kick(5);
};
U.Game.prototype.updateHell = function (dt) {
  var h = this.hell; if (!h || h.done) return;
  if (h.state === 'wait') {
    h.t -= dt;
    if (h.t <= 0) this.hellSpawn();
  } else if (h.state === 'fight') {
    var alive = this.enemies.filter(function (e) { return !e.dead; }).length;
    if (alive === 0) {
      h.wave++;
      if (h.wave >= U.HELL_WAVES.length) { this.hellClear(); return; }
      var s = this.save; s.hp = Math.min(s.hpMax, s.hp + s.hpMax * .25);
      U.audio.sfx('purify'); this.say('', '', '파도를 넘었다 — 체력 25% 회복');
      h.state = 'wait'; h.t = 3.2;
    }
  }
};
U.Game.prototype.hellRestart = function () {      // 쓰러지면 지금 파도의 처음부터
  var h = this.hell; if (!h || h.done) return;
  this.enemies = []; h.state = 'wait'; h.t = 2.2;
};
U.Game.prototype.hellClear = function () {
  var self = this, h = this.hell; h.done = true;
  var m = U.meta.load(); m.hell = true; U.meta.save(m);
  this.save.points += 10; U.audio.sfx('purify'); U.camera.kick(8);
  this.after(1.5, function () {
    self.startDialogue2([
      ['', '', '붉은 문이 소리 없이 닫힌다. 마당에 검 한 자루가 꽂혀 있다.'],
      ['', '', '천검(天劍) 획득 — 공격력 +50%, 근접 타격이 방패를 부순다.'],
      ['', '', '(다음 새 게임부터 시작할 때 손에 쥐고 나온다.)']
    ]);
    self.afterDialogue = function () { U.setScene(new U.EndScene(self.save)); };
  });
};
