package com.candra.notifgopay

import android.content.ComponentName
import android.content.Context
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.BroadcastReceiver
import android.content.Intent
import android.content.pm.ServiceInfo
import android.os.Build
import android.os.IBinder
import android.provider.Settings
import android.security.keystore.KeyGenParameterSpec
import android.security.keystore.KeyProperties
import android.service.notification.NotificationListenerService
import android.service.notification.StatusBarNotification
import android.util.Base64
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.facebook.react.bridge.Arguments
import com.facebook.react.ReactPackage
import com.facebook.react.bridge.NativeModule
import com.facebook.react.bridge.ReactApplicationContext as RAC
import com.facebook.react.uimanager.ViewManager
import org.json.JSONObject
import java.io.OutputStreamWriter
import java.net.HttpURLConnection
import java.net.URL
import java.security.KeyStore
import java.security.MessageDigest
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale
import javax.crypto.Cipher
import javax.crypto.KeyGenerator
import javax.crypto.SecretKey
import javax.crypto.spec.GCMParameterSpec
import kotlin.concurrent.thread

// Aplikasi yang sudah punya jalur sensor khusus; jalur umum tidak boleh dobel.
val PAKET_KHUSUS = setOf(
  "com.gojek.gopaymerchant", "com.gojek.resto", "com.gojek.gopay",
  "com.shopeepay.id", "com.shopee.id", "id.dana", "ovo.id",
  "co.id.bankbsi.superapp", "com.bsm.activity2",
  "com.whatsapp", "com.whatsapp.w4b", "com.google.android.gm",
  "com.google.android.apps.messaging", "com.samsung.android.messaging",
  "com.candra.notifgopay"
)

