(function () {
  const NS = (window.SimKema = window.SimKema || {});

  const NAV = {
    admin: [
      { key: 'dashboard', href: 'admin-dashboard.html', label: 'Dashboard', short: 'Dashboard', icon: 'dashboard' },
      { key: 'anggota', href: 'admin-anggota.html', label: 'Kelola Anggota', short: 'Anggota', icon: 'users' },
      { key: 'kegiatan', href: 'admin-kegiatan.html', label: 'Kelola Kegiatan', short: 'Kegiatan', icon: 'calendar' },
      { key: 'rekap', href: 'admin-rekap.html', label: 'Rekapitulasi', short: 'Rekap', icon: 'clipboard' },
    ],
    anggota: [
      { key: 'kegiatan', href: 'anggota-kegiatan.html', label: 'Daftar Kegiatan', short: 'Kegiatan', icon: 'calendar' },
      { key: 'absen', href: 'anggota-absen.html', label: 'Absensi', short: 'Absensi', icon: 'checkCircle' },
      { key: 'riwayat', href: 'anggota-riwayat.html', label: 'Riwayat', short: 'Riwayat', icon: 'history' },
    ],
  };

  const ROLE_LABEL = { admin: 'Pengurus', anggota: 'Anggota' };

  function todayIso() {
    const t = new Date();
    const p = (n) => String(n).padStart(2, '0');
    return `${t.getFullYear()}-${p(t.getMonth() + 1)}-${p(t.getDate())}`;
  }

  function mount(o) {
    const { h, icon, avatar, clear } = NS.ui;
    const user = o.user;
    const items = NAV[user.role];
    const currentNav = items.find((it) => it.key === o.active) || items[0];

    const navLink = (it, mobile) =>
      h(
        'a',
        { href: it.href, 'aria-current': it.key === o.active ? 'page' : null },
        icon(it.icon),
        h('span', null, mobile ? it.short : it.label)
      );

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
        if (v.baru !== v.ulang) {
          const e = new Error('Kata sandi tidak sama.');
          e.fields = { ulang: 'Kata sandi tidak sama.' };
          throw e;
        }
        await NS.api.ubahSandi({ lama: v.lama, baru: v.baru });
        NS.ui.toast('Kata sandi berhasil diganti.');
      },
    });

    const resetDemo = async () => {
      const ok = await NS.ui.confirm({
        title: 'Reset data demo?',
        message: 'Semua data akan dikembalikan ke contoh awal dengan jadwal hari ini. Perubahan lokal akan terhapus.',
        confirmLabel: 'Reset data',
      });
      if (!ok) return;
      await NS.api.resetDemo();
      location.reload();
    };

    const hasReset = typeof NS.api.resetDemo === 'function';

    const side = document.getElementById('shell-nav');
    clear(side);
    side.append(
      h(
        'div',
        { class: 'brand' },
        h('div', { class: 'brand-mark', 'aria-hidden': 'true' }, 'SK'),
        h('div', null, h('div', { class: 'brand-name' }, 'SIM-KEMA'), h('div', { class: 'brand-sub' }, 'Organisasi Mahasiswa'))
      ),
      h('div', { class: 'nav-section' }, 'Menu utama'),
      h('nav', { class: 'nav', 'aria-label': 'Menu utama' }, items.map((it) => navLink(it, false))),
      h(
        'div',
        { class: 'sidebar-foot' },
        h(
          'div',
          { class: 'profile-card' },
          avatar(user.nama_lengkap, false),
          h('div', { style: 'min-width:0' }, h('div', { class: 'who' }, user.nama_lengkap), h('div', { class: 'who-role' }, ROLE_LABEL[user.role]))
        ),
        h(
          'div',
          { class: 'foot-links' },
          h('button', { class: 'foot-link', type: 'button', onclick: () => passwordModal.open() }, icon('key'), h('span', null, 'Ganti kata sandi')),
          h('button', { class: 'foot-link foot-link--exit', type: 'button', onclick: () => NS.session.logout() }, icon('logout'), h('span', null, 'Keluar'))
        ),
        hasReset
          ? h(
              'div',
              { class: 'foot-demo' },
              h('span', { class: 'foot-demo-label' }, 'Mode demo'),
              h('button', { class: 'foot-link--reset', type: 'button', onclick: resetDemo }, 'Reset data')
            )
          : null
      )
    );

    // Desktop topbar kontekstual
    const mainEl = document.getElementById('main');
    if (mainEl && mainEl.parentNode && !mainEl.parentNode.classList.contains('workspace')) {
      const liveSlot = h('div', { id: 'topbar-live-slot' });
      const desktopBar = h(
        'header',
        { class: 'app-topbar' },
        h(
          'div',
          { class: 'crumb' },
          h('span', null, 'SIM-KEMA'),
          h('span', { 'aria-hidden': 'true' }, '/'),
          h('strong', null, currentNav.label)
        ),
        h(
          'div',
          { class: 'topbar-right' },
          liveSlot,
          h('div', { class: 'date-chip' }, icon('calendar'), h('span', null, NS.ui.formatTanggal(todayIso())))
        )
      );

      const wrap = h('div', { class: 'workspace' });
      mainEl.parentNode.insertBefore(wrap, mainEl);
      wrap.append(desktopBar, mainEl);

      // Tampilkan chip sesi aktif di topbar bila ada kegiatan berlangsung
      NS.api.listKegiatan({ page: 1 }).then((res) => {
        const live = res.rows.find((k) => k.status === 'berlangsung');
        if (!live) return;
        const targetHref = user.role === 'admin'
          ? `admin-rekap.html?kegiatan=${live.id_kegiatan}`
          : `anggota-absen.html?id=${live.id_kegiatan}`;
        const label = user.role === 'admin'
          ? '1 sesi berlangsung'
          : (live.sudah_absen ? 'Sudah absen hari ini' : 'Sesi absensi aktif');
        liveSlot.append(
          h('a', { class: 'live-chip', href: targetHref }, icon('activity'), h('span', null, label))
        );
      }).catch(() => {});
    }

    const accountDlg = h(
      'dialog',
      { class: 'modal', id: 'modal-akun', 'aria-labelledby': 'akun-title' },
      h(
        'div',
        { class: 'modal-head' },
        h('h2', { id: 'akun-title' }, user.nama_lengkap),
        h('button', { class: 'modal-close', type: 'button', 'aria-label': 'Tutup', onclick: () => accountDlg.close() }, '×')
      ),
      h(
        'div',
        { class: 'modal-body' },
        h('p', { class: 'muted' }, `${ROLE_LABEL[user.role]} · ${user.username}`),
        h('p', { class: 'muted', style: 'margin-top:4px' }, user.email),
        h(
          'div',
          { style: 'display:flex;flex-direction:column;gap:8px;margin-top:18px' },
          h('button', { class: 'btn btn-ghost', type: 'button', onclick: () => { accountDlg.close(); passwordModal.open(); } }, icon('key'), 'Ganti kata sandi'),
          hasReset
            ? h('button', { class: 'btn btn-ghost', type: 'button', onclick: () => { accountDlg.close(); resetDemo(); } }, 'Reset data demo')
            : null,
          h('button', { class: 'btn btn-danger', type: 'button', onclick: () => NS.session.logout() }, icon('logout'), 'Keluar')
        )
      )
    );
    document.body.append(accountDlg);

    const topbar = h(
      'header',
      { class: 'topbar' },
      h('div', { class: 'topbar-brand' }, h('div', { class: 'brand-mark', 'aria-hidden': 'true' }, 'SK'), h('span', { class: 'brand-name' }, 'SIM-KEMA')),
      h('button', { class: 'btn btn-ghost btn-sm', type: 'button', onclick: () => accountDlg.showModal() }, 'Akun')
    );

    const tabbar = h('nav', { class: 'tabbar', 'aria-label': 'Menu utama' }, items.map((it) => navLink(it, true)));
    document.body.prepend(topbar);
    document.body.append(tabbar);

    if (mainEl) mainEl.classList.add('anim-enter');
  }

  NS.shell = { mount };
})();
