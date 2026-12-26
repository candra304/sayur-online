import React, { useCallback, useEffect, useState } from 'react';
import { NativeModules, PermissionsAndroid, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';

const M = NativeModules.NotifGoPay as {
  isListenerEnabled(): Promise<boolean>;
  openListenerSettings(): void;
  getConfig(): Promise<{ endpoint: string; log: string; receiver?: boolean }>;
  setReceiver(on: boolean): Promise<boolean>;
  setConfig(endpoint: string, token: string): Promise<boolean>;
  sendTest(endpoint: string, token: string): Promise<string>;
} | undefined;

const DEFAULT_ENDPOINT = 'https://sayur-online-flamboyan.pages.dev/api/notif-gopay';

export default function App() {
  const [enabled, setEnabled] = useState<boolean | null>(null);
  const [endpoint, setEndpoint] = useState(DEFAULT_ENDPOINT);
  const [token, setToken] = useState('');
  const [log, setLog] = useState('Belum ada catatan.');
  const [msg, setMsg] = useState('');
  const [receiver, setReceiver] = useState(false);

  const refresh = useCallback(async (initial = false) => {
    if (!M) { setMsg('Modul native tidak ada. Ini bukan APK hasil build.'); return; }
    setEnabled(await M.isListenerEnabled());
    const c = await M.getConfig();
    if (initial && c.endpoint) setEndpoint(c.endpoint);
    setLog(c.log || 'Belum ada catatan.');
    setReceiver(!!c.receiver);
  }, []);

  useEffect(() => { refresh(true); const t = setInterval(refresh, 4000); return () => clearInterval(t); }, [refresh]);

  const save = async () => {
    if (!M) return;
    try { setMsg(await M.setConfig(endpoint.trim(), token.trim()) ? 'Endpoint dan token tersimpan (token terenkripsi di HP ini).' : 'Gunakan endpoint HTTPS tanpa kredensial, query, atau fragmen.'); }
    catch { setMsg('Konfigurasi gagal diterapkan.'); }
  };
  const toggleReceiver = async () => {
    if (!M) return;
    const on = !receiver;
    if (on && Platform.OS === 'android' && Platform.Version >= 33)
      await PermissionsAndroid.request('android.permission.POST_NOTIFICATIONS');
    try { setReceiver(await M.setReceiver(on)); setMsg(on ? 'Mode penerima nyala. HP ini akan bunyi tiap ada pembayaran masuk.' : 'Mode penerima mati.'); }
    catch { setMsg('Mode penerima gagal diubah.'); }
  };
  const test = async () => {
    setMsg('Mengirim tes…');
    if (!M) { setMsg('Modul native tidak tersedia.'); return; }
    try { setMsg(await M.sendTest(endpoint.trim(), token.trim())); } catch { setMsg('Tes gagal. Periksa jaringan dan endpoint.'); }
    refresh();
  };

  return (
    <ScrollView style={s.wrap} contentContainerStyle={s.inner}>
      <StatusBar style="dark" />
      <Text style={s.title}>Notif GoPay Sayur</Text>
      <Text style={s.sub}>Penerus notifikasi pembayaran GoPay Merchant ke web Sayur Online. Web mencocokkan nominal unik pesanan, lalu pesanan lunas dan struk otomatis.</Text>

      <View style={[s.card, enabled ? s.ok : s.warn]}>
        <Text style={s.cardTitle}>{enabled === null ? 'Mengecek izin…' : enabled ? 'Izin aktif' : 'Izin belum aktif'}</Text>
        <Text style={s.body}>
          Izin <Text style={s.bold}>Akses notifikasi</Text> memungkinkan Android memberikan notifikasi dari berbagai aplikasi. Aplikasi ini hanya memproses notifikasi pembayaran masuk dari GoPay Merchant atau GoBiz/GoFood Merchant. Nominal, judul, isi notifikasi, nama paket, dan waktu dikirim ke alamat web yang kamu simpan. Pastikan alamat itu milikmu. Aktifkan izin secara manual di Pengaturan Android; kamu bisa mencabutnya di tempat yang sama.
        </Text>
        {!enabled && (
          <Pressable style={s.btn} onPress={() => M?.openListenerSettings()}>
            <Text style={s.btnText}>Buka Pengaturan Akses Notifikasi</Text>
          </Pressable>
        )}
        <Text style={s.small}>Di halaman pengaturan, cari “Notif GoPay Sayur”, lalu aktifkan. Kembali ke sini, status berubah jadi Izin aktif.</Text>
      </View>

      <Text style={s.label}>Alamat endpoint web</Text>
      <TextInput style={s.input} value={endpoint} onChangeText={setEndpoint} autoCapitalize="none" keyboardType="url" />
      <Text style={s.label}>Token/kode akses (tersimpan terenkripsi di HP ini, terikat endpoint di atas)</Text>
      <TextInput style={s.input} value={token} onChangeText={setToken} autoCapitalize="none" secureTextEntry />
      <Pressable style={s.btn} onPress={save}><Text style={s.btnText}>Simpan</Text></Pressable>
      <Pressable style={[s.btn, s.btn2]} onPress={test}><Text style={s.btnText}>Kirim Tes ke Web</Text></Pressable>

      <View style={[s.card, receiver ? s.ok : s.warn]}>
        <Text style={s.cardTitle}>{receiver ? 'Penerima kabar: NYALA' : 'Penerima kabar: mati'}</Text>
        <Text style={s.body}>Nyalakan di HP mana pun yang mau bunyi tiap ada pembayaran masuk, tidak perlu ada GoPay Merchant di HP ini. Sensornya cukup satu HP yang ada GoPay Merchant-nya. Isi token/kode akses di atas lalu Simpan dulu.</Text>
        <Pressable style={s.btn} onPress={toggleReceiver}>
          <Text style={s.btnText}>{receiver ? 'Matikan penerima kabar' : 'Terima kabar pembayaran di HP ini'}</Text>
        </Pressable>
      </View>
      {!!msg && <Text style={s.msg}>{msg}</Text>}

      <Text style={s.label}>Catatan terakhir</Text>
      <View style={s.card}><Text style={s.mono}>{log}</Text></View>
      <Text style={s.small}>Versi 1.1.0 · Belum terbukti otomatis sebelum dites pembayaran asli di HP ini.</Text>
    </ScrollView>
  );
}

const s = StyleSheet.create({
  wrap: { flex: 1, backgroundColor: '#f7f7f2' },
  inner: { padding: 20, paddingTop: 56, gap: 12 },
  title: { fontSize: 28, fontWeight: '800', color: '#17351f' },
  sub: { fontSize: 15, lineHeight: 21, color: '#3c4a3f' },
  card: { backgroundColor: '#fff', borderRadius: 16, padding: 16, gap: 8, borderWidth: 1, borderColor: '#dde5da' },
  ok: { borderColor: '#2e7d32' }, warn: { borderColor: '#c98a00' },
  cardTitle: { fontSize: 18, fontWeight: '700', color: '#17351f' },
  body: { fontSize: 14, lineHeight: 20, color: '#333' },
  bold: { fontWeight: '700' },
  label: { fontSize: 13, fontWeight: '700', color: '#17351f', marginTop: 6 },
  input: { backgroundColor: '#fff', borderWidth: 1, borderColor: '#cbd5c8', borderRadius: 12, padding: 12, fontSize: 14 },
  btn: { backgroundColor: '#1e6b34', borderRadius: 12, padding: 14, alignItems: 'center' },
  btn2: { backgroundColor: '#33523b' },
  btnText: { color: '#fff', fontWeight: '700', fontSize: 15 },
  msg: { fontSize: 14, color: '#17351f' },
  small: { fontSize: 12, lineHeight: 17, color: '#667' },
  mono: { fontSize: 12, lineHeight: 17, color: '#333' },
});
