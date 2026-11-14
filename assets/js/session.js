/* SimKema.session — penjaga halaman berdasarkan peran. Konten (<body hidden>) baru tampil setelah lolos. */
(function () {
  const NS = (window.SimKema = window.SimKema || {});
  const HOME = { admin: 'admin-dashboard.html', anggota: 'anggota-kegiatan.html' };
  const never = () => new Promise(() => {});

  async function guard(role) {
    let user = null;
    try { user = await NS.api.me(); } catch (e) { user = null; }
    if (!user) { location.replace('index.html'); return never(); }
    if (user.role !== role) { location.replace(HOME[user.role]); return never(); }
    document.body.hidden = false;
    return user;
  }
  async function logout() {
    try { await NS.api.logout(); } catch (e) { /* abaikan */ }
    location.replace('index.html');
  }
  NS.session = { guard, logout, HOME };
})();
