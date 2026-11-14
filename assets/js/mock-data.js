/*
 * Data contoh untuk mode tiruan (SimKema.api).
 * HAPUS file ini saat backend sungguhan terhubung.
 * Kata sandi di sini sengaja teks biasa karena hanya tiruan — backend WAJIB menyimpan hash (bcrypt/argon2).
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else {
    root.SimKema = root.SimKema || {};
    root.SimKema.mockData = factory();
  }
})(typeof self !== 'undefined' ? self : this, function () {
  const pad = (n) => String(n).padStart(2, '0');
  const dateStr = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const timeStr = (min) => `${pad(Math.floor(min / 60))}:${pad(min % 60)}`;
  const stamp = (d) => `${dateStr(d)} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
  const addDays = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n, 12, 0, 0);

  const NAMA = [
    'Salsabila Putri Ananda', 'Muhammad Rizky Fadillah', 'Nadia Aulia Rahma', 'Fajar Nugraha Wicaksono',
    'Dinda Maharani', 'Bagas Prasetyo', 'Ayu Lestari Handayani', 'Raka Aditya Pratama',
    'Intan Permata Sari', 'Yoga Firmansyah', 'Citra Kirana Dewi',
  ];

  function seedData(now, opts) {
    const minimal = !!(opts && opts.minimal);
    const created = stamp(now);
    const users = [
      { id_user: 1, nama_lengkap: 'Pengurus SIM-KEMA', nim: null, username: 'admin', email: 'admin@simkema.local', password: 'admin123', role: 'admin', created_at: created, updated_at: created },
      { id_user: 2, nama_lengkap: 'Rafi Pratama', nim: '2110001', username: 'rafi', email: 'rafi.pratama@student.telkomuniversity.ac.id', password: 'anggota123', role: 'anggota', created_at: created, updated_at: created },
    ];
    const db = { users, kegiatan: [], kehadiran: [], seq: { user: 2, kegiatan: 0, kehadiran: 0 }, demo_day: dateStr(now) };
    if (minimal) return db;

    NAMA.forEach((nama, i) => {
      const id = 3 + i;
      const slug = nama.toLowerCase().split(' ').slice(0, 2).join('.');
      users.push({
        id_user: id, nama_lengkap: nama, nim: `21100${pad(i + 2)}`, username: slug, email: `${slug}@student.telkomuniversity.ac.id`,
        password: 'anggota123', role: 'anggota', created_at: created, updated_at: created,
      });
    });
    db.seq.user = users.length;

    const nowMin = now.getHours() * 60 + now.getMinutes();
    // Satu kegiatan berlangsung yang belum diabsen anggota demo (id 2), supaya fitur absen selalu bisa diperlihatkan.
    // Jadwal tidak boleh bentrok, jadi kegiatan lain sehari yang sama tidak dibuat.
    const m1 = Math.max(0, nowMin - 30);
    const s1 = Math.min(1439, nowMin + 180);
    const kegiatan = [
      { nama: 'Rapat Koordinasi Pengurus', desk: 'Evaluasi program kerja bulan ini dan pembagian tugas kegiatan berikutnya.', day: 0, m: m1, s: s1, hadir: [3, 4, 5, 7, 9] },
      { nama: 'Latihan Notulensi Rapat', desk: 'Latihan mencatat dan menyusun notulen rapat bersama pengurus.', day: 1, m: 9 * 60, s: 11 * 60, hadir: [] },
      { nama: 'Workshop Public Speaking', desk: 'Latihan berbicara di depan umum bersama alumni. Bawa laptop dan semangat.', day: 2, m: 13 * 60, s: 15 * 60, hadir: [] },
      { nama: 'Seminar Kewirausahaan', desk: 'Seminar terbuka tentang memulai usaha dari kampus.', day: 5, m: 9 * 60, s: 12 * 60, hadir: [] },
      { nama: 'Rapat Rutin Mingguan', desk: 'Rapat mingguan seluruh anggota.', day: -3, m: 16 * 60, s: 17 * 60 + 30, hadir: [2, 3, 4, 5, 6, 8, 9, 10, 12] },
      { nama: 'Diskusi Buku Bulanan', desk: 'Membahas satu buku pilihan anggota.', day: -7, m: 15 * 60, s: 17 * 60, hadir: [2, 3, 5, 6, 7, 11, 13] },
      { nama: 'Pelatihan Kepemimpinan', desk: 'Pelatihan satu hari penuh untuk calon pengurus.', day: -14, m: 8 * 60, s: 16 * 60, hadir: [3, 4, 6, 7, 8, 9, 10, 11, 12, 13] },
      { nama: 'Rapat Rutin Mingguan', desk: 'Rapat mingguan seluruh anggota.', day: -17, m: 16 * 60, s: 17 * 60 + 30, hadir: [2, 4, 5, 6, 12] },
    ];
    kegiatan.forEach((k) => {
      const id = ++db.seq.kegiatan;
      const tgl = addDays(now, k.day);
      db.kegiatan.push({
        id_kegiatan: id, id_admin: 1, nama_kegiatan: k.nama, deskripsi: k.desk, tanggal: dateStr(tgl),
        waktu_mulai: timeStr(k.m), waktu_selesai: timeStr(k.s), created_at: created, updated_at: created,
      });
      k.hadir.forEach((uid, j) => {
        const t = new Date(tgl.getFullYear(), tgl.getMonth(), tgl.getDate(), 0, k.m + 2 + j * 3, 0);
        db.kehadiran.push({ id_kehadiran: ++db.seq.kehadiran, id_user: uid, id_kegiatan: id, status: 'Hadir', waktu_absensi: stamp(t) });
      });
    });
    return db;
  }

  return { seedData, hariIni: dateStr };
});
