(async function () {
  const NS = window.SimKema;
  const { h, clear } = NS.ui;
  const user = await NS.session.guard('admin');
  NS.shell.mount({ user, active: 'kegiatan' });

  const listEl = document.getElementById('daftar');
  const pagerEl = document.getElementById('pager');
  const state = { page: 1 };
  let editing = null;
  let seq = 0;

  const modal = NS.ui.formModal({
    id: 'modal-kegiatan',
    title: 'Tambah kegiatan',
    submitLabel: 'Simpan',
    fields: [
      { name: 'nama_kegiatan', label: 'Nama kegiatan' },
      { name: 'deskripsi', label: 'Deskripsi', type: 'textarea', hint: 'Opsional. Tampil di daftar kegiatan anggota.' },
      { name: 'tanggal', label: 'Tanggal', type: 'date' },
      { name: 'waktu_mulai', label: 'Waktu mulai', type: 'time', half: true },
      { name: 'waktu_selesai', label: 'Waktu selesai', type: 'time', half: true },
    ],
    async onSubmit(v) {
      if (editing) await NS.api.updateKegiatan(editing.id_kegiatan, v);
      else await NS.api.createKegiatan(v);
      NS.ui.toast(editing ? 'Kegiatan diperbarui.' : 'Kegiatan ditambahkan.');
      load();
    },
  });

  function today() {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }
  function openAdd() { editing = null; modal.open({ tanggal: today(), waktu_mulai: '08:00', waktu_selesai: '10:00' }, { title: 'Tambah kegiatan' }); }
  function openEdit(k) {
    editing = k;
    modal.open({ nama_kegiatan: k.nama_kegiatan, deskripsi: k.deskripsi, tanggal: k.tanggal, waktu_mulai: k.waktu_mulai, waktu_selesai: k.waktu_selesai }, { title: 'Ubah kegiatan' });
  }
  async function remove(k) {
    const extra = k.jumlah_hadir ? ` ${k.jumlah_hadir} catatan kehadiran ikut terhapus.` : '';
    const ok = await NS.ui.confirm({ title: 'Hapus kegiatan?', message: `“${k.nama_kegiatan}” akan dihapus.${extra} Tindakan ini tidak bisa dibatalkan.`, confirmLabel: 'Hapus kegiatan' });
    if (!ok) return;
    try { await NS.api.deleteKegiatan(k.id_kegiatan); NS.ui.toast('Kegiatan dihapus.'); load(); } catch (err) { NS.ui.apiError(err); }
  }

  async function load() {
    const mine = ++seq;
    NS.ui.skeleton(listEl, 6);
    try {
      const res = await NS.api.listKegiatan({ page: state.page });
      if (mine !== seq) return;
      state.page = res.page;
      NS.ui.done(listEl);
      NS.ui.pager(pagerEl, res, (p) => { state.page = p; load(); });
      if (!res.rows.length) {
        NS.ui.empty(listEl, {
          title: 'Belum ada kegiatan', text: 'Buat kegiatan pertama. Anggota bisa absen selama rentang waktu yang Anda tentukan.',
          action: h('button', { class: 'btn btn-primary', type: 'button', onclick: openAdd }, 'Tambah kegiatan'),
        });
        return;
      }
      clear(listEl).append(NS.ui.table([
        { label: 'Kegiatan', title: true, render: (k) => h('span', null, h('span', { class: 'cell-main' }, k.nama_kegiatan)) },
        { label: 'Tanggal', render: (k) => NS.ui.formatTanggal(k.tanggal) },
        { label: 'Waktu', render: (k) => h('span', { class: 'num' }, NS.ui.periode(k)) },
        { label: 'Status', render: (k) => NS.ui.statusBadge(k.status) },
        { label: 'Hadir', right: true, render: (k) => h('span', { class: 'num' }, `${k.jumlah_hadir}/${k.jumlah_anggota}`) },
        { label: '', actions: true, render: (k) => h('div', { class: 'actions' },
            h('a', { class: 'btn btn-ghost btn-sm', href: `admin-rekap.html?kegiatan=${k.id_kegiatan}` }, 'Rekap'),
            h('button', { class: 'btn btn-ghost btn-sm', type: 'button', onclick: () => openEdit(k) }, 'Ubah'),
            h('button', { class: 'btn btn-ghost btn-sm', type: 'button', onclick: () => remove(k) }, 'Hapus')) },
      ], res.rows));
    } catch (err) {
      if (mine === seq) { NS.ui.errorState(listEl, err, load); clear(pagerEl); }
    }
  }

  document.getElementById('btn-tambah').addEventListener('click', openAdd);
  load();
})();
