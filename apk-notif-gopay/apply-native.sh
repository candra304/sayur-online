#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
PKG_DIR=android/app/src/main/java/com/candra/notifgopay
mkdir -p "$PKG_DIR"
cp native/NotifGoPay.kt "$PKG_DIR/"
python3 - <<'PY'
import pathlib
m = pathlib.Path('android/app/src/main/AndroidManifest.xml')
t = m.read_text()
svc = '''    <service android:name=".GoPayListenerService" android:label="APK Multi Sensor" android:permission="android.permission.BIND_NOTIFICATION_LISTENER_SERVICE" android:exported="true">
      <intent-filter><action android:name="android.service.notification.NotificationListenerService" /></intent-filter>
    </service>
'''
kabar = '''    <service android:name=".KabarService" android:exported="false" android:foregroundServiceType="dataSync" />
    <receiver android:name=".BootReceiver" android:exported="true">
      <intent-filter><action android:name="android.intent.action.BOOT_COMPLETED" /></intent-filter>
    </receiver>
'''
queries = '''    <intent>
      <action android:name="android.intent.action.MAIN" />
      <category android:name="android.intent.category.LAUNCHER" />
    </intent>
'''
if 'android.intent.category.LAUNCHER' not in t.split('</queries>')[0]:
    t = t.replace('</queries>', queries + '  </queries>', 1)
    m.write_text(t)
if 'KabarService' not in t:
    t = t.replace('</application>', kabar + '  </application>')
if 'GoPayListenerService' not in t:
    t = t.replace('</application>', svc + '  </application>')
    m.write_text(t)
m.write_text(t)
a = pathlib.Path('android/app/src/main/java/com/candra/notifgopay/MainApplication.kt')
t = a.read_text()
if 'NotifGoPayPackage' not in t:
    t = t.replace('// add(MyReactNativePackage())', 'add(NotifGoPayPackage())')
    a.write_text(t)
print('native diterapkan')
PY
