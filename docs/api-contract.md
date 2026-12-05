# Kontrak API SIM-KEMA

Dokumen untuk tim backend. Frontend memanggil lapisan `SimKema.api` (`js/services/api.js`). Saat ini isinya tiruan di `localStorage`; saat backend siap, isinya diganti `fetch` ke endpoint di bawah. **Nama metode, bentuk JSON, dan kode kesalahan harus sama.** Logika tiruan yang sudah diuji ada di `tests/api.test.js` dan bisa dipakai sebagai acuan perilaku.

Stack backend bebas (Node, PHP, dll.). Database mengikuti ERD: `user`, `kegiatan`, `kehadiran`.

## Konvensi

- Semua endpoint di bawah `/api`, JSON (`Content-Type: application/json`), kecuali CSV.
- Sesi lewat cookie `httpOnly` (+ `SameSite=Lax`, `Secure` di produksi). Frontend tidak menyimpan token.
- Tanggal `YYYY-MM-DD`, jam `HH:MM`, cap waktu `YYYY-MM-DD HH:MM:SS` — semuanya **waktu server (WIB)**. Keputusan "boleh absen" memakai jam server, bukan jam klien.
- Kesalahan: status HTTP sesuai tabel, badan `{"error":{"code":"...","message":"...","fields":{"nim":"..."}}}` (`fields` hanya untuk `validasi`/`kredensial_salah` pada kolom tertentu). `message` berbahasa Indonesia dan boleh langsung ditampilkan.
- Pengguna publik (`user`): `{id_user, nama_lengkap, nim|null, username, email, role, created_at, updated_at}`. **Jangan pernah mengirim kata sandi/hash.**
- Daftar berhalaman: `?page=N` (mulai 1), 20 baris/halaman, hasil `{rows, total, page, pages}`.

## Kode kesalahan

| code | HTTP | Arti |
|---|---|---|
| `tidak_login` | 401 | Belum masuk / sesi habis |
| `kredensial_salah` | 401 (login) / 422 (ubah sandi, dengan `fields.lama`) | Nama pengguna/email atau sandi salah |
| `dilarang` | 403 | Peran tidak cukup |
| `bukan_anggota` | 403 | Admin mencoba absen |
| `tidak_ditemukan` | 404 | Id tidak ada |
| `validasi` | 422 | Isian tidak valid; `fields` berisi pesan per kolom |
| `belum_mulai` | 409 | Absen sebelum `waktu_mulai` |
| `sudah_selesai` | 409 | Absen setelah `waktu_selesai` |
| `sudah_absen` | 409 | Sudah absen pada kegiatan itu |
| `admin_tidak_bisa_dihapus` | 409 | Menghapus akun admin |

## Endpoint (metode `SimKema.api` → HTTP)

