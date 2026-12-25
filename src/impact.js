/* impact.js — 적 공격 피격 연출 강화
   · 광폭 공격(큰 일격·연타 마무리·보스기): 예고 후광 → 궤적 광선 → 피격 순간 섬광·충격파·방사선·비네팅
   · 보통 공격: 작은 불꽃과 빛줄기만
   · 색은 적 팀색(U.TEAMCOL)을 따른다.
   · [L] 키 : 눈부심 줄이기 (섬광·비네팅·광선을 절반 이하로, 저장됨) */
(function () {
  var KEY = 'uchi_fxlite_v1';
  try { U.fxLite = localStorage.getItem(KEY) === '1'; } catch (e) { U.fxLite = false; }
  var HEAVY = { slam: 1, rend: 1, rendleap: 1, bash: 1, combo3: 1, leap: 1, nova: 1, icenova: 1, curse3: 1, dash: 1 };
  var G = U.Game.prototype, E = U.Enemy.prototype, P = U.Player.prototype;

  /* ── 공격자 색 — 판정 상자에서 가장 가까운 적/보스의 팀색 ── */
  function teamCol(g, h) {
    var cx = h.x + h.w / 2, cy = h.y + h.h / 2, best = 1e9, col = '#ff3050', i, e, d, c, list = g.enemies.slice();
    if (g.boss) list.push(g.boss);
    for (i = 0; i < list.length; i++) {
      e = list[i]; if (e.dead) continue;
      d = Math.abs(e.x + e.w / 2 - cx) + Math.abs(e.y + e.h / 2 - cy);
      if (d < best) { best = d; c = e.d && U.TEAMCOL && U.TEAMCOL[e.d.sprite]; col = c || (e.isBoss ? '#ff2a40' : col); }
    }
    return col;
  }
  U.hitIsBerserk = function (h, g) {
    if (h.owner !== 'enemy') return false;
    var hpMax = (g.save && g.save.hpMax) || 100;
    return h.dmg >= Math.max(14, hpMax * .12) || h.kb >= 230;
  };

  /* ── 매 프레임: 새로 생긴 적 판정에 빛줄기를 입히고, 예고 중인 광폭 공격에 후광을 키운다 ── */
  var upd = G.update;
  G.update = function (dt) {
    var r = upd.apply(this, arguments);
    if (this.paused) return r;
    var i, h, e, col, big, cx, cy, lite = U.fxLite;
    for (i = 0; i < this.hits.length; i++) {
      h = this.hits[i];
      if (h.owner !== 'enemy' || h._v) continue;
      h._v = 1;
      col = teamCol(this, h); big = U.hitIsBerserk(h, this);
      cx = h.x + h.w / 2; cy = h.y + h.h / 2;
      h._col = col; h._big = big;
      if (big) {
        // 칼날 궤적을 따라 번쩍이는 광선 — 겹쳐서 두 줄
        U.fx.beam(h.x + (h.dir > 0 ? 0 : h.w), cy, h.dir, { len: Math.max(60, h.w * 1.6), w: 7, col: col, life: .26, z: h.z });
        U.fx.beam(h.x + (h.dir > 0 ? 0 : h.w), cy - 4, h.dir, { len: Math.max(40, h.w * 1.1), w: 3, col: '#ffffff', life: .2, z: h.z });
        U.fx.halo(cx, cy, { r: 46, col: col, life: .34, z: h.z });
        U.fx.ring(cx, cy, { z: h.z, r0: 6, r1: 44, life: .3, col: col, lw: 3, flat: .8 });
      } else {
        U.fx.beam(h.x + (h.dir > 0 ? 0 : h.w), cy, h.dir, { len: Math.max(24, h.w), w: 2.5, col: col, life: .14, z: h.z });
        U.fx.spawn(cx, cy, lite ? 2 : 4, { col: col, spd: 110, life: .2, size: 2, z: h.z });
      }
    }
    // 예고 — 광폭 기술 시전 중 무기 쪽에 점점 커지는 후광
    for (i = 0; i < this.enemies.length; i++) {
      e = this.enemies[i];
      if (e.dead || !e.mv || !HEAVY[e.mv] || e.t >= e.wind) continue;
      e._pg = (e._pg || 0) - dt;
      if (e._pg > 0) continue;
      e._pg = lite ? .2 : .1;
      col = (U.TEAMCOL && U.TEAMCOL[e.d.sprite]) || '#ff3050';
      var k = e.t / e.wind;
      U.fx.halo(e.x + e.w / 2 + e.face * 10, e.y + 12, { r: 10 + k * 26, col: col, life: .16, a: .45 + k * .45, z: e.z });
      if (k > .55) U.fx.spawn(e.x + e.w / 2 + e.face * 10, e.y + 12, 1, { col: col, spd: 60, life: .25, size: 2, z: e.z });
    }
    return r;
  };

  /* ── 내가 맞았을 때 — 섬광 · 충격파 · 방사선 · 비네팅 · 히트스톱 · 흔들림 ── */
  var hurt = P.hurt;
  P.hurt = function (dmg, dir, status) {
    var hp0 = this.g.save.hp, hpMax = this.g.save.hpMax || 100;
    var r = hurt.apply(this, arguments);
    if (!r || r === 'parry') return r;
    var g = this.g, lost = Math.max(0, hp0 - g.save.hp), ratio = Math.min(1, lost / hpMax);
    var cx = this.x + this.w / 2, cy = this.y + this.h * .45;
    // 방금 만든 적 판정 중 가장 최근 것에서 색을 얻는다
    var col = '#ff3050', big = ratio >= .12, i, h;
    for (i = g.hits.length - 1; i >= 0; i--) { h = g.hits[i]; if (h.owner === 'enemy' && h._col) { col = h._col; big = big || h._big; break; } }
    var lite = U.fxLite;
    U.fx.rays(cx, cy, { n: big ? 14 : 8, len: big ? 52 : 28, col: col, life: big ? .34 : .22, z: this.z });
    U.fx.halo(cx, cy, { r: big ? 56 : 30, col: col, life: big ? .36 : .22, z: this.z });
    if (big) {
      U.fx.ring(cx, cy, { z: this.z, r0: 8, r1: 70, life: .38, col: col, lw: 3, flat: .75 });
      U.fx.ring(cx, cy, { z: this.z, r0: 4, r1: 40, life: .26, col: '#ffffff', lw: 2, flat: .8 });
      U.fx.bang('#ffffff', lite ? .05 : .11);
      U.fx.vignette('#ff1030', lite ? .35 : .7);
      U.fx.stop(.10);
      U.camera.kick(lite ? 6 : 9);
    } else {
      U.fx.bang(col, lite ? .02 : .05);
      U.fx.vignette('#ff1030', lite ? .18 : .35);
    }
    return r;
  };

  /* ── 비네팅·토글 안내를 화면에 ── */
  var draw = G.draw;
  G.draw = function (ctx) {
    var r = draw.apply(this, arguments);
    if (U.fx.vig > 0 && U.fx.vigMax > 0) {
      var a = Math.min(1, U.fx.vig / U.fx.vigMax) * (U.fxLite ? .35 : .6);
      ctx.save();
      var vg = ctx.createRadialGradient(U.W / 2, U.H / 2, U.H * .25, U.W / 2, U.H / 2, U.W * .62);
      vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, U.fx.vigCol);
      ctx.globalAlpha = a; ctx.fillStyle = vg; ctx.fillRect(0, 0, U.W, U.H);
      ctx.restore();
    }
    if (this._litePop > 0) {
      ctx.save(); ctx.globalAlpha = Math.min(1, this._litePop * 2);
      ctx.font = 'bold 9px "Malgun Gothic"'; ctx.textAlign = 'center';
      ctx.fillStyle = 'rgba(8,6,12,.75)'; ctx.fillRect(U.W / 2 - 70, 58, 140, 14);
      ctx.fillStyle = '#ffe8b0';
      ctx.fillText('눈부심 줄이기 ' + (U.fxLite ? '켬' : '끔') + '  ([L] 전환)', U.W / 2, 68);
      ctx.restore();
    }
    return r;
  };
  var upd2 = G.update;
  G.update = function (dt) { if (this._litePop > 0) this._litePop -= dt; return upd2.apply(this, arguments); };

  U.toggleFxLite = function (g) {
    U.fxLite = !U.fxLite;
    try { localStorage.setItem(KEY, U.fxLite ? '1' : '0'); } catch (e) {}
    if (g) g._litePop = 1.6;
  };
  if (typeof addEventListener === 'function') {
    addEventListener('keydown', function (e) {
      if (e.code === 'KeyL' && U.scene && U.scene instanceof U.Game) U.toggleFxLite(U.scene);
    });
  }
})();