object NotifStore {
  fun prefs(c: Context) = c.getSharedPreferences("notif_gopay", Context.MODE_PRIVATE).also {
    if (it.contains("token")) it.edit().remove("token").apply()
  }
  // Token terenkripsi AES-GCM, kunci Android Keystore, terikat endpoint.
  private fun key(): SecretKey {
    val ks = KeyStore.getInstance("AndroidKeyStore").apply { load(null) }
    (ks.getEntry("notif_gopay_token", null) as? KeyStore.SecretKeyEntry)?.let { return it.secretKey }
    val gen = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, "AndroidKeyStore")
    gen.init(KeyGenParameterSpec.Builder("notif_gopay_token",
      KeyProperties.PURPOSE_ENCRYPT or KeyProperties.PURPOSE_DECRYPT)
      .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
      .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE).build())
    return gen.generateKey()
  }
  fun configure(c: Context, endpoint: String, token: String) {
    val e = prefs(c).edit().putString("endpoint", endpoint)
    if (token.isBlank()) e.remove("token_enc").remove("token_endpoint")
    else {
      val cipher = Cipher.getInstance("AES/GCM/NoPadding")
      cipher.init(Cipher.ENCRYPT_MODE, key())
      val enc = Base64.encodeToString(cipher.iv, Base64.NO_WRAP) + ":" +
        Base64.encodeToString(cipher.doFinal(token.toByteArray(Charsets.UTF_8)), Base64.NO_WRAP)
      e.putString("token_enc", enc).putString("token_endpoint", endpoint)
    }
    e.apply()
  }
  fun storedToken(c: Context, endpoint: String): String = runCatching {
    val pr = prefs(c)
    if (pr.getString("token_endpoint", "") != endpoint) return ""
    val parts = (pr.getString("token_enc", "") ?: return "").split(":")
    if (parts.size != 2) return ""
    val cipher = Cipher.getInstance("AES/GCM/NoPadding")
    cipher.init(Cipher.DECRYPT_MODE, key(),
      GCMParameterSpec(128, Base64.decode(parts[0], Base64.NO_WRAP)))
    String(cipher.doFinal(Base64.decode(parts[1], Base64.NO_WRAP)), Charsets.UTF_8)
  }.getOrDefault("")
  fun validEndpoint(endpoint: String) = runCatching {
    val uri = java.net.URI(endpoint)
    uri.scheme == "https" && !uri.host.isNullOrBlank() && uri.rawUserInfo == null && uri.rawQuery == null && uri.rawFragment == null
  }.getOrDefault(false)
  @Synchronized
  fun log(c: Context, msg: String) {
    val t = SimpleDateFormat("dd/MM HH:mm:ss", Locale("id")).format(Date())
    val old = prefs(c).getString("log", "") ?: ""
    prefs(c).edit().putString("log", ("$t $msg\n" + old).take(3000)).apply()
  }
  fun parseAmount(text: String): Long? {
    val matches = Regex("""(?i)\b(?:rp\.?|idr)\s*([0-9]{1,3}(?:\.[0-9]{3})+|[0-9]{1,3}(?:,[0-9]{3})+|[0-9]+)(?:[.,]([0-9]{2}))?(?!\w|[.,][0-9])""").findAll(text).toList()
    // Pecahan bukan ,00 ditolak total, jangan beralih ke nominal biaya.
    if (matches.any { it.groupValues[2].isNotEmpty() && it.groupValues[2] != "00" }) return null
    val m = matches.map { it.groupValues[1].replace(".", "").replace(",", "").toLongOrNull() }
      .distinct().toList()
    return m.singleOrNull()?.takeIf { it > 0 }
  }
  fun send(c: Context, payload: JSONObject, endpoint: String = prefs(c).getString("endpoint", "") ?: "", token: String = storedToken(c, endpoint), done: (String) -> Unit) {
    if (!validEndpoint(endpoint)) { val r = "Simpan endpoint HTTPS tanpa kredensial atau query terlebih dahulu."; log(c, r); done(r); return }
    if (token.isBlank()) { val r = "Token kosong untuk endpoint ini, tidak dikirim. Isi token lalu tekan Simpan."; log(c, r); done(r); return }
    thread {
      var result = ""
      var connection: HttpURLConnection? = null
      try {
        val conn = URL(endpoint).openConnection() as HttpURLConnection
        connection = conn
        conn.instanceFollowRedirects = false
        conn.requestMethod = "POST"; conn.connectTimeout = 10000; conn.readTimeout = 10000
        conn.doOutput = true
        conn.setRequestProperty("Content-Type", "application/json")
        conn.setRequestProperty("Authorization", "Bearer $token")
        OutputStreamWriter(conn.outputStream).use { it.write(payload.toString()) }
        result = "HTTP ${conn.responseCode} nominal=${payload.optLong("nominal")}"
      } catch (_: Exception) { result = "Gagal kirim: periksa jaringan dan endpoint." }
      finally { connection?.disconnect() }
      log(c, result); done(result)
    }
  }
}

