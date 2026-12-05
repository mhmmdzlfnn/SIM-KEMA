(async function () {
  const NS = window.SimKema;
  const { h, icon, clear } = NS.ui;
  const user = await NS.session.guard('anggota');
  NS.shell.mount({ user, active: 'kegiatan' });

  const filterBar = document.getElementById('filter-bar');
  const isi = document.getElementById('isi');
  const pagerEl = document.getElementById('pager');
  const state = { status: 'semua' };
  let allRows = [];

  const GROUPS = [
    ['berlangsung', 'Sedang berlangsung'],
    ['akan_datang', 'Akan datang'],
    ['selesai', 'Sudah selesai'],
  ];

  const FILTERS = [
    ['semua', 'Semua'],
    ['berlangsung', 'Berlangsung'],
    ['akan_datang', 'Akan datang'],
    ['selesai', 'Selesai'],
  ];

  // Modal detail kegiatan (FR-05)
  const detailTitle = h('h2', { id: 'detail-keg-title' }, '');
  const detailBody = h('div', { class: 'modal-body' });
  const detailFoot = h('div', { class: 'modal-foot' });
  const detailDlg = h(
    'dialog',
    { class: 'modal', id: 'modal-detail-kegiatan', 'aria-labelledby': 'detail-keg-title' },
    h(
      'div',
      { class: 'modal-head' },
      detailTitle,
      h('button', { class: 'modal-close', type: 'button', 'aria-label': 'Tutup', onclick: () => detailDlg.close() }, '×')
    ),
    detailBody,
    detailFoot
  );
  document.body.append(detailDlg);

  function openDetail(k) {
    detailTitle.textContent = k.nama_kegiatan;
    clear(detailBody).append(
      NS.ui.statusBadge(k.sudah_absen ? 'hadir' : k.status),
      h(
        'div',
        { class: 'detail-meta-grid' },
        h('div', null, h('div', { class: 'detail-meta-k' }, 'Tanggal'), h('div', { class: 'detail-meta-v' }, NS.ui.formatTanggalPanjang(k.tanggal))),
        h('div', null, h('div', { class: 'detail-meta-k' }, 'Waktu sesi'), h('div', { class: 'detail-meta-v num' }, `${NS.ui.periode(k)} WIB`))
      ),
      h('p', { class: 'detail-desc' }, k.deskripsi || 'Tidak ada deskripsi tambahan untuk kegiatan ini.'),
      k.sudah_absen
        ? h('div', { class: 'absen-note is-ok', style: 'margin-top:16px;margin-bottom:0' }, icon('check'), h('span', null, `Kehadiran Anda tercatat pukul ${NS.ui.formatJam(k.waktu_absensi)} WIB.`))
        : null
    );

    clear(detailFoot).append(
      h('button', { class: 'btn btn-ghost', type: 'button', onclick: () => detailDlg.close() }, 'Tutup'),
      !k.sudah_absen && k.status === 'berlangsung'
        ? h('a', { class: 'btn btn-primary', href: `anggota-absen.html?id=${k.id_kegiatan}` }, h('span', null, 'Absen sekarang'), icon('arrowRight', 'icon-arrow'))
        : null
    );
    detailDlg.showModal();
  }

  function side(k) {
    const detailBtn = h('button', { class: 'btn btn-ghost btn-sm', type: 'button', onclick: () => openDetail(k) }, 'Detail');
    if (k.sudah_absen) {
      return h(
        'div',
        { class: 'event-side' },
        h('div', { class: 'event-actions' }, detailBtn, NS.ui.statusBadge('hadir')),
        h('span', { class: 'hist-meta num' }, `pukul ${NS.ui.formatJam(k.waktu_absensi)} WIB`)
      );
    }
    if (k.status === 'berlangsung') {
      return h(
        'div',
        { class: 'event-side' },
        h(
          'div',
          { class: 'event-actions' },
          detailBtn,
          h(
            'a',
            { class: 'btn btn-primary', href: `anggota-absen.html?id=${k.id_kegiatan}` },
            h('span', null, 'Absen sekarang'),
            icon('arrowRight', 'icon-arrow')
          )
        )
      );
    }
    if (k.status === 'akan_datang') {
      return h(
        'div',
        { class: 'event-side' },
        detailBtn,
        h('span', { class: 'hist-meta num' }, `Dibuka pukul ${NS.ui.formatWaktu(k.waktu_mulai)}`)
      );
    }
    return h(
      'div',
      { class: 'event-side' },
      detailBtn,
      h('span', { class: 'hist-meta' }, 'Tidak tercatat hadir')
    );
  }

  function card(k) {
    const d = NS.ui.parseTanggal(k.tanggal);
    const bulan = NS.ui.formatTanggal(k.tanggal).split(' ')[2];
    return h(
      'article',
      { class: `event${k.status === 'berlangsung' ? ' is-live' : ''}` },
      h('div', { class: 'event-date', 'aria-hidden': 'true' }, h('span', { class: 'd' }, String(d.getDate())), h('span', { class: 'm' }, bulan)),
      h(
        'div',
        { class: 'event-body' },
        h('button', { class: 'event-title-btn', type: 'button', onclick: () => openDetail(k) }, k.nama_kegiatan),
        h(
          'div',
          { class: 'meta' },
          h('span', null, NS.ui.formatTanggalPanjang(k.tanggal)),
          h('span', { class: 'num' }, `${NS.ui.periode(k)} WIB`),
          NS.ui.statusBadge(k.status)
        ),
        k.deskripsi ? h('p', { class: 'desc' }, k.deskripsi) : null
      ),
      side(k)
    );
  }

  function renderFilterBar() {
    const counts = {
      semua: allRows.length,
      berlangsung: allRows.filter((k) => k.status === 'berlangsung').length,
      akan_datang: allRows.filter((k) => k.status === 'akan_datang').length,
      selesai: allRows.filter((k) => k.status === 'selesai').length,
    };

    clear(filterBar).append(
      h(
        'div',
        { class: 'filter-tabs', role: 'tablist', 'aria-label': 'Filter status kegiatan' },
        FILTERS.map(([key, label]) =>
          h(
            'button',
            {
              type: 'button',
              role: 'tab',
              class: `filter-tab${state.status === key ? ' is-active' : ''}`,
              'aria-selected': state.status === key ? 'true' : 'false',
              onclick: () => {
                state.status = key;
                renderFilterBar();
                renderList();
              },
            },
            h('span', null, label),
            h('span', { class: 'tab-count' }, String(counts[key]))
          )
        )
      )
    );
  }

  function renderList() {
    clear(isi);
    clear(pagerEl);

    if (!allRows.length) {
      NS.ui.empty(isi, {
        icon: 'calendar',
        title: 'Belum ada kegiatan',
        text: 'Pengurus belum menjadwalkan kegiatan. Cek kembali nanti.',
      });
      return;
    }

    if (typeof NS.api.resetDemo === 'function' && !allRows.some((k) => k.status === 'berlangsung' && !k.sudah_absen)) {
      isi.append(
        h(
          'div',
          { class: 'demo-banner' },
          h('span', null, h('strong', null, 'Mode demo. '), 'Tidak ada kegiatan yang bisa diabsen saat ini.'),
          h(
            'button',
            {
              class: 'btn btn-ghost btn-sm',
              type: 'button',
              onclick: async () => {
                await NS.api.resetDemo();
                load();
              },
            },
            'Buat ulang data demo'
          )
        )
      );
    }

    const activeGroups = state.status === 'semua' ? GROUPS : GROUPS.filter(([st]) => st === state.status);
    let shown = 0;

    activeGroups.forEach(([status, label]) => {
      const rows = allRows.filter((k) => k.status === status);
      if (!rows.length) return;
      shown += rows.length;
      isi.append(
        h('div', { class: 'group-head' }, h('h2', { class: 'group-title' }, label), h('span', { class: 'count-pill' }, String(rows.length))),
        h('div', { class: 'event-list anim-stagger' }, rows.map(card))
      );
    });

    if (!shown) {
      NS.ui.empty(isi, {
        icon: 'calendar',
        title: 'Tidak ada kegiatan pada kategori ini',
        text: 'Pilih tab Semua untuk melihat seluruh jadwal kegiatan organisasi.',
      });
    }
  }

  async function load() {
    NS.ui.skeleton(isi, 4);
    try {
      const out = [];
      let p = 1;
      let pages = 1;
      do {
        const res = await NS.api.listKegiatan({ page: p });
        out.push(...res.rows);
        pages = res.pages;
        p += 1;
      } while (p <= pages);
      allRows = out;
      NS.ui.done(isi);
      renderFilterBar();
      renderList();
    } catch (err) {
      NS.ui.errorState(isi, err, load);
      clear(pagerEl);
    }
  }

  load();
})();
