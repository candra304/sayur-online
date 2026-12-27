import React, { useCallback, useEffect, useState } from 'react';
import { Linking, NativeModules, PermissionsAndroid, Platform, Pressable, ScrollView, Share, StyleSheet, Text, TextInput, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';

// Desk Sayur Online — tampilan mengikuti desain Google Stitch (luas, sidebar),
// wiring teknis Muse. Sensor pembayaran + penerima kabar tetap seperti v1.2.
const M = NativeModules.NotifGoPay as {
  isListenerEnabled(): Promise<boolean>;
  openListenerSettings(): void;
  getConfig(): Promise<{ endpoint: string; log: string; receiver?: boolean; grupWa?: string; sensorEmail?: boolean; sensorSms?: boolean; sensorInduk?: boolean }>;
  setReceiver(on: boolean): Promise<boolean>;
  setConfig(endpoint: string, token: string): Promise<boolean>;
  setSensor(grupWa: string, email: boolean, sms: boolean): Promise<boolean>;
  setSensorInduk(on: boolean): Promise<boolean>;
  getInstalledApps(): Promise<{ nama: string; paket: string; khusus: boolean; on: boolean }[]>;
  setAppSensor(paket: string, on: boolean): Promise<boolean>;
  deskGet(path: string): Promise<string>;
  sendTest(endpoint: string, token: string): Promise<string>;
} | undefined;

const DEFAULT_ENDPOINT = 'https://sayur-online-flamboyan.pages.dev/api/notif-gopay';
const rp = (v: number) => 'Rp' + (v || 0).toLocaleString('id-ID');
const waktu = (iso?: string | null) => iso ? new Date(iso).toLocaleString('id-ID', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }) : '-';

type Pesanan = { kode: string; total: number; nominal_unik: number; status: string; dibuat_at: string; lunas_at: string | null; biaya_layanan: number; items: { nama: string; qty: number; satuan: string; harga: number }[] };
type Pesan = { id: number; kategori: string; sumber: string; judul: string; isi: string; pengirim: string; grup: string; dibuat_at: string };
type Kabar = { id: number; nominal: number; kode: string | null; total: number | null; cocok: number; created_at: string };

