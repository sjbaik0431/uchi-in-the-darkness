/* 우치 인 더 다크니스 — 장(章) 클리어 포상
   중간 목적지를 돌파할 때마다 큰 포상금 · 경험 · 광석 · 능력 포인트와
   '선물'(무기 또는 화려한 제복)이 주어진다. 선물은 실제 능력치에 반영된다.
   game.js 뒤에 읽혀야 한다 (Game.prototype 을 확장한다). */

// ───────────────────────────────────────────── 선물 도감
//  kind: weapon(공격력 배수) / outfit(체력·피해경감 + 영웅 색상 + 반짝임)
U.GEAR = {
  cheongryong: { kind: 'weapon', name: '청룡검(靑龍劍)', atk: 1.12, col: '#3ad0ff',
    desc: '푸른 용의 비늘로 벼린 검. 공격력 +12%' },
  sangun:      { kind: 'outfit', name: '산군 도포(山君道袍)', hp: 30, col: '#2f5cff', lift: .26, spark: '#ffd860',
    desc: '쪽빛 비단에 금빛 호랑이를 수놓은 도포. 체력 +30' },
  baekho:      { kind: 'weapon', name: '백호검(白虎劍)', atk: 1.25, col: '#f4f8ff',
    desc: '압록의 달빛을 먹은 백호의 검. 공격력 +25%' },
  eojeon:      { kind: 'outfit', name: '어전 백포(御前白袍)', hp: 20, def: .88, col: '#fff4dc', lift: .70, spark: '#bfe8ff',
    desc: '임금 앞에 서는 순백의 제복. 받는 피해 -12%, 체력 +20' },
  jujak:       { kind: 'weapon', name: '주작검(朱雀劍)', atk: 1.40, col: '#ff7a30',
    desc: '불새의 깃으로 만든 검. 공격력 +40%' }
};

// 장 클리어 포상 — [장 번호]. gold 는 포상금(냥)
U.REWARDS = [
  { title: '序章 완수', gold: 300,  exp: 120, ore: { '철': 4 },            points: 2, gift: 'cheongryong', note: '재가 내린 땅을 지나 북으로.' },
  { title: '묘향산 돌파', gold: 700,  exp: 260, ore: { '철': 3, '강철': 2 }, points: 3, gift: 'sangun',      note: '그림자 없는 자를 쓰러뜨렸다.' },
  { title: '압록강 도하 성공', gold: 1200, exp: 420, ore: { '강철': 4 },       points: 3, gift: 'baekho',      note: '국경을 넘었다. 이제 청의 땅이다.' },
  { title: '요동 돌파', gold: 2000, exp: 620, ore: { '강철': 3, '운철': 1 }, points: 4, gift: 'eojeon',      note: '방울 소리가 멎었다. 마교 본단이 코앞이다.' }
];

U.gearAtk = function (s) {
  var m = 1; (s.owned || []).forEach(function (id) { var g = U.GEAR[id]; if (g && g.kind === 'weapon') m = Math.max(m, g.atk); });
  return m;
};
U.gearDef = function (s) {
  var m = 1; (s.owned || []).forEach(function (id) { var g = U.GEAR[id]; if (g && g.def) m = Math.min(m, g.def); });
  return m;
};
U.bestWeapon = function (s) {
  var best = null; (s.owned || []).forEach(function (id) { var g = U.GEAR[id]; if (g && g.kind === 'weapon' && (!best || g.atk > U.GEAR[best].atk)) best = id; });
  return best;
};
U.curOutfit = function (s) { return (s.gear && s.gear.outfit) || null; };

// 영웅 색상 변형 — 같은 도트에 제복 색을 입힌다 (명도는 유지, 색조만 바꾸고 살짝 밝힌다)
U.heroSprite = function (who, outfit) {
  var base = U.sprites[who]; if (!base || !outfit || !U.GEAR[outfit]) return base;
  var key = who + '@' + outfit;
  if (!U.sprites[key]) U.recolorSprite(who, key, U.GEAR[outfit].col, U.GEAR[outfit].lift || .12);
  return U.sprites[key] || base;
};

