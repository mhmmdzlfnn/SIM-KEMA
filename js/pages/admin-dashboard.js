(async function () {
  const NS = window.SimKema;
  const { h, icon, clear } = NS.ui;
  const user = await NS.session.guard('admin');
  NS.shell.mount({ user, active: 'dashboard' });

  const today = new Date();
  const isoToday = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
  document.getElementById('hari-ini').textContent = `Ringkasan aktivitas organisasi · ${NS.ui.formatTanggalPanjang(isoToday)}`;

  const quickBtn = document.getElementById('btn-quick-keg');
  if (quickBtn) quickBtn.prepend(icon('calendar'));

  const statsEl = document.getElementById('stats');
  const bentoEl = document.getElementById('bento');
  const terbaruEl = document.getElementById('terbaru');

  function statCard(opts) {
    const valEl = h('div', { class: 'value' }, opts.display);
    if (opts.animateTo != null) {
      NS.ui.animateNumber(valEl, opts.animateTo, { suffix: opts.suffix || '' });
    }

    let bar = null;
    if (opts.progress != null) {
      const fill = h('div', { class: 'progress-fill progress-fill--ok' });
      NS.ui.animateBar(fill, opts.progress);
      bar = h('div', { class: 'progress', style: 'margin-top:10px' }, fill);
    }

    return h(
      'div',
      { class: `stat${opts.accent ? ' stat--accent' : ''}` },
      h(
        'div',
        { class: 'stat-top' },
        h('div', { class: 'label' }, opts.label),
        h('div', { class: `stat-icon${opts.tone ? ` stat-icon--${opts.tone}` : ''}` }, icon(opts.icon))
      ),
      valEl,
      h('div', { class: 'note' }, opts.note),
      bar
    );
  }

  function ratioCell(k) {
    const pct = k.jumlah_anggota ? Math.round((k.jumlah_hadir / k.jumlah_anggota) * 100) : 0;
    const fill = h('div', { class: `progress-fill${pct >= 70 ? ' progress-fill--ok' : ''}` });
    NS.ui.animateBar(fill, pct);
    return h(
      'div',
      { class: 'ratio-cell' },
      h('span', { class: 'num' }, `${k.jumlah_hadir}/${k.jumlah_anggota}`),
      h('div', { class: 'progress progress--thin', 'aria-hidden': 'true' }, fill)
    );
  }

  function buildChartPanel(rows) {
    const relevant = rows
      .filter((k) => k.status === 'selesai' || k.status === 'berlangsung')
      .slice()
      .sort((a, b) => `${a.tanggal} ${a.waktu_mulai}`.localeCompare(`${b.tanggal} ${b.waktu_mulai}`))
      .slice(-6);

    const panel = h(
      'section',
      { class: 'panel', 'aria-labelledby': 'chart-judul' },
      h(
        'div',
        { class: 'panel-head' },
        h('h2', { id: 'chart-judul' }, 'Tren kehadiran'),
        h('span', { class: 'muted', style: 'font-size:12.5px' }, `${relevant.length} sesi terakhir`)
      )
    );

    if (!relevant.length) {
      panel.append(
        h('div', { class: 'empty', style: 'padding:36px 20px' }, h('p', null, 'Grafik kehadiran akan tampil setelah ada kegiatan yang berjalan atau selesai.'))
      );
      return panel;
    }

    const barsWrap = h('div', { class: 'chart-bars' });
    const labelsWrap = h('div', { class: 'chart-labels' });

    relevant.forEach((k, idx) => {
      const pct = k.jumlah_anggota ? Math.round((k.jumlah_hadir / k.jumlah_anggota) * 100) : 0;
      const bar = h('div', { class: `chart-bar${pct >= 70 ? ' chart-bar--ok' : ''}` });

      requestAnimationFrame(() => {
        setTimeout(() => {
          bar.style.height = `${Math.max(pct, 6)}%`;
        }, 60 + idx * 55);
      });

      const shortDate = NS.ui.formatTanggal(k.tanggal).replace(/^[A-Za-z]+,\s*/, '').replace(/\s\d{4}$/, '');
      barsWrap.append(
        h(
          'a',
          {
            class: 'chart-col',
            href: `admin-rekap.html?kegiatan=${k.id_kegiatan}`,
            title: `${k.nama_kegiatan}: ${k.jumlah_hadir}/${k.jumlah_anggota} (${pct}%)`,
          },
          h('span', { class: 'chart-pct' }, `${pct}%`),
          h('div', { class: 'chart-track' }, bar)
        )
      );

      labelsWrap.append(
        h(
          'div',
          { class: 'chart-label' },
          h('strong', { title: k.nama_kegiatan }, k.nama_kegiatan),
          h('span', null, shortDate)
        )
      );
    });

    panel.append(h('div', { class: 'chart-wrap' }, barsWrap, labelsWrap));
    return panel;
  }

  function buildSideStack(live) {
    let topCard;
    if (live.length) {
      const cur = live[0];
      const pct = cur.jumlah_anggota ? Math.round((cur.jumlah_hadir / cur.jumlah_anggota) * 100) : 0;
      const fill = h('div', { class: 'progress-fill' });
      NS.ui.animateBar(fill, pct);

      topCard = h(
        'section',
        { class: 'live-card' },
        NS.ui.statusBadge('berlangsung'),
        h('div', { class: 'live-card-title' }, cur.nama_kegiatan),
        h('div', { class: 'live-card-meta num' }, `${NS.ui.periode(cur)} WIB · ${cur.jumlah_hadir} dari ${cur.jumlah_anggota} anggota hadir`),
        h('div', { class: 'progress', style: 'margin-top:12px' }, fill),
        h(
          'div',
          { class: 'live-card-foot' },
          h('span', { class: 'muted num', style: 'font-size:12.5px;font-weight:600' }, `${pct}% tercatat`),
          h(
            'a',
            { class: 'btn btn-primary btn-sm', href: `admin-rekap.html?kegiatan=${cur.id_kegiatan}` },
            h('span', null, 'Pantau rekap'),
            icon('arrowRight', 'icon-arrow')
          )
        )
      );
    } else {
      topCard = h(
        'section',
        { class: 'panel panel-body' },
        NS.ui.statusBadge('selesai'),
        h('div', { class: 'live-card-title' }, 'Tidak ada sesi aktif'),
        h('div', { class: 'live-card-meta' }, 'Buat jadwal baru bila ada rapat atau kegiatan hari ini.')
      );
    }

    const quick = h(
      'section',
      { class: 'panel quick-actions' },
      h('h3', null, 'Aksi cepat'),
      h(
        'div',
        { class: 'quick-list' },
        h(
          'a',
          { class: 'quick-item', href: 'admin-anggota.html' },
          h('span', { class: 'quick-item-left' }, icon('users'), h('span', null, 'Kelola akun anggota')),
          icon('arrowRight')
        ),
        h(
          'a',
          { class: 'quick-item', href: 'admin-rekap.html' },
          h('span', { class: 'quick-item-left' }, icon('clipboard'), h('span', null, 'Rekap & cetak laporan')),
          icon('arrowRight')
        )
      )
    );

    return h('div', { class: 'side-stack' }, topCard, quick);
  }

  async function load() {
    NS.ui.skeleton(terbaruEl, 4);
    try {
      const [d, allKeg] = await Promise.all([NS.api.dashboard(), NS.api.listKegiatan({ page: 1 })]);
      const live = d.berlangsung;
      const rataPct = d.rataRata == null ? null : Math.round(d.rataRata * 100);

      clear(statsEl).append(
        h(
          'div',
          { class: 'stats anim-stagger' },
          statCard({
            label: 'Total anggota',
            display: String(d.totalAnggota),
            animateTo: d.totalAnggota,
            note: 'Akun anggota aktif',
            icon: 'users',
            tone: 'brand',
          }),
          statCard({
            label: 'Total kegiatan',
            display: String(d.totalKegiatan),
            animateTo: d.totalKegiatan,
            note: 'Semua jadwal terdaftar',
            icon: 'calendar',
          }),
          statCard({
            label: 'Rata-rata kehadiran',
            display: NS.ui.formatPersen(d.rataRata),
            animateTo: rataPct,
            suffix: '%',
            progress: rataPct,
            note: d.rataRata == null ? 'Belum ada kegiatan selesai' : 'Dari kegiatan yang selesai',
            icon: 'checkCircle',
            tone: 'ok',
          }),
          statCard({
            label: 'Sedang berlangsung',
            display: String(live.length),
            animateTo: live.length,
            note: live.length ? live[0].nama_kegiatan + (live.length > 1 ? ` +${live.length - 1}` : '') : 'Tidak ada sesi aktif',
            icon: 'activity',
            tone: live.length ? 'brand' : 'warn',
            accent: live.length > 0,
          })
        )
      );

      clear(bentoEl).append(h('div', { class: 'bento-grid anim-enter' }, buildChartPanel(allKeg.rows), buildSideStack(live)));

      NS.ui.done(terbaruEl);
      if (!d.terbaru.length) {
        NS.ui.empty(terbaruEl, {
          icon: 'calendar',
          title: 'Belum ada kegiatan',
          text: 'Buat kegiatan pertama agar anggota bisa melakukan absensi.',
          action: h('a', { class: 'btn btn-primary', href: 'admin-kegiatan.html' }, icon('plus'), 'Buat kegiatan'),
        });
        return;
      }

      clear(terbaruEl).append(
        NS.ui.table(
          [
            { label: 'Kegiatan', title: true, render: (k) => h('span', { class: 'cell-main' }, k.nama_kegiatan) },
            { label: 'Tanggal', render: (k) => NS.ui.formatTanggal(k.tanggal) },
            { label: 'Waktu', render: (k) => h('span', { class: 'num' }, NS.ui.periode(k)) },
            { label: 'Status', render: (k) => NS.ui.statusBadge(k.status) },
            { label: 'Hadir', right: true, render: ratioCell },
            {
              label: '',
              actions: true,
              render: (k) =>
                h('div', { class: 'actions' }, h('a', { class: 'btn btn-ghost btn-sm', href: `admin-rekap.html?kegiatan=${k.id_kegiatan}` }, 'Lihat rekap')),
            },
          ],
          d.terbaru
        )
      );
    } catch (err) {
      NS.ui.errorState(terbaruEl, err, load);
    }
  }

  load();
})();
