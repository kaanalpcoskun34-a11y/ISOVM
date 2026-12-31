# Büyük Savaş 1914 — Birinci Dünya Savaşı Android Oyunu

Birinci Dünya Savaşı'nın Batı Cephesi'nde geçen, Android için 3D bir aksiyon oyunu.
Tankla siper hatlarında ilerleyip Sopwith Camel uçağına geçerek hava savaşına katılabilirsiniz.

Tüm modeller (tanklar, uçaklar, balon, asker, siper, bunker, hangar, ağaç, bina, mermi ve efektler)
Blender ile **sıfırdan, prosedürel olarak** üretilir. Hazır model dosyası kullanılmaz.
Üretilen modeller `.wwm` ikili formatına aktarılıp APK'nın `assets` klasörüne konur.

## İçerik

- **Tanklar:** Mark IV (oyuncu), FT-17 (müttefik), A7V (Alman, düşman)
- **Uçaklar:** Sopwith Camel (oyuncu), Fokker Dr.I ve Albatros D.V (düşman)
- **Diğer:** Sahra topu, balon (Drachen), asker (İngiliz/Alman), siper, sarmaşık teli, kum torbası, bunker, hangar, ağaç, harabe ev, bayrak, mermi ve efektler
- **Harita:** Siperler, krater alanı, havaalanı ve hangar içeren 280 × 280 m savaş alanı (yükseklik haritası ile)

## Görev

1. Sahra toplarını ve A7V tanklarını yok edin (3 tank, 4 top).
2. Balonları düşürün (bonus, 3 adet).
3. Hedef siperi ele geçirin: Ele geçirme bölgesinde 7 saniye kalın.
4. Tanklarınız yok olursa oyun kaybedilir.

## Kontroller

| Kontrol | Tank | Uçak |
|---|---|---|
| Sol joystick yukarı / aşağı | İleri / geri | Burun yukarı (tırmanış) / aşağı |
| Sol joystick sağ / sol | Sağa / sola dön | Sağa / sola yatış ve dönüş |
| FIRE (sağ alt) | Top ateşi | Makineli tüfek |
| Sağ üst buton | Uçağa bin (hangarda) | Havaalanına in |
| Gaz kaydırıcı | — | Sağda dikey kaydırıcı, gaz miktarı |

Oyun bittiğinde ekrana dokunarak yeniden başlayabilirsiniz.

## Derleme

### 1. Modelleri Blender ile üret (isteğe bağlı)

Depoda hazır `.wwm` dosyaları ve harita verisi bulunur. Modelleri yeniden üretmek için
Blender 4.x (test edildi: 4.5 LTS) gerekir. Komut repo kökünden çalıştırılır:

```bash
blender -b --factory-startup -P ww1-game/blender/build_all.py -- \
    --out ww1-game/app/src/main/assets \
    --blend ww1-game/models/ww1_models.blend \
    --preview ww1-game/previews
```

- `--out`: `models/*.wwm` ile `world/` klasörünün yazılacağı yer (APK assets)
- `--blend`: düzenlenebilir Blender sahnesi (tüm modeller yan yana)
- `--preview`: her model için önizleme görseli (isteğe bağlı, Cycles CPU ile yavaştır)
- `--only model1,model2`: sadece belirli modelleri yeniden üretir
- `--no-world`: harita (`terrain.wwm`, `heightmap.wwh`, `level.json`) üretimini atlar

Depodaki önizlemeler PNG yerine JPG olarak tutulmuştur (`previews/`).

### 2. APK üret

Gereksinimler: JDK 17 veya üstü (test edildi: JDK 21), Android SDK (platform 35, build-tools 35.0.0).

```bash
# ww1-game/local.properties dosyasını kendi SDK yolunuzla oluşturun:
echo "sdk.dir=/path/to/Android/Sdk" > ww1-game/local.properties

cd ww1-game
./gradlew assembleDebug
```

APK çıktısı: `ww1-game/app/build/outputs/apk/debug/app-debug.apk`

- Paket adı: `com.ww1.game`
- minSdk 21 (Android 5.0), targetSdk 35
- OpenGL ES 2.0 gerekir
- Yatay ekran, tam ekran

`local.properties` makineye özgüdür ve depoya eklenmez.

## Proje yapısı

```
ww1-game/
├── blender/                 Blender modelleme kodu (Python)
│   ├── build_all.py         Giriş noktası: tüm modelleri ve haritayı üretir
│   ├── vehicles.py          Tanklar ve sahra topu
│   ├── aircraft.py          Uçaklar ve balon
│   ├── props.py             Asker, siper, bunker, hangar, ağaç, bina, efektler
│   ├── terrain.py           Arazi, siperler, krater, yükseklik haritası, seviye yerleşimi
│   ├── ww1_lib.py           Ortak geometri, malzeme ve .wwm dışa aktarma
│   └── preview.py           Cycles önizleme render'ı
├── models/ww1_models.blend  Tüm modellerin Blender sahnesi
├── previews/                Model önizlemeleri (JPG)
├── app/src/main/
│   ├── assets/models/       31 adet .wwm model
│   ├── assets/world/        Arazi mesh'i, yükseklik haritası, seviye tanımı (JSON)
│   └── java/com/ww1/game/
│       ├── Game.java        Oyun mantığı: tank/uçak fiziği, AI, hedefler (saf Java)
│       ├── GameRenderer.java  OpenGL ES 2.0 çizimi
│       ├── Mesh.java / Shader.java  VBO yükleme ve gölgelendirici
│       ├── Heightmap.java / Level.java  Harita ve seviye yükleme
│       ├── HudView.java     Joystick, butonlar, HP çubukları, görev ekranı
│       └── MainActivity.java
└── build.gradle, settings.gradle, gradlew  Gradle (AGP 8.7.3, Gradle 8.14.9)
```

## Bilinen sınırlamalar

- Oyun gerçek bir Android cihazda veya emülatörde **test edilmedi**. Doğrulananlar:
  Android derlemesi, Gradle ile APK üretimi, oyun mantığının JVM üzerinde simülasyonu
  (tank ve uçak fiziği, AI, hedefler, ele geçirme, iniş ve kalkış, oyun sonu)
  ve Blender önizleme render'ları.
- Dokunmatik kontroller ve görüntü performansı cihaza göre ayarlanmalıdır.
- APK debug imzasıyla üretilir. Mağaza yayını için release imzası gerekir.
- Ses yoktur.
