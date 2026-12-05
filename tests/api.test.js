const test = require('node:test');
const assert = require('node:assert/strict');
const { createApi } = require('../js/services/api.js');

function mem() {
  const m = new Map();
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k) };
}
function setup(t0 = new Date(2026, 10, 14, 9, 0, 0), storage = mem()) {
  const clock = { t: t0 };
  const api = createApi({ storage, now: () => clock.t, seed: 'minimal' });
  return { api, clock, storage };
}
const rejects = (p, code) => assert.rejects(p, (e) => e.code === code, `harus ditolak dengan ${code}`);
const admin = (api) => api.login('admin@simkema.local', 'admin123');
const anggotaInput = (n, extra = {}) => ({ nama_lengkap: `Anggota ${n}`, nim: `21${String(n).padStart(5, '0')}`, username: `user${n}`, email: `a${n}@kampus.id`, password: 'rahasia1', ...extra });
const kegInput = (extra = {}) => ({ nama_kegiatan: 'Rapat Rutin', deskripsi: 'Rapat', tanggal: '2026-11-14', waktu_mulai: '08:00', waktu_selesai: '10:00', ...extra });

test('login lewat username dan lewat email, tak peka huruf besar; NIM tidak bisa dipakai login', async () => {
  const { api } = setup();
  assert.equal((await api.login('rafi', 'anggota123')).role, 'anggota');
  assert.equal((await api.login('RAFI', 'anggota123')).role, 'anggota');
  assert.equal((await api.login('ADMIN@SimKema.local', 'admin123')).role, 'admin');
  assert.equal((await api.login('admin', 'admin123')).role, 'admin');
  await rejects(api.login('2110001', 'anggota123'), 'kredensial_salah');
  assert.equal((await api.me()).role, 'admin');
  await api.logout();
  assert.equal(await api.me(), null);
});

test('login gagal memberi kredensial_salah untuk sandi salah maupun akun tak ada', async () => {
  const { api } = setup();
  await rejects(api.login('2110001', 'salah'), 'kredensial_salah');
  await rejects(api.login('tidakada', 'x'), 'kredensial_salah');
});

test('createAnggota memvalidasi per field', async () => {
  const { api } = setup();
  await admin(api);
  await assert.rejects(api.createAnggota({ nama_lengkap: '', nim: '', email: 'bukan-email', password: '123' }), (e) => {
    assert.equal(e.code, 'validasi');
    assert.deepEqual(Object.keys(e.fields).sort(), ['email', 'nama_lengkap', 'nim', 'password', 'username']);
    return true;
  });
});

test('NIM dan email ganda ditolak (email tak peka huruf besar)', async () => {
  const { api } = setup();
  await admin(api);
  await api.createAnggota(anggotaInput(1));
  await assert.rejects(api.createAnggota(anggotaInput(2, { nim: '2100001' })), (e) => e.code === 'validasi' && !!e.fields.nim);
  await assert.rejects(api.createAnggota(anggotaInput(3, { email: 'A1@KAMPUS.ID' })), (e) => e.code === 'validasi' && !!e.fields.email);
  await assert.rejects(api.createAnggota(anggotaInput(4, { username: 'USER1' })), (e) => e.code === 'validasi' && !!e.fields.username);
  await assert.rejects(api.createAnggota(anggotaInput(5, { username: 'rafi' })), (e) => e.code === 'validasi' && !!e.fields.username, 'bentrok dengan username anggota demo');
});

test('username: 3-30 karakter huruf kecil/angka/titik/garis bawah/strip, tanpa spasi atau @', async () => {
  const { api } = setup();
  await admin(api);
  for (const bad of ['ab', 'a b c', 'x@y', 'Ünal', 'a'.repeat(31)]) {
    await assert.rejects(api.createAnggota(anggotaInput(9, { username: bad })), (e) => e.code === 'validasi' && !!e.fields.username, `harus ditolak: ${bad}`);
  }
  const u = await api.createAnggota(anggotaInput(9, { username: '  Budi.Santoso_9-x ' }));
  assert.equal(u.username, 'budi.santoso_9-x', 'disimpan huruf kecil dan dipangkas');
});

