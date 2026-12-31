/* Veritak OS 0.10 · araç simülasyonu: batarya, sürüş, şarj, iklim, kapılar,
   lastikler, rota ve araç komutları. Gerçek bir araca bağlı değildir. */
(function (V) {
  'use strict';

  var DEF = {
    model: 'Veritak V1 Uzun Menzil AWD', vin: 'VRT1V0A00010842', software: V.VERSION,
    odo: 12840.6, soc: 82.4, capKwh: 82, baseWh: 165,
    locked: true, sentry: false, valet: false, parkBrake: true,
    gear: 'P', speed: 0, target: 0, cruise: false, cruiseSpeed: 90,
    lightsMode: 'auto', lightsOn: false, power: 0, batT: 24,
    kwhTrip: 0, tripKm: 0, tripStart: 0, tripActive: false, trips: [],
    days: [6.1, 8.4, 5.2, 9.7, 4.8, 7.3, 0], dayKey: '', lastSched: '',
    outside: 14.5, cabin: 21,
    doors: { fl: false, fr: false, rl: false, rr: false },
    trunk: false, frunk: false,
    hvac: { on: true, ac: true, fan: 3, mode: 'Oto', recirc: false, defF: false, defR: false, wheel: false,
      drvT: 21.5, psgT: 21.5, sync: true, seatD: 0, seatP: 0 },
    charge: { plugged: false, charging: false, target: 80, mode: 'ac', kw: 0 },
    tires: { fl: 42.1, fr: 41.8, rl: 41.5, rr: 42.4 },
    service: { nextKm: 15000, filter: 76 },
    flags: { filterWarned: false, serviceWarned: false },
    pos: { x: 5, y: 6 }, nav: null, navAlong: 0, demo: false, demoT: 6, parkWhenStopped: false,
    cost: 0, front: { on: false, t: 0 }, laneT: 200, speedAlert: false
  };
  V.CAR_DEFAULT = DEF;

  var saved = V.load('car', null);
  var car = V.car = saved ? Object.assign(V.clone(DEF), saved) : V.clone(DEF);
  // Açılışta güvenli başlangıç: araç park halinde başlar.
  car.speed = 0; car.target = 0; car.cruise = false; car.gear = 'P'; car.parkBrake = true;
  car.demo = false; car.nav = null; car.navAlong = 0; car.power = 0; car.charge.kw = 0;
  car.parkWhenStopped = false;
  if (!car.days || car.days.length !== 7) car.days = V.clone(DEF.days);
  if (!car.trips) car.trips = [];

  var ACC = { sakin: 7, standard: 11, sport: 18 };
  var MODE_F = { sakin: 0.94, standard: 1, sport: 1.12 };

  function warn(body) { V.toast({ title: 'Uyarı', body: body, icon: 'shield', sfx: 'warn' }); return false; }

  /* ---------- rota yardımcıları (harita birimi = km, Manhattan) ---------- */
  V.routeLen = function (pts) {
    var L = 0;
    for (var i = 1; i < pts.length; i++) L += Math.abs(pts[i].x - pts[i - 1].x) + Math.abs(pts[i].y - pts[i - 1].y);
    return L;
  };
  V.routePoint = function (pts, d) {
    for (var i = 1; i < pts.length; i++) {
      var seg = Math.abs(pts[i].x - pts[i - 1].x) + Math.abs(pts[i].y - pts[i - 1].y);
      if (d <= seg) {
        var t = seg ? d / seg : 0;
        return { x: pts[i - 1].x + (pts[i].x - pts[i - 1].x) * t, y: pts[i - 1].y + (pts[i].y - pts[i - 1].y) * t };
      }
      d -= seg;
    }
    return pts[pts.length - 1];
  };
  V.rangeKm = function () { return (car.soc / 100 * car.capKwh) / 0.172; };
  V.eta = function () {
    if (!car.nav) return null;
    var rem = Math.max(0, car.nav.total - car.navAlong);
    var v = car.speed > 5 ? car.speed : 40;
    return { km: rem, min: Math.max(1, Math.round(rem / v * 60)) };
  };

  /* ---------- komutlar ---------- */
  var M = {};

  M.setLock = function (on) {
    if (car.locked === on) return true;
    car.locked = on;
    if (V.fx) V.fx.sfx(on ? 'lock' : 'unlock');
    V.notify(on ? 'Araç kilitlendi' : 'Araç kilidi açıldı',
      on ? 'Kapılar ve bagaj kilitli. Sentry ' + (car.sentry ? 'açık.' : 'kapalı.') : 'Kapılar açıldı.',
      { app: 'Araç', icon: on ? 'lock' : 'unlock' });
    return true;
  };

  M.setDoor = function (id, open) {
    if (car.speed > 1) return warn('Araç hareket halindeyken kapı veya bagaj açılamaz.');
    if (id === 'trunk' || id === 'frunk') car[id] = open;
    else car.doors[id] = open;
    return true;
  };

  M.setGear = function (g) {
    if (g === car.gear) return true;
    if (g === 'D' && car.charge.plugged) return warn('Şarj kablosu takılıyken D vitesi seçilemez.');
    if (g === 'R' && car.speed > 3) return warn('Geri vites için araç durmalı.');
    if (g === 'P' && car.speed > 3) return warn('Park için araç durmalı.');
    car.gear = g;
    if (g === 'P') { car.target = 0; car.cruise = false; car.demo = false; car.parkBrake = true; }
    if (g === 'N') { car.target = 0; car.cruise = false; }
    if (g === 'D') car.parkBrake = false;
    if (g === 'R') { car.parkBrake = false; car.target = 0; car.cruise = false; }
    return true;
  };

  M.setParkBrake = function (on) {
    if (on && car.speed > 3) return warn('El freni hareket halindeyken çekilemez.');
    car.parkBrake = on;
    if (on) { car.target = 0; car.cruise = false; }
    return true;
  };

  M.setCruise = function (on) {
    if (!on) { car.cruise = false; return true; }
    if (car.gear !== 'D') return warn('Seyir modu için D vitesi seçin.');
    car.cruiseSpeed = Math.max(30, Math.round(car.speed / 5) * 5) || 50;
    car.cruise = true;
    car.target = car.cruiseSpeed;
    return true;
  };

  M.adjust = function (d) {
    if (d > 0 && car.gear !== 'D') M.setGear('D');
    if (car.gear !== 'D') return warn('Hız ayarı için D vitesi seçin.');
    car.cruise = false;
    car.target = V.clamp(Math.round(car.target + d), 0, car.valet ? 30 : 130);
    return true;
  };

  M.setHvac = function (k, v) { car.hvac[k] = v; return true; };

  M.setTemp = function (who, d) {
    var h = car.hvac;
    var nv = function (v) { return Math.round(V.clamp(v + d, 16, 28) * 2) / 2; };
    if (who === 'drv' || h.sync) {
      h.drvT = nv(h.drvT);
      if (h.sync) h.psgT = h.drvT;
    } else {
      h.psgT = nv(h.psgT);
    }
    return true;
  };

  M.setMode = function (m) {
    var h = car.hvac;
    h.mode = m;
    h.defF = (m === 'Cam');
    if (m === 'Oto') h.recirc = false;
    return true;
  };

  M.cycleFan = function () { car.hvac.fan = car.hvac.fan % 7 + 1; return true; };
  M.cycleSeat = function (who) {
    var k = who === 'psg' ? 'seatP' : 'seatD';
    car.hvac[k] = (car.hvac[k] + 1) % 4;
    return true;
  };

  M.setPlug = function (on) {
    if (on) {
      if (car.speed > 1) return warn('Araç hareket halindeyken kablo takılamaz.');
      car.charge.plugged = true;
      V.notify('Şarj kablosu bağlandı', 'Hedef %' + car.charge.target + ' · ' +
        (car.charge.mode === 'dc' ? 'Hızlı şarj (DC)' : 'Ev şarjı (AC 11 kW)'), { app: 'Enerji', icon: 'energy' });
    } else {
      car.charge.plugged = false;
      car.charge.charging = false;
    }
    return true;
  };

  M.startCharge = function () {
    if (!car.charge.plugged) return warn('Önce şarj kablosunu bağlayın.');
    if (car.soc >= car.charge.target) return warn('Hedef şarj seviyesine ulaşıldı.');
    car.charge.charging = true;
    V.notify('Şarj başladı', 'Mod: ' + (car.charge.mode === 'dc' ? 'DC 110 kW' : 'AC 11 kW') +
      ' · hedef %' + car.charge.target, { app: 'Enerji', icon: 'energy' });
    return true;
  };

  M.stopCharge = function () { car.charge.charging = false; car.charge.kw = 0; return true; };

  M.setLights = function (mode) { car.lightsMode = mode; return true; };

  M.setSentry = function (on) {
    car.sentry = on;
    V.notify(on ? 'Sentry modu açık' : 'Sentry modu kapalı',
      on ? 'Kamera ve radar, kilitli aracın çevresini izliyor.' : 'Çevre izleme durduruldu.',
      { app: 'Araç', icon: 'shield' });
    return true;
  };

  M.setValet = function (on) {
    car.valet = on;
    if (on && car.target > 30) car.target = 30;
    V.notify(on ? 'Vale modu açık' : 'Vale modu kapalı',
      on ? 'Hız 30 km/s ile sınırlı, kişisel veriler gizli.' : 'Tüm sürüş özellikleri geri geldi.',
      { app: 'Araç', icon: 'user' });
    return true;
  };

  M.startDemo = function () {
    if (car.charge.plugged) return warn('Kablo takılıyken sürüş başlatılamaz.');
    if (car.nav && car.navAlong >= car.nav.total) { car.nav = null; }
    car.parkBrake = false;
    car.gear = 'D';
    car.demo = true;
    car.demoT = 2;
    car.target = car.valet ? 30 : 40;
    car.parkWhenStopped = false;
    V.notify('Sürüş başladı', car.nav ? 'Rota takip ediliyor: ' + car.nav.name : 'Serbest sürüş simülasyonu.',
      { app: 'Sürüş', icon: 'drive' });
    return true;
  };

  M.stopDemo = function () {
    car.demo = false;
    car.cruise = false;
    car.target = 0;
    car.parkWhenStopped = true;
    V.notify('Sürüş durduruldu', 'Araç yavaşlıyor, durunca P vitesine alınacak.', { app: 'Sürüş', icon: 'drive', silent: true });
    return true;
  };

  M.navTo = function (dest) {
    var p = car.pos;
    var raw = [{ x: p.x, y: p.y }, { x: dest.x, y: p.y }, { x: dest.x, y: dest.y }];
    var pts = [raw[0]];
    for (var i = 1; i < raw.length; i++) {
      var a = pts[pts.length - 1], b = raw[i];
      if (Math.abs(a.x - b.x) + Math.abs(a.y - b.y) > 0.01) pts.push(b);
    }
    var total = V.routeLen(pts);
    if (total < 0.05) { V.notify('Zaten hedeftesiniz', dest.name, { app: 'Navigasyon', icon: 'pin' }); return true; }
    car.nav = { id: dest.id, name: dest.name, pts: pts, total: total, type: dest.type };
    car.navAlong = 0;
    V.notify('Rota hazır', dest.name + ' · ' + V.dist(total, 1), { app: 'Navigasyon', icon: 'nav' });
    return true;
  };

  M.navStop = function () { car.nav = null; car.navAlong = 0; return true; };

  M.resetTrip = function () { car.tripKm = 0; car.kwhTrip = 0; return true; };

  // Yöntemleri nesneye ekle (JSON kaydında işlevler yer almaz).
  Object.keys(M).forEach(function (k) { car[k] = M[k]; });

  /* ---------- simülasyon adımı ---------- */
  function hvacKw() {
    var h = car.hvac;
    if (!h.on) return 0.05;
    var kw = 0.2 + h.fan * 0.14;
    if (h.ac) kw += car.cabin > h.drvT + 0.3 ? 1.3 : 0.25;
    else kw += car.cabin < h.drvT - 0.3 ? 1.9 : 0.2;
    kw += (h.seatD + h.seatP) * 0.09 + (h.wheel ? 0.08 : 0) + (h.defF ? 0.22 : 0) + (h.defR ? 0.12 : 0);
    return kw;
  }

  function moveAlongRoute(dKm) {
    if (!car.nav) return;
    car.navAlong += dKm;
    if (car.navAlong >= car.nav.total) {
      var end = car.nav.pts[car.nav.pts.length - 1];
      car.pos = { x: end.x, y: end.y };
      V.notify('Hedefe ulaşıldı', car.nav.name, { app: 'Navigasyon', icon: 'pin' });
      car.nav = null;
      car.navAlong = 0;
      if (car.demo) { car.demo = false; car.target = 0; car.parkWhenStopped = true; }
      return;
    }
    car.pos = V.routePoint(car.nav.pts, car.navAlong);
  }

  function step(dt) {
    var S = V.settings, prev = car.speed, now = new Date();

    if (car.demo) {
      car.demoT -= dt;
      if (car.demoT <= 0) {
        car.demoT = V.rnd(8, 16);
        var pick = [30, 50, 50, 70, 70, 90, 110];
        car.target = pick[Math.floor(Math.random() * pick.length)];
        if (car.gear !== 'D') { car.gear = 'D'; car.parkBrake = false; }
      }
    }
    if (car.valet && car.target > 30) car.target = 30;
    if (car.cruise && car.gear === 'D') car.target = car.cruiseSpeed;

    // Trafik: önde yavaşlayan araç; takip mesafesi takip hızını ve frenleme sertliğini belirler
    var tgt = car.target;
    if (S.traffic && car.gear === 'D' && !car.parkBrake && car.speed > 45 && !car.front.on && Math.random() < 0.02 * dt) {
      car.front = { on: true, t: V.rnd(6, 12) };
      V.notify('Önde yavaşlayan araç', 'Takip mesafesi ' + S.followDist + ' sn · takip hızı ' +
        V.fmt(V.speedNum(Math.min(car.target, 35 + S.followDist * 8)), 0) + ' ' + V.speedU(),
        { app: 'Sürüş', icon: 'drive', silent: true });
    }
    if (car.front.on) {
      car.front.t -= dt;
      if (car.front.t <= 0) car.front.on = false;
      tgt = Math.min(tgt, 35 + S.followDist * 8);
    }

    // Hız dinamiği
    if (car.gear === 'D' && !car.parkBrake) {
      if (car.speed < tgt) car.speed = Math.min(tgt, car.speed + (ACC[S.driveMode] || 11) * dt);
      else if (car.speed > tgt) car.speed = Math.max(tgt, car.speed - (2 + S.regen * 1.6) * (car.front.on ? 1.6 : 1) * dt);
    } else {
      car.speed = Math.max(0, car.speed - 30 * dt);
    }
    if (car.speed < 0.05) car.speed = 0;
    if (car.speed > 200) car.speed = 200;

    // Hız uyarısı ve şerit takip bildirimi (sürüş ayarlarına bağlı)
    if (S.speedWarn && car.speed > S.speedLimitWarn && !car.speedAlert) {
      car.speedAlert = true;
      V.notify('Hız uyarısı', 'Hız ' + Math.round(V.speedNum(car.speed)) + ' ' + V.speedU() + ', eşik ' +
        Math.round(V.speedNum(S.speedLimitWarn)) + ' ' + V.speedU(), { app: 'Sürüş', icon: 'shield', sfx: 'warn' });
    } else if (car.speed < S.speedLimitWarn - 10) {
      car.speedAlert = false;
    }
    car.laneT -= dt;
    if (car.laneT <= 0) {
      car.laneT = V.rnd(180, 300);
      if (S.laneAssist && car.speed > 60) {
        V.notify('Şerit takip', 'Şerit çizgileri algılandı, araç şeridinde ortalandı.', { app: 'Sürüş', icon: 'drive', silent: true });
      }
    }

    // Mesafe ve rota
    var dKm = car.speed * dt / 3600;
    car.odo += dKm;
    if (dKm > 0) { car.tripKm += dKm; moveAlongRoute(dKm); }
    if (car.speed > 0 && !car.tripActive) { car.tripActive = true; car.tripStart = Date.now(); }

    // Enerji
    var decel = Math.max(0, (prev - car.speed) / dt);
    var driveKw = car.speed > 0 ? (128 + 0.0042 * car.speed * car.speed) * (MODE_F[S.driveMode] || 1) * car.speed / 1000 : 0;
    var regenKw = decel > 0.3 ? -S.regen * 1.1 : 0;
    var aux = 0.42 + (car.sentry && car.locked ? 0.18 : 0);
    var net = driveKw + aux + hvacKw() + regenKw;

    if (car.charge.charging) {
      var kw = car.charge.mode === 'dc' ? 110 : 11;
      if (car.soc > 80) kw *= 0.55;
      if (car.soc > 92) kw *= 0.5;
      car.charge.kw = kw;
      car.power = -kw;
      var tariff = (S.offPeak && (now.getHours() >= 23 || now.getHours() < 7)) ? 2.4 : 4.8;
      car.cost = (car.cost || 0) + kw * dt / 3600 * tariff;
      car.soc = Math.min(100, car.soc + kw * dt / 3600 / car.capKwh * 100);
      if (car.soc >= car.charge.target - 0.01) {
        car.charge.charging = false;
        car.charge.kw = 0;
        V.notify('Şarj tamamlandı', 'Batarya %' + car.charge.target + ' seviyesine ulaştı.', { app: 'Enerji', icon: 'energy' });
      }
    } else {
      car.charge.kw = 0;
      car.power = net;
      var used = net * dt / 3600;
      car.soc = V.clamp(car.soc - used / car.capKwh * 100, 0, 100);
      if (used > 0) {
        car.days[6] += used;
        if (car.speed > 0) car.kwhTrip += used;
      }
    }

    // İklim
    var h = car.hvac;
    if (h.on) car.cabin += V.clamp(h.drvT - car.cabin, -2, 2) * 0.05 * dt * (0.5 + h.fan * 0.1);
    car.cabin += (car.outside - car.cabin) * 0.004 * dt;
    car.batT += ((22 + car.speed / 9 + (car.charge.charging ? 7 : 0)) - car.batT) * 0.03 * dt;
    if (Math.random() < 0.002) car.outside = V.clamp(car.outside + (Math.random() - 0.5) * 0.4, 2, 34);

    // Lastikler, filtre, bakım
    ['fl', 'fr', 'rl', 'rr'].forEach(function (k) {
      car.tires[k] = V.clamp(car.tires[k] + (Math.random() - 0.5) * 0.04 + (car.speed > 60 ? 0.003 : 0) - (car.tires[k] > 42.5 ? 0.002 : 0), 30, 50);
    });
    car.service.filter = Math.max(0, car.service.filter - dKm * 0.0009 - 0.00002 * dt);
    if (car.service.filter <= 20 && !car.flags.filterWarned) {
      car.flags.filterWarned = true;
      V.notify('Kabin filtresi değişmeli', 'Filtre ömrü %' + Math.round(car.service.filter) + '. Servis randevusu önerilir.', { app: 'Araç', icon: 'info' });
    }
    if (car.odo >= car.service.nextKm && !car.flags.serviceWarned) {
      car.flags.serviceWarned = true;
      V.notify('Periyodik bakım zamanı', 'Kilometre sınırına ulaşıldı.', { app: 'Araç', icon: 'info' });
    }

    // Sentry
    if (car.sentry && car.locked && car.gear === 'P' && Math.random() < 0.0015) {
      V.notify('Sentry: hareket algılandı', 'Araç çevresinde hareket var. Kamera kaydı başlatıldı.', { app: 'Araç', icon: 'shield' });
    }

    // Işıklar
    var hr = now.getHours();
    car.lightsOn = car.lightsMode === 'on' || (car.lightsMode === 'auto' && (hr >= 19 || hr < 7));

    // Zamanlanmış şarj
    var hm = V.hhmm(now);
    if (S.scheduledCharge && car.charge.plugged && !car.charge.charging && car.soc < car.charge.target &&
        hm === S.scheduledAt && car.lastSched !== hm) {
      car.lastSched = hm;
      M.startCharge();
    }

    // Yolculuk kaydı: P vitesine alınınca biter
    if (car.tripActive && car.speed === 0 && car.gear === 'P') {
      if (car.tripKm > 0.05) {
        car.trips.unshift({
          t: Date.now(), km: car.tripKm, kwh: car.kwhTrip,
          dur: Math.max(1, Math.round((Date.now() - car.tripStart) / 60000)),
          eff: car.tripKm > 0 ? car.kwhTrip * 1000 / car.tripKm : 0
        });
        if (car.trips.length > 30) car.trips.length = 30;
      }
      car.tripActive = false; car.tripKm = 0; car.kwhTrip = 0;
    }

    // Otomatik P
    if (car.speed === 0 && car.gear === 'D' && car.target === 0 && !car.cruise && !car.demo &&
        (car.parkWhenStopped || S.autoPark)) {
      car.gear = 'P'; car.parkBrake = true; car.parkWhenStopped = false;
    }

    // Gün değişimi
    var dk = now.toDateString();
    if (car.dayKey !== dk) {
      if (car.dayKey) { car.days.shift(); car.days.push(0); }
      car.dayKey = dk;
    }
    if (car.soc < 0) car.soc = 0;
  }
  V.on('step', step);

  /* ---------- bağlamalar (ana ekran ve uygulamalar için) ---------- */
  var B = V.binders;
  function fracArc() { return (car.hvac.drvT - 16) / 12; }
  B.soc = function () { return car.soc; };
  B.socT = function () { return Math.round(car.soc) + '%'; };
  B.range = function () { return V.dist(V.rangeKm(), 0); };
  B.outside = function () { return Math.round(car.outside) + '°'; };
  B.cabinT = function () { return Math.round(car.cabin) + '°'; };
  B.drvT = function () { return V.fmt(car.hvac.drvT, 1) + '°'; };
  B.psgT = function () { return V.fmt(car.hvac.psgT, 1) + '°'; };
  B.drvFrac = fracArc;
  B.fanT = function () { return car.hvac.fan; };
  B.hvacT = function () { return car.hvac.on ? 'Açık' : 'Kapalı'; };
  B.modeT = function () { return car.hvac.mode; };
  B.seatT = function () {
    var a = car.hvac.seatD, b = car.hvac.seatP;
    if (!a && !b) return 'Koltuk kapalı';
    return 'Koltuk ' + (a ? 'S' + a : '') + (a && b ? ' · ' : '') + (b ? 'Y' + b : '');
  };
  B.seatDT = function () { return car.hvac.seatD ? 'S' + car.hvac.seatD : ''; };
  B.aqiT = function () { return car.hvac.recirc ? 'Çok iyi' : 'İyi'; };
  B.pmT = function () { return (car.hvac.recirc ? 2 : 4) + ' µg'; };
  B.speed = function () { return car.speed; };
  B.spdU = function () { return V.speedU(); };
  B.targetT = function () { return Math.round(V.speedNum(car.cruise ? car.cruiseSpeed : car.target)); };
  B.gear = function () { return car.gear; };
  B.odo = function () { return V.grp(V.distNum(car.odo)) + ' ' + V.distU(); };
  B.lockT = function () { return car.locked ? 'Kilitli' : 'Açık'; };
  B.carLocked = function () { return car.locked; };
  B.sentryT = function () { return car.sentry ? 'Açık' : 'Kapalı'; };
  B.valetT = function () { return car.valet ? 'Açık' : 'Kapalı'; };
  B.parkBrake = function () { return car.parkBrake; };
  B.cruiseOn = function () { return car.cruise; };
  B.lightsOn = function () { return car.lightsOn; };
  B.doorFL = function () { return car.doors.fl; };
  B.doorFR = function () { return car.doors.fr; };
  B.doorRL = function () { return car.doors.rl; };
  B.doorRR = function () { return car.doors.rr; };
  B.trunk = function () { return car.trunk; };
  B.frunk = function () { return car.frunk; };
  B.anyDoor = function () { return car.doors.fl || car.doors.fr || car.doors.rl || car.doors.rr || car.trunk || car.frunk; };
  B.tireFL = function () { return V.fmt(car.tires.fl, 1) + ' psi'; };
  B.tireFR = function () { return V.fmt(car.tires.fr, 1) + ' psi'; };
  B.tireRL = function () { return V.fmt(car.tires.rl, 1) + ' psi'; };
  B.tireRR = function () { return V.fmt(car.tires.rr, 1) + ' psi'; };
  B.tripT = function () { return V.dist(car.tripKm, 1); };
  B.costT = function () { return '₺' + V.fmt(car.cost || 0, 2); };
  B.chargeT = function () {
    var c = car.charge;
    return c.charging ? 'Şarj ediliyor' : c.plugged ? 'Bağlı' : 'Bağlı değil';
  };
  B.chargeOn = function () { return car.charge.charging; };
  B.plugged = function () { return car.charge.plugged; };
  B.tgtT = function () { return car.charge.target + '%'; };
  B.powerT = function () {
    if (car.charge.charging) return '+' + V.fmt(car.charge.kw, 1) + ' kW';
    if (car.power < -0.05) return 'Geri kazanım ' + V.fmt(-car.power, 1) + ' kW';
    return V.fmt(car.power, 1) + ' kW';
  };
  B.batT = function () { return Math.round(car.batT) + '°'; };
  B.navDest = function () { return car.nav ? car.nav.name : 'Hedef seçin'; };
  B.navInfo = function () {
    var e = V.eta();
    return e ? V.dist(e.km, 1) + ' kaldı' : 'Ev, iş veya şarj istasyonu';
  };
  B.navEta = function () { var e = V.eta(); return e ? 'ETA ' + e.min + ' dk' : 'Rota yok'; };

  /* ---------- araç görseli (üstten görünüm) ---------- */
  // Her çağrı kendi gradyan kimliklerini üretir; böylece aynı sayfadaki birden çok araç görseli çakışmaz.
  var svgN = 0;
  V.carSvg = function (cls) {
    var id = 'cs' + (++svgN);
    return '<svg class="car-svg ' + (cls || '') + '" viewBox="0 0 200 360" aria-label="Araç görünümü">' +
      '<defs>' +
        '<linearGradient id="' + id + 'b" x1="0" y1="0" x2="1" y2="0">' +
          '<stop offset="0" style="stop-color:var(--car-c)"/><stop offset=".36" style="stop-color:var(--car-a)"/>' +
          '<stop offset=".5" style="stop-color:var(--car-b)"/><stop offset=".64" style="stop-color:var(--car-a)"/>' +
          '<stop offset="1" style="stop-color:var(--car-c)"/></linearGradient>' +
        '<linearGradient id="' + id + 'g" x1="0" y1="0" x2="0" y2="1">' +
          '<stop offset="0" stop-color="#9fd4ff" stop-opacity=".6"/><stop offset=".55" stop-color="#2a4166" stop-opacity=".72"/>' +
          '<stop offset="1" stop-color="#0c1628" stop-opacity=".88"/></linearGradient>' +
        '<radialGradient id="' + id + 's"><stop offset="0" stop-color="#000" stop-opacity=".7"/><stop offset="1" stop-color="#000" stop-opacity="0"/></radialGradient>' +
      '</defs>' +
      '<ellipse cx="100" cy="350" rx="98" ry="16" fill="url(#' + id + 's)"/>' +
      '<rect class="wheel" x="22" y="78" width="18" height="46" rx="6"/>' +
      '<rect class="wheel" x="160" y="78" width="18" height="46" rx="6"/>' +
      '<rect class="wheel" x="22" y="246" width="18" height="50" rx="6"/>' +
      '<rect class="wheel" x="160" y="246" width="18" height="50" rx="6"/>' +
      '<path class="body" style="fill:url(#' + id + 'b)" d="M100 12C136 12 150 46 152 92L154 298C154 332 134 346 100 348C66 346 46 332 46 298L48 92C50 46 64 12 100 12Z"/>' +
      '<path class="part" data-on="frunk" d="M70 40Q100 22 130 40L128 92L72 92Z"/>' +
      '<path class="glass" style="fill:url(#' + id + 'g)" d="M66 96Q100 80 134 96L128 146L72 146Z"/>' +
      '<rect class="cabin" x="72" y="146" width="56" height="110" rx="8"/>' +
      '<path class="glass" style="fill:url(#' + id + 'g)" d="M72 256L128 256L134 286Q100 296 66 286Z"/>' +
      '<path class="part" data-on="trunk" d="M70 296Q100 304 130 296L128 322Q100 330 72 322Z"/>' +
      '<rect class="door" data-on="doorFL" x="44" y="112" width="8" height="58" rx="3"/>' +
      '<rect class="door" data-on="doorRL" x="44" y="176" width="8" height="58" rx="3"/>' +
      '<rect class="door" data-on="doorFR" x="148" y="112" width="8" height="58" rx="3"/>' +
      '<rect class="door" data-on="doorRR" x="148" y="176" width="8" height="58" rx="3"/>' +
      '<rect class="light" data-on="lightsOn" x="60" y="22" width="30" height="8" rx="4"/>' +
      '<rect class="light" data-on="lightsOn" x="110" y="22" width="30" height="8" rx="4"/>' +
      '<rect class="tail" x="62" y="338" width="28" height="6" rx="3"/>' +
      '<rect class="tail" x="110" y="338" width="28" height="6" rx="3"/>' +
      '</svg>';
  };

  V.initCarStage = function () {
    var el = V.$('#homeCar');
    if (el) el.innerHTML = V.carSvg('home-car');
  };

  V.saveCarNow = function () { V.saveCar(); };
})(window.Veritak = window.Veritak || {});
