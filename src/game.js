/* 우치 인 더 다크니스 — 게임 진행
   씬 관리 · HUD · 대화 · 진행도 · 세이브 · 챕터 플로우 */

U.SAVEKEY = 'uchi_darkness_save_v1';

U.newSave = function (diff) {
  return {
    hp: 140, hpMax: 140, lv: 1, exp: 0, magi: 0, chapter: 0,
    stars: [], ore: { '철': 0, '강철': 0, '운철': 0 }, enh: 0,
    difficulty: diff || 1, points: 0,
    skill: { atk: 0, body: 0, yo: 0 },
    who: 'uchi', deaths: 0, kills: 0, time: 0, purified: false,
    gold: 0, owned: [], gear: {},
    weapon: (U.meta && U.meta.hell()) ? 'cheon' : null          // 천검 — 지옥문을 깬 뒤 새 게임부터
  };
};
U.EXP_NEED = function (lv) { return Math.round(30 * Math.pow(1.28, lv - 1)); };

U.store = {
  save: function (s) { try { localStorage.setItem(U.SAVEKEY, JSON.stringify(s)); } catch (e) {} },
  load: function () { try { return JSON.parse(localStorage.getItem(U.SAVEKEY)); } catch (e) { return null; } },
  clear: function () { try { localStorage.removeItem(U.SAVEKEY); } catch (e) {} }
};

// ═══════════════════════════════════════════════ 플레이 씬
U.Game = function (save) {
  this.save = save;
  this.hits = []; this.projectiles = []; this.pickups = [];
  this.enemies = []; this.boss = null;
  this.dialogue = null; this.dlgIdx = 0; this.dlgChar = 0; this.dlgTimer = 0;
  this.toast = null; this.toastT = 0;
  this.titleCard = 2.6;
  this.paused = false; this.menuIdx = 0; this.menuTab = 0;
  this.bossTriggered = false; this.chapterDone = false;
  this.fade = 1; this.fadeDir = -1; this.pending = null;
  this.loadChapter(save.chapter);
};

U.Game.prototype.loadChapter = function (n) {
  var st = U.STAGES[n];
  this.stage = st;
  this.world = new U.World(st);
  this.player = new U.Player(this, this.save.who);
  this.enemies = []; this.hits = []; this.projectiles = []; this.pickups = [];
  this.boss = null; this.bossTriggered = false; this.chapterDone = false;
  this.titleCard = 2.6;
  this.hell = null;

  var gy = this.world.groundY(80);
  this.player.x = 60; this.player.y = gy - 40;
  this.checkpoint = { x: this.player.x, y: this.player.y };

  for (var i = 0; i < this.world.spawns.length; i++) {
    var s = this.world.spawns[i];
    if (s.type.indexOf('boss:') === 0) { this.bossSpawn = s; continue; }
    if (s.type === 'ore' || s.type === 'herb' || s.type === 'spring')
      this.pickups.push(new U.Pickup(s.type, s.x, s.y));
    else this.enemies.push(new U.Enemy(this, s.type, s.x, s.y));
  }
  this.curZone = this.world.zoneAt(this.player.x);
  this.zoneCard = 0;
  U.camera.x = this.player.x - U.W / 2; U.camera.y = this.player.y - U.H / 2;
  U.audio.play((this.curZone && this.curZone.bgm) || st.bgm);
  U.audio.setMagi(this.save.magi);

  // 최종장 진입 — 정화 의식(대가 시스템)
  if (n === 4 && !this.save.purified) this.purifyRitual();

  if (st.hell) this.hellStart();
  var intro = U.CHAPTER_INTRO[n];
  if (intro) this.startDialogue(intro);
};

/* 2.7 대가 시스템 — 마기는 엔딩이 아니라 그 엔딩에 도달하는 비용을 바꾼다 */
U.Game.prototype.purifyRitual = function () {
  var s = this.save, m = s.magi;
  s.purified = true;
  var lose = 0, hpCut = 0, enhCut = 0;
  if (m >= 90) { lose = 6; hpCut = .30; enhCut = 3; }
  else if (m >= 60) { lose = 4; hpCut = .20; enhCut = 0; }
  else if (m >= 30) { lose = 2; hpCut = 0; enhCut = 0; }
  if (lose === 0) {
    this.startDialogue2([['', '', '제단 앞. 사인검이 조용하다.'],
      ['우치', 'uchi', '…치를 대가가 없군.'],
      ['길동', 'gildong', '잘 참았다, 우치야.']]);
    return;
  }
  var lost = s.stars.splice(Math.max(0, s.stars.length - lose), lose);
  if (hpCut) { s.hpMax = Math.round(s.hpMax * (1 - hpCut)); s.hp = Math.min(s.hp, s.hpMax); }
  if (enhCut) s.enh = Math.max(0, s.enh - enhCut);
  s.magi = Math.max(0, s.magi - 40);
  U.audio.setMagi(s.magi);
  U.audio.sfx('purify');
  var lines = [
    ['', '', '제단 앞. 마기를 끊지 않으면 한 걸음도 나아갈 수 없다.'],
    ['우치', 'uchi', '…끊는다.'],
    ['', '', '별자리 ' + lost.length + '개가 검신에서 꺼진다.']
  ];
  if (hpCut) lines.push(['', '', '몸이 무겁다. 최대 체력 ' + Math.round(hpCut * 100) + '% 손실.']);
  if (enhCut) lines.push(['', '', '사인검의 날이 무뎌졌다. 강화 -' + enhCut + '.']);
  lines.push(['길동', 'gildong', '…이게 네가 빌려 쓴 값이다, 우치야.']);
  this.startDialogue2(lines);
};

// ─────────────────────────────── 대화
U.Game.prototype.startDialogue = function (key) {
  var d = U.DIALOGUE[key];
  if (!d) return;
  this.startDialogue2(d);
};
U.Game.prototype.startDialogue2 = function (lines) {
  this.dialogue = lines; this.dlgIdx = 0; this.dlgChar = 0; this.dlgTimer = 0;
};
U.Game.prototype.say = function (who, portrait, text) {
  this.toast = { who: who, text: text }; this.toastT = 2.4;
};

