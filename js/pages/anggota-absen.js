(async function () {
  const NS = window.SimKema;
  const { h, icon, clear } = NS.ui;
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

  const backLink = () =>
    h(
      'p',
      { class: 'absen-back' },
      h('a', { class: 'btn btn-text', href: 'anggota-kegiatan.html' }, icon('arrowLeft'), h('span', null, 'Kembali ke daftar kegiatan'))
    );

  function stop() {
    if (timer) {
      clearInterval(timer);
      timer = null;
    }
  }

  function render(k) {
    stop();
    const btn = h('button', { class: 'btn btn-primary btn-lg', type: 'button' }, icon('checkCircle'), h('span', null, 'Catat Kehadiran Sekarang'));
    const note = h('div', { class: 'absen-note', role: 'status' });
    const countdown = h('div', { class: 'v', 'aria-live': 'off' });
    let factLabel = 'Sisa waktu absen';
    let progressWrap = null;
    let progressFill = null;
    let progressPctEl = null;

    if (k.sudah_absen) {
      note.classList.add('is-ok');
      note.append(icon('check', 'check-draw'), h('span', null, `Kehadiran tercatat pada pukul ${NS.ui.formatJam(k.waktu_absensi)} WIB.`));
      btn.disabled = true;
      btn.classList.add('is-done');
      clear(btn).append(icon('checkCircle', 'check-draw'), h('span', null, 'Kehadiran sudah tercatat'));
      factLabel = 'Status';
      countdown.textContent = 'Hadir';
    } else if (k.status === 'selesai') {
      note.classList.add('is-warn');
      note.append(icon('clock'), h('span', null, 'Periode absensi untuk kegiatan ini sudah ditutup.'));
      btn.disabled = true;
      clear(btn).append(h('span', null, 'Absensi ditutup'));
      factLabel = 'Status';
      countdown.textContent = 'Selesai';
    } else if (k.status === 'akan_datang') {
      note.append(icon('clock'), h('span', null, `Absensi dibuka pukul ${NS.ui.formatWaktu(k.waktu_mulai)} WIB. Tombol aktif otomatis saat sesi dimulai.`));
      btn.disabled = true;
      clear(btn).append(h('span', null, 'Belum dibuka'));
      factLabel = 'Dibuka dalam';
    } else {
      note.append(icon('clock'), h('span', null, `Sesi absensi aktif sampai pukul ${NS.ui.formatWaktu(k.waktu_selesai)} WIB.`));
      progressFill = h('div', { class: 'progress-fill' });
      progressPctEl = h('span', { class: 'num' }, '');
      progressWrap = h(
        'div',
        { class: 'absen-progress' },
        h('div', { class: 'absen-progress-label' }, h('span', null, 'Progres waktu sesi'), progressPctEl),
        h('div', { class: 'progress' }, progressFill)
      );
    }

    if (!k.sudah_absen && k.status !== 'selesai') {
      const startAt = at(k, k.waktu_mulai);
      const endAt = at(k, k.waktu_selesai);
      const target = k.status === 'akan_datang' ? startAt : endAt;
      const totalSpan = Math.max(1, endAt - startAt);
      const offset = k.waktu_server ? new Date(k.waktu_server.replace(' ', 'T')) - Date.now() : 0;

      const tick = () => {
        const nowServer = Date.now() + offset;
        const left = target - nowServer;
        if (left <= 0) {
          stop();
          const wait = Date.now() - lastBoundary < 4000 ? 4000 : 600;
          lastBoundary = Date.now();
          setTimeout(() => refresh(), wait);
          return;
        }
        countdown.textContent = clock(left);
        if (progressFill) {
          const pct = Math.max(0, Math.min(100, Math.round(((nowServer - startAt) / totalSpan) * 100)));
          progressFill.style.width = `${pct}%`;
          progressPctEl.textContent = `${pct}%`;
        }
      };
      tick();
      timer = setInterval(tick, 1000);
    }

    btn.addEventListener('click', async () => {
      if (busy || btn.disabled) return;
      busy = true;
      btn.disabled = true;
      clear(btn).append(h('span', null, 'Mencatat kehadiran...'));
      try {
        await NS.api.absen(k.id_kegiatan);
        NS.ui.toast('Kehadiran Anda berhasil tercatat.');
      } catch (err) {
        if (err && err.code === 'sudah_absen') NS.ui.toast('Kehadiran Anda sudah tercatat.');
        else NS.ui.apiError(err);
      } finally {
        busy = false;
        refresh();
      }
    });

    clear(isi).append(
      h(
        'div',
        { class: 'absen anim-enter' },
        h(
          'section',
          { class: 'panel absen-card' },
          NS.ui.statusBadge(k.sudah_absen ? 'hadir' : k.status),
          h('h2', { class: 'title' }, k.nama_kegiatan),
          h('p', { class: 'when' }, NS.ui.formatTanggalPanjang(k.tanggal)),
          k.deskripsi ? h('p', { class: 'desc' }, k.deskripsi) : null,
          h(
            'div',
            { class: 'absen-facts' },
            h('div', null, h('div', { class: 'k' }, 'Periode absen'), h('div', { class: 'v' }, NS.ui.periode(k))),
            h('div', null, h('div', { class: 'k' }, factLabel), countdown)
          ),
          progressWrap,
          note,
          btn
        ),
        backLink()
      )
    );
  }

  async function refresh(id) {
    const kid = id || Number(new URLSearchParams(location.search).get('id'));
    try {
      render(await NS.api.getKegiatan(kid));
    } catch (err) {
      NS.ui.errorState(isi, err, () => refresh(kid));
    }
  }

  async function init() {
    NS.ui.skeleton(isi, 4);
    const id = Number(new URLSearchParams(location.search).get('id'));
    if (id) {
      try {
        render(await NS.api.getKegiatan(id));
      } catch (err) {
        notFound(err);
      }
      return;
    }

    try {
      const { rows } = await NS.api.listKegiatan({ page: 1 });
      const live = rows.filter((k) => k.status === 'berlangsung');
      const pick = live.find((k) => !k.sudah_absen) || live[0];
      if (!pick) {
        NS.ui.done(isi);
        NS.ui.empty(isi, {
          icon: 'clock',
          title: 'Tidak ada kegiatan yang sedang berlangsung',
          text: 'Absensi hanya terbuka selama kegiatan berlangsung. Lihat jadwal berikutnya di daftar kegiatan.',
          action: h(
            'div',
            { style: 'display:flex;gap:10px;justify-content:center;flex-wrap:wrap;margin-top:16px' },
            h('a', { class: 'btn btn-primary', style: 'margin-top:0', href: 'anggota-kegiatan.html' }, 'Lihat daftar kegiatan'),
            typeof NS.api.resetDemo === 'function'
              ? h(
                  'button',
                  {
                    class: 'btn btn-ghost',
                    style: 'margin-top:0',
                    type: 'button',
                    onclick: async () => {
                      await NS.api.resetDemo();
                      history.replaceState(null, '', 'anggota-absen.html');
                      init();
                    },
                  },
                  'Buat ulang data demo'
                )
              : null
          ),
        });
        return;
      }
      history.replaceState(null, '', `?id=${pick.id_kegiatan}`);
      render(pick);
    } catch (err) {
      NS.ui.errorState(isi, err, init);
    }
  }

  function notFound(err) {
    NS.ui.done(isi);
    if (err && err.code === 'tidak_ditemukan') {
      NS.ui.empty(isi, {
        icon: 'alert',
        title: 'Kegiatan tidak ditemukan',
        text: 'Kegiatan ini mungkin sudah dihapus oleh pengurus.',
        action: h('a', { class: 'btn btn-primary', href: 'anggota-kegiatan.html' }, 'Lihat daftar kegiatan'),
      });
    } else {
      NS.ui.errorState(isi, err, init);
    }
  }

  init();
})();