class GoPayListenerService : NotificationListenerService() {
  override fun onNotificationPosted(sbn: StatusBarNotification) {
    try {
      val pkg = sbn.packageName ?: return
      if ((sbn.notification.flags and android.app.Notification.FLAG_GROUP_SUMMARY) != 0) return
      val pr0 = NotifStore.prefs(this)
      if (!pr0.getBoolean("sensor_induk", true)) return
      val ex0 = sbn.notification.extras
      val title0 = ex0.getCharSequence("android.title")?.toString() ?: ""
      val text0 = ex0.getCharSequence("android.text")?.toString() ?: ""
      val big0 = ex0.getCharSequence("android.bigText")?.toString() ?: ""
      val isi0 = listOf(text0, big0).filter { it.isNotBlank() }.distinct().joinToString(" | ")
      fun kirimKotak(kategori: String, sumber: String, judul: String, isi: String, pengirim: String, grup: String) {
        if (isi.isBlank() && judul.isBlank()) return
        val hash = MessageDigest.getInstance("SHA-256")
          .digest(("${sbn.key}|$kategori|$judul|$isi").toByteArray(Charsets.UTF_8))
          .joinToString("") { "%02x".format(it) }
        val now = System.currentTimeMillis()
        if (pr0.getString("last_kotak_dedupe", "") == hash && now - pr0.getLong("last_kotak_at", 0) < 10 * 60 * 1000) return
        pr0.edit().putString("last_kotak_dedupe", hash).putLong("last_kotak_at", now).apply()
        val endpoint = (pr0.getString("endpoint", "") ?: "").replace("/api/notif-gopay", "/api/kotak-masuk")
        val payload = JSONObject().put("kategori", kategori).put("sumber", sumber)
          .put("judul", judul).put("isi", isi).put("pengirim", pengirim).put("grup", grup)
          .put("idempotensi", hash)
        NotifStore.log(this, "Kotak masuk $kategori dari $sumber")
        NotifStore.send(this, payload, endpoint, NotifStore.storedToken(this, pr0.getString("endpoint", "") ?: "")) {}
      }
      when (pkg) {
        "com.whatsapp", "com.whatsapp.w4b" -> {
          val grupDiizinkan = (pr0.getString("grup_wa", "") ?: "").trim()
          if (grupDiizinkan.isEmpty()) return
          // Judul notifikasi grup WA: "Nama Grup" atau "Nama Grup: Pengirim" / subText nama grup.
          val sub = ex0.getCharSequence("android.subText")?.toString() ?: ""
          val cocokGrup = title0.equals(grupDiizinkan, true) || sub.equals(grupDiizinkan, true) ||
            title0.startsWith("$grupDiizinkan:", true) || title0.startsWith("$grupDiizinkan ", true)
          if (!cocokGrup) return
          val pengirim = when {
            title0.contains(":") -> title0.substringAfter(":").trim()
            isi0.contains(":") -> isi0.substringBefore(":").trim().take(60)
            else -> ""
          }
          kirimKotak("wa", "whatsapp", title0, isi0, pengirim, grupDiizinkan); return
        }
        "com.google.android.gm" -> {
          if (!pr0.getBoolean("sensor_email", false)) return
          kirimKotak("email", "gmail", title0, isi0, title0, ""); return
        }
        "com.google.android.apps.messaging", "com.samsung.android.messaging" -> {
          if (!pr0.getBoolean("sensor_sms", false)) return
          kirimKotak("sms", "sms", title0, isi0, title0, ""); return
        }
      }
      // Paket aplikasi penerima dana yang didengar -> label sumber.
      val sumber = mapOf(
        "com.gojek.gopaymerchant" to "gopay-merchant",
        "com.gojek.resto" to "gopay-merchant",
        "com.gojek.gopay" to "gopay",
        "com.shopeepay.id" to "shopeepay",
        "com.shopee.id" to "shopeepay",
        "id.dana" to "dana",
        "ovo.id" to "ovo",
        "co.id.bankbsi.superapp" to "bsi",
        "com.bsm.activity2" to "bsi"
      )[pkg]
      if (sumber != null) {
      val ex = sbn.notification.extras
      val title = ex.getCharSequence("android.title")?.toString() ?: ""
      val text = ex.getCharSequence("android.text")?.toString() ?: ""
      val big = ex.getCharSequence("android.bigText")?.toString() ?: ""
      val full = listOf(title, text, big).filter { it.isNotBlank() }.distinct().joinToString(" | ")
      // Hanya dana MASUK. Merchant: frasa lama. E-wallet/bank: wajib frasa masuk
      // eksplisit, karena "pembayaran berhasil" di sana artinya dana keluar.
      val masuk = if (sumber == "gopay-merchant")
        Regex("""(?i)\b(?:pembayaran\s+(?:masuk|diterima|berhasil|sukses)|(?:menerima|terima|ada)\s+pembayaran|uang\s+masuk|saldo\s+bertambah)\b""")
      else
        Regex("""(?i)(?:transfer\s+(?:dana\s+)?masuk|dana\s+masuk|uang\s+masuk|pembayaran\s+(?:masuk|diterima)|top\s?up\s+berhasil|saldo\s+(?:bertambah|masuk)|kredit|diterima|received)""")
      if (!masuk.containsMatchIn(full)) return
      val nominal = NotifStore.parseAmount(full) ?: return
      if (listOf("gagal", "batal", "kedaluwarsa", "refund", "pengembalian", "belum", "menunggu", "pending", "promo", "tidak berhasil",
          "cashback", "poin", "kupon", "diskon", "terkirim", "berhasil dikirim", "berhasil dibayar", "debit", "penarikan", "tarik tunai")
          .any { full.lowercase().contains(it) }) return
      val hash = MessageDigest.getInstance("SHA-256")
        .digest(("${sbn.key}|$full").toByteArray(Charsets.UTF_8))
        .joinToString("") { "%02x".format(it) }
      val pr = NotifStore.prefs(this); val now = System.currentTimeMillis()
      if (pr.getString("last_dedupe", "") == hash && now - pr.getLong("last_dedupe_at", 0) < 10 * 60 * 1000) return
      pr.edit().putString("last_dedupe", hash).putLong("last_dedupe_at", now).apply()
      val payload = JSONObject()
        .put("sumber", "notif-gopay-sayur")
        .put("sumber_aplikasi", sumber)
        .put("paket", pkg).put("judul", title).put("isi", "[$sumber] $full")
        .put("nominal", nominal).put("waktu", sbn.postTime)
        .put("idempotensi", hash)
      NotifStore.log(this, "Notifikasi $pkg nominal=$nominal")
      NotifStore.send(this, payload) {}
      return
      }
      // Jalur umum: hanya aplikasi yang dinyalakan manual user di daftar aplikasi.
      if (pkg in PAKET_KHUSUS) return
      if ((sbn.notification.flags and android.app.Notification.FLAG_ONGOING_EVENT) != 0) return
      val appsOn = pr0.getStringSet("apps_on", emptySet()) ?: emptySet()
      if (pkg !in appsOn) return
      val label = runCatching {
        packageManager.getApplicationLabel(packageManager.getApplicationInfo(pkg, 0)).toString()
      }.getOrDefault(pkg)
      kirimKotak("lainnya", pkg, title0, isi0, label, "")
    } catch (_: Exception) {}
  }
}