U.Game.prototype.updateDialogue = function (dt) {
  var line = this.dialogue[this.dlgIdx];
  var full = line[2];
  this.dlgTimer += dt;
  if (this.dlgChar < full.length) {
    var adv = Math.floor(this.dlgTimer / 0.022);
    if (adv > this.dlgChar) {
      if (this.dlgChar % 3 === 0) U.audio.sfx('text');
      this.dlgChar = Math.min(full.length, adv);
    }
    if (U.input.hit('confirm') || U.input.hit('atk')) this.dlgChar = full.length;
  } else if (U.input.hit('confirm') || U.input.hit('atk') || U.input.hit('jump')) {
    U.audio.sfx('confirm');
    this.dlgIdx++; this.dlgChar = 0; this.dlgTimer = 0;
    if (this.dlgIdx >= this.dialogue.length) {
      this.dialogue = null;
      if (this.afterDialogue) { var f = this.afterDialogue; this.afterDialogue = null; f.call(this); }
    }
  }
};

// ─────────────────────────────── 이벤트
U.Game.prototype.onParry = function () {
  if (U.hasStar(this.save, 'gyu')) this.save.hp = Math.min(this.save.hpMax, this.save.hp + 4);
  this.parryBoost = .6;
};

/* 패링 성공 — 가까운 적의 자세를 무너뜨린다(방패가 있으면 깨진다) */
U.Game.prototype.onParryEnemy = function (h) {
  if (this.boss && U.dist(h, this.boss) < 70) this.boss.stun = .55;
  var best = null, bd = 90;
  for (var i = 0; i < this.enemies.length; i++) {
    var e = this.enemies[i];
    if (e.dead || e.isBoss || e.gone) continue;
    var dd = U.dist(h, e);
    if (dd < bd) { bd = dd; best = e; }
  }
  if (best) {
    best.mv = null; best.stun = Math.max(best.stun, .7); best.state = 'hurt'; best.t = 0;
    if (best.d.shield && !best.shieldBroken) best.breakShield();
  }
};

U.Game.prototype.onKill = function (e) {
  var s = this.save;
  s.kills++;
  var exp = (e.d && e.d.exp ? e.d.exp : 15);
  s.exp += exp;
  if (!U.hasStar(s, 'myo')) this.player.addMagi(0.5);
  U.fx.text(e.x + 6, e.y - 16, '+' + exp + ' 경험', '#d8d0a0');
  while (s.exp >= U.EXP_NEED(s.lv)) {
    s.exp -= U.EXP_NEED(s.lv); s.lv++; s.points++;
    s.hpMax += 6; s.hp = Math.min(s.hpMax, s.hp + 24);
    U.audio.sfx('ok'); U.fx.text(this.player.x + 6, this.player.y - 26, '레벨 ' + s.lv, '#ffe090');
  }
};

/* 지연 실행 — setTimeout 은 탭이 백그라운드일 때 지연되므로 게임 시간 기준 타이머를 쓴다 */
U.Game.prototype.after = function (sec, fn) {
  (this.timers || (this.timers = [])).push({ t: sec, fn: fn });
};

U.Game.prototype.onBossDead = function (b) {
  var self = this;
  this.chapterDone = true;
  // 별자리 복원 — 챕터별 지급
  this.awardStars([1, 3, 2, 3, 3][this.save.chapter]);
  this.after(1.6, function () {
    var out = U.CHAPTER_OUTRO[self.save.chapter];
    if (out) { self.startDialogue(out); self.afterDialogue = self.nextChapter; }
    else self.nextChapter();
  });
};

U.Game.prototype.awardStars = function (n) {
  var s = this.save;
  for (var i = 0; i < n; i++) {
    var next = U.STARS[s.stars.length];
    if (!next) break;
    s.stars.push(next.id);
    if (next.id === 'ru') s.hpMax += 25;
    U.fx.text(this.player.x + 6, this.player.y - 30 - i * 10,
      '별자리 복원 · ' + next.name, '#f2e7b0');
  }
  if (n > 0) U.audio.sfx('star');
};

U.Game.prototype.nextChapter = function () {
  var s = this.save;
  if (s.chapter >= 4) { this.finish(); return; }
  s.chapter++;
  s.hp = s.hpMax;
  U.store.save(s);
  var self = this;
  this.fadeDir = 1;
  this.pending = function () { self.loadChapter(s.chapter); self.fadeDir = -1; };
};

U.Game.prototype.finish = function () {
  var self = this;
  this.startDialogue('ending');
  this.afterDialogue = function () { U.setScene(new U.FinaleScene(self.save)); };   // 포상 → 잔치 → 지옥문 선택 → 엔딩
};

U.Game.prototype.onDeath = function (reason) {
  var self = this;
  this.save.deaths++;
  this.after(1.3, function () {
    self.fadeDir = 1;
    self.pending = function () { self.respawn(reason); self.fadeDir = -1; };
  });
};

U.Game.prototype.respawn = function (reason) {
  var s = this.save;
  s.hp = s.hpMax;
  // 쓰러지면 마기도 얼마간 가라앉는다 — 이게 없으면 마기가 계속 쌓여 빠져나올 수 없다
  s.magi = Math.max(0, s.magi - (s.magi >= 100 ? 50 : 22));
  U.audio.setMagi(s.magi);
  var p = this.player = new U.Player(this, s.who);
  p.x = this.checkpoint.x; p.y = this.checkpoint.y;
  p.iframe = 1.8;                      // 부활 직후 무적 — 리스폰 즉사 방지
  this.hits = []; this.projectiles = [];
  // 부활 지점 주변의 적은 제자리로 돌려보내고 경계를 푼다 (무한 사망 루프 방지)
  for (var i = 0; i < this.enemies.length; i++) {
    var e = this.enemies[i];
    if (e.dead || e.isBoss) continue;
    if (Math.abs(e.x - p.x) < 150) {
      e.alert = 0; e.cd = 1.5;
      e.x = e.homeX !== undefined ? e.homeX : e.x;
      if (Math.abs(e.x - p.x) < 90) e.x = p.x + (e.x > p.x ? 150 : -150);
    }
  }
  // 보스전 중 사망 — 보스는 완전 회복이 아니라 40%만 회복한다 (무한 반복 방지)
  if (this.boss && !this.boss.dead) {
    this.boss.hp = Math.min(this.boss.hpMax, this.boss.hp + this.boss.hpMax * .25);
    this.boss.act = null; this.boss.cd = 1.6;
    if (this.boss.shadow) this.boss.shadow.dead = true;
  }
  if (this.stage.hell) this.hellRestart();
  this.say('', '', reason + ' — 다시 일어선다.  남은 목숨 ' + Math.max(0, this.save.lives == null ? 3 : this.save.lives));
};