test('updateAnggota dengan sandi kosong tidak mengubah sandi; sandi baru berlaku', async () => {
  const { api } = setup();
  await admin(api);
  const u = await api.createAnggota(anggotaInput(1));
  await api.updateAnggota(u.id_user, { nama_lengkap: 'Baru', nim: u.nim, username: u.username, email: u.email, password: '' });
  await api.login(u.username, 'rahasia1');
  await admin(api);
  await api.updateAnggota(u.id_user, { nama_lengkap: 'Baru', nim: u.nim, username: u.username, email: u.email, password: 'sandibaru9' });
  await rejects(api.login(u.username, 'rahasia1'), 'kredensial_salah');
  assert.equal((await api.login(u.username, 'sandibaru9')).nama_lengkap, 'Baru');
});

test('akun admin tidak bisa dihapus; menghapus anggota ikut menghapus kehadirannya', async () => {
  const { api } = setup();
  const a = await admin(api);
  await rejects(api.deleteAnggota(a.id_user), 'admin_tidak_bisa_dihapus');
  const u = await api.createAnggota(anggotaInput(1));
  const k = await api.createKegiatan(kegInput());
  await api.login(u.username, 'rahasia1');
  await api.absen(k.id_kegiatan);
  await admin(api);
  await api.deleteAnggota(u.id_user);
  const r = await api.rekap(k.id_kegiatan);
  assert.equal(r.hadir.length, 0);
  assert.equal(r.jumlahAnggota, 1);
});

test('createKegiatan menolak waktu_selesai <= waktu_mulai dan nama kosong', async () => {
  const { api } = setup();
  await admin(api);
  await assert.rejects(api.createKegiatan(kegInput({ waktu_selesai: '08:00' })), (e) => e.code === 'validasi' && !!e.fields.waktu_selesai);
  await assert.rejects(api.createKegiatan(kegInput({ nama_kegiatan: '' })), (e) => e.code === 'validasi' && !!e.fields.nama_kegiatan);
});

test('absen sah tepat di waktu_mulai dan waktu_selesai, ditolak semenit di luar', async () => {
  const { api, clock } = setup();
  await admin(api);
  const k = await api.createKegiatan(kegInput());
  const users = [];
  for (let n = 1; n <= 4; n++) users.push(await api.createAnggota(anggotaInput(n)));
  const tryAt = async (u, h, m) => {
    clock.t = new Date(2026, 10, 14, h, m, 0);
    await api.login(u.username, 'rahasia1');
    return api.absen(k.id_kegiatan);
  };
  await rejects(tryAt(users[0], 7, 59), 'belum_mulai');
  assert.ok((await tryAt(users[1], 8, 0)).waktu_absensi);
  assert.ok((await tryAt(users[2], 10, 0)).waktu_absensi);
  await rejects(tryAt(users[3], 10, 1), 'sudah_selesai');
});

test('absen kedua ditolak sudah_absen dan hanya satu catatan', async () => {
  const { api } = setup();
  await admin(api);
  const u = await api.createAnggota(anggotaInput(1));
  const k = await api.createKegiatan(kegInput());
  await api.login(u.username, 'rahasia1');
  await api.absen(k.id_kegiatan);
  await rejects(api.absen(k.id_kegiatan), 'sudah_absen');
  assert.equal((await api.riwayat()).length, 1);
});

test('admin tidak bisa absen; id kegiatan tak ada menghasilkan tidak_ditemukan', async () => {
  const { api } = setup();
  await admin(api);
  const k = await api.createKegiatan(kegInput());
  await rejects(api.absen(k.id_kegiatan), 'bukan_anggota');
  await api.login('rafi', 'anggota123');
  await rejects(api.absen(9999), 'tidak_ditemukan');
});

test('izin peran: anggota dilarang, tanpa login tidak_login', async () => {
  const { api } = setup();
  await rejects(api.listAnggota({}), 'tidak_login');
  await rejects(api.absen(1), 'tidak_login');
  await api.login('rafi', 'anggota123');
  await rejects(api.listAnggota({}), 'dilarang');
  await rejects(api.createKegiatan(kegInput()), 'dilarang');
  await rejects(api.rekap(1), 'dilarang');
  await admin(api);
  await rejects(api.riwayat(), 'dilarang');
});

