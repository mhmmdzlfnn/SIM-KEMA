(async function () {
  const NS = window.SimKema;
  const { h, clear } = NS.ui;
  const user = await NS.session.guard('anggota');
  NS.shell.mount({ user, active: 'kegiatan' });

  const isi = document.getElementById('isi');
  const pagerEl = document.getElementById('pager');
  const state = { page: 1 };
  const GROUPS = [['berlangsung', 'Sedang berlangsung'], ['akan_datang', 'Akan datang'], ['selesai', 'Sudah selesai']];

  function side(k) {
    if (k.sudah_absen) {
      return h('div', { class: 'event-side' }, h('span', { class: 'badge badge--hadir' }, 'Hadir'),
        h('span', { class: 'hist-meta' }, `pukul ${NS.ui.formatJam(k.waktu_absensi)}`));
    }
    if (k.status === 'berlangsung') return h('div', { class: 'event-side' }, h('a', { class: 'btn btn-primary', href: `anggota-absen.html?id=${k.id_kegiatan}` }, 'Absen sekarang'));
    if (k.status === 'akan_datang') return h('div', { class: 'event-side' }, h('span', { class: 'hist-meta' }, `Absen dibuka ${NS.ui.formatWaktu(k.waktu_mulai)}`));
    return h('div', { class: 'event-side' }, h('span', { class: 'hist-meta' }, 'Tidak tercatat hadir'));
  }

  function card(k) {
    const d = NS.ui.parseTanggal(k.tanggal);
    return h('article', { class: `event${k.status === 'berlangsung' ? ' is-live' : ''}` },
      h('div', { class: 'event-date', 'aria-hidden': 'true' },
        h('span', { class: 'd' }, String(d.getDate())),
        h('span', { class: 'm' }, NS.ui.formatTanggal(k.tanggal).split(' ')[2])),
      h('div', { class: 'event-body' },
        h('h3', null, k.nama_kegiatan),
        h('div', { class: 'meta' }, h('span', null, NS.ui.formatTanggalPanjang(k.tanggal)), h('span', { class: 'num' }, NS.ui.periode(k)), NS.ui.statusBadge(k.status)),
        k.deskripsi ? h('p', { class: 'desc' }, k.deskripsi) : null),
      side(k));
  }

  async function load() {
    NS.ui.skeleton(isi, 4);
    try {
      const res = await NS.api.listKegiatan({ page: state.page });
      state.page = res.page;
      NS.ui.done(isi);
      NS.ui.pager(pagerEl, res, (p) => { state.page = p; load(); });
      if (!res.rows.length) {
        NS.ui.empty(isi, { title: 'Belum ada kegiatan', text: 'Pengurus belum menjadwalkan kegiatan. Cek lagi nanti.' });
        return;
      }
      clear(isi);
      // Hanya mode tiruan: bila tidak ada kegiatan yang bisa diabsen, tawarkan data demo baru.
      if (typeof NS.api.resetDemo === 'function' && !res.rows.some((k) => k.status === 'berlangsung' && !k.sudah_absen)) {
        isi.append(h('div', { class: 'demo-banner' },
          h('span', null, h('strong', null, 'Mode demo. '), 'Tidak ada kegiatan yang bisa diabsen sekarang.'),
          h('button', { class: 'btn btn-ghost btn-sm', type: 'button', onclick: async () => { await NS.api.resetDemo(); load(); } }, 'Buat ulang data demo')));
      }
      GROUPS.forEach(([status, label]) => {
        const rows = res.rows.filter((k) => k.status === status);
        if (!rows.length) return;
        isi.append(h('h2', { class: 'group-title' }, label), h('div', { class: 'event-list' }, rows.map(card)));
      });
    } catch (err) {
      NS.ui.errorState(isi, err, load);
      clear(pagerEl);
    }
  }
  load();
})();
