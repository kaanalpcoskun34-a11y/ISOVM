/* Veritak OS 0.10 · ana ekran: uygulama tepsisi, kartlar ve alt çubuk eylemleri */
(function (V) {
  'use strict';

  V.initCarStage();

  var A = V.acts;
  A.drvUp = function () { V.car.setTemp('drv', 0.5); V.saveCar(); };
  A.drvDown = function () { V.car.setTemp('drv', -0.5); V.saveCar(); };
  A.fanUp = function () { V.car.cycleFan(); V.saveCar(); };
  A.seatD = function () { V.car.cycleSeat('drv'); V.saveCar(); };
  A.play = function () { V.media.toggle(); };
  A.prev = function () { V.media.prev(); };
  A.next = function () { V.media.next(); };

  /* ---------- uygulama tepsisi ---------- */
  // Varsayılan sıra; kayıtlı bir sıra yoksa bu sıra kullanılır, kalan uygulamalar sona eklenir.
  var DOCK_DEFAULT = ['nav', 'music', 'phone', 'climate', 'energy', 'car', 'drive', 'camera',
    'weather', 'calendar', 'assistant', 'settings'];

  // Tam sıralı uygulama listesi (tepside gizli olanlar dahil).
  V.dockOrder = function () {
    var base = Array.isArray(V.settings.dockApps) ? V.settings.dockApps : [];
    var out = [];
    base.concat(DOCK_DEFAULT, V.order).forEach(function (id) {
      if (V.apps[id] && out.indexOf(id) < 0) out.push(id);
    });
    return out;
  };

  // Tepside görünen uygulamalar.
  V.dockIds = function () {
    var off = V.settings.dockOff || [];
    return V.dockOrder().filter(function (id) { return off.indexOf(id) < 0; });
  };

  V.renderDock = function () {
    var home = V.$('#home'), dock = V.$('#dock');
    if (!home || !dock) return;
    var s = V.settings, cur = V.cur ? V.cur.id : null;
    home.classList.toggle('dock-alt', s.dockPos !== 'sol');
    home.classList.toggle('dock-sol', s.dockPos === 'sol');
    var items = V.dockIds().map(function (id) {
      var d = V.apps[id], color = d.color || '#36d6ff';
      var running = cur === id || V.recents.indexOf(id) >= 0;
      return '<button class="dock-item' + (cur === id ? ' cur' : '') + '" data-open="' + id +
        '" style="--c:' + color + '" aria-label="' + V.esc(d.name) + '">' +
        '<span class="dock-ico">' + V.icon(d.icon) + '</span>' +
        '<span class="dock-lbl">' + V.esc(d.name) + '</span>' +
        (s.dockDot && running ? '<i class="dock-dot"></i>' : '') + '</button>';
    }).join('');
    dock.innerHTML = items +
      '<button class="dock-item dock-all" data-act="apps" style="--c:#64748b" aria-label="Tüm uygulamalar">' +
      '<span class="dock-ico">' + V.icon('grid') + '</span><span class="dock-lbl">Tümü</span></button>';
  };

  V.on('settings', function () { V.renderDock(); V.bindAll(); });
  V.on('app', function () { V.renderDock(); });
  V.on('home', function () { V.renderDock(); });
})(window.Veritak = window.Veritak || {});
