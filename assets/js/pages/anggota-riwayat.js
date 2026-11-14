(async function () {
  const NS = window.SimKema;
  const { h, clear } = NS.ui;
  const user = await NS.session.guard('anggota');
  NS.shell.mount({ user, active: 'riwayat' });

  const isi = document.getElementById('isi');

  async function load() {
    NS.ui.skeleton(isi, 4);
    try {
      const rows = await NS.api.riwayat();
      NS.ui.done(isi);
      if (!rows.length) {
        NS.ui.empty(isi, {
          title: 'Belum ada kehadiran tercatat',
          text: 'Kehadiran muncul di sini setelah Anda absen pada sebuah kegiatan.',
          action: h('a', { class: 'btn btn-primary', href: 'anggota-kegiatan.html' }, 'Lihat daftar kegiatan'),
        });
        return;
      }
      clear(isi).append(
        h('p', { class: 'muted', style: 'margin-bottom:16px' }, h('strong', { class: 'num', style: 'color:var(--ink)' }, String(rows.length)), ` kegiatan dihadiri`),
        h('div', { class: 'history' }, rows.map((r) => h('div', { class: 'hist-item' },
          h('div', { class: 'hist-date' }, NS.ui.formatTanggal(r.tanggal)),
          h('div', null, h('div', { class: 'hist-name' }, r.nama_kegiatan), h('div', { class: 'hist-meta' }, `Absen pukul ${NS.ui.formatJam(r.waktu_absensi)}`)),
          h('span', { class: 'badge badge--hadir' }, r.status)))));
    } catch (err) { NS.ui.errorState(isi, err, load); }
  }
  load();
})();
