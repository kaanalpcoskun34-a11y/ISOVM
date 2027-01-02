# Gingerbread Tarayıcı

Android 2.3 (Gingerbread) ve üzeri için basit bir tarayıcı. WebView tabanlı, tek sekmeli.
Yalnızca Android framework API'lerini kullanır (AndroidX yok), minSdk 9, targetSdk 10.

## Özellikler

- Adres çubuğu: tam adres (`https://...`), alan adı (`wikipedia.org`) ya da arama metni
- Geri, ileri, yenile/durdur, ana sayfa, menü düğmeleri (menü tuşu olmayan cihazlarda da çalışır)
- Sayfa ilerleme çubuğu, JavaScript, DOM depolama, çerezler (uygulama kapanınca da kalır)
- Dosya indirme (Android İndirme Yöneticisi ile, `Download` klasörüne)
- Menü: ana sayfa, sayfayı paylaş, adresi kopyala, yakınlaştır/uzaklaştır, geçmiş ve çerez temizleme
- Dış bağlantılar: `tel:`, `mailto:`, `sms:`, `geo:` başka uygulamaya gider
- Diğer uygulamalardan gelen http/https bağlantılarını açabilir
- SSL hatasında güvenli olmayan (`http`) sürümü açıkça kullanıcının seçmesine bırakır

## Sınırlamalar (önemli)

Bu tarayıcı eski bir Android için yazıldı; eski sürümün kendi sınırları var:

1. **HTTPS sorunu.** Android 2.3 varsayılan olarak yalnızca TLS 1.0 ve SSL 3 konuşur, TLS 1.2 yoktur.
   Modern sitelerin çoğu TLS 1.2 ister; yeni sertifika zincirleri de (ör. Let's Encrypt) 2.3'ün
   kök sertifika listesinde yoktur. Bu yüzden çoğu HTTPS sitesi açılmayabilir. Uygulama bu durumda
   hata sayfası gösterir ve isteğe bağlı olarak `http` sürümünü açmayı teklif eder.
   Bu, uygulamanın kodundan çözülemeyen bir platform kısıtıdır.
2. **Sayfa uyumluluğu.** WebKit sürümü (533.x) modern JavaScript ve CSS özelliklerini desteklemez.
   Hafif, eski tarz sayfalar daha iyi çalışır.
3. Tek sekme, yer imi ve geçmiş listesi yok, gizli sekme yok.
4. Uygulama bir test cihazında çalıştırılmadı (derleme ortamında emülatör/KVM yok). Doğrulama:
   derleme Android 2.3.3 `android.jar` ile yapılıyor (2.3'te olmayan API'ler derleme aşamasında
   hata verir), URL mantığı birim testleriyle sınanıyor ve APK yapısı/imzası araçlarla kontrol ediliyor.
   Gerçek cihazda ilk açılışta bir sorun çıkarsa bildir.

## Derleme

Gereksinimler:

- JDK 8 veya üstü (`javac`, `keytool`)
- Android SDK: `platforms;android-10` ve `build-tools;30.0.3`

```bash
# SDK komut satırı araçlarını kurduktan sonra (sdkmanager, https://developer.android.com/studio#command-tools):
sdkmanager "platforms;android-10" "build-tools;30.0.3"

export ANDROID_HOME=/path/to/android-sdk
cd GingerbreadBrowser
./build.sh          # build/GingerbreadBrowser.apk üretir
./build.sh test     # URL yardımcılarının birim testleri
```

Derleme sonrası betik imzayı ve `minSdk`/`targetSdk` değerlerini yazdırır.

### İmza hakkında

- Betik, `~/.gbrowser/debug.keystore` dosyasını ilk çalıştırmada kendisi oluşturur.
  Aynı anahtarla imzalanan sürümler üst üste kurulabilir; anahtarı kaybedersen uygulamayı
  kaldırıp yeniden kurman gerekir.
- İmza yalnızca **v1 (JAR)** şemasıdır, SHA-1 ile atılır. Android 2.3 v2 imzasını tanımaz.
- Bu anahtar hata ayıklama içindir. Dağıtım için `KEYSTORE=/yol/anahtar.keystore ./build.sh`
  ile kendi anahtarını kullan.

## Telefona kurulum

1. `build/GingerbreadBrowser.apk` dosyasını telefona kopyala.
2. **Ayarlar → Uygulamalar → Bilinmeyen kaynaklar** seçeneğini aç.
3. APK dosyasına dokunup kur.

## Dosya yapısı

```
GingerbreadBrowser/
├── build.sh                         Derleme ve test betiği
├── app/src/main/
│   ├── AndroidManifest.xml          minSdk 9, targetSdk 10, izinler, http/https intent filtresi
│   ├── java/com/isovm/gbrowser/
│   │   ├── MainActivity.java        WebView, gezinme, indirme, hata sayfaları, menü
│   │   └── UrlUtil.java             Adres/arama ayrımı, HTML kaçışı (Android'siz, test edilebilir)
│   ├── assets/home.html             Çevrimdışı açılan ana sayfa (arama formu)
│   └── res/                         Düzen, metinler (Türkçe), simge
├── test/com/isovm/gbrowser/UrlUtilTest.java   Birim testleri
└── tools/make_icon.py               Simgeyi yeniden üretmek için (pip install pillow)
```

## Ayarlanabilir değerler

- Arama motoru: `UrlUtil.SEARCH_URL` ve `app/src/main/assets/home.html` içindeki form adresi.
  Eski cihazlarda çalışan, sade HTML döndüren bir arama motoru seçmek iyi olur.
- Sürüm: `AndroidManifest.xml` içindeki `versionCode` / `versionName`.

## Derleme notları (gelecekte değiştirirken)

- `javac -parameters`: JDK 21 javac iç sınıfların dış örnek parametresini adsız yazar.
  d8 (build-tools 30.0.3) bu adsız parametrede çöker. `-parameters` bu sorunu çözer.
- `build-tools 30.0.3` ile `aapt` (v1) ve `d8` birlikte kullanılır. `aapt` v1 bu sürümde mevcut.
- Manifestte `WRITE_EXTERNAL_STORAGE` var; aapt buna bağlı okuma iznini de otomatik ekler
  (Android 2.3'te bu standart davranıştır).
