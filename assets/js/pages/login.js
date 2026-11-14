(function () {
  const NS = window.SimKema;
  const form = document.getElementById('login-form');
  const err = document.getElementById('login-error');
  const btn = form.querySelector('button[type=submit]');

  // Sudah masuk? langsung ke beranda perannya.
  NS.api.me().then((u) => { if (u) location.replace(NS.session.HOME[u.role]); }).catch(() => {});

  function showError(msg) { err.textContent = msg; err.hidden = false; }

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    err.hidden = true;
    const id = form.identifier.value.trim();
    const pw = form.password.value;
    if (!id || !pw) { showError('Isi nama pengguna atau email dan kata sandi.'); return; }
    btn.disabled = true;
    btn.textContent = 'Memeriksa…';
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

  // Hanya mode tiruan: kembalikan data contoh (jadwal dibuat relatif terhadap sekarang).
  const resetBtn = document.getElementById('btn-reset-demo');
  if (typeof NS.api.resetDemo !== 'function') resetBtn.hidden = true;
  resetBtn.addEventListener('click', async () => {
    await NS.api.resetDemo();
    NS.ui.toast('Data demo dikembalikan ke contoh awal.');
  });

  // Hanya mode tiruan: isi otomatis akun demo.
  document.querySelectorAll('[data-demo]').forEach((b) => b.addEventListener('click', () => {
    const [id, pw] = b.dataset.demo.split('|');
    form.identifier.value = id;
    form.password.value = pw;
    form.password.focus();
  }));
})();