| Metode frontend | HTTP | Peran | Isi |
|---|---|---|---|
| `login(identifier, password)` | `POST /api/login` `{identifier,password}` | semua | `identifier` = **nama pengguna (username) atau email**, keduanya tak peka huruf besar. NIM **bukan** untuk login. Mengembalikan `user` dan memasang cookie. Pesan sama untuk akun tak ada dan sandi salah. |
| `logout()` | `POST /api/logout` | semua | Menghapus sesi. |
| `me()` | `GET /api/me` | semua | `user` atau `null` (200, bukan 401). |
| `listAnggota({q,page})` | `GET /api/anggota?q=&page=` | admin | Hanya `role=anggota`, urut nama; `q` mencocokkan nama, NIM, atau username (sebagian, tak peka huruf besar). |
| `createAnggota(input)` | `POST /api/anggota` | admin | `{nama_lengkap,nim,username,email,password}` → `user`. Role selalu `anggota`. |
| `updateAnggota(id,input)` | `PUT /api/anggota/:id` | admin | Sama; `password` kosong = tidak diganti. |
| `deleteAnggota(id)` | `DELETE /api/anggota/:id` | admin | Cascade ke `kehadiran`. Admin → `admin_tidak_bisa_dihapus`. |
| `listKegiatan({page})` | `GET /api/kegiatan?page=` | semua | Urutan: berlangsung, akan datang (terdekat dulu), selesai (terbaru dulu). Baris = *Kegiatan* (di bawah). |
| `getKegiatan(id)` | `GET /api/kegiatan/:id` | semua | *Kegiatan*. |
| `createKegiatan(input)` | `POST /api/kegiatan` | admin | `{nama_kegiatan,deskripsi,tanggal,waktu_mulai,waktu_selesai}`; `id_admin` = admin yang login. |
| `updateKegiatan(id,input)` | `PUT /api/kegiatan/:id` | admin | Sama; kehadiran yang sudah ada tetap. |
| `deleteKegiatan(id)` | `DELETE /api/kegiatan/:id` | admin | Cascade ke `kehadiran`. |
| `absen(idKegiatan)` | `POST /api/kegiatan/:id/absen` | anggota | → `{waktu_absensi}`. Aturan di bawah. |
| `dashboard()` | `GET /api/dashboard` | admin | `{totalAnggota,totalKegiatan,berlangsung:Kegiatan[],rataRata:number\|null,terbaru:Kegiatan[5]}`. `rataRata` pecahan 0–1. `terbaru` = 5 baris pertama dengan urutan yang sama seperti `listKegiatan` (berlangsung dulu). |
| `rekap(id)` | `GET /api/rekap/:id` | admin | `{kegiatan,hadir:[{id_user,nama_lengkap,nim,waktu_absensi}],belum:[{id_user,nama_lengkap,nim}],jumlahAnggota}` |
| `rekapCsv(id)` | `GET /api/rekap/:id.csv` | admin | `text/csv; charset=utf-8`, diawali BOM `﻿`, kolom `Nama,NIM,Status,Waktu Absen`; hadir dulu ("Hadir") lalu belum ("Belum hadir"). |
| `riwayat()` | `GET /api/riwayat` | anggota | `[{id_kegiatan,nama_kegiatan,tanggal,status:'Hadir',waktu_absensi}]`, terbaru dulu, hanya milik pengguna login. |
| `ubahSandi({lama,baru})` | `POST /api/akun/sandi` | semua | `lama` salah → `kredensial_salah`; `baru` < 6 → `validasi` (`fields.baru`). |

**Kegiatan** (baris): `{id_kegiatan,id_admin,nama_kegiatan,deskripsi,tanggal,waktu_mulai,waktu_selesai,status:'akan_datang'|'berlangsung'|'selesai',jumlah_hadir,jumlah_anggota,sudah_absen:boolean,waktu_absensi:string|null,waktu_server:string}`. **`waktu_server`** = jam server saat respons dibuat (`YYYY-MM-DD HH:MM:SS`, WIB). Frontend menghitung mundur dari sini (selisihnya terhadap jam perangkat), bukan dari jam perangkat, sehingga jam atau zona HP yang berbeda tidak membuat tombol Absen terlambat atau memicu permintaan berulang. `jumlah_*` hanya menghitung anggota (admin tidak dihitung). `sudah_absen`/`waktu_absensi` milik pengguna login (anggota); untuk admin `false`/`null`.

## Aturan bisnis wajib

