(async function () {
  const NS = window.SimKema;
  const { h, clear } = NS.ui;
  const user = await NS.session.guard('anggota');
  NS.shell.mount({ user, active: 'absen' });

  const isi = document.getElementById('isi');
  let timer = null;
  let busy = false;
  let lastBoundary = 0;

  const at = (k, hhmm) => new Date(`${k.tanggal}T${hhmm}:00`);
  const clock = (ms) => {
    const s = Math.max(0, Math.floor(ms / 1000));
    const p = (n) => String(n).padStart(2, '0');
    return `${p(Math.floor(s / 3600))}:${p(Math.floor((s % 3600) / 60))}:${p(s % 60)}`;
  };
  const backLink = () => h('p', { class: 'absen-back' }, h('a', { href: 'anggota-kegiatan.html' }, 'Kembali ke daftar kegiatan'));

  function stop() { if (timer) { clearInterval(timer); timer = null; } }

  function render(k) {
    stop();
    const btn = h('button', { class: 'btn btn-primary btn-lg', type: 'button' }, 'Absen Sekarang');
    const note = h('div', { class: 'absen-note', role: 'status' });
    const countdown = h('div', { class: 'v', 'aria-live': 'off' });
    let factLabel = 'Sisa waktu absen';

    if (k.sudah_absen) {
      note.classList.add('is-ok');
      note.textContent = `Anda sudah hadir pada kegiatan ini, tercatat pukul ${NS.ui.formatJam(k.waktu_absensi)}.`;
      btn.disabled = true; btn.classList.add('is-done'); btn.textContent = 'Sudah hadir';
      factLabel = 'Status'; countdown.textContent = 'Hadir';
    } else if (k.status === 'selesai') {
      note.classList.add('is-warn');
      note.textContent = 'Absensi untuk kegiatan ini sudah ditutup.';
      btn.disabled = true; btn.textContent = 'Absensi ditutup';
      factLabel = 'Status'; countdown.textContent = 'Selesai';
    } else if (k.status === 'akan_datang') {
      note.textContent = `Absensi dibuka pukul ${NS.ui.formatWaktu(k.waktu_mulai)}. Tombol aktif otomatis saat kegiatan dimulai.`;
      btn.disabled = true; btn.textContent = 'Belum dibuka';
      factLabel = 'Dibuka dalam';
    } else {
      note.textContent = `Absensi ditutup pukul ${NS.ui.formatWaktu(k.waktu_selesai)}.`;
    }

    if (!k.sudah_absen && k.status !== 'selesai') {
      const target = k.status === 'akan_datang' ? at(k, k.waktu_mulai) : at(k, k.waktu_selesai);
      // Hitung mundur dari jam SERVER (waktu_server), bukan jam perangkat; selisih zona/jam perangkat saling meniadakan.
      const offset = k.waktu_server ? new Date(k.waktu_server.replace(' ', 'T')) - Date.now() : 0;
      const tick = () => {
        const left = target - (Date.now() + offset);
        if (left <= 0) {
          stop();
          // Muat ulang status dari server; jika baru saja memuat ulang di batas ini, beri jeda agar tidak membanjiri server.
          const wait = Date.now() - lastBoundary < 4000 ? 4000 : 600;
          lastBoundary = Date.now();
          setTimeout(() => refresh(), wait);
          return;
        }
        countdown.textContent = clock(left);
      };
      tick();
      timer = setInterval(tick, 1000);
    }

    btn.addEventListener('click', async () => {
      if (busy || btn.disabled) return;
      busy = true; btn.disabled = true; btn.textContent = 'Mencatat…';
      try {
        await NS.api.absen(k.id_kegiatan);
        NS.ui.toast('Kehadiran Anda tercatat.');
      } catch (err) {
        // "sudah absen" = kehadiran memang tercatat (dua tab / ulang kirim): bukan galat bagi anggota.
        if (err && err.code === 'sudah_absen') NS.ui.toast('Kehadiran Anda sudah tercatat.');
        else NS.ui.apiError(err);
      } finally {
        busy = false;
        refresh();
      }
    });

    clear(isi).append(h('div', { class: 'absen' },
      h('section', { class: 'panel absen-card' },
        NS.ui.statusBadge(k.sudah_absen ? 'hadir' : k.status),
        h('h2', { class: 'title' }, k.nama_kegiatan),
        h('p', { class: 'when' }, NS.ui.formatTanggalPanjang(k.tanggal)),
        k.deskripsi ? h('p', { class: 'desc' }, k.deskripsi) : null,
        h('div', { class: 'absen-facts' },
          h('div', null, h('div', { class: 'k' }, 'Periode absen'), h('div', { class: 'v' }, NS.ui.periode(k))),
          h('div', null, h('div', { class: 'k' }, factLabel), countdown)),
        note,
        btn),
      backLink()));
  }

  async function refresh(id) {
    const kid = id || Number(new URLSearchParams(location.search).get('id'));
    try { render(await NS.api.getKegiatan(kid)); } catch (err) { NS.ui.errorState(isi, err, () => refresh(kid)); }
  }

  async function init() {
    NS.ui.skeleton(isi, 4);
    const id = Number(new URLSearchParams(location.search).get('id'));
    if (id) { try { render(await NS.api.getKegiatan(id)); } catch (err) { notFound(err); } return; }
    try {
      const { rows } = await NS.api.listKegiatan({ page: 1 });
      const live = rows.filter((k) => k.status === 'berlangsung');
      const pick = live.find((k) => !k.sudah_absen) || live[0];
      if (!pick) {
        NS.ui.done(isi);
        NS.ui.empty(isi, { title: 'Tidak ada kegiatan yang sedang berlangsung', text: 'Absensi hanya bisa dilakukan selama kegiatan berlangsung. Lihat jadwal kegiatan berikutnya.',
          action: h('div', { style: 'display:flex;gap:12px;justify-content:center;flex-wrap:wrap' },
            h('a', { class: 'btn btn-primary', href: 'anggota-kegiatan.html' }, 'Lihat daftar kegiatan'),
            // Hanya mode tiruan
            typeof NS.api.resetDemo === 'function'
              ? h('button', { class: 'btn btn-ghost', type: 'button', onclick: async () => { await NS.api.resetDemo(); history.replaceState(null, '', 'anggota-absen.html'); init(); } }, 'Buat ulang data demo')
              : null) });
        return;
      }
      history.replaceState(null, '', `?id=${pick.id_kegiatan}`);
      render(pick);
    } catch (err) { NS.ui.errorState(isi, err, init); }
  }
  function notFound(err) {
    NS.ui.done(isi);
    if (err && err.code === 'tidak_ditemukan') {
      NS.ui.empty(isi, { title: 'Kegiatan tidak ditemukan', text: 'Kegiatan ini mungkin sudah dihapus pengurus.', action: h('a', { class: 'btn btn-primary', href: 'anggota-kegiatan.html' }, 'Lihat daftar kegiatan') });
    } else NS.ui.errorState(isi, err, init);
  }
  init();
})();
