# SIM-KEMA — Frontend

Sistem Informasi Manajemen Kehadiran dan Kegiatan Organisasi Mahasiswa (Telkom University Jakarta).
Tahap ini: **frontend lengkap 8 layar dengan data tiruan** (tersimpan di browser). Backend dikerjakan terpisah oleh tim — lihat bagian *Serah-terima backend*.

## Menjalankan

Tidak ada langkah build atau `npm install`. Pakai salah satu (cara pertama butuh Node.js dan koneksi internet sekali untuk mengunduh `serve`):

```bash
npx serve .          # lalu buka alamat yang dicetak (disarankan)
```

atau dobel-klik `index.html` (Chrome/Edge). **Firefox** memisahkan penyimpanan tiap file `file://`, jadi di Firefox gunakan `npx serve .` atau ekstensi Live Server.

Tes logika tiruan (Node 18+):

```bash
npm test
```

## Akun demo

| Peran | Masuk dengan | Kata sandi |
|---|---|---|
| Pengurus (admin) | `admin@simkema.local` (atau nama pengguna `admin`) | `admin123` |
| Anggota | nama pengguna `rafi` (atau emailnya) | `anggota123` |

Tombol "Isi akun pengurus/anggota" di halaman login mengisi otomatis.

**Data demo selalu siap diperlihatkan.** Jadwal contoh dibuat relatif terhadap waktu sekarang: ada **satu kegiatan berlangsung yang belum diabsen anggota demo**, beberapa akan datang (termasuk besok), dan beberapa selesai. Jadwal kegiatan tidak boleh bentrok, jadi tidak pernah ada dua kegiatan berlangsung bersamaan. Data dibuat ulang otomatis bila dibuka di hari yang berbeda. Kalau kegiatan sudah habis diabsen atau waktunya lewat, tekan **Reset data demo** (di halaman login, menu Akun/sidebar, atau banner "Mode demo" di Daftar Kegiatan). Reset tidak mengeluarkan Anda dari akun. Pengurus juga bisa membuat kegiatan berlangsung kapan saja lewat Kelola Kegiatan. Semua ini hanya ada di mode tiruan.

## Layar

| Peran | Halaman |
|---|---|
| Semua | `index.html` (Masuk) |
| Pengurus | `admin-dashboard.html`, `admin-anggota.html`, `admin-kegiatan.html`, `admin-rekap.html` |
| Anggota | `anggota-kegiatan.html`, `anggota-absen.html`, `anggota-riwayat.html` |

Aturan utama: absen hanya sah dari `waktu_mulai` sampai `waktu_selesai` kegiatan (kedua ujung sah), satu kali per kegiatan; admin tidak ikut absen dan tidak dihitung di rekap.

## Struktur

```
index.html, admin-*.html, anggota-*.html   halaman (HTML datar, tanpa build)
assets/css/   tokens (warna/ukuran) · base · components · layout
assets/js/
  api.js        SimKema.api — satu-satunya akses data (SEKARANG tiruan di localStorage)
  mock-data.js  data contoh (hapus saat backend terhubung)
  ui.js         helper tampilan: h(), tabel, modal form, konfirmasi, toast, format tanggal
  session.js    penjaga halaman per peran
  shell.js      sidebar (laptop) / bilah atas + tab bawah (HP)
  pages/*.js    logika tiap halaman
tests/api.test.js   tes aturan bisnis lapisan data
```

Tema: satu aksen marun (`--maroon` di `assets/css/tokens.css`), netral dingin, huruf Schibsted Grotesk. Mengganti warna/ukuran cukup di `tokens.css`.

## Serah-terima backend

Untuk teman yang membuat backend (stack bebas):

1. **Ikuti kontrak API** (file `api-contract.md`, minta ke pemilik proyek; tidak ada di repo ini): endpoint, bentuk JSON, kode kesalahan, aturan bisnis wajib, dan daftar keamanan yang harus ada di server. `tests/api.test.js` menunjukkan perilaku yang diharapkan.
2. **Ganti isi `assets/js/api.js`** dengan implementasi `fetch` ke `/api/...`. Syaratnya: mengekspos metode yang sama di `SimKema.api` dan menolak promise dengan `new SimKema.ApiError(status, code, message, fields)` dari badan galat JSON (`{error:{code,message,fields}}`). Halaman tidak perlu diubah.
3. **Hapus** `assets/js/mock-data.js`, tag `<script>`-nya di tiap halaman, tombol "Reset data demo" (`shell.js`, otomatis hilang bila `resetDemo` tidak ada), dan blok "Akun demo" di `index.html`.
4. **Sesi** lewat cookie `httpOnly` dari server (tiruan memakai kunci `simkema.session`). Tambahkan token CSRF di `fetch` untuk metode non-GET sesuai pilihan backend.
5. Server menentukan waktu absen (jam server, zona WIB); frontend hanya menampilkan hitung mundur dan selalu memuat ulang status dari server saat batas waktu tercapai.

Pada `rekapCsv`, backend mengembalikan teks CSV (awali BOM); frontend yang membuat file unduhan.