// ─────────────────────────────── 갱신
U.Game.prototype.update = function (dt) {
  var s = this.save;
  s.time += dt;
  if (this.titleCard > 0) this.titleCard -= dt;
  if (this.toastT > 0) this.toastT -= dt;
  if (this.parryBoost > 0) this.parryBoost -= dt;

  // 지연 타이머
  if (this.timers) {
    for (var ti = this.timers.length - 1; ti >= 0; ti--) {
      this.timers[ti].t -= dt;
      if (this.timers[ti].t <= 0) { var fn = this.timers[ti].fn; this.timers.splice(ti, 1); fn(); }
    }
  }
  // 페이드 전환
  this.fade = U.clamp(this.fade + this.fadeDir * dt * 1.6, 0, 1);
  if (this.fadeDir > 0 && this.fade >= 1 && this.pending) { var f = this.pending; this.pending = null; f(); }

  if (this.paused) return this.updateMenu(dt);
  if (U.input.hit('menu')) { this.paused = true; this.menuIdx = 0; U.audio.sfx('menu'); return; }
  if (this.dialogue) { this.updateDialogue(dt); return; }

  var w = this.world, p = this.player;

  // 캐릭터 교체
  if (U.input.hit('swap') && !p.dead && s.chapter < 1) {
    this.say('', '', '길동은 아직 합류하지 않았다. (서장 이후 [Q] 로 교체)');
    U.audio.sfx('cancel');
  }
  if (U.input.hit('swap') && !p.dead && s.chapter >= 1) {
    s.who = s.who === 'uchi' ? 'gildong' : 'uchi';
    p.setChar(s.who);
    p.iframe = Math.max(p.iframe, .25);
    U.audio.sfx('dash');
    U.fx.spawn(p.x + 6, p.y + 12, 10, { col: '#c0d0e0', spd: 110, life: .35 });
    // 교체 공격
    this.hits.push(new U.Hit({ z: p.z, ztol: .45, x: p.x - 27, y: p.y - 6, w: 72, h: 45, dmg: 12 * p.dmgMul(),
      kb: 150, dir: p.face, owner: 'player', life: .14, pierce: 99 }));
    U.fx.slash(p.x + p.w / 2, p.y + p.h * .45, p.face, 'rgba(200,225,255,.95)', 1.4);
    U.fx.text(p.x + 6, p.y - 14, U.CHARSTATS[s.who].name, '#dfe8ff');
  }

  p.update(dt, w);

  // 보스 진입
  if (this.bossSpawn && !this.bossTriggered && p.x > w.bossGate) {
    this.bossTriggered = true;
    var kind = this.bossSpawn.type.split(':')[1];
    this.boss = new U.Boss(this, kind, this.bossSpawn.x, this.bossSpawn.y - 20);
    this.enemies.push(this.boss);
    this.checkpoint = { x: w.bossGate + 20, y: p.y };
    U.audio.play(U.BOSSES[kind].bgm);
    U.audio.sfx('boss');
    var bi = U.BOSS_INTRO[s.chapter];
    if (bi) this.startDialogue(bi);
    this.bossName = U.BOSSES[kind].title;
  }
  // 보스전 중 뒤로 못 감
  if (this.boss && !this.boss.dead && p.x < w.bossGate) { p.x = w.bossGate; p.vx = Math.max(0, p.vx); }

  // 챕터 종료 (보스 없는 장)
  if (this.stage.hell) this.updateHell(dt);
  if (!this.bossSpawn && !this.chapterDone && !this.stage.hell && p.x > w.exitX) {
    this.chapterDone = true;
    this.awardStars([1, 3, 2, 3, 3][s.chapter]);
    var out = U.CHAPTER_OUTRO[s.chapter];
    if (out) { this.startDialogue(out); this.afterDialogue = this.nextChapter; }
    else this.nextChapter();
  }

  // 구역 전환 - 새 지명에 들어서면 현판을 띄운다
  var z = w.zoneAt(p.x + p.w / 2);
  if (z !== this.curZone) {
    this.curZone = z; this.zoneCard = 3.0;
    U.audio.sfx('star');
    if (z.bgm && !this.boss) U.audio.play(z.bgm);       // 구역마다 다른 곡으로 크로스페이드
  }
  if (this.zoneCard > 0) this.zoneCard -= dt;

  // 체크포인트 갱신
  if (p.onGround && !p.dead && p.x > this.checkpoint.x + 120)
    this.checkpoint = { x: p.x, y: p.y - 10 };

  var i;
  for (i = this.enemies.length - 1; i >= 0; i--) {
    var e = this.enemies[i];
    // 플레이어가 아래에 있으면 적은 판자를 통과해 내려온다 (판자 위에 갇혀 안 내려오는 일을 막는다). 도하 징검돌은 예외
    var onStone = w.crossing && e.x > (w.crossing.x0 - 2) * U.TILE && e.x < (w.crossing.x1 + 2) * U.TILE;
    e.dropThru = !onStone && (e.dead || p.y + p.h > e.y + (e.h || 0) + 8);
    if (Math.abs(e.x - p.x) < 420 || e.isBoss) e.update(dt, w, this);
    if (e.gone) this.enemies.splice(i, 1);
  }
  for (i = this.projectiles.length - 1; i >= 0; i--) {
    var pr = this.projectiles[i];
    if (pr.homing && !p.dead) {          // 마기가 높으면 부적이 추적한다
      var ax = Math.atan2((p.y + 10) - pr.y, (p.x + 6) - pr.x);
      var sp = Math.hypot(pr.vx, pr.vy);
      pr.vx = U.lerp(pr.vx, Math.cos(ax) * sp, 1.6 * dt);
      pr.vy = U.lerp(pr.vy, Math.sin(ax) * sp, 1.6 * dt);
    }
    pr.update(dt, w, this);
    if (pr.dead) this.projectiles.splice(i, 1);
  }
  for (i = 0; i < this.pickups.length; i++) this.pickups[i].update(dt, this);

  this.resolveHits(dt);
  // 카메라도 깊이를 따라간다 — 안쪽으로 들어가면 화면이 함께 올라간다
  U.camera.follow(p.x + p.w / 2, p.y + p.h / 2 - p.z * U.DEPTH, { w: w.w, h: w.h }, dt);
};

