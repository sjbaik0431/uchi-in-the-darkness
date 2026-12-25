/* narrate.js — 미션 클리어 화면 낭독
   · 장 클리어 보상 화면의 제목과 한 줄 소감을 내레이터 목소리(ElevenLabs Victor, 클론 보이스 아님)로 읽어 준다.
   · 오디오가 없거나 재생이 안 되면 브라우저 음성(speechSynthesis)으로 대신 읽는다.
   · [N] 키로 낭독 켜기/끄기(저장). 확인 키로 화면을 닫으면 낭독도 멈춘다. */
(function () {
  var KEY = 'uchi_narr_v1';
  try { U.narrOn = localStorage.getItem(KEY) !== '0'; } catch (e) { U.narrOn = true; }
  var G = U.Game.prototype, loaded = {};

  function say(g, ui) {
    var ch = g.save.chapter, A = U.audio, r = ui.r, key = 'c' + ch;
    function fallback() {
      try {
        if (typeof speechSynthesis === 'undefined' || typeof SpeechSynthesisUtterance === 'undefined') return;
        var u = new SpeechSynthesisUtterance(r.title + '. ' + r.note);
        u.lang = 'ko-KR'; u.rate = .85; u.pitch = .7; speechSynthesis.cancel(); speechSynthesis.speak(u);
        ui.tts = true;
      } catch (e) {}
    }
    if (loaded[key] === 'ok') { if (!A.playNarr(key, 1.7)) fallback(); return; }
    var b64 = U.NARR_CLEAR && U.NARR_CLEAR[ch];
    if (!b64 || !A.ready) { fallback(); return; }
    A.loadNarr(key, b64, function (ok) {
      loaded[key] = ok ? 'ok' : 'no';
      if (g.rewardUI !== ui) return;               // 그 사이 화면을 닫았다면 재생하지 않는다
      if (!(ok && A.playNarr(key, 1.7))) fallback();
    });
  }
  U.stopClearNarr = function () {
    try { U.audio.stopNarr(); } catch (e) {}
    try { if (typeof speechSynthesis !== 'undefined') speechSynthesis.cancel(); } catch (e) {}
  };

  var upd = G.updateReward;
  G.updateReward = function (dt) {
    var ui = this.rewardUI;
    if (ui && U.narrOn && !ui.narrStarted && ui.t > .9) { ui.narrStarted = 1; say(this, ui); }
    var r = upd.apply(this, arguments);
    if (!this.rewardUI) U.stopClearNarr();         // 닫힘 → 낭독 중지
    return r;
  };

  var drw = G.drawReward;
  G.drawReward = function (ctx) {
    var r = drw.apply(this, arguments), ui = this.rewardUI;
    if (ui) {
      ctx.save(); ctx.font = '7px "Malgun Gothic"'; ctx.textAlign = 'right';
      ctx.fillStyle = 'rgba(200,190,210,.7)';
      ctx.fillText('[N] 낭독 ' + (U.narrOn ? '켬' : '끔'), U.W - 6, U.H - 6);
      ctx.restore();
    }
    return r;
  };

  if (typeof addEventListener === 'function') {
    addEventListener('keydown', function (e) {
      if (e.code !== 'KeyN' || !(U.scene instanceof U.Game)) return;
      U.narrOn = !U.narrOn;
      try { localStorage.setItem(KEY, U.narrOn ? '1' : '0'); } catch (x) {}
      if (!U.narrOn) U.stopClearNarr();
      else if (U.scene.rewardUI) { U.scene.rewardUI.narrStarted = 1; say(U.scene, U.scene.rewardUI); }
    });
  }
})();
