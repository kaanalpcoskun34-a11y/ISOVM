/* Veritak OS 0.10 · ana ekran bağlantıları ve alt çubuk eylemleri */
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

  // Ana ekranda sıcaklık değişince bildirim kutusu gerekmez; yalnızca kayıt.
  V.on('settings', function () { V.bindAll(); });
})(window.Veritak = window.Veritak || {});
