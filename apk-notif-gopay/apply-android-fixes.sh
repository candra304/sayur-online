#!/usr/bin/env bash
# Terapkan fix Android yang sudah terbukti ke folder android/ hasil prebuild.
# WAJIB dijalankan setiap kali `expo prebuild --clean` (prebuild regenerasi android/ dari nol).
# Dipanggil otomatis oleh build-apk.sh setelah prebuild.
# Isi: gradle.properties (jvmargs, minify ON, 2 ABI ARM, heap dibatasi),
#      proguard-rules.pro (keep Expo), build.gradle (signing config release).
set -euo pipefail

PROJECT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ANDROID_DIR="$PROJECT_DIR/android"

if [ ! -d "$ANDROID_DIR" ]; then
  echo "[apply-android-fixes] ERROR: android/ belum ada — jalankan prebuild dulu" >&2
  exit 1
fi

ensure_line() { grep -qxF -e "$1" "$2" 2>/dev/null || echo "$1" >> "$2"; }

# set_prop key value file — ganti nilai jika key sudah ada, append jika belum.
set_prop() {
  local key="$1" value="$2" file="$3"
  if grep -q "^${key}=" "$file"; then
    sed -i "s#^${key}=.*#${key}=${value}#" "$file"
  else
    echo "${key}=${value}" >> "$file"
  fi
}

# 1) gradle.properties: jvmargs lengkap (truststore + IPv4) + R8 ON + hemat memori.
GP="$ANDROID_DIR/gradle.properties"
# Pastikan file berakhir dengan newline — kalau tidak, append akan menempel di baris terakhir.
if [ -n "$(tail -c 1 "$GP")" ]; then echo >> "$GP"; fi
# Heap Gradle 1536m (bukan 2048m): VM cuma 6 GB, daemon Gradle + 3 daemon Kotlin
# + Metro + CMake 4 ABI pernah memicu OOM-killer pada build pertama.
if [ -f /home/hatch/.gradle/hatch-truststore.jks ]; then
  JVMARGS='org.gradle.jvmargs=-Xmx1536m -XX:MaxMetaspaceSize=512m -Djavax.net.ssl.trustStore=/home/hatch/.gradle/hatch-truststore.jks -Djavax.net.ssl.trustStoreType=JKS -Djavax.net.ssl.trustStorePassword=changeit -Djava.net.preferIPv4Stack=true'
else
  # GitHub Actions / mesin lain: tanpa truststore lokal Muse.
  JVMARGS='org.gradle.jvmargs=-Xmx3072m -XX:MaxMetaspaceSize=512m -Djava.net.preferIPv4Stack=true'
fi
if grep -q '^org.gradle.jvmargs=' "$GP"; then
  # Ganti baris jvmargs template (tanpa truststore/IPv4) dengan versi lengkap.
  sed -i "s#^org.gradle.jvmargs=.*#$JVMARGS#" "$GP"
else
  echo "$JVMARGS" >> "$GP"
fi
set_prop 'android.enableMinifyInReleaseBuilds' 'true' "$GP"
set_prop 'org.gradle.parallel' 'false' "$GP"
set_prop 'org.gradle.workers.max' '1' "$GP"
# Hanya 2 ABI ARM (HP asli). x86/x86_64 cuma untuk emulator — menggandakan kerja
# CMake + ukuran APK dan ikut memicu OOM pada build pertama.
set_prop 'reactNativeArchitectures' 'armeabi-v7a,arm64-v8a' "$GP"
# Batasi heap tiap Kotlin daemon (ada 3 versi Kotlin = 3 daemon, pernah makan ~3 GB).
set_prop 'kotlin.daemon.jvm.options' '-Xmx1024m' "$GP"
echo "[apply-android-fixes] gradle.properties: jvmargs + minify ON + 2 ABI + heap dibatasi"

# 2) proguard-rules.pro: keep modul Expo (R8 membuang modul yang hanya dipakai via reflection).
PR="$ANDROID_DIR/app/proguard-rules.pro"
if [ ! -f "$PR" ]; then
  printf '%s\n' '# ProGuard / R8 rules' > "$PR"
fi
if [ -n "$(tail -c 1 "$PR")" ]; then echo >> "$PR"; fi
ensure_line '-keep class expo.modules.** { *; }' "$PR"
ensure_line '-dontwarn kotlinx.serialization.internal.AnyTypeProvider' "$PR"
ensure_line '-dontwarn kotlinx.serialization.internal.LazyKType' "$PR"
echo "[apply-android-fixes] proguard-rules.pro: keep expo.modules.** + dontwarn diterapkan"

# 3) build.gradle: signing config release dari android/keystore.properties.
#    Idempotent (marker // [rn-template] Release signing) — aman dijalankan ulang.
BG="$ANDROID_DIR/app/build.gradle"
python3 - "$BG" <<'PYEOF'
import sys
path = sys.argv[1]
text = open(path).read()
marker = "// [rn-template] Release signing"
if marker in text:
    print("[apply-android-fixes] build.gradle: signing config sudah ada — dilewati")
    sys.exit(0)
defs = (
    "    // [rn-template] Release signing — baca kredensial dari android/keystore.properties\n"
    "    // (TIDAK di-commit). Kalau file tidak ada, release memakai debug signing.\n"
    '    def keystorePropertiesFile = rootProject.file("keystore.properties")\n'
    "    def keystoreProperties = new Properties()\n"
    "    def hasReleaseKeystore = keystorePropertiesFile.exists()\n"
    "    if (hasReleaseKeystore) {\n"
    "        keystoreProperties.load(new FileInputStream(keystorePropertiesFile))\n"
    "    }\n"
)
anchor = "    signingConfigs {\n"
assert anchor in text, "signingConfigs block tidak ditemukan"
text = text.replace(anchor, defs + anchor, 1)
debug_block_end = "            keyPassword 'android'\n        }\n    }\n"
assert debug_block_end in text, "debug signingConfigs block tidak ditemukan"
release_block = (
    "            keyPassword 'android'\n"
    "        }\n"
    "        release {\n"
    "            if (hasReleaseKeystore) {\n"
    '                storeFile file(keystoreProperties["storeFile"])\n'
    '                storePassword keystoreProperties["storePassword"]\n'
    '                keyAlias keystoreProperties["keyAlias"]\n'
    '                keyPassword keystoreProperties["keyPassword"]\n'
    "            }\n"
    "        }\n"
    "    }\n"
)
text = text.replace(debug_block_end, release_block, 1)
old_release_signing = (
    "        release {\n"
    "            // Caution! In production, you need to generate your own keystore file.\n"
    "            // see https://reactnative.dev/docs/signed-apk-android.\n"
    "            signingConfig signingConfigs.debug\n"
)
assert old_release_signing in text, "release buildType tidak ditemukan"
new_release_signing = (
    "        release {\n"
    "            // Caution! In production, you need to generate your own keystore file.\n"
    "            // see https://reactnative.dev/docs/signed-apk-android.\n"
    "            signingConfig hasReleaseKeystore ? signingConfigs.release : signingConfigs.debug\n"
)
text = text.replace(old_release_signing, new_release_signing, 1)
open(path, "w").write(text)
print("[apply-android-fixes] build.gradle: signing config release diterapkan")
PYEOF
