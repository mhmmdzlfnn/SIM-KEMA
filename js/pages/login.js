(function () {
  const NS = window.SimKema;
  const form = document.getElementById('login-form');
  const err = document.getElementById('login-error');
  const btn = form.querySelector('button[type=submit]');
  const togglePw = document.getElementById('toggle-pw');

  NS.api.me()
    .then((u) => {
      if (u) location.replace(NS.session.HOME[u.role]);
    })
    .catch(() => {});

  const themeBtn = document.getElementById('btn-theme');
  if (themeBtn) {
    const syncTheme = () => {
      const dark = NS.ui.getTheme() === 'dark';
      NS.ui.clear(themeBtn).append(NS.ui.icon(dark ? 'sun' : 'moon'));
      themeBtn.title = dark ? 'Mode terang' : 'Mode gelap';
    };
    syncTheme();
    themeBtn.addEventListener('click', () => {
      NS.ui.setTheme(NS.ui.getTheme() === 'dark' ? 'light' : 'dark');
      syncTheme();
    });
  }

  function renderEyeIcon(visible) {
    NS.ui.clear(togglePw).append(NS.ui.icon(visible ? 'eyeOff' : 'eye'));
    togglePw.setAttribute('aria-pressed', visible ? 'true' : 'false');
    togglePw.setAttribute('aria-label', visible ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi');
  }
  renderEyeIcon(false);

  togglePw.addEventListener('click', () => {
    const show = form.password.type === 'password';
    form.password.type = show ? 'text' : 'password';
    renderEyeIcon(show);
    form.password.focus();
  });

  function showError(msg) {
    err.textContent = msg;
    err.hidden = false;
    NS.ui.shake(err);
  }

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    err.hidden = true;

    const id = form.identifier.value.trim();
    const pw = form.password.value;
    if (!id || !pw) {
      showError('Isi nama pengguna atau email dan kata sandi.');
      return;
    }

    btn.disabled = true;
    btn.textContent = 'Memeriksa...';
    try {
      const user = await NS.api.login(id, pw);
      location.replace(NS.session.HOME[user.role]);
    } catch (ex) {
      showError(ex.message || 'Tidak bisa masuk. Coba lagi.');
      btn.disabled = false;
      btn.textContent = 'Masuk';
      form.password.focus();
      form.password.select();
    }
  });

  const resetBtn = document.getElementById('btn-reset-demo');
  if (typeof NS.api.resetDemo !== 'function') resetBtn.hidden = true;
  resetBtn.addEventListener('click', async () => {
    await NS.api.resetDemo();
    NS.ui.toast('Data demo dikembalikan ke contoh awal.');
  });

  document.querySelectorAll('[data-demo]').forEach((b) => {
    b.addEventListener('click', () => {
      const [id, pw] = b.dataset.demo.split('|');
      form.identifier.value = id;
      form.password.value = pw;
      err.hidden = true;
      form.password.focus();
    });
  });
})();
