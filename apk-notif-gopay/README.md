# Notif GoPay Sayur (APK)

APK React Native + TypeScript penerus notifikasi pembayaran GoPay Merchant
ke endpoint web Sayur Online (`/api/notif-gopay`). Notification Listener
membaca notifikasi GoPay Merchant/GoBiz, parse nominal, POST nominal+isi
dengan token Bearer. Izin akses notifikasi dijelaskan di aplikasi.

Build gratis: GitHub Actions workflow `build-notif-gopay-apk.yml`
(workflow_dispatch / push folder ini), hasil artifact APK terverifikasi
`verify-apk.sh`. Ikon di CI placeholder; ikon asli ada di folder kerja lokal.
