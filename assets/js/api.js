/*
 * SimKema.api — satu-satunya pintu akses data untuk semua halaman.
 *
 * SEKARANG: implementasi TIRUAN di localStorage (menegakkan aturan bisnis yang sama dengan backend).
 * NANTI: ganti isi file ini dengan implementasi fetch ke backend. Nama metode, bentuk hasil, dan
 * ApiError harus sama — lihat file kontrak API (api-contract.md) yang diberikan pemilik proyek. Halaman tidak perlu diubah.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory(require('./mock-data.js'));
  } else {
    root.SimKema = root.SimKema || {};
    const lib = factory(root.SimKema.mockData);
    root.SimKema.ApiError = lib.ApiError;
    root.SimKema.createApi = lib.createApi;
    let storage;
    try {
      storage = root.localStorage;
      storage.setItem('simkema.probe', '1');
      storage.removeItem('simkema.probe');
    } catch (e) {
      const m = new Map();
      storage = { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k) };
    }
    root.SimKema.api = lib.createApi({ storage: storage });
  }
})(typeof self !== 'undefined' ? self : this, function (mockData) {
  const DB_KEY = 'simkema.db';
  const SESSION_KEY = 'simkema.session';
  const DB_VERSION = 3; // naikkan bila bentuk data berubah; data tiruan lama di browser dibuat ulang otomatis
  const PER_PAGE = 20;
  const USERNAME_RE = /^[a-z0-9._-]{3,30}$/;
  const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
  const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;

  class ApiError extends Error {
    constructor(status, code, message, fields) {
      super(message);
      this.name = 'ApiError';
      this.status = status;
      this.code = code;
      if (fields) this.fields = fields;
    }
  }
  const fail = (status, code, message, fields) => { throw new ApiError(status, code, message, fields); };
  const validasi = (fields) => fail(422, 'validasi', 'Data belum valid. Periksa isian yang ditandai.', fields);

  const pad = (n) => String(n).padStart(2, '0');
  const stamp = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
  const at = (tanggal, hhmm) => new Date(`${tanggal}T${hhmm}:00`); // waktu lokal

  function createApi(opts) {
    const storage = opts.storage;
    const now = opts.now || (() => new Date());
    const seedMode = opts.seed || 'demo';

    function load() {
      const raw = storage.getItem(DB_KEY);
      if (raw) {
        try {
          const old = JSON.parse(raw);
          const valid = old && Array.isArray(old.users) && Array.isArray(old.kegiatan) && Array.isArray(old.kehadiran) && old.seq;
          // Mode demo: jadwal contoh relatif terhadap "hari ini", jadi data dari hari lain dibuat ulang agar selalu ada kegiatan berlangsung.
          const basi = seedMode === 'demo' && old && old.demo_day && old.demo_day !== mockData.hariIni(now());
          if (valid && old.v === DB_VERSION && !basi) return old;
        } catch (e) { /* data rusak: seed ulang */ }
      }
      const db = mockData.seedData(now(), { minimal: seedMode === 'minimal' });
      db.v = DB_VERSION;
      storage.setItem(DB_KEY, JSON.stringify(db));
      return db;
    }
    const save = (db) => storage.setItem(DB_KEY, JSON.stringify(db));

    const publicUser = (u) => ({ id_user: u.id_user, nama_lengkap: u.nama_lengkap, nim: u.nim, username: u.username, email: u.email, role: u.role, created_at: u.created_at, updated_at: u.updated_at });

    function currentUser(db) {
      const raw = storage.getItem(SESSION_KEY);
      if (!raw) return null;
      try {
        const { id_user } = JSON.parse(raw);
        return db.users.find((u) => u.id_user === id_user) || null;
      } catch (e) { return null; }
    }
    function requireLogin(db) {
      const u = currentUser(db);
      if (!u) fail(401, 'tidak_login', 'Silakan masuk terlebih dahulu.');
      return u;
    }
    function requireRole(db, role) {
      const u = requireLogin(db);
      if (u.role !== role) fail(403, 'dilarang', 'Anda tidak memiliki akses ke halaman ini.');
      return u;
    }

    const statusOf = (k, t) => {
      if (t < at(k.tanggal, k.waktu_mulai)) return 'akan_datang';
      if (t <= at(k.tanggal, k.waktu_selesai)) return 'berlangsung';
      return 'selesai';
    };
    const anggotaIds = (db) => db.users.filter((u) => u.role === 'anggota').map((u) => u.id_user);

    function kegiatanRow(db, k, viewer) {
      const ids = anggotaIds(db);
      const hadir = db.kehadiran.filter((h) => h.id_kegiatan === k.id_kegiatan && ids.includes(h.id_user));
      const mine = viewer && viewer.role === 'anggota' ? hadir.find((h) => h.id_user === viewer.id_user) : null;
      return {
        id_kegiatan: k.id_kegiatan, id_admin: k.id_admin, nama_kegiatan: k.nama_kegiatan, deskripsi: k.deskripsi,
        tanggal: k.tanggal, waktu_mulai: k.waktu_mulai, waktu_selesai: k.waktu_selesai,
        status: statusOf(k, now()), jumlah_hadir: hadir.length, jumlah_anggota: ids.length,
        sudah_absen: !!mine, waktu_absensi: mine ? mine.waktu_absensi : null,
        waktu_server: stamp(now()), // jam server; frontend menghitung mundur dari sini, bukan dari jam perangkat
      };
    }

    // Urutan kegiatan: berlangsung, lalu akan datang (terdekat dulu), lalu selesai (terbaru dulu).
    function urutkan(rows) {
      const key = (r) => `${r.tanggal} ${r.waktu_mulai}`;
      const grup = (s) => rows.filter((r) => r.status === s);
      return [
        ...grup('berlangsung').sort((a, b) => key(a).localeCompare(key(b))),
        ...grup('akan_datang').sort((a, b) => key(a).localeCompare(key(b))),
        ...grup('selesai').sort((a, b) => key(b).localeCompare(key(a))),
      ];
    }

    function paginate(list, page) {
      const total = list.length;
      const pages = Math.max(1, Math.ceil(total / PER_PAGE));
      const p = Math.min(Math.max(parseInt(page, 10) || 1, 1), pages);
      return { rows: list.slice((p - 1) * PER_PAGE, p * PER_PAGE), total, page: p, pages };
    }

    function validateAnggota(db, input, selfId, passwordOptional) {
      const f = {};
      const nama = String(input.nama_lengkap || '').trim();
      const nim = String(input.nim || '').trim();
      const username = String(input.username || '').trim().toLowerCase();
      const email = String(input.email || '').trim();
      const pw = String(input.password || '');
      if (!nama) f.nama_lengkap = 'Nama lengkap wajib diisi.';
      if (!nim) f.nim = 'NIM wajib diisi.';
      else if (db.users.some((u) => u.id_user !== selfId && u.nim && u.nim === nim)) f.nim = 'NIM sudah terdaftar.';
      if (!USERNAME_RE.test(username)) f.username = 'Nama pengguna 3–30 karakter: huruf kecil, angka, titik, garis bawah, atau strip.';
      else if (db.users.some((u) => u.id_user !== selfId && u.username.toLowerCase() === username)) f.username = 'Nama pengguna sudah dipakai.';
      if (!EMAIL_RE.test(email)) f.email = 'Format email belum benar.';
      else if (db.users.some((u) => u.id_user !== selfId && u.email.toLowerCase() === email.toLowerCase())) f.email = 'Email sudah terdaftar.';
      if (!(passwordOptional && pw === '') && pw.length < 6) f.password = 'Kata sandi minimal 6 karakter.';
      if (Object.keys(f).length) validasi(f);
      return { nama, nim, username, email, pw };
    }

    function validateKegiatan(db, input, selfId) {
      const f = {};
      const nama = String(input.nama_kegiatan || '').trim();
      if (!nama) f.nama_kegiatan = 'Nama kegiatan wajib diisi.';
      if (!DATE_RE.test(String(input.tanggal || ''))) f.tanggal = 'Tanggal wajib diisi.';
      if (!TIME_RE.test(String(input.waktu_mulai || ''))) f.waktu_mulai = 'Waktu mulai wajib diisi.';
      if (!TIME_RE.test(String(input.waktu_selesai || ''))) f.waktu_selesai = 'Waktu selesai wajib diisi.';
      else if (!f.waktu_mulai && input.waktu_selesai <= input.waktu_mulai) f.waktu_selesai = 'Waktu selesai harus setelah waktu mulai.';
      // Jadwal tidak boleh bentrok pada hari yang sama. Batas akhir absen inklusif, jadi kegiatan lain baru boleh
      // mulai SETELAH kegiatan sebelumnya selesai (paling cepat semenit sesudahnya).
      if (!f.tanggal && !f.waktu_mulai && !f.waktu_selesai) {
        const jam = (t) => t.replace(':', '.');
        const x = db.kegiatan.find((k) => k.id_kegiatan !== selfId && k.tanggal === input.tanggal
          && input.waktu_mulai <= k.waktu_selesai && input.waktu_selesai >= k.waktu_mulai);
        if (x) {
          f.waktu_mulai = `Bentrok dengan “${x.nama_kegiatan}” (${jam(x.waktu_mulai)}–${jam(x.waktu_selesai)}).`;
          f.waktu_selesai = `Mulai setelah ${jam(x.waktu_selesai)} atau selesai sebelum ${jam(x.waktu_mulai)}.`;
        }
      }
      if (Object.keys(f).length) validasi(f);
      return { nama_kegiatan: nama, deskripsi: String(input.deskripsi || '').trim(), tanggal: input.tanggal, waktu_mulai: input.waktu_mulai, waktu_selesai: input.waktu_selesai };
    }

    const csvCell = (v) => {
      let s = v == null ? '' : String(v);
      if (/^[=+\-@]/.test(s)) s = `'${s}`;
      return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
    };

    const api = {
      async login(identifier, password) {
        const db = load();
        const id = String(identifier || '').trim();
        const key = id.toLowerCase(); // login = username atau email (tak peka huruf besar); NIM bukan untuk login
        const u = db.users.find((x) => String(x.username || '').toLowerCase() === key || String(x.email || '').toLowerCase() === key);
        if (!u || u.password !== String(password || '')) fail(401, 'kredensial_salah', 'Nama pengguna/email atau kata sandi salah.');
        storage.setItem(SESSION_KEY, JSON.stringify({ id_user: u.id_user }));
        return publicUser(u);
      },
      async logout() { storage.removeItem(SESSION_KEY); },
      async me() {
        const u = currentUser(load());
        return u ? publicUser(u) : null;
      },

      async listAnggota(q) {
        const db = load();
        requireRole(db, 'admin');
        const term = String((q && q.q) || '').trim().toLowerCase();
        let list = db.users.filter((u) => u.role === 'anggota');
        if (term) list = list.filter((u) => u.nama_lengkap.toLowerCase().includes(term) || (u.nim || '').toLowerCase().includes(term) || u.username.toLowerCase().includes(term));
        list.sort((a, b) => a.nama_lengkap.localeCompare(b.nama_lengkap, 'id'));
        const res = paginate(list, q && q.page);
        res.rows = res.rows.map(publicUser);
        return res;
      },
      async createAnggota(input) {
        const db = load();
        requireRole(db, 'admin');
        const v = validateAnggota(db, input, null, false);
        const t = stamp(now());
        const u = { id_user: ++db.seq.user, nama_lengkap: v.nama, nim: v.nim, username: v.username, email: v.email, password: v.pw, role: 'anggota', created_at: t, updated_at: t };
        db.users.push(u);
        save(db);
        return publicUser(u);
      },
      async updateAnggota(id, input) {
        const db = load();
        requireRole(db, 'admin');
        const u = db.users.find((x) => x.id_user === Number(id) && x.role === 'anggota');
        if (!u) fail(404, 'tidak_ditemukan', 'Anggota tidak ditemukan.');
        const v = validateAnggota(db, input, u.id_user, true);
        u.nama_lengkap = v.nama; u.nim = v.nim; u.username = v.username; u.email = v.email;
        if (v.pw !== '') u.password = v.pw;
        u.updated_at = stamp(now());
        save(db);
        return publicUser(u);
      },
      async deleteAnggota(id) {
        const db = load();
        requireRole(db, 'admin');
        const u = db.users.find((x) => x.id_user === Number(id));
        if (!u) fail(404, 'tidak_ditemukan', 'Anggota tidak ditemukan.');
        if (u.role === 'admin') fail(409, 'admin_tidak_bisa_dihapus', 'Akun admin tidak bisa dihapus.');
        db.users = db.users.filter((x) => x.id_user !== u.id_user);
        db.kehadiran = db.kehadiran.filter((h) => h.id_user !== u.id_user);
        save(db);
      },

      async listKegiatan(q) {
        const db = load();
        const viewer = requireLogin(db);
        return paginate(urutkan(db.kegiatan.map((k) => kegiatanRow(db, k, viewer))), q && q.page);
      },
      async getKegiatan(id) {
        const db = load();
        const viewer = requireLogin(db);
        const k = db.kegiatan.find((x) => x.id_kegiatan === Number(id));
        if (!k) fail(404, 'tidak_ditemukan', 'Kegiatan tidak ditemukan.');
        return kegiatanRow(db, k, viewer);
      },
      async createKegiatan(input) {
        const db = load();
        const admin = requireRole(db, 'admin');
        const v = validateKegiatan(db, input, null);
        const t = stamp(now());
        const k = { id_kegiatan: ++db.seq.kegiatan, id_admin: admin.id_user, ...v, created_at: t, updated_at: t };
        db.kegiatan.push(k);
        save(db);
        return kegiatanRow(db, k, admin);
      },
      async updateKegiatan(id, input) {
        const db = load();
        const admin = requireRole(db, 'admin');
        const k = db.kegiatan.find((x) => x.id_kegiatan === Number(id));
        if (!k) fail(404, 'tidak_ditemukan', 'Kegiatan tidak ditemukan.');
        Object.assign(k, validateKegiatan(db, input, k.id_kegiatan), { updated_at: stamp(now()) });
        save(db);
        return kegiatanRow(db, k, admin);
      },
      async deleteKegiatan(id) {
        const db = load();
        requireRole(db, 'admin');
        const k = db.kegiatan.find((x) => x.id_kegiatan === Number(id));
        if (!k) fail(404, 'tidak_ditemukan', 'Kegiatan tidak ditemukan.');
        db.kegiatan = db.kegiatan.filter((x) => x.id_kegiatan !== k.id_kegiatan);
        db.kehadiran = db.kehadiran.filter((h) => h.id_kegiatan !== k.id_kegiatan);
        save(db);
      },

      async absen(idKegiatan) {
        const db = load();
        const u = requireLogin(db);
        if (u.role !== 'anggota') fail(403, 'bukan_anggota', 'Hanya anggota yang dapat melakukan absensi.');
        const k = db.kegiatan.find((x) => x.id_kegiatan === Number(idKegiatan));
        if (!k) fail(404, 'tidak_ditemukan', 'Kegiatan tidak ditemukan.');
        const s = statusOf(k, now());
        if (s === 'akan_datang') fail(409, 'belum_mulai', 'Absensi belum dibuka.');
        if (s === 'selesai') fail(409, 'sudah_selesai', 'Absensi sudah ditutup.');
        if (db.kehadiran.some((h) => h.id_user === u.id_user && h.id_kegiatan === k.id_kegiatan)) fail(409, 'sudah_absen', 'Anda sudah absen pada kegiatan ini.');
        const h = { id_kehadiran: ++db.seq.kehadiran, id_user: u.id_user, id_kegiatan: k.id_kegiatan, status: 'Hadir', waktu_absensi: stamp(now()) };
        db.kehadiran.push(h);
        save(db);
        return { waktu_absensi: h.waktu_absensi };
      },

      async dashboard() {
        const db = load();
        const admin = requireRole(db, 'admin');
        const rows = db.kegiatan.map((k) => kegiatanRow(db, k, admin));
        const selesai = rows.filter((r) => r.status === 'selesai' && r.jumlah_anggota > 0);
        const rataRata = selesai.length ? selesai.reduce((a, r) => a + r.jumlah_hadir / r.jumlah_anggota, 0) / selesai.length : null;
        return {
          totalAnggota: anggotaIds(db).length,
          totalKegiatan: rows.length,
          berlangsung: rows.filter((r) => r.status === 'berlangsung'),
          rataRata,
          terbaru: urutkan(rows).slice(0, 5),
        };
      },
      async rekap(idKegiatan) {
        const db = load();
        const admin = requireRole(db, 'admin');
        const k = db.kegiatan.find((x) => x.id_kegiatan === Number(idKegiatan));
        if (!k) fail(404, 'tidak_ditemukan', 'Kegiatan tidak ditemukan.');
        const anggota = db.users.filter((u) => u.role === 'anggota');
        const hadir = [];
        const belum = [];
        anggota.forEach((u) => {
          const h = db.kehadiran.find((x) => x.id_user === u.id_user && x.id_kegiatan === k.id_kegiatan);
          if (h) hadir.push({ id_user: u.id_user, nama_lengkap: u.nama_lengkap, nim: u.nim, waktu_absensi: h.waktu_absensi });
          else belum.push({ id_user: u.id_user, nama_lengkap: u.nama_lengkap, nim: u.nim });
        });
        hadir.sort((a, b) => a.waktu_absensi.localeCompare(b.waktu_absensi));
        belum.sort((a, b) => a.nama_lengkap.localeCompare(b.nama_lengkap, 'id'));
        return { kegiatan: kegiatanRow(db, k, admin), hadir, belum, jumlahAnggota: anggota.length };
      },
      async rekapCsv(idKegiatan) {
        const r = await api.rekap(idKegiatan);
        const lines = ['Nama,NIM,Status,Waktu Absen'];
        r.hadir.forEach((h) => lines.push([h.nama_lengkap, h.nim, 'Hadir', h.waktu_absensi].map(csvCell).join(',')));
        r.belum.forEach((b) => lines.push([b.nama_lengkap, b.nim, 'Belum hadir', ''].map(csvCell).join(',')));
        return '﻿' + lines.join('\r\n') + '\r\n';
      },
      async riwayat() {
        const db = load();
        const u = requireRole(db, 'anggota');
        return db.kehadiran
          .filter((h) => h.id_user === u.id_user)
          .map((h) => {
            const k = db.kegiatan.find((x) => x.id_kegiatan === h.id_kegiatan);
            return { id_kegiatan: h.id_kegiatan, nama_kegiatan: k.nama_kegiatan, tanggal: k.tanggal, status: h.status, waktu_absensi: h.waktu_absensi };
          })
          .sort((a, b) => b.waktu_absensi.localeCompare(a.waktu_absensi));
      },
      async ubahSandi(input) {
        const db = load();
        const u = requireLogin(db);
        if (String((input && input.lama) || '') !== u.password) fail(422, 'kredensial_salah', 'Kata sandi lama salah.', { lama: 'Kata sandi lama salah.' });
        const baru = String((input && input.baru) || '');
        if (baru.length < 6) validasi({ baru: 'Kata sandi baru minimal 6 karakter.' });
        u.password = baru;
        u.updated_at = stamp(now());
        save(db);
      },
      async resetDemo() {
        storage.removeItem(DB_KEY); // sesi dipertahankan (id admin=1 dan anggota demo=2 tetap sama)
        load();
      },
    };
    return api;
  }

  return { createApi, ApiError };
});