U.giveGear = function (game, id) {
  var s = game.save, g = U.GEAR[id]; if (!g) return;
  s.owned = s.owned || []; s.gear = s.gear || {};
  if (s.owned.indexOf(id) >= 0) return;
  s.owned.push(id);
  if (g.hp) { s.hpMax += g.hp; s.hp = Math.min(s.hpMax, s.hp + g.hp); }
  if (g.kind === 'outfit') { s.gear.outfit = id; if (game.player) game.player.setChar(game.player.who); }
  else s.gear.weapon = U.bestWeapon(s);
};

// ───────────────────────────────────────────── 포상 지급 + 연출
U.Game.prototype.gainExp = function (n) {
  var s = this.save; s.exp += n;
  while (s.exp >= U.EXP_NEED(s.lv)) {
    s.exp -= U.EXP_NEED(s.lv); s.lv++; s.points++;
    s.hpMax += 6; s.hp = Math.min(s.hpMax, s.hp + 24);
  }
};

U.Game.prototype.openReward = function (r, done) {
  var s = this.save, self = this;
  s.gold = (s.gold || 0) + r.gold;
  this.gainExp(r.exp);
  s.points += r.points;
  Object.keys(r.ore || {}).forEach(function (k) { s.ore[k] = (s.ore[k] || 0) + r.ore[k]; });
  var gearName = null;
  if (r.gift) { U.giveGear(this, r.gift); gearName = r.gift; }
  s.hp = s.hpMax;
  U.store.save(s);
  this.rewardUI = { r: r, t: 0, gift: gearName, done: done, coins: [], fw: [] };
  U.audio.sfx('gong'); U.audio.sfx('purify');
};

U.Game.prototype.updateReward = function (dt) {
  var ui = this.rewardUI, In = U.input;
  ui.t += dt;
  if (ui.t > .25 && ui.t < 4 && Math.random() < dt * 40) {            // 금화 비
    ui.coins.push({ x: Math.random() * U.W, y: -6, v: 60 + Math.random() * 90, ph: Math.random() * 6 });
  }
  for (var i = ui.coins.length - 1; i >= 0; i--) { var c = ui.coins[i]; c.y += c.v * dt; c.ph += dt * 9; if (c.y > U.H + 8) ui.coins.splice(i, 1); }
  if (ui.t > 1.4 && !ui.rang) { ui.rang = 1; U.audio.sfx('ore'); }
  if (ui.t > 2.4 && !ui.rang2) { ui.rang2 = 1; U.audio.sfx('star'); U.audio.sfx('bell'); }
  if (ui.t > 2.4 && ui.t < 6 && Math.random() < dt * 5) {             // 선물 주변 불꽃놀이
    var fx = 120 + Math.random() * 240, fy = 70 + Math.random() * 60;
    for (var k = 0; k < 14; k++) ui.fw.push({ x: fx, y: fy, a: k / 14 * 6.28, t: 0, col: ['#ffd860', '#ff8a60', '#8fe0ff', '#f0a0ff'][k % 4] });
  }
  for (var j = ui.fw.length - 1; j >= 0; j--) { ui.fw[j].t += dt; if (ui.fw[j].t > .8) ui.fw.splice(j, 1); }
  if (ui.t > 3.2 && (In.hit('confirm') || In.hit('atk'))) {
    this.rewardUI = null; U.audio.sfx('confirm');
    if (ui.done) ui.done();
  }
};