class NotifGoPayModule(private val ctx: ReactApplicationContext) : ReactContextBaseJavaModule(ctx) {
  override fun getName() = "NotifGoPay"
  @ReactMethod fun isListenerEnabled(p: Promise) {
    val flat = Settings.Secure.getString(ctx.contentResolver, "enabled_notification_listeners") ?: ""
    p.resolve(flat.contains(ComponentName(ctx, GoPayListenerService::class.java).flattenToString()))
  }
  @ReactMethod fun openListenerSettings() {
    val i = Intent(Settings.ACTION_NOTIFICATION_LISTENER_SETTINGS).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
    ctx.startActivity(i)
  }
  @ReactMethod fun getConfig(p: Promise) {
    val pr = NotifStore.prefs(ctx)
    p.resolve(Arguments.createMap().apply {
      putString("endpoint", pr.getString("endpoint", "") ?: "")

      putString("log", pr.getString("log", "") ?: "")
      putBoolean("receiver", pr.getBoolean("receiver_on", false))
      putString("grupWa", pr.getString("grup_wa", "") ?: "")
      putBoolean("sensorEmail", pr.getBoolean("sensor_email", false))
      putBoolean("sensorSms", pr.getBoolean("sensor_sms", false))
      putBoolean("sensorInduk", pr.getBoolean("sensor_induk", true))
    })
  }
  @ReactMethod fun setConfig(endpoint: String, token: String, p: Promise) {
    if (!NotifStore.validEndpoint(endpoint)) { p.resolve(false); return }
    NotifStore.configure(ctx, endpoint, token)
    p.resolve(true)
  }
  @ReactMethod fun setReceiver(on: Boolean, p: Promise) {
    NotifStore.prefs(ctx).edit().putBoolean("receiver_on", on).apply()
    val i = Intent(ctx, KabarService::class.java)
    if (on) { if (Build.VERSION.SDK_INT >= 26) ctx.startForegroundService(i) else ctx.startService(i) }
    else ctx.stopService(i)
    p.resolve(on)
  }
  @ReactMethod fun setSensor(grupWa: String, email: Boolean, sms: Boolean, p: Promise) {
    NotifStore.prefs(ctx).edit().putString("grup_wa", grupWa.trim())
      .putBoolean("sensor_email", email).putBoolean("sensor_sms", sms).apply()
    p.resolve(true)
  }
  @ReactMethod fun setSensorInduk(on: Boolean, p: Promise) {
    NotifStore.prefs(ctx).edit().putBoolean("sensor_induk", on).apply()
    p.resolve(on)
  }
  // Semua aplikasi yang bisa dibuka dari launcher HP ini (queries MAIN/LAUNCHER
  // di manifest; tanpa QUERY_ALL_PACKAGES). Bawaan OFF, khusus ditandai.
  @ReactMethod fun getInstalledApps(p: Promise) {
    thread {
      val hasil = Arguments.createArray()
      runCatching {
        val pm = ctx.packageManager
        val intent = Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_LAUNCHER)
        val appsOn = NotifStore.prefs(ctx).getStringSet("apps_on", emptySet()) ?: emptySet()
        val terlihat = mutableSetOf<String>()
        pm.queryIntentActivities(intent, 0)
          .map { it.activityInfo.packageName to it.loadLabel(pm).toString() }
          .filter { terlihat.add(it.first) }
          .sortedBy { it.second.lowercase() }
          .forEach { (paket, nama) ->
            hasil.pushMap(Arguments.createMap().apply {
              putString("nama", nama)
              putString("paket", paket)
              putBoolean("khusus", paket in PAKET_KHUSUS)
              putBoolean("on", paket in appsOn)
            })
          }
      }
      p.resolve(hasil)
    }
  }
  @ReactMethod fun setAppSensor(paket: String, on: Boolean, p: Promise) {
    val pr = NotifStore.prefs(ctx)
    val appsOn = (pr.getStringSet("apps_on", emptySet()) ?: emptySet()).toMutableSet()
    if (on) appsOn.add(paket) else appsOn.remove(paket)
    pr.edit().putStringSet("apps_on", appsOn).apply()
    p.resolve(on)
  }
  // GET HTTPS ke Desk memakai token tersimpan; token tidak pernah keluar ke JS.
  @ReactMethod fun deskGet(path: String, p: Promise) {
    if (!path.startsWith("/api/") || path.contains("..")) { p.resolve(""); return }
    val pr = NotifStore.prefs(ctx)
    val endpoint = pr.getString("endpoint", "") ?: ""
    val token = NotifStore.storedToken(ctx, endpoint)
    if (!NotifStore.validEndpoint(endpoint) || token.isBlank()) { p.resolve(""); return }
    val base = endpoint.substringBefore("/api/")
    thread {
      var hasil = ""
      var conn: HttpURLConnection? = null
      try {
        conn = URL(base + path).openConnection() as HttpURLConnection
        conn.instanceFollowRedirects = false
        conn.connectTimeout = 10000; conn.readTimeout = 10000
        conn.setRequestProperty("Authorization", "Bearer $token")
        if (conn.responseCode == 200) hasil = conn.inputStream.bufferedReader().readText()
      } catch (_: Exception) {} finally { conn?.disconnect() }
      p.resolve(hasil)
    }
  }
  @ReactMethod fun sendTest(endpoint: String, token: String, p: Promise) {
    val payload = JSONObject().put("sumber", "notif-gopay-sayur").put("tes", true)
      .put("judul", "Tes").put("isi", "Tes dari APK Multi Sensor").put("nominal", 1)
      .put("waktu", System.currentTimeMillis())
    NotifStore.send(ctx, payload, endpoint, token) { p.resolve(it) }
  }
}