export default function App() {
  const [tab, setTab] = useState<'ringkasan' | 'pesanan' | 'kotak' | 'sensor'>('ringkasan');
  const [enabled, setEnabled] = useState<boolean | null>(null);
  const [endpoint, setEndpoint] = useState(DEFAULT_ENDPOINT);
  const [token, setToken] = useState('');
  const [log, setLog] = useState('Belum ada catatan.');
  const [msg, setMsg] = useState('');
  const [receiver, setReceiver] = useState(false);
  const [grupWa, setGrupWa] = useState('');
  const [sensorEmail, setSensorEmail] = useState(false);
  const [sensorSms, setSensorSms] = useState(false);
  const [ringkasan, setRingkasan] = useState<any>(null);
  const [pesanan, setPesanan] = useState<Pesanan[]>([]);
  const [kabar, setKabar] = useState<Kabar[]>([]);
  const [filter, setFilter] = useState<'semua' | 'menunggu' | 'lunas'>('semua');
  const [detail, setDetail] = useState<Pesanan | null>(null);
  const [katKotak, setKatKotak] = useState<'wa' | 'pembayaran' | 'email' | 'sms' | 'lainnya'>('wa');
  const [kotak, setKotak] = useState<Pesan[]>([]);
  const [deskMsg, setDeskMsg] = useState('');
  const [sensorInduk, setSensorInduk] = useState(true);
  const [apps, setApps] = useState<{ nama: string; paket: string; khusus: boolean; on: boolean }[]>([]);
  const [cariApp, setCariApp] = useState('');

  const muatDesk = useCallback(async () => {
    if (!M?.deskGet) return;
    try {
      const raw = await M.deskGet('/api/desk');
      if (!raw) { setDeskMsg('Desk belum tersambung. Isi token/kode akses di tab Sensor, Simpan, lalu kembali ke sini.'); return; }
      const d = JSON.parse(raw);
      setRingkasan(d.ringkasan); setPesanan(d.pesanan || []); setKabar(d.kabar || []); setDeskMsg('');
    } catch { setDeskMsg('Data Desk gagal dibaca.'); }
  }, []);

  const muatKotak = useCallback(async (kat: string) => {
    if (!M?.deskGet || kat === 'pembayaran') return;
    try {
      const raw = await M.deskGet('/api/kotak-masuk?kategori=' + kat);
      setKotak(raw ? (JSON.parse(raw).pesan || []) : []);
    } catch { setKotak([]); }
  }, []);

  const refresh = useCallback(async (initial = false) => {
    if (!M) { setMsg('Modul native tidak ada. Ini bukan APK hasil build.'); return; }
    setEnabled(await M.isListenerEnabled());
    const c = await M.getConfig();
    if (initial) {
      if (c.endpoint) setEndpoint(c.endpoint);
      setGrupWa(c.grupWa || ''); setSensorEmail(!!c.sensorEmail); setSensorSms(!!c.sensorSms); setSensorInduk(c.sensorInduk !== false);
    }
    setLog(c.log || 'Belum ada catatan.');
    setReceiver(!!c.receiver);
  }, []);

  useEffect(() => { refresh(true); muatDesk(); const t = setInterval(refresh, 5000); return () => clearInterval(t); }, [refresh, muatDesk]);
  useEffect(() => { if (tab === 'kotak') muatKotak(katKotak); if (tab === 'ringkasan' || tab === 'pesanan') muatDesk(); }, [tab, katKotak, muatDesk, muatKotak]);
  useEffect(() => { if (tab === 'sensor' && M?.getInstalledApps) M.getInstalledApps().then(setApps).catch(() => {}); }, [tab]);

  const save = async () => {
    if (!M) return;
    try {
      const ok = await M.setConfig(endpoint.trim(), token.trim());
      await M.setSensor(grupWa, sensorEmail, sensorSms);
      setMsg(ok ? 'Tersimpan. Token terenkripsi di HP ini, sensor WA/email/SMS mengikuti pengaturan di bawah.' : 'Gunakan endpoint HTTPS tanpa kredensial, query, atau fragmen.');
      muatDesk();
    } catch { setMsg('Konfigurasi gagal diterapkan.'); }
  };
  const toggleReceiver = async () => {
    if (!M) return;
    const on = !receiver;
    if (on && Platform.OS === 'android' && Platform.Version >= 33)
      await PermissionsAndroid.request('android.permission.POST_NOTIFICATIONS');
    try { setReceiver(await M.setReceiver(on)); setMsg(on ? 'Mode penerima nyala. HP ini bunyi tiap ada pembayaran masuk.' : 'Mode penerima mati.'); }
    catch { setMsg('Mode penerima gagal diubah.'); }
  };
  const test = async () => {
    setMsg('Mengirim tes…');
    if (!M) { setMsg('Modul native tidak tersedia.'); return; }
    try { setMsg(await M.sendTest(endpoint.trim(), token.trim())); } catch { setMsg('Tes gagal. Periksa jaringan dan endpoint.'); }
    refresh();
  };
  const toggleInduk = async () => { if (M?.setSensorInduk) setSensorInduk(await M.setSensorInduk(!sensorInduk)); };
  const toggleApp = async (paket: string, on: boolean) => {
    if (!M?.setAppSensor) return;
    const hasil = await M.setAppSensor(paket, on);
    setApps(a => a.map(x => x.paket === paket ? { ...x, on: hasil } : x));
  };
  const linkStruk = (kode: string) => endpoint.replace(/\/api\/.*$/, '') + '/struk?kode=' + kode;

  const badge = (status: string) => (
    <Text style={[s.badge, status === 'lunas' ? s.badgeLunas : s.badgeMenunggu]}>{status === 'lunas' ? 'LUNAS' : 'MENUNGGU'}</Text>
  );
  const barisPesanan = (p: Pesanan) => (
    <Pressable key={p.kode} style={s.row} onPress={() => { setDetail(p); setTab('pesanan'); }}>
      <View style={{ flex: 2 }}>
        <Text style={s.rowTitle}>{p.kode}</Text>
        <Text style={s.small}>{p.items.length ? p.items.map(i => `${i.nama} x${i.qty}`).join(', ') : 'Belanja Sayur Online'} · {waktu(p.dibuat_at)}</Text>
      </View>
      <View style={{ alignItems: 'flex-end', gap: 4 }}>
        <Text style={s.rowTitle}>{rp(p.total)}</Text>
        <Text style={s.small}>unik {rp(p.nominal_unik)}</Text>
        {badge(p.status)}
      </View>
    </Pressable>
  );

  return (
    <View style={s.shell}>
      <StatusBar style="light" />
      <View style={s.sidebar}>
        <Text style={s.logo}>Sayur{'\n'}Online</Text>
        <Text style={s.logoSub}>Desk</Text>
        {([['ringkasan', 'Ringkasan'], ['pesanan', 'Pesanan'], ['kotak', 'Kotak Masuk'], ['sensor', 'Sensor']] as const).map(([k, label]) => (
          <Pressable key={k} style={[s.nav, tab === k && s.navAktif]} onPress={() => setTab(k)}>
            <Text style={[s.navText, tab === k && s.navTextAktif]}>{label}</Text>
          </Pressable>
        ))}
        <Text style={s.sideSmall}>{enabled ? 'Sensor izin aktif' : 'Sensor izin mati'}{'\n'}{receiver ? 'Penerima NYALA' : 'Penerima mati'}</Text>
      </View>

      <ScrollView style={s.main} contentContainerStyle={s.inner}>
        {tab === 'ringkasan' && (<>
          <Text style={s.title}>Ringkasan Hari Ini</Text>
          {!!deskMsg && <Text style={s.msg}>{deskMsg}</Text>}
          <View style={s.stats}>
            <View style={s.stat}><Text style={s.statNum}>{ringkasan?.pesanan_masuk_hari_ini ?? '-'}</Text><Text style={s.small}>Pesanan masuk</Text></View>
            <View style={s.stat}><Text style={s.statNum}>{ringkasan?.lunas_hari_ini ?? '-'}</Text><Text style={s.small}>Lunas hari ini</Text></View>
            <View style={s.stat}><Text style={s.statNum}>{ringkasan?.menunggu ?? '-'}</Text><Text style={s.small}>Menunggu bayar</Text></View>
            <View style={s.stat}><Text style={s.statNum}>{ringkasan ? rp(ringkasan.uang_lunas_hari_ini) : '-'}</Text><Text style={s.small}>Uang lunas hari ini</Text></View>
          </View>
          <Text style={s.label}>Pesanan terbaru</Text>
          {pesanan.slice(0, 8).map(barisPesanan)}
          {!pesanan.length && <Text style={s.small}>Belum ada pesanan terbaca.</Text>}
          <Text style={s.label}>Kabar pembayaran terbaru</Text>
          {kabar.slice(0, 8).map(k => (
            <View key={k.id} style={s.row}>
              <Text style={[s.rowTitle, { flex: 1 }]}>Pembayaran masuk {rp(k.nominal)}</Text>
              <Text style={s.small}>{k.cocok ? `Lunas ${k.kode}` : 'Belum cocok'} · {waktu(k.created_at)}</Text>
            </View>
          ))}
          {!kabar.length && <Text style={s.small}>Belum ada kabar pembayaran.</Text>}
        </>)}

        {tab === 'pesanan' && !detail && (<>
          <Text style={s.title}>Daftar Pesanan</Text>
          <View style={s.chips}>
            {([['semua', 'Semua'], ['menunggu', 'Menunggu'], ['lunas', 'Lunas']] as const).map(([k, label]) => (
              <Pressable key={k} style={[s.chip, filter === k && s.chipAktif]} onPress={() => setFilter(k)}>
                <Text style={[s.chipText, filter === k && s.chipTextAktif]}>{label}</Text>
              </Pressable>
            ))}
          </View>
          {pesanan.filter(p => filter === 'semua' || p.status === filter).map(barisPesanan)}
          {!pesanan.length && <Text style={s.small}>Belum ada pesanan terbaca. {deskMsg}</Text>}
        </>)}

        {tab === 'pesanan' && detail && (<>
          <Pressable onPress={() => setDetail(null)}><Text style={s.kembali}>‹ Kembali ke daftar</Text></Pressable>
          <Text style={s.title}>{detail.kode}</Text>
          {badge(detail.status)}
          <View style={s.card}>
            {(detail.items.length ? detail.items : [{ nama: 'Belanja Sayur Online', qty: 1, satuan: '', harga: detail.total }]).map((i, n) => (
              <View key={n} style={s.rowFlat}>
                <Text style={{ flex: 1 }}>{i.nama} x{i.qty}{i.satuan ? ' ' + i.satuan : ''}</Text>
                <Text>{rp(i.harga * i.qty)}</Text>
              </View>
            ))}
            {detail.biaya_layanan > 0 && <View style={s.rowFlat}><Text style={{ flex: 1 }}>Biaya layanan</Text><Text>{rp(detail.biaya_layanan)}</Text></View>}
            <View style={s.rowFlat}><Text style={[s.rowTitle, { flex: 1 }]}>Total</Text><Text style={s.rowTitle}>{rp(detail.total)}</Text></View>
            <Text style={s.small}>Nominal unik dibayar: {rp(detail.nominal_unik)} · Dibuat {waktu(detail.dibuat_at)}{detail.lunas_at ? ' · Lunas ' + waktu(detail.lunas_at) : ''}</Text>
          </View>
          <Pressable style={s.btn} onPress={() => Share.share({ message: 'Struk Sayur Online ' + detail.kode + ': ' + linkStruk(detail.kode) })}>
            <Text style={s.btnText}>Kirim Link Struk</Text>
          </Pressable>
          <Pressable style={[s.btn, s.btn2]} onPress={() => Linking.openURL(linkStruk(detail.kode))}>
            <Text style={s.btnText}>Buka Struk</Text>
          </Pressable>
        </>)}

        {tab === 'kotak' && (<>
          <Text style={s.title}>Kotak Masuk</Text>
          <View style={s.chips}>
            {([['wa', 'WA'], ['pembayaran', 'Pembayaran'], ['email', 'Email & Kode'], ['sms', 'SMS'], ['lainnya', 'Lainnya']] as const).map(([k, label]) => (
              <Pressable key={k} style={[s.chip, katKotak === k && s.chipAktif]} onPress={() => setKatKotak(k)}>
                <Text style={[s.chipText, katKotak === k && s.chipTextAktif]}>{label}</Text>
              </Pressable>
            ))}
          </View>
          {katKotak === 'pembayaran' ? kabar.map(k => (
            <View key={k.id} style={s.card}>
              <Text style={s.rowTitle}>Pembayaran masuk {rp(k.nominal)}</Text>
              <Text style={s.small}>{k.cocok ? `Cocok, pesanan ${k.kode} lunas total ${rp(k.total || 0)}` : 'Belum cocok ke pesanan'} · {waktu(k.created_at)}</Text>
            </View>
          )) : kotak.map(m => (
            <View key={m.id} style={s.card}>
              <Text style={s.rowTitle}>{m.grup || m.judul || m.sumber}</Text>
              {!!m.pengirim && <Text style={s.small}>Dari: {m.pengirim} · {waktu(m.dibuat_at)}</Text>}
              {!!m.sumber && <Text style={s.small}>{m.sumber}</Text>}
              <Text style={s.body}>{m.isi}</Text>
            </View>
          ))}
          {katKotak !== 'pembayaran' && !kotak.length && <Text style={s.small}>Belum ada pesan kategori ini. Sensor WA perlu nama grup diisi di tab Sensor; email/SMS perlu saklarnya dinyalakan.</Text>}
          {katKotak === 'pembayaran' && !kabar.length && <Text style={s.small}>Belum ada kabar pembayaran.</Text>}
        </>)}

        {tab === 'sensor' && (<>
          <Text style={s.title}>Sensor & Penerima</Text>
          <View style={[s.card, enabled ? s.ok : s.warn]}>
            <Text style={s.cardTitle}>{enabled === null ? 'Mengecek izin…' : enabled ? 'Izin akses notifikasi aktif' : 'Izin belum aktif'}</Text>
            <Text style={s.body}>APK ini hanya memproses notifikasi dari aplikasi yang kamu pilih: pembayaran masuk GoPay Merchant, GoPay, ShopeePay, DANA, OVO, BSI; pesan grup WA yang namanya kamu isi; email Gmail dan SMS bila saklarnya kamu nyalakan; dan aplikasi lain apa pun di HP ini yang kamu nyalakan manual di daftar bawah. Yang OFF tidak diteruskan sama sekali. Semuanya lewat HTTPS ke Desk milikmu. Izin diberikan manual di Pengaturan Android dan bisa dicabut kapan saja.</Text>
            {!enabled && (
              <Pressable style={s.btn} onPress={() => M?.openListenerSettings()}>
                <Text style={s.btnText}>Buka Pengaturan Akses Notifikasi</Text>
              </Pressable>
            )}
            <Pressable style={[s.chip, sensorInduk && s.chipAktif]} onPress={toggleInduk}>
              <Text style={[s.chipText, sensorInduk && s.chipTextAktif]}>Sensor utama: {sensorInduk ? 'NYALA' : 'MATI (semua berhenti diteruskan)'}</Text>
            </Pressable>
          </View>

          <Text style={s.label}>Alamat endpoint web</Text>
          <TextInput style={s.input} value={endpoint} onChangeText={setEndpoint} autoCapitalize="none" keyboardType="url" />
          <Text style={s.label}>Token/kode akses (tersimpan terenkripsi di HP ini)</Text>
          <TextInput style={s.input} value={token} onChangeText={setToken} autoCapitalize="none" secureTextEntry />
          <Text style={s.label}>Nama grup WA yang diteruskan ke Desk (kosong = sensor WA mati)</Text>
          <TextInput style={s.input} value={grupWa} onChangeText={setGrupWa} placeholder="Nama grup persis seperti di WA" />
          <View style={s.chips}>
            <Pressable style={[s.chip, sensorEmail && s.chipAktif]} onPress={() => setSensorEmail(!sensorEmail)}>
              <Text style={[s.chipText, sensorEmail && s.chipTextAktif]}>Sensor email Gmail: {sensorEmail ? 'NYALA' : 'mati'}</Text>
            </Pressable>
            <Pressable style={[s.chip, sensorSms && s.chipAktif]} onPress={() => setSensorSms(!sensorSms)}>
              <Text style={[s.chipText, sensorSms && s.chipTextAktif]}>Sensor SMS: {sensorSms ? 'NYALA' : 'mati'}</Text>
            </Pressable>
          </View>
          <Text style={s.small}>Email dan SMS hanya dari akun/nomor sendiri di HP sensor ini. Bawaan mati, nyalakan hanya bila perlu.</Text>
          <Pressable style={s.btn} onPress={save}><Text style={s.btnText}>Simpan</Text></Pressable>
          <Pressable style={[s.btn, s.btn2]} onPress={test}><Text style={s.btnText}>Kirim Tes ke Web</Text></Pressable>

          <Text style={s.label}>Semua aplikasi di HP ini ({apps.length}) — nyalakan manual yang mau disambungkan ke Desk</Text>
          <Text style={s.small}>Bawaan semua OFF. Yang ON, notifikasinya diteruskan lewat HTTPS ke Kotak Masuk kategori Lainnya. Android hanya bisa membaca notifikasi aplikasi lain, bukan isi di dalam aplikasinya. Aplikasi bertanda sensor khusus sudah punya jalur sendiri di atas, tidak dobel.</Text>
          <TextInput style={s.input} value={cariApp} onChangeText={setCariApp} placeholder="Cari nama aplikasi…" autoCapitalize="none" />
          {apps
            .filter(a => !cariApp || (a.nama + ' ' + a.paket).toLowerCase().includes(cariApp.toLowerCase()))
            .sort((a, b) => Number(b.on) - Number(a.on) || a.nama.localeCompare(b.nama))
            .slice(0, 80)
            .map(a => (
              <View key={a.paket} style={s.row}>
                <View style={{ flex: 1 }}>
                  <Text style={s.rowTitle}>{a.nama}</Text>
                  <Text style={s.small}>{a.paket}</Text>
                </View>
                {a.khusus
                  ? <Text style={s.badge}>SENSOR KHUSUS</Text>
                  : (
                    <Pressable style={[s.chip, a.on && s.chipAktif]} onPress={() => toggleApp(a.paket, !a.on)}>
                      <Text style={[s.chipText, a.on && s.chipTextAktif]}>{a.on ? 'ON' : 'OFF'}</Text>
                    </Pressable>
                  )}
              </View>
            ))}
          {!apps.length && <Text style={s.small}>Daftar aplikasi belum terbaca. Buka ulang tab Sensor.</Text>}

          <View style={[s.card, receiver ? s.ok : s.warn]}>
            <Text style={s.cardTitle}>{receiver ? 'Penerima kabar: NYALA' : 'Penerima kabar: mati'}</Text>
            <Text style={s.body}>Nyalakan di HP mana pun yang mau bunyi tiap ada pembayaran masuk. Sensor pembayaran cukup satu HP yang ada aplikasi penerima dananya.</Text>
            <Pressable style={s.btn} onPress={toggleReceiver}>
              <Text style={s.btnText}>{receiver ? 'Matikan penerima kabar' : 'Terima kabar pembayaran di HP ini'}</Text>
            </Pressable>
          </View>
          {!!msg && <Text style={s.msg}>{msg}</Text>}
          <Text style={s.label}>Catatan terakhir</Text>
          <View style={s.card}><Text style={s.mono}>{log}</Text></View>
          <Text style={s.small}>APK Multi Sensor · Desk Sayur Online v1.4.0 · Desain Google Stitch, wiring Muse. Belum terbukti otomatis sebelum dites pesan dan pembayaran asli di HP sensor.</Text>
        </>)}
      </ScrollView>
    </View>
  );
}

