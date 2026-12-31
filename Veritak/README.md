# Veritak OS 0.10

Elektrikli araç için tam ekran bir araç yazılımı arayüzü. Android'de bir WebView
kabuğu içinde çalışır; arayüzün tamamı HTML/CSS/JavaScript ile yazılmıştır ve
dış kütüphane kullanmaz.

> Bu bir **simülasyondur**. Gerçek bir araca bağlanmaz, gerçek sensör verisi
> okumaz ve araç kontrolü yapmaz. Tüm araç verileri (batarya, hız, kapılar,
> klima vb.) uygulama içi bir fizik modeliyle üretilir.

## Özellikler

- **Açılış ve kilit ekranı:** Önyükleme günlüğü, kaydırarak kilit açma ve
  isteğe bağlı PIN (4 haneli) koruması. Araç park edilince otomatik kilitlenir.
- **Ana ekran ve uygulama tepsisi:** Araç görseli (gölgeli, gradyanlı üstten
  görünüm; kapı, bagaj ve frunk durumu), klima, enerji halkası, müzik ve
  navigasyon kartları. Alt tepside 12 uygulamanın tamamı ve "Tümü" düğmesi
  bulunur. Tepsi ayarlardan sol (dikey) konuma alınabilir, uygulamalar
  gizlenebilir ve sıralanabilir. Açık uygulamalar tepside nokta ile işaretlenir.
- **Tahta teması:** Damarlı kaplama dokusu, tahta dikişleri ve sıcak ışıklı
  kartlar. Ayarlar > Görünüm > Tema bölümünden seçilir.
- **Efektler ve hareket:** Gölge derinliği (yok, yumuşak, derin), vurgu
  ışıklandırması, kartlarda cam ve vernik parlaması, cam bulanıklığı, dokunma
  dalgası, dokunulan noktayı izleyen ortam ışığı, geçiş eğrisi (yumuşak,
  keskin, süzülen), sayısal değerlerin kayarak değişmesi ve köşe yuvarlaklığı.
  "Düşük donanım profili" tek dokunuşla efektleri kapatır.
- **Arayüz sesleri:** Uyarı, kilit ve kilit açma sesleri; isteğe bağlı dokunma
  tıkı. Ses seviyesi ve ses profili (dengeli, bas, vokal) ayarlardan seçilir.
  Sesler Web Audio ile sentezlenir; dosya gerektirmez.
- **Kontrol merkezi:** Wi-Fi, Bluetooth, gece modu, Sentry, kilit, klima,
  ekran koruyucu ve bildirimler; parlaklık ve ses kaydırıcıları.
- **Uygulamalar (12 adet):**
  - *Klima:* Sıcaklık kadranı, fan, mod (Oto/Kafa/Ayak/Karma/Cam), koltuk ısıtma,
    ön/arka buz çözme, direksiyon ısıtma.
  - *Enerji:* Batarya ve menzil, şarj (AC 11 kW / DC 110 kW, %80 ve %92 sonrası
    yavaşlama), hedef şarj seviyesi, zamanlanmış şarj, gece tarifesine göre
    tahmini şarj maliyeti, 7 günlük tüketim grafiği, yolculuk geçmişi.
  - *Araç:* Kapılar, kilit, vites (P/R/N/D), farlar, Sentry, Valet modu, lastikler
    (basınç), filtre ve servis bilgileri, teşhis.
  - *Sürüş:* Hız, cruise control, sürüş modları, rejeneratif frenleme, şerit
    takip bildirimleri, takip mesafesi, hız uyarısı eşiği ve radar görünümü.
    Trafik simülasyonu açıksa önde yavaşlayan araçlar çıkar ve araç buna göre
    yavaşlar.
  - *Navigasyon:* 20×14 km haritada Manhattan tipi rotalar, POI araması,
    yakınlaştırma ve kaydırma, demo sürüşü. Mesafeler km veya mil olarak gösterilir.
  - *Müzik:* Parça ve radyo kütüphanesi, oynatma kontrolleri, ses profilleri.
  - *Telefon:* Rehber, tuş takımı, arama geçmişi, gelen arama bildirimi.
  - *Kamera:* 5 görünüm (canlı sahne), kayıt, fotoğraf çekme ve galeri.
  - *Hava durumu, Takvim, Asistan* (Türkçe komutlar: "klima 22 derece",
    "müzik çal", "şarj başlat", "durum" vb.).
  - *Ayarlar:* Görünüm, efektler ve hareket, ana ekran ve tepsi, sürüş, ekran ve
    kilit, ses, bağlantılar, sürücü profilleri (3 hazır profil), şarj, dil ve
    bölge (km/mil birimi), yazılım güncelleme (sürüm 0.10 değişiklik notları),
    hakkında ve geliştirici seçenekleri.
