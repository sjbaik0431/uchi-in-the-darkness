/* touch.js — 모바일 터치 조작
   · 왼쪽: 가상 조이스틱(좌·우·위·아래), 오른쪽: 공격 · 강공격 · 점프 · 대시 · 가드 · 기술 버튼
   · 위쪽: 교대 · 마기 · 메뉴(일시정지)
   · 세로 화면이면 "가로로 돌려주세요" 안내. 터치 기기이거나 첫 터치가 들어오면 자동으로 나타난다.
   · 입력은 키보드와 같은 U.input 으로 합쳐 넣는다(따로 분기하지 않는다). */
(function () {
  if (typeof document === 'undefined' || !document.body) return;
  var In = U.input, held = {}, root = null, btns = [], tg = null;

  function press(a) { if (!held[a]) { held[a] = 1; if (!In.down[a]) In.pressed[a] = true; In.down[a] = true; } }
  function release(a) { if (held[a]) { held[a] = 0; In.down[a] = false; In.released[a] = true; } }

  function build() {
    if (root) return; root = document.createElement('div'); root.id = 'touchui';
    var css = document.createElement('style');
    css.textContent =
      '#touchui{position:fixed;inset:0;pointer-events:none;z-index:6;user-select:none;-webkit-user-select:none;touch-action:none}' +
      '#touchui *{touch-action:none;-webkit-tap-highlight-color:transparent}' +
      '#tstick{position:absolute;left:max(18px,env(safe-area-inset-left));bottom:max(18px,env(safe-area-inset-bottom));width:132px;height:132px;border-radius:50%;' +
      'background:rgba(120,140,210,.14);border:2px solid rgba(160,180,255,.35);pointer-events:auto}' +
      '#tknob{position:absolute;left:41px;top:41px;width:50px;height:50px;border-radius:50%;background:rgba(190,205,255,.5);border:2px solid rgba(230,238,255,.7)}' +
      '.tb{position:absolute;width:58px;height:58px;border-radius:50%;background:rgba(40,50,100,.45);border:2px solid rgba(160,180,255,.55);' +
      'color:#e8ecff;font:700 13px "Malgun Gothic",sans-serif;display:flex;align-items:center;justify-content:center;pointer-events:auto}' +
      '.tb.on{background:rgba(120,150,255,.65)}' +
      '.tb.s{width:42px;height:34px;border-radius:10px;font-size:11px}' +
      '#trot{position:fixed;inset:0;display:none;align-items:center;justify-content:center;background:rgba(8,6,16,.94);color:#e8ecff;' +
      'font:700 16px "Malgun Gothic",sans-serif;z-index:20;text-align:center;line-height:1.7;pointer-events:none}' +
      '@media (orientation:portrait){#trot.show{display:flex}}';
    document.head.appendChild(css);

    var stick = el('div', 'tstick'); var knob = el('div', 'tknob'); stick.appendChild(knob); root.appendChild(stick);
    var sid = null, cx = 0, cy = 0;
    function sMove(e) {
      var dx = e.clientX - cx, dy = e.clientY - cy, d = Math.min(46, Math.hypot(dx, dy)), a = Math.atan2(dy, dx);
      var kx = Math.cos(a) * d, ky = Math.sin(a) * d;
      knob.style.transform = 'translate(' + kx + 'px,' + ky + 'px)';
      (kx < -16 ? press : release)('left'); (kx > 16 ? press : release)('right');
      (ky < -22 ? press : release)('up'); (ky > 22 ? press : release)('down');
    }
    function sEnd() { sid = null; knob.style.transform = ''; ['left', 'right', 'up', 'down'].forEach(release); }
    stick.addEventListener('pointerdown', function (e) {
      if (sid !== null) return; sid = e.pointerId; stick.setPointerCapture(e.pointerId);
      var r = stick.getBoundingClientRect(); cx = r.left + r.width / 2; cy = r.top + r.height / 2; sMove(e); e.preventDefault();
    });
    stick.addEventListener('pointermove', function (e) { if (e.pointerId === sid) sMove(e); });
    stick.addEventListener('pointerup', function (e) { if (e.pointerId === sid) sEnd(); });
    stick.addEventListener('pointercancel', sEnd);

    // [라벨, 동작, 오른쪽 px, 아래 px, 작은 버튼 여부]
    [['공격', 'atk', 96, 38], ['강', 'heavy', 24, 74], ['점프', 'jump', 24, 8],
     ['S기술', 'qi', 168, 78], ['대시', 'dash', 168, 22], ['가드', 'guard', 100, 112], ['기술', 'skill', 30, 144],
     ['회복', 'use', 236, 50], ['시점', 'view', 200, 0, 1], ['교대', 'swap', 150, 0, 1], ['마기', 'magi', 100, 0, 1], ['확인', 'confirm', 50, 0, 1], ['메뉴', 'menu', 0, 0, 1]
    ].forEach(function (b) {
      var n = el('div', ''); n.className = 'tb' + (b[4] ? ' s' : ''); n.textContent = b[0];
      if (b[4]) { n.style.top = 'max(8px,env(safe-area-inset-top))'; n.style.right = (b[2] + 8) + 'px'; }
      else { n.style.right = 'max(' + b[2] + 'px,env(safe-area-inset-right))'; n.style.bottom = 'max(' + (b[3] + 18) + 'px,env(safe-area-inset-bottom))'; }
      btns.push({ n: n, a: b[1], l: b[0], s: b[4], r: n.style.right, b: n.style.bottom });
      var pid = null;
      n.addEventListener('pointerdown', function (e) { pid = e.pointerId; n.setPointerCapture(e.pointerId); n.classList.add('on'); press(b[1]); e.preventDefault(); });
      function up(e) { if (pid !== null && e.pointerId !== pid) return; pid = null; n.classList.remove('on'); release(b[1]); }
      n.addEventListener('pointerup', up); n.addEventListener('pointercancel', up);
      root.appendChild(n);
    });
    document.body.appendChild(root); root.insertBefore(css, root.firstChild);
    tg = el('div', ''); tg.className = 'tb s tg'; tg.style.top = 'max(8px,env(safe-area-inset-top))'; tg.style.right = '258px';
    tg.addEventListener('pointerdown', function (e) { U.setEasy(!U.easy); e.preventDefault(); }); root.appendChild(tg);
    U.isTouch = true; U.touchLayout();
    var rot = el('div', 'trot'); rot.innerHTML = '📱 가로 화면으로 돌려주세요<br><span style="font-size:12px;font-weight:400;color:#9aa4d0">우치 인 더 다크니스는 가로 화면에서 플레이합니다</span>';
    rot.className = 'show'; document.body.appendChild(rot);
    // 첫 터치 후에는 세로 안내를 닫지 않고 방향이 바뀌면 자동으로 사라지게 둔다(CSS 미디어 쿼리)
    // 화면(캔버스) 탭 = 확인 — 대사·메뉴를 넘길 때
    var cv = document.getElementById('cv');
    if (cv) cv.addEventListener('pointerdown', function (e) { if (e.pointerType !== 'mouse') { press('confirm'); setTimeout(function () { release('confirm'); }, 60); } });
  }
  function el(t, id) { var n = document.createElement(t); if (id) n.id = id; return n; }

  /* 쉬운 조작 = 큰 버튼 넷(공격·점프·기술·피하기), 전체 조작 = 모든 버튼 */
  var EASY = { atk: [96, 26, 84], jump: [10, 60, 70], qi: [106, 122, 66], dash: [194, 30, 60] };
  U.touchLayout = function () {
    if (tg) tg.textContent = U.easy ? '쉬움' : '전체';
    btns.forEach(function (q) {
      var e = EASY[q.a], st = q.n.style;
      if (q.s) { st.display = U.easy && q.a === 'magi' ? 'none' : ''; return; }
      st.display = U.easy && !e ? 'none' : '';
      if (U.easy && e) {
        st.width = st.height = e[2] + 'px'; st.fontSize = '16px';
        st.right = 'max(' + e[0] + 'px,env(safe-area-inset-right))'; st.bottom = 'max(' + e[1] + 'px,env(safe-area-inset-bottom))';
        q.n.textContent = { qi: '기술', dash: '피하기' }[q.a] || q.l;
      } else { st.width = st.height = st.fontSize = ''; st.right = q.r; st.bottom = q.b; q.n.textContent = q.l; }
    });
  };
  U.touchOn = function () { try { build(); } catch (e) {} };
  var coarse = false;
  try { coarse = (matchMedia && matchMedia('(pointer: coarse)').matches) || 'ontouchstart' in window; } catch (e) {}
  if (coarse) U.touchOn();
  else addEventListener('touchstart', function once() { removeEventListener('touchstart', once); U.touchOn(); }, { passive: true });
})();