test('rekap tidak menghitung admin dan memisahkan hadir/belum', async () => {
  const { api } = setup();
  await admin(api);
  const u = await api.createAnggota(anggotaInput(1));
  const k = await api.createKegiatan(kegInput());
  await api.login(u.username, 'rahasia1');
  await api.absen(k.id_kegiatan);
  await admin(api);
  const r = await api.rekap(k.id_kegiatan);
  assert.equal(r.jumlahAnggota, 2);
  assert.deepEqual(r.hadir.map((x) => x.nim), [u.nim]);
  assert.deepEqual(r.belum.map((x) => x.nim), ['2110001']);
});

test('dashboard.rataRata hanya dari kegiatan selesai, null bila tidak ada', async () => {
  const { api, clock } = setup();
  await admin(api);
  assert.equal((await api.dashboard()).rataRata, null);
  const k = await api.createKegiatan(kegInput());
  await api.login('rafi', 'anggota123');
  await api.absen(k.id_kegiatan);
  await admin(api);
  assert.equal((await api.dashboard()).rataRata, null, 'kegiatan berlangsung belum dihitung');
  clock.t = new Date(2026, 10, 14, 11, 0, 0);
  const d = await api.dashboard();
  assert.equal(d.rataRata, 1);
  assert.equal(d.totalAnggota, 1);
  assert.equal(d.totalKegiatan, 1);
});

test('rekapCsv berawalan BOM dan menetralkan sel berawalan = + - @', async () => {
  const { api } = setup();
  await admin(api);
  const u = await api.createAnggota(anggotaInput(1, { nama_lengkap: '=HYPERLINK("x")' }));
  const k = await api.createKegiatan(kegInput());
  await api.login(u.username, 'rahasia1');
  await api.absen(k.id_kegiatan);
  await admin(api);
  const csv = await api.rekapCsv(k.id_kegiatan);
  assert.ok(csv.startsWith('﻿Nama,NIM,Status,Waktu Absen'));
  assert.ok(csv.includes('"\'=HYPERLINK(""x"")"'), csv);
});

test('listAnggota memfilter q dan memaginasi 20 baris', async () => {
  const { api } = setup();
  await admin(api);
  for (let i = 1; i <= 25; i++) await api.createAnggota(anggotaInput(i));
  const p1 = await api.listAnggota({ page: 1 });
  assert.equal(p1.rows.length, 20);
  assert.equal(p1.total, 26);
  assert.equal(p1.pages, 2);
  assert.equal((await api.listAnggota({ page: 2 })).rows.length, 6);
  const q = await api.listAnggota({ q: 'anggota 7' });
  assert.deepEqual(q.rows.map((r) => r.nim), ['2100007']);
  assert.equal((await api.listAnggota({ q: '2100012' })).total, 1);
  assert.ok(p1.rows.every((r) => r.role === 'anggota' && !('password' in r)));
});

test('listKegiatan memuat status, hitungan, dan sudah_absen untuk anggota', async () => {
  const { api } = setup();
  await admin(api);
  const k1 = await api.createKegiatan(kegInput());
  await api.createKegiatan(kegInput({ nama_kegiatan: 'Besok', tanggal: '2026-11-15' }));
  await api.createKegiatan(kegInput({ nama_kegiatan: 'Kemarin', tanggal: '2026-11-13' }));
  await api.login('rafi', 'anggota123');
  await api.absen(k1.id_kegiatan);
  const { rows } = await api.listKegiatan({});
  const by = Object.fromEntries(rows.map((r) => [r.nama_kegiatan, r]));
  assert.equal(by['Rapat Rutin'].status, 'berlangsung');
  assert.equal(by['Rapat Rutin'].sudah_absen, true);
  assert.equal(by['Rapat Rutin'].jumlah_hadir, 1);
  assert.equal(by['Rapat Rutin'].jumlah_anggota, 1);
  assert.equal(by['Besok'].status, 'akan_datang');
  assert.equal(by['Besok'].sudah_absen, false);
  assert.equal(by['Kemarin'].status, 'selesai');
});