1. **Jendela absen**: sah bila `tanggal+waktu_mulai <= sekarang <= tanggal+waktu_selesai` (kedua ujung sah), jam server. Sebelum → `belum_mulai`, sesudah → `sudah_selesai`.
2. **Satu absen per anggota per kegiatan**: `UNIQUE(id_user,id_kegiatan)` di database. Permintaan ganda/bersamaan menghasilkan satu baris, sisanya `sudah_absen` (bukan 500).
3. `status` kehadiran hanya `Hadir`. Admin tidak absen dan tidak dihitung di rekap/rata-rata.
4. `status` kegiatan dihitung dari jam server (batas yang sama dengan aturan 1; tepat di `waktu_selesai` masih `berlangsung`).
5. Validasi kegiatan: nama wajib; `waktu_selesai > waktu_mulai`, satu hari; **jadwal tidak boleh bentrok**: pada `tanggal` yang sama, rentang `[waktu_mulai, waktu_selesai]` (kedua ujung termasuk) tidak boleh beririsan dengan kegiatan lain (saat ubah, kegiatan itu sendiri dikecualikan). Kegiatan lain baru boleh mulai **setelah** kegiatan sebelumnya selesai (paling cepat semenit sesudahnya) atau selesai sebelum kegiatan berikutnya mulai. Pelanggaran → `validasi` (422) dengan `fields.waktu_mulai` ("Bentrok dengan “<nama>” (08.00–10.00).") dan `fields.waktu_selesai` (saran: "Mulai setelah 10.00 atau selesai sebelum 08.00."). Validasi anggota: nama wajib; NIM wajib dan unik; **username wajib, unik (tak peka huruf besar), disimpan huruf kecil**, 3–30 karakter dari `a-z 0-9 . _ -` (tanpa spasi/`@`); email valid dan unik (tak peka huruf besar); sandi ≥ 6 karakter. Kolom `username` ditambahkan ke tabel `user` (UNIQUE); akun admin juga punya username (`admin`).
6. `rataRata` = rata-rata (`jumlah_hadir ÷ jumlah_anggota`) atas kegiatan **selesai** dengan `jumlah_anggota > 0`; `null` bila tidak ada.
7. Menghapus anggota atau kegiatan = cascade ke `kehadiran`. Akun admin tidak bisa dihapus lewat API.
8. Admin hanya membuat akun anggota. Akun admin dibuat lewat seed (`NIM` kosong, `username` = `admin`, login dengan username atau email).
9. Pagination 20; `page` di luar rentang dijepit.
10. **Urutan** (frontend dan CSV bergantung padanya): `listKegiatan` = berlangsung, lalu akan datang (terdekat dulu), lalu selesai (terbaru dulu); `rekap.hadir` urut `waktu_absensi` naik; `rekap.belum` urut nama; `listAnggota` urut nama (`localeCompare` Indonesia). Baris CSV mengikuti `hadir` lalu `belum`.
11. **CSV**: akhir baris CRLF, sel dikutip `"..."` (kutip ganda digandakan) bila berisi koma, kutip, atau baris baru; sel berawalan `= + - @` diberi awalan `'`.
12. **Urutan pemeriksaan `absen`**: login, lalu peran anggota, lalu kegiatan ada, lalu **jendela waktu**, lalu absen ganda. Jadi anggota yang sudah absen tetap mendapat `sudah_selesai` setelah jendela ditutup (bukan `sudah_absen`). Batas akhir inklusif sampai tepat `HH:MM:00`.
13. `PUT /api/anggota/:id` pada id akun admin menghasilkan `tidak_ditemukan` (404); `DELETE` pada id admin menghasilkan `admin_tidak_bisa_dihapus`.
14. Sesi habis menghasilkan `tidak_login` (401) pada endpoint mana pun; frontend mengalihkan ke halaman masuk.

## Keamanan (tugas backend, tidak ada di tiruan)

- Hash kata sandi (bcrypt/argon2); tiruan menyimpan teks biasa **hanya untuk demo**.
- Cek peran **di server** pada setiap endpoint (tabel kolom "Peran"); anggota hanya boleh membaca riwayat dirinya sendiri.
- Proteksi CSRF untuk semua metode non-GET (mis. token di header, atau `SameSite` + cek `Origin`).
- Rate limit login (mis. 5 gagal/menit/IP), cookie `httpOnly`/`Secure`.
- Query berparameter; escape/validasi semua masukan. Sel CSV berawalan `= + - @` diawali `'`.
- Tentukan zona waktu server (WIB) secara eksplisit.

## Cara menyambungkan

Lihat `README.md` bagian "Serah-terima backend": ganti `assets/js/api.js` dengan implementasi `fetch` yang memetakan badan galat JSON menjadi `new ApiError(status, code, message, fields)` dan mengekspos metode yang sama di `SimKema.api`.
