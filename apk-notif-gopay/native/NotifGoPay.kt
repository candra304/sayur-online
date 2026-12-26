package com.candra.notifgopay

import android.content.ComponentName
import android.content.Context
import android.content.Intent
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
      if (pkg !in setOf("com.gojek.gopaymerchant", "com.gojek.resto")) return
      if ((sbn.notification.flags and android.app.Notification.FLAG_GROUP_SUMMARY) != 0) return
      val ex = sbn.notification.extras
      val title = ex.getCharSequence("android.title")?.toString() ?: ""
      val text = ex.getCharSequence("android.text")?.toString() ?: ""
      val big = ex.getCharSequence("android.bigText")?.toString() ?: ""
      val full = listOf(title, text, big).filter { it.isNotBlank() }.distinct().joinToString(" | ")
      if (!Regex("""(?i)\b(?:pembayaran\s+(?:masuk|diterima|berhasil|sukses)|(?:menerima|terima|ada)\s+pembayaran|uang\s+masuk|saldo\s+bertambah)\b""").containsMatchIn(full)) return
      val nominal = NotifStore.parseAmount(full) ?: return
      if (listOf("gagal", "batal", "kedaluwarsa", "refund", "pengembalian", "belum", "menunggu", "pending", "promo", "tidak berhasil").any { full.lowercase().contains(it) }) return
      val hash = MessageDigest.getInstance("SHA-256")
        .digest(("${sbn.key}|$full").toByteArray(Charsets.UTF_8))
        .joinToString("") { "%02x".format(it) }
      val pr = NotifStore.prefs(this); val now = System.currentTimeMillis()
      if (pr.getString("last_dedupe", "") == hash && now - pr.getLong("last_dedupe_at", 0) < 10 * 60 * 1000) return
      pr.edit().putString("last_dedupe", hash).putLong("last_dedupe_at", now).apply()
      val payload = JSONObject()
        .put("sumber", "notif-gopay-sayur")
        .put("paket", pkg).put("judul", title).put("isi", full)
        .put("nominal", nominal).put("waktu", sbn.postTime)
        .put("idempotensi", hash)
      NotifStore.log(this, "Notifikasi $pkg nominal=$nominal")
      NotifStore.send(this, payload) {}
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
    })
  }
  @ReactMethod fun setConfig(endpoint: String, token: String, p: Promise) {
    if (!NotifStore.validEndpoint(endpoint)) { p.resolve(false); return }
    NotifStore.configure(ctx, endpoint, token)
    p.resolve(true)
  }
  @ReactMethod fun sendTest(endpoint: String, token: String, p: Promise) {
    val payload = JSONObject().put("sumber", "notif-gopay-sayur").put("tes", true)
      .put("judul", "Tes").put("isi", "Tes dari aplikasi Notif GoPay Sayur").put("nominal", 1)
      .put("waktu", System.currentTimeMillis())
    NotifStore.send(ctx, payload, endpoint, token) { p.resolve(it) }
  }
}

class NotifGoPayPackage : ReactPackage {
  override fun createNativeModules(c: RAC): List<NativeModule> = listOf(NotifGoPayModule(c))
  override fun createViewManagers(c: RAC): List<ViewManager<*, *>> = emptyList()
}
