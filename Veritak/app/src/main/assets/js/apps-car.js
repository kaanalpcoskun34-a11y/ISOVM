/* Veritak OS 0.10 · araç uygulamaları: Klima, Enerji, Araç, Sürüş */
(function (V) {
  'use strict';

  var B = V.binders;
  B.kwhT = function () { return V.fmt(V.car.soc / 100 * V.car.capKwh, 1) + ' / ' + V.fmt(V.car.capKwh, 0) + ' kWh'; };
  B.radarT = function () { return (V.radarCount || 0) + ' araç algılandı'; };

  function toggleRow(c, key, label, sub) {
    return '<div class="row"><div><b>' + label + '</b>' + (sub ? '<small>' + sub + '</small>' : '') + '</div>' +
      '<button class="switch' + (c.hvac[key] ? ' on' : '') + '" data-a="t:' + key + '" aria-label="' + label + '"></button></div>';
  }
  function settingRow(key, label, sub) {
    var on = !!V.settings[key];
    return '<div class="row"><div><b>' + label + '</b>' + (sub ? '<small>' + sub + '</small>' : '') + '</div>' +
      '<button class="switch' + (on ? ' on' : '') + '" data-a="stog:' + key + '" aria-label="' + label + '"></button></div>';
  }

  /* ---------- KLİMA ---------- */
  V.registerApp({
    id: 'climate', name: 'Klima', icon: 'climate', color: '#ff9f5a',
    mount: function (root, ctx) {
      var c = V.car;

      function paint() {
        var h = c.hvac, fans = '', modes = '', seatRow = function (who, val) {
          var s = '';
          for (var k = 0; k <= 3; k++) {
            s += '<button class="' + (val === k ? 'on' : '') + '" data-a="seat:' + who + ':' + k + '">' + (k === 0 ? 'Kapalı' : k) + '</button>';
          }
          return s;
        };
        for (var i = 1; i <= 7; i++) {
          fans += '<button class="fbar' + (i <= h.fan ? ' on' : '') + '" data-a="fan:' + i + '" style="--h:' + (10 + i * 6) + 'px" aria-label="Fan ' + i + '"></button>';
        }
        ['Oto', 'Kafa', 'Ayak', 'Karma', 'Cam'].forEach(function (m) {
          modes += '<button class="' + (h.mode === m ? 'on' : '') + '" data-a="mode:' + m + '">' + m + '</button>';
        });
        root.innerHTML = V.head('Klima', 'Sürücü ve yolcu iklimi', '<button class="switch big' + (h.on ? ' on' : '') + '" data-a="t:on" aria-label="Klimayı aç veya kapat"></button>') +
          '<div class="app-body grid-climate">' +
            '<section class="panel dial-panel">' +
              '<div class="dial">' +
                '<svg viewBox="0 0 200 200"><circle class="dial-track" cx="100" cy="100" r="88"/><circle class="dial-arc" cx="100" cy="100" r="88" data-var="drvFrac"/></svg>' +
                '<div class="dial-in"><small>Sürücü</small><b data-bind="drvT"></b>' +
                  '<div class="dial-btns"><button class="round" data-a="drv:-0.5" aria-label="Azalt">' + V.icon('minus') + '</button>' +
                  '<button class="round" data-a="drv:0.5" aria-label="Artır">' + V.icon('plus') + '</button></div></div>' +
              '</div>' +
              '<div class="row"><div><b>Sıcaklığı eşitle</b><small>Yolcu tarafı sürücüyü izler</small></div>' +
                '<button class="switch' + (h.sync ? ' on' : '') + '" data-a="t:sync" aria-label="Sıcaklığı eşitle"></button></div>' +
            '</section>' +
            '<section class="panel">' +
              '<h4>Yolcu tarafı</h4>' +
              '<div class="stepper"><button class="round sm" data-a="psg:-0.5" aria-label="Azalt">' + V.icon('minus') + '</button>' +
                '<b data-bind="psgT"></b><button class="round sm" data-a="psg:0.5" aria-label="Artır">' + V.icon('plus') + '</button></div>' +
              '<div class="row"><span>Fan hızı</span><b data-bind="fanT"></b></div>' +
              '<div class="fan">' + fans + '</div>' +
            '</section>' +
            '<section class="panel">' +
              '<h4>Hava modu</h4>' +
              '<div class="seg wrap">' + modes + '</div>' +
              toggleRow(c, 'ac', 'Klima kompresörü', 'Soğutma ve nem alma') +
              toggleRow(c, 'recirc', 'İç hava dolaşımı', 'Dış hava kirliliğini azaltır') +
              toggleRow(c, 'defF', 'Ön cam buğu çözme') +
              toggleRow(c, 'defR', 'Arka cam ısıtıcı') +
              toggleRow(c, 'wheel', 'Direksiyon ısıtma') +
            '</section>' +
            '<section class="panel">' +
              '<h4>Koltuk ısıtma</h4>' +
              '<div class="row col"><span>Sürücü</span><div class="seg">' + seatRow('drv', h.seatD) + '</div></div>' +
              '<div class="row col"><span>Yolcu</span><div class="seg">' + seatRow('psg', h.seatP) + '</div></div>' +
              '<div class="row"><span>Hava kalitesi</span><b data-bind="aqiT"></b></div>' +
            '</section>' +
            '<section class="panel stats">' +
              '<div class="kpi"><small>Kabin</small><b data-bind="cabinT"></b></div>' +
              '<div class="kpi"><small>Dış hava</small><b data-bind="outside"></b></div>' +
              '<div class="kpi"><small>PM2,5</small><b data-bind="pmT"></b></div>' +
              '<div class="kpi"><small>Batarya sıcaklığı</small><b data-bind="batT"></b></div>' +
            '</section>' +
          '</div>';
      }

      root.addEventListener('click', function (e) {
        var b = e.target.closest('[data-a]');
        if (!b || !root.contains(b)) return;
        var p = b.getAttribute('data-a').split(':');
        switch (p[0]) {
          case 't':
            c.setHvac(p[1], !c.hvac[p[1]]);
            if (p[1] === 'sync' && c.hvac.sync) c.hvac.psgT = c.hvac.drvT;
            break;
          case 'drv': c.setTemp('drv', parseFloat(p[1])); break;
          case 'psg': c.setTemp('psg', parseFloat(p[1])); break;
          case 'fan': c.hvac.fan = Number(p[1]); break;
          case 'mode': c.setMode(p[1]); break;
          case 'seat': c.hvac[p[1] === 'drv' ? 'seatD' : 'seatP'] = Number(p[2]); break;
        }
        V.saveCar();
        paint();
        V.bindAll(root);
      });
      paint();
    }
  });

  /* ---------- ENERJİ ---------- */
  V.registerApp({
    id: 'energy', name: 'Enerji', icon: 'energy', color: '#3ddc97',
    mount: function (root) {
      var c = V.car, S = V.settings;

      function paint() {
        var mx = Math.max.apply(null, c.days.concat([1])), labs = [];
        for (var i = 0; i < 7; i++) labs.push(V.DAYS_S[new Date(Date.now() - (6 - i) * 86400000).getDay()]);
        var bars = c.days.map(function (v, k) {
          return '<div class="bar' + (k === 6 ? ' today' : '') + '"><div class="bar-track"><i style="height:' +
            Math.max(3, v / mx * 100) + '%"></i></div><small>' + labs[k] + '</small><em>' + V.fmt(v, 1) + '</em></div>';
        }).join('');
        var trips = c.trips.length ? c.trips.slice(0, 6).map(function (t) {
          var d = new Date(t.t);
          return '<div class="row"><div><b>' + V.DAYS_S[d.getDay()] + ' ' + V.hhmm(d) + '</b><small>' +
            V.dist(t.km, 1) + ' · ' + t.dur + ' dk</small></div><div class="right"><b>' +
            V.fmt(t.eff / 10, 1) + ' kWh/100 km</b></div></div>';
        }).join('') : '<div class="empty">Henüz yolculuk kaydı yok. Sürüşü tamamlayıp P vitesine aldığınızda kayıt oluşur.</div>';

        root.innerHTML = V.head('Enerji', 'Batarya, şarj ve tüketim') +
          '<div class="app-body grid-energy">' +
            '<section class="panel bat">' +
              '<div class="ring big-ring"><svg viewBox="0 0 120 120"><circle class="ring-bg" cx="60" cy="60" r="54"/>' +
                '<circle class="ring-fg" cx="60" cy="60" r="54" data-var="soc"/></svg>' +
                '<div class="ring-in"><b data-num="soc" data-fmt="pct"></b><small data-bind="kwhT"></small></div></div>' +
              '<div class="kpis">' +
                '<div class="kpi"><small>Tahmini menzil</small><b data-bind="range"></b></div>' +
                '<div class="kpi"><small>Anlık güç</small><b data-bind="powerT"></b></div>' +
                '<div class="kpi"><small>Batarya sıcaklığı</small><b data-bind="batT"></b></div>' +
                '<div class="kpi"><small>Toplam kilometre</small><b data-bind="odo"></b></div>' +
              '</div>' +
            '</section>' +
            '<section class="panel">' +
              '<div class="row"><div><h4>Şarj kablosu</h4><small data-bind="chargeT"></small></div>' +
                '<button class="switch' + (c.charge.plugged ? ' on' : '') + '" data-a="plug" aria-label="Kablo"></button></div>' +
              '<div class="row col"><span>Hedef şarj: <b data-bind="tgtT"></b></span>' +
                '<input type="range" min="50" max="100" step="5" value="' + c.charge.target + '" data-in="target"></div>' +
              '<div class="seg wrap">' +
                '<button class="' + (c.charge.mode === 'ac' ? 'on' : '') + '" data-a="mode:ac">Ev · AC 11 kW</button>' +
                '<button class="' + (c.charge.mode === 'dc' ? 'on' : '') + '" data-a="mode:dc">Hızlı · DC 110 kW</button>' +
              '</div>' +
              '<div class="btn-row">' + (c.charge.charging ?
                '<button class="btn danger" data-a="stop">Şarjı durdur</button>' :
                '<button class="btn primary" data-a="start">Şarjı başlat</button>') + '</div>' +
            '</section>' +
            '<section class="panel">' +
              '<div class="row"><div><h4>Zamanlanmış şarj</h4><small>Belirlenen saatte otomatik başlar</small></div>' +
                '<button class="switch' + (S.scheduledCharge ? ' on' : '') + '" data-a="sched" aria-label="Zamanlanmış şarj"></button></div>' +
              '<div class="row"><span>Başlangıç saati</span><input type="time" class="time" value="' + S.scheduledAt + '" data-in="time"></div>' +
              '<div class="row"><div><b>Gece tarifesi</b><small>23:00 – 07:00 arası ucuz enerji</small></div>' +
                '<button class="switch' + (S.offPeak ? ' on' : '') + '" data-a="offpeak" aria-label="Gece tarifesi"></button></div>' +
            '</section>' +
            '<section class="panel chart-panel"><h4>Son 7 gün tüketim (kWh)</h4><div class="bars">' + bars + '</div></section>' +
            '<section class="panel"><h4>Son yolculuklar</h4>' + trips + '</section>' +
          '</div>';
      }

      root.addEventListener('click', function (e) {
        var b = e.target.closest('[data-a]');
        if (!b || !root.contains(b)) return;
        var a = b.getAttribute('data-a');
        if (a === 'plug') c.setPlug(!c.charge.plugged);
        else if (a === 'start') c.startCharge();
        else if (a === 'stop') c.stopCharge();
        else if (a === 'sched') V.setSetting('scheduledCharge', !V.settings.scheduledCharge);
        else if (a === 'offpeak') V.setSetting('offPeak', !V.settings.offPeak);
        else if (a.indexOf('mode:') === 0) c.charge.mode = a.split(':')[1];
        V.saveCar();
        paint();
        V.bindAll(root);
      });
      root.addEventListener('input', function (e) {
        var k = e.target.getAttribute('data-in');
        if (k === 'target') { c.charge.target = Number(e.target.value); V.bindAll(root); }
        else if (k === 'time') { V.setSetting('scheduledAt', e.target.value); }
      });
      paint();
    }
  });

  /* ---------- ARAÇ ---------- */
  V.registerApp({
    id: 'car', name: 'Araç', icon: 'car', color: '#8fa6ff',
    mount: function (root) {
      var c = V.car;

      function door(id, label, state) {
        return '<button class="door-btn' + (state ? ' on' : '') + '" data-a="door:' + id + '"><span>' + label +
          '</span><b>' + (state ? 'Açık' : 'Kapalı') + '</b></button>';
      }

      function paint() {
        var gears = ['P', 'R', 'N', 'D'].map(function (g) {
          return '<button class="gear' + (c.gear === g ? ' on' : '') + '" data-a="gear:' + g + '">' + g + '</button>';
        }).join('');
        var light = ['auto', 'on', 'off'].map(function (m) {
          var lbl = { auto: 'Oto', on: 'Açık', off: 'Kapalı' }[m];
          return '<button class="' + (c.lightsMode === m ? 'on' : '') + '" data-a="lights:' + m + '">' + lbl + '</button>';
        }).join('');
        var diag = [
          ['Batarya hücreleri', 'Normal', 'ok'],
          ['Frenler', 'Normal', 'ok'],
          ['Radar ve kameralar', 'Çalışıyor', 'ok'],
          ['Kabin filtresi', c.service.filter < 30 ? 'Değiştirilmeli' : 'Normal', c.service.filter < 30 ? 'warn' : 'ok'],
          ['Yazılım', 'Güncel (' + V.VERSION + ')', 'ok']
        ].map(function (d) {
          return '<div class="row"><span>' + d[0] + '</span><b class="' + d[2] + '">' + d[1] + '</b></div>';
        }).join('');

        root.innerHTML = V.head('Araç', c.model + ' · VIN ' + c.vin, '<span class="pill" data-bind="gear"></span>') +
          '<div class="app-body grid-car">' +
            '<section class="panel stage">' +
              '<div class="car-stage big">' + V.carSvg('big') +
                '<div class="tire tl" data-bind="tireFL"></div><div class="tire tr" data-bind="tireFR"></div>' +
                '<div class="tire bl" data-bind="tireRL"></div><div class="tire br" data-bind="tireRR"></div></div>' +
              '<div class="gears">' + gears + '</div>' +
              '<div class="row"><div><b>El freni</b><small>P vitesinde otomatik devreye girer</small></div>' +
                '<button class="switch' + (c.parkBrake ? ' on' : '') + '" data-a="pbrake" aria-label="El freni"></button></div>' +
            '</section>' +
            '<section class="panel"><h4>Kapılar ve bagaj</h4>' +
              '<div class="door-grid">' + door('fl', 'Sol ön', c.doors.fl) + door('fr', 'Sağ ön', c.doors.fr) +
                door('rl', 'Sol arka', c.doors.rl) + door('rr', 'Sağ arka', c.doors.rr) +
                door('trunk', 'Bagaj', c.trunk) + door('frunk', 'Ön bagaj', c.frunk) + '</div>' +
              '<div class="row"><div><b>Merkezi kilit</b><small data-bind="lockT"></small></div>' +
                '<button class="switch' + (c.locked ? ' on' : '') + '" data-a="lock" aria-label="Merkezi kilit"></button></div>' +
            '</section>' +
            '<section class="panel"><h4>Işıklar ve güvenlik</h4>' +
              '<div class="seg">' + light + '</div>' +
              '<div class="row"><div><b>Sentry modu</b><small>Kilitliyken çevreyi izler</small></div>' +
                '<button class="switch' + (c.sentry ? ' on' : '') + '" data-a="sentry" aria-label="Sentry"></button></div>' +
              '<div class="row"><div><b>Vale modu</b><small>Hız 30 km/s ile sınırlı</small></div>' +
                '<button class="switch' + (c.valet ? ' on' : '') + '" data-a="valet" aria-label="Vale modu"></button></div>' +
              '<div class="row"><div><b>Kabin filtresi</b><small>Kalan ömür</small></div><b>%' + Math.round(c.service.filter) + '</b></div>' +
            '</section>' +
            '<section class="panel"><h4>Lastik basıncı</h4>' +
              '<div class="tires">' +
                '<div><small>Sol ön</small><b data-bind="tireFL"></b></div><div><small>Sağ ön</small><b data-bind="tireFR"></b></div>' +
                '<div><small>Sol arka</small><b data-bind="tireRL"></b></div><div><small>Sağ arka</small><b data-bind="tireRR"></b></div>' +
              '</div><small>Hedef 42 psi · 36 psi altı uyarı verir</small>' +
            '</section>' +
            '<section class="panel"><h4>Bakım ve yazılım</h4>' +
              '<div class="row"><span>Yazılım</span><b>Veritak OS ' + V.VERSION + ' (' + V.BUILD + ')</b></div>' +
              '<div class="row"><span>Sonraki bakım</span><b>' + V.grp(Math.max(0, c.service.nextKm - c.odo)) + ' km sonra</b></div>' +
              '<div class="row"><span>Yolculuk sayacı</span><b data-bind="tripT"></b></div>' +
              '<div class="btn-row"><button class="btn" data-a="resettrip">Yolculuk sayacını sıfırla</button></div>' +
            '</section>' +
            '<section class="panel"><h4>Sistem teşhisi</h4>' + diag + '</section>' +
          '</div>';
      }

      root.addEventListener('click', function (e) {
        var b = e.target.closest('[data-a]');
        if (!b || !root.contains(b)) return;
        var p = b.getAttribute('data-a').split(':');
        switch (p[0]) {
          case 'door':
            if (p[1] === 'trunk' || p[1] === 'frunk') c.setDoor(p[1], !c[p[1]]);
            else c.setDoor(p[1], !c.doors[p[1]]);
            break;
          case 'gear': c.setGear(p[1]); break;
          case 'pbrake': c.setParkBrake(!c.parkBrake); break;
          case 'lock': c.setLock(!c.locked); break;
          case 'lights': c.setLights(p[1]); break;
          case 'sentry': c.setSentry(!c.sentry); break;
          case 'valet': c.setValet(!c.valet); break;
          case 'resettrip': c.resetTrip(); break;
        }
        V.saveCar();
        paint();
        V.bindAll(root);
      });
      paint();
    }
  });

  /* ---------- SÜRÜŞ ---------- */
  V.registerApp({
    id: 'drive', name: 'Sürüş', icon: 'drive', color: '#ff5c8a',
    mount: function (root, ctx) {
      var c = V.car, S = V.settings;
      var objs = [], last = performance.now(), canvas = null, raf = 0;

      function paint() {
        var gears = ['P', 'R', 'N', 'D'].map(function (g) {
          return '<button class="gear' + (c.gear === g ? ' on' : '') + '" data-a="gear:' + g + '">' + g + '</button>';
        }).join('');
        var modes = [['sakin', 'Sakin'], ['standard', 'Standart'], ['sport', 'Sport']].map(function (m) {
          return '<button class="' + (S.driveMode === m[0] ? 'on' : '') + '" data-a="drive:' + m[0] + '">' + m[1] + '</button>';
        }).join('');
        var regen = [0, 1, 2, 3].map(function (n) {
          return '<button class="' + (S.regen === n ? 'on' : '') + '" data-a="regen:' + n + '">' + n + '</button>';
        }).join('');
        var follow = [1, 2, 3, 4, 5].map(function (n) {
          return '<button class="' + (S.followDist === n ? 'on' : '') + '" data-a="follow:' + n + '">' + n + '</button>';
        }).join('');

        root.innerHTML = V.head('Sürüş', 'Hız, vites ve sürüş yardımcıları',
          '<button class="btn ' + (c.demo ? 'danger' : 'primary') + '" data-a="demo">' + (c.demo ? 'Demo sürüşü durdur' : 'Demo sürüşü başlat') + '</button>') +
          '<div class="app-body grid-drive">' +
            '<section class="panel speed-panel">' +
              '<div class="speed"><b data-num="speed" data-fmt="spd">0</b><small data-bind="spdU">km/s</small></div>' +
              '<div class="target"><span>Hedef</span> <b data-bind="targetT"></b> <span data-bind="spdU">km/s</span>' + (c.cruise ? ' · <span class="ok">Seyir aktif</span>' : '') + '</div>' +
              '<div class="gears">' + gears + '</div>' +
              '<div class="adj"><button class="round" data-a="adj:-10">−10</button><button class="round" data-a="adj:-5">−5</button>' +
                '<button class="round" data-a="adj:5">+5</button><button class="round" data-a="adj:10">+10</button></div>' +
              '<div class="row"><div><b>Seyir modu</b><small>Seçilen hızı korur</small></div>' +
                '<button class="switch' + (c.cruise ? ' on' : '') + '" data-a="cruise" aria-label="Seyir modu"></button></div>' +
              '<div class="row col"><span>Sürüş modu</span><div class="seg">' + modes + '</div></div>' +
              '<div class="row col"><span>Rejeneratif fren</span><div class="seg">' + regen + '</div></div>' +
            '</section>' +
            '<section class="panel radar-panel"><canvas id="radarCv"></canvas>' +
              '<div class="radar-legend"><span>Radar: 140 m</span><span data-bind="radarT"></span></div></section>' +
            '<section class="panel">' +
              '<h4>Sürüş yardımcıları</h4>' +
              settingRow('laneAssist', 'Şerit takip (LKA)', 'Şeritten ayrılınca uyarır') +
              settingRow('speedWarn', 'Hız sınırı uyarısı', 'Sınırı aşınca bildirir') +
              settingRow('autoPark', 'Otomatik P vitesi', 'Durunca P vitesine alır') +
              '<div class="row col"><span>Takip mesafesi</span><div class="seg">' + follow + '</div></div>' +
              '<div class="row"><div><b>Vale modu</b><small>Hız 30 km/s ile sınırlı</small></div>' +
                '<button class="switch' + (c.valet ? ' on' : '') + '" data-a="valet" aria-label="Vale modu"></button></div>' +
            '</section>' +
            '<section class="panel"><h4>Özet</h4>' +
              '<div class="kpi"><small>Yolculuk</small><b data-bind="tripT"></b></div>' +
              '<div class="kpi"><small>Anlık güç</small><b data-bind="powerT"></b></div>' +
              '<div class="kpi"><small>Batarya</small><b data-bind="socT"></b></div>' +
              '<div class="kpi"><small>Tahmini menzil</small><b data-bind="range"></b></div>' +
            '</section>' +
          '</div>';
        canvas = root.querySelector('#radarCv');
      }

      function drawRadar(now) {
        raf = requestAnimationFrame(drawRadar);
        if (!canvas || !canvas.getContext) return;
        var dt = Math.min(0.1, (now - last) / 1000);
        last = now;
        var w = canvas.clientWidth, h = canvas.clientHeight;
        if (!w || !h) return;
        if (canvas.width !== w) canvas.width = w;
        if (canvas.height !== h) canvas.height = h;
        var g = canvas.getContext('2d');
        var acc = getComputedStyle(root).getPropertyValue('--accent').trim() || '#36d6ff';

        if (c.speed > 5 && objs.length < 5 && Math.random() < 0.025) {
          objs.push({ lane: Math.floor(Math.random() * 3) - 1, d: 70 + Math.random() * 60, sp: 20 + Math.random() * 90 });
        }
        objs.forEach(function (o) { o.d += (o.sp - c.speed) / 3.6 * dt; });
        objs = objs.filter(function (o) { return o.d > -10 && o.d < 150; });
        V.radarCount = objs.length;

        g.clearRect(0, 0, w, h);
        var cx = w / 2, bottom = h * 0.88, top = h * 0.06;
        function py(d) { return bottom - (bottom - top) * Math.min(1, d / 150); }
        function sc(d) { return 1 - 0.7 * Math.min(1, d / 150); }

        g.fillStyle = 'rgba(255,255,255,0.035)';
        g.beginPath();
        g.moveTo(cx - w * 0.36, bottom); g.lineTo(cx - w * 0.1, top);
        g.lineTo(cx + w * 0.1, top); g.lineTo(cx + w * 0.36, bottom);
        g.closePath(); g.fill();

        var off = (now / (900 - c.speed * 3)) % 1;
        g.setLineDash([22, 26]);
        g.lineDashOffset = -off * 48;
        g.strokeStyle = 'rgba(255,255,255,0.35)';
        g.lineWidth = 2;
        [-0.36, -0.12, 0.12, 0.36].forEach(function (k) {
          g.beginPath();
          g.moveTo(cx + k * w * 0.9 * (k < 0 ? 1 : 1), bottom);
          g.lineTo(cx + k * w * 0.28, top);
          g.stroke();
        });
        g.setLineDash([]);

        objs.slice().sort(function (a, b) { return b.d - a.d; }).forEach(function (o) {
          var x = cx + o.lane * w * 0.24 * sc(o.d), y = py(o.d), s = sc(o.d);
          g.fillStyle = 'rgba(255,90,106,' + (0.35 + 0.55 * (1 - o.d / 150)) + ')';
          g.beginPath();
          if (g.roundRect) g.roundRect(x - 26 * s, y - 16 * s, 52 * s, 32 * s, 8 * s);
          else g.rect(x - 26 * s, y - 16 * s, 52 * s, 32 * s);
          g.fill();
        });

        g.fillStyle = acc;
        g.beginPath();
        if (g.roundRect) g.roundRect(cx - 30, bottom - 2, 60, 46, 12); else g.rect(cx - 30, bottom - 2, 60, 46);
        g.fill();
        if (c.speed > 0.5) {
          g.strokeStyle = acc; g.globalAlpha = 0.25; g.lineWidth = 3;
          g.beginPath(); g.moveTo(cx, bottom - 6); g.lineTo(cx, bottom - 6 - Math.min(90, c.speed * 0.9)); g.stroke();
          g.globalAlpha = 1;
        }
      }

      root.addEventListener('click', function (e) {
        var b = e.target.closest('[data-a]');
        if (!b || !root.contains(b)) return;
        var p = b.getAttribute('data-a').split(':');
        switch (p[0]) {
          case 'demo': if (c.demo) c.stopDemo(); else c.startDemo(); break;
          case 'gear': c.setGear(p[1]); break;
          case 'adj': c.adjust(Number(p[1])); break;
          case 'cruise': c.setCruise(!c.cruise); break;
          case 'drive': V.setSetting('driveMode', p[1]); break;
          case 'regen': V.setSetting('regen', Number(p[1])); break;
          case 'follow': V.setSetting('followDist', Number(p[1])); break;
          case 'stog': V.setSetting(p[1], !V.settings[p[1]]); break;
          case 'valet': c.setValet(!c.valet); break;
        }
        V.saveCar();
        paint();
        V.bindAll(root);
      });

      // stog için ayar satırları e.target üzerinden okunur (aşağıdaki işleyici data-a 'stog:key' değerini çözer)
      paint();
      raf = requestAnimationFrame(drawRadar);
      ctx.addCleanup(function () { cancelAnimationFrame(raf); V.radarCount = 0; });
    }
  });
})(window.Veritak = window.Veritak || {});
