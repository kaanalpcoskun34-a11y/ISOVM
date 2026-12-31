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
- **Ana ekran:** Araç görseli (üstten görünüm, kapı/bagaj/frunk durumu), klima,
  enerji halkası, müzik ve navigasyon kartları, alt dock ve sürücü/koltuk
  sıcaklık kontrolleri.
- **Kontrol merkezi:** Wi-Fi, Bluetooth, gece modu, Sentry, kilit, klima,
  ekran koruyucu ve bildirimler; parlaklık ve ses kaydırıcıları.
- **Uygulamalar (12 adet):**
  - *Klima:* Sıcaklık kadranı, fan, mod (Oto/Kafa/Ayak/Karma/Cam), koltuk ısıtma,
    ön/arka buz çözme, direksiyon ısıtma.
  - *Enerji:* Batarya ve menzil, şarj (AC 11 kW / DC 110 kW, %80 ve %92 sonrası
    yavaşlama), hedef şarj seviyesi, zamanlanmış şarj, 7 günlük tüketim grafiği,
    yolculuk geçmişi.
  - *Araç:* Kapılar, kilit, vites (P/R/N/D), farlar, Sentry, Valet modu, lastikler
    (basınç), filtre ve servis bilgileri, teşhis.
  - *Sürüş:* Hız, cruise control, sürüş modları, rejeneratif frenleme, şerit
    asistanı, takip mesafesi ve radar görünümü.
  - *Navigasyon:* 20×14 km haritada Manhattan tipi rotalar, POI araması,
    yakınlaştırma ve kaydırma, demo sürüşü.
  - *Müzik:* Parça ve radyo kütüphanesi, oynatma kontrolleri, ses profilleri.
  - *Telefon:* Rehber, tuş takımı, arama geçmişi, gelen arama bildirimi.
  - *Kamera:* 5 görünüm (canlı sahne), kayıt, fotoğraf çekme ve galeri.
  - *Hava durumu, Takvim, Asistan* (Türkçe komutlar: "klima 22 derece",
    "müzik çal", "şarj başlat", "durum" vb.).
  - *Ayarlar:* Görünüm (tema, vurgu rengi, duvar kağıdı, yazı boyutu), sürüş,
    ekran ve kilit, ses, bağlantılar, sürücü profilleri (3 hazır profil),
    şarj, dil ve bölge, yazılım güncelleme (sürüm 0.10 değişiklik notları),
    hakkında ve geliştirici seçenekleri.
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
│       │   ├── css/veritak.css
│       │   └── js/
│       │       ├── icons.js         SVG ikon seti
│       │       ├── kernel.js        olay veri yolu, ekran yöneticisi, kilit, boot
│       │       ├── vehicle.js       araç simülasyonu ve araç görseli
│       │       ├── home.js          ana ekran yardımcıları
│       │       ├── apps-car.js      Klima, Enerji, Araç, Sürüş
│       │       └── apps-media.js    Navigasyon, Müzik, Telefon, Kamera, Hava,
│       │                            Takvim, Asistan, Ayarlar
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
test edilmemiştir.

## Bilinen sınırlamalar

- Simülasyon: gerçek araç, batarya veya konum verisi kullanılmaz.
- Navigasyon haritası şematiktir; gerçek yol ağı yoktur.
- Müzik, radyo ve kamera içerikleri yer tutucudur.
- Derleme yalnızca debug imzalıdır ve sideload içindir; mağazaya yüklenemez.

## Adlandırma notu

Arayüz adı olarak "Veritak" kullanılmıştır. Ticari bir markanın (ör. bir
perakende markasının) adı ürün içinde kullanılmamıştır. Tesla ve TOGG adları,
logoları veya markaları da kullanılmamıştır; yalnızca genel kavramlar esinlenilmiştir.
