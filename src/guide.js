/* guide.js — 처음 5분 안내
   · 처음 한 번만, 상황이 닥쳤을 때 화면 아래에 짧은 안내를 띄운다(저장되어 다시 나오지 않는다).
   · 이동 → 공격 → 적 접근(회피·가드·예고 표식) → 콤보 → 체력 위기 → 첫 목숨 손실 순. */
(function () {
  var KEY = 'uchi_tips_v1', G = U.Game.prototype, seen = {};
  try { seen = JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { seen = {}; }
  function mark(id) { seen[id] = 1; try { localStorage.setItem(KEY, JSON.stringify(seen)); } catch (e) {} }

  var TIPS = [
    { id: 'move',   txt: '← → 로 이동,  Space 로 점프.  (터치: 왼쪽 조이스틱 · 점프 버튼)',
      when: function (g) { return g.tipClock > 1.2; } },
    { id: 'atk',    txt: 'A 기본 공격(제자리) · S 우치 푸른 검기·길동 화살비(MP) · H 강공격. 물약을 주우면 초록=체력, 파랑=MP.  적을 벨 때마다 점수가 오릅니다.',
      when: function (g) { return g.tipClock > 6; } },
    { id: 'plank',  txt: '나무판자는 점프로 올라섭니다.  높으면 공중에서 한 번 더 점프!  ↓ + Space 로 내려옵니다.',
      when: function (g) { return g.tipClock > 9; } },
    { id: 'view',   txt: '[K] 를 누르면 2D ↔ 3D 탑뷰로 바뀝니다.  3D 에서는 ↑ ↓ 로 앞뒤 이동.',
      when: function (g) { return g.tipClock > 12; } },
    { id: 'near',   txt: '적 머리 위의 ! 는 큰 공격 예고.  L 회피 · I 가드로 피하세요.',
      when: function (g) { return nearEnemy(g, 120); } },
    { id: 'combo',  txt: '연속 타격은 콤보 배율이 올라갑니다.  맞으면 끊기니 조심!',
      when: function (g) { return g.comboN >= 3; } },
    { id: 'low',    txt: '체력이 위험합니다.  장마다 목숨이 정해져 있고, 0이 되면 게임 오버입니다.',
      when: function (g) { return g.save.hp < g.save.hpMax * .35; } },
    { id: 'life',   txt: '목숨 하나를 잃었습니다.  [G] 눈부심 줄이기 · [N] 클리어 낭독 켜기/끄기.',
      when: function (g) { return g.save.lives < U.maxLives(g.save); } }
  ];
  function nearEnemy(g, r) {
    var p = g.player, i, e;
    for (i = 0; i < g.enemies.length; i++) { e = g.enemies[i]; if (!e.dead && Math.abs(e.x - p.x) < r) return true; }
    return false;
  }

  var upd = G.update;
  G.update = function (dt) {
    var r = upd.apply(this, arguments);
    if (this.paused || this.rewardUI || this.gameOver || this.dialogue || this.titleCard > 0) return r;
    this.tipClock = (this.tipClock || 0) + dt;
    if (this.tip) { this.tip.t -= dt; if (this.tip.t <= 0) this.tip = null; return r; }
    for (var i = 0; i < TIPS.length; i++) {
      var tp = TIPS[i];
      if (seen[tp.id]) continue;
      if (U.easy && (tp.id === 'move' || tp.id === 'atk')) { seen[tp.id] = 1; continue; }     // 쉬운 조작은 easy.js 가 직접 해 보며 가르친다
      if (tp.when(this)) { mark(tp.id); this.tip = { txt: tp.txt, t: 5, t0: 5 }; break; }
      break;                                   // 앞 안내를 본 뒤에만 다음 안내로 넘어간다(순서 유지)
    }
    return r;
  };
  var draw = G.draw;
  G.draw = function (ctx) {
    var r = draw.apply(this, arguments), t = this.tip;
    if (t && !this.paused && !this.rewardUI) {
      var a = Math.min(1, t.t * 2, (t.t0 - t.t) * 3);
      ctx.save(); ctx.globalAlpha = a;
      ctx.font = '9px "Malgun Gothic"'; ctx.textAlign = 'center';
      var w = Math.min(U.W - 20, ctx.measureText(t.txt).width + 24);
      ctx.fillStyle = 'rgba(10,8,20,.82)'; ctx.fillRect(U.W / 2 - w / 2, U.H - 36, w, 18);
      ctx.fillStyle = 'rgba(160,180,255,.8)'; ctx.fillRect(U.W / 2 - w / 2, U.H - 36, 2, 18);
      ctx.fillStyle = '#e8ecff'; ctx.fillText(t.txt, U.W / 2, U.H - 24);
      ctx.restore();
    }
    return r;
  };
})();
