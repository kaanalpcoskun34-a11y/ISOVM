/* Veritak OS 0.10 · Ayarlar uygulaması: görünüm, efektler ve hareket, ana ekran ve tepsi,
   sürüş, ekran ve kilit, ses, bağlantılar, sürücü profilleri, şarj, dil ve birim,
   yazılım güncelleme, hakkında ve geliştirici seçenekleri. */
(function (V) {
  'use strict';

  var SECTIONS = [
    ['gorunum', 'Görünüm', 'sun'],
    ['efekt', 'Efektler ve hareket', 'layers'],
    ['ana', 'Ana ekran ve tepsi', 'grid'],
    ['surus', 'Sürüş', 'drive'],
    ['ekran', 'Ekran ve kilit', 'lock'],
    ['ses', 'Ses', 'volume'],
    ['baglanti', 'Bağlantılar', 'wifi'],
    ['profil', 'Sürücü profilleri', 'user'],
    ['sarj', 'Şarj', 'energy'],
    ['dil', 'Dil ve bölge', 'info'],
    ['guncelleme', 'Yazılım güncelleme', 'refresh'],
    ['hakkinda', 'Hakkında', 'info'],
    ['gelistirici', 'Geliştirici', 'key']
  ];
  var ACCENTS = ['#36d6ff', '#3ddc97', '#ffb938', '#a78bfa', '#ff5c8a', '#e5e7eb', '#e8a04a', '#c8553d'];
  var NETS = ['Veritak-Hotspot', 'Ev_Ağı_5G', 'Misafir'];
  var CHANGELOG = [
    'Yeni: Ana ekranda tüm uygulamaları içeren alt uygulama tepsisi (sıralanabilir, gizlenebilir)',
    'Yeni: Tahta teması; damarlı kaplama, dikiş ve sıcak ışıklandırma',
    'Yeni: Gölge derinliği, ışıklandırma halkaları, cam ve vernik parlaması',
    'Yeni: Dokunma dalgası, ortam ışığı, geçiş eğrileri ve sayısal yumuşatma',
    'Yeni: Arayüz sesleri, km/mil birimi, gece otomatiği ve trafik simülasyonu',
    'Yeni: Metin tabanlı sürücü asistanı ve kontrol merkezi',
    'Yeni: Sürücü profilleri ve koltuk tercihleri',
    'Düzeltme: Klima sıcaklık eşitleme ve kilit ekranı kaydırma hassasiyeti'
  ];
  var LOW_END = { shadows: 0, glow: false, gloss: false, glass: false, ambient: false, ripple: false, tween: false, curve: 'keskin' };
  var FX_KEYS = ['shadows', 'glow', 'gloss', 'glass', 'ambient', 'ripple', 'tween', 'curve'];
  var DOCK_KEYS = ['dockPos', 'dockApps', 'dockOff', 'dockDot'];

  function applyProfile(id) {
    var p = V.settings.profiles[id];
    if (!p) return;
    V.setSetting('profile', id);
    V.car.hvac.drvT = p.temp; V.car.hvac.psgT = p.temp;
    V.car.hvac.seatD = p.seat; V.car.hvac.mode = p.mode;
    V.notify('Profil değişti', p.name + ' tercihleri uygulandı', { app: 'Ayarlar', icon: 'user' });
  }

  // Birden çok ayarı tek seferde yazar; her anahtar için ayrı olay yayınlamaz.
  function setMany(obj) {
    Object.keys(obj).forEach(function (k) { V.settings[k] = obj[k]; });
    V.save('settings', V.settings);
    V.applySettings();
    V.emit('settings', 'bulk');
  }

  // Kaydırıcı değerinin ekranda nasıl görüneceği.
  function fmtSlider(k, val) {
    if (k === 'brightness' || k === 'chargeLimit') return val + '%';
    if (k === 'speedLimitWarn') return Math.round(V.speedNum(val)) + ' ' + V.speedU();
    return String(val);
  }

  V.registerApp({
    id: 'settings', name: 'Ayarlar', icon: 'settings', color: '#94a3b8',
    mount: function (root, ctx) {
      var sec = 'gorunum', upd = 0, updTimer = 0, pinErr = '', resetArmed = false;
      var S = function () { return V.settings; };

      function row(label, sub, control) {
        return '<div class="row"><div><b>' + label + '</b>' + (sub ? '<small>' + sub + '</small>' : '') + '</div>' + control + '</div>';
      }
      function sw(key) {
        return '<button class="switch' + (S()[key] ? ' on' : '') + '" data-tog="' + key + '" aria-label="' + key + '"></button>';
      }
      function seg(key, opts) {
        return '<div class="seg">' + opts.map(function (o) {
          var val = o[0];
          return '<button class="' + (S()[key] === val ? 'on' : '') + '" data-k="' + key + '" data-v=\'' + JSON.stringify(val) + '\'>' + o[1] + '</button>';
        }).join('') + '</div>';
      }
      function slider(key, min, max, step) {
        var val = S()[key];
        return '<div class="slider-row"><input type="range" min="' + min + '" max="' + max + '" step="' + step +
          '" value="' + val + '" data-sk="' + key + '"><b>' + fmtSlider(key, val) + '</b></div>';
      }
      function swatches() {
        return '<div class="swatches">' + ACCENTS.map(function (a) {
          return '<button class="swatch' + (S().accent === a ? ' on' : '') + '" style="--c:' + a +
            '" data-k="accent" data-v=\'"' + a + '"\' aria-label="' + a + '"></button>';
        }).join('') + '</div>';
      }

      function body() {
        var s = S();
        switch (sec) {
          case 'gorunum':
            return '<h3>Görünüm</h3>' +
              row('Tema', 'Koyu, açık veya tahta kaplama', seg('theme', [['dark', 'Koyu'], ['light', 'Açık'], ['wood', 'Tahta']])) +
              row('Gece modu', 'Sürücü gözünü korur, kırmızı tonlar', sw('nightMode')) +
              row('Gece otomatiği', '20:00 – 07:00 arası gece modu', sw('nightAuto')) +
              row('Vurgu rengi', 'Tüm arayüzde kullanılır', swatches()) +
              row('Ana ekran arka planı', s.theme === 'wood' ? 'Tahta temasında kaplama kullanılır' : '',
                '<div class="swatches">' + [0, 1, 2, 3].map(function (w) {
                  return '<button class="swatch wall w' + w + (s.wallpaper === w ? ' on' : '') + '" data-k="wallpaper" data-v="' + w +
                    '" aria-label="Arka plan ' + (w + 1) + '"></button>';
                }).join('') + '</div>') +
              row('Köşe yuvarlaklığı', 'Kart ve düğme köşeleri', seg('radius', [[0.4, 'Keskin'], [1, 'Yuvarlak'], [1.6, 'Oval']])) +
              row('Yazı boyutu', '', seg('textScale', [[0.9, 'Küçük'], [1, 'Normal'], [1.12, 'Büyük'], [1.25, 'Çok büyük']])) +
              row('Animasyonlar', 'Ekran geçişleri ve hareketler', sw('animations'));
          case 'efekt':
            return '<h3>Efektler ve hareket</h3>' +
              '<small>Görsel akıcılığı ve derinliği ayarlar. Eski veya düşük donanımlı cihazlarda kapatabilirsiniz.</small>' +
              '<h4 class="sub">Hareket</h4>' +
              row('Geçiş eğrisi', 'Animasyonların hızlanma biçimi', seg('curve', [['yumusak', 'Yumuşak'], ['keskin', 'Keskin'], ['suzulen', 'Süzülen']])) +
              row('Sayısal yumuşatma', 'Hız ve yüzde değerleri kayarak değişir', sw('tween')) +
              row('Dokunma dalgası', 'Dokunulan öğede ışık halkası', sw('ripple')) +
              '<h4 class="sub">Derinlik ve ışık</h4>' +
              row('Gölge', 'Kart ve düğme derinliği', seg('shadows', [[0, 'Yok'], [1, 'Yumuşak'], [2, 'Derin']])) +
              row('Işıklandırma', 'Vurgu halkaları ve parlayan öğeler', sw('glow')) +
              row('Cam ve vernik parlaması', 'Kartların üst kenarında ışık yansıması', sw('gloss')) +
              row('Cam bulanıklığı', 'Kartların arkasını bulanıklaştırır', sw('glass')) +
              row('Ortam ışığı', 'Dokunduğunuz noktaya göre yayılan ışık', sw('ambient')) +
              '<div class="btn-row"><button class="btn" data-a="fxDefault">Varsayılan efektler</button>' +
              '<button class="btn" data-a="fxLow">Düşük donanım profili</button></div>';
          case 'ana': {
            var order = V.dockOrder(), off = s.dockOff || [];
            return '<h3>Ana ekran ve tepsi</h3>' +
              row('Tepsi konumu', 'Alt tepsi yatay, sol tepsi dikey çalışır', seg('dockPos', [['alt', 'Alt (yatay)'], ['sol', 'Sol (dikey)']])) +
              row('Çalışan uygulama noktası', 'Açık uygulamaları tepside işaretler', sw('dockDot')) +
              '<h4 class="sub">Tepsideki uygulamalar</h4>' +
              '<div class="list">' + order.map(function (id, i) {
                var d = V.apps[id], on = off.indexOf(id) < 0;
                return '<div class="list-row static"><span class="li-ico" style="--c:' + (d.color || '#36d6ff') + '">' + V.icon(d.icon) +
                  '</span><div><b>' + V.esc(d.name) + '</b><small>' + (on ? 'Tepside' : 'Tepside değil') + '</small></div>' +
                  '<button class="round sm" data-mv="up:' + id + '" aria-label="Yukarı taşı"' + (i === 0 ? ' disabled' : '') +
                  '><span style="display:grid;place-items:center;transform:rotate(90deg)">' + V.icon('back') + '</span></button>' +
                  '<button class="round sm" data-mv="down:' + id + '" aria-label="Aşağı taşı"' + (i === order.length - 1 ? ' disabled' : '') +
                  '><span style="display:grid;place-items:center;transform:rotate(-90deg)">' + V.icon('back') + '</span></button>' +
                  '<button class="switch' + (on ? ' on' : '') + '" data-dk="' + id + '" aria-label="' + V.esc(d.name) + ' tepside"></button></div>';
              }).join('') + '</div>' +
              '<div class="btn-row"><button class="btn" data-a="dockReset">Varsayılan tepsi</button></div>';
          }
          case 'surus':
            return '<h3>Sürüş</h3>' +
              row('Sürüş modu', 'Hızlanma ve tüketim karakteri', seg('driveMode', [['sakin', 'Sakin'], ['standard', 'Standart'], ['sport', 'Sport']])) +
              row('Rejeneratif fren', 'Geri kazanım seviyesi', seg('regen', [[0, '0'], [1, '1'], [2, '2'], [3, '3']])) +
              row('Şerit takip', 'Şerit çizgisi bildirimleri', sw('laneAssist')) +
              row('Hız sınırı uyarısı', 'Eşiği aşınca uyarır', sw('speedWarn')) +
              row('Uyarı eşiği', 'Hız uyarısının devreye gireceği hız', slider('speedLimitWarn', 60, 150, 5)) +
              row('Otomatik P vitesi', 'Durunca P vitesine al', sw('autoPark')) +
              row('Takip mesafesi', 'Önündeki araca saniye cinsinden mesafe', seg('followDist', [[1, '1'], [2, '2'], [3, '3'], [4, '4'], [5, '5']])) +
              row('Trafik simülasyonu', 'Önde yavaşlayan araçlar çıkar', sw('traffic'));
          case 'ekran':
            return '<h3>Ekran ve kilit</h3>' +
              row('Ekran parlaklığı', '', slider('brightness', 20, 100, 1)) +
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
              row('Ana ses', 'Arayüz sesleri ve uyarılar için', slider('volume', 0, 100, 1)) +
              row('Uyarı sesleri', 'Bildirim, hız ve kilit sesleri', sw('chime')) +
              row('Dokunma sesi', 'Öğelere basınca kısa bir tık', sw('uiSounds')) +
              row('Ses profili', 'Tını karakteri', seg('sound', [['balanced', 'Dengeli'], ['bass', 'Bas'], ['vocal', 'Vokal']])) +
              '<div class="btn-row"><button class="btn" data-a="sfxTest">Uyarı sesini dinle</button></div>';
          case 'baglanti':
            return '<h3>Bağlantılar</h3>' +
              row('Wi‑Fi', 'Bağlı ağ: ' + (s.wifi ? s.wifiNet : 'kapalı'), sw('wifi')) +
              '<div class="list">' + NETS.map(function (n) {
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
              row('Varsayılan hedef', 'Yeni kablo bağlandığında', slider('chargeLimit', 50, 100, 5)) +
              row('Zamanlanmış şarj', 'Belirlenen saatte şarj başlar', sw('scheduledCharge')) +
              row('Başlangıç saati', '', '<input type="time" class="time" data-time="scheduledAt" value="' + s.scheduledAt + '">') +
              row('Gece tarifesi', '23:00 – 07:00 arası ₺2,40, gündüz ₺4,80 / kWh', sw('offPeak')) +
              row('Bu oturumda harcanan', 'Şarj için tahmini tutar (simülasyon)', '<b data-bind="costT">₺0,00</b>');
          case 'dil':
            return '<h3>Dil ve bölge</h3>' +
              row('Dil', 'Arayüz dili', '<div class="seg"><button class="on">Türkçe</button><button disabled>English · yakında</button></div>') +
              row('Birim', 'Mesafe ve hız gösterimi', seg('unit', [['km', 'km · km/s'], ['mil', 'mil · mph']])) +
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
              row('Trafik olayı', 'Önde yavaşlayan araç senaryosunu başlatır', '<button class="btn" data-a="testtraffic">Başlat</button>') +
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
          (V.car.speed > 5 ? '<div class="drive-note">' + V.icon('shield') + '<span>Sürüş sırasında ayarlar kilitlidir.</span></div>' : '') +
          '<div class="sc-body">' + body() + '</div></section></div>';
        V.bindAll(root);
      }

      root.addEventListener('click', function (e) {
        var t = e.target;
        var n = t.closest('[data-sec]');
        if (n) { sec = n.getAttribute('data-sec'); pinErr = ''; resetArmed = false; paint(); return; }
        var k = t.closest('[data-k]');
        if (k) { V.setSetting(k.getAttribute('data-k'), JSON.parse(k.getAttribute('data-v'))); paint(); return; }
        var tg = t.closest('[data-tog]');
        if (tg) { var key = tg.getAttribute('data-tog'); V.setSetting(key, !V.settings[key]); paint(); return; }
        var dv = t.closest('[data-dev]');
        if (dv) {
          var i = Number(dv.getAttribute('data-dev'));
          V.settings.devices[i].on = !V.settings.devices[i].on;
          V.setSetting('devices', V.settings.devices);
          paint();
          return;
        }
        var dk = t.closest('[data-dk]');
        if (dk) {
          var id = dk.getAttribute('data-dk');
          var off = (V.settings.dockOff || []).slice();
          var oi = off.indexOf(id);
          if (oi >= 0) off.splice(oi, 1); else off.push(id);
          V.setSetting('dockOff', off);
          paint();
          return;
        }
        var mv = t.closest('[data-mv]');
        if (mv) {
          var pr = mv.getAttribute('data-mv').split(':');
          var ord = V.dockOrder().slice();
          var idx = ord.indexOf(pr[1]);
          var to = pr[0] === 'up' ? idx - 1 : idx + 1;
          if (idx >= 0 && to >= 0 && to < ord.length) {
            ord.splice(idx, 1);
            ord.splice(to, 0, pr[1]);
            V.setSetting('dockApps', ord);
          }
          paint();
          return;
        }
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
            var pr2 = V.settings.profiles[V.settings.profile];
            if (pr2) {
              pr2.temp = V.car.hvac.drvT; pr2.seat = V.car.hvac.seatD; pr2.mode = V.car.hvac.mode;
              V.setSetting('profiles', V.settings.profiles);
              V.notify('Profil kaydedildi', pr2.name + ' tercihleri güncellendi', { app: 'Ayarlar', icon: 'user' });
            }
            break;
          }
          case 'dockReset':
            setMany({ dockApps: null, dockOff: [], dockPos: 'alt', dockDot: true });
            break;
          case 'fxDefault': {
            var defs = {};
            FX_KEYS.forEach(function (k) { defs[k] = V.DEFAULT_SETTINGS[k]; });
            setMany(defs);
            break;
          }
          case 'fxLow':
            setMany(LOW_END);
            V.notify('Düşük donanım profili', 'Gölge, cam, ışık ve yumuşatma kapatıldı.', { app: 'Ayarlar', icon: 'layers', silent: true });
            break;
          case 'sfxTest':
            V.fx.sfx('chime', true);
            break;
          case 'upd': {
            if (updTimer) break;
            upd = 0;
            updTimer = setInterval(function () {
              upd = Math.min(100, upd + 7);
              if (upd >= 100) {
                clearInterval(updTimer); updTimer = 0;
                V.notify('Güncelleme denetlendi', 'Veritak OS ' + V.VERSION + ' en güncel sürüm.', { app: 'Ayarlar', icon: 'refresh', silent: true });
              }
              paint();
            }, 160);
            break;
          }
          case 'testnote': V.notify('Test bildirimi', 'Bildirim paneli çalışıyor.', { app: 'Geliştirici', icon: 'info' }); break;
          case 'testsentry': V.notify('Sentry: hareket algılandı', 'Test olayı.', { app: 'Araç', icon: 'shield' }); break;
          case 'testtraffic':
            V.car.front = { on: true, t: 8 };
            V.notify('Önde yavaşlayan araç', 'Test senaryosu başlatıldı.', { app: 'Sürüş', icon: 'drive' });
            break;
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
        if (k === 'chargeLimit') V.car.charge.target = val;
        var b = e.target.parentNode.querySelector('b');
        if (b) b.textContent = fmtSlider(k, val);
      });

      root.addEventListener('change', function (e) {
        var k = e.target.getAttribute('data-time');
        if (k) V.setSetting(k, e.target.value);
      });

      var off = V.on('settings', function () { /* ayar değişimi bir sonraki çizimde yansır */ });
      ctx.addCleanup(function () { off(); clearInterval(updTimer); });
      paint();
    }
  });
})(window.Veritak = window.Veritak || {});
