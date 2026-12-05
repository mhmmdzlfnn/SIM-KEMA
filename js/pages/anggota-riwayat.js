(async function () {
  const NS = window.SimKema;
  const { h, icon, clear } = NS.ui;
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
          icon: 'history',
          title: 'Belum ada kehadiran tercatat',
          text: 'Riwayat akan muncul otomatis setelah Anda melakukan absensi pada sebuah kegiatan.',
          action: h('a', { class: 'btn btn-primary', href: 'anggota-kegiatan.html' }, 'Lihat daftar kegiatan'),
        });
        return;
      }

      const countEl = h('strong', { class: 'num' }, String(rows.length));
      NS.ui.animateNumber(countEl, rows.length, { duration: 360 });

      clear(isi).append(
        h('div', { class: 'history-summary' }, icon('checkCircle'), h('span', null, countEl, ' kegiatan dihadiri')),
        h(
          'div',
          { class: 'history anim-stagger' },
          rows.map((r) =>
            h(
              'div',
              { class: 'hist-item' },
              h('span', { class: 'hist-mark', 'aria-hidden': 'true' }, icon('check')),
              h('div', { class: 'hist-date' }, NS.ui.formatTanggal(r.tanggal)),
              h(
                'div',
                null,
                h('div', { class: 'hist-name' }, r.nama_kegiatan),
                h('div', { class: 'hist-meta num' }, `Tercatat pukul ${NS.ui.formatJam(r.waktu_absensi)} WIB`)
              ),
              NS.ui.statusBadge('hadir')
            )
          )
        )
      );
    } catch (err) {
      NS.ui.errorState(isi, err, load);
    }
  }

  load();
})();