U.Game.prototype.resolveHits = function (dt) {
  var p = this.player;
  for (var i = this.hits.length - 1; i >= 0; i--) {
    var h = this.hits[i];
    h.life -= dt;
    if (h.owner === 'player') {
      for (var j = 0; j < this.enemies.length; j++) {
        var e = this.enemies[j];
        if (e.dead || h.hits.indexOf(e) >= 0) continue;
        if (!U.aabb(h, e) || !U.zHit(h, e, h.ztol)) continue;   // 같은 깊이대여야 닿는다
        h.hits.push(e);
        var dmg = h.dmg;
        if (this.parryBoost > 0) dmg *= 1.25;
        if (U.hasStar(this.save, 'hang') && p.iframe > .2) dmg *= 1.3;
        if (U.hasStar(this.save, 'gak') && p.atkIdx === 2) dmg *= 1.15;
        if (U.hasStar(this.save, 'sam')) dmg *= 1.08;
        e.hurt(dmg, h.dir, h.stun, { brk: h.brk || (h.owner === 'player' && this.save.weapon === 'cheon') });
      }
    } else if (!p.dead && h.hits.length === 0 && U.aabb(h, p) && U.zHit(h, p, h.ztol)) {
      var r = p.hurt(h.dmg * (0.6 + this.save.difficulty * 0.25), h.dir, h.status);
      if (r) h.hits.push(p);
      if (r === 'parry') this.onParryEnemy(h);
    }
    if (h.life <= 0) this.hits.splice(i, 1);
  }
};

// ─────────────────────────────── 일시정지 메뉴 (능력 · 강화 · 별자리)
U.Game.prototype.updateMenu = function (dt) {
  var In = U.input, s = this.save;
  if (In.hit('menu')) { this.paused = false; U.audio.sfx('cancel'); U.store.save(s); return; }
  if (In.hit('left')) { this.menuTab = (this.menuTab + 2) % 3; this.menuIdx = 0; U.audio.sfx('menu'); }
  if (In.hit('right')) { this.menuTab = (this.menuTab + 1) % 3; this.menuIdx = 0; U.audio.sfx('menu'); }

  if (this.menuTab === 0) {           // 능력 분배
    var keys = ['atk', 'body', 'yo'];
    if (In.hit('up')) { this.menuIdx = (this.menuIdx + 2) % 3; U.audio.sfx('menu'); }
    if (In.hit('down')) { this.menuIdx = (this.menuIdx + 1) % 3; U.audio.sfx('menu'); }
    if (In.hit('confirm') && s.points > 0) {
      s.points--; s.skill[keys[this.menuIdx]]++;
      if (keys[this.menuIdx] === 'body') { s.hpMax += 12; s.hp += 12; }
      U.audio.sfx('ok');
    }
  } else if (this.menuTab === 1) {   // 사인검 강화
    if (In.hit('confirm')) this.tryEnhance();
  }
};

U.Game.prototype.tryEnhance = function () {
  var s = this.save;
  if (s.enh >= 10) { U.audio.sfx('fail'); return; }
  var cost = U.ENH_COST(s.enh), k;
  for (k in cost) if ((s.ore[k] || 0) < cost[k]) { U.audio.sfx('fail'); this.say('', '', '광물이 부족하다.'); return; }
  for (k in cost) s.ore[k] -= cost[k];
  var rate = U.ENH_RATE[s.enh] + (U.hasStar(s, 'jin') ? .1 : 0);
  U.audio.sfx('forge');
  if (Math.random() < rate) {
    s.enh++; U.audio.sfx('ok');
    this.say('', '', '사인검 +' + s.enh + ' — 별자리가 한 칸 밝아졌다.');
  } else {
    U.audio.sfx('fail');
    this.say('', '', '강화 실패. 광물만 소모됐다. (검은 부서지지 않는다)');
  }
};

// ─────────────────────────────── 렌더
U.Game.prototype.draw = function (ctx) {
  var self = this;
  if (U.view3d) U.view3d.draw(this, ctx, function () { self.drawWorld(ctx); });    // [K] 3D 탑뷰
  else this.drawWorld(ctx);

  if (U.fx.flash > 0) {
    ctx.save(); ctx.globalAlpha = U.clamp(U.fx.flash * 6, 0, .7);
    ctx.fillStyle = U.fx.flashCol; ctx.fillRect(0, 0, U.W, U.H); ctx.restore();
  }

  this.drawHUD(ctx);
  if (this.dialogue) this.drawDialogue(ctx);
  if (this.paused) this.drawMenu(ctx);

  if (this.fade > 0.01) {
    ctx.fillStyle = 'rgba(8,6,12,' + this.fade.toFixed(3) + ')';
    ctx.fillRect(0, 0, U.W, U.H);
  }
};

/* 2D 횡스크롤 화면 */
U.Game.prototype.drawWorld = function (ctx) {
  var w = this.world, s = this.save;
  var cx = Math.round(U.camera.x + U.camera.ox()), cy = Math.round(U.camera.y + U.camera.oy());

  w.drawBG(ctx, cx, cy, s.magi);
  w.drawBack(ctx, cx, cy);      // 뒷벽 + 배경 소품
  w.drawFloor(ctx, cx, cy);     // 걸어 들어가는 바닥 띠
  w.draw(ctx, cx, cy);

  /* 깊이 정렬 — 안쪽(z 큰 것)부터 그려야 앞에 선 쪽이 뒤를 가린다.
     지형 장식도 같은 목록에 넣어야 나무 뒤로 지나갈 수 있다. */
  var drawList = [];
  for (var i = 0; i < this.pickups.length; i++) {
    var pk = this.pickups[i];
    if (pk.x > cx - 60 && pk.x < cx + U.W + 60) drawList.push(pk);
  }
  for (i = 0; i < this.enemies.length; i++) {
    var e = this.enemies[i];
    if (e.x > cx - 60 && e.x < cx + U.W + 60) drawList.push(e);
  }
  for (i = 0; i < this.projectiles.length; i++) drawList.push(this.projectiles[i]);
  for (i = 0; i < w.deco.length; i++) {
    var dk = w.deco[i];
    if (dk.x > cx - 70 && dk.x < cx + U.W + 70) drawList.push(dk);
  }
  drawList.push(this.player);
  drawList.sort(function (a, b) { return (b.z || 0) - (a.z || 0); });
  for (i = 0; i < drawList.length; i++) {
    var it = drawList[i];
    if (it.isDeco) w.drawDeco(ctx, it.x - cx, it.y - cy - it.z * U.DEPTH, it, w.themeAt(it.x), U.zsc(it.z));
    else it.draw(ctx, cx, cy);
  }
  U.fx.draw(ctx, cx, cy);
  w.drawFG(ctx, cx, cy);        // 플레이어 앞을 스쳐가는 전경

  // 경공 줄
  if (this.player.state === 'wire' && this.player.anchor) {
    ctx.strokeStyle = 'rgba(220,235,255,.8)'; ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(this.player.x + 6 - cx, this.player.y + 8 - cy);
    ctx.lineTo(this.player.anchor.x - cx, this.player.anchor.y - cy);
    ctx.stroke();
  }
  // 출구 표시
  if (!this.bossSpawn) {
    var ex = w.exitX - cx;
    if (ex > -20 && ex < U.W + 20) {
      ctx.fillStyle = 'rgba(200,220,255,.5)';
      ctx.fillRect(ex, w.groundY(w.exitX) - cy - 40, 2, 40);
      ctx.font = '8px "Malgun Gothic"'; ctx.textAlign = 'center';
      ctx.fillText('→', ex, w.groundY(w.exitX) - cy - 46);
    }
  }
};

