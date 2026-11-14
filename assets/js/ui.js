/* SimKema.ui — helper tampilan bersama. Data pengguna hanya masuk DOM lewat textContent / h(). */
(function () {
  const NS = (window.SimKema = window.SimKema || {});

  const BULAN = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
  const BULAN_PANJANG = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
  const HARI = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
  const STATUS_LABEL = { akan_datang: 'Akan datang', berlangsung: 'Berlangsung', selesai: 'Selesai', hadir: 'Hadir', belum: 'Belum hadir' };

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }

  function append(el, children) {
    for (const c of children.flat(Infinity)) {
      if (c == null || c === false) continue;
      el.append(c.nodeType ? c : document.createTextNode(String(c)));
    }
  }
  /** h('div', {class:'x', onclick:fn}, child, ...) — membangun DOM tanpa innerHTML. */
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
  function clear(el) { while (el.firstChild) el.removeChild(el.firstChild); return el; }

  // ---------- Format ----------
  const pad = (n) => String(n).padStart(2, '0');
  function parseTanggal(iso) { const [y, m, d] = String(iso).split('-').map(Number); return new Date(y, m - 1, d); }
  const formatWaktu = (hhmm) => String(hhmm).replace(':', '.');
  function formatTanggal(iso) { const d = parseTanggal(iso); return `${HARI[d.getDay()].slice(0, 3)}, ${d.getDate()} ${BULAN[d.getMonth()]} ${d.getFullYear()}`; }
  function formatTanggalPanjang(iso) { const d = parseTanggal(iso); return `${HARI[d.getDay()]}, ${d.getDate()} ${BULAN_PANJANG[d.getMonth()]} ${d.getFullYear()}`; }
  function formatCap(cap) { // 'YYYY-MM-DD HH:MM:SS'
    const [tgl, jam] = String(cap).split(' ');
    const d = parseTanggal(tgl);
    return `${d.getDate()} ${BULAN[d.getMonth()]} ${d.getFullYear()}, ${formatWaktu(jam.slice(0, 5))}`;
  }
  const formatJam = (cap) => formatWaktu(String(cap).split(' ')[1].slice(0, 5));
  const formatPersen = (x) => (x == null ? '—' : `${Math.round(x * 100)}%`);
  const periode = (k) => `${formatWaktu(k.waktu_mulai)} – ${formatWaktu(k.waktu_selesai)}`;

  function statusBadge(status) {
    return h('span', { class: `badge badge--${status}` }, STATUS_LABEL[status] || status);
  }

  // ---------- Toast ----------
  function toast(message, type) {
    let box = document.getElementById('toasts');
    if (!box) {
      box = h('div', { id: 'toasts', class: 'toasts', 'aria-live': 'polite' });
      document.body.append(box);
    }
    const t = h('div', { class: `toast${type === 'error' ? ' toast--error' : ''}`, role: type === 'error' ? 'alert' : 'status' }, message);
    box.append(t);
    setTimeout(() => t.remove(), type === 'error' ? 6000 : 3800);
  }
  // Sesi habis / keluar dari tab lain: kembali ke halaman masuk, bukan "Coba lagi" yang tak akan berhasil.
  function sessionExpired(err) {
    if (err && err.code === 'tidak_login') { location.replace('index.html'); return true; }
    return false;
  }
  const apiError = (err) => { if (!sessionExpired(err)) toast((err && err.message) || 'Terjadi kesalahan. Coba lagi.', 'error'); };

  // ---------- Keadaan ----------
  function empty(el, o) {
    clear(el).append(h('div', { class: 'empty' }, h('h3', null, o.title), o.text ? h('p', null, o.text) : null, o.action || null));
  }
  function skeleton(el, rows) {
    clear(el);
    el.setAttribute('aria-busy', 'true');
    const s = h('div', { class: 'skeleton', 'aria-hidden': 'true' });
    for (let i = 0; i < (rows || 5); i++) s.append(h('div', { class: 'bar' }));
    el.append(s);
  }
  function done(el) { el.removeAttribute('aria-busy'); }
  function errorState(el, err, retry) {
    done(el);
    if (sessionExpired(err)) return;
    empty(el, {
      title: 'Data belum bisa dimuat',
      text: (err && err.message) || 'Terjadi kesalahan.',
      action: retry ? h('button', { class: 'btn btn-ghost', type: 'button', onclick: retry }, 'Coba lagi') : null,
    });
  }

  function pager(container, info, onPage) {
    clear(container);
    if (!info.total) return;
    const awal = (info.page - 1) * 20 + 1;
    const akhir = Math.min(info.page * 20, info.total);
    append(container, [
      h('span', { class: 'num' }, `${awal}–${akhir} dari ${info.total}`),
      info.pages > 1
        ? h('div', { class: 'pager-btns' },
            h('button', { class: 'btn btn-ghost btn-sm', type: 'button', disabled: info.page <= 1, onclick: () => onPage(info.page - 1) }, 'Sebelumnya'),
            h('button', { class: 'btn btn-ghost btn-sm', type: 'button', disabled: info.page >= info.pages, onclick: () => onPage(info.page + 1) }, 'Berikutnya'))
        : null,
    ]);
  }

  function debounce(fn, ms) {
    let t;
    return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); };
  }

  // ---------- Galat per field ----------
  function clearFieldErrors(form) {
    form.querySelectorAll('.field.has-error').forEach((f) => {
      f.classList.remove('has-error');
      const i = f.querySelector('input,select,textarea');
      if (i) { i.removeAttribute('aria-invalid'); i.removeAttribute('aria-describedby'); }
    });
    const fe = form.querySelector('.form-error');
    if (fe) fe.remove();
  }
  function setFieldErrors(form, fields) {
    clearFieldErrors(form);
    let first = null;
    for (const [name, msg] of Object.entries(fields || {})) {
      const wrap = form.querySelector(`.field[data-field="${name}"]`);
      if (!wrap) continue;
      wrap.classList.add('has-error');
      const err = wrap.querySelector('.field-error');
      err.textContent = msg;
      const input = wrap.querySelector('input,select,textarea');
      input.setAttribute('aria-invalid', 'true');
      input.setAttribute('aria-describedby', err.id);
      if (!first) first = input;
    }
    if (first) first.focus();
  }

  // ---------- Dialog ----------
  const dialogs = new Map();
  function closeModal(id) { const d = dialogs.get(id) || document.getElementById(id); if (d && d.open) d.close(); }
  function openModal(id) { const d = dialogs.get(id) || document.getElementById(id); if (d && !d.open) d.showModal(); }

  /**
   * formModal({id,title,submitLabel,fields:[{name,label,type,required,hint,options,autocomplete,half}],onSubmit(values)})
   * → {open(values), close(), el}. onSubmit mengembalikan Promise; ApiError 'validasi' → galat di field.
   */
  function formModal(o) {
    const dlg = h('dialog', { class: 'modal', id: o.id, 'aria-labelledby': `${o.id}-title` });
    const form = h('form', { method: 'dialog', novalidate: true });
    const titleEl = h('h2', { id: `${o.id}-title` }, o.title);
    const bodyEl = h('div', { class: 'modal-body' });

    function fieldEl(f) {
      const id = `${o.id}-${f.name}`;
      let input;
      if (f.type === 'textarea') input = h('textarea', { id, name: f.name, rows: 3 });
      else if (f.type === 'select') input = h('select', { id, name: f.name }, (f.options || []).map((op) => h('option', { value: op.value }, op.label)));
      else input = h('input', { id, name: f.name, type: f.type || 'text', autocomplete: f.autocomplete || 'off', required: f.required ? true : null });
      return h('div', { class: 'field', dataset: { field: f.name } },
        h('label', { for: id }, f.label),
        input,
        f.hint ? h('p', { class: 'hint' }, f.hint) : null,
        h('p', { class: 'field-error', id: `${id}-error` }));
    }
    let i = 0;
    const list = o.fields;
    while (i < list.length) {
      if (list[i].half && list[i + 1] && list[i + 1].half) { bodyEl.append(h('div', { class: 'field-row' }, fieldEl(list[i]), fieldEl(list[i + 1]))); i += 2; }
      else { bodyEl.append(fieldEl(list[i])); i += 1; }
    }

    const submit = h('button', { class: 'btn btn-primary', type: 'submit' }, o.submitLabel || 'Simpan');
    const cancel = h('button', { class: 'btn btn-ghost', type: 'button', onclick: () => dlg.close() }, 'Batal');
    const closeX = h('button', { class: 'modal-close', type: 'button', 'aria-label': 'Tutup', onclick: () => dlg.close() }, '×');
    form.append(h('div', { class: 'modal-head' }, titleEl, closeX), bodyEl, h('div', { class: 'modal-foot' }, cancel, submit));
    dlg.append(form);
    document.body.append(dlg);
    dialogs.set(o.id, dlg);

    form.addEventListener('input', (e) => {
      const w = e.target.closest && e.target.closest('.field.has-error');
      if (w) { w.classList.remove('has-error'); e.target.removeAttribute('aria-invalid'); }
    });
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (submit.disabled) return;
      clearFieldErrors(form);
      const values = {};
      list.forEach((f) => { values[f.name] = form.elements[f.name].value; });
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
        list.forEach((f) => { form.elements[f.name].value = values && values[f.name] != null ? values[f.name] : ''; });
        if (opts && opts.title) titleEl.textContent = opts.title;
        if (opts && opts.hints) {
          list.forEach((f) => {
            const w = form.querySelector(`.field[data-field="${f.name}"]`);
            const hint = w.querySelector('.hint');
            if (hint && f.hint) hint.textContent = opts.hints[f.name] != null ? opts.hints[f.name] : f.hint;
          });
        }
        dlg.showModal();
        const first = form.querySelector('input,select,textarea');
        if (first) first.focus();
      },
      close() { dlg.close(); },
    };
  }

  /** confirm({title,message,confirmLabel,danger}) → Promise<boolean> */
  function confirm(o) {
    return new Promise((resolve) => {
      const ok = h('button', { class: `btn ${o.danger === false ? 'btn-primary' : 'btn-danger'}`, type: 'button' }, o.confirmLabel || 'Ya, lanjutkan');
      const no = h('button', { class: 'btn btn-ghost', type: 'button' }, 'Batal');
      const dlg = h('dialog', { class: 'modal', 'aria-labelledby': 'confirm-title' },
        h('div', { class: 'modal-head' }, h('h2', { id: 'confirm-title' }, o.title)),
        h('div', { class: 'modal-body' }, h('p', null, o.message)),
        h('div', { class: 'modal-foot' }, no, ok));
      ok.addEventListener('click', () => { resolve(true); dlg.close(); });
      no.addEventListener('click', () => { resolve(false); dlg.close(); });
      dlg.addEventListener('close', () => { dlg.remove(); resolve(false); }); // Esc; resolve kedua diabaikan
      document.body.append(dlg);
      dlg.showModal();
      no.focus();
    });
  }

  /** table([{label, render(row)->Node|string, title?, right?, actions?}], rows) → pembungkus tabel (menumpuk di HP). */
  function table(cols, rows) {
    const cls = (c) => [c.right && 'right', c.title && 'cell-title', c.actions && 'actions-cell'].filter(Boolean).join(' ') || null;
    return h('div', { class: 'table-wrap' },
      h('table', { class: 'table table--stack' },
        h('thead', null, h('tr', null, cols.map((c) => h('th', { class: c.right ? 'right' : null }, c.label || '')))),
        h('tbody', null, rows.map((r) => h('tr', null, cols.map((c) => h('td', { class: cls(c), 'data-label': c.label || null }, c.render(r))))))));
  }

  NS.ui = {
    table, esc, h, clear, formatTanggal, formatTanggalPanjang, formatWaktu, formatCap, formatJam, formatPersen, periode, parseTanggal,
    statusBadge, toast, apiError, empty, skeleton, done, errorState, pager, debounce,
    setFieldErrors, clearFieldErrors, openModal, closeModal, formModal, confirm,
  };
})();
