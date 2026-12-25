/* logo.js — 입체 타이틀 로고 "UCHI IN THE DARKNESS"
   · 글자마다 12~20겹 압출(깊이) + 금속 그라데이션 면 + 모서리 하이라이트 + 반사광 띠 + 외곽 글로우
   · 깊이 방향이 시간에 따라 천천히 흔들려 입체가 돌아보이고, 지나가는 광택(glint)이 면 위만 훑는다
   · 오프스크린 캔버스에 면을 따로 그려 '글자 안쪽'에만 광택을 합성한다 */
(function () {
  var FONT = '"Impact","Haettenschweiler","Arial Black","Arial Narrow",sans-serif';
  var cache = {};

  function layer(size) {
    var k = Math.round(size), c = cache[k];
    if (!c) { var cv = document.createElement('canvas'); cv.width = cv.height = Math.ceil(size * 2); c = cache[k] = { cv: cv, x: cv.getContext('2d') }; }
    return c;
  }
  function mix(a, b, t) { return [Math.round(a[0] + (b[0] - a[0]) * t), Math.round(a[1] + (b[1] - a[1]) * t), Math.round(a[2] + (b[2] - a[2]) * t)]; }
  function rgb(c, a) { return 'rgba(' + c[0] + ',' + c[1] + ',' + c[2] + ',' + (a === undefined ? 1 : a) + ')'; }

  /* 한 글자. o: { depth, lean(-1..1 깊이 기울기), a(투명도), sc, ca(색수차 px), glow, glint(0..1 광택 위치, undefined=없음), tone('fire'|'ice'|'gold') } */
  U.logoChar = function (ctx, ch, x, y, size, o) {
    o = o || {};
    var a = o.a === undefined ? 1 : o.a; if (a <= 0 || ch === ' ') return;
    var sc = o.sc || 1, depth = Math.max(0, o.depth === undefined ? size * .2 : o.depth), lean = o.lean === undefined ? .45 : o.lean;
    var dx = lean * .8, dy = 1;
    var tone = o.tone === 'ice' ? { top: '#ffffff', m1: '#c8ecff', m2: '#5aa8ff', bot: '#1c3a9a', edge: [8, 20, 70], side: [30, 80, 190] }
             : o.tone === 'gold' ? { top: '#fffbe0', m1: '#ffe27a', m2: '#e08a1a', bot: '#7a2a06', edge: [40, 10, 6], side: [190, 110, 20] }
             : { top: '#ffffff', m1: '#ffd9a0', m2: '#ff5a38', bot: '#8a0f2c', edge: [30, 4, 14], side: [190, 40, 40] };
    var f = 'bold ' + size + 'px ' + FONT;
    ctx.save();
    ctx.translate(x, y); ctx.scale(sc, sc); ctx.globalAlpha = Math.min(1, a);
    ctx.font = f; ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic'; ctx.lineJoin = 'round';

    // 외곽 글로우
    if (o.glow) { ctx.shadowColor = o.glow; ctx.shadowBlur = o.blur === undefined ? 14 : o.blur; ctx.fillStyle = rgb(tone.edge); ctx.fillText(ch, dx * depth, dy * depth); ctx.shadowBlur = 0; }
    // 압출 — 뒤에서 앞으로, 색이 어두운 바닥에서 밝은 옆면으로
    var n = Math.max(1, Math.round(depth));
    for (var i = n; i >= 1; i--) {
      var t = 1 - i / n;                                           // 0=맨 뒤, 1=면 바로 뒤
      ctx.fillStyle = rgb(mix(tone.edge, tone.side, Math.pow(t, 1.4)));
      ctx.fillText(ch, dx * i, dy * i);
      if (i % 3 === 0) {                                           // 마디 홈 — 옆면에 결을 준다
        ctx.strokeStyle = rgb(mix(tone.edge, tone.side, Math.min(1, t + .25)), .55); ctx.lineWidth = .8;
        ctx.strokeText(ch, dx * i, dy * i);
      }
    }
    // 색수차(충격 순간)
    if (o.ca > .3) {
      ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = 'rgba(255,40,60,.55)'; ctx.fillText(ch, -o.ca, 0);
      ctx.fillStyle = 'rgba(40,200,255,.55)'; ctx.fillText(ch, o.ca, 0);
      ctx.globalCompositeOperation = 'source-over';
    }
    // 면 — 오프스크린에서 금속 그라데이션 + 반사 띠 + 광택을 글자 안쪽에만 합성
    var L = layer(size), X = L.x, c0 = L.cv.width / 2, base = size * 1.25;
    X.clearRect(0, 0, L.cv.width, L.cv.height);
    X.font = f; X.textAlign = 'center'; X.textBaseline = 'alphabetic'; X.lineJoin = 'round';
    var gr = X.createLinearGradient(0, base - size * .85, 0, base);
    gr.addColorStop(0, tone.top); gr.addColorStop(.38, tone.m1); gr.addColorStop(.52, tone.m2); gr.addColorStop(.53, tone.bot); gr.addColorStop(1, tone.m2);
    X.fillStyle = gr; X.fillText(ch, c0, base);
    X.globalCompositeOperation = 'source-atop';
    // 상단 반사 띠
    var rf = X.createLinearGradient(0, base - size * .85, 0, base - size * .45);
    rf.addColorStop(0, 'rgba(255,255,255,.55)'); rf.addColorStop(1, 'rgba(255,255,255,0)');
    X.fillStyle = rf; X.fillRect(0, base - size * .85, L.cv.width, size * .4);
    // 모서리 광 — 왼쪽 위에서 오는 빛
    X.strokeStyle = 'rgba(255,255,255,.75)'; X.lineWidth = Math.max(1, size * .03);
    X.save(); X.translate(-size * .02, -size * .02); X.globalCompositeOperation = 'source-atop'; X.strokeText(ch, c0, base); X.restore();
    // 안쪽 그림자 — 오른쪽 아래
    X.strokeStyle = 'rgba(40,0,12,.55)'; X.lineWidth = Math.max(1, size * .035);
    X.save(); X.translate(size * .025, size * .025); X.strokeText(ch, c0, base); X.restore();
    if (o.glint !== undefined) {                                   // 지나가는 광택
      var gx = c0 + o.glint, gg = X.createLinearGradient(gx - size * .3, 0, gx + size * .3, 0);
      gg.addColorStop(0, 'rgba(255,255,255,0)'); gg.addColorStop(.5, 'rgba(255,255,255,.95)'); gg.addColorStop(1, 'rgba(255,255,255,0)');
      X.fillStyle = gg; X.fillRect(0, 0, L.cv.width, L.cv.height);
    }
    X.globalCompositeOperation = 'source-over';
    ctx.drawImage(L.cv, -c0, -base);
    // 윤곽
    ctx.strokeStyle = rgb(tone.edge, .9); ctx.lineWidth = Math.max(1, size * .018); ctx.strokeText(ch, 0, 0);
    ctx.restore();
  };

  /* 한 줄. 글자 폭을 재서 가운데 정렬하고, i 번째 글자의 상태는 cb(i,n) 로 받는다 */
  U.logoLine = function (ctx, text, cx, y, size, track, cb) {
    ctx.save(); ctx.font = 'bold ' + size + 'px ' + FONT;
    var ws = [], tot = 0, i;
    for (i = 0; i < text.length; i++) { var w = text.charAt(i) === ' ' ? size * .34 : ctx.measureText(text.charAt(i)).width; ws.push(w); tot += w + (i < text.length - 1 ? track : 0); }
    ctx.restore();
    var x = cx - tot / 2;
    for (i = 0; i < text.length; i++) {
      var o = cb(i, text.length, x + ws[i] / 2);
      if (o) U.logoChar(ctx, text.charAt(i), x + ws[i] / 2 + (o.ox || 0), y + (o.oy || 0), size, o);
      x += ws[i] + track;
    }
    return tot;
  };

  /* 전체 로고. L = 등장 후 경과 초(타이틀 화면은 큰 값), g = 흐르는 시간 */
  U.logoTitle = function (ctx, cx, yUchi, L, g, opt) {
    opt = opt || {}; var K = opt.k || 1;
    var ease = function (k) { return 1 + 3.4 * Math.pow(1 - k, 2); };
    var lean = Math.sin(g * .9) * .55 + .2;                              // 깊이 방향이 천천히 흔들린다
    var glintCycle = opt.loop ? (g % 6) : (L - 2.1);
    var gOn = glintCycle > 0 && glintCycle < 1.0;
    var gl = gOn ? (-1.2 + glintCycle * 2.4) : undefined;                // -1.2..1.2 → 글자 폭 배수
    var pulse = .5 + .5 * Math.sin(g * 3);
    // UCHI — 한 글자씩 내리꽂힌다
    U.logoLine(ctx, 'UCHI', cx, yUchi, 84 * K, 6 * K, function (i, n, px) {
      var k = U.clamp((L - (.45 + i * .2)) / .22, 0, 1); if (k <= 0) return null;
      var hit = Math.max(0, .3 - Math.abs(L - (.45 + i * .2 + .22)));
      return { a: k * 3, sc: ease(k), oy: -(1 - k) * 80 * K, depth: (4 + 17 * k) * K, lean: lean, ca: hit * 16 + (k >= 1 ? 0 : 1.5),
        glow: 'rgba(255,90,40,.9)', blur: 14 + 10 * pulse, glint: gl === undefined ? undefined : gl * 60 + (i - 1.5) * -34, tone: 'fire' };
    });
    // IN THE DARKNESS — 양옆에서 날아든다
    var s2 = 34 * K, len = 'IN THE DARKNESS'.length;
    U.logoLine(ctx, 'IN THE DARKNESS', cx, yUchi + 52 * K, s2, 3 * K, function (i, n, px) {
      var k = U.clamp((L - 1.5 - i * .045) / .25, 0, 1); if (k <= 0) return null;
      var from = (i % 2 ? 1 : -1) * 280 * Math.pow(1 - k, 2);
      return { a: k * 3, ox: from, oy: (1 - k) * 12 * K, sc: 1, depth: (3 + 8 * k) * K, lean: lean, ca: (1 - k) * 6,
        glow: 'rgba(170,60,230,.8)', blur: 8, glint: gl === undefined ? undefined : gl * 90 + (i - len / 2) * -14 * 0, tone: i < 6 ? 'gold' : 'ice' };
    });
  };
})();