U.Game.prototype.drawReward = function (ctx) {
  var ui = this.rewardUI, r = ui.r, t = ui.t, W = U.W, H = U.H, i;
  var veil = U.clamp(t * 2.5, 0, .86);
  ctx.save();
  ctx.fillStyle = 'rgba(8,4,14,' + veil + ')'; ctx.fillRect(0, 0, W, H);
  // 후광
  var rr = ctx.createRadialGradient(W / 2, 120, 10, W / 2, 120, 260);
  rr.addColorStop(0, 'rgba(255,190,80,' + .38 * U.clamp(t * 2, 0, 1) + ')'); rr.addColorStop(1, 'rgba(255,190,80,0)');
  ctx.fillStyle = rr; ctx.fillRect(0, 0, W, H);
  // 제목 현판
  var tk = U.clamp(t * 3, 0, 1), sc = 1 + (1 - tk) * 1.6;
  ctx.save(); ctx.translate(W / 2, 34); ctx.scale(sc, sc); ctx.globalAlpha = tk;
  ctx.font = 'bold 22px "Malgun Gothic"'; ctx.textAlign = 'center'; ctx.lineJoin = 'round';
  ctx.lineWidth = 4; ctx.strokeStyle = '#2a0610'; ctx.shadowColor = 'rgba(255,150,40,.9)'; ctx.shadowBlur = 12;
  ctx.strokeText('戰功 · ' + r.title, 0, 0);
  var gg = ctx.createLinearGradient(0, -18, 0, 4); gg.addColorStop(0, '#fffbe0'); gg.addColorStop(.5, '#ffc84a'); gg.addColorStop(1, '#e0702a');
  ctx.fillStyle = gg; ctx.fillText('戰功 · ' + r.title, 0, 0);
  ctx.restore();
  ctx.globalAlpha = U.clamp(t - .5, 0, 1); ctx.textAlign = 'center'; ctx.font = '9px "Malgun Gothic"';
  ctx.fillStyle = '#c8bfd0'; ctx.fillText(r.note, W / 2, 50);
  // 포상 목록
  var rows = [['포상금', '+' + r.gold + ' 냥', '#ffd860'], ['경험', '+' + r.exp, '#e8dcc8']];
  Object.keys(r.ore || {}).forEach(function (k) { rows.push([k, '+' + r.ore[k], '#cfe0ff']); });
  rows.push(['능력 포인트', '+' + r.points, '#b8f0b8']);
  (r.extra || []).forEach(function (x) { rows.push(x); });
  for (i = 0; i < rows.length; i++) {
    var a = U.clamp((t - .9 - i * .22) * 4, 0, 1); if (a <= 0) continue;
    var rx = 70 + (1 - a) * -40;
    ctx.globalAlpha = a; ctx.textAlign = 'left'; ctx.font = '11px "Malgun Gothic"'; ctx.fillStyle = '#e8dcc8'; ctx.fillText(rows[i][0], rx, 80 + i * 17);
    ctx.textAlign = 'right'; ctx.fillStyle = rows[i][2]; ctx.fillText(rows[i][1], 190, 80 + i * 17);
  }
  ctx.globalAlpha = U.clamp(t - 1.8, 0, 1); ctx.textAlign = 'left'; ctx.font = '9px "Malgun Gothic"'; ctx.fillStyle = '#ffe9a0';
  ctx.fillText('보유 포상금 ' + (this.save.gold || 0) + ' 냥', 70, 80 + rows.length * 17 + 6);
  ctx.globalAlpha = 1;

  // 선물 — 오른쪽 큰 상자
  if (ui.gift && U.GEAR[ui.gift]) {
    var g = U.GEAR[ui.gift], gk = U.clamp((t - 2.2) * 2.2, 0, 1);
    if (gk > 0) {
      var gx = 330, gy = 118, gs = 1 + (1 - gk) * 2;
      ctx.save(); ctx.globalAlpha = gk;
      var pg = ctx.createRadialGradient(gx, gy, 6, gx, gy, 90); pg.addColorStop(0, g.col); pg.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.globalAlpha = gk * (.35 + .12 * Math.sin(t * 5)); ctx.fillStyle = pg; ctx.fillRect(gx - 100, gy - 100, 200, 200); ctx.globalAlpha = gk;
      ctx.strokeStyle = 'rgba(255,220,140,.9)'; ctx.lineWidth = 2; ctx.strokeRect(gx - 74, gy - 58, 148, 150);
      ctx.fillStyle = 'rgba(20,10,30,.7)'; ctx.fillRect(gx - 74, gy - 58, 148, 150);
      ctx.textAlign = 'center'; ctx.font = 'bold 9px "Malgun Gothic"'; ctx.fillStyle = '#ffd860'; ctx.fillText(g.kind === 'weapon' ? '— 하사품 · 무기 —' : '— 하사품 · 제복 —', gx, gy - 44);
      ctx.translate(gx, gy + 6); ctx.scale(gs, gs);
      if (g.kind === 'weapon') {                       // 검 도안
        ctx.rotate(-.6 + Math.sin(t * 2) * .05); ctx.shadowColor = g.col; ctx.shadowBlur = 16;
        ctx.fillStyle = g.col; ctx.beginPath(); ctx.moveTo(0, -46); ctx.lineTo(6, -34); ctx.lineTo(5, 18); ctx.lineTo(-5, 18); ctx.lineTo(-6, -34); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#fffbe8'; ctx.fillRect(-1, -42, 2, 58);
        ctx.shadowBlur = 0; ctx.fillStyle = '#d8a030'; ctx.fillRect(-16, 18, 32, 5); ctx.fillStyle = '#6a2a18'; ctx.fillRect(-3, 23, 6, 16);
        ctx.fillStyle = '#ffd860'; ctx.fillRect(-4, 39, 8, 4);
      } else {                                         // 제복을 입은 영웅
        var sp = U.heroSprite('uchi', ui.gift);
        if (sp) sp.draw(ctx, -U.DRAW * 1.3 / 2, -52, 'idle', t * 5, false, 1, 1.3);
      }
      ctx.restore(); ctx.save(); ctx.globalAlpha = gk;
      ctx.textAlign = 'center'; ctx.font = 'bold 11px "Malgun Gothic"'; ctx.fillStyle = '#fffbe8'; ctx.shadowColor = g.col; ctx.shadowBlur = 8;
      ctx.fillText(g.name, gx, gy + 66); ctx.shadowBlur = 0;
      ctx.font = '8px "Malgun Gothic"'; ctx.fillStyle = '#d8ccb8'; ctx.fillText(g.desc, gx, gy + 80);
      ctx.restore();
    }
  }
  // 금화 비 · 불꽃
  for (i = 0; i < ui.coins.length; i++) {
    var c = ui.coins[i], w2 = Math.abs(Math.cos(c.ph)) * 5 + 1;
    ctx.fillStyle = '#ffd040'; ctx.fillRect(c.x - w2 / 2, c.y, w2, 6); ctx.fillStyle = '#fff0a0'; ctx.fillRect(c.x - w2 / 2, c.y, w2, 2);
  }
  for (i = 0; i < ui.fw.length; i++) {
    var f = ui.fw[i], d = f.t * 90;
    ctx.globalAlpha = 1 - f.t / .8; ctx.fillStyle = f.col;
    ctx.fillRect(f.x + Math.cos(f.a) * d, f.y + Math.sin(f.a) * d + f.t * f.t * 40, 2, 2);
  }
  ctx.globalAlpha = 1;
  if (t > 3.2 && Math.floor(t * 2) % 2 === 0) { ctx.textAlign = 'center'; ctx.font = '9px "Malgun Gothic"'; ctx.fillStyle = '#c8b8d8'; ctx.fillText('[ Enter ]  계속', W / 2, H - 14); }
  ctx.restore();
};

// ───────────────────────────────────────────── 기존 흐름에 끼워 넣기
(function () {
  var origNext = U.Game.prototype.nextChapter, origLoad = U.Game.prototype.loadChapter;
  U.Game.prototype.loadChapter = function (n) { this.rewardShown = false; this.rewardUI = null; return origLoad.apply(this, arguments); };
  U.Game.prototype.nextChapter = function () {
    var s = this.save, self = this, r = U.REWARDS[s.chapter];
    if (r && s.chapter < 4 && !this.rewardShown) {
      this.rewardShown = true;
      this.openReward(r, function () { origNext.call(self); });
      return;
    }
    return origNext.call(this);
  };
  var origUpd = U.Game.prototype.update, origDraw = U.Game.prototype.draw;
  U.Game.prototype.update = function (dt) {
    if (this.rewardUI) { this.save.time += dt; this.updateReward(dt); U.input.flush && 0; return; }
    return origUpd.call(this, dt);
  };
  U.Game.prototype.draw = function (ctx) {
    origDraw.call(this, ctx);
    if (this.rewardUI) this.drawReward(ctx);
  };
})();
