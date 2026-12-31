/* Veritak OS 0.10 · medya ve yaşam uygulamaları: Navigasyon, Müzik, Telefon,
   Kamera, Hava, Takvim, Asistan, Ayarlar */
(function (V) {
  'use strict';

  var B = V.binders;
  var norm = function (s) { return String(s).replace(/İ/g, 'i').replace(/I/g, 'ı').toLowerCase(); };
  var mmss = function (s) { s = Math.max(0, Math.floor(s)); return Math.floor(s / 60) + ':' + V.pad(s % 60); };
  var acc = function () { return getComputedStyle(document.documentElement).getPropertyValue('--accent').trim() || '#36d6ff'; };
  var theme = function (name) { return getComputedStyle(document.body).getPropertyValue(name).trim(); };

  /* ================= NAVİGASYON ================= */
  V.POIS = [
    { id: 'ev1', name: 'Hızlı Şarj · Otoyol Tesisi', short: 'Otoyol Şarj', type: 'charge', x: 14, y: 4, kw: 150, free: 3, total: 8 },
    { id: 'ev2', name: 'Merkez Şarj İstasyonu', short: 'Merkez Şarj', type: 'charge', x: 6, y: 6, kw: 50, free: 1, total: 4 },
    { id: 'ev3', name: 'AVM Otoparkı Şarj', short: 'AVM Şarj', type: 'charge', x: 10, y: 12, kw: 22, free: 2, total: 6 },
    { id: 'home', name: 'Ev', short: 'Ev', type: 'home', x: 3, y: 11 },
    { id: 'work', name: 'İş · Veritak Plaza', short: 'İş', type: 'work', x: 16, y: 9 },
    { id: 'air', name: 'Havalimanı Terminali', short: 'Havalimanı', type: 'air', x: 18, y: 2 },
    { id: 'park', name: 'Şehir Parkı', short: 'Şehir Parkı', type: 'park', x: 12, y: 6 },
    { id: 'hosp', name: 'Acil Servis · Şehir Hastanesi', short: 'Hastane', type: 'health', x: 7, y: 2 },
    { id: 'mall', name: 'Alışveriş Merkezi', short: 'AVM', type: 'shop', x: 10, y: 9 },
    { id: 'cafe', name: 'Kafe Dalga', short: 'Kafe', type: 'food', x: 5, y: 8 }
  ];
  var POI_COLOR = { charge: '#3ddc97', home: '#36c2ff', work: '#8fa6ff', air: '#ffb938', park: '#5fd27a', health: '#ff5a6a', shop: '#ff7ab6', food: '#ff9f5a' };
  var POI_LETTER = { charge: 'Ş', home: 'E', work: 'İ', air: 'H', park: 'P', health: 'A', shop: 'M', food: 'K' };
  var MAP_W = 20, MAP_H = 14;
  var CATS = [['all', 'Tümü'], ['charge', 'Şarj'], ['food', 'Yemek'], ['shop', 'Alışveriş'], ['health', 'Acil']];
  var STREETS = ['Atatürk Caddesi', 'Cumhuriyet Bulvarı', 'Kıyı Yolu', 'Hürriyet Sokak', 'Fuar Caddesi', 'Park Yolu', 'Gül Sokak', 'Otoyol Bağlantısı'];

  function hsh(x, y) {
    var h = (x * 374761393 + y * 668265263) ^ 0x5bd1e995;
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
  }

  function routeSteps(pts) {
    var out = [];
    for (var i = 1; i < pts.length; i++) {
      var a = pts[i - 1], b = pts[i];
      var dx = b.x - a.x, dy = b.y - a.y, len = Math.abs(dx) + Math.abs(dy);
      var dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'doğuya' : 'batıya') : (dy > 0 ? 'güneye' : 'kuzeye');
      var turn = '';
      if (i > 1) {
        var p = pts[i - 2], ux = a.x - p.x, uy = a.y - p.y;
        var cross = ux * dy - uy * dx;
        if (Math.abs(cross) > 0.001) turn = cross > 0 ? 'Sağa dön' : 'Sola dön';
      }
      out.push({ text: turn ? turn + ' · ' + dir + ' ilerleyin' : (i === 1 ? 'Başlayın, ' + dir + ' ilerleyin' : 'Düz devam edin, ' + dir + ' ilerleyin'),
        road: STREETS[(i * 3) % STREETS.length], km: len });
    }
    return out;
  }

  V.registerApp({
    id: 'nav', name: 'Navigasyon', icon: 'nav', color: '#36c2ff',
    mount: function (root, ctx) {
      var c = V.car;
      var view = { cx: c.pos.x, cy: c.pos.y, z: 34, follow: true };
      var q = '', cat = 'all', canvas = null, g = null, raf = 0, drag = null, lastSide = '';

      root.innerHTML = V.head('Navigasyon', 'Harita, rota ve şarj istasyonları',
        '<button class="round sm" data-a="center" aria-label="Aracı ortala">' + V.icon('pin') + '</button>') +
        '<div class="app-body grid-nav">' +
          '<section class="panel side" id="navSide"></section>' +
          '<section class="panel mapwrap"><canvas class="map" id="mapCv"></canvas>' +
            '<div class="map-ctrl"><button class="round sm" data-a="zoom:1" aria-label="Yakınlaştır">' + V.icon('plus') + '</button>' +
            '<button class="round sm" data-a="zoom:-1" aria-label="Uzaklaştır">' + V.icon('minus') + '</button></div>' +
            '<div class="map-legend"><span><i class="dot" style="--c:#8fa6ff"></i>Araç</span><span><i class="dot" style="--c:#3ddc97"></i>Şarj</span><span><i class="dot" style="--c:#ff5a6a"></i>Acil</span></div>' +
          '</section></div>';

      canvas = root.querySelector('#mapCv');
      g = canvas.getContext('2d');

      function filtered() {
        var nq = norm(q).trim();
        return V.POIS.filter(function (p) {
          if (cat !== 'all' && p.type !== cat) return false;
          if (!nq) return true;
          return norm(p.name).indexOf(nq) > -1 || norm(p.short).indexOf(nq) > -1 || p.type.indexOf(nq) > -1;
        });
      }

      function paintSide() {
        var list = filtered();
        var rt = '';
        if (c.nav) {
          var e = V.eta(), steps = routeSteps(c.nav.pts);
          rt = '<div class="route-card"><div><small>Hedef</small><b>' + V.esc(c.nav.name) + '</b></div>' +
            '<div class="route-stats"><span><b>' + V.fmt(e.km, 1) + '</b> km</span><span><b>' + e.min + '</b> dk</span></div>' +
            '<div class="btn-row"><button class="btn" data-a="stop">Rotayı iptal et</button>' +
            (c.demo ? '<button class="btn danger" data-a="drive-stop">Sürüşü durdur</button>' : '<button class="btn primary" data-a="drive-start">Sürüşü başlat</button>') +
            '</div></div><div class="steps">' + steps.slice(0, 6).map(function (s, i) {
              return '<div class="step"><span>' + (i + 1) + '</span><div><b>' + V.esc(s.text) + '</b><small>' +
                V.esc(s.road) + ' · ' + V.fmt(s.km, 1) + ' km</small></div></div>';
            }).join('') + '</div>';
        }
        var html = '<div class="search">' + V.icon('search') + '<input id="navQ" type="search" placeholder="Hedef ara: şarj, ev, iş…" value="' + V.esc(q) + '"></div>' +
          '<div class="chips">' + CATS.map(function (k) {
            return '<button class="chip-btn' + (cat === k[0] ? ' on' : '') + '" data-a="cat:' + k[0] + '">' + k[1] + '</button>';
          }).join('') + '</div>' + rt +
          '<div class="poi-list">' + (list.length ? list.map(function (p) {
            return '<button class="poi" data-a="go:' + p.id + '"><span class="poi-ico" style="--c:' + POI_COLOR[p.type] + '">' +
              POI_LETTER[p.type] + '</span><div><b>' + V.esc(p.name) + '</b><small>' +
              (p.type === 'charge' ? p.free + '/' + p.total + ' boş · ' + p.kw + ' kW' : V.esc(p.type === 'home' ? 'Kayıtlı konum' : 'Yakın nokta')) +
              '</small></div>' + V.icon('chevron') + '</button>';
          }).join('') : '<div class="empty">Sonuç yok</div>') + '</div>';
        var side = root.querySelector('#navSide');
        var keepFocus = document.activeElement && document.activeElement.id === 'navQ';
        var pos = keepFocus ? document.activeElement.selectionStart : 0;
        side.innerHTML = html;
        if (keepFocus) { var inp = side.querySelector('#navQ'); if (inp) { inp.focus(); inp.setSelectionRange(pos, pos); } }
      }

      function resize() {
        var dpr = Math.min(2, window.devicePixelRatio || 1);
        var w = canvas.clientWidth, h = canvas.clientHeight;
        if (!w || !h) return null;
        if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
          canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
        }
        g.setTransform(dpr, 0, 0, dpr, 0, 0);
        return { w: w, h: h };
      }

      function drawMap(now) {
        var s = resize();
        if (!s) return;
        var w = s.w, h = s.h, z = view.z;
        if (view.follow) {
          view.cx += (c.pos.x - view.cx) * 0.12;
          view.cy += (c.pos.y - view.cy) * 0.12;
        }
        var ox = w / 2 - view.cx * z, oy = h / 2 - view.cy * z;
        function X(x) { return ox + x * z; }
        function Y(y) { return oy + y * z; }

        g.clearRect(0, 0, w, h);
        g.fillStyle = theme('--map-ground') || '#0c1422';
        g.fillRect(0, 0, w, h);

        for (var bx = 0; bx < MAP_W; bx++) {
          for (var by = 0; by < MAP_H; by++) {
            var r = hsh(bx, by);
            if (r > 0.9) continue;
            g.fillStyle = r < 0.14 ? (theme('--map-park') || '#17352a') : (theme('--map-block') || '#142238');
            g.beginPath();
            if (g.roundRect) g.roundRect(X(bx + 0.1), Y(by + 0.1), 0.8 * z, 0.8 * z, 0.08 * z);
            else g.rect(X(bx + 0.1), Y(by + 0.1), 0.8 * z, 0.8 * z);
            g.fill();
          }
        }

        g.strokeStyle = theme('--map-water') || '#1d4f73';
        g.lineWidth = 1.1 * z; g.lineCap = 'round';
        g.beginPath();
        g.moveTo(X(-0.5), Y(9.2));
        g.bezierCurveTo(X(6), Y(4.5), X(12), Y(13), X(20.5), Y(7.6));
        g.stroke();

        g.strokeStyle = theme('--map-road') || '#22324d';
        g.lineWidth = 0.1 * z;
        for (var x = 0; x <= MAP_W; x++) { g.beginPath(); g.moveTo(X(x), Y(0)); g.lineTo(X(x), Y(MAP_H)); g.stroke(); }
        for (var y = 0; y <= MAP_H; y++) { g.beginPath(); g.moveTo(X(0), Y(y)); g.lineTo(X(MAP_W), Y(y)); g.stroke(); }
        g.strokeStyle = theme('--map-major') || '#2f4669';
        g.lineWidth = 0.26 * z;
        for (var mx = 2; mx < MAP_W; mx += 4) { g.beginPath(); g.moveTo(X(mx), Y(0)); g.lineTo(X(mx), Y(MAP_H)); g.stroke(); }
        for (var my = 2; my < MAP_H; my += 4) { g.beginPath(); g.moveTo(X(0), Y(my)); g.lineTo(X(MAP_W), Y(my)); g.stroke(); }
        g.beginPath(); g.moveTo(X(0), Y(12.5)); g.quadraticCurveTo(X(9), Y(6), X(20), Y(1.5)); g.stroke();

        if (c.nav) {
          g.strokeStyle = acc(); g.globalAlpha = 0.9; g.lineWidth = 0.24 * z; g.lineJoin = 'round';
          g.beginPath();
          c.nav.pts.forEach(function (p, i) { if (i) g.lineTo(X(p.x), Y(p.y)); else g.moveTo(X(p.x), Y(p.y)); });
          g.stroke();
          g.globalAlpha = 1;
          var dst = c.nav.pts[c.nav.pts.length - 1];
          g.fillStyle = acc(); g.beginPath(); g.arc(X(dst.x), Y(dst.y), 0.22 * z, 0, Math.PI * 2); g.fill();
        }

        V.POIS.forEach(function (p) {
          var px = X(p.x), py = Y(p.y), rad = 0.3 * z;
          g.fillStyle = POI_COLOR[p.type];
          g.beginPath(); g.arc(px, py, rad, 0, Math.PI * 2); g.fill();
          g.strokeStyle = 'rgba(0,0,0,0.45)'; g.lineWidth = 2; g.stroke();
          g.fillStyle = '#041018';
          g.font = '700 ' + Math.round(rad * 1.05) + 'px system-ui, sans-serif';
          g.textAlign = 'center'; g.textBaseline = 'middle';
          g.fillText(POI_LETTER[p.type], px, py + 0.5);
        });

        var dir = { x: 0, y: -1 };
        if (c.nav) {
          var p1 = V.routePoint(c.nav.pts, c.navAlong), p2 = V.routePoint(c.nav.pts, c.navAlong + 0.05);
          var dx = p2.x - p1.x, dy = p2.y - p1.y, L = Math.hypot(dx, dy);
          if (L > 0.0001) dir = { x: dx / L, y: dy / L };
        }
        var cx = X(c.pos.x), cy = Y(c.pos.y), sz = 0.42 * z;
        var nx = -dir.y, ny = dir.x;
        g.fillStyle = 'rgba(0,0,0,0.35)';
        g.beginPath(); g.arc(cx, cy + 2, sz * 0.7, 0, Math.PI * 2); g.fill();
        g.fillStyle = acc();
        g.beginPath();
        g.moveTo(cx + dir.x * sz, cy + dir.y * sz);
        g.lineTo(cx - dir.x * sz * 0.6 + nx * sz * 0.7, cy - dir.y * sz * 0.6 + ny * sz * 0.7);
        g.lineTo(cx - dir.x * sz * 0.6 - nx * sz * 0.7, cy - dir.y * sz * 0.6 - ny * sz * 0.7);
        g.closePath(); g.fill();
        if (c.demo) {
          g.strokeStyle = acc(); g.globalAlpha = 0.4 + 0.3 * Math.sin(now / 250); g.lineWidth = 2;
          g.beginPath(); g.arc(cx, cy, sz * 1.6, 0, Math.PI * 2); g.stroke(); g.globalAlpha = 1;
        }
      }

      function frame(now) {
        raf = requestAnimationFrame(frame);
        drawMap(now);
      }

      root.addEventListener('click', function (e) {
        var b = e.target.closest('[data-a]');
        if (!b || !root.contains(b)) return;
        var p = b.getAttribute('data-a').split(':');
        switch (p[0]) {
          case 'center': view.follow = true; break;
          case 'zoom': view.z = V.clamp(view.z + Number(p[1]) * 6, 16, 80); break;
          case 'cat': cat = p[1]; break;
          case 'go': {
            var poi = V.POIS.filter(function (x) { return x.id === p[1]; })[0];
            if (poi) { c.navTo(poi); view.follow = true; }
            break;
          }
          case 'stop': c.navStop(); if (c.demo) c.stopDemo(); break;
          case 'drive-start': c.startDemo(); break;
          case 'drive-stop': c.stopDemo(); break;
        }
        V.saveCar();
        paintSide();
      });

      root.addEventListener('input', function (e) {
        if (e.target.id === 'navQ') { q = e.target.value; paintSide(); }
      });

      root.querySelector('#mapCv').addEventListener('pointerdown', function (e) {
        drag = { x: e.clientX, y: e.clientY, cx: view.cx, cy: view.cy, moved: false };
        view.follow = false;
        e.target.setPointerCapture && e.target.setPointerCapture(e.pointerId);
      });
      root.querySelector('#mapCv').addEventListener('pointermove', function (e) {
        if (!drag) return;
        var dx = e.clientX - drag.x, dy = e.clientY - drag.y;
        if (Math.abs(dx) + Math.abs(dy) > 3) drag.moved = true;
        view.cx = drag.cx - dx / view.z;
        view.cy = drag.cy - dy / view.z;
      });
      function endDrag() { drag = null; }
      root.querySelector('#mapCv').addEventListener('pointerup', endDrag);
      root.querySelector('#mapCv').addEventListener('pointercancel', endDrag);

      paintSide();
      raf = requestAnimationFrame(frame);
      ctx.addCleanup(function () { cancelAnimationFrame(raf); });
    }
  });

  /* ================= MÜZİK ================= */
  V.TRACKS = [
    { t: 'Gece Yolculuğu', a: 'Mavi Kanal', d: 214, h: 214 },
    { t: 'Asfalt Işıkları', a: 'Lale Sokak', d: 187, h: 18 },
    { t: 'Dalga Projesi', a: 'Dalga Projesi', d: 242, h: 160 },
    { t: 'Kıyı Melodisi', a: 'Deniz Kutusu', d: 199, h: 265 },
    { t: 'Sıfır Hız', a: 'Veritak Sound', d: 176, h: 330 },
    { t: 'Yüksek Viraj', a: 'Rota 66', d: 231, h: 190 },
    { t: 'Sabah Sürüşü', a: 'Güneş Hattı', d: 205, h: 38 }
  ];
  V.RADIOS = [
    { n: 'Veritak FM', f: '101,2', tag: 'Haber ve trafik' },
    { n: 'Şehir Radyosu', f: '96,8', tag: 'Pop' },
    { n: 'Gece Kanalı', f: '104,4', tag: 'Chill' },
    { n: 'Klasik Dalga', f: '88,1', tag: 'Klasik' },
    { n: 'Yol Arkadaşı', f: '92,5', tag: 'Sohbet' }
  ];
  var MS = V.load('media', { idx: 0, playing: false, pos: 0, shuffle: false, repeat: 'all', radio: -1 });
  V.media = MS;
  function curT() { return V.TRACKS[MS.idx % V.TRACKS.length]; }
  function saveM() {
    V.save('media', { idx: MS.idx, playing: MS.playing, pos: MS.pos, shuffle: MS.shuffle, repeat: MS.repeat, radio: MS.radio });
  }
  V.media.toggle = function () { MS.playing = !MS.playing; saveM(); };
  V.media.playTrack = function (i) { MS.radio = -1; MS.idx = i; MS.pos = 0; MS.playing = true; saveM(); };
  V.media.playRadio = function (i) { MS.radio = i; MS.playing = true; saveM(); };
  V.media.next = function () {
    if (MS.radio >= 0) { MS.radio = (MS.radio + 1) % V.RADIOS.length; saveM(); return; }
    MS.idx = MS.shuffle ? Math.floor(Math.random() * V.TRACKS.length) : (MS.idx + 1) % V.TRACKS.length;
    MS.pos = 0; saveM();
  };
  V.media.prev = function () {
    if (MS.radio >= 0) { MS.radio = (MS.radio - 1 + V.RADIOS.length) % V.RADIOS.length; saveM(); return; }
    if (MS.pos > 5) { MS.pos = 0; saveM(); return; }
    MS.idx = (MS.idx - 1 + V.TRACKS.length) % V.TRACKS.length; MS.pos = 0; saveM();
  };
  V.media.seek = function (r) { if (MS.radio < 0) { MS.pos = V.clamp(r, 0, 1) * curT().d; saveM(); } };
  V.on('step', function (dt) {
    if (MS.playing && MS.radio < 0) {
      MS.pos += dt;
      if (MS.pos >= curT().d) V.media.next();
    }
  });
  setInterval(saveM, 5000);

  B.trkTitle = function () { return MS.radio >= 0 ? V.RADIOS[MS.radio].n : curT().t; };
  B.trkArtist = function () { return MS.radio >= 0 ? V.RADIOS[MS.radio].f + ' FM · ' + V.RADIOS[MS.radio].tag : curT().a; };
  B.trkSrc = function () { return MS.radio >= 0 ? 'Canlı radyo' : (MS.playing ? 'Çalıyor' : 'Duraklatıldı'); };
  B.trkPlaying = function () { return MS.playing; };
  B.trkHue = function () { return MS.radio >= 0 ? 200 : curT().h; };
  B.trkPct = function () { return MS.radio >= 0 ? 100 : Math.min(100, MS.pos / curT().d * 100); };
  B.trkTime = function () { return MS.radio >= 0 ? 'CANLI' : mmss(MS.pos) + ' / ' + mmss(curT().d); };
  B.trkShuffle = function () { return MS.shuffle; };

  V.registerApp({
    id: 'music', name: 'Müzik', icon: 'music', color: '#ff7ab6',
    mount: function (root) {
      var tab = 'queue';

      function paint() {
        var S = V.settings;
        var list;
        if (tab === 'radio') {
          list = V.RADIOS.map(function (r, i) {
            return '<button class="list-row' + (MS.radio === i ? ' on' : '') + '" data-a="radio:' + i + '"><span class="li-ico">' +
              V.icon('music') + '</span><div><b>' + V.esc(r.n) + '</b><small>' + r.f + ' FM · ' + V.esc(r.tag) + '</small></div>' +
              (MS.radio === i && MS.playing ? '<em class="live">CANLI</em>' : '') + '</button>';
          }).join('');
        } else {
          list = V.TRACKS.map(function (t, i) {
            return '<button class="list-row' + (MS.radio < 0 && MS.idx === i ? ' on' : '') + '" data-a="track:' + i + '"><span class="li-ico">' +
              (MS.radio < 0 && MS.idx === i && MS.playing ? V.icon('pause') : V.icon('play')) + '</span><div><b>' +
              V.esc(t.t) + '</b><small>' + V.esc(t.a) + '</small></div><em>' + mmss(t.d) + '</em></button>';
          }).join('');
        }
        root.innerHTML = V.head('Müzik', 'Kütüphane, radyo ve ses profili') +
          '<div class="app-body grid-music">' +
            '<section class="panel player">' +
              '<div class="cover-art" data-var="trkHue"><div class="cover-note">' + V.icon('music') + '</div></div>' +
              '<div class="np"><small data-bind="trkSrc"></small><b data-bind="trkTitle"></b><span data-bind="trkArtist"></span></div>' +
              '<div class="progress" data-a="seek"><i data-var="trkPct"></i></div>' +
              '<div class="time" data-bind="trkTime"></div>' +
              '<div class="transport">' +
                '<button class="round' + (MS.shuffle ? ' on-acc' : '') + '" data-a="shuffle" aria-label="Karıştır">' + V.icon('shuffle') + '</button>' +
                '<button class="round" data-a="prev" aria-label="Önceki">' + V.icon('prev') + '</button>' +
                '<button class="round big" data-a="play" aria-label="Oynat veya duraklat"><span data-show="trkPlaying">' + V.icon('pause') + '</span><span data-show="!trkPlaying">' + V.icon('play') + '</span></button>' +
                '<button class="round" data-a="next" aria-label="Sonraki">' + V.icon('next') + '</button>' +
                '<button class="round" data-a="repeat" aria-label="Tekrar">' + V.icon('refresh') + '</button>' +
              '</div>' +
              '<div class="row col"><span>Ses seviyesi <b data-bind="volT"></b></span><input type="range" min="0" max="100" value="' + S.volume + '" data-sk="volume"></div>' +
              '<div class="row col"><span>Ses profili</span><div class="seg">' +
                [['balanced', 'Dengeli'], ['bass', 'Bas'], ['vocal', 'Vokal']].map(function (p) {
                  return '<button class="' + (S.sound === p[0] ? 'on' : '') + '" data-a="sound:' + p[0] + '">' + p[1] + '</button>';
                }).join('') + '</div></div>' +
            '</section>' +
            '<section class="panel list-panel">' +
              '<div class="seg tabs"><button class="' + (tab === 'queue' ? 'on' : '') + '" data-a="tab:queue">Kütüphane</button>' +
                '<button class="' + (tab === 'radio' ? 'on' : '') + '" data-a="tab:radio">Radyo</button></div>' +
              '<div class="list">' + list + '</div>' +
            '</section>' +
          '</div>';
      }

      B.volT = function () { return V.settings.volume; };

      root.addEventListener('click', function (e) {
        var b = e.target.closest('[data-a]');
        if (!b || !root.contains(b)) return;
        var p = b.getAttribute('data-a').split(':');
        switch (p[0]) {
          case 'play': V.media.toggle(); break;
          case 'next': V.media.next(); break;
          case 'prev': V.media.prev(); break;
          case 'shuffle': MS.shuffle = !MS.shuffle; saveM(); break;
          case 'repeat': MS.repeat = MS.repeat === 'all' ? 'one' : 'all'; saveM(); break;
          case 'tab': tab = p[1]; break;
          case 'track': V.media.playTrack(Number(p[1])); break;
          case 'radio': V.media.playRadio(Number(p[1])); break;
          case 'sound': V.setSetting('sound', p[1]); break;
          case 'seek': {
            var r = b.getBoundingClientRect();
            V.media.seek((e.clientX - r.left) / r.width);
            break;
          }
        }
        paint();
        V.bindAll(root);
      });
      root.addEventListener('input', function (e) {
        var k = e.target.getAttribute('data-sk');
        if (k) { V.setSetting(k, Number(e.target.value)); V.bindAll(root); }
      });
      paint();
    }
  });

  /* ================= TELEFON ================= */
  var CONTACTS = [
    { n: 'Ayşe Yılmaz', p: '0532 555 01 23' }, { n: 'Mert Demir', p: '0505 444 98 10' },
    { n: 'Elif Kaya', p: '0544 210 77 61' }, { n: 'Can Öztürk', p: '0533 812 40 02' },
    { n: 'Zeynep Aksoy', p: '0551 009 45 67' }, { n: 'Ev', p: '0212 555 00 11' }, { n: 'Ofis', p: '0216 444 20 30' }
  ];
  var CALLS = V.load('calls', [
    { n: 'Mert Demir', t: Date.now() - 3600e3, type: 'out', dur: 124 },
    { n: 'Elif Kaya', t: Date.now() - 7200e3, type: 'miss', dur: 0 },
    { n: 'Ayşe Yılmaz', t: Date.now() - 86400e3, type: 'in', dur: 310 }
  ]);
  var CALL = null; // {n, t0, state:'dialing'|'active', muted, spk}
  V.phone = {
    call: function (name, number) {
      if (!V.settings.bt) { V.toast({ title: 'Bluetooth kapalı', body: 'Telefon çağrısı için Bluetooth açın.', icon: 'bt' }); return false; }
      if (CALL) return false;
      CALL = { n: name, num: number || '', t0: Date.now(), state: 'dialing', muted: false, spk: false };
      setTimeout(function () { if (CALL) { CALL.state = 'active'; CALL.t0 = Date.now(); } }, 2200);
      V.emit('call');
      return true;
    },
    end: function () {
      if (!CALL) return;
      var dur = CALL.state === 'active' ? Math.round((Date.now() - CALL.t0) / 1000) : 0;
      CALLS.unshift({ n: CALL.n, t: Date.now(), type: 'out', dur: dur });
      if (CALLS.length > 30) CALLS.length = 30;
      V.save('calls', CALLS);
      CALL = null;
      V.emit('call');
    },
    active: function () { return CALL; }
  };
  B.callT = function () {
    if (!CALL) return '';
    return CALL.state === 'dialing' ? 'Aranıyor…' : mmss((Date.now() - CALL.t0) / 1000);
  };
  B.callName = function () { return CALL ? CALL.n : ''; };
  B.callOn = function () { return !!CALL; };

  V.registerApp({
    id: 'phone', name: 'Telefon', icon: 'phone', color: '#3ddc97',
    mount: function (root, ctx) {
      var tab = 'contacts', dial = '', q = '';

      function callBanner() {
        if (!CALL) return '';
        return '<div class="call-banner"><span class="call-ico">' + V.icon('phone') + '</span>' +
          '<div><b>' + V.esc(CALL.n) + '</b><small data-bind="callT"></small></div>' +
          '<div class="btn-row"><button class="round" data-a="mute" aria-label="Sessize al">' + V.icon(CALL.muted ? 'unlock' : 'volume') + '</button>' +
          '<button class="round end" data-a="hang" aria-label="Çağrıyı bitir">' + V.icon('x') + '</button></div></div>';
      }

      function paint() {
        var body = '';
        if (tab === 'contacts') {
          var nq = norm(q).trim();
          var rows = CONTACTS.filter(function (c) { return !nq || norm(c.n).indexOf(nq) > -1; }).map(function (c) {
            return '<button class="list-row" data-a="call:' + V.esc(c.n) + '|' + c.p + '"><span class="avatar sm">' + V.esc(c.n.charAt(0)) +
              '</span><div><b>' + V.esc(c.n) + '</b><small>' + c.p + '</small></div>' + V.icon('phone') + '</button>';
          }).join('');
          body = '<div class="search">' + V.icon('search') + '<input id="contactQ" type="search" placeholder="Kişi ara" value="' + V.esc(q) + '"></div>' +
            '<div class="list">' + (rows || '<div class="empty">Kişi bulunamadı</div>') + '</div>';
        } else if (tab === 'keys') {
          var keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '*', '0', '#'];
          body = '<div class="dial-display"><b>' + (V.esc(dial) || '&nbsp;') + '</b>' +
            (dial ? '<button class="round sm" data-a="back" aria-label="Sil">' + V.icon('back') + '</button>' : '') + '</div>' +
            '<div class="keypad">' + keys.map(function (k) { return '<button class="key" data-a="key:' + k + '">' + k + '</button>'; }).join('') + '</div>' +
            '<div class="btn-row center"><button class="btn primary big-btn" data-a="dial">' + V.icon('phone') + '<span>Ara</span></button></div>';
        } else {
          body = '<div class="list">' + CALLS.map(function (c) {
            var d = new Date(c.t);
            return '<div class="list-row static"><span class="li-ico ' + c.type + '">' +
              V.icon(c.type === 'miss' ? 'x' : 'phone') + '</span><div><b>' + V.esc(c.n) + '</b><small>' +
              (c.type === 'in' ? 'Gelen' : c.type === 'miss' ? 'Cevapsız' : 'Giden') + ' · ' + V.DAYS_S[d.getDay()] + ' ' + V.hhmm(d) + '</small></div>' +
              '<em>' + (c.dur ? mmss(c.dur) : '') + '</em></div>';
          }).join('') + '</div>';
        }
        root.innerHTML = V.head('Telefon', V.settings.bt ? 'Bağlı: Telefonum (Bluetooth)' : 'Bluetooth kapalı',
          '<div class="seg">' + [['contacts', 'Rehber'], ['keys', 'Tuşlar'], ['hist', 'Geçmiş']].map(function (t) {
            return '<button class="' + (tab === t[0] ? 'on' : '') + '" data-a="tab:' + t[0] + '">' + t[1] + '</button>';
          }).join('') + '</div>') +
          '<div class="app-body phone-body">' + callBanner() + body + '</div>';
        V.bindAll(root);
      }

      root.addEventListener('click', function (e) {
        var b = e.target.closest('[data-a]');
        if (!b || !root.contains(b)) return;
        var p = b.getAttribute('data-a').split(':');
        var rest = b.getAttribute('data-a').slice(p[0].length + 1);
        switch (p[0]) {
          case 'tab': tab = p[1]; break;
          case 'key': if (dial.length < 16) dial += p[1]; break;
          case 'back': dial = dial.slice(0, -1); break;
          case 'dial': if (dial) { V.phone.call(dial, dial); dial = ''; } break;
          case 'call': {
            var parts = rest.split('|');
            V.phone.call(parts[0], parts[1]);
            break;
          }
          case 'hang': V.phone.end(); break;
          case 'mute': if (CALL) CALL.muted = !CALL.muted; break;
        }
        paint();
      });
      root.addEventListener('input', function (e) {
        if (e.target.id === 'contactQ') { q = e.target.value; paint(); }
      });
      var off = V.on('call', function () { if (V.cur && V.cur.id === 'phone') paint(); });
      ctx.addCleanup(off);
      paint();
    }
  });

  /* ================= KAMERA ================= */
  V.registerApp({
    id: 'camera', name: 'Kamera', icon: 'camera', color: '#9aa4b8',
    mount: function (root, ctx) {
      var view = 'front', recStart = 0, gallery = V.load('gallery', []), raf = 0, t0 = performance.now();
      var VIEWS = [['front', 'Ön'], ['rear', 'Arka'], ['left', 'Sol ayna'], ['right', 'Sağ ayna'], ['bird', '360° kuş bakışı']];
      B.recT = function () { return recStart ? 'REC ' + mmss((Date.now() - recStart) / 1000) : 'Hazır'; };

      function paint() {
        root.innerHTML = V.head('Kamera', 'Dört yönlü kamera ve sentry kayıtları',
          '<span class="rec-pill' + (recStart ? ' on' : '') + '" data-bind="recT"></span>') +
          '<div class="app-body grid-cam">' +
            '<section class="panel cam-panel"><div class="cam-screen"><canvas id="camCv"></canvas>' +
              '<span class="cam-label">' + VIEWS.filter(function (v) { return v[0] === view; })[0][1] + '</span></div>' +
              '<div class="seg wrap cam-views">' + VIEWS.map(function (v) {
                return '<button class="' + (view === v[0] ? 'on' : '') + '" data-a="view:' + v[0] + '">' + v[1] + '</button>';
              }).join('') + '</div>' +
              '<div class="btn-row"><button class="btn" data-a="snap">' + V.icon('photo') + '<span>Fotoğraf çek</span></button>' +
              '<button class="btn ' + (recStart ? 'danger' : 'primary') + '" data-a="rec">' + V.icon('rec') +
              '<span>' + (recStart ? 'Kaydı durdur' : 'Kayda başla') + '</span></button></div>' +
            '</section>' +
            '<section class="panel"><h4>Galeri <small>(' + gallery.length + ')</small></h4>' +
              '<div class="gallery">' + (gallery.length ? gallery.slice(0, 16).map(function (g, i) {
                return '<div class="g-item">' + (g.thumb ? '<img alt="" src="' + g.thumb + '">' : '<div class="g-clip">' + V.icon('rec') + '</div>') +
                  '<small>' + (g.type === 'clip' ? 'Kayıt · ' + mmss(g.dur) : 'Fotoğraf') + ' · ' + g.cam + '</small>' +
                  '<button class="round sm" data-a="del:' + i + '" aria-label="Sil">' + V.icon('trash') + '</button></div>';
              }).join('') : '<div class="empty">Galeri boş</div>') + '</div>' +
            '</section></div>';
        V.bindAll(root);
      }

      function scene(g, w, h, now) {
        var t = (now - t0) / 1000, sp = V.car.speed;
        var hz = h * 0.42;
        if (view === 'bird') {
          g.fillStyle = '#0d1828'; g.fillRect(0, 0, w, h);
          var cx = w / 2, cy = h / 2;
          g.fillStyle = '#18253a';
          g.fillRect(cx - w * 0.3, 0, w * 0.6, h);
          g.setLineDash([18, 18]); g.lineDashOffset = -((t * (sp + 10) * 2) % 36);
          g.strokeStyle = 'rgba(255,255,255,.5)'; g.lineWidth = 3;
          g.beginPath(); g.moveTo(cx - w * 0.1, 0); g.lineTo(cx - w * 0.1, h); g.stroke();
          g.beginPath(); g.moveTo(cx + w * 0.1, 0); g.lineTo(cx + w * 0.1, h); g.stroke();
          g.setLineDash([]);
          g.fillStyle = '#2a3a52';
          g.beginPath(); g.roundRect ? g.roundRect(cx - 40, cy - 80, 80, 160, 24) : g.rect(cx - 40, cy - 80, 80, 160); g.fill();
          g.fillStyle = acc(); g.globalAlpha = 0.5; g.fillRect(cx - 44, cy - 80, 88, 20); g.globalAlpha = 1;
          return;
        }
        var sky = g.createLinearGradient(0, 0, 0, hz);
        sky.addColorStop(0, '#0b1424'); sky.addColorStop(1, '#27405f');
        g.fillStyle = sky; g.fillRect(0, 0, w, hz);
        g.fillStyle = '#111b2b'; g.fillRect(0, hz, w, h - hz);
        var flip = view === 'rear' ? -1 : view === 'left' ? -0.6 : view === 'right' ? 0.6 : 1;
        var vx = w / 2 + (view === 'left' || view === 'right' ? (view === 'left' ? -w * 0.15 : w * 0.15) : 0);
        g.strokeStyle = 'rgba(255,255,255,.55)'; g.lineWidth = 3;
        g.setLineDash([26, 30]);
        g.lineDashOffset = -((t * (sp + 15) * 3) % 56);
        for (var k = -2; k <= 2; k++) {
          g.beginPath(); g.moveTo(vx + k * w * 0.02 * flip, h); g.lineTo(vx + k * w * 0.005, hz); g.stroke();
        }
        g.setLineDash([]);
        var objs = [0, 1, 2];
        objs.forEach(function (i) {
          var ph = ((t * (0.12 + i * 0.05) + i * 0.33) % 1);
          var s = 0.08 + ph * 0.9, y = hz + (h - hz) * s * s;
          var x = vx + (i === 1 ? -0.22 : 0.18) * w * s * flip;
          g.fillStyle = 'rgba(180,200,230,' + (0.2 + s * 0.4) + ')';
          var bw = 60 * s + 6, bh = 36 * s + 3;
          g.beginPath(); if (g.roundRect) g.roundRect(x - bw / 2, y - bh, bw, bh, 6 * s + 2); else g.rect(x - bw / 2, y - bh, bw, bh); g.fill();
        });
        g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(0, h - 22, w, 22);
        g.fillStyle = '#cfe3ff'; g.font = '600 13px system-ui, sans-serif';
        g.fillText(new Date().toTimeString().slice(0, 8) + '   ' + Math.round(sp) + ' km/s', 10, h - 8);
      }

      function frame(now) {
        raf = requestAnimationFrame(frame);
        var cv = root.querySelector('#camCv');
        if (!cv) return;
        var w = cv.clientWidth, h = cv.clientHeight;
        if (!w || !h) return;
        if (cv.width !== w) cv.width = w;
        if (cv.height !== h) cv.height = h;
        var g = cv.getContext('2d');
        scene(g, w, h, now);
        if (recStart) {
          g.fillStyle = '#ff4d5e';
          g.beginPath(); g.arc(18, 18, 6, 0, Math.PI * 2); g.fill();
        }
      }

      function snapThumb() {
        var cv = root.querySelector('#camCv');
        var t = document.createElement('canvas');
        t.width = 160; t.height = 90;
        try { t.getContext('2d').drawImage(cv, 0, 0, 160, 90); return t.toDataURL('image/jpeg', 0.7); }
        catch (e) { return ''; }
      }

      root.addEventListener('click', function (e) {
        var b = e.target.closest('[data-a]');
        if (!b || !root.contains(b)) return;
        var p = b.getAttribute('data-a').split(':');
        var label = VIEWS.filter(function (v) { return v[0] === view; })[0][1];
        switch (p[0]) {
          case 'view': view = p[1]; break;
          case 'snap':
            gallery.unshift({ type: 'photo', t: Date.now(), cam: label, thumb: snapThumb() });
            V.toast({ title: 'Fotoğraf kaydedildi', body: label + ' kamerası', icon: 'photo' });
            break;
          case 'rec':
            if (!recStart) { recStart = Date.now(); V.notify('Kayıt başladı', label + ' kamerası', { app: 'Kamera', icon: 'rec', silent: true }); }
            else {
              var dur = Math.round((Date.now() - recStart) / 1000);
              gallery.unshift({ type: 'clip', t: Date.now(), cam: label, dur: dur });
              recStart = 0;
              V.notify('Kayıt kaydedildi', mmss(dur) + ' · ' + label, { app: 'Kamera', icon: 'rec' });
            }
            break;
          case 'del': gallery.splice(Number(p[1]), 1); break;
        }
        if (gallery.length > 40) gallery.length = 40;
        V.save('gallery', gallery);
        paint();
      });
      paint();
      raf = requestAnimationFrame(frame);
      ctx.addCleanup(function () { cancelAnimationFrame(raf); if (recStart) { recStart = 0; } });
    }
  });

  /* ================= HAVA ================= */
  V.registerApp({
    id: 'weather', name: 'Hava', icon: 'weather', color: '#ffd166',
    mount: function (root) {
      var out = V.car.outside, now = new Date();
      function cond(t, i) {
        var k = (Math.round(t) + i * 3) % 4;
        return [['Güneşli', 'sun'], ['Parçalı bulutlu', 'cloud'], ['Yağmurlu', 'cloud'], ['Açık', 'sun']][k];
      }
      var cur = cond(out, 0);
      var days = [];
      for (var i = 1; i <= 5; i++) {
        var d = new Date(now.getTime() + i * 86400000);
        var tmax = Math.round(out + Math.sin(i * 1.7) * 4 + 2), tmin = Math.round(tmax - 6 - (i % 3));
        days.push({ name: i === 1 ? 'Yarın' : V.DAYS[d.getDay()], max: tmax, min: tmin, c: cond(tmax, i) });
      }
      var road = out > 6 ? 'Kuru' : out > 2 ? 'Nemli · dikkatli sürün' : 'Buzlanma riski';
      root.innerHTML = V.head('Hava', 'Dış hava ve sürüş koşulları') +
        '<div class="app-body grid-weather">' +
          '<section class="panel wx-now"><div class="wx-big">' + V.icon(cur[1]) + '<div><b>' + Math.round(out) + '°</b><span>' + cur[0] +
          '</span></div></div><div class="kpis">' +
          '<div class="kpi"><small>Hissedilen</small><b>' + Math.round(out - 1.5) + '°</b></div>' +
          '<div class="kpi"><small>Nem</small><b>' + (48 + Math.round(out) % 12) + '%</b></div>' +
          '<div class="kpi"><small>Rüzgar</small><b>' + (8 + Math.round(out) % 9) + ' km/s</b></div>' +
          '<div class="kpi"><small>UV indeksi</small><b>' + (out > 18 ? 'Yüksek' : 'Orta') + '</b></div></div></section>' +
          '<section class="panel"><h4>Yol durumu</h4><div class="row"><span>Zemin</span><b class="' + (out > 2 ? 'ok' : 'warn') + '">' + road + '</b></div>' +
          '<div class="row"><span>Görüş</span><b>İyi · 10 km+</b></div><div class="row"><span>Yağış ihtimali</span><b>' + (cur[0] === 'Yağmurlu' ? '70%' : '10%') + '</b></div>' +
          '<small>Klima otomatik olarak buğu çözmeyi önerir: ' + (out < 8 ? 'evet' : 'hayır') + '</small></section>' +
          '<section class="panel wx-days"><h4>5 günlük tahmin</h4>' + days.map(function (d) {
            return '<div class="row"><span class="wx-d">' + d.name + '</span><span class="wx-i">' + V.icon(d.c[1]) + '<small>' + d.c[0] +
              '</small></span><b>' + d.max + '° <small>/ ' + d.min + '°</small></b></div>';
          }).join('') + '</section>' +
        '</div>';
    }
  });

  /* ================= TAKVİM ================= */
  var EVENTS = V.load('events', []);
  V.registerApp({
    id: 'calendar', name: 'Takvim', icon: 'calendar', color: '#f9a8d4',
    mount: function (root) {
      function paint() {
        var base = [
          { t: '09:00', s: 'Ekip toplantısı', w: 'Veritak Plaza · 12 km' },
          { t: '12:30', s: 'Öğle yemeği', w: 'Kafe Dalga · 4 km' },
          { t: '15:00', s: 'Müşteri ziyareti', w: 'Merkez · 9 km' },
          { t: '18:30', s: 'Şarj: Merkez istasyonu', w: '%80 hedef' }
        ];
        var all = base.concat(EVENTS).sort(function (a, b) { return a.t < b.t ? -1 : 1; });
        var now = V.hhmm();
        root.innerHTML = V.head('Takvim', V.DAYS[new Date().getDay()] + ' · ' + V.dateStr()) +
          '<div class="app-body grid-cal">' +
            '<section class="panel"><h4>Bugün</h4><div class="timeline">' + all.map(function (e, i) {
              return '<div class="tl-item' + (e.t <= now ? ' past' : '') + '"><span class="tl-time">' + e.t + '</span>' +
                '<div class="tl-card"><b>' + V.esc(e.s) + '</b><small>' + V.esc(e.w) + '</small>' +
                (i >= base.length ? '<button class="round sm" data-a="del:' + (i - base.length) + '" aria-label="Sil">' + V.icon('trash') + '</button>' : '') +
                '</div></div>';
            }).join('') + '</div></section>' +
            '<section class="panel"><h4>Yeni etkinlik</h4>' +
              '<form class="ev-form" id="evForm"><input id="evT" placeholder="Etkinlik adı" maxlength="40" required>' +
              '<input id="evH" type="time" value="14:00" required><button class="btn primary" type="submit">Ekle</button></form>' +
              '<small>Etkinlikler yalnızca bu cihazda saklanır.</small></section>' +
          '</div>';
      }
      root.addEventListener('click', function (e) {
        var b = e.target.closest('[data-a]');
        if (!b || !root.contains(b)) return;
        var i = Number(b.getAttribute('data-a').split(':')[1]);
        EVENTS.splice(i, 1);
        V.save('events', EVENTS);
        paint();
      });
      root.addEventListener('submit', function (e) {
        e.preventDefault();
        var t = root.querySelector('#evT').value.trim(), h = root.querySelector('#evH').value;
        if (!t) return;
        EVENTS.push({ t: h || '12:00', s: t, w: 'Kişisel' });
        V.save('events', EVENTS);
        paint();
      });
      paint();
    }
  });

  /* ================= ASİSTAN ================= */
  var CHAT = V.load('chat', [{ from: 'bot', text: 'Merhaba, ben Veritak asistanıyım. "yardım" yazarak komutları görebilirsiniz.' }]);
  function handle(raw) {
    var t = norm(raw).trim(), c = V.car, m;
    if (!t) return 'Bir komut yazın.';
    if (/yardım|komut|ne yapabilirsin/.test(t)) {
      return 'Örnek komutlar: "klimayı 22 derece yap", "ısıt", "soğut", "klimayı kapat", "müzik çal", "duraklat", "sonraki", "önceki", "git şarj", "git ev", "git iş", "kilitle", "kilidi aç", "şarj başlat", "şarj durdur", "sentry aç", "sentry kapat", "durum".';
    }
    if ((m = t.match(/(\d+([.,]\d)?)/)) && /klima|sicak|sıcak|derece|°/.test(t) && !/git/.test(t)) {
      var v = parseFloat(m[1].replace(',', '.'));
      if (v < 16 || v > 28) return 'Sıcaklık 16 ile 28 °C arasında olmalı.';
      c.hvac.drvT = Math.round(v * 2) / 2; c.hvac.on = true;
      if (c.hvac.sync) c.hvac.psgT = c.hvac.drvT;
      return 'Sürücü sıcaklığı ' + V.fmt(c.hvac.drvT, 1) + ' °C olarak ayarlandı.';
    }
    if (/[ıi]s[ıi]t/.test(t)) { c.hvac.on = true; c.hvac.ac = false; c.hvac.drvT = Math.max(c.hvac.drvT, 23); return 'Isıtma açıldı. Hedef 23 °C.'; }
    if (/so[gğ]ut/.test(t)) { c.hvac.on = true; c.hvac.ac = true; c.hvac.drvT = Math.min(c.hvac.drvT, 19); return 'Soğutma açıldı. Hedef 19 °C.'; }
    if (/klima[yı]?\s*kapat|kapat.*klima/.test(t)) { c.hvac.on = false; return 'Klima kapatıldı.'; }
    if (/^(git|gotur|götür|navigasyon|rota)\b/.test(t)) {
      var q = t.replace(/^(git|gotur|götür|navigasyon|rota)\s*/, '');
      if (!q) return 'Nereye gitmek istersiniz? Örnek: "git şarj" veya "git ev".';
      var hit = V.POIS.filter(function (p) {
        return norm(p.name).indexOf(q) > -1 || norm(p.short).indexOf(q) > -1 || p.type.indexOf(q) > -1 ||
          (q.indexOf('şarj') > -1 && p.type === 'charge') || (q.indexOf('sarj') > -1 && p.type === 'charge') ||
          (q.indexOf('hastane') > -1 && p.type === 'health') || (q.indexOf('havaliman') > -1 && p.type === 'air');
      })[0];
      if (!hit) return '"' + q + '" bulunamadı.';
      c.navTo(hit);
      return hit.name + ' için rota hazırlandı.';
    }
    if (/duraklat/.test(t)) { MS.playing = false; saveM(); return 'Müzik duraklatıldı.'; }
    if (/muzik|müzik|[çc]al\b|oynat/.test(t)) { MS.playing = true; saveM(); return 'Müzik çalıyor: ' + curT().t + '.'; }
    if (/sonraki|atla|ileri/.test(t)) { V.media.next(); return 'Sonraki parça: ' + curT().t + '.'; }
    if (/onceki|önceki/.test(t)) { V.media.prev(); return 'Önceki parçaya dönüldü.'; }
    if (/kilitle/.test(t)) { c.setLock(true); return 'Araç kilitlendi.'; }
    if (/kilidi\s*a[cç]|kilit.*a[cç]/.test(t)) { c.setLock(false); return 'Araç kilidi açıldı.'; }
    if (/sarj|şarj/.test(t)) {
      if (/baslat|başlat|et\b/.test(t)) return c.startCharge() ? 'Şarj başlatıldı.' : 'Şarj başlatılamadı.';
      if (/durdur|bitir/.test(t)) { c.stopCharge(); return 'Şarj durduruldu.'; }
      return 'Batarya %' + Math.round(c.soc) + ', ' + (c.charge.charging ? 'şarj ediliyor.' : c.charge.plugged ? 'kablo bağlı.' : 'kablo bağlı değil.');
    }
    if (/sentry.*kapat/.test(t)) { c.setSentry(false); return 'Sentry kapatıldı.'; }
    if (/sentry.*a[cç]/.test(t)) { c.setSentry(true); return 'Sentry açıldı.'; }
    if (/durum|ozet|özet/.test(t)) {
      return 'Batarya %' + Math.round(c.soc) + ', menzil ' + Math.round(V.rangeKm()) + ' km, kabin ' + Math.round(c.cabin) +
        '°, araç ' + (c.locked ? 'kilitli' : 'açık') + ', vites ' + c.gear + '.';
    }
    return 'Bunu tam anlayamadım. "yardım" yazarak komutları görebilirsiniz.';
  }

  V.registerApp({
    id: 'assistant', name: 'Asistan', icon: 'assistant', color: '#a78bfa',
    mount: function (root) {
      function paint() {
        root.innerHTML = V.head('Asistan', 'Metin komutu ile aracı yönetin',
          '<button class="round sm" data-a="mic" aria-label="Sesli komut">' + V.icon('mic') + '</button>') +
          '<div class="app-body chat-body"><section class="panel chat" id="chatLog">' +
          CHAT.slice(-40).map(function (m) {
            return '<div class="msg ' + m.from + '">' + V.esc(m.text) + '</div>';
          }).join('') + '</section>' +
          '<div class="chips chat-chips">' + ['klimayı 22 derece yap', 'ısıt', 'müzik çal', 'git şarj', 'durum'].map(function (s) {
            return '<button class="chip-btn" data-a="say:' + s + '">' + s + '</button>';
          }).join('') + '</div>' +
          '<form class="chat-form" id="chatForm"><input id="chatIn" placeholder="Bir komut yazın…" maxlength="120" autocomplete="off">' +
          '<button class="btn primary" type="submit">' + V.icon('send') + '<span>Gönder</span></button></form></div>';
        var log = root.querySelector('#chatLog');
        if (log) log.scrollTop = log.scrollHeight;
      }
      function say(text) {
        if (!text) return;
        CHAT.push({ from: 'me', text: text });
        CHAT.push({ from: 'bot', text: handle(text) });
        if (CHAT.length > 60) CHAT.splice(0, CHAT.length - 60);
        V.save('chat', CHAT);
        V.saveCar();
        paint();
      }
      root.addEventListener('submit', function (e) {
        e.preventDefault();
        var inp = root.querySelector('#chatIn');
        var v = inp ? inp.value.trim() : '';
        if (v) say(v);
      });
      root.addEventListener('click', function (e) {
        var b = e.target.closest('[data-a]');
        if (!b || !root.contains(b)) return;
        var p = b.getAttribute('data-a');
        if (p === 'mic') { V.toast({ title: 'Sesli komut', body: 'Bu cihazda mikrofon kullanılamıyor. Yazarak deneyin.', icon: 'mic' }); return; }
        if (p.indexOf('say:') === 0) say(p.slice(4));
      });
      paint();
    }
  });

  /* ================= AYARLAR ================= */
  var SECTIONS = [
    ['gorunum', 'Görünüm', 'sun'], ['surus', 'Sürüş', 'drive'], ['ekran', 'Ekran ve kilit', 'lock'],
    ['ses', 'Ses', 'volume'], ['baglanti', 'Bağlantılar', 'wifi'], ['profil', 'Sürücü profilleri', 'user'],
    ['sarj', 'Şarj', 'energy'], ['dil', 'Dil ve bölge', 'info'], ['guncelleme', 'Yazılım güncelleme', 'refresh'],
    ['hakkinda', 'Hakkında', 'info'], ['gelistirici', 'Geliştirici', 'key']
  ];
  var ACCENTS = ['#36d6ff', '#3ddc97', '#ffb938', '#a78bfa', '#ff5c8a', '#e5e7eb'];
  var CHANGELOG = [
    'Yeni: Sürüş, Enerji ve Araç ekranları yeniden tasarlandı',
    'Yeni: Metin tabanlı sürücü asistanı',
    'Yeni: Kontrol merkezi ve bildirim paneli',
    'Yeni: Sürücü profilleri ve koltuk tercihleri',
    'Yeni: Harita kaydırma ve yakınlaştırma',
    'Düzeltme: Klima sıcaklık eşitleme',
    'Düzeltme: Kilit ekranı kaydırma hassasiyeti'
  ];

  function applyProfile(id) {
    var p = V.settings.profiles[id];
    if (!p) return;
    V.setSetting('profile', id);
    V.car.hvac.drvT = p.temp; V.car.hvac.psgT = p.temp;
    V.car.hvac.seatD = p.seat; V.car.hvac.mode = p.mode;
    V.notify('Profil değişti', p.name + ' tercihleri uygulandı', { app: 'Ayarlar', icon: 'user' });
  }

  V.registerApp({
    id: 'settings', name: 'Ayarlar', icon: 'settings', color: '#94a3b8',
    mount: function (root, ctx) {
      var sec = 'gorunum', upd = 0, updTimer = 0, pinErr = '', resetArmed = false;
      var S = function () { return V.settings; };

      function row(label, sub, control) {
        return '<div class="row"><div><b>' + label + '</b>' + (sub ? '<small>' + sub + '</small>' : '') + '</div>' + control + '</div>';
      }
      function sw(key) { return '<button class="switch' + (S()[key] ? ' on' : '') + '" data-tog="' + key + '" aria-label="' + key + '"></button>'; }
      function seg(key, opts) {
        return '<div class="seg">' + opts.map(function (o) {
          var val = o[0];
          return '<button class="' + (S()[key] === val ? 'on' : '') + '" data-k="' + key + '" data-v=\'' + JSON.stringify(val) + '\'>' + o[1] + '</button>';
        }).join('') + '</div>';
      }
      function slider(key, min, max, step, val, suffix) {
        return '<div class="slider-row"><input type="range" min="' + min + '" max="' + max + '" step="' + (step || 1) + '" value="' + val + '" data-sk="' + key + '"><b>' + val + (suffix || '') + '</b></div>';
      }

      function body() {
        var s = S();
        switch (sec) {
          case 'gorunum':
            return '<h3>Görünüm</h3>' +
              row('Tema', 'Ana ekran ve uygulamalar', seg('theme', [['dark', 'Koyu'], ['light', 'Açık']])) +
              row('Gece modu', 'Sürücü gözünü korur, kırmızı tonlar', sw('nightMode')) +
              row('Vurgu rengi', 'Tüm arayüzde kullanılır', '<div class="swatches">' + ACCENTS.map(function (a) {
                return '<button class="swatch' + (s.accent === a ? ' on' : '') + '" style="--c:' + a + '" data-k="accent" data-v=\'"' + a + '"\' aria-label="' + a + '"></button>';
              }).join('') + '</div>') +
              row('Ana ekran arka planı', '', '<div class="swatches">' + [0, 1, 2, 3].map(function (w) {
                return '<button class="swatch wall w' + w + (s.wallpaper === w ? ' on' : '') + '" data-k="wallpaper" data-v="' + w + '" aria-label="Arka plan ' + (w + 1) + '"></button>';
              }).join('') + '</div>') +
              row('Yazı boyutu', '', seg('textScale', [[0.9, 'Küçük'], [1, 'Normal'], [1.12, 'Büyük'], [1.25, 'Çok büyük']])) +
              row('Animasyonlar', 'Geçiş efektleri', sw('animations'));
          case 'surus':
            return '<h3>Sürüş</h3>' +
              row('Sürüş modu', 'Hızlanma ve tüketim karakteri', seg('driveMode', [['sakin', 'Sakin'], ['standard', 'Standart'], ['sport', 'Sport']])) +
              row('Rejeneratif fren', 'Geri kazanım seviyesi', seg('regen', [[0, '0'], [1, '1'], [2, '2'], [3, '3']])) +
              row('Şerit takip', '', sw('laneAssist')) +
              row('Hız sınırı uyarısı', '', sw('speedWarn')) +
              row('Otomatik P vitesi', 'Durunca P vitesine al', sw('autoPark')) +
              row('Takip mesafesi', 'Önündeki araca mesafe', seg('followDist', [[1, '1'], [2, '2'], [3, '3'], [4, '4'], [5, '5']]));
          case 'ekran':
            return '<h3>Ekran ve kilit</h3>' +
              row('Ekran parlaklığı', '', slider('brightness', 20, 100, 1, s.brightness, '%')) +
              row('Otomatik kilit', 'Park halinde hareketsizlik süresi', seg('autoLockMin', [[0, 'Kapalı'], [1, '1 dk'], [5, '5 dk'], [10, '10 dk']])) +
              row('Ekran koruyucu', 'Park halinde 2,5 dk sonra saat gösterir', sw('screensaver')) +
              row('Saat biçimi', '', seg('clock24', [[true, '24 saat'], [false, '12 saat']])) +
              '<div class="row col"><div><b>Ekran PIN kodu</b><small>' + (s.pin ? 'PIN etkin (' + s.pin.length + ' hane)' : 'PIN kapalı; kaydırarak açılır') + '</small></div>' +
              '<div class="pin-set"><input id="pinIn" inputmode="numeric" maxlength="4" placeholder="4 haneli PIN" value="">' +
              '<button class="btn primary" data-a="pinSave">Kaydet</button>' +
              (s.pin ? '<button class="btn" data-a="pinClear">Kaldır</button>' : '') + '</div>' +
              (pinErr ? '<small class="warn">' + pinErr + '</small>' : '') + '</div>';
          case 'ses':
            return '<h3>Ses</h3>' +
              row('Ana ses', '', slider('volume', 0, 100, 1, s.volume)) +
              row('Uyarı sesleri', 'Şerit, hız ve kapı uyarıları', sw('chime')) +
              row('Ses profili', '', seg('sound', [['balanced', 'Dengeli'], ['bass', 'Bas'], ['vocal', 'Vokal']]));
          case 'baglanti':
            var nets = ['Veritak-Hotspot', 'Ev_Ağı_5G', 'Misafir'];
            return '<h3>Bağlantılar</h3>' +
              row('Wi‑Fi', 'Bağlı ağ: ' + (s.wifi ? s.wifiNet : 'kapalı'), sw('wifi')) +
              '<div class="list">' + nets.map(function (n, i) {
                return '<button class="list-row' + (s.wifiNet === n ? ' on' : '') + '" data-a="net:' + n + '"><span class="li-ico">' + V.icon('wifi') +
                  '</span><div><b>' + n + '</b><small>' + (s.wifiNet === n ? 'Bağlı' : 'Kayıtlı') + '</small></div>' + (s.wifiNet === n ? V.icon('check') : '') + '</button>';
              }).join('') + '</div>' +
              row('Bluetooth', 'Telefon ve kulaklık bağlantısı', sw('bt')) +
              '<div class="list">' + s.devices.map(function (d, i) {
                return '<div class="list-row static"><span class="li-ico">' + V.icon('bt') + '</span><div><b>' + V.esc(d.n) +
                  '</b><small>' + (d.on ? 'Bağlı' : 'Eşleşmiş') + '</small></div><button class="switch' + (d.on ? ' on' : '') +
                  '" data-dev="' + i + '" aria-label="' + V.esc(d.n) + '"></button></div>';
              }).join('') + '</div>';
          case 'profil':
            return '<h3>Sürücü profilleri</h3><small>Bir profil seçtiğinizde koltuk ısıtma, klima sıcaklığı ve hava modu uygulanır.</small>' +
              '<div class="profiles">' + Object.keys(s.profiles).map(function (id) {
                var p = s.profiles[id], on = s.profile === id;
                return '<div class="prof' + (on ? ' on' : '') + '"><span class="avatar" style="--c:' + p.color + '">' + V.esc(p.name.charAt(0)) +
                  '</span><b>' + V.esc(p.name) + '</b><small>Sıcaklık ' + V.fmt(p.temp, 1) + '° · Koltuk ' + p.seat + ' · ' + p.mode + '</small>' +
                  (on ? '<em class="pill">Aktif</em>' : '<button class="btn" data-a="prof:' + id + '">Seç</button>') + '</div>';
              }).join('') + '</div>' +
              '<div class="btn-row"><button class="btn primary" data-a="saveprof">Mevcut ayarları aktif profile kaydet</button></div>';
          case 'sarj':
            return '<h3>Şarj</h3>' +
              row('Varsayılan hedef', 'Yeni kablo bağlandığında', slider('chargeLimit', 50, 100, 5, s.chargeLimit, '%')) +
              row('Zamanlanmış şarj', '', sw('scheduledCharge')) +
              row('Başlangıç saati', '', '<input type="time" class="time" data-time="scheduledAt" value="' + s.scheduledAt + '">') +
              row('Gece tarifesi', '23:00 – 07:00 arası ucuz enerji', sw('offPeak'));
          case 'dil':
            return '<h3>Dil ve bölge</h3>' +
              row('Dil', 'Arayüz dili', '<div class="seg"><button class="on">Türkçe</button><button disabled>English · yakında</button></div>') +
              row('Birim', 'Mesafe', '<div class="seg"><button class="on">km</button><button disabled>mil · yakında</button></div>') +
              row('Saat biçimi', '', seg('clock24', [[true, '24 saat'], [false, '12 saat']]));
          case 'guncelleme':
            return '<h3>Yazılım güncelleme</h3>' +
              row('Mevcut sürüm', 'Veritak OS ' + V.VERSION + ' · derleme ' + V.BUILD, '<b>' + V.VERSION + '</b>') +
              '<div class="upd"><div class="upd-bar"><i style="width:' + upd + '%"></i></div><small>' +
              (upd === 100 ? 'Veritak OS ' + V.VERSION + ' güncel.' : updTimer ? 'Denetleniyor… %' + upd : 'Son denetim: bu oturumda yapılmadı.') + '</small>' +
              '<div class="btn-row"><button class="btn primary" data-a="upd"' + (updTimer ? ' disabled' : '') + '>Güncellemeleri denetle</button></div></div>' +
              '<h4>Sürüm notları · ' + V.VERSION + '</h4><ul class="changelog">' + CHANGELOG.map(function (c) { return '<li>' + c + '</li>'; }).join('') + '</ul>';
          case 'hakkinda':
            return '<h3>Hakkında</h3>' +
              '<div class="list">' +
                row('Sürüm', '', '<b>Veritak OS ' + V.VERSION + '</b>') +
                row('Derleme', '', '<b>' + V.BUILD + '</b>') +
                row('Çekirdek', '', '<b>Veritak Kernel 5.10-vt</b>') +
                row('Arayüz', '', '<b>Veritak UI 0.10 (WebView)</b>') +
                row('Motor', 'Çift motor AWD', '<b>320 kW · simülasyon</b>') +
                row('Batarya', '', '<b>' + V.car.capKwh + ' kWh · simülasyon</b>') +
                row('VIN', '', '<b>' + V.car.vin + '</b>') +
              '</div>' +
              '<small>Bu bir arayüz simülasyonudur; gerçek bir araç yazılımı değildir.</small>';
          case 'gelistirici':
            return '<h3>Geliştirici</h3>' +
              row('Test bildirimi', 'Bildirim panelini ve tostu sınar', '<button class="btn" data-a="testnote">Gönder</button>') +
              row('Sentry olayı', 'Sentry hareket uyarısı üretir', '<button class="btn" data-a="testsentry">Tetikle</button>') +
              row('Fabrika ayarları', 'Tüm profil, ayar ve araç verilerini siler', '<button class="btn danger" data-a="reset">' + (resetArmed ? 'Emin misiniz? Tekrar dokunun' : 'Sıfırla') + '</button>');
        }
        return '';
      }

      function paint() {
        var nav = SECTIONS.map(function (x) {
          return '<button class="sn-item' + (sec === x[0] ? ' on' : '') + '" data-sec="' + x[0] + '">' + V.icon(x[2]) + '<span>' + x[1] + '</span></button>';
        }).join('');
        root.innerHTML = V.head('Ayarlar', 'Sistem ve kişisel tercihler') +
          '<div class="app-body settings-body"><nav class="panel sn">' + nav + '</nav>' +
          '<section class="panel sc' + (V.car.speed > 5 ? ' locked' : '') + '">' +
          (V.car.speed > 5 ? '<div class="drive-note">' + V.icon('shield') + '<span>Sürüş sırasında bazı ayarlar kilitlidir.</span></div>' : '') +
          '<div class="sc-body">' + body() + '</div></section></div>';
        V.bindAll(root);
      }

      root.addEventListener('click', function (e) {
        var t = e.target;
        var n = t.closest('[data-sec]'); if (n) { sec = n.getAttribute('data-sec'); pinErr = ''; resetArmed = false; paint(); return; }
        var k = t.closest('[data-k]');
        if (k) { V.setSetting(k.getAttribute('data-k'), JSON.parse(k.getAttribute('data-v'))); paint(); return; }
        var tg = t.closest('[data-tog]');
        if (tg) { var key = tg.getAttribute('data-tog'); V.setSetting(key, !V.settings[key]); paint(); return; }
        var dv = t.closest('[data-dev]');
        if (dv) { var i = Number(dv.getAttribute('data-dev')); V.settings.devices[i].on = !V.settings.devices[i].on; V.setSetting('devices', V.settings.devices); paint(); return; }
        var a = t.closest('[data-a]');
        if (!a || !root.contains(a)) return;
        var p = a.getAttribute('data-a').split(':');
        switch (p[0]) {
          case 'net':
            if (!V.settings.wifi) V.setSetting('wifi', true);
            V.setSetting('wifiNet', p.slice(1).join(':'));
            break;
          case 'pinSave': {
            var v = (root.querySelector('#pinIn') || {}).value || '';
            if (!/^\d{4}$/.test(v)) { pinErr = 'PIN tam 4 rakamdan oluşmalı.'; }
            else { pinErr = ''; V.setSetting('pin', v); V.notify('PIN güncellendi', 'Kilit ekranı PIN ile açılacak.', { app: 'Ayarlar', icon: 'lock' }); }
            break;
          }
          case 'pinClear': V.setSetting('pin', ''); pinErr = ''; break;
          case 'prof': applyProfile(p[1]); break;
          case 'saveprof': {
            var pr = V.settings.profiles[V.settings.profile];
            if (pr) {
              pr.temp = V.car.hvac.drvT; pr.seat = V.car.hvac.seatD; pr.mode = V.car.hvac.mode;
              V.setSetting('profiles', V.settings.profiles);
              V.notify('Profil kaydedildi', pr.name + ' tercihleri güncellendi', { app: 'Ayarlar', icon: 'user' });
            }
            break;
          }
          case 'upd': {
            if (updTimer) break;
            upd = 0;
            updTimer = setInterval(function () {
              upd = Math.min(100, upd + 7);
              if (upd >= 100) { clearInterval(updTimer); updTimer = 0; V.notify('Güncelleme denetlendi', 'Veritak OS ' + V.VERSION + ' en güncel sürüm.', { app: 'Ayarlar', icon: 'refresh', silent: true }); }
              paint();
            }, 160);
            break;
          }
          case 'testnote': V.notify('Test bildirimi', 'Bildirim paneli çalışıyor.', { app: 'Geliştirici', icon: 'info' }); break;
          case 'testsentry': V.notify('Sentry: hareket algılandı', 'Test olayı.', { app: 'Araç', icon: 'shield' }); break;
          case 'reset':
            if (!resetArmed) { resetArmed = true; break; }
            V.wipe();
            location.reload();
            return;
        }
        paint();
      });
      root.addEventListener('input', function (e) {
        var k = e.target.getAttribute('data-sk');
        if (!k) return;
        var val = Number(e.target.value);
        V.setSetting(k, val);
        if (k === 'chargeLimit') { V.car.charge.target = val; }
        var b = e.target.parentNode.querySelector('b');
        if (b) b.textContent = val + (k === 'brightness' || k === 'chargeLimit' ? '%' : '');
      });
      root.addEventListener('change', function (e) {
        var k = e.target.getAttribute('data-time');
        if (k) { V.setSetting(k, e.target.value); }
      });
      var off = V.on('settings', function () { /* ayar değişimini sayfa yenilemeden yansıt */ });
      ctx.addCleanup(function () { off(); clearInterval(updTimer); });
      paint();
    }
  });

  /* ================= ASİSTAN / ORTAK KISAYOLLAR ================= */
  V.binders.lockStatus = function () { return V.car.locked ? 'Araç kilitli' : 'Araç kilidi açık'; };
  V.binders.lockStatus2 = function () { return 'Sentry ' + (V.car.sentry ? 'açık' : 'kapalı'); };
  V.binders.ringPct = function () { return V.car.soc; };
})(window.Veritak = window.Veritak || {});