- **Gece otomatiği:** İsteğe bağlı olarak 20:00 – 07:00 arasında gece moduna geçer.
- **Kalıcılık:** Ayarlar, araç durumu, notlar, son kullanılanlar ve medya
  bilgileri cihazda `localStorage` ile saklanır. Geliştirici menüsünden fabrika
  ayarlarına dönülebilir.

## Proje yapısı

```
Veritak/
├── app/
│   ├── build.gradle
│   └── src/main/
│       ├── AndroidManifest.xml
│       ├── assets/                  ← arayüz (HTML/CSS/JS)
│       │   ├── index.html
│       │   ├── css/
│       │   │   ├── veritak.css      temel tema ve düzen
│       │   │   └── fx.css           tahta teması, gölge, ışık, tepsi, hareket
│       │   └── js/
│       │       ├── icons.js         SVG ikon seti
│       │       ├── kernel.js        ayarlar, olay veri yolu, ekran yöneticisi, kilit, boot, yumuşatma
│       │       ├── effects.js       arayüz sesleri, dokunma dalgası, ortam ışığı
│       │       ├── vehicle.js       araç simülasyonu, birimler ve araç görseli
│       │       ├── home.js          ana ekran, uygulama tepsisi
│       │       ├── apps-car.js      Klima, Enerji, Araç, Sürüş
│       │       ├── apps-media.js    Navigasyon, Müzik, Telefon, Kamera, Hava,
│       │       │                    Takvim, Asistan
│       │       └── apps-settings.js Ayarlar uygulaması
│       ├── java/com/veritak/car/MainActivity.java   WebView kabuğu
│       └── res/                     simge, renkler, tema
├── dist/Veritak-0.10.apk            hazır derleme (debug imzalı)
├── build.gradle, settings.gradle, gradle.properties
└── gradlew, gradle/wrapper/
```

## Derleme

Gereksinimler:

- JDK 17 veya üzeri (JDK 21 ile test edildi)
- Android SDK: platform `android-35`, build-tools `35.0.0`
- Gradle için `gradlew` (Gradle 8.11.1 sarmalayıcısı içinde gelir)

`local.properties` dosyasını kendi SDK yolunuza göre oluşturun (bu dosya
depoya eklenmez):

```
sdk.dir=/Users/ad/Library/Android/sdk
```

Ardından:

```bash
./gradlew assembleDebug
```

Çıktı: `app/build/outputs/apk/debug/app-debug.apk`

Yayın (release) derlemesi için imzalama anahtarı gerekir; bu sürümde yalnızca
debug imzalı APK üretilmiştir.

## Kurulum

1. `dist/Veritak-0.10.apk` dosyasını Android cihaza aktarın.
2. Bilinmeyen kaynaklardan kurulum iznini verin.
3. Uygulamayı açın. Uygulama yatay (sensorLandscape) modda ve tam ekran çalışır.

Minimum Android sürümü 8.0 (API 26). `color-mix()` kullanılan yerlerin tümüne
eski WebView'lar için yedek renk tanımı eklenmiştir; ancak eski cihazlarda
test edilmemiştir. Gölge, cam ve ışık efektleri yoğun WebView kullanımında
kare hızını düşürebilir; bu durumda Ayarlar > Efektler ve hareket > "Düşük
donanım profili" seçeneğini kullanın.

## Bilinen sınırlamalar

- Simülasyon: gerçek araç, batarya veya konum verisi kullanılmaz.
- Navigasyon haritası şematiktir; gerçek yol ağı yoktur.
- Müzik, radyo ve kamera içerikleri yer tutucudur.
- İngilizce dil seçeneği henüz yoktur (arayüz yalnızca Türkçe).
- Tahta teması doku ile çizilir; gerçek ahşap yansımaları taklit edilmez.
- Derleme yalnızca debug imzalıdır ve sideload içindir; mağazaya yüklenemez.
- Arayüz masaüstü Chromium'da otomatik testlerle doğrulandı; ses çıkışı ve
  efektlerin kare hızı gerçek Android cihazda ayrıca kontrol edilmelidir.

## Adlandırma notu

Arayüz adı olarak "Veritak" kullanılmıştır. Ticari bir markanın (ör. bir
perakende markasının) adı ürün içinde kullanılmamıştır. Tesla ve TOGG adları,
logoları veya markaları da kullanılmamıştır; yalnızca genel kavramlar esinlenilmiştir.
