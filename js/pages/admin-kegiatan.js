(async function () {
  const NS = window.SimKema;
  const { h, icon, clear } = NS.ui;
  const user = await NS.session.guard('admin');
  NS.shell.mount({ user, active: 'kegiatan' });

  const filterBar = document.getElementById('filter-bar');
  const listEl = document.getElementById('daftar');
  const pagerEl = document.getElementById('pager');
  const addBtn = document.getElementById('btn-tambah');
  addBtn.prepend(icon('plus'));

  const state = { status: 'semua', q: '' };
  let allRows = [];
  let editing = null;
  let seq = 0;

  const FILTERS = [
    ['semua', 'Semua'],
    ['berlangsung', 'Berlangsung'],
    ['akan_datang', 'Akan datang'],
    ['selesai', 'Selesai'],
  ];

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
      NS.ui.toast(editing ? 'Kegiatan diperbarui.' : 'Kegiatan berhasil ditambahkan.');
      load();
    },
  });

  function openAdd() {
    editing = null;
    const t = new Date();
    const today = `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}`;
    modal.open({ tanggal: today }, { title: 'Tambah kegiatan' });
  }

  function openEdit(k) {
    editing = k;
    modal.open(
      {
        nama_kegiatan: k.nama_kegiatan,
        deskripsi: k.deskripsi,
        tanggal: k.tanggal,
        waktu_mulai: k.waktu_mulai,
        waktu_selesai: k.waktu_selesai,
      },
      { title: 'Ubah kegiatan' }
    );
  }

  async function remove(k) {
    const ok = await NS.ui.confirm({
      title: 'Hapus kegiatan?',
      message: `${k.nama_kegiatan} akan dihapus beserta ${k.jumlah_hadir} catatan kehadiran terkait. Tindakan ini tidak bisa dibatalkan.`,
      confirmLabel: 'Hapus kegiatan',
    });
    if (!ok) return;
    try {
      await NS.api.deleteKegiatan(k.id_kegiatan);
      NS.ui.toast('Kegiatan dihapus.');
      load();
    } catch (err) {
      NS.ui.apiError(err);
    }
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

  async function fetchAll() {
    const out = [];
    let p = 1;
    let pages = 1;
    do {
      const res = await NS.api.listKegiatan({ page: p });
      out.push(...res.rows);
      pages = res.pages;
      p += 1;
    } while (p <= pages);
    return out;
  }

  function renderFilterBar() {
    const counts = {
      semua: allRows.length,
      berlangsung: allRows.filter((k) => k.status === 'berlangsung').length,
      akan_datang: allRows.filter((k) => k.status === 'akan_datang').length,
      selesai: allRows.filter((k) => k.status === 'selesai').length,
    };

    const tabs = h(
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
    );

    let searchBox = filterBar.querySelector('.search');
    if (!searchBox) {
      const inp = h('input', {
        id: 'cari-kegiatan',
        type: 'search',
        placeholder: 'Cari nama kegiatan...',
        autocomplete: 'off',
      });
      const clr = h('button', {
        type: 'button',
        class: 'search-clear',
        'aria-label': 'Bersihkan pencarian',
        hidden: true,
        onclick: () => {
          inp.value = '';
          clr.hidden = true;
          state.q = '';
          renderList();
          inp.focus();
        },
      }, '×');
      const onType = NS.ui.debounce(() => {
        state.q = inp.value.trim().toLowerCase();
        renderList();
      }, 180);
      inp.addEventListener('input', () => {
        clr.hidden = !inp.value;
        onType();
      });
      searchBox = h(
        'div',
        { class: 'search' },
        h('span', { class: 'search-icon', 'aria-hidden': 'true' }, icon('search')),
        h('label', { class: 'sr-only', for: 'cari-kegiatan' }, 'Cari kegiatan'),
        inp,
        clr
      );
    }

    const oldTabs = filterBar.querySelector('.filter-tabs');
    if (oldTabs) oldTabs.replaceWith(tabs);
    else filterBar.append(tabs, searchBox);
  }

  function renderList() {
    clear(pagerEl);
    const filtered = allRows.filter((k) => {
      if (state.status !== 'semua' && k.status !== state.status) return false;
      if (state.q && !`${k.nama_kegiatan} ${k.deskripsi || ''}`.toLowerCase().includes(state.q)) return false;
      return true;
    });

    if (!allRows.length) {
      NS.ui.empty(listEl, {
        icon: 'calendar',
        title: 'Belum ada kegiatan',
        text: 'Tambahkan kegiatan organisasi agar anggota dapat melihat jadwal dan absen.',
        action: h('button', { class: 'btn btn-primary', type: 'button', onclick: openAdd }, icon('plus'), 'Tambah kegiatan'),
      });
      return;
    }

    if (!filtered.length) {
      NS.ui.empty(listEl, {
        icon: 'search',
        title: 'Tidak ada kegiatan yang cocok',
        text: 'Coba pilih filter status lain atau ubah kata kunci pencarian.',
      });
      return;
    }

    clear(listEl).append(
      NS.ui.table(
        [
          {
            label: 'Kegiatan',
            title: true,
            render: (k) =>
              h(
                'div',
                null,
                h('div', { class: 'cell-main' }, k.nama_kegiatan),
                k.deskripsi ? h('div', { class: 'cell-sub' }, k.deskripsi.length > 72 ? `${k.deskripsi.slice(0, 72)}...` : k.deskripsi) : null
              ),
          },
          { label: 'Tanggal', render: (k) => NS.ui.formatTanggal(k.tanggal) },
          { label: 'Waktu', render: (k) => h('span', { class: 'num' }, NS.ui.periode(k)) },
          { label: 'Status', render: (k) => NS.ui.statusBadge(k.status) },
          { label: 'Hadir', right: true, render: ratioCell },
          {
            label: '',
            actions: true,
            render: (k) =>
              h(
                'div',
                { class: 'actions' },
                h('a', { class: 'btn btn-ghost btn-sm', href: `admin-rekap.html?kegiatan=${k.id_kegiatan}` }, 'Rekap'),
                h('button', { class: 'btn btn-ghost btn-sm', type: 'button', onclick: () => openEdit(k) }, 'Ubah'),
                h('button', { class: 'btn btn-danger-ghost btn-sm', type: 'button', onclick: () => remove(k) }, 'Hapus')
              ),
          },
        ],
        filtered
      )
    );
    pagerEl.append(h('span', { class: 'num' }, `${filtered.length} kegiatan ditampilkan`));
  }

  async function load() {
    const mine = ++seq;
    NS.ui.skeleton(listEl, 6);
    try {
      const rows = await fetchAll();
      if (mine !== seq) return;
      allRows = rows;
      NS.ui.done(listEl);
      renderFilterBar();
      renderList();
    } catch (err) {
      if (mine === seq) {
        NS.ui.errorState(listEl, err, load);
        clear(pagerEl);
      }
    }
  }

  addBtn.addEventListener('click', openAdd);
  load();
})();