test('riwayat hanya milik pengguna yang login', async () => {
  const { api } = setup();
  await admin(api);
  const u = await api.createAnggota(anggotaInput(1));
  const k = await api.createKegiatan(kegInput());
  await api.login(u.username, 'rahasia1');
  await api.absen(k.id_kegiatan);
  await api.login('rafi', 'anggota123');
  assert.equal((await api.riwayat()).length, 0);
  await api.login(u.username, 'rahasia1');
  const r = await api.riwayat();
  assert.deepEqual(r.map((x) => [x.nama_kegiatan, x.status]), [['Rapat Rutin', 'Hadir']]);
});

test('ubahSandi memeriksa sandi lama dan panjang minimal', async () => {
  const { api } = setup();
  await api.login('rafi', 'anggota123');
  await rejects(api.ubahSandi({ lama: 'salah', baru: 'barubaru' }), 'kredensial_salah');
  await assert.rejects(api.ubahSandi({ lama: 'anggota123', baru: '123' }), (e) => e.code === 'validasi' && !!e.fields.baru);
  await api.ubahSandi({ lama: 'anggota123', baru: 'barubaru' });
  await api.login('rafi', 'barubaru');
});

test('updateKegiatan mempertahankan kehadiran; deleteKegiatan menghapusnya', async () => {
  const { api } = setup();
  await admin(api);
  const k = await api.createKegiatan(kegInput());
  await api.login('rafi', 'anggota123');
  await api.absen(k.id_kegiatan);
  await admin(api);
  await api.updateKegiatan(k.id_kegiatan, kegInput({ waktu_mulai: '08:30' }));
  assert.equal((await api.rekap(k.id_kegiatan)).hadir.length, 1);
  await api.deleteKegiatan(k.id_kegiatan);
  await rejects(api.getKegiatan(k.id_kegiatan), 'tidak_ditemukan');
  await api.login('rafi', 'anggota123');
  assert.equal((await api.riwayat()).length, 0);
});

test('data dan sesi bertahan di storage yang sama', async () => {
  const { api, storage } = setup();
  await admin(api);
  await api.createAnggota(anggotaInput(1));
  const api2 = createApi({ storage, now: () => new Date(2026, 10, 14, 9, 0, 0), seed: 'minimal' });
  assert.equal((await api2.me()).role, 'admin');
  assert.equal((await api2.listAnggota({})).total, 2);
});

// ---- Putaran perbaikan setelah review akhir ----
test('Kegiatan memuat waktu_server (jam server) agar hitung mundur tidak bergantung jam perangkat', async () => {
  const { api, clock } = setup();
  await admin(api);
  const k = await api.createKegiatan(kegInput());
  clock.t = new Date(2026, 10, 14, 9, 5, 7);
  assert.equal((await api.getKegiatan(k.id_kegiatan)).waktu_server, '2026-11-14 09:05:07');
  assert.equal((await api.listKegiatan({})).rows[0].waktu_server, '2026-11-14 09:05:07');
});

test('dashboard.terbaru memuat yang berlangsung lebih dulu meski ada banyak kegiatan mendatang', async () => {
  const { api } = setup();
  await admin(api);
  for (let d = 15; d <= 21; d++) await api.createKegiatan(kegInput({ nama_kegiatan: `Nanti ${d}`, tanggal: `2026-11-${d}` }));
  await api.createKegiatan(kegInput({ nama_kegiatan: 'Sekarang' }));
  await api.createKegiatan(kegInput({ nama_kegiatan: 'Kemarin', tanggal: '2026-11-13' }));
  const t = (await api.dashboard()).terbaru;
  assert.equal(t.length, 5);
  assert.deepEqual(t.map((k) => k.nama_kegiatan), ['Sekarang', 'Nanti 15', 'Nanti 16', 'Nanti 17', 'Nanti 18']);
});

test('listKegiatan: berlangsung, lalu akan datang terdekat, lalu selesai terbaru; halaman di luar rentang dijepit', async () => {
  const { api } = setup();
  await admin(api);
  await api.createKegiatan(kegInput({ nama_kegiatan: 'Lama', tanggal: '2026-11-01' }));
  await api.createKegiatan(kegInput({ nama_kegiatan: 'Kemarin', tanggal: '2026-11-13' }));
  await api.createKegiatan(kegInput({ nama_kegiatan: 'Lusa', tanggal: '2026-11-16' }));
  await api.createKegiatan(kegInput({ nama_kegiatan: 'Besok', tanggal: '2026-11-15' }));
  await api.createKegiatan(kegInput({ nama_kegiatan: 'Sekarang' }));
  const res = await api.listKegiatan({ page: 99 });
  assert.equal(res.page, 1);
  assert.deepEqual(res.rows.map((k) => k.nama_kegiatan), ['Sekarang', 'Besok', 'Lusa', 'Kemarin', 'Lama']);
  assert.equal((await api.listAnggota({ page: -5 })).page, 1);
});

