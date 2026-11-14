(async function () {
  const NS = window.SimKema;
  const { h, clear } = NS.ui;
  const user = await NS.session.guard('admin');
  NS.shell.mount({ user, active: 'anggota' });

  const listEl = document.getElementById('daftar');
  const pagerEl = document.getElementById('pager');
  const searchEl = document.getElementById('cari');
  const state = { q: '', page: 1 };
  let editing = null; // anggota yang sedang diubah, atau null saat tambah
  let seq = 0;

  const modal = NS.ui.formModal({
    id: 'modal-anggota',
    title: 'Tambah anggota',
    submitLabel: 'Simpan',
    fields: [
      { name: 'nama_lengkap', label: 'Nama lengkap', autocomplete: 'off' },
      { name: 'nim', label: 'NIM', half: true },
      { name: 'username', label: 'Nama pengguna', half: true },
      { name: 'email', label: 'Email', type: 'email' },
      { name: 'password', label: 'Kata sandi', type: 'password', autocomplete: 'new-password', hint: 'Minimal 6 karakter.' },
    ],
    async onSubmit(v) {
      if (editing) await NS.api.updateAnggota(editing.id_user, v);
      else await NS.api.createAnggota(v);
      NS.ui.toast(editing ? 'Data anggota diperbarui.' : 'Anggota ditambahkan.');
      load();
    },
  });

  function openAdd() {
    editing = null;
    modal.open({}, { title: 'Tambah anggota', hints: { password: 'Minimal 6 karakter.' } });
  }
  function openEdit(a) {
    editing = a;
    modal.open({ nama_lengkap: a.nama_lengkap, nim: a.nim, username: a.username, email: a.email }, { title: 'Ubah anggota', hints: { password: 'Kosongkan jika tidak ingin mengganti kata sandi.' } });
  }
  async function remove(a) {
    const ok = await NS.ui.confirm({
      title: 'Hapus anggota?',
      message: `${a.nama_lengkap} akan dihapus beserta seluruh catatan kehadirannya. Tindakan ini tidak bisa dibatalkan.`,
      confirmLabel: 'Hapus anggota',
    });
    if (!ok) return;
    try {
      await NS.api.deleteAnggota(a.id_user);
      NS.ui.toast('Anggota dihapus.');
      load();
    } catch (err) { NS.ui.apiError(err); }
  }

  async function load() {
    const mine = ++seq;
    NS.ui.skeleton(listEl, 6);
    try {
      const res = await NS.api.listAnggota({ q: state.q, page: state.page });
      if (mine !== seq) return;
      state.page = res.page;
      NS.ui.done(listEl);
      NS.ui.pager(pagerEl, res, (p) => { state.page = p; load(); });
      if (!res.rows.length) {
        NS.ui.empty(listEl, state.q
          ? { title: `Tidak ada hasil untuk “${state.q}”`, text: 'Coba kata kunci lain, atau cari dengan NIM.' }
          : { title: 'Belum ada anggota', text: 'Tambahkan anggota agar mereka bisa login dan melakukan absensi.',
              action: h('button', { class: 'btn btn-primary', type: 'button', onclick: openAdd }, 'Tambah anggota') });
        return;
      }
      clear(listEl).append(NS.ui.table([
        { label: 'Nama', title: true, render: (a) => h('span', { class: 'cell-main' }, a.nama_lengkap) },
        { label: 'NIM', render: (a) => h('span', { class: 'num' }, a.nim) },
        { label: 'Nama pengguna', render: (a) => a.username },
        { label: 'Email', render: (a) => a.email },
        { label: '', actions: true, render: (a) => h('div', { class: 'actions' },
            h('button', { class: 'btn btn-ghost btn-sm', type: 'button', onclick: () => openEdit(a) }, 'Ubah'),
            h('button', { class: 'btn btn-ghost btn-sm', type: 'button', onclick: () => remove(a) }, 'Hapus')) },
      ], res.rows));
    } catch (err) {
      if (mine === seq) { NS.ui.errorState(listEl, err, load); clear(pagerEl); }
    }
  }

  document.getElementById('btn-tambah').addEventListener('click', openAdd);
  searchEl.addEventListener('input', NS.ui.debounce(() => { state.q = searchEl.value.trim(); state.page = 1; load(); }, 250));
  load();
})();
