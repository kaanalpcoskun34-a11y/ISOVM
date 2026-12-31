/* Veritak OS 0.10 · efekt katmanı: arayüz sesleri (Web Audio), dokunma dalgası ve
   dokunma noktasını izleyen ortam ışığı. Ayarlar uygulamasındaki anahtarlarla çalışır. */
(function (V) {
  'use strict';
  V.fx = V.fx || {};

  /* ---------- ses ---------- */
  var ctx = null, master = null;
  var PROFILE = { balanced: { g: 1, f: 1 }, bass: { g: 1.3, f: 0.62 }, vocal: { g: 0.9, f: 1.3 } };

  // Ses bağlamı ilk dokunuşta açılır; tarayıcılar kullanıcı hareketi olmadan çalmaya izin vermez.
  function ensure() {
    if (ctx) return ctx;
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    try {
      ctx = new AC();
      master = ctx.createGain();
      master.connect(ctx.destination);
    } catch (e) { ctx = null; }
    return ctx;
  }

  // Basit zarflı bir ton: hücum (attack) kısa, sönüm (release) dur'a göre.
  function tone(freq, at, dur, type, amp) {
    var p = PROFILE[V.settings.sound] || PROFILE.balanced;
    var t = ctx.currentTime + at;
    var o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq * p.f, t);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(amp * p.g, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g);
    g.connect(master);
    o.start(t);
    o.stop(t + dur + 0.03);
  }

  var SFX = {
    tap: function () { tone(1500, 0, 0.03, 'triangle', 0.05); },
    chime: function () { tone(880, 0, 0.55, 'sine', 0.16); tone(1318, 0.13, 0.85, 'sine', 0.12); },
    warn: function () {
      tone(660, 0, 0.16, 'square', 0.06); tone(660, 0.22, 0.16, 'square', 0.06); tone(520, 0.44, 0.28, 'square', 0.06);
    },
    lock: function () { tone(1046, 0, 0.09, 'sine', 0.14); tone(698, 0.09, 0.16, 'sine', 0.12); },
    unlock: function () { tone(698, 0, 0.09, 'sine', 0.12); tone(1046, 0.09, 0.18, 'sine', 0.14); }
  };

  // name: ses adı. force: ayar kapalı olsa da çalar (ses testi için).
  V.fx.sfx = function (name, force) {
    var s = V.settings;
    if (!force) {
      if (name === 'tap' && !s.uiSounds) return;
      if (name !== 'tap' && !s.chime) return;
    }
    if (!(s.volume > 0) || !SFX[name]) return;
    if (!ensure()) return;
    if (ctx.state === 'suspended') ctx.resume();
    master.gain.value = V.clamp(s.volume / 100, 0, 1) * 0.8;
    SFX[name]();
  };

  document.addEventListener('pointerdown', ensure, { once: true });

  /* ---------- dokunma dalgası ve dokunma sesi ---------- */
  var RIPPLE_SEL = '.tile, .dock-item, .btn, .round, .qtile, .list-row, .sheet-app, .sw-card, .pin-key, ' +
    '.sb-brand, .sb-clock, .sb-batt, .poi, .note, .door-btn, .gear, .chip-btn, .seg button, .swatch, ' +
    '.switch, .sn-item, .prof, .key';

  document.addEventListener('pointerdown', function (e) {
    var t = e.target;
    if (!t || !t.closest) return;
    var el = t.closest(RIPPLE_SEL);
    if (!el || el.disabled || !el.isConnected) return;
    if (V.settings.uiSounds) V.fx.sfx('tap');
    if (!V.settings.ripple || !V.settings.animations) return;
    var r = el.getBoundingClientRect();
    var d = Math.max(r.width, r.height) * 1.25;
    var s = document.createElement('span');
    s.className = 'ripple';
    s.style.width = d + 'px';
    s.style.height = d + 'px';
    s.style.left = (e.clientX - r.left - d / 2) + 'px';
    s.style.top = (e.clientY - r.top - d / 2) + 'px';
    el.classList.add('rp-host');
    el.appendChild(s);
    setTimeout(function () { if (s.parentNode) s.parentNode.removeChild(s); }, 700);
  }, true);

  /* ---------- ortam ışığı: dokunulan noktayı izler ---------- */
  document.addEventListener('pointermove', function (e) {
    if (!V.settings.ambient) return;
    var b = document.body;
    b.style.setProperty('--lx', e.clientX + 'px');
    b.style.setProperty('--ly', e.clientY + 'px');
  }, { passive: true });
})(window.Veritak = window.Veritak || {});