test('updateAnggota pada id admin → tidak_ditemukan', async () => {
  const { api } = setup();
  const a = await admin(api);
  await rejects(api.updateAnggota(a.id_user, { nama_lengkap: 'X', nim: '1', email: 'x@y.id', password: '' }), 'tidak_ditemukan');
});

// ---- Mode demo: selalu ada kegiatan untuk diabsen ----
const demoApi = (t, storage = mem()) => ({ storage, api: createApi({ storage, now: () => t.v, seed: 'demo' }) });

test('data demo memuat satu kegiatan berlangsung yang belum diabsen anggota demo, dan tidak ada jadwal bentrok', async () => {
  for (const [h, m] of [[0, 5], [10, 0], [23, 50]]) {
    const t = { v: new Date(2026, 10, 14, h, m, 0) };
    const { api } = demoApi(t);
    await api.login('rafi', 'anggota123');
    const live = (await api.listKegiatan({})).rows.filter((k) => k.status === 'berlangsung');
    assert.equal(live.length, 1, `jam ${h}:${m}`);
    assert.ok(live.every((k) => !k.sudah_absen));
    const all = (await api.listKegiatan({})).rows;
    for (const a of all) for (const b of all) {
      if (a.id_kegiatan >= b.id_kegiatan || a.tanggal !== b.tanggal) continue;
      assert.ok(a.waktu_mulai > b.waktu_selesai || a.waktu_selesai < b.waktu_mulai, `bentrok: ${a.nama_kegiatan} dan ${b.nama_kegiatan} jam ${h}:${m}`);
    }
  }
});

test('data demo dibuat ulang otomatis bila dibuka di hari berbeda', async () => {
  const t = { v: new Date(2026, 10, 14, 10, 0, 0) };
  const { api, storage } = demoApi(t);
  await api.login('admin@simkema.local', 'admin123');
  await api.createAnggota(anggotaInput(1));
  assert.equal((await api.listAnggota({})).total, 12 + 1);
  t.v = new Date(2026, 10, 15, 9, 0, 0);
  const next = createApi({ storage, now: () => t.v, seed: 'demo' });
  await next.login('admin@simkema.local', 'admin123');
  assert.equal((await next.listAnggota({})).total, 12, 'data hari lalu diganti data contoh baru');
  assert.equal((await next.dashboard()).berlangsung.length, 1);
});

test('resetDemo mengembalikan data contoh tanpa mengeluarkan pengguna', async () => {
  const t = { v: new Date(2026, 10, 14, 10, 0, 0) };
  const { api } = demoApi(t);
  await api.login('rafi', 'anggota123');
  const live = (await api.listKegiatan({})).rows.filter((k) => k.status === 'berlangsung');
  for (const k of live) await api.absen(k.id_kegiatan);
  assert.ok((await api.listKegiatan({})).rows.filter((k) => k.status === 'berlangsung').every((k) => k.sudah_absen));
  await api.resetDemo();
  assert.equal((await api.me()).nim, '2110001', 'tetap masuk');
  assert.ok((await api.listKegiatan({})).rows.filter((k) => k.status === 'berlangsung').every((k) => !k.sudah_absen), 'bisa diabsen lagi');
});

