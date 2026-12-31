/* Veritak OS 0.10 · çekirdek: ayarlar, olay yolu, pencere yöneticisi, kilit,
   bildirimler, kontrol merkezi, açılış ekranı ve ana döngü. */
(function (V) {
  'use strict';

  V.VERSION = '0.10';
  V.BUILD = 10;

  /* ---------- yardımcılar ---------- */
  V.$ = function (s, r) { return (r || document).querySelector(s); };
  V.$$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  V.clamp = function (v, a, b) { return Math.min(b, Math.max(a, v)); };
  V.rnd = function (a, b) { return a + Math.random() * (b - a); };
  V.pad = function (n) { return (n < 10 ? '0' : '') + n; };
  V.fmt = function (n, d) { return Number(n).toFixed(d || 0).replace('.', ','); };
  V.grp = function (n) { return String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, '.'); };
  V.esc = function (s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  };
  V.uid = function () { return Date.now().toString(36) + Math.random().toString(36).slice(2, 7); };
  V.clone = function (o) { return JSON.parse(JSON.stringify(o)); };
  V.hex2rgb = function (h) {
    var n = parseInt(String(h).slice(1), 16);
    return ((n >> 16) & 255) + ',' + ((n >> 8) & 255) + ',' + (n & 255);
  };
  V.hhmm = function (d) { d = d || new Date(); return V.pad(d.getHours()) + ':' + V.pad(d.getMinutes()); };
  V.DAYS = ['Pazar', 'Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi'];
  V.DAYS_S = ['Paz', 'Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt'];
  V.MONTHS = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];
  V.clockStr = function () {
    var d = new Date(), h = d.getHours();
    if (V.settings.clock24) return V.hhmm(d);
    return (h % 12 || 12) + ':' + V.pad(d.getMinutes()) + (h < 12 ? ' ÖÖ' : ' ÖS');
  };
  V.dateStr = function () {
    var d = new Date();
    return d.getDate() + ' ' + V.MONTHS[d.getMonth()] + ' ' + V.DAYS[d.getDay()];
  };

  /* ---------- birim yardımcıları (simülasyon değerleri km ve km/s tutulur) ---------- */
  var KM_MIL = 0.621371;
  V.isMil = function () { return V.settings.unit === 'mil'; };
  V.distNum = function (km) { return V.isMil() ? km * KM_MIL : km; };
  V.distU = function () { return V.isMil() ? 'mil' : 'km'; };
  V.dist = function (km, d) { return V.fmt(V.distNum(km), d == null ? 1 : d) + ' ' + V.distU(); };
  V.speedNum = function (kmh) { return V.isMil() ? kmh * KM_MIL : kmh; };
  V.speedU = function () { return V.isMil() ? 'mph' : 'km/s'; };

  /* ---------- olay yolu ---------- */
  var bus = {};
  V.on = function (ev, fn) { (bus[ev] = bus[ev] || []).push(fn); return function () { V.off(ev, fn); }; };
  V.off = function (ev, fn) { if (bus[ev]) bus[ev] = bus[ev].filter(function (f) { return f !== fn; }); };
  V.emit = function (ev, data) {
    (bus[ev] || []).slice().forEach(function (f) {
      try { f(data); } catch (e) { console.error('[olay ' + ev + ']', e); }
    });
  };

  /* ---------- depolama ---------- */
  V.load = function (k, d) {
    try { var r = localStorage.getItem('veritak.' + k); return r === null ? d : JSON.parse(r); } catch (e) { return d; }
  };
  V.save = function (k, v) {
    try { localStorage.setItem('veritak.' + k, JSON.stringify(v)); } catch (e) { /* depolama dolu */ }
  };
  V.wipe = function () {
    try {
      Object.keys(localStorage).forEach(function (k) { if (k.indexOf('veritak.') === 0) localStorage.removeItem(k); });
    } catch (e) { /* yoksay */ }
  };

  /* ---------- ayarlar ---------- */
  var DEF = {
    theme: 'dark', accent: '#36d6ff', wallpaper: 0, textScale: 1, animations: true,
    nightMode: false, nightAuto: false, brightness: 90, volume: 45, sound: 'balanced', chime: true, uiSounds: false,
    clock24: true, unit: 'km', autoLockMin: 5, pin: '', screensaver: false, radius: 1,
    driveMode: 'standard', regen: 2, laneAssist: true, speedWarn: true, speedLimitWarn: 120, traffic: true,
    autoPark: false, followDist: 3,
    wifi: true, wifiNet: 'Veritak-Hotspot', bt: true,
    devices: [{ n: 'Telefonum', on: true }, { n: 'Kulaklık', on: false }, { n: 'Akıllı saat', on: false }],
    profile: 'kaan',
    profiles: {
      kaan: { name: 'Kaan', color: '#36d6ff', seat: 2, temp: 21.5, mode: 'Oto' },
      ayse: { name: 'Ayşe', color: '#ff7ab6', seat: 1, temp: 22.5, mode: 'Oto' },
      misafir: { name: 'Misafir', color: '#ffb938', seat: 0, temp: 21, mode: 'Kafa' }
    },
    scheduledCharge: false, scheduledAt: '23:00', offPeak: true, chargeLimit: 80,
    // Ana ekran tepsisi ve görsel efektler
    dockPos: 'alt', dockApps: null, dockOff: [], dockDot: true,
    curve: 'yumusak', shadows: 2, glow: true, gloss: true, glass: true, ambient: true, ripple: true, tween: true
  };
  V.DEFAULT_SETTINGS = DEF;
  V.settings = Object.assign(V.clone(DEF), V.load('settings', {}));

  V.setSetting = function (k, v) {
    V.settings[k] = v;
    V.save('settings', V.settings);
    V.applySettings();
    V.emit('settings', k);
  };
  V.profile = function () { return V.settings.profiles[V.settings.profile] || V.settings.profiles.kaan; };

  V.applySettings = function () {
    var s = V.settings, de = document.documentElement, b = document.body;
    b.setAttribute('data-theme', s.nightMode ? 'night' : s.theme);
    b.setAttribute('data-wall', String(s.wallpaper));
    b.setAttribute('data-curve', s.curve);
    b.setAttribute('data-shadow', String(s.shadows));
    b.classList.toggle('no-anim', !s.animations);
    b.classList.toggle('fx-glow', !!s.glow);
    b.classList.toggle('fx-gloss', !!s.gloss);
    b.classList.toggle('fx-noglass', !s.glass);
    b.classList.toggle('fx-noambient', !s.ambient);
    b.classList.toggle('fx-noripple', !s.ripple);
    de.style.setProperty('--accent', s.accent);
    de.style.setProperty('--accent-rgb', V.hex2rgb(s.accent));
    de.style.setProperty('--ts', String(s.textScale));
    de.style.setProperty('--rs', String(s.radius));
    var dim = V.$('#dim');
    if (dim) dim.style.opacity = String(((100 - s.brightness) / 100) * 0.8);
  };

  /* ---------- sayısal yumuşatma (data-num + data-fmt) ---------- */
  V.FMT = {
    int: function (x) { return String(Math.round(x)); },
    pct: function (x) { return Math.round(x) + '%'; },
    spd: function (x) { return String(Math.round(V.speedNum(x))); },
    d1: function (x) { return V.fmt(x, 1); }
  };
  var tweening = [], tweenOn = false;
  function paintNum(el) {
    var st = el._tw;
    if (!st) return;
    var t = (V.FMT[st.fmt] || V.FMT.int)(st.cur);
    if (el.textContent !== t) el.textContent = t;
  }
  function tweenFrame() {
    tweenOn = false;
    tweening = tweening.filter(function (el) {
      var st = el._tw;
      if (!st || !el.isConnected) return false;
      var d = st.to - st.cur;
      st.cur = Math.abs(d) < 0.05 ? st.to : st.cur + d * 0.18;
      paintNum(el);
      return st.cur !== st.to;
    });
    if (tweening.length) { tweenOn = true; requestAnimationFrame(tweenFrame); }
  }
  V.tweenSet = function (el, to) {
    var fmt = el.getAttribute('data-fmt') || 'int';
    var st = el._tw;
    if (!st || !V.settings.tween || !V.settings.animations) {
      el._tw = { cur: to, to: to, fmt: fmt };
      paintNum(el);
      return;
    }
    st.to = to;
    st.fmt = fmt;
    if (st.cur !== to && tweening.indexOf(el) < 0) tweening.push(el);
    if (!tweenOn && tweening.length) { tweenOn = true; requestAnimationFrame(tweenFrame); }
  };

  /* ---------- bağlama (data-bind / data-var / data-on / data-show) ---------- */
  V.binders = {};
  V.binders.clock = V.clockStr;
  V.binders.date = V.dateStr;
  V.binders.wifi = function () { return V.settings.wifi; };
  V.binders.bt = function () { return V.settings.bt; };
  V.binders.profName = function () { return V.profile().name; };
  V.binders.profInit = function () { return V.profile().name.charAt(0); };

  V.bindAll = function (root) {
    var B = V.binders, r = root || document;
    V.$$('[data-bind]', r).forEach(function (el) {
      var f = B[el.getAttribute('data-bind')];
      if (!f) return;
      var v = f(), t = (v === undefined || v === null) ? '' : String(v);
      if (el.textContent !== t) el.textContent = t;
    });
    V.$$('[data-num]', r).forEach(function (el) {
      var f = B[el.getAttribute('data-num')];
      if (f) V.tweenSet(el, Number(f()) || 0);
    });
    V.$$('[data-var]', r).forEach(function (el) {
      var f = B[el.getAttribute('data-var')];
      if (f) el.style.setProperty('--v', f());
    });
    V.$$('[data-on]', r).forEach(function (el) {
      var k = el.getAttribute('data-on'), neg = k.charAt(0) === '!';
      if (neg) k = k.slice(1);
      var f = B[k]; if (!f) return;
      var on = !!f(); if (neg) on = !on;
      el.classList.toggle('on', on);
    });
    V.$$('[data-show]', r).forEach(function (el) {
      var k = el.getAttribute('data-show'), neg = k.charAt(0) === '!';
      if (neg) k = k.slice(1);
      var f = B[k]; if (!f) return;
      var on = !!f(); if (neg) on = !on;
      el.classList.toggle('hidden', !on);
    });
  };

  /* ---------- bildirimler ve tost ---------- */
  V.notes = V.load('notes', []);
  V.notify = function (title, body, o) {
    o = o || {};
    var n = { id: V.uid(), title: title, body: body || '', app: o.app || 'Sistem', icon: o.icon || 'bell', t: Date.now(), sfx: o.sfx };
    V.notes.unshift(n);
    if (V.notes.length > 40) V.notes.length = 40;
    V.save('notes', V.notes);
    V.emit('notes');
    if (!o.silent) V.toast(n);
    return n;
  };
  V.clearNotes = function () { V.notes = []; V.save('notes', V.notes); V.emit('notes'); };
  V.toast = function (n) {
    var host = V.$('#toasts');
    if (!host) return;
    var el = document.createElement('div');
    el.className = 'toast';
    el.innerHTML = V.icon(n.icon || 'bell') + '<div><b>' + V.esc(n.title) + '</b><span>' + V.esc(n.body || '') + '</span></div>';
    host.appendChild(el);
    if (V.fx) V.fx.sfx(n.sfx || 'chime');
    while (host.children.length > 3) host.removeChild(host.firstChild);
    setTimeout(function () {
      el.classList.add('out');
      setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, 350);
    }, 4200);
  };

  /* ---------- uygulama kaydı ve pencere yöneticisi ---------- */
  V.apps = {};
  V.order = [];
  V.cur = null;
  V.stack = [];
  V.recents = V.load('recents', []);
  V.registerApp = function (d) { V.apps[d.id] = d; V.order.push(d.id); };
  V.setTitle = function (t) { var el = V.$('#sbTitle'); if (el) el.textContent = t; };

  V.head = function (title, sub, extra) {
    return '<header class="app-head"><div class="app-title"><h1>' + title + '</h1>' +
      (sub ? '<p>' + sub + '</p>' : '') + '</div><div class="app-actions">' + (extra || '') + '</div></header>';
  };

  function makeCtx(id, root) {
    var cleanups = [];
    return {
      id: id,
      el: root,
      tick: function (fn) { return V.on('tick', fn); },
      on: function (ev, fn) { var off = V.on(ev, fn); cleanups.push(off); return off; },
      addCleanup: function (fn) { cleanups.push(fn); },
      dispose: function () { cleanups.forEach(function (f) { try { f(); } catch (e) { /* yoksay */ } }); cleanups = []; }
    };
  }

  V.teardown = function () {
    if (!V.cur) return;
    var c = V.cur;
    V.cur = null;
    try { if (c.d.unmount) c.d.unmount(c.root, c.ctx); } catch (e) { console.error(e); }
    c.ctx.dispose();
  };

  function touchRecent(id) {
    V.recents = V.recents.filter(function (x) { return x !== id; });
    V.recents.unshift(id);
    if (V.recents.length > 8) V.recents.length = 8;
    V.save('recents', V.recents);
  }

  V.open = function (id, params) {
    var d = V.apps[id];
    if (!d) return;
    V.closeOverlays();
    if (V.cur) {
      if (V.cur.id !== id) V.stack.push(V.cur.id);
      V.teardown();
    }
    var host = V.$('#appHost');
    var root = document.createElement('section');
    root.className = 'app app-' + id;
    host.innerHTML = '';
    host.appendChild(root);
    host.classList.remove('hidden');
    V.$('#home').classList.add('hidden');
    var ctx = makeCtx(id, root);
    V.cur = { id: id, d: d, ctx: ctx, root: root };
    V.setTitle(d.name);
    touchRecent(id);
    try { d.mount(root, ctx, params || {}); }
    catch (e) { console.error(e); root.innerHTML = '<div class="empty">Uygulama açılamadı: ' + V.esc(e.message) + '</div>'; }
    V.bindAll(root);
    V.emit('app', id);
  };

  V.home = function () {
    V.closeOverlays();
    V.teardown();
    V.stack = [];
    var host = V.$('#appHost');
    host.classList.add('hidden');
    host.innerHTML = '';
    V.$('#home').classList.remove('hidden');
    V.setTitle('Ana ekran');
    V.emit('home');
  };

  V.back = function () {
    if (V.overlayOpen()) { V.closeOverlays(); return; }
    if (V.cur && V.cur.d.onBack && V.cur.d.onBack(V.cur.root, V.cur.ctx)) return;
    if (V.stack.length) {
      var prev = V.stack.pop();
      V.teardown();
      V.open(prev);
    } else {
      V.home();
    }
  };

  /* ---------- kontrol merkezi (çekmece) ---------- */
  var QUICK = [
    { k: 'wifi', n: 'Wi‑Fi', i: 'wifi', on: function () { return V.settings.wifi; }, t: function () { V.setSetting('wifi', !V.settings.wifi); } },
    { k: 'bt', n: 'Bluetooth', i: 'bt', on: function () { return V.settings.bt; }, t: function () { V.setSetting('bt', !V.settings.bt); } },
    { k: 'night', n: 'Gece modu', i: 'moon', on: function () { return V.settings.nightMode; }, t: function () { V.setSetting('nightMode', !V.settings.nightMode); } },
    { k: 'sentry', n: 'Sentry', i: 'shield', on: function () { return V.car.sentry; }, t: function () { V.car.setSentry(!V.car.sentry); } },
    { k: 'lock', n: 'Araç kilidi', i: 'lock', on: function () { return V.car.locked; }, t: function () { V.car.setLock(!V.car.locked); } },
    { k: 'hvac', n: 'Klima', i: 'climate', on: function () { return V.car.hvac.on; }, t: function () { V.car.setHvac('on', !V.car.hvac.on); } },
    { k: 'saver', n: 'Ekran koruyucu', i: 'layers', on: function () { return V.settings.screensaver; }, t: function () { V.setSetting('screensaver', !V.settings.screensaver); } },
    { k: 'chime', n: 'Uyarı sesi', i: 'volume', on: function () { return V.settings.chime; }, t: function () { V.setSetting('chime', !V.settings.chime); } }
  ];

  function renderDrawer() {
    var s = V.settings;
    var tiles = QUICK.map(function (t) {
      var on = !!t.on();
      return '<button class="qtile' + (on ? ' on' : '') + '" data-q="' + t.k + '"><span class="qico">' + V.icon(t.i) +
        '</span><b>' + t.n + '</b><small>' + (on ? 'Açık' : 'Kapalı') + '</small></button>';
    }).join('');
    var notes = V.notes.length ? V.notes.slice(0, 14).map(function (n) {
      return '<div class="note"><span class="note-ico">' + V.icon(n.icon) + '</span><div><b>' + V.esc(n.title) +
        '</b><span>' + V.esc(n.body) + '</span></div><small>' + V.hhmm(new Date(n.t)) + '</small></div>';
    }).join('') : '<div class="empty">Yeni bildirim yok</div>';
    V.$('#drawerBody').innerHTML =
      '<div class="qgrid">' + tiles + '</div>' +
      '<div class="sliders">' +
        '<label>' + V.icon('sun') + '<span>Parlaklık</span><input type="range" min="20" max="100" data-slide="brightness" value="' + s.brightness + '"><b>' + s.brightness + '%</b></label>' +
        '<label>' + V.icon('volume') + '<span>Ses</span><input type="range" min="0" max="100" data-slide="volume" value="' + s.volume + '"><b>' + s.volume + '</b></label>' +
      '</div>' +
      '<div class="notes-head"><h4>Bildirimler</h4><button class="btn ghost sm" data-clear>Temizle</button></div>' +
      '<div class="notes">' + notes + '</div>';
  }

  V.openDrawer = function () {
    V.closeOverlays();
    renderDrawer();
    V.$('#drawer').classList.add('open');
  };
  V.closeDrawer = function () { V.$('#drawer').classList.remove('open'); };

  V.showSwitcher = function () {
    V.closeOverlays();
    var list = V.recents.filter(function (id) { return !!V.apps[id]; });
    V.$('#switcher').innerHTML =
      '<div class="sw-head"><h2>Son uygulamalar</h2><div class="app-actions">' +
      '<button class="btn ghost" data-act="closeSwitch">Kapat</button>' +
      '<button class="btn" data-act="closeAll">Tümünü kapat</button></div></div>' +
      '<div class="sw-grid">' + (list.length ? list.map(function (id) {
        var d = V.apps[id];
        return '<button class="sw-card" data-open="' + id + '"><div class="sw-thumb" style="--c:' + d.color + '">' +
          V.icon(d.icon) + '</div><span>' + d.name + '</span></button>';
      }).join('') : '<div class="empty">Açık uygulama yok</div>') + '</div>';
    V.$('#switcher').classList.remove('hidden');
  };

  V.showApps = function () {
    V.closeOverlays();
    V.$('#sheetGrid').innerHTML = V.order.map(function (id) {
      var d = V.apps[id];
      return '<button class="sheet-app" data-open="' + id + '"><span class="dock-ico" style="--c:' + d.color + '">' +
        V.icon(d.icon) + '</span><span>' + d.name + '</span></button>';
    }).join('');
    V.$('#sheet').classList.remove('hidden');
  };

  V.closeOverlays = function () {
    V.closeDrawer();
    V.$('#switcher').classList.add('hidden');
    V.$('#sheet').classList.add('hidden');
  };
  V.overlayOpen = function () {
    return V.$('#drawer').classList.contains('open') ||
      !V.$('#switcher').classList.contains('hidden') || !V.$('#sheet').classList.contains('hidden');
  };

  V.acts = {
    home: function () { V.home(); },
    back: function () { V.back(); },
    drawer: function () { V.openDrawer(); },
    closeDrawer: function () { V.closeDrawer(); },
    switch: function () { V.showSwitcher(); },
    closeSwitch: function () { V.closeOverlays(); },
    apps: function () { V.showApps(); },
    closeSheet: function () { V.closeOverlays(); },
    closeAll: function () { V.recents = []; V.save('recents', V.recents); V.stack = []; V.teardown(); V.home(); V.closeOverlays(); }
  };

  document.addEventListener('click', function (e) {
    var t = e.target;
    if (!t || !t.closest) return;
    var o = t.closest('[data-open]');
    if (o) { V.open(o.getAttribute('data-open')); return; }
    var a = t.closest('[data-act]');
    if (a && V.acts[a.getAttribute('data-act')]) V.acts[a.getAttribute('data-act')](a, e);
  });

  /* ---------- ekran kilidi ---------- */
  V.locked = false;
  var knobX = 0, dragging = false, dragStart = 0, pinBuf = '';

  function sliderMax() {
    var t = V.$('#lockSlider'), k = V.$('#lockKnob');
    return Math.max(10, t.clientWidth - k.offsetWidth - 12);
  }
  function setKnob(x, anim) {
    var k = V.$('#lockKnob'), t = V.$('#lockSlider'), m = sliderMax();
    knobX = x;
    k.style.transition = anim ? 'transform .3s cubic-bezier(.2,.8,.2,1)' : 'none';
    k.style.transform = 'translateX(' + x + 'px)';
    t.style.setProperty('--p', String(x / m));
  }
  function paintPin() {
    var n = (V.settings.pin || '').length || 4;
    var h = '';
    for (var i = 0; i < n; i++) h += '<i class="' + (i < pinBuf.length ? 'on' : '') + '"></i>';
    V.$('#pinDots').innerHTML = h;
  }
  function showPin() {
    V.$('#lockSlider').classList.add('hidden');
    V.$('#lockPin').classList.remove('hidden');
    pinBuf = '';
    paintPin();
  }
  function resetLockUi() {
    V.$('#lockSlider').classList.remove('hidden');
    V.$('#lockPin').classList.add('hidden');
    pinBuf = '';
    setKnob(0, false);
  }
  function onSlid() {
    if (V.settings.pin) { showPin(); setKnob(0, false); }
    else V.unlock();
  }
  function buildPad() {
    var keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', '<'];
    V.$('#pinPad').innerHTML = keys.map(function (k) {
      if (!k) return '<span class="pin-gap"></span>';
      return '<button class="pin-key" data-pin="' + k + '">' + (k === '<' ? V.icon('back') : k) + '</button>';
    }).join('');
    V.$('#pinPad').addEventListener('click', function (e) {
      var b = e.target.closest('[data-pin]');
      if (!b) return;
      var k = b.getAttribute('data-pin');
      if (k === '<') pinBuf = pinBuf.slice(0, -1);
      else if (pinBuf.length < 8) pinBuf += k;
      paintPin();
      var need = V.settings.pin || '';
      if (need && pinBuf.length >= need.length) {
        if (pinBuf === need) V.unlock();
        else {
          var dots = V.$('#pinDots');
          dots.classList.remove('shake'); void dots.offsetWidth; dots.classList.add('shake');
          pinBuf = ''; paintPin();
        }
      }
    });
  }
  function bindLockSlider() {
    var k = V.$('#lockKnob');
    k.addEventListener('pointerdown', function (e) {
      dragging = true;
      dragStart = e.clientX - knobX;
      try { k.setPointerCapture(e.pointerId); } catch (err) { /* yoksay */ }
      setKnob(knobX, false);
    });
    k.addEventListener('pointermove', function (e) {
      if (!dragging) return;
      setKnob(V.clamp(e.clientX - dragStart, 0, sliderMax()), false);
    });
    function end() {
      if (!dragging) return;
      dragging = false;
      if (knobX >= sliderMax() * 0.9) { setKnob(sliderMax(), true); setTimeout(onSlid, 160); }
      else setKnob(0, true);
    }
    k.addEventListener('pointerup', end);
    k.addEventListener('pointercancel', end);
  }

  V.lock = function () {
    if (V.locked) return;
    V.locked = true;
    V.closeOverlays();
    V.$('#lock').classList.remove('hidden', 'leaving');
    resetLockUi();
  };
  V.unlock = function () {
    if (!V.locked) return;
    V.locked = false;
    V.lastAct = Date.now();
    if (V.fx) V.fx.sfx('unlock');
    var el = V.$('#lock');
    el.classList.add('leaving');
    setTimeout(function () { el.classList.add('hidden'); el.classList.remove('leaving'); }, 420);
    V.emit('unlock');
  };

  /* ---------- açılış ---------- */
  V.boot = function () {
    var logs = [
      'Veritak çekirdeği 5.10-vt yükleniyor',
      'Donanım: sürücü ekranı 1280×720 · 60 Hz',
      'CAN-bus ağı bağlandı (500 kbps)',
      'Batarya yönetimi: %' + Math.round(V.car.soc) + ' · sağlık %98',
      'Radar ve 360° kamera modülleri hazır',
      'Dokunmatik sürücü servisi başlatıldı',
      'Profil yükleniyor: ' + V.profile().name,
      'Veritak OS ' + V.VERSION + ' (derleme ' + V.BUILD + ') hazır'
    ];
    var i = 0, done = false, timer;
    var host = V.$('#bootLog'), bar = V.$('#bootBar'), boot = V.$('#boot');
    function finish() {
      if (done) return;
      done = true;
      clearInterval(timer);
      boot.classList.add('gone');
      setTimeout(function () { V.lock(); }, 450);
    }
    timer = setInterval(function () {
      if (i < logs.length) {
        host.insertAdjacentHTML('beforeend', '<div><span>TAMAM</span> ' + V.esc(logs[i]) + '</div>');
        host.scrollTop = host.scrollHeight;
        i++;
        bar.style.width = Math.round(i / logs.length * 100) + '%';
      } else finish();
    }, 230);
    boot.addEventListener('click', finish);
  };

  /* ---------- ana döngü ---------- */
  V.lastAct = Date.now();
  V.lastSave = Date.now();
  V.saveCar = function () { V.save('car', V.car); V.lastSave = Date.now(); };

  ['pointerdown', 'keydown', 'wheel'].forEach(function (ev) {
    document.addEventListener(ev, function () { V.lastAct = Date.now(); }, true);
  });

  function loop() {
    V.emit('step', 0.5);
    V.emit('tick');
    V.bindAll();
    var idle = (Date.now() - V.lastAct) / 1000;
    var parked = V.car.speed < 1;
    if (!V.locked && V.settings.autoLockMin > 0 && parked && !V.car.charge.charging &&
        idle > V.settings.autoLockMin * 60) V.lock();
    var saver = V.$('#saver');
    if (saver) saver.classList.toggle('hidden', !(V.settings.screensaver && parked && !V.locked && idle > 150));
    if (V.settings.nightAuto) {
      // Gece otomatiği: yalnızca 20:00 ve 07:00 geçişlerinde uygulanır, böylece elle seçim ezilmez.
      var h = new Date().getHours(), nightNow = h >= 20 || h < 7;
      if (V.lastNightAuto !== nightNow) {
        V.lastNightAuto = nightNow;
        V.setSetting('nightMode', nightNow);
      }
    }
    if (Date.now() - V.lastSave > 10000) V.saveCar();
  }

  V.init = function () {
    V.applySettings();
    if (V.renderDock) V.renderDock();
    V.setTitle('Ana ekran');
    buildPad();
    bindLockSlider();
    V.$('#drawerBody').addEventListener('click', function (e) {
      var q = e.target.closest('[data-q]');
      if (q) {
        QUICK.forEach(function (t) { if (t.k === q.getAttribute('data-q')) t.t(); });
        renderDrawer();
        return;
      }
      if (e.target.closest('[data-clear]')) V.clearNotes();
    });
    V.$('#drawerBody').addEventListener('input', function (e) {
      var k = e.target.getAttribute('data-slide');
      if (!k) return;
      var v = Number(e.target.value);
      V.setSetting(k, v);
      var b = e.target.parentNode.querySelector('b');
      if (b) b.textContent = v + (k === 'brightness' ? '%' : '');
    });
    V.on('notes', function () {
      if (V.$('#drawer').classList.contains('open')) renderDrawer();
    });
    V.on('tick', function () { /* uygulamalar kendi tick işlerini yapar */ });
    V.$('#saver').addEventListener('pointerdown', function () { V.lastAct = Date.now(); });
    window.addEventListener('pagehide', V.saveCar);
    document.addEventListener('visibilitychange', function () { if (document.hidden) V.saveCar(); });
    V.bindAll();
    V.boot();
    setInterval(loop, 500);
  };
})(window.Veritak = window.Veritak || {});
