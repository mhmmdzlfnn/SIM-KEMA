(function () {
  const NS = (window.SimKema = window.SimKema || {});

  const BULAN = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
  const BULAN_PANJANG = [
    'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
    'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember',
  ];
  const HARI = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
  const STATUS_LABEL = {
    akan_datang: 'Akan datang',
    berlangsung: 'Berlangsung',
    selesai: 'Selesai',
    hadir: 'Hadir',
    belum: 'Belum hadir',
  };

  const ICON_PATHS = {
    dashboard: ['M3 10.5L12 3l9 7.5V20a1 1 0 0 1-1 1h-5.5v-6.5h-5V21H4a1 1 0 0 1-1-1v-9.5z'],
    users: ['M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2', 'M9 3a4 4 0 1 0 0 8 4 4 0 0 0 0-8z', 'M22 21v-2a4 4 0 0 0-3-3.87', 'M16 3.13a4 4 0 0 1 0 7.75'],
    calendar: ['M3 6a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6z', 'M16 2v4', 'M8 2v4', 'M3 10h18'],
    clipboard: ['M9 5H7a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2h-2', 'M9 3h6a1 1 0 0 1 1 1v2a1 1 0 0 1-1 1H9a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1z', 'M9 12h6', 'M9 16h4'],
    check: ['M5 13l4 4L19 7'],
    checkCircle: ['M22 11.08V12a10 10 0 1 1-5.93-9.14', 'M22 4L12 14.01l-3-3'],
    clock: ['M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20z', 'M12 6v6l4 2'],
    history: ['M3 12a9 9 0 1 0 3-6.7L3 8', 'M3 3v5h5', 'M12 7v5l3 2'],
    plus: ['M12 5v14', 'M5 12h14'],
    search: ['M11 3a8 8 0 1 0 0 16 8 8 0 0 0 0-16z', 'M21 21l-4.35-4.35'],
    download: ['M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4', 'M7 10l5 5 5-5', 'M12 15V3'],
    key: ['M21 2l-2 2m-7.61 7.61a5.5 5.5 0 1 1-7.778 7.778 5.5 5.5 0 0 1 7.777-7.777zm0 0L15.5 7.5m0 0l3 3L22 7l-3-3m-3.5 3.5L19 4'],
    logout: ['M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4', 'M16 17l5-5-5-5', 'M21 12H9'],
    arrowRight: ['M5 12h14', 'M13 6l6 6-6 6'],
    arrowLeft: ['M19 12H5', 'M11 18l-6-6 6-6'],
    alert: ['M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20z', 'M12 8v4', 'M12 16h.01'],
    eye: ['M1 12s4-7 11-7 11 7 11 7-4 7-11 7-11-7-11-7z', 'M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z'],
    eyeOff: ['M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94', 'M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19', 'M1 1l22 22'],
    inbox: ['M22 12h-6l-2 3h-4l-2-3H2', 'M5.45 5.11L2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z'],
    activity: ['M22 12h-4l-3 9L9 3l-3 9H2'],
    printer: ['M6 9V2h12v7', 'M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2', 'M6 14h12v8H6z'],
    info: ['M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20z', 'M12 16v-4', 'M12 8h.01'],
    menu: ['M3 6h18', 'M3 12h18', 'M3 18h18'],
    sun: ['M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8z', 'M12 2v2', 'M12 20v2', 'M4.93 4.93l1.41 1.41', 'M17.66 17.66l1.41 1.41', 'M2 12h2', 'M20 12h2', 'M4.93 19.07l1.41-1.41', 'M17.66 6.34l1.41-1.41'],
    moon: ['M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z'],
  };

  function icon(name, className) {
    const svgNS = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(svgNS, 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('width', '18');
    svg.setAttribute('height', '18');
    svg.setAttribute('fill', 'none');
    svg.setAttribute('stroke', 'currentColor');
    svg.setAttribute('stroke-width', '1.85');
    svg.setAttribute('stroke-linecap', 'round');
    svg.setAttribute('stroke-linejoin', 'round');
    svg.setAttribute('aria-hidden', 'true');
    if (className) svg.setAttribute('class', className);

    const paths = ICON_PATHS[name] || ICON_PATHS.inbox;
    paths.forEach((d) => {
      const p = document.createElementNS(svgNS, 'path');
      p.setAttribute('d', d);
      svg.appendChild(p);
    });
    return svg;
  }

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
    }[c]));
  }

  function append(el, children) {
    for (const c of children.flat(Infinity)) {
      if (c == null || c === false) continue;
      el.append(c.nodeType ? c : document.createTextNode(String(c)));
    }
  }

  function h(tag, attrs, ...children) {
    const el = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs || {})) {
      if (v == null || v === false) continue;
      if (k === 'class') el.className = v;
      else if (k === 'dataset') Object.assign(el.dataset, v);
      else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2), v);
      else if (v === true) el.setAttribute(k, '');
      else el.setAttribute(k, v);
    }
    append(el, children);
    return el;
  }

  function clear(el) {
    while (el.firstChild) el.removeChild(el.firstChild);
    return el;
  }

  function parseTanggal(iso) {
    const [y, m, d] = String(iso).split('-').map(Number);
    return new Date(y, m - 1, d);
  }

  const formatWaktu = (hhmm) => String(hhmm).replace(':', '.');

  function formatTanggal(iso) {
    const d = parseTanggal(iso);
    return `${HARI[d.getDay()].slice(0, 3)}, ${d.getDate()} ${BULAN[d.getMonth()]} ${d.getFullYear()}`;
  }

  function formatTanggalPanjang(iso) {
    const d = parseTanggal(iso);
    return `${HARI[d.getDay()]}, ${d.getDate()} ${BULAN_PANJANG[d.getMonth()]} ${d.getFullYear()}`;
  }

  function formatCap(cap) {
    const [tgl, jam] = String(cap).split(' ');
    const d = parseTanggal(tgl);
    return `${d.getDate()} ${BULAN[d.getMonth()]} ${d.getFullYear()}, ${formatWaktu(jam.slice(0, 5))}`;
  }

  const formatJam = (cap) => formatWaktu(String(cap).split(' ')[1].slice(0, 5));
  const formatPersen = (x) => (x == null ? '-' : `${Math.round(x * 100)}%`);
  const periode = (k) => `${formatWaktu(k.waktu_mulai)} - ${formatWaktu(k.waktu_selesai)}`;

  function initials(nama) {
    const parts = String(nama || '?').trim().split(/\s+/).filter(Boolean);
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  }

  function toneIndex(str) {
    let hash = 0;
    const s = String(str || '');
    for (let i = 0; i < s.length; i++) {
      hash = (hash * 31 + s.charCodeAt(i)) % 997;
    }
    return hash % 6;
  }

  function avatar(nama, small) {
    const cls = `avatar${small ? ' avatar--sm' : ''} avatar--t${toneIndex(nama)}`;
    return h('span', { class: cls, 'aria-hidden': 'true' }, initials(nama));
  }

  function statusBadge(status) {
    return h('span', { class: `badge badge--${status}` }, STATUS_LABEL[status] || status);
  }

  function animateNumber(el, target, opts) {
    const suffix = (opts && opts.suffix) || '';
    const reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduce || !Number.isFinite(target)) {
      el.textContent = `${target}${suffix}`;
      return;
    }
    const duration = (opts && opts.duration) || 440;
    const start = performance.now();
    function frame(now) {
      const p = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - p, 3);
      el.textContent = `${Math.round(target * eased)}${suffix}`;
      if (p < 1) requestAnimationFrame(frame);
    }
    el.textContent = `0${suffix}`;
    requestAnimationFrame(frame);
  }

  function animateBar(fillEl, pct) {
    const clamped = Math.max(0, Math.min(100, Math.round(pct || 0)));
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        fillEl.style.width = `${clamped}%`;
      });
    });
  }

  function shake(el) {
    if (!el) return;
    el.classList.remove('is-shaking');
    void el.offsetWidth;
    el.classList.add('is-shaking');
    el.addEventListener('animationend', () => el.classList.remove('is-shaking'), { once: true });
  }

  function toast(message, type) {
    let box = document.getElementById('toasts');
    if (!box) {
      box = h('div', { id: 'toasts', class: 'toasts', 'aria-live': 'polite' });
      document.body.append(box);
    }
    const isErr = type === 'error';
    const t = h(
      'div',
      { class: `toast${isErr ? ' toast--error' : ''}`, role: isErr ? 'alert' : 'status' },
      icon(isErr ? 'alert' : 'checkCircle'),
      h('span', null, message)
    );
    box.append(t);

    const ttl = isErr ? 5500 : 3400;
    setTimeout(() => {
      t.classList.add('is-leaving');
      setTimeout(() => t.remove(), 240);
    }, ttl);
  }

  function sessionExpired(err) {
    if (err && err.code === 'tidak_login') {
      location.replace('index.html');
      return true;
    }
    return false;
  }

  const apiError = (err) => {
    if (!sessionExpired(err)) {
      toast((err && err.message) || 'Terjadi kesalahan. Coba lagi.', 'error');
    }
  };

  function empty(el, o) {
    clear(el).append(
      h(
        'div',
        { class: 'empty' },
        h('div', { class: 'empty-icon' }, icon(o.icon || 'inbox')),
        h('h3', null, o.title),
        o.text ? h('p', null, o.text) : null,
        o.action || null
      )
    );
  }

  function skeleton(el, rows) {
    clear(el);
    el.setAttribute('aria-busy', 'true');
    const s = h('div', { class: 'skeleton', 'aria-hidden': 'true' });
    for (let i = 0; i < (rows || 5); i++) s.append(h('div', { class: 'bar' }));
    el.append(s);
  }

  function done(el) {
    el.removeAttribute('aria-busy');
  }

  function errorState(el, err, retry) {
    done(el);
    if (sessionExpired(err)) return;
    empty(el, {
      icon: 'alert',
      title: 'Data belum bisa dimuat',
      text: (err && err.message) || 'Terjadi kesalahan.',
      action: retry ? h('button', { class: 'btn btn-ghost', type: 'button', onclick: retry }, 'Coba lagi') : null,
    });
  }

  function pager(container, info, onPage) {
    clear(container);
    if (!info.total) return;
    const awal = (info.page - 1) * 20 + 1;
    const akhir = Math.min(info.total, awal + info.rows.length - 1);
    const teks = info.pages > 1
      ? `Menampilkan ${awal}-${akhir} dari ${info.total} (halaman ${info.page} dari ${info.pages})`
      : `${info.total} data`;

    container.append(
      h('span', { class: 'num' }, teks),
      info.pages > 1
        ? h(
            'div',
            { class: 'pager-btns' },
            h('button', { class: 'btn btn-ghost btn-sm', type: 'button', disabled: info.page <= 1 ? true : null, onclick: () => onPage(info.page - 1) }, 'Sebelumnya'),
            h('button', { class: 'btn btn-ghost btn-sm', type: 'button', disabled: info.page >= info.pages ? true : null, onclick: () => onPage(info.page + 1) }, 'Berikutnya')
          )
        : null
    );
  }

  function debounce(fn, ms) {
    let t;
    return function (...args) {
      clearTimeout(t);
      t = setTimeout(() => fn.apply(this, args), ms);
    };
  }

  function setFieldErrors(form, fields) {
    let first = null;
    for (const [name, msg] of Object.entries(fields || {})) {
      const wrap = form.querySelector(`.field[data-field="${name}"]`);
      if (!wrap) continue;
      wrap.classList.add('has-error');
      const err = wrap.querySelector('.field-error');
      const inp = wrap.querySelector('input,select,textarea');
      if (err) err.textContent = msg;
      if (inp) {
        inp.setAttribute('aria-invalid', 'true');
        if (err) inp.setAttribute('aria-describedby', err.id);
        if (!first) first = inp;
      }
    }
    if (first) {
      shake(first.closest('.field'));
      first.focus();
    }
  }

  function clearFieldErrors(form) {
    form.querySelectorAll('.field.has-error').forEach((w) => {
      w.classList.remove('has-error');
      const inp = w.querySelector('input,select,textarea');
      if (inp) {
        inp.removeAttribute('aria-invalid');
        inp.removeAttribute('aria-describedby');
      }
    });
    form.querySelectorAll('.form-error').forEach((e) => e.remove());
  }

  const dialogs = new Map();
  function openModal(id) {
    const d = dialogs.get(id) || document.getElementById(id);
    if (d && !d.open) d.showModal();
  }
  function closeModal(id) {
    const d = dialogs.get(id) || document.getElementById(id);
    if (d && d.open) d.close();
  }

  function formModal(o) {
    const dlg = h('dialog', { class: 'modal', id: o.id, 'aria-labelledby': `${o.id}-title` });
    const titleEl = h('h2', { id: `${o.id}-title` }, o.title);
    const bodyEl = h('div', { class: 'modal-body' });
    const form = h('form', { novalidate: true });

    function fieldEl(f) {
      const id = `${o.id}-${f.name}`;
      const tag = f.type === 'textarea' ? 'textarea' : 'input';
      const input = h(tag, {
        id,
        name: f.name,
        type: tag === 'input' ? (f.type || 'text') : null,
        placeholder: f.placeholder || null,
        autocomplete: f.autocomplete || null,
        required: f.required ? true : null,
      });
      return h(
        'div',
        { class: 'field', dataset: { field: f.name } },
        h('label', { for: id }, f.label),
        input,
        f.hint ? h('p', { class: 'hint' }, f.hint) : null,
        h('p', { class: 'field-error', id: `${id}-error` })
      );
    }

    let i = 0;
    const list = o.fields;
    while (i < list.length) {
      if (list[i].half && list[i + 1] && list[i + 1].half) {
        bodyEl.append(h('div', { class: 'field-row' }, fieldEl(list[i]), fieldEl(list[i + 1])));
        i += 2;
      } else {
        bodyEl.append(fieldEl(list[i]));
        i += 1;
      }
    }

    const submit = h('button', { class: 'btn btn-primary', type: 'submit' }, o.submitLabel || 'Simpan');
    const cancel = h('button', { class: 'btn btn-ghost', type: 'button', onclick: () => dlg.close() }, 'Batal');
    const closeX = h('button', { class: 'modal-close', type: 'button', 'aria-label': 'Tutup', onclick: () => dlg.close() }, '×');

    form.append(
      h('div', { class: 'modal-head' }, titleEl, closeX),
      bodyEl,
      h('div', { class: 'modal-foot' }, cancel, submit)
    );
    dlg.append(form);
    document.body.append(dlg);
    dialogs.set(o.id, dlg);

    form.addEventListener('input', (e) => {
      const w = e.target.closest && e.target.closest('.field.has-error');
      if (w) {
        w.classList.remove('has-error');
        e.target.removeAttribute('aria-invalid');
      }
    });

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (submit.disabled) return;
      clearFieldErrors(form);
      const values = {};
      list.forEach((f) => {
        values[f.name] = form.elements[f.name].value;
      });
      submit.disabled = true;
      try {
        await o.onSubmit(values);
        dlg.close();
      } catch (err) {
        if (sessionExpired(err)) return;
        if (err && err.fields) setFieldErrors(form, err.fields);
        else bodyEl.append(h('p', { class: 'form-error', role: 'alert' }, (err && err.message) || 'Terjadi kesalahan. Coba lagi.'));
      } finally {
        submit.disabled = false;
      }
    });

    return {
      el: dlg,
      open(values, opts) {
        clearFieldErrors(form);
        form.reset();
        list.forEach((f) => {
          form.elements[f.name].value = values && values[f.name] != null ? values[f.name] : '';
        });
        if (opts && opts.title) titleEl.textContent = opts.title;
        if (opts && opts.hints) {
          list.forEach((f) => {
            const w = form.querySelector(`.field[data-field="${f.name}"]`);
            const hint = w && w.querySelector('.hint');
            if (hint && f.hint) hint.textContent = opts.hints[f.name] != null ? opts.hints[f.name] : f.hint;
          });
        }
        dlg.showModal();
        const first = form.querySelector('input,select,textarea');
        if (first) first.focus();
      },
      close() {
        dlg.close();
      },
    };
  }

  function confirm(o) {
    return new Promise((resolve) => {
      const ok = h('button', { class: `btn ${o.danger === false ? 'btn-primary' : 'btn-danger'}`, type: 'button' }, o.confirmLabel || 'Ya, lanjutkan');
      const no = h('button', { class: 'btn btn-ghost', type: 'button' }, 'Batal');
      const dlg = h(
        'dialog',
        { class: 'modal', 'aria-labelledby': 'confirm-title' },
        h('div', { class: 'modal-head' }, h('h2', { id: 'confirm-title' }, o.title)),
        h('div', { class: 'modal-body' }, h('p', null, o.message)),
        h('div', { class: 'modal-foot' }, no, ok)
      );
      ok.addEventListener('click', () => { resolve(true); dlg.close(); });
      no.addEventListener('click', () => { resolve(false); dlg.close(); });
      dlg.addEventListener('close', () => { dlg.remove(); resolve(false); });
      document.body.append(dlg);
      dlg.showModal();
      no.focus();
    });
  }

  function table(cols, rows) {
    const cls = (c) => [c.right && 'right', c.title && 'cell-title', c.actions && 'actions-cell'].filter(Boolean).join(' ') || null;
    return h(
      'div',
      { class: 'table-wrap' },
      h(
        'table',
        { class: 'table table--stack' },
        h('thead', null, h('tr', null, cols.map((c) => h('th', { class: c.right ? 'right' : null }, c.label || '')))),
        h(
          'tbody',
          { class: 'anim-stagger' },
          rows.map((r) => h('tr', null, cols.map((c) => h('td', { class: cls(c), 'data-label': c.label || null }, c.render(r)))))
        )
      )
    );
  }

  const THEME_KEY = 'simkema.theme';
  function getTheme() {
    try { return localStorage.getItem(THEME_KEY) === 'dark' ? 'dark' : 'light'; } catch (e) { return 'light'; }
  }
  function setTheme(t) {
    const mode = t === 'dark' ? 'dark' : 'light';
    document.documentElement.setAttribute('data-theme', mode);
    try { localStorage.setItem(THEME_KEY, mode); } catch (e) {}
    return mode;
  }
  setTheme(getTheme());

  NS.ui = {
    getTheme, setTheme,
    icon, avatar, table, esc, h, clear,
    formatTanggal, formatTanggalPanjang, formatWaktu, formatCap, formatJam, formatPersen, periode, parseTanggal,
    statusBadge, animateNumber, animateBar, shake,
    toast, apiError, empty, skeleton, done, errorState, pager, debounce,
    setFieldErrors, clearFieldErrors, openModal, closeModal, formModal, confirm,
  };
})();