// ---- Data lama di browser (skema sebelum kolom username) tidak boleh membuat login error ----
test('data lama tanpa username di storage dibuat ulang otomatis, login tidak error', async () => {
  const t = { v: new Date(2026, 10, 14, 10, 0, 0) };
  const storage = mem();
  const lama = {
    users: [
      { id_user: 1, nama_lengkap: 'Pengurus', nim: null, email: 'admin@simkema.local', password: 'admin123', role: 'admin' },
      { id_user: 2, nama_lengkap: 'Rafi', nim: '2110001', email: 'rafi@x.id', password: 'anggota123', role: 'anggota' },
    ],
    kegiatan: [], kehadiran: [], seq: { user: 2, kegiatan: 0, kehadiran: 0 }, demo_day: '2026-11-14',
  };
  storage.setItem('simkema.db', JSON.stringify(lama));
  const api = createApi({ storage, now: () => t.v, seed: 'demo' });
  const u = await api.login('rafi', 'anggota123');
  assert.equal(u.username, 'rafi');
});

test('login tidak error walau ada akun tanpa username di data', async () => {
  const t = { v: new Date(2026, 10, 14, 10, 0, 0) };
  const storage = mem();
  const api0 = createApi({ storage, now: () => t.v, seed: 'minimal' });
  await api0.login('rafi', 'anggota123');
  const db = JSON.parse(storage.getItem('simkema.db'));
  delete db.users[1].username;
  storage.setItem('simkema.db', JSON.stringify(db));
  const api = createApi({ storage, now: () => t.v, seed: 'minimal' });
  await assert.rejects(api.login('rafi', 'anggota123'), (e) => e.code === 'kredensial_salah', 'ditolak dengan galat biasa, bukan TypeError');
});

// ---- Jadwal tidak boleh bentrok ----
test('kegiatan pada hari yang sama tidak boleh bentrok jamnya (mulai harus setelah kegiatan lain selesai)', async () => {
  const { api } = setup();
  await admin(api);
  await api.createKegiatan(kegInput({ nama_kegiatan: 'A', waktu_mulai: '08:00', waktu_selesai: '10:00' }));
  const bentrok = async (mulai, selesai) => assert.rejects(
    api.createKegiatan(kegInput({ nama_kegiatan: 'B', waktu_mulai: mulai, waktu_selesai: selesai })),
    (e) => e.code === 'validasi' && /A/.test(e.fields.waktu_mulai) && !!e.fields.waktu_selesai, `harus bentrok ${mulai}-${selesai}`);
  await bentrok('09:00', '11:00');   // tumpang tindih sebagian
  await bentrok('07:00', '08:30');   // tumpang tindih di awal
  await bentrok('08:30', '09:30');   // di dalam
  await bentrok('07:00', '11:00');   // membungkus
  await bentrok('08:00', '10:00');   // persis sama
  await bentrok('10:00', '12:00');   // mulai tepat saat A selesai (batas absen inklusif) -> bentrok
  await bentrok('06:00', '08:00');   // selesai tepat saat A mulai
  const ok1 = await api.createKegiatan(kegInput({ nama_kegiatan: 'B', waktu_mulai: '10:01', waktu_selesai: '12:00' }));
  const ok2 = await api.createKegiatan(kegInput({ nama_kegiatan: 'C', waktu_mulai: '06:00', waktu_selesai: '07:59' }));
  const ok3 = await api.createKegiatan(kegInput({ nama_kegiatan: 'D', tanggal: '2026-11-15', waktu_mulai: '08:00', waktu_selesai: '10:00' }));
  assert.ok(ok1.id_kegiatan && ok2.id_kegiatan && ok3.id_kegiatan, 'setelah selesai, sebelum mulai, atau hari lain: boleh');
});

test('updateKegiatan: tidak bentrok dengan dirinya sendiri, tapi ditolak bila bentrok dengan yang lain', async () => {
  const { api } = setup();
  await admin(api);
  const a = await api.createKegiatan(kegInput({ nama_kegiatan: 'A', waktu_mulai: '08:00', waktu_selesai: '10:00' }));
  const b = await api.createKegiatan(kegInput({ nama_kegiatan: 'B', waktu_mulai: '11:00', waktu_selesai: '12:00' }));
  await api.updateKegiatan(a.id_kegiatan, kegInput({ nama_kegiatan: 'A baru', waktu_mulai: '08:30', waktu_selesai: '10:00' }));
  await assert.rejects(api.updateKegiatan(b.id_kegiatan, kegInput({ nama_kegiatan: 'B', waktu_mulai: '09:00', waktu_selesai: '12:00' })), (e) => e.code === 'validasi' && /A baru/.test(e.fields.waktu_mulai));
});