U.Game.prototype.drawHUD = function (ctx) {
  var s = this.save;
  ctx.save();
  ctx.font = '8px "Malgun Gothic"'; ctx.textAlign = 'left';

  // 체력
  var bw = 108;
  ctx.fillStyle = 'rgba(0,0,0,.55)'; ctx.fillRect(8, 8, bw + 2, 7);
  ctx.fillStyle = '#b8384a';
  ctx.fillRect(9, 9, bw * U.clamp(s.hp / s.hpMax, 0, 1), 5);
  ctx.fillStyle = 'rgba(255,255,255,.25)'; ctx.fillRect(9, 9, bw * U.clamp(s.hp / s.hpMax, 0, 1), 1);

  // 상태이상 표시
  var pl = this.player, sy2 = 56;
  if (pl.freezeT > 0) { ctx.fillStyle = '#8fe0ff'; ctx.fillText('❄ 빙결 — 연타!', 8, sy2); sy2 += 10; }
  if (pl.maimT > 0) { ctx.fillStyle = '#ff6a6a'; ctx.fillText('✚ 중상 ' + Math.ceil(pl.maimT) + '초 (이동↓ 공격↓ · E로 치료)', 8, sy2); }

  // 마기
  ctx.fillStyle = 'rgba(0,0,0,.55)'; ctx.fillRect(8, 17, bw + 2, 6);
  var tier = this.player.magiTier();
  var mc = ['#4a6a9a', '#6B2D5C', '#a8306a', '#e04070'][tier];
  ctx.fillStyle = mc;
  ctx.fillRect(9, 18, bw * U.clamp(s.magi / 100, 0, 1), 4);
  if (tier >= 2) {
    ctx.globalAlpha = .3 + Math.sin(s.time * 8) * .25;
    ctx.fillStyle = '#fff'; ctx.fillRect(9, 18, bw * U.clamp(s.magi / 100, 0, 1), 4);
    ctx.globalAlpha = 1;
  }
  ctx.fillStyle = '#9a8fa8';
  ctx.fillText('마기 ' + Math.round(s.magi) + '%', 8, 31);

  // 회복 스킬 [E] 쿨다운
  if (!U.easy) {                                // 쉬운 조작에서는 자동이라 표시하지 않는다
  var hcd = this.player.healCd || 0;
  var hmax = (this.player.HEAL_CD && this.player.HEAL_CD[s.who]) || 24;
  var hx = 74, hy = 25;
  ctx.fillStyle = 'rgba(0,0,0,.5)'; ctx.fillRect(hx, hy, 34, 7);
  if (hcd > 0) {
    ctx.fillStyle = 'rgba(110,190,150,.35)';
    ctx.fillRect(hx, hy, 34 * (1 - hcd / hmax), 7);          // 차오르는 게이지
    ctx.fillStyle = '#5c7a6a';
  } else {
    ctx.fillStyle = 'rgba(60,120,90,.55)'; ctx.fillRect(hx, hy, 34, 7);
    ctx.fillStyle = '#8ff0bc';                                // 준비 완료 — 밝은 청록
  }
  ctx.textAlign = 'center';
  ctx.fillText(hcd > 0 ? 'E ' + Math.ceil(hcd) : 'E 회복', hx + 17, hy + 6);
  ctx.textAlign = 'left';

  // 광역 스킬 [D] 쿨다운
  var scd = this.player.skCd || 0, sk = U.SKILL[s.who], smax = sk.cd;
  var sx0 = 110, sy0 = 25;
  ctx.fillStyle = 'rgba(0,0,0,.5)'; ctx.fillRect(sx0, sy0, 62, 7);
  if (scd > 0) {
    ctx.fillStyle = 'rgba(120,150,210,.35)'; ctx.fillRect(sx0, sy0, 62 * (1 - scd / smax), 7);
    ctx.fillStyle = '#6a7a9a';
  } else {
    ctx.fillStyle = 'rgba(70,100,170,.55)'; ctx.fillRect(sx0, sy0, 62, 7);
    ctx.fillStyle = '#bcd4ff';
  }
  ctx.textAlign = 'center';
  ctx.fillText(scd > 0 ? 'D ' + Math.ceil(scd) : 'D ' + sk.name, sx0 + 31, sy0 + 6);
  ctx.textAlign = 'left';
  }

  // 캐릭터 · 무기
  ctx.textAlign = 'right';
  ctx.fillStyle = s.who === 'uchi' ? '#cfe0ff' : '#e8d8a8';
  ctx.fillText(U.CHARSTATS[s.who].name + (s.chapter >= 1 ? '  [Q]' : ''), U.W - 8, 14);
  ctx.fillStyle = '#a09aa8';
  ctx.fillText('사인검 +' + s.enh + '   Lv.' + s.lv, U.W - 8, 25);
  ctx.fillStyle = '#7a7488';
  ctx.fillText('별자리 ' + s.stars.length + '/12', U.W - 8, 36);

  // 보스 체력바
  if (this.boss && !this.boss.dead && this.bossTriggered) {
    var b = this.boss;
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(0,0,0,.6)'; ctx.fillRect(U.W / 2 - 90, U.H - 26, 180, 8);
    ctx.fillStyle = b.phase >= 2 ? '#8a2f6a' : '#6a2a3a';
    ctx.fillRect(U.W / 2 - 89, U.H - 25, 178 * U.clamp(b.hp / b.hpMax, 0, 1), 6);
    ctx.fillStyle = '#d8c8d8';
    ctx.fillText(this.bossName + (b.phase > 1 ? '  · ' + b.phase + '단계' : ''), U.W / 2, U.H - 30);
  }

  // 현재 지명 — 상시 표시 (좌하단)
  if (this.curZone && this.curZone.name) {
    ctx.textAlign = 'left'; ctx.font = '8px "Malgun Gothic"';
    ctx.fillStyle = 'rgba(150,140,165,.55)';
    ctx.fillText('▸ ' + this.curZone.name, 8, U.H - 10);
  }

  // 챕터 타이틀 카드
  if (this.titleCard > 0) {
    var a = U.clamp(this.titleCard > 2.1 ? (2.6 - this.titleCard) / .5 : this.titleCard / .8, 0, 1);
    ctx.globalAlpha = a;
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(10,8,16,.6)'; ctx.fillRect(0, U.H / 2 - 30, U.W, 56);
    ctx.fillStyle = '#e8dcc8'; ctx.font = '13px "Malgun Gothic"';
    ctx.fillText(this.stage.title, U.W / 2, U.H / 2 - 10);
    ctx.fillStyle = '#a89ab0'; ctx.font = '9px "Malgun Gothic"';
    ctx.fillText(this.curZone ? this.curZone.name : this.stage.place, U.W / 2, U.H / 2 + 5);
    ctx.fillStyle = '#6a6478'; ctx.font = '8px "Malgun Gothic"';
    ctx.fillText(this.curZone && this.curZone.sub ? this.curZone.sub : this.stage.place, U.W / 2, U.H / 2 + 18);
    ctx.globalAlpha = 1;
  }

  // 구역 현판 — 새 지명에 들어설 때
  if (this.zoneCard > 0 && this.curZone) {
    var za = U.clamp(this.zoneCard > 2.5 ? (3.0 - this.zoneCard) / .5 : this.zoneCard / .9, 0, 1);
    ctx.globalAlpha = za;
    ctx.textAlign = 'center';
    var bw = 168, bx = U.W / 2 - bw / 2, by = 44;
    ctx.fillStyle = 'rgba(10,8,16,.72)'; ctx.fillRect(bx, by, bw, 30);
    ctx.strokeStyle = 'rgba(200,180,140,.45)'; ctx.lineWidth = 1;
    ctx.strokeRect(bx + .5, by + .5, bw - 1, 29);
    ctx.fillStyle = 'rgba(200,180,140,.7)';
    ctx.fillRect(bx + 8, by + 6, 2, 18); ctx.fillRect(bx + bw - 10, by + 6, 2, 18);
    ctx.fillStyle = '#f0e4cc'; ctx.font = '11px "Malgun Gothic"';
    ctx.fillText(this.curZone.name, U.W / 2, by + 15);
    ctx.fillStyle = '#8a8298'; ctx.font = '7px "Malgun Gothic"';
    ctx.fillText(this.curZone.sub || this.stage.place, U.W / 2, by + 25);
    ctx.globalAlpha = 1;
  }

  // 토스트
  if (this.toastT > 0 && this.toast) {
    ctx.globalAlpha = U.clamp(this.toastT, 0, 1);
    ctx.textAlign = 'center'; ctx.font = '8px "Malgun Gothic"';
    ctx.fillStyle = 'rgba(8,6,12,.7)'; ctx.fillRect(U.W / 2 - 110, U.H - 52, 220, 14);
    ctx.fillStyle = '#cfc8d8';
    ctx.fillText((this.toast.who ? '[' + this.toast.who + '] ' : '') + this.toast.text, U.W / 2, U.H - 42);
    ctx.globalAlpha = 1;
  }

  // 마기 흑단계 — 심장박동 비네트
  if (this.player.magiTier() === 3) {
    var pulse = .18 + Math.sin(s.time * 7) * .12;
    ctx.fillStyle = 'rgba(180,20,60,' + pulse.toFixed(3) + ')';
    ctx.fillRect(0, 0, U.W, 3); ctx.fillRect(0, U.H - 3, U.W, 3);
  }
  ctx.restore();
};