class NotifGoPayPackage : ReactPackage {
  override fun createNativeModules(c: RAC): List<NativeModule> = listOf(NotifGoPayModule(c))
  override fun createViewManagers(c: RAC): List<ViewManager<*, *>> = emptyList()
}

class KabarService : Service() {
  @Volatile private var jalan = false
  override fun onBind(intent: Intent?): IBinder? = null
  override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
    buatChannel()
    val buka = PendingIntent.getActivity(this, 0,
      Intent(this, MainActivity::class.java), PendingIntent.FLAG_IMMUTABLE)
    val n = Notification.Builder(this, "kabar")
      .setSmallIcon(android.R.drawable.ic_dialog_info)
      .setContentTitle("APK Multi Sensor")
      .setContentText("Menunggu kabar pembayaran")
      .setContentIntent(buka).setOngoing(true).build()
    if (Build.VERSION.SDK_INT >= 29)
      startForeground(7, n, ServiceInfo.FOREGROUND_SERVICE_TYPE_DATA_SYNC)
    else startForeground(7, n)
    if (!jalan) { jalan = true; thread { loop() } }
    return START_STICKY
  }
  override fun onDestroy() { jalan = false; super.onDestroy() }
  private fun buatChannel() {
    if (Build.VERSION.SDK_INT < 26) return
    val nm = getSystemService(NotificationManager::class.java)
    nm.createNotificationChannel(NotificationChannel("kabar", "Kabar pembayaran", NotificationManager.IMPORTANCE_LOW))
    nm.createNotificationChannel(NotificationChannel("pembayaran", "Pembayaran masuk", NotificationManager.IMPORTANCE_HIGH))
  }
  private fun rupiah(v: Long) = "Rp" + java.text.NumberFormat.getInstance(Locale("id", "ID")).format(v)
  private fun loop() {
    while (jalan) {
      try { cek() } catch (_: Exception) {}
      try { Thread.sleep(20000) } catch (_: Exception) {}
    }
  }
  private fun cek() {
    val pr = NotifStore.prefs(this)
    val endpoint = pr.getString("endpoint", "") ?: ""
    val token = NotifStore.storedToken(this, endpoint)
    if (!NotifStore.validEndpoint(endpoint) || token.isBlank()) return
    val sejak = pr.getLong("kabar_last_id", 0)
    val url = endpoint.replace("/api/notif-gopay", "/api/kabar") + "?sejak=" + sejak
    val conn = URL(url).openConnection() as HttpURLConnection
    try {
      conn.instanceFollowRedirects = false
      conn.connectTimeout = 10000; conn.readTimeout = 10000
      conn.setRequestProperty("Authorization", "Bearer $token")
      if (conn.responseCode != 200) return
      val body = conn.inputStream.bufferedReader().readText()
      val json = JSONObject(body)
      val terakhir = json.optLong("terakhir", sejak)
      val arr = json.optJSONArray("kabar")
      if (arr != null) for (i in 0 until arr.length()) {
        val k = arr.getJSONObject(i)
        val nominal = k.optLong("nominal")
        val kode = k.optString("kode")
        val teks = if (k.optInt("cocok") == 1) "Pesanan $kode lunas, total " + rupiah(k.optLong("total"))
          else "Belum cocok ke pesanan mana pun"
        val buka = PendingIntent.getActivity(this, k.optInt("id"),
          Intent(this, MainActivity::class.java), PendingIntent.FLAG_IMMUTABLE)
        val notif = Notification.Builder(this, "pembayaran")
          .setSmallIcon(android.R.drawable.ic_dialog_info)
          .setContentTitle("Pembayaran masuk " + rupiah(nominal))
          .setContentText(teks).setContentIntent(buka).setAutoCancel(true).build()
        getSystemService(NotificationManager::class.java).notify(1000 + k.optInt("id"), notif)
        NotifStore.log(this, "Kabar pembayaran nominal=$nominal kode=$kode")
      }
      if (terakhir > sejak) pr.edit().putLong("kabar_last_id", terakhir).apply()
    } finally { conn.disconnect() }
  }
}

class BootReceiver : BroadcastReceiver() {
  override fun onReceive(c: Context, intent: Intent) {
    if (intent.action != Intent.ACTION_BOOT_COMPLETED) return
    if (!NotifStore.prefs(c).getBoolean("receiver_on", false)) return
    val i = Intent(c, KabarService::class.java)
    if (Build.VERSION.SDK_INT >= 26) c.startForegroundService(i) else c.startService(i)
  }
}
