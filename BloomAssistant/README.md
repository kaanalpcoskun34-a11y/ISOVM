# Bloom Assistant

Google Asistan'ın daha yetenekli hali: tablette uygulama açar, ekranı kontrol eder, araştırma yapar,
hava durumu söyler, belge ve notlarını hatırlar, konuşur ve arada bir hal hatır sorar.

Android (Kotlin, Jetpack Compose). Zekâ kısmı Claude API üzerinden çalışır.

## Yetenekler

| Ne yapar | Araç |
|---|---|
| Uygulama açar ("YouTube'u aç") | `open_app`, `list_apps` |
| Tarih, saat, pil | `device_info` |
| Hava durumu | `weather` (Open-Meteo, anahtar gerekmez) |
| İnternette arama | `web_search` (Brave Search anahtarı gerekir) |
| Sayfa okuma | `web_fetch` |
| Bilgi kaydetme / hatırlama | `remember`, `recall` |
| Ekranı okuma, dokunma, yazma, kaydırma, tuşlar | `read_screen`, `tap`, `type_text`, `scroll`, `press_key` |

Ek olarak:
- **Belge içe aktarma:** Sağ üstteki `+` ile metin veya JSON dosyası ekleyebilirsin. Parçalara bölünüp
  hafızaya girer, sonra `recall` ile aranır.
- **Onay:** Ekranda "gönder", "öde", "sil", "onayla" gibi geri alınamayan öğelere dokunmadan önce sorar.
- **Hal hatır:** Uygulama uzun süre sonra açılınca Bloom kendisi yazar (Ayarlar'dan kapatılabilir).

## Kurulum

1. APK'yı üret veya hazır olanı kur (aşağıya bak).
2. Uygulamayı aç, sağ üstteki dişliye gir (Ayarlar).
3. **Claude API anahtarını** gir. Anahtar şifreli depoda tutulur.
4. (Opsiyonel) **Brave Search anahtarını** gir, web araması için gerekir.
5. **Erişilebilirlik** izni ver: "Erişilebilirlik ayarlarını aç" → Bloom Assistant → Aç.
   Bu izin olmadan ekranı okuyamaz ve dokunamaz. Diğer özellikler bu izin olmadan çalışır.

Tabletinde "bilinmeyen kaynaklardan kurulum" açık olmalı, çünkü APK Play Store'dan gelmez.

## Derleme

Gereksinimler: JDK 17+, Android SDK (platform 35, build-tools 35.0.0). `ANDROID_HOME` ortam değişkenini ayarla.

```bash
cd BloomAssistant
./gradlew :app:assembleDebug        # app/build/outputs/apk/debug/app-debug.apk
./gradlew :app:testDebugUnitTest    # birim testleri
```

## Yapı

```
app/src/main/java/com/bloom/assistant/
  BloomApp.kt          bağımlılıkların kurulumu, araç listesi
  MainActivity.kt      giriş noktası
  Settings.kt          API anahtarları (şifreli) ve tercihler
  llm/                 Claude istemcisi, ajan döngüsü, araç altyapısı, kişilik
  tools/               uygulama, bilgi, hafıza ve ekran araçları
  control/             erişilebilirlik servisi (ekran okuma/dokunma)
  memory/              kalıcı hafıza (JSON), belge parçalama, anahtar kelime arama
  ui/                  sohbet ekranı, ayarlar, ViewModel
```

## Sınırlar ve sonraki adımlar

- Hafıza şu an JSON dosyasında tutuluyor. Çok büyük belge kümeleri için Room/SQLite FTS'e geçmek gerekir.
- Sesli giriş ve sesli cevap henüz yok, metin tabanlı.
- Bildirim okuma, takvim ve kişi erişimi eklenmedi. Eklenirse ayrı izinler ve onay akışı gerekir.
- Ekran kontrolü, uygulamaların erişilebilirlik ağacına bağlı. Bazı uygulamalar (özellikle oyunlar ve
  özel çizilen arayüzler) bu şekilde kontrol edilemeyebilir.
- Bu sürümde derlenip birim testleri geçti. Gerçek tablette ekran kontrolü ve API çağrıları henüz
  denenmedi.
