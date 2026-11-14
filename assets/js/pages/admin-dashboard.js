(async function () {
  const NS = window.SimKema;
  const { h, clear } = NS.ui;
  const user = await NS.session.guard('admin');
  NS.shell.mount({ user, active: 'dashboard' });

  const today = new Date();
  document.getElementById('hari-ini').textContent = NS.ui.formatTanggalPanjang(
    `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`);

  const statsEl = document.getElementById('stats');
  const terbaruEl = document.getElementById('terbaru');

  function stat(label, value, note) {
    return h('div', { class: 'stat' },
      h('div', { class: 'label' }, label),
      h('div', { class: 'value' }, value),
      h('div', { class: 'note' }, note));
  }

  async function load() {
    NS.ui.skeleton(terbaruEl, 4);
    try {
      const d = await NS.api.dashboard();
      const live = d.berlangsung;
      clear(statsEl).append(h('div', { class: 'stats' },
        stat('Total anggota', String(d.totalAnggota), 'Akun anggota aktif'),
        stat('Total kegiatan', String(d.totalKegiatan), 'Semua jadwal yang pernah dibuat'),
        stat('Rata-rata kehadiran', NS.ui.formatPersen(d.rataRata), d.rataRata == null ? 'Belum ada kegiatan selesai' : 'Dari kegiatan yang sudah selesai'),
        stat('Sedang berlangsung', String(live.length), live.length ? live[0].nama_kegiatan + (live.length > 1 ? ` +${live.length - 1}` : '') : 'Tidak ada kegiatan saat ini')));

      NS.ui.done(terbaruEl);
      if (!d.terbaru.length) {
        NS.ui.empty(terbaruEl, {
          title: 'Belum ada kegiatan',
          text: 'Buat kegiatan pertama agar anggota bisa melakukan absensi.',
          action: h('a', { class: 'btn btn-primary', href: 'admin-kegiatan.html' }, 'Buat kegiatan'),
        });
        return;
      }
      clear(terbaruEl).append(NS.ui.table([
        { label: 'Kegiatan', title: true, render: (k) => h('span', { class: 'cell-main' }, k.nama_kegiatan) },
        { label: 'Tanggal', render: (k) => NS.ui.formatTanggal(k.tanggal) },
        { label: 'Waktu', render: (k) => h('span', { class: 'num' }, NS.ui.periode(k)) },
        { label: 'Status', render: (k) => NS.ui.statusBadge(k.status) },
        { label: 'Hadir', right: true, render: (k) => h('span', { class: 'num' }, `${k.jumlah_hadir}/${k.jumlah_anggota}`) },
        { label: '', actions: true, render: (k) => h('div', { class: 'actions' },
            h('a', { class: 'btn btn-ghost btn-sm', href: `admin-rekap.html?kegiatan=${k.id_kegiatan}` }, 'Lihat rekap')) },
      ], d.terbaru));
    } catch (err) {
      NS.ui.errorState(terbaruEl, err, load);
    }
  }
  load();
})();
