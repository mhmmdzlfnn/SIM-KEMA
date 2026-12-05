# SIM-KEMA

Sistem Informasi Manajemen Kehadiran dan Kegiatan Organisasi Mahasiswa (Telkom University Jakarta).

Proyek ini berisi frontend statis (HTML, CSS, dan JavaScript tanpa build step) yang mencakup 8 halaman untuk peran **Pengurus (Admin)** dan **Anggota**, lengkap dengan penyimpanan lokal (`localStorage`) untuk simulasi demo sebelum terhubung ke backend.

## Demo Online

Pratinjau langsung tersedia di: https://mhmmdzlfnn.github.io/SIM-KEMA/

## Cara Menjalankan

Jalankan server statis lokal dari folder proyek:

```bash
npx serve .
```

Atau buka `index.html` langsung lewat Live Server (VS Code).

Untuk menjalankan unit test aturan bisnis (membutuhkan Node.js 18+):

```bash
npm test
```

## Akun Demo

| Peran | Username / Email | Kata Sandi |
| --- | --- | --- |
| Pengurus (Admin) | `admin` atau `admin@simkema.local` | `admin123` |
| Anggota | `rafi` | `anggota123` |

Data jadwal contoh dibuat otomatis mengikuti tanggal hari ini agar selalu tersedia kegiatan yang sedang berlangsung. Gunakan tombol **Reset data** pada halaman login atau sidebar untuk mengembalikan data awal.

## Struktur Proyek

```text
.
├── index.html                  # Halaman masuk
├── admin-dashboard.html        # Ringkasan pengurus
├── admin-anggota.html          # Kelola data anggota
├── admin-kegiatan.html         # Kelola jadwal kegiatan
├── admin-rekap.html            # Rekapitulasi & ekspor CSV
├── anggota-kegiatan.html       # Daftar kegiatan anggota
├── anggota-absen.html          # Form absensi aktif
├── anggota-riwayat.html        # Riwayat kehadiran anggota
├── css/
│   ├── variables.css           # Variabel warna, tipografi, dan spasi
│   ├── base.css                # Reset & tipografi dasar
│   ├── animations.css          # Keyframes & utilitas animasi
│   ├── components.css          # Komponen UI (tombol, tabel, modal, toast, dll)
│   └── layout.css              # Kerangka halaman & responsif mobile
├── js/
│   ├── data/dummy.js           # Data contoh lokal (hapus saat pakai backend)
│   ├── services/api.js         # Lapisan API (SimKema.api)
│   ├── utils/
│   │   ├── dom.js              # Helper DOM, ikon SVG, format tanggal, modal, toast
│   │   ├── session.js          # Guard peran & logout
│   │   └── layout.js           # Sidebar desktop & navigasi mobile
│   └── pages/                  # Logika per halaman
├── docs/
│   └── api-contract.md         # Spesifikasi endpoint untuk tim backend
├── tests/
│   └── api.test.js             # Unit test aturan absensi & validasi
└── package.json
```

## Integrasi Backend

1. Ikuti spesifikasi endpoint dan format respons pada `docs/api-contract.md`.
2. Ganti implementasi di `js/services/api.js` menggunakan `fetch` ke endpoint `/api/...` dengan mempertahankan nama metode di `SimKema.api` dan `SimKema.ApiError`.
3. Hapus `js/data/dummy.js`, tag `<script>` terkait pada file HTML, serta kotak akun demo di `index.html`.
