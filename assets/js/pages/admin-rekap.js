(async function () {
  const NS = window.SimKema;
  const { h, clear } = NS.ui;
  const user = await NS.session.guard('admin');
  NS.shell.mount({ user, active: 'rekap' });

  const pilihWrap = document.getElementById('pilih-wrap');
  const hasil = document.getElementById('hasil');
  const csvBtn = document.getElementById('btn-csv');
  let current = null;
  let seq = 0;

  async function allKegiatan() {
    const out = [];
    let page = 1;
    for (;;) {
      const res = await NS.api.listKegiatan({ page });
      out.push(...res.rows);
      if (page >= res.pages) break;
      page += 1;
    }
    return out;
  }
  const key = (k) => `${k.tanggal} ${k.waktu_mulai}`;
  const slug = (s) => String(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'kegiatan';

  async function showRekap(id) {
    const mine = ++seq;
    csvBtn.hidden = true;
    NS.ui.skeleton(hasil, 6);
    try {
      const r = await NS.api.rekap(id);
      if (mine !== seq) return;
      current = r.kegiatan;
      NS.ui.done(hasil);
      const hadir = r.hadir.length;
      const belum = r.belum.length;
      const persen = r.jumlahAnggota ? hadir / r.jumlahAnggota : null;
      csvBtn.hidden = false;
      clear(hasil).append(
        h('div', { class: 'stats stats--3' },
          h('div', { class: 'stat' }, h('div', { class: 'label' }, 'Hadir'), h('div', { class: 'value' }, String(hadir)), h('div', { class: 'note' }, `dari ${r.jumlahAnggota} anggota`)),
          h('div', { class: 'stat' }, h('div', { class: 'label' }, 'Belum hadir'), h('div', { class: 'value' }, String(belum)), h('div', { class: 'note' }, r.kegiatan.status === 'selesai' ? 'Tidak hadir' : 'Masih bisa absen sampai selesai')),
          h('div', { class: 'stat' }, h('div', { class: 'label' }, 'Tingkat kehadiran'), h('div', { class: 'value' }, NS.ui.formatPersen(persen)),
            h('div', { class: 'meter', style: 'margin-top:10px', role: 'img', 'aria-label': `Kehadiran ${NS.ui.formatPersen(persen)}` },
              h('span', { style: `width:${persen == null ? 0 : Math.round(persen * 100)}%` })))),
        h('div', { class: 'split' },
          h('section', null, h('h2', { style: 'margin-bottom:12px' }, `Hadir (${hadir})`),
            hadir ? NS.ui.table([
              { label: 'Nama', title: true, render: (x) => h('span', { class: 'cell-main' }, x.nama_lengkap) },
              { label: 'NIM', render: (x) => h('span', { class: 'num' }, x.nim) },
              { label: 'Jam absen', right: true, render: (x) => h('span', { class: 'num' }, NS.ui.formatJam(x.waktu_absensi)) },
            ], r.hadir) : h('div', { class: 'table-wrap' }, h('div', { class: 'empty' }, h('h3', null, 'Belum ada yang hadir'), h('p', null, 'Daftar akan terisi saat anggota melakukan absensi.')))),
          h('section', null, h('h2', { style: 'margin-bottom:12px' }, `Belum hadir (${belum})`),
            belum ? NS.ui.table([
              { label: 'Nama', title: true, render: (x) => h('span', { class: 'cell-main' }, x.nama_lengkap) },
              { label: 'NIM', right: true, render: (x) => h('span', { class: 'num' }, x.nim) },
            ], r.belum) : h('div', { class: 'table-wrap' }, h('div', { class: 'empty' }, h('h3', null, 'Semua anggota hadir'))))));
    } catch (err) {
      if (mine === seq) NS.ui.errorState(hasil, err, () => showRekap(id));
    }
  }

  csvBtn.addEventListener('click', async () => {
    if (!current) return;
    csvBtn.disabled = true;
    try {
      const csv = await NS.api.rekapCsv(current.id_kegiatan);
      const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
      const a = h('a', { href: url, download: `rekap-${slug(current.nama_kegiatan)}-${current.tanggal}.csv` });
      document.body.append(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (err) { NS.ui.apiError(err); } finally { csvBtn.disabled = false; }
  });

  async function init() {
    NS.ui.skeleton(hasil, 4);
    try {
      const list = await allKegiatan();
      if (!list.length) {
        NS.ui.done(hasil);
        NS.ui.empty(hasil, { title: 'Belum ada kegiatan', text: 'Rekap muncul setelah ada kegiatan dan anggota yang absen.', action: h('a', { class: 'btn btn-primary', href: 'admin-kegiatan.html' }, 'Buat kegiatan') });
        return;
      }
      const sorted = list.slice().sort((a, b) => key(b).localeCompare(key(a)));
      const wanted = Number(new URLSearchParams(location.search).get('kegiatan'));
      const start = sorted.find((k) => k.id_kegiatan === wanted)
        || sorted.find((k) => k.status === 'berlangsung')
        || sorted.find((k) => k.status === 'selesai')
        || sorted[0];
      const select = h('select', { id: 'pilih' }, sorted.map((k) => h('option', { value: k.id_kegiatan, selected: k.id_kegiatan === start.id_kegiatan ? true : null },
        `${NS.ui.formatTanggal(k.tanggal)} · ${k.nama_kegiatan}`)));
      select.addEventListener('change', () => {
        history.replaceState(null, '', `?kegiatan=${select.value}`);
        showRekap(Number(select.value));
      });
      clear(pilihWrap).append(h('div', { class: 'field', style: 'max-width:520px;margin-bottom:24px' }, h('label', { for: 'pilih' }, 'Pilih kegiatan'), select));
      showRekap(start.id_kegiatan);
    } catch (err) { NS.ui.errorState(hasil, err, init); }
  }
  init();
})();