U.Game.prototype.drawDialogue = function (ctx) {
  var line = this.dialogue[this.dlgIdx];
  if (!line) return;
  var name = line[0], port = line[1], text = line[2].slice(0, this.dlgChar);
  ctx.save();
  ctx.fillStyle = 'rgba(8,6,12,.88)';
  ctx.fillRect(16, U.H - 66, U.W - 32, 54);
  ctx.strokeStyle = 'rgba(140,120,150,.5)'; ctx.lineWidth = 1;
  ctx.strokeRect(16.5, U.H - 65.5, U.W - 33, 53);

  var tx = 26;
  if (port && U.sprites[port]) {          // 초상 — 스프라이트 머리 부분을 확대
    ctx.save();
    ctx.beginPath(); ctx.rect(22, U.H - 60, 34, 42); ctx.clip();
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(U.sprites[port].img, 6, 4, 34, 30, 20, U.H - 62, 40, 36);
    ctx.restore();
    ctx.strokeStyle = 'rgba(120,110,130,.4)';
    ctx.strokeRect(22.5, U.H - 59.5, 33, 41);
    tx = 64;
  }
  if (name) {
    ctx.font = '9px "Malgun Gothic"'; ctx.textAlign = 'left';
    ctx.fillStyle = { '우치': '#cfe0ff', '길동': '#e8d8a8', '장금': '#f0dce8',
      '최무영': '#7fd8c0', '설란': '#d8a8e8', '김수일': '#e0c8f0' }[name] || '#b8b0c0';
    ctx.fillText(name, tx, U.H - 48);
  }
  ctx.font = '9px "Malgun Gothic"'; ctx.fillStyle = '#ddd6e2'; ctx.textAlign = 'left';
  // 줄바꿈
  var maxw = U.W - tx - 34, words = text.split(' '), lineStr = '', yy = U.H - (name ? 34 : 40);
  for (var i = 0; i < words.length; i++) {
    var t2 = lineStr + words[i] + ' ';
    if (ctx.measureText(t2).width > maxw && lineStr) {
      ctx.fillText(lineStr, tx, yy); lineStr = words[i] + ' '; yy += 12;
    } else lineStr = t2;
  }
  ctx.fillText(lineStr, tx, yy);

  if (this.dlgChar >= line[2].length && Math.floor(this.dlgTimer * 3) % 2 === 0) {
    ctx.fillStyle = '#9a92a8'; ctx.textAlign = 'right';
    ctx.fillText('▼', U.W - 26, U.H - 18);
  }
  ctx.restore();
};

