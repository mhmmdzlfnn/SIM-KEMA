/* SimKema.shell — sidebar (laptop), bilah atas + tab bawah (HP), dialog akun. */
(function () {
  const NS = (window.SimKema = window.SimKema || {});

  const NAV = {
    admin: [
      { key: 'dashboard', href: 'admin-dashboard.html', label: 'Dashboard' },
      { key: 'anggota', href: 'admin-anggota.html', label: 'Kelola Anggota' },
      { key: 'kegiatan', href: 'admin-kegiatan.html', label: 'Kelola Kegiatan' },
      { key: 'rekap', href: 'admin-rekap.html', label: 'Rekapitulasi' },
    ],
    anggota: [
      { key: 'kegiatan', href: 'anggota-kegiatan.html', label: 'Daftar Kegiatan' },
      { key: 'absen', href: 'anggota-absen.html', label: 'Absensi' },
      { key: 'riwayat', href: 'anggota-riwayat.html', label: 'Riwayat' },
    ],
  };
  const ROLE_LABEL = { admin: 'Pengurus', anggota: 'Anggota' };

  function mount(o) {
    const { h } = NS.ui;
    const user = o.user;
    const items = NAV[user.role];
    const link = (it) => h('a', { href: it.href, 'aria-current': it.key === o.active ? 'page' : null }, it.label);

    const passwordModal = NS.ui.formModal({
      id: 'modal-sandi',
      title: 'Ganti kata sandi',
      submitLabel: 'Simpan kata sandi',
      fields: [
        { name: 'lama', label: 'Kata sandi lama', type: 'password', autocomplete: 'current-password' },
        { name: 'baru', label: 'Kata sandi baru', type: 'password', autocomplete: 'new-password', hint: 'Minimal 6 karakter.' },
        { name: 'ulang', label: 'Ulangi kata sandi baru', type: 'password', autocomplete: 'new-password' },
      ],
      async onSubmit(v) {
        if (v.baru !== v.ulang) { const e = new Error('Kata sandi tidak sama.'); e.fields = { ulang: 'Kata sandi tidak sama.' }; throw e; }
        await NS.api.ubahSandi({ lama: v.lama, baru: v.baru });
        NS.ui.toast('Kata sandi berhasil diganti.');
      },
    });

    const resetDemo = async () => {
      const ok = await NS.ui.confirm({ title: 'Reset data demo?', message: 'Semua data kembali ke contoh awal (jadwal dibuat relatif terhadap sekarang). Perubahan yang sudah dibuat hilang; Anda tetap masuk.', confirmLabel: 'Reset data' });
      if (!ok) return;
      await NS.api.resetDemo();
      location.reload();
    };

    const hasReset = typeof NS.api.resetDemo === 'function'; // hanya mode tiruan
    const resetBtn = hasReset ? true : null;

    // Sidebar (laptop)
    const side = document.getElementById('shell-nav');
    NS.ui.clear(side);
    side.append(
      h('div', { class: 'brand' }, h('div', { class: 'brand-name' }, 'SIM-KEMA'), h('div', { class: 'brand-sub' }, 'Kehadiran & kegiatan organisasi mahasiswa')),
      h('nav', { class: 'nav', 'aria-label': 'Menu utama' }, items.map(link)),
      h('div', { class: 'sidebar-foot' },
        h('div', { class: 'who' }, user.nama_lengkap),
        h('div', { class: 'who-role' }, ROLE_LABEL[user.role]),
        h('div', { class: 'foot-links' },
          h('button', { class: 'foot-link', type: 'button', onclick: () => passwordModal.open() }, 'Ganti kata sandi'),
          h('button', { class: 'foot-link foot-link--exit', type: 'button', onclick: () => NS.session.logout() }, 'Keluar')),
        hasReset ? h('div', { class: 'foot-demo' },
          h('span', { class: 'foot-demo-label' }, 'Mode demo'),
          h('button', { class: 'foot-link foot-link--quiet', type: 'button', onclick: resetDemo }, 'Reset data demo')) : null)
    );

    // Bilah atas + tab bawah (HP)
    const accountDlg = h('dialog', { class: 'modal', id: 'modal-akun', 'aria-labelledby': 'akun-title' },
      h('div', { class: 'modal-head' }, h('h2', { id: 'akun-title' }, user.nama_lengkap),
        h('button', { class: 'modal-close', type: 'button', 'aria-label': 'Tutup', onclick: () => accountDlg.close() }, '×')),
      h('div', { class: 'modal-body' }, h('p', { class: 'muted' }, `${ROLE_LABEL[user.role]} · ${user.email}`),
        h('div', { class: 'foot-actions', style: 'margin-top:16px;gap:8px;align-items:stretch' },
          h('button', { class: 'btn btn-ghost', type: 'button', onclick: () => { accountDlg.close(); passwordModal.open(); } }, 'Ganti kata sandi'),
          resetBtn ? h('button', { class: 'btn btn-ghost', type: 'button', onclick: () => { accountDlg.close(); resetDemo(); } }, 'Reset data demo') : null,
          h('button', { class: 'btn btn-primary', type: 'button', onclick: () => NS.session.logout() }, 'Keluar'))));
    document.body.append(accountDlg);

    const app = document.querySelector('.app');
    app.prepend(h('header', { class: 'topbar' },
      h('div', { class: 'brand-name' }, 'SIM-KEMA'),
      h('button', { class: 'btn btn-ghost btn-sm', type: 'button', onclick: () => accountDlg.showModal() }, 'Akun')));
    document.body.append(h('nav', { class: 'tabbar', 'aria-label': 'Menu utama' }, items.map(link)));
  }

  NS.shell = { mount, NAV };
})();
