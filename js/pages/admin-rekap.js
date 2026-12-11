(async function () {
  const NS = window.SimKema;
  const { h, icon, avatar, clear } = NS.ui;
  const user = await NS.session.guard('admin');
  NS.shell.mount({ user, active: 'rekap' });

  const pilihWrap = document.getElementById('pilih-wrap');
  const hasil = document.getElementById('hasil');
  const csvBtn = document.getElementById('btn-csv');
  const printBtn = document.getElementById('btn-print');
  csvBtn.prepend(icon('download'));
  printBtn.prepend(icon('printer'));
  printBtn.addEventListener('click', () => window.print());

  let current = null;
  let seq = 0;

  async function allKegiatan() {
    const out = [];
    let p = 1;
    let pages = 1;
    do {
      const r = await NS.api.listKegiatan({ page: p });
      out.push(...r.rows);
      pages = r.pages;
      p += 1;
    } while (p <= pages);
    return out;
  }

  const key = (k) => `${k.tanggal} ${k.waktu_mulai}`;
  const slug = (s) =>
    String(s || 'kegiatan')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '') || 'kegiatan';

  function statCard(label, display, animateTo, opts) {
    const valEl = h('div', { class: 'value' }, display);
    if (animateTo != null) {
      NS.ui.animateNumber(valEl, animateTo, { suffix: (opts && opts.suffix) || '' });
    }
    const tone = (opts && opts.tone) || 'brand';
    return h(
      'div',
      { class: `stat stat--${tone}` },
      h('div', { class: `stat-icon stat-icon--${tone}` }, icon((opts && opts.icon) || 'users')),
      h(
        'div',
        { class: 'stat-body' },
        h('div', { class: 'label' }, label),
        valEl,
        h('div', { class: 'note' }, (opts && opts.note) || '')
      )
    );
  }

  function personCell(row) {
    return h(
      'div',
      { class: 'user-cell' },
      avatar(row.nama_lengkap, true),
      h('div', { class: 'user-cell-text' }, h('div', { class: 'cell-main' }, row.nama_lengkap))
    );
  }

  async function showRekap(idKegiatan) {
    const mine = ++seq;
    csvBtn.hidden = true;
    printBtn.hidden = true;
    NS.ui.skeleton(hasil, 5);
    try {
      const r = await NS.api.rekap(idKegiatan);
      if (mine !== seq) return;
      current = r.kegiatan;
      csvBtn.hidden = false;
      printBtn.hidden = false;
      NS.ui.done(hasil);

      const total = r.jumlahAnggota;
      const hadirCount = r.hadir.length;
      const belumCount = r.belum.length;
      const pct = total ? Math.round((hadirCount / total) * 100) : 0;

      const summaryFill = h('div', { class: 'progress-fill progress-fill--ok' });
      NS.ui.animateBar(summaryFill, pct);

      const hadirPanel = h(
        'section',
        { class: 'panel', 'aria-labelledby': 'h-hadir' },
        h('div', { class: 'panel-head' }, h('h2', { id: 'h-hadir' }, 'Sudah hadir'), h('span', { class: 'count-pill count-pill--ok' }, String(r.hadir.length))),
        r.hadir.length
          ? NS.ui.table(
              [
                { label: 'Nama', title: true, render: personCell },
                { label: 'NIM', render: (x) => h('span', { class: 'mono' }, x.nim) },
                { label: 'Waktu absen', right: true, render: (x) => h('span', { class: 'num' }, NS.ui.formatJam(x.waktu_absensi)) },
              ],
              r.hadir
            )
          : h('div', { class: 'empty' }, h('p', null, 'Belum ada anggota yang tercatat hadir.'))
      );

      const belumPanel = h(
        'section',
        { class: 'panel', 'aria-labelledby': 'h-belum' },
        h('div', { class: 'panel-head' }, h('h2', { id: 'h-belum' }, 'Belum hadir'), h('span', { class: 'count-pill' }, String(r.belum.length))),
        r.belum.length
          ? NS.ui.table(
              [
                { label: 'Nama', title: true, render: personCell },
                { label: 'NIM', render: (x) => h('span', { class: 'mono' }, x.nim) },
              ],
              r.belum
            )
          : h('div', { class: 'empty' }, h('p', null, 'Seluruh anggota sudah tercatat hadir.'))
      );

      const now = new Date();
      const printedAt = `${now.getDate()}/${now.getMonth() + 1}/${now.getFullYear()} ${String(now.getHours()).padStart(2, '0')}.${String(now.getMinutes()).padStart(2, '0')} WIB`;
      const printHeader = h(
        'div',
        { class: 'print-header' },
        h('div', { class: 'print-org' }, 'SIM-KEMA · Organisasi Mahasiswa Telkom University Jakarta'),
        h('div', { class: 'print-title' }, `Laporan Rekapitulasi Kehadiran: ${current.nama_kegiatan}`),
        h('div', { class: 'print-meta' }, `Jadwal: ${NS.ui.formatTanggalPanjang(current.tanggal)}, ${NS.ui.periode(current)} WIB · Dicetak: ${printedAt}`)
      );

      clear(hasil).append(
        printHeader,
        h(
          'div',
          { class: 'rekap-summary anim-enter' },
          h(
            'div',
            { class: 'rekap-summary-head' },
            h(
              'div',
              null,
              h('div', { class: 'rekap-summary-title' }, current.nama_kegiatan),
              h(
                'div',
                { class: 'rekap-summary-meta' },
                h('span', null, NS.ui.formatTanggalPanjang(current.tanggal)),
                h('span', { class: 'num' }, `${NS.ui.periode(current)} WIB`),
                NS.ui.statusBadge(current.status)
              )
            ),
            h('strong', { class: 'num', style: 'font-size:18px;color:var(--ok)' }, `${pct}% hadir`)
          ),
          h('div', { class: 'progress', 'aria-label': `Tingkat kehadiran ${pct} persen` }, summaryFill)
        ),
        h(
          'div',
          { class: 'stats stats--3 anim-stagger' },
          statCard('Hadir', String(hadirCount), hadirCount, { icon: 'checkCircle', tone: 'ok', note: `${pct}% dari ${total} anggota` }),
          statCard('Belum hadir', String(belumCount), belumCount, { icon: 'clock', tone: 'warn', note: 'Belum mencatat kehadiran' }),
          statCard('Total anggota', String(total), total, { icon: 'users', tone: 'blue', note: 'Anggota aktif terdaftar' })
        ),
        h('div', { class: 'split' }, hadirPanel, belumPanel)
      );
    } catch (err) {
      if (mine === seq) NS.ui.errorState(hasil, err, () => showRekap(idKegiatan));
    }
  }

  csvBtn.addEventListener('click', async () => {
    if (!current || csvBtn.disabled) return;
    csvBtn.disabled = true;
    try {
      const csv = await NS.api.rekapCsv(current.id_kegiatan);
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = h('a', { href: url, download: `rekap-${slug(current.nama_kegiatan)}-${current.tanggal}.csv` });
      document.body.append(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      NS.ui.toast('File CSV berhasil diunduh.');
    } catch (err) {
      NS.ui.apiError(err);
    } finally {
      csvBtn.disabled = false;
    }
  });

  async function init() {
    NS.ui.skeleton(hasil, 4);
    try {
      const list = await allKegiatan();
      if (!list.length) {
        NS.ui.done(hasil);
        NS.ui.empty(hasil, {
          icon: 'clipboard',
          title: 'Belum ada kegiatan',
          text: 'Rekap muncul setelah ada kegiatan dan anggota yang absen.',
          action: h('a', { class: 'btn btn-primary', href: 'admin-kegiatan.html' }, icon('plus'), 'Buat kegiatan'),
        });
        return;
      }

      const sorted = list.slice().sort((a, b) => key(b).localeCompare(key(a)));
      const wanted = Number(new URLSearchParams(location.search).get('kegiatan'));
      const start =
        sorted.find((k) => k.id_kegiatan === wanted) ||
        sorted.find((k) => k.status === 'berlangsung') ||
        sorted.find((k) => k.status === 'selesai') ||
        sorted[0];

      const select = h(
        'select',
        { id: 'pilih' },
        sorted.map((k) =>
          h('option', { value: k.id_kegiatan, selected: k.id_kegiatan === start.id_kegiatan ? true : null }, `${NS.ui.formatTanggal(k.tanggal)} · ${k.nama_kegiatan}`)
        )
      );

      select.addEventListener('change', () => {
        history.replaceState(null, '', `?kegiatan=${select.value}`);
        showRekap(Number(select.value));
      });

      clear(pilihWrap).append(h('div', { class: 'field rekap-picker' }, h('label', { for: 'pilih' }, 'Pilih kegiatan'), select));
      showRekap(start.id_kegiatan);
    } catch (err) {
      NS.ui.errorState(hasil, err, init);
    }
  }

  init();
})();