U.Game.prototype.drawMenu = function (ctx) {
  var s = this.save;
  ctx.save();
  ctx.fillStyle = 'rgba(8,6,12,.92)'; ctx.fillRect(0, 0, U.W, U.H);
  ctx.font = '9px "Malgun Gothic"'; ctx.textAlign = 'center';
  var tabs = ['능력', '강화', '별자리'];
  for (var i = 0; i < 3; i++) {
    ctx.fillStyle = i === this.menuTab ? '#f0e4d0' : '#5a5468';
    ctx.fillText(tabs[i], U.W / 2 + (i - 1) * 62, 24);
  }
  ctx.fillStyle = '#4a4458';
  ctx.fillRect(60, 30, U.W - 120, 1);
  ctx.textAlign = 'left';

  if (this.menuTab === 0) {
    var names = ['검 — 공격력', '몸 — 체력·방어', '요 — 마기 효율'];
    var keys = ['atk', 'body', 'yo'];
    ctx.fillStyle = '#a89ab0';
    ctx.fillText('남은 포인트: ' + s.points + '   (Enter 투자)', 70, 48);
    for (i = 0; i < 3; i++) {
      ctx.fillStyle = i === this.menuIdx ? '#ffe8b0' : '#8a8298';
      ctx.fillText((i === this.menuIdx ? '▸ ' : '  ') + names[i] + '   Lv.' + s.skill[keys[i]], 70, 70 + i * 16);
    }
    ctx.fillStyle = '#6a6478';
    ctx.fillText('레벨 ' + s.lv + '   경험 ' + s.exp + '/' + U.EXP_NEED(s.lv), 70, 134);
    ctx.fillText('처치 ' + s.kills + '   사망 ' + s.deaths, 70, 148);
    ctx.fillText('마기 ' + Math.round(s.magi) + '%  —  최종장에서 이 수치만큼 대가를 치른다', 70, 162);
  } else if (this.menuTab === 1) {
    ctx.fillStyle = '#e8dcc0';
    ctx.fillText('사인검  +' + s.enh, 70, 52);
    var rate = s.enh >= 10 ? 0 : Math.round((U.ENH_RATE[s.enh] + (U.hasStar(s, 'jin') ? .1 : 0)) * 100);
    ctx.fillStyle = '#8a8298';
    ctx.fillText('다음 강화 성공률: ' + rate + '%', 70, 68);
    var cost = s.enh < 10 ? U.ENH_COST(s.enh) : {};
    var cs = [];
    for (var k in cost) cs.push(k + ' ' + cost[k]);
    ctx.fillText('필요 광물: ' + (cs.join(', ') || '—'), 70, 84);
    ctx.fillStyle = '#a8b8c8';
    ctx.fillText('보유: 철 ' + (s.ore['철'] || 0) + '  강철 ' + (s.ore['강철'] || 0) +
      '  운철 ' + (s.ore['운철'] || 0), 70, 104);
    ctx.fillStyle = '#7a7488';
    ctx.fillText('실패해도 검은 부서지지 않는다. 광물만 소모된다.', 70, 124);
    ctx.fillStyle = '#ffe8b0';
    ctx.fillText('[ Enter — 강화 ]', 70, 148);
  } else {
    ctx.fillStyle = '#a89ab0';
    ctx.fillText('28수 — 복원 ' + s.stars.length + ' / 12', 70, 48);
    for (i = 0; i < U.STARS.length; i++) {
      var st = U.STARS[i], have = U.hasStar(s, st.id);
      var col = i % 2, row = Math.floor(i / 2);
      ctx.fillStyle = have ? '#f2e7b0' : '#4a4458';
      ctx.fillText((have ? '★ ' : '☆ ') + st.name, 70 + col * 180, 66 + row * 15);
      if (have) {
        ctx.fillStyle = '#8a8298'; ctx.font = '7px "Malgun Gothic"';
        ctx.fillText(st.desc, 70 + col * 180 + 46, 66 + row * 15);
        ctx.font = '9px "Malgun Gothic"';
      }
    }
  }
  ctx.textAlign = 'center'; ctx.fillStyle = '#5a5468';
  ctx.fillText('← → 탭 이동      Tab / Esc — 닫기 (자동 저장)', U.W / 2, U.H - 14);
  ctx.restore();
};

// ═══════════════════════════════════════════════ 타이틀
U.TitleScene = function () {
  this.idx = 0; this.t = 0; this.diff = 2;
  this.has = !!U.store.load();
};
U.TitleScene.prototype.update = function (dt) {
  this.t += dt;
  var In = U.input;
  var items = this.has ? 4 : 3;
  if (this.idx === items - 1 && (In.hit('left') || In.hit('right') || In.hit('confirm') || In.hit('atk') || In.hit('jump'))) {
    U.setEasy(!U.easy); U.audio.sfx('menu'); return;                     // 조작 : 쉬움 ↔ 전체
  }
  if (In.hit('up')) { this.idx = (this.idx + items - 1) % items; U.audio.sfx('menu'); }
  if (In.hit('down')) { this.idx = (this.idx + 1) % items; U.audio.sfx('menu'); }
  if (this.idx === (this.has ? 2 : 1)) {
    if (In.hit('left')) { this.diff = Math.max(1, this.diff - 1); U.audio.sfx('menu'); }
    if (In.hit('right')) { this.diff = Math.min(3, this.diff + 1); U.audio.sfx('menu'); }
  }
  if (In.hit('confirm') || In.hit('atk') || In.hit('jump')) {
    U.audio.init(); U.audio.sfx('confirm');
    if (this.has && this.idx === 0) {
      var s = U.store.load(); s.hp = s.hpMax;
      U.setScene(new U.Game(s));
    } else if ((this.has && this.idx === 1) || (!this.has && this.idx === 0)) {
      U.store.clear();
      U.audio.playNarr('b', 1.5);
      U.setScene(new U.Game(U.newSave(this.diff)));
    }
  }
};
U.TitleScene.prototype.enter = function () { U.audio.init(); U.audio.play('title'); };
U.TitleScene.prototype.draw = function (ctx) {
  var g = ctx.createLinearGradient(0, 0, 0, U.H);
  g.addColorStop(0, '#0a0810'); g.addColorStop(1, '#1e1024');
  ctx.fillStyle = g; ctx.fillRect(0, 0, U.W, U.H);

  // 배경 산 실루엣
  ctx.fillStyle = '#140e1c';
  ctx.beginPath(); ctx.moveTo(0, U.H);
  for (var x = 0; x <= U.W; x += 20)
    ctx.lineTo(x, 150 - Math.abs(Math.sin(x * .011)) * 60);
  ctx.lineTo(U.W, U.H); ctx.fill();

  // 떠도는 마기 입자
  for (var i = 0; i < 22; i++) {
    var px = (i * 53 + this.t * (8 + i % 5) * 2) % U.W;
    var py = 40 + ((i * 37 + this.t * 12) % 160);
    ctx.fillStyle = 'rgba(107,45,92,' + (0.15 + (i % 4) * .09) + ')';
    ctx.fillRect(px, py, 2, 2);
  }

  ctx.textAlign = 'center';
  U.logoTitle(ctx, U.W / 2, 80, 9, this.t, { loop: true, k: .62 });     // 입체 로고 (src/logo.js)
  ctx.fillStyle = '#4a4458'; ctx.font = '9px "Malgun Gothic"';
  ctx.fillText('— 1705년 6월 21일, 사시(巳時) —', U.W / 2, 134);

  var items = [];
  if (this.has) items.push('이어하기');
  items.push('새로 시작');
  items.push('난이도 :  ' + ['順 순', '常 상', '逆 역'][this.diff - 1] + '   (목숨 ' + (U.LIVES_BY_DIFF ? U.LIVES_BY_DIFF[this.diff] : 3) + ')');
  items.push('조작 :  ' + (U.easy ? '쉬움 (자동 조준·막기·회복)' : '전체 (모든 기술 직접)'));
  ctx.font = '11px "Malgun Gothic"';
  for (i = 0; i < items.length; i++) {
    ctx.fillStyle = i === this.idx ? '#ffe8b0' : '#7a7488';
    ctx.fillText((i === this.idx ? '· ' : '') + items[i] + (i === this.idx ? ' ·' : ''),
      U.W / 2, 154 + i * 18);
  }
  if (U.meta && U.meta.hell()) { ctx.fillStyle = '#ffd860'; ctx.font = '9px "Malgun Gothic"'; ctx.fillText('天劍 해금 — 새 게임 시작 시 장착', U.W / 2, 232); }
  if (U.easy) {
    ctx.fillStyle = '#cfe0ff'; ctx.font = 'bold 11px "Malgun Gothic"';
    ctx.fillText('← → 이동    Space 점프    A 공격    S 기술', U.W / 2, U.H - 22);
    ctx.fillStyle = '#8fa0e0'; ctx.font = '8px "Malgun Gothic"';
    ctx.fillText('이 네 가지면 충분합니다  ·  L 피하기  ·  Tab 메뉴  ·  K 2D↔3D', U.W / 2, U.H - 8);
    return;
  }
  ctx.fillStyle = '#3a3448'; ctx.font = '8px "Malgun Gothic"';
  ctx.fillText('← → 이동  ·  Space 점프  ·  A 공격(제자리)  ·  S 기술(검기·화살비)  ·  H 강공격  ·  L 회피  ·  I 막기', U.W / 2, U.H - 31);
  ctx.fillText('Shift 경공  ·  Q 교체  ·  E 회복  ·  D 광역 스킬  ·  F 마기 해방  ·  K 2D↔3D 시점  ·  Tab 메뉴', U.W / 2, U.H - 19);
  ctx.fillStyle = '#8fa0e0'; ctx.fillText('장마다 목숨 제한 · 타격 점수와 콤보 · G 눈부심 줄이기 · N 낭독 · 모바일은 터치 조작', U.W / 2, U.H - 7);
};

