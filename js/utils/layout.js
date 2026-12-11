(function () {
  const NS = (window.SimKema = window.SimKema || {});

  const NAV = {
    admin: [
      { key: 'dashboard', href: 'admin-dashboard.html', label: 'Dashboard', icon: 'dashboard' },
      { key: 'anggota', href: 'admin-anggota.html', label: 'Kelola Anggota', icon: 'users' },
      { key: 'kegiatan', href: 'admin-kegiatan.html', label: 'Kelola Kegiatan', icon: 'calendar' },
      { key: 'rekap', href: 'admin-rekap.html', label: 'Rekapitulasi', icon: 'clipboard' },
    ],
    anggota: [
      { key: 'kegiatan', href: 'anggota-kegiatan.html', label: 'Daftar Kegiatan', icon: 'calendar' },
      { key: 'absen', href: 'anggota-absen.html', label: 'Absensi', icon: 'checkCircle' },
      { key: 'riwayat', href: 'anggota-riwayat.html', label: 'Riwayat', icon: 'history' },
    ],
  };

  const ROLE_LABEL = { admin: 'Pengurus', anggota: 'Anggota' };
  const COLLAPSE_KEY = 'simkema.sidebar';

  function mount(o) {
    const { h, icon, avatar, clear } = NS.ui;
    const user = o.user;
    const items = NAV[user.role];
    const currentNav = items.find((it) => it.key === o.active) || items[0];
    const appEl = document.querySelector('.app');

    // Pulihkan status sidebar mini di desktop
    try {
      if (window.innerWidth > 860 && localStorage.getItem(COLLAPSE_KEY) === 'mini') {
        appEl.classList.add('is-collapsed');
      }
    } catch (e) {}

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
        message: 'Semua data dikembalikan ke contoh awal dengan jadwal hari ini. Perubahan lokal akan terhapus.',
        confirmLabel: 'Reset data',
      });
      if (!ok) return;
      await NS.api.resetDemo();
      location.reload();
    };

    const hasReset = typeof NS.api.resetDemo === 'function';

    // Drawer backdrop untuk mobile
    const backdrop = h('div', { class: 'drawer-backdrop', hidden: true });
    function closeDrawer() {
      appEl.classList.remove('is-drawer-open');
      backdrop.hidden = true;
    }
    backdrop.addEventListener('click', closeDrawer);
    document.body.append(backdrop);

    // Sidebar gelap
    const side = document.getElementById('shell-nav');
    clear(side);
    side.append(
      h(
        'div',
        { class: 'brand' },
        h('div', { class: 'brand-mark', 'aria-hidden': 'true' }, 'SK'),
        h('div', { class: 'brand-text' }, h('div', { class: 'brand-name' }, 'SIM-KEMA'), h('div', { class: 'brand-sub' }, 'Telkom Univ. Jakarta'))
      ),
      h('div', { class: 'nav-section' }, 'Menu Utama'),
      h(
        'nav',
        { class: 'nav', 'aria-label': 'Menu utama' },
        items.map((it) =>
          h(
            'a',
            { href: it.href, title: it.label, 'aria-current': it.key === o.active ? 'page' : null, onclick: closeDrawer },
            icon(it.icon),
            h('span', null, it.label)
          )
        )
      ),
      h(
        'div',
        { class: 'sidebar-foot' },
        hasReset
          ? h('div', { class: 'sidebar-demo' }, h('span', null, 'Mode demo'), h('button', { type: 'button', onclick: resetDemo }, 'Reset'))
          : null,
        h(
          'div',
          { class: 'foot-links' },
          h('button', { class: 'foot-link', type: 'button', title: 'Ganti kata sandi', onclick: () => { closeDrawer(); passwordModal.open(); } }, icon('key'), h('span', null, 'Ganti kata sandi')),
          h('button', { class: 'foot-link foot-link--exit', type: 'button', title: 'Keluar', onclick: () => NS.session.logout() }, icon('logout'), h('span', null, 'Keluar'))
        )
      )
    );

    // Command Palette (Ctrl+K)
    const cmdInput = h('input', { class: 'cmd-input', type: 'search', placeholder: 'Cari halaman atau aksi cepat...', 'aria-label': 'Cari navigasi' });
    const cmdList = h('div', { class: 'cmd-list' });
    const cmdDlg = h(
      'dialog',
      { class: 'modal cmd-modal', id: 'modal-cmd', 'aria-label': 'Navigasi cepat' },
      h('div', { class: 'cmd-input-wrap' }, icon('search'), cmdInput, h('span', { class: 'cmd-kbd' }, 'ESC')),
      cmdList
    );
    document.body.append(cmdDlg);

    const actions = [
      ...items.map((it) => ({ label: it.label, icon: it.icon, run: () => { location.href = it.href; } })),
      { label: 'Ganti tema terang / gelap', icon: 'moon', run: () => toggleTheme() },
      { label: 'Ganti kata sandi', icon: 'key', run: () => passwordModal.open() },
      ...(hasReset ? [{ label: 'Reset data demo', icon: 'history', run: () => resetDemo() }] : []),
      { label: 'Keluar dari akun', icon: 'logout', run: () => NS.session.logout() },
    ];

    function renderCmd(q) {
      const term = String(q || '').trim().toLowerCase();
      const matched = actions.filter((a) => !term || a.label.toLowerCase().includes(term));
      clear(cmdList);
      if (!matched.length) {
        cmdList.append(h('div', { class: 'cmd-empty' }, 'Tidak ada menu yang cocok.'));
        return;
      }
      matched.forEach((a) => {
        cmdList.append(
          h(
            'button',
            {
              class: 'cmd-item',
              type: 'button',
              onclick: () => {
                cmdDlg.close();
                a.run();
              },
            },
            h('span', { class: 'cmd-item-left' }, icon(a.icon), h('span', null, a.label)),
            icon('arrowRight')
          )
        );
      });
    }

    function openCmd() {
      cmdInput.value = '';
      renderCmd('');
      cmdDlg.showModal();
      cmdInput.focus();
    }
    cmdInput.addEventListener('input', () => renderCmd(cmdInput.value));
    cmdDlg.addEventListener('click', (e) => { if (e.target === cmdDlg) cmdDlg.close(); });

    document.addEventListener('keydown', (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        if (cmdDlg.open) cmdDlg.close();
        else openCmd();
      }
    });

    // Tombol toggle tema terang/gelap
    const themeBtn = h('button', { class: 'icon-btn', type: 'button', 'aria-label': 'Ganti tema' });
    function syncThemeIcon() {
      const dark = NS.ui.getTheme() === 'dark';
      clear(themeBtn).append(icon(dark ? 'sun' : 'moon'));
      themeBtn.title = dark ? 'Mode terang' : 'Mode gelap';
    }
    function toggleTheme() {
      NS.ui.setTheme(NS.ui.getTheme() === 'dark' ? 'light' : 'dark');
      syncThemeIcon();
    }
    syncThemeIcon();
    themeBtn.addEventListener('click', toggleTheme);

    // Dropdown profil di topbar
    const dropMenu = h(
      'div',
      { class: 'user-dropdown', hidden: true },
      h('div', { class: 'user-dropdown-head' }, h('strong', null, user.nama_lengkap), h('span', null, user.email)),
      h('button', { class: 'drop-item', type: 'button', onclick: () => { dropMenu.hidden = true; passwordModal.open(); } }, icon('key'), 'Ganti kata sandi'),
      hasReset
        ? h('button', { class: 'drop-item', type: 'button', onclick: () => { dropMenu.hidden = true; resetDemo(); } }, icon('history'), 'Reset data demo')
        : null,
      h('button', { class: 'drop-item drop-item--danger', type: 'button', onclick: () => NS.session.logout() }, icon('logout'), 'Keluar')
    );

    const userPill = h(
      'button',
      { class: 'user-pill', type: 'button', 'aria-expanded': 'false' },
      avatar(user.nama_lengkap, true),
      h('div', { class: 'user-pill-info' }, h('div', { class: 'user-pill-name' }, user.nama_lengkap), h('div', { class: 'user-pill-role' }, ROLE_LABEL[user.role]))
    );
    userPill.addEventListener('click', (e) => {
      e.stopPropagation();
      const open = dropMenu.hidden;
      dropMenu.hidden = !open;
      userPill.setAttribute('aria-expanded', open ? 'true' : 'false');
    });
    document.addEventListener('click', () => {
      if (!dropMenu.hidden) {
        dropMenu.hidden = true;
        userPill.setAttribute('aria-expanded', 'false');
      }
    });

    // Tombol toggle sidebar (collapse di desktop, slide drawer di mobile)
    const menuBtn = h(
      'button',
      {
        class: 'icon-btn',
        type: 'button',
        'aria-label': 'Buka atau tutup sidebar',
        title: 'Toggle sidebar',
        onclick: () => {
          if (window.innerWidth <= 860) {
            const willOpen = !appEl.classList.contains('is-drawer-open');
            appEl.classList.toggle('is-drawer-open', willOpen);
            backdrop.hidden = !willOpen;
          } else {
            const mini = appEl.classList.toggle('is-collapsed');
            try { localStorage.setItem(COLLAPSE_KEY, mini ? 'mini' : 'full'); } catch (e) {}
          }
        },
      },
      icon('menu')
    );

    // Topbar penuh + wrap main ke .workspace
    const mainEl = document.getElementById('main');
    if (mainEl && mainEl.parentNode && !mainEl.parentNode.classList.contains('workspace')) {
      const liveSlot = h('div', { id: 'topbar-live-slot' });
      const topbar = h(
        'header',
        { class: 'app-topbar' },
        h(
          'div',
          { class: 'topbar-left' },
          menuBtn,
          h('button', { class: 'cmd-trigger', type: 'button', onclick: openCmd }, icon('search'), h('span', null, 'Navigasi cepat...'), h('span', { class: 'cmd-kbd' }, 'Ctrl K'))
        ),
        h(
          'div',
          { class: 'topbar-right' },
          liveSlot,
          themeBtn,
          h('div', { class: 'user-menu-wrap' }, userPill, dropMenu)
        )
      );

      const wrap = h('div', { class: 'workspace' });
      mainEl.parentNode.insertBefore(wrap, mainEl);
      wrap.append(topbar, mainEl);

      NS.api.listKegiatan({ page: 1 }).then((res) => {
        const live = res.rows.find((k) => k.status === 'berlangsung');
        if (!live) return;
        const targetHref = user.role === 'admin'
          ? `admin-rekap.html?kegiatan=${live.id_kegiatan}`
          : `anggota-absen.html?id=${live.id_kegiatan}`;
        const label = user.role === 'admin'
          ? '1 sesi aktif'
          : (live.sudah_absen ? 'Sudah absen' : 'Absen terbuka');
        liveSlot.append(h('a', { class: 'live-chip', href: targetHref }, icon('activity'), h('span', null, label)));
      }).catch(() => {});

      // Tambahkan kotak ikon ke .page-head secara konsisten
      const head = mainEl.querySelector('.page-head');
      if (head && !head.querySelector('.page-head-icon')) {
        const firstDiv = head.querySelector(':scope > div:first-child');
        if (firstDiv) {
          const leftWrap = h('div', { class: 'page-head-left' }, h('div', { class: 'page-head-icon' }, icon(currentNav.icon)));
          head.insertBefore(leftWrap, firstDiv);
          leftWrap.append(firstDiv);
        }
      }
    }

    if (mainEl) mainEl.classList.add('anim-enter');
  }

  NS.shell = { mount };
})();
