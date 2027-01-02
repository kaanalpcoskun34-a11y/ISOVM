#!/usr/bin/env bash
# Gingerbread Tarayıcı derleme betiği.
#
#   ./build.sh          -> build/GingerbreadBrowser.apk üretir
#   ./build.sh test     -> URL yardımcılarının birim testlerini çalıştırır
#
# Gereksinimler:
#   - JDK 8+ (javac, keytool)
#   - Android SDK: platforms/android-10 ve build-tools/30.0.3
#     ANDROID_HOME (ya da ANDROID_SDK_ROOT) bu SDK'yı göstermeli.
#     Kurulum: sdkmanager "platforms;android-10" "build-tools;30.0.3"
#
# Neden bu araçlar?
#   - android.jar (API 10) ile derlendiği için 2.3'te olmayan API'ler derleme aşamasında yakalanır.
#   - d8 --min-api 9 ile dex sürüm 035 üretilir; Dalvik (2.3) bunu okur.
#   - apksigner --min-sdk-version 9 ile v1 (JAR) imzası SHA-1 ile atılır; eski Android bunu doğrular.
#   - İmza yalnızca v1'dir. v2/v3 şeması Android 7/9'dan önce tanınmaz.
set -euo pipefail

HERE="$(cd "$(dirname "$0")" && pwd)"
OUT="$HERE/build"

SDK="${ANDROID_HOME:-${ANDROID_SDK_ROOT:-}}"
BUILD_TOOLS_VERSION="${BUILD_TOOLS_VERSION:-30.0.3}"
PLATFORM="${PLATFORM:-android-10}"

# Hata ayıklama imzası; yayın için kendi anahtarını KEYSTORE ile ver.
KEYSTORE="${KEYSTORE:-$HOME/.gbrowser/debug.keystore}"
KEY_ALIAS="gbrowser"
KEY_PASS="android"

die() { echo "HATA: $*" >&2; exit 1; }

if [ "${1:-}" = "test" ]; then
    command -v javac >/dev/null || die "javac bulunamadı (JDK gerekli)."
    rm -rf "$OUT/test"; mkdir -p "$OUT/test"
    echo "==> Testler derleniyor"
    javac -encoding UTF-8 -d "$OUT/test" \
        "$HERE/app/src/main/java/com/isovm/gbrowser/UrlUtil.java" \
        "$HERE/test/com/isovm/gbrowser/UrlUtilTest.java"
    echo "==> Testler çalışıyor"
    java -cp "$OUT/test" com.isovm.gbrowser.UrlUtilTest
    exit 0
fi

[ -n "$SDK" ] || die "ANDROID_HOME tanımlı değil. Android SDK yolunu ver."
BT="$SDK/build-tools/$BUILD_TOOLS_VERSION"
ANDROID_JAR="$SDK/platforms/$PLATFORM/android.jar"
for required in "$BT/aapt" "$BT/d8" "$BT/apksigner" "$BT/zipalign" "$ANDROID_JAR"; do
    [ -e "$required" ] || die "Eksik: $required (sdkmanager ile kur)."
done
for tool in javac keytool; do
    command -v "$tool" >/dev/null || die "$tool bulunamadı (JDK gerekli)."
done

rm -rf "$OUT"
mkdir -p "$OUT/classes" "$OUT/dex" "$OUT/gen"

echo "==> R.java üretiliyor"
"$BT/aapt" package -f -m -J "$OUT/gen" \
    -M "$HERE/app/src/main/AndroidManifest.xml" \
    -S "$HERE/app/src/main/res" \
    -A "$HERE/app/src/main/assets" \
    -I "$ANDROID_JAR"

echo "==> Java derleniyor (API 10 android.jar)"
find "$HERE/app/src/main/java" "$OUT/gen" -name '*.java' > "$OUT/sources.txt"
# -parameters: JDK 21 javac, iç (anonim) sınıfların dış örnek parametresi için adsız
# MethodParameters özniteliği yazıyor; d8 bu adsız parametrede çöküyor. Parametrelere
# ad vermek bu çökmeyi önler.
javac -encoding UTF-8 -source 8 -target 8 -Xlint:-options -parameters \
    -bootclasspath "$ANDROID_JAR" -classpath "$ANDROID_JAR" \
    -d "$OUT/classes" @"$OUT/sources.txt"

echo "==> dex üretiliyor (min-api 9)"
mapfile -t CLASS_FILES < <(find "$OUT/classes" -name '*.class')
"$BT/d8" --release --min-api 9 --lib "$ANDROID_JAR" --output "$OUT/dex" "${CLASS_FILES[@]}"
[ -f "$OUT/dex/classes.dex" ] || die "classes.dex üretilemedi."

echo "==> Kaynaklar paketleniyor"
"$BT/aapt" package -f \
    -M "$HERE/app/src/main/AndroidManifest.xml" \
    -S "$HERE/app/src/main/res" \
    -A "$HERE/app/src/main/assets" \
    -I "$ANDROID_JAR" \
    -F "$OUT/app-unsigned.apk"
(cd "$OUT/dex" && "$BT/aapt" add "$OUT/app-unsigned.apk" classes.dex >/dev/null)

if [ ! -f "$KEYSTORE" ]; then
    echo "==> Hata ayıklama anahtarı oluşturuluyor: $KEYSTORE"
    mkdir -p "$(dirname "$KEYSTORE")"
    keytool -genkeypair -keystore "$KEYSTORE" -storepass "$KEY_PASS" -keypass "$KEY_PASS" \
        -alias "$KEY_ALIAS" -keyalg RSA -keysize 2048 -validity 10000 \
        -dname "CN=Gingerbread Browser Debug" >/dev/null 2>&1
fi

echo "==> İmzalanıyor (yalnızca v1, SHA-1)"
"$BT/apksigner" sign \
    --ks "$KEYSTORE" --ks-key-alias "$KEY_ALIAS" \
    --ks-pass "pass:$KEY_PASS" --key-pass "pass:$KEY_PASS" \
    --min-sdk-version 9 \
    --v1-signing-enabled true --v2-signing-enabled false --v3-signing-enabled false \
    --out "$OUT/app-signed.apk" "$OUT/app-unsigned.apk"

echo "==> Hizalanıyor"
"$BT/zipalign" -f 4 "$OUT/app-signed.apk" "$OUT/GingerbreadBrowser.apk"

echo "==> Doğrulama"
"$BT/apksigner" verify --min-sdk-version 9 --verbose "$OUT/GingerbreadBrowser.apk" | grep -E "Verified|Signer|Number" || true
"$BT/aapt" dump badging "$OUT/GingerbreadBrowser.apk" | grep -E "^package|sdkVersion|targetSdkVersion|application-label|uses-permission" || true

echo
echo "Bitti: $OUT/GingerbreadBrowser.apk"