// ═══════════════════════════════════════════════ 엔딩
U.EndScene = function (save) {
  this.s = save; this.t = 0;
  var ep = U.EPILOGUE[0];
  for (var i = 0; i < U.EPILOGUE.length; i++)
    if (save.magi < U.EPILOGUE[i].max) { ep = U.EPILOGUE[i]; break; }
  this.ep = ep;
  U.store.clear();
};
U.EndScene.prototype.enter = function () { U.audio.play('ending'); U.audio.sfx('purify'); };
U.EndScene.prototype.update = function (dt) {
  this.t += dt;
  if (this.t > 4 && (U.input.hit('confirm') || U.input.hit('atk')))
    U.setScene(new U.TitleScene());
};
U.EndScene.prototype.draw = function (ctx) {
  var g = ctx.createLinearGradient(0, 0, 0, U.H);
  var k = U.clamp(this.t / 6, 0, 1);
  g.addColorStop(0, '#0a0810');
  g.addColorStop(1, 'rgb(' + Math.round(30 + k * 90) + ',' + Math.round(16 + k * 70) + ',' + Math.round(36 + k * 60) + ')');
  ctx.fillStyle = g; ctx.fillRect(0, 0, U.W, U.H);

  ctx.fillStyle = '#0e0a14';
  ctx.beginPath(); ctx.moveTo(0, U.H);
  for (var x = 0; x <= U.W; x += 16) ctx.lineTo(x, 170 - Math.abs(Math.sin(x * .009)) * 52);
  ctx.lineTo(U.W, U.H); ctx.fill();

  ctx.textAlign = 'center';
  ctx.globalAlpha = U.clamp(this.t / 1.5, 0, 1);
  ctx.fillStyle = '#e8dcc8'; ctx.font = '15px "Malgun Gothic"';
  ctx.fillText('淨化 · 정화', U.W / 2, 60);

  ctx.globalAlpha = U.clamp((this.t - 1) / 2, 0, 1);
  ctx.font = '10px "Malgun Gothic"'; ctx.fillStyle = '#c8bfd0';
  var lines = this.ep.text.split('\n');
  for (var i = 0; i < lines.length; i++) ctx.fillText(lines[i], U.W / 2, 100 + i * 16);

  ctx.globalAlpha = U.clamp((this.t - 3) / 2, 0, 1);
  ctx.font = '8px "Malgun Gothic"'; ctx.fillStyle = '#7a7488';
  var s = this.s;
  ctx.fillText('최종 마기 ' + Math.round(s.magi) + '%   ·   별자리 ' + s.stars.length + '/12   ·   사인검 +' + s.enh, U.W / 2, 168);
  ctx.fillText('레벨 ' + s.lv + '   처치 ' + s.kills + '   사망 ' + s.deaths +
    '   시간 ' + Math.floor(s.time / 60) + '분', U.W / 2, 182);
  ctx.fillStyle = '#5a5468';
  ctx.fillText('우치 인 더 다크니스', U.W / 2, 214);
  ctx.fillText('원안 백종운(파르페) · 기획 백상진 · 제작 Claude', U.W / 2, 226);
  if (this.t > 4 && Math.floor(this.t * 2) % 2 === 0)
    ctx.fillText('[ Enter ]', U.W / 2, U.H - 16);
  ctx.globalAlpha = 1;
};

// ═══════════════════════════════════════════════ 부팅
U.boot = function () {
  U.setupCanvas();
  U.input.init();
  U.loadSprites().then(function () {
    var b = document.getElementById('boot');
    if (b) b.style.display = 'none';
    U.setScene(new U.IntroScene());
    U.startLoop();
  }).catch(function (e) {
    var b = document.getElementById('boot');
    if (b) b.textContent = '스프라이트 로드 실패: ' + e;
  });
};
