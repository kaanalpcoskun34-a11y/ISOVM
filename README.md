# ISOVM

Sanal makine motoru (QEMU tabanlı). Tek başına açılmaz, yanında bir ISO dosyası gerekir.

## Kurulum

1. `ISOVM.bat` dosyasına çift tıkla. `ISOVM.exe` aynı klasöre iner.
2. ISO dosyasını (ör. `mini.iso`) `ISOVM.exe` ile aynı klasöre koy.
3. `ISOVM.exe`'ye çift tıkla.

Tam ekrandan çıkmak için ESC.

## PC-DOWS Mini (tam sürüm, 390 MB)

`PC-DOWS-Mini-Indir.bat` dosyasını çift tıkla. Bat dosyası `PC-DOWS-Mini/` klasöründeki 4 parçayı indirir ve `PC-DOWS-Mini.exe` olarak birleştirir.

Birleşen dosyanın SHA-256 değeri: `b15f2129b56dd2034d46db7d3a98c7653c73927e93c6488c4cc660e16ef753b0`
Kontrol için: `certutil -hashfile PC-DOWS-Mini.exe SHA256`
