#!/usr/bin/env bash
# Verifikasi APK — langkah WAJIB sebelum kirim APK ke HP / Play Store.
# Usage: ./verify-apk.sh [path-apk]   (default: hasil/apk-multi-sensor-v1.4.0.apk)
# Cek: aapt2 badging, apksigner verify (+ sertifikat penandatangan),
#      dexdump (modul kunci harus ada — bukti R8 tidak membuangnya),
#      isi APK (dex/.so/bundle).
set -euo pipefail

PROJECT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
APK="${1:-$PROJECT_DIR/hasil/apk-multi-sensor-v1.4.0.apk}"
BT="${ANDROID_HOME:-$HOME/Android/sdk}/build-tools/36.0.0"
[ -d "$BT" ] || BT="$(ls -d "${ANDROID_HOME:-$HOME/Android/sdk}"/build-tools/*/ 2>/dev/null | sort -V | tail -1)"
BT="${BT%/}"

# apksigner butuh java di PATH — resolve JDK 17 (RN) seperti build-apk.sh.
if ! command -v java >/dev/null 2>&1; then
  for d in "$HOME"/Android/jdk17/jdk-17*/ "$HOME"/Android/jdk17 "$HOME"/Android/jdk21; do
    if [ -x "$d/bin/java" ]; then
      export PATH="$d/bin:$PATH"
      break
    fi
  done
fi
FAIL=0

[ -f "$APK" ] || { echo "FAIL: APK tidak ditemukan: $APK" >&2; exit 1; }

echo "=== aapt2 dump badging ==="
BADGING="$("$BT/aapt2" dump badging "$APK")" || FAIL=1
echo "$BADGING" | grep -E "^package:|^sdkVersion:|^targetSdkVersion:|^application-label:|^launchable-activity:" || FAIL=1
echo "$BADGING" | grep -q "package: name='com.candra.notifgopay' versionCode='5' versionName='1.4.0'" || { echo "FAIL: package/versionCode/versionName bukan com.candra.notifgopay / 5 / 1.4.0"; FAIL=1; }
echo "$BADGING" | grep -q "^application-label:'APK Multi Sensor'" || { echo "FAIL: application-label bukan APK Multi Sensor"; FAIL=1; }

echo "=== apksigner verify ==="
"$BT/apksigner" verify --verbose --print-certs "$APK" || FAIL=1

echo "=== dexdump: modul kunci (harus > 0 refs) ==="
TMPD="$(mktemp -d)"
trap 'rm -rf "$TMPD"' EXIT
unzip -o -q "$APK" 'classes*.dex' -d "$TMPD"
for mod in 'expo/modules' 'com/facebook/react' 'com/candra/notifgopay'; do
  count=0
  for dex in "$TMPD"/classes*.dex; do
    c="$("$BT/dexdump" "$dex" 2>/dev/null | grep -c "$mod" || true)"
    count=$((count + c))
  done
  if [ "$count" -gt 0 ]; then
    echo "OK: $mod ($count refs)"
  else
    echo "FAIL: $mod (0 refs)"
    FAIL=1
  fi
done

echo "=== string fitur di bundle ==="
unzip -p "$APK" assets/index.android.bundle > "$TMPD/bundle" 2>/dev/null || FAIL=1
# Bundle Hermes: string berkarakter non-ASCII disimpan UTF-16, cek dua encoding.
for s in 'APK Multi Sensor' 'Semua aplikasi di HP ini' 'Sensor utama' 'sayur-online-flamboyan.pages.dev/api/notif-gopay'; do
  if python3 -c 'import sys; b=open(sys.argv[1],"rb").read(); s=sys.argv[2]; sys.exit(0 if s.encode() in b or s.encode("utf-16le") in b else 1)' "$TMPD/bundle" "$s"; then echo "OK bundle: $s"; else echo "FAIL bundle: $s tidak ada"; FAIL=1; fi
done

echo "=== isi APK ==="
unzip -l "$APK" | grep -E "classes[0-9]*\.dex|lib/.*\.so|assets/index.android.bundle" || FAIL=1
ls -lh "$APK"

if [ "$FAIL" -eq 0 ]; then
  echo "=== VERIFIKASI LULUS ==="
else
  echo "=== VERIFIKASI GAGAL ===" >&2
  exit 1
fi
