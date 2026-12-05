(async function () {
  const NS = window.SimKema;
  const { h, icon, avatar, clear } = NS.ui;
  const user = await NS.session.guard('admin');
  NS.shell.mount({ user, active: 'anggota' });

  const listEl = document.getElementById('daftar');
  const pagerEl = document.getElementById('pager');
  const searchEl = document.getElementById('cari');
  const clearBtn = document.getElementById('cari-clear');
  const addBtn = document.getElementById('btn-tambah');

  document.getElementById('search-icon').append(icon('search'));
  addBtn.prepend(icon('plus'));

  const state = { q: '', page: 1 };
  let editing = null;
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
      NS.ui.toast(editing ? 'Data anggota diperbarui.' : 'Anggota berhasil ditambahkan.');
      load();
    },
  });

  function openAdd() {
    editing = null;
    modal.open({}, { title: 'Tambah anggota', hints: { password: 'Minimal 6 karakter.' } });
  }

  function openEdit(a) {
    editing = a;
    modal.open(
      { nama_lengkap: a.nama_lengkap, nim: a.nim, username: a.username, email: a.email },
      { title: 'Ubah anggota', hints: { password: 'Kosongkan jika tidak ingin mengganti kata sandi.' } }
    );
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
    } catch (err) {
      NS.ui.apiError(err);
    }
  }

  async function load() {
    const mine = ++seq;
    NS.ui.skeleton(listEl, 6);
    try {
      const res = await NS.api.listAnggota({ q: state.q, page: state.page });
      if (mine !== seq) return;
      state.page = res.page;
      NS.ui.done(listEl);
      NS.ui.pager(pagerEl, res, (p) => {
        state.page = p;
        load();
      });

      if (!res.rows.length) {
        NS.ui.empty(
          listEl,
          state.q
            ? { icon: 'search', title: `Tidak ada hasil untuk "${state.q}"`, text: 'Coba kata kunci lain, atau cari dengan NIM.' }
            : {
                icon: 'users',
                title: 'Belum ada anggota',
                text: 'Tambahkan anggota agar mereka bisa masuk dan melakukan absensi.',
                action: h('button', { class: 'btn btn-primary', type: 'button', onclick: openAdd }, icon('plus'), 'Tambah anggota'),
              }
        );
        return;
      }

      clear(listEl).append(
        NS.ui.table(
          [
            {
              label: 'Anggota',
              title: true,
              render: (a) =>
                h(
                  'div',
                  { class: 'user-cell' },
                  avatar(a.nama_lengkap, true),
                  h('div', { class: 'user-cell-text' }, h('div', { class: 'cell-main' }, a.nama_lengkap), h('div', { class: 'cell-sub' }, `@${a.username}`))
                ),
            },
            { label: 'NIM', render: (a) => h('span', { class: 'mono' }, a.nim) },
            { label: 'Email', render: (a) => h('span', { class: 'muted' }, a.email) },
            {
              label: '',
              actions: true,
              render: (a) =>
                h(
                  'div',
                  { class: 'actions' },
                  h('button', { class: 'btn btn-ghost btn-sm', type: 'button', onclick: () => openEdit(a) }, 'Ubah'),
                  h('button', { class: 'btn btn-danger-ghost btn-sm', type: 'button', onclick: () => remove(a) }, 'Hapus')
                ),
            },
          ],
          res.rows
        )
      );
    } catch (err) {
      if (mine === seq) {
        NS.ui.errorState(listEl, err, load);
        clear(pagerEl);
      }
    }
  }

  addBtn.addEventListener('click', openAdd);

  const onSearch = NS.ui.debounce(() => {
    state.q = searchEl.value.trim();
    state.page = 1;
    load();
  }, 240);

  searchEl.addEventListener('input', () => {
    clearBtn.hidden = !searchEl.value;
    onSearch();
  });

  clearBtn.addEventListener('click', () => {
    searchEl.value = '';
    clearBtn.hidden = true;
    state.q = '';
    state.page = 1;
    searchEl.focus();
    load();
  });

  load();
})();