const s = StyleSheet.create({
  shell: { flex: 1, flexDirection: 'row', backgroundColor: '#f4f7f1' },
  sidebar: { width: 104, backgroundColor: '#14532d', paddingTop: 48, paddingHorizontal: 10, gap: 8 },
  logo: { color: '#fff', fontSize: 20, fontWeight: '800', lineHeight: 24 },
  logoSub: { color: '#bbf7d0', fontSize: 13, fontWeight: '700', marginBottom: 12 },
  nav: { borderRadius: 10, paddingVertical: 10, paddingHorizontal: 8 },
  navAktif: { backgroundColor: '#ffffff' },
  navText: { color: '#dcfce7', fontWeight: '700', fontSize: 13 },
  navTextAktif: { color: '#14532d' },
  sideSmall: { color: '#bbf7d0', fontSize: 11, lineHeight: 16, marginTop: 16 },
  main: { flex: 1 },
  inner: { padding: 16, paddingTop: 48, gap: 12 },
  title: { fontSize: 26, fontWeight: '800', color: '#17351f' },
  stats: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  stat: { flexGrow: 1, flexBasis: '45%', backgroundColor: '#fff', borderRadius: 14, padding: 14, borderWidth: 1, borderColor: '#dde5da' },
  statNum: { fontSize: 22, fontWeight: '800', color: '#14532d' },
  card: { backgroundColor: '#fff', borderRadius: 14, padding: 14, gap: 6, borderWidth: 1, borderColor: '#dde5da' },
  ok: { borderColor: '#2e7d32' }, warn: { borderColor: '#c98a00' },
  cardTitle: { fontSize: 17, fontWeight: '700', color: '#17351f' },
  row: { flexDirection: 'row', backgroundColor: '#fff', borderRadius: 12, padding: 12, gap: 10, borderWidth: 1, borderColor: '#dde5da', alignItems: 'center' },
  rowFlat: { flexDirection: 'row', paddingVertical: 4 },
  rowTitle: { fontSize: 15, fontWeight: '700', color: '#17351f' },
  badge: { fontSize: 11, fontWeight: '800', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 999, overflow: 'hidden' },
  badgeLunas: { backgroundColor: '#dcfce7', color: '#166534' },
  badgeMenunggu: { backgroundColor: '#fef3c7', color: '#92400e' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { borderWidth: 1, borderColor: '#b7c9b2', borderRadius: 999, paddingHorizontal: 12, paddingVertical: 7, backgroundColor: '#fff' },
  chipAktif: { backgroundColor: '#14532d', borderColor: '#14532d' },
  chipText: { color: '#14532d', fontWeight: '700', fontSize: 13 },
  chipTextAktif: { color: '#fff' },
  body: { fontSize: 14, lineHeight: 20, color: '#333' },
  label: { fontSize: 13, fontWeight: '700', color: '#17351f', marginTop: 6 },
  input: { backgroundColor: '#fff', borderWidth: 1, borderColor: '#cbd5c8', borderRadius: 12, padding: 12, fontSize: 14 },
  btn: { backgroundColor: '#1e6b34', borderRadius: 12, padding: 14, alignItems: 'center' },
  btn2: { backgroundColor: '#33523b' },
  btnText: { color: '#fff', fontWeight: '700', fontSize: 15 },
  msg: { fontSize: 14, color: '#17351f' },
  kembali: { color: '#14532d', fontWeight: '700', fontSize: 15 },
  small: { fontSize: 12, lineHeight: 17, color: '#5b6b5e' },
  mono: { fontSize: 12, lineHeight: 17, color: '#333' },
});
