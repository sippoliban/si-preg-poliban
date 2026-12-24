/* core.js — util, API klien, lapisan data (cache SWR + batch), komponen UI bersama */
'use strict';
var BULAN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
var BLN3 = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
var STATUS = { H: ['Hadir', 'var(--hadir)'], D: ['Dinas (Surat Tugas)', 'var(--dinas)'], C: ['Cuti', 'var(--cuti)'], S: ['Sakit', 'var(--sakit)'], T: ['Tugas Belajar', 'var(--tb)'], I: ['Izin', 'var(--izin)'], A: ['Tidak Hadir', 'var(--alpha)'], B: ['Belum Pernah Presensi', 'var(--belum)'], L: ['Libur', 'var(--libur)'] };

/* ---------- util ---------- */
function h(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
function $(s, r) { return (r || document).querySelector(s); }
function $$(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }
function Ik(n, c) { return '<svg' + (c ? ' class="' + c + '"' : '') + ' aria-hidden="true"><use href="#i-' + n + '"/></svg>'; }
function p2(n) { return n < 10 ? '0' + n : '' + n; }
function labelBulan(b) { var p = b.split('-'); return BULAN[+p[1] - 1] + ' ' + p[0]; }
function geserBulan(b, n) { var p = b.split('-'), d = new Date(Date.UTC(+p[0], +p[1] - 1 + n, 1)); return d.getUTCFullYear() + '-' + p2(d.getUTCMonth() + 1); }
function tglID(s) { if (!s) return '—'; var p = String(s).slice(0, 10).split('-'); return p.length === 3 ? (+p[2]) + ' ' + BLN3[+p[1] - 1] + ' ' + p[0] : s; }
function hariIni() { var d = new Date(); return d.getFullYear() + '-' + p2(d.getMonth() + 1) + '-' + p2(d.getDate()); }
function bulanIni() { return hariIni().slice(0, 7); }
function angka(n) { return Number(n || 0).toLocaleString('id-ID'); }
function ya(v) { return v === true || v === 'true' || v === 'on'; }
function debounce(fn, ms) { var t; return function () { var a = arguments, s = this; clearTimeout(t); t = setTimeout(function () { fn.apply(s, a); }, ms); }; }
function unduhBlob(blob, nama) { var a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = nama; document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 500); }
function amanSel(v) { v = v == null ? '' : String(v); return /^[=+\-@]/.test(v) && !/^-?\d+([.,]\d+)?$/.test(v) ? "'" + v : v; }   // anti formula injection
function unduhCsv(nama, rows) {
  var t = rows.map(function (r) { return r.map(function (v) { v = amanSel(v); return /[",;\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; }).join(','); }).join('\r\n');
  unduhBlob(new Blob(['\ufeff' + t], { type: 'text/csv;charset=utf-8' }), nama + '.csv');
}
function unduhXlsx(nama, lembar, rows) { unduhBlob(XLSX_MINI.tulis(lembar, rows.map(function (r) { return r.map(function (v) { return typeof v === 'number' ? v : amanSel(v); }); })), nama + '.xlsx'); }

/* ---------- sesi ---------- */
var Sesi = {
  get: function () { try { return sessionStorage.getItem('sipreg.t') || ''; } catch (e) { return ''; } },
  set: function (t) { try { sessionStorage.setItem('sipreg.t', t); } catch (e) { } },
  hapus: function () { try { sessionStorage.removeItem('sipreg.t'); } catch (e) { } }
};

/* ---------- API klien ---------- */
var API = {
  demo: !window.CONFIG || !CONFIG.GAS_API_URL,
  _siap: null,
  siapDemo: function () {
    if (API._siap) return API._siap;
    function muat(src) { return new Promise(function (ok, no) { var s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = function () { no(new Error('Gagal memuat ' + src)); }; document.head.appendChild(s); }); }
    API._siap = muat('js/logika.js?v=1.1.3').then(function () { return muat('js/demo.js?v=1.1.3'); });
    return API._siap;
  },
  _kirim: function (body, coba) {
    coba = coba || 0;
    if (API.demo) return API.siapDemo().then(function () { return DemoServer.post(body); });
    var ac = new AbortController(), tm = setTimeout(function () { ac.abort(); }, 30000);
    return fetch(CONFIG.GAS_API_URL, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(body), signal: ac.signal, redirect: 'follow' })
      .then(function (r) {
        clearTimeout(tm);
        return r.text().then(function (t) {
          try { return JSON.parse(t); }
          catch (e) { throw Object.assign(new Error(API.pesanBalasan(t, r.status)), { code: 'BAD_RESPONSE' }); }   // balasan bukan JSON → tidak diulang
        });
      })
      .catch(function (e) {
        clearTimeout(tm);
        if (e.code === 'BAD_RESPONSE') throw e;
        if (coba < 2) return new Promise(function (ok) { setTimeout(ok, 700 * (coba + 1)); }).then(function () { return API._kirim(body, coba + 1); });
        throw Object.assign(new Error(navigator.onLine ? 'Tidak dapat menjangkau backend. Periksa alamat GAS_API_URL di js/config.js, pastikan akses Web App "Siapa saja", lalu tekan "Diagnosa koneksi backend".' : 'Tidak ada koneksi internet.'), { code: 'NETWORK' });
      })
      .then(function (r) {
        if (r && r.ok === false && r.error && r.error.code === 'SERVER_BUSY' && coba < 2) return new Promise(function (ok) { setTimeout(ok, 900 * (coba + 1)); }).then(function () { return API._kirim(body, coba + 1); });
        return r;
      });
  },
  /* terjemahkan balasan non-JSON dari Google menjadi petunjuk yang bisa ditindaklanjuti */
  pesanBalasan: function (t, status) {
    t = String(t || '');
    if (/accounts\.google\.com|ServiceLogin|Sign in|Masuk ke Akun/i.test(t)) return 'Google meminta login — akses Web App belum "Siapa saja". Di Apps Script: Deploy → Kelola deployment → ✎ → "Yang memiliki akses: Siapa saja" → Versi baru.';
    if (/Script function not found|doPost|Halaman Tidak Ditemukan|not found/i.test(t)) return 'Backend tidak menemukan fungsi doPost. Pastikan Kode.gs sudah ditempel dan Anda memakai URL /exec dari deployment terbaru.';
    if (/TypeError|ReferenceError|SyntaxError|Exception|Kesalahan|Error/i.test(t)) return 'Skrip backend mengalami galat. Buka Apps Script → Eksekusi untuk melihat pesan galat, lalu perbaiki/tempel ulang berkas backend.';
    return 'Backend membalas halaman web, bukan data (HTTP ' + status + '). Periksa bahwa URL berakhiran /exec dan akses Web App "Siapa saja".';
  },
  /* uji 3 lapis: format URL → GET ?ping → POST auth.boot (harus dijawab JSON AUTH_REQUIRED) */
  diagnosa: function () {
    var u = (window.CONFIG && CONFIG.GAS_API_URL) || '', hasil = [];
    function baris(ok, judul, ket, link) { hasil.push({ ok: ok, judul: judul, ket: ket || '', link: link || '' }); }
    if (!u) { baris(false, 'GAS_API_URL kosong', 'Isi js/config.js dengan URL Aplikasi Web (berakhiran /exec).'); return Promise.resolve(hasil); }
    var formatOk = /^https:\/\/script\.google\.com\/(a\/macros\/[^/]+\/|macros\/)s\/[\w-]{20,}\/exec$/.test(u);
    baris(formatOk, 'Format URL', formatOk ? u.slice(0, 48) + '…/exec' : 'URL harus seperti https://script.google.com/macros/s/AKfy…/exec (bukan /dev, tidak terpotong, tanpa spasi/tanda kutip). Nilai sekarang: ' + u.slice(0, 80));
    return fetch(u + (u.indexOf('?') < 0 ? '?' : '&') + 'ping=' + Date.now(), { redirect: 'follow' })
      .then(function (r) { return r.text().then(function (t) { try { var j = JSON.parse(t); baris(j && j.success === true, 'GET ?ping', j && j.success === true ? 'Backend hidup, versi ' + ((j.data && j.data.versi) || '?') : 'Balasan tak terduga: ' + t.slice(0, 100)); } catch (e) { baris(false, 'GET ?ping', API.pesanBalasan(t, r.status)); } }); })
      .catch(function () {
        // GET biasa gagal: bedakan "alamat terjangkau tapi balasan tanpa izin CORS" (halaman login/error Google) dari "diblokir total"
        return fetch(u + (u.indexOf('?') < 0 ? '?' : '&') + 'ping=' + Date.now(), { mode: 'no-cors', redirect: 'follow' }).then(function () {
          baris(false, 'GET ?ping — alamat terjangkau, balasan ditolak peramban', 'Google membalas, tetapi dengan halaman tanpa izin CORS. Ini terjadi bila (1) akses Web App BUKAN "Siapa saja" (halaman login Google; akun Workspace sering melarangnya), (2) skrip backend error saat dimuat, atau (3) deployment tidak valid/dihapus. Klik tombol di bawah untuk melihat isi halamannya.', u + (u.indexOf('?') < 0 ? '?' : '&') + 'ping');
        }).catch(function () {
          baris(false, 'GET ?ping — alamat TIDAK terjangkau', 'Permintaan diblokir sebelum sampai ke Google: pemblokir iklan/privasi (uBlock, Brave Shields, AdGuard), firewall/jaringan kantor/kampus, atau DNS memblokir script.google.com dan script.googleusercontent.com. Coba mode samaran tanpa ekstensi, peramban lain, atau data seluler.', u + (u.indexOf('?') < 0 ? '?' : '&') + 'ping');
        });
      })
      .then(function () { return fetch(u, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ action: 'auth.boot', payload: {} }), redirect: 'follow' }); })
      .then(function (r) { return r.text().then(function (t) { try { var j = JSON.parse(t); baris(j && j.error && j.error.code === 'AUTH_REQUIRED', 'POST (API)', j && j.error && j.error.code === 'AUTH_REQUIRED' ? 'API menjawab dengan benar (menolak permintaan tanpa login).' : 'Jawaban tak terduga: ' + t.slice(0, 120)); } catch (e) { baris(false, 'POST (API)', API.pesanBalasan(t, r.status)); } }); })
      .catch(function () { baris(false, 'POST (API)', 'Permintaan POST gagal sebelum mendapat balasan (kemungkinan diblokir CORS/akses). Pastikan deployment berupa Aplikasi Web dengan akses "Siapa saja".'); })
      .then(function () { return hasil; });
  },
  _urus: function (r) {
    if (r.tokenBaru) Sesi.set(r.tokenBaru);
    if (!r.ok) {
      var e = Object.assign(new Error((r.error && r.error.message) || 'Terjadi kesalahan.'), { code: r.error && r.error.code, fields: r.error && r.error.fields });
      if (e.code === 'AUTH_REQUIRED') document.dispatchEvent(new CustomEvent('sipreg:sesi-habis'));
      throw e;
    }
    return r;
  },
  panggil: function (action, payload) { return API._kirim({ action: action, token: Sesi.get(), payload: payload || {} }).then(API._urus).then(function (r) { return r; }); },
  batch: function (calls) {
    return API._kirim({ action: 'batch', token: Sesi.get(), payload: { calls: calls.map(function (c) { return { action: c[0], payload: c[1] || {} }; }) } }).then(function (r) {
      if (!r.ok) return API._urus(r);
      return r.data;
    });
  }
};

/* ---------- lapisan data: cache SWR, dedup, batch ---------- */
var Data = {
  c: {}, inflight: {},
  kunci: function (a, p) { return a + '|' + JSON.stringify(p || {}); },
  bersihkan: function () { Data.c = {}; },
  /* tulis → bersihkan cache bacaan, jalankan, mengembalikan data */
  T: function (action, payload) { return API.panggil(action, payload).then(function (r) { Data.c = {}; return r; }); },
  /* baca banyak sekaligus: [[aksi,payload],...] → Promise<[data,...]> ; onUpdate(daftarBaru) bila revalidasi mengubah data */
  muat: function (list, onUpdate, paksa) {
    var now = Date.now(), hasil = new Array(list.length), kurang = [], segar = true;
    list.forEach(function (it, i) {
      var k = Data.kunci(it[0], it[1]), e = Data.c[k];
      if (e && !paksa) { hasil[i] = e.d; if (now - e.t > 15000) segar = false; } else { kurang.push(i); segar = false; }
    });
    function ambil(idxs) {
      var calls = idxs.map(function (i) { return list[i]; });
      var jaga = calls.map(function (c) { return Data.kunci(c[0], c[1]); });
      var p = calls.length === 1 ? API.panggil(calls[0][0], calls[0][1]).then(function (r) { return [r]; })
        : API.batch(calls).then(function (arr) { return arr.map(function (r) { return API._urus(r); }); });
      return p.then(function (rs) { var out = []; rs.forEach(function (r, j) { Data.c[jaga[j]] = { t: Date.now(), d: r.data }; out[idxs[j]] = r.data; }); return out; });
    }
    var utama = kurang.length ? ambil(kurang).then(function (o) { kurang.forEach(function (i) { hasil[i] = o[i]; }); return hasil; }) : Promise.resolve(hasil);
    if (!kurang.length && !segar && onUpdate) {          // stale-while-revalidate: tampilkan cache dulu, segarkan di latar
      var semua = list.map(function (x, i) { return i; }), lama = JSON.stringify(hasil);
      ambil(semua).then(function (o) { if (JSON.stringify(o) !== lama) onUpdate(o); }).catch(function () { });
    }
    return utama;
  },
  prefetch: function (list) { try { Data.muat(list).catch(function () { }); } catch (e) { } }
};

/* ---------- status halaman (filter, halaman) ---------- */
var HST = {};
function St(id, def) { if (!HST[id]) HST[id] = JSON.parse(JSON.stringify(def || {})); return HST[id]; }

/* ---------- toast & modal ---------- */
var Toast = {
  tampil: function (msg, jenis) {
    var w = $('#toast'), t = document.createElement('div'); t.className = 'toast ' + (jenis || ''); t.textContent = msg; t.setAttribute('role', jenis === 'galat' ? 'alert' : 'status'); w.appendChild(t);
    setTimeout(function () { t.style.opacity = 0; t.style.transition = 'opacity .3s'; setTimeout(function () { t.remove(); }, 320); }, jenis === 'galat' ? 6000 : 3500);
  }
};
var Modal = {
  _fokus: null, _esc: null,
  buka: function (html, lebar) {
    var m = $('#modal'), k = $('#modal-kotak'); Modal._fokus = document.activeElement;
    k.className = 'modal-kotak' + (lebar ? ' lebar' : ''); k.innerHTML = html; m.hidden = false; document.body.style.overflow = 'hidden';
    var f = $('input:not([type=hidden]),select,textarea,button.utama', k); if (f) setTimeout(function () { f.focus(); }, 30);
    Modal._esc = function (e) { if (e.key === 'Escape') Modal.tutup(); };
    document.addEventListener('keydown', Modal._esc);
    m.onclick = function (e) { if (e.target === m) Modal.tutup(); };
    return k;
  },
  tutup: function () {
    $('#modal').hidden = true; document.body.style.overflow = ''; document.removeEventListener('keydown', Modal._esc);
    if (Modal._fokus && Modal._fokus.focus) try { Modal._fokus.focus(); } catch (e) { }
  },
  kepala: function (j) { return '<div class="modal-kepala"><h2>' + h(j) + '</h2><button class="ikon-btn" data-a="m-tutup" aria-label="Tutup">' + Ik('tutup') + '</button></div>'; },
  /* form modal: opsi {judul, isi, label, lebar, kirim(vals)→Promise, bahaya} */
  form: function (o) {
    var k = Modal.buka(Modal.kepala(o.judul) + '<form id="mf" novalidate>' + o.isi + '<p class="galat-teks" id="mf-gal" role="alert" hidden></p><div class="modal-kaki"><button type="button" class="btn" data-a="m-tutup">Batal</button><button type="submit" class="btn ' + (o.bahaya ? 'bahaya' : 'utama') + '" id="mf-ok">' + h(o.label || 'Simpan') + '</button></div></form>', o.lebar);
    var f = $('#mf', k); if (o.siap) o.siap(f);
    f.onsubmit = function (e) {
      e.preventDefault();
      var btn = $('#mf-ok'), tx = btn.textContent; btn.disabled = true; btn.innerHTML = '<span class="putar"></span>';
      $$('.fld.salah', f).forEach(function (x) { x.classList.remove('salah'); var p = $('.pesan', x); if (p) p.remove(); }); $('#mf-gal').hidden = true;
      Promise.resolve(o.kirim(ambilForm(f))).then(function (r) { Modal.tutup(); if (o.selesai) o.selesai(r); })
        .catch(function (err) {
          btn.disabled = false; btn.textContent = tx;
          if (err.fields) tampilGalat(f, err.fields);
          var g = $('#mf-gal'); g.textContent = err.message; g.hidden = false;
        });
    };
    return k;
  },
  konfirm: function (judul, pesan, label, bahaya) {
    return new Promise(function (ok) {
      var k = Modal.buka(Modal.kepala(judul) + '<p>' + pesan + '</p><div class="modal-kaki"><button class="btn" data-a="m-tutup">Batal</button><button class="btn ' + (bahaya ? 'bahaya' : 'utama') + '" id="kf-ok">' + h(label || 'Ya, lanjutkan') + '</button></div>');
      $('#kf-ok', k).onclick = function () { Modal.tutup(); ok(true); };
    });
  }
};
function ambilForm(f) {
  var o = {}; $$('[name]', f).forEach(function (e) {
    if (e.type === 'checkbox') o[e.name] = e.checked; else if (e.type === 'radio') { if (e.checked) o[e.name] = e.value; } else if (e.type === 'file') o[e.name] = e.files && e.files[0]; else o[e.name] = e.value;
  }); return o;
}
function tampilGalat(f, fields) {
  Object.keys(fields).forEach(function (n) {
    var e = $('[name="' + n + '"]', f); if (!e) return; var w = e.closest('.fld'); if (!w) return; w.classList.add('salah');
    var s = document.createElement('span'); s.className = 'pesan'; s.textContent = fields[n]; w.appendChild(s);
  });
  var pertama = $('.fld.salah [name]', f); if (pertama) pertama.focus();
}

/* ---------- komponen HTML ---------- */
function fld(label, input, o) { o = o || {}; return '<div class="fld' + (o.lebar ? ' lebar' : '') + '"><label' + (o.id ? ' for="' + o.id + '"' : '') + '>' + h(label) + (o.wajib ? ' <i>*</i>' : '') + '</label>' + input + '</div>'; }
function inp(name, val, o) { o = o || {}; return '<input class="in' + (o.pil ? ' pil' : '') + '" id="f-' + name + '" name="' + name + '" type="' + (o.type || 'text') + '" value="' + h(val == null ? '' : val) + '"' + (o.ph ? ' placeholder="' + h(o.ph) + '"' : '') + (o.max ? ' maxlength="' + o.max + '"' : '') + (o.ro ? ' readonly' : '') + (o.mode ? ' inputmode="' + o.mode + '"' : '') + (o.ac ? ' autocomplete="' + o.ac + '"' : '') + (o.data ? ' ' + o.data : '') + '>'; }
function sel(name, opsi, val, o) {
  o = o || {}; var s = '<select class="sel" id="f-' + name + '" name="' + name + '"' + (o.data ? ' ' + o.data : '') + '>';
  opsi.forEach(function (x) { var v = Array.isArray(x) ? x[0] : x, l = Array.isArray(x) ? x[1] : x; s += '<option value="' + h(v) + '"' + (String(v) === String(val) ? ' selected' : '') + '>' + h(l) + '</option>'; });
  return s + '</select>';
}
function area(name, val, ph) { return '<textarea class="ta" id="f-' + name + '" name="' + name + '" placeholder="' + h(ph || '') + '" maxlength="500">' + h(val || '') + '</textarea>'; }
function kosongHtml(judul, ket) { return '<div class="kosong">' + Ik('kosong') + '<b>' + h(judul) + '</b><div>' + h(ket || '') + '</div></div>'; }
function badge(t, w) { return '<span class="badge b-' + (w || 'abu') + '">' + h(t) + '</span>'; }
function badgeAju(s) { return badge(s, { Diajukan: 'kuning', Disetujui: 'hijau', Ditolak: 'merah', Dibatalkan: 'abu' }[s] || 'abu'); }
function skeleton() { return '<div class="skel skel-h"></div><div class="kpi-grid"><div class="skel skel-k"></div><div class="skel skel-k"></div><div class="skel skel-k"></div><div class="skel skel-k"></div></div><div class="skel skel-b"></div><div class="skel skel-b"></div><div class="skel skel-b"></div><div class="skel skel-b"></div>'; }
function judulHal(j, aksi, sub) { return '<div class="hal-kepala"><div><h1>' + h(j) + '</h1>' + (sub ? '<p class="sub-teks">' + h(sub) + '</p>' : '') + '</div>' + (aksi ? '<div class="bar-aksi" style="margin:0">' + aksi + '</div>' : '') + '</div>'; }
/* kolom: {h:'JUDUL', c:function(r,i), l:'label mobile', cls:'kelas'} */
function tabel(kolom, rows, o) {
  o = o || {}; if (!rows.length) return o.kosong || kosongHtml('Belum ada data', 'Data akan tampil di sini.');
  var s = '<div class="tabel-bungkus tabel-resp"><table class="tb"' + (o.cap ? '' : '') + '><thead><tr>' + kolom.map(function (k) { return '<th scope="col" class="' + (k.cls || '') + '">' + h(k.h) + '</th>'; }).join('') + '</tr></thead><tbody>';
  rows.forEach(function (r, i) { s += '<tr>' + kolom.map(function (k) { return '<td class="' + (k.cls || '') + '" data-l="' + h(k.l || k.h) + '">' + k.c(r, i) + '</td>'; }).join('') + '</tr>'; });
  return s + '</tbody></table></div>';
}
function paging(total, page, per, o) {
  o = o || {}; var n = Math.max(1, Math.ceil(total / per)), awal = total ? (page - 1) * per + 1 : 0, akhir = Math.min(total, page * per), pg = [];
  function b(i) { return '<button class="pg" data-a="hal" data-v="' + i + '"' + (i === page ? ' aria-current="page"' : '') + ' aria-label="Halaman ' + i + '">' + i + '</button>'; }
  var tampil = {}; [1, 2, 3, 4, page - 1, page, page + 1, n].forEach(function (x) { if (x >= 1 && x <= n) tampil[x] = 1; });
  var prev = 0; Object.keys(tampil).map(Number).sort(function (a, c) { return a - c; }).forEach(function (i) { if (prev && i - prev > 1) pg.push('<span>…</span>'); pg.push(b(i)); prev = i; });
  return '<div class="paging"><span>Menampilkan ' + angka(awal) + ' - ' + angka(akhir) + ' dari ' + angka(total) + ' data</span><div class="no">' +
    '<button class="pg" data-a="hal" data-v="1" ' + (page <= 1 ? 'disabled' : '') + ' aria-label="Halaman pertama">' + Ik('kiri2') + '</button><button class="pg" data-a="hal" data-v="' + (page - 1) + '" ' + (page <= 1 ? 'disabled' : '') + ' aria-label="Sebelumnya">' + Ik('kiri') + '</button>' + pg.join('') +
    '<button class="pg" data-a="hal" data-v="' + (page + 1) + '" ' + (page >= n ? 'disabled' : '') + ' aria-label="Berikutnya">' + Ik('kanan') + '</button><button class="pg" data-a="hal" data-v="' + n + '" ' + (page >= n ? 'disabled' : '') + ' aria-label="Halaman terakhir">' + Ik('kanan2') + '</button></div>' +
    (o.per === false ? '' : '<label class="per">Per Halaman: ' + sel('per', [5, 10, 15, 25, 50], per, { data: 'data-f="per"' }) + '</label>') + '</div>';
}
function bulanSel(b, maks) {
  var m = maks || bulanIni();
  return '<div class="bulan-pilih"><button class="ikon-btn" data-a="bln" data-v="-1" aria-label="Bulan sebelumnya">' + Ik('kiri') + '</button><span>' + labelBulan(b) + '</span><button class="ikon-btn" data-a="bln" data-v="1" aria-label="Bulan berikutnya"' + (b >= m ? ' disabled' : '') + '>' + Ik('kanan') + '</button></div>';
}
function kpi(lbl, nilai, ket, warna, kecil) { return '<div class="kpi' + (kecil ? ' kecil' : '') + '"><div class="lbl">' + (warna ? '<span class="tik" style="background:' + warna + '"></span>' : '') + h(lbl) + '</div><div class="nilai">' + nilai + '</div><div class="ket">' + h(ket || '') + '</div></div>'; }
function legendaHtml(kode) { return '<div class="legenda">' + kode.map(function (k) { return '<span><i style="background:' + STATUS[k][1] + '"></i>' + STATUS[k][0] + '</span>'; }).join('') + '</div>'; }

/* grafik batang bertumpuk status harian (SVG inline, klik batang → daftar pegawai) */
function grafikHarian(harian) {
  var W = 940, H = 300, L = 40, R = 8, T = 10, B = 26, urut = ['H', 'D', 'C', 'S', 'T', 'I', 'A', 'B'], mx = 0;
  harian.forEach(function (d) { var s = 0; urut.forEach(function (k) { s += d[k]; }); if (s > mx) mx = s; });
  var langkah = mx <= 5 ? 1 : mx <= 20 ? 5 : mx <= 60 ? 10 : mx <= 150 ? 25 : mx <= 400 ? 50 : 100, atas = Math.max(langkah, Math.ceil(mx / langkah) * langkah);
  var lebarB = (W - L - R) / harian.length, bw = Math.max(8, lebarB * .62), s = '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Grafik status kehadiran harian">';
  for (var g = 0; g <= atas; g += langkah) { var y = T + (H - T - B) * (1 - g / atas); s += '<line x1="' + L + '" x2="' + (W - R) + '" y1="' + y + '" y2="' + y + '" stroke="#E2E8F0"/><text x="' + (L - 8) + '" y="' + (y + 4) + '" text-anchor="end" font-size="11" fill="#64748B">' + g + '</text>'; }
  harian.forEach(function (d, i) {
    var x = L + i * lebarB + (lebarB - bw) / 2, yb = H - B, tot = 0; urut.forEach(function (k) { tot += d[k]; });
    s += '<text x="' + (x + bw / 2) + '" y="' + (H - 8) + '" text-anchor="middle" font-size="11" fill="#64748B">' + (i + 1) + '</text>';
    if (!tot) { if (d.L) s += '<rect x="' + x + '" y="' + (yb - 3) + '" width="' + bw + '" height="3" rx="1.5" fill="#E2E8F0"><title>' + tglID(d.tgl) + ': libur / akhir pekan</title></rect>'; return; }
    var ket = tglID(d.tgl) + ' — ' + urut.filter(function (k) { return d[k]; }).map(function (k) { return STATUS[k][0] + ' ' + d[k]; }).join(', ');
    s += '<g class="bar" tabindex="0" role="button" aria-label="' + h(ket) + '" data-a="hari" data-v="' + d.tgl + '"><title>' + h(ket) + '</title>';
    urut.forEach(function (k) { if (!d[k]) return; var hh = (H - T - B) * d[k] / atas; yb -= hh; s += '<rect x="' + x + '" y="' + yb + '" width="' + bw + '" height="' + Math.max(hh, .5) + '" fill="' + STATUS[k][1] + '"/>'; });
    s += '</g>';
  });
  return '<div class="grafik">' + s + '</svg></div>';
}
function pohonOrg(rows) {
  var anak = {}; rows.forEach(function (r) { (anak[r.induk || ''] = anak[r.induk || ''] || []).push(r); });
  function bangun(id) { var l = anak[id] || []; if (!l.length) return ''; return '<ul>' + l.map(function (n) { return '<li><div class="nd">' + badge(n.tipe, n.tipe === 'Jurusan' ? 'biru' : n.tipe === 'Prodi' ? 'ungu' : 'abu') + '<b>' + h(n.nama) + '</b>' + (n.kode ? '<small>' + h(n.kode) + '</small>' : '') + '<span style="margin-left:auto"><button class="ikon-btn" data-a="org-ubah" data-v="' + h(n.id) + '" aria-label="Ubah ' + h(n.nama) + '" style="color:var(--primer)">' + Ik('edit') + '</button></span></div>' + bangun(n.id) + '</li>'; }).join('') + '</ul>'; }
  var akar = (anak[''] || []); return '<ul class="pohon">' + akar.map(function (n) { return '<li><div class="nd">' + badge(n.tipe, 'abu') + '<b>' + h(n.nama) + '</b><span style="margin-left:auto"><button class="ikon-btn" data-a="org-ubah" data-v="' + h(n.id) + '" aria-label="Ubah ' + h(n.nama) + '" style="color:var(--primer)">' + Ik('edit') + '</button></span></div>' + bangun(n.id) + '</li>'; }).join('') + '</ul>';
}
/* daftar halaman */
var HAL = {};
function daftarHal(id, def) { def.id = id; HAL[id] = def; }

/* ---------- normalisasi tanggal/jam di sisi klien (pratinjau impor) ---------- */
function tglN(v) {
  var s = String(v == null ? '' : v).trim(), m;
  if ((m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/))) return m[1] + '-' + p2(+m[2]) + '-' + p2(+m[3]);
  if ((m = s.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})/))) return m[3] + '-' + p2(+m[2]) + '-' + p2(+m[1]);
  return '';
}
function jamN(v) { var m = String(v == null ? '' : v).trim().replace('.', ':').match(/^(\d{1,2}):(\d{2})/); return (m && +m[1] < 24 && +m[2] < 60) ? p2(+m[1]) + ':' + m[2] : ''; }
function inisial(n) { var k = String(n || '?').replace(/^(Dr\.|Prof\.|Ir\.|H\.|Hj\.)\s*/gi, '').split(/[\s,]+/).filter(Boolean); return ((k[0] || '?')[0] + (k[1] ? k[1][0] : '')).toUpperCase(); }
function hariKerjaKlien(a, b, libur) {   // hitung hari kerja efektif (tanpa Sabtu/Minggu/libur) — pratinjau; server tetap memverifikasi
  if (!a || !b || b < a) return 0; var n = 0, d = new Date(a + 'T00:00:00Z'), e = new Date(b + 'T00:00:00Z');
  for (var i = 0; d <= e && i < 400; i++, d.setUTCDate(d.getUTCDate() + 1)) { var w = d.getUTCDay(), t = d.toISOString().slice(0, 10); if (w !== 0 && w !== 6 && !libur[t]) n++; }
  return n;
}

/* ---------- grafik tambahan (SVG inline) ---------- */
function donat(parts, tengah, sub) {
  var tot = parts.reduce(function (a, p) { return a + p.n; }, 0) || 1, R = 80, C = 2 * Math.PI * R, off = 0, s = '<svg viewBox="0 0 210 210" role="img" aria-label="Komposisi">';
  s += '<circle cx="105" cy="105" r="' + R + '" fill="none" stroke="#EEF2F7" stroke-width="30"/>';
  parts.forEach(function (p) { if (!p.n) return; var len = p.n / tot * C; s += '<circle cx="105" cy="105" r="' + R + '" fill="none" stroke="' + p.w + '" stroke-width="30" stroke-dasharray="' + len + ' ' + (C - len) + '" stroke-dashoffset="' + (-off) + '" transform="rotate(-90 105 105)"><title>' + h(p.l) + ': ' + p.n + '</title></circle>'; off += len; });
  s += '<text x="105" y="104" text-anchor="middle" font-size="30" font-weight="700" fill="#004378" style="font-family:Inter,sans-serif">' + tengah + '</text><text x="105" y="126" text-anchor="middle" font-size="13" fill="#414750" font-weight="600">' + h(sub || '') + '</text></svg>';
  return '<div class="donat-bungkus">' + s + '</div><div class="legenda-bulat">' + parts.map(function (p) { return '<span><i style="background:' + p.w + '"></i>' + h(p.l) + ' (' + p.n + ')</span>'; }).join('') + '</div>';
}
function garisTren(rows) {
  var W = 360, H = 220, L = 30, R = 8, T = 12, B = 28, pts = rows.filter(function (r) { return r.hadir != null; });
  if (pts.length < 1) return kosongHtml('Belum ada data tren', 'Tren muncul setelah data presensi tersedia.');
  var mx = 100, n = rows.length, sx = function (i) { return L + (n > 1 ? i * (W - L - R) / (n - 1) : 0); }, sy = function (v) { return T + (H - T - B) * (1 - v / mx); };
  var s = '<svg class="garis-svg" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Tren kehadiran bulanan">';
  [0, 25, 50, 75, 100].forEach(function (g) { s += '<line x1="' + L + '" x2="' + (W - R) + '" y1="' + sy(g) + '" y2="' + sy(g) + '" stroke="#E2E8F0" stroke-dasharray="3 4"/><text x="' + (L - 6) + '" y="' + (sy(g) + 4) + '" text-anchor="end" font-size="10" fill="#64748B">' + g + '</text>'; });
  function jalur(key, w, area) {
    var d = '', first = null, last = null; rows.forEach(function (r, i) { if (r[key] == null) return; d += (d ? 'L' : 'M') + sx(i) + ' ' + sy(r[key]); if (first === null) first = i; last = i; });
    if (!d) return ''; var o = '';
    if (area) o += '<path d="' + d + 'L' + sx(last) + ' ' + sy(0) + 'L' + sx(first) + ' ' + sy(0) + 'Z" fill="' + w + '" fill-opacity=".13"/>';
    o += '<path d="' + d + '" fill="none" stroke="' + w + '" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/>';
    rows.forEach(function (r, i) { if (r[key] != null) o += '<circle cx="' + sx(i) + '" cy="' + sy(r[key]) + '" r="3.6" fill="' + w + '"><title>' + labelBulan(r.bulan) + ': ' + r[key] + '%</title></circle>'; });
    return o;
  }
  var w = '#005B9F'; s += jalur('hadir', '#005B9F', true); w = '#F59E0B'; s += jalur('tidak', '#F59E0B', false);
  rows.forEach(function (r, i) { s += '<text x="' + sx(i) + '" y="' + (H - 8) + '" text-anchor="middle" font-size="11" fill="#64748B">' + BLN3[+r.bulan.slice(5) - 1] + '</text>'; });
  return s + '</svg><div class="legenda-bulat"><span><i style="background:#005B9F"></i>Kehadiran (%)</span><span><i style="background:#F59E0B"></i>Ketidakhadiran (%)</span></div>';
}

/* ---------- dokumen cetak (PDF lewat dialog cetak peramban) + QR verifikasi ---------- */
function urlVerifikasi(kode) { return location.href.split('#')[0] + '#/verifikasi/' + kode; }
function bukaJendelaCetak() { var w = window.open('', '_blank'); if (w) w.document.write('<p style="font-family:sans-serif;padding:24px">Menyiapkan dokumen…</p>'); return w; }
function isiJendelaCetak(w, judul, badan) {
  var css = 'body{font-family:"Plus Jakarta Sans","Segoe UI",Arial,sans-serif;color:#1E293B;margin:0;padding:28px 34px;font-size:12.5px;line-height:1.5}h1{font-size:18px;margin:0}h2{font-size:15px;margin:18px 0 6px}.kop{display:flex;justify-content:space-between;align-items:center;border-bottom:3px double #005B9F;padding-bottom:10px;margin-bottom:16px}.kop small{color:#64748B}table{width:100%;border-collapse:collapse;margin:8px 0}th,td{border:1px solid #CBD5E1;padding:5px 8px;text-align:left;vertical-align:top}th{background:#F1F5F9;font-size:11.5px}.kanan{text-align:right}.ttd{display:flex;justify-content:space-between;gap:20px;margin-top:28px}.ttd>div{width:48%;text-align:center}.qr{display:flex;gap:14px;align-items:center;margin-top:24px;border:1px solid #CBD5E1;border-radius:8px;padding:10px 14px;font-size:11px}.qr svg{flex:none}.kode{font-family:Consolas,monospace;font-size:14px;font-weight:700;letter-spacing:1px}@page{margin:14mm}@media print{.nonprint{display:none}}';
  var html = '<!doctype html><html lang="id"><head><meta charset="utf-8"><title>' + h(judul) + '</title><style>' + css + '</style></head><body><div class="nonprint" style="background:#E6F3FD;padding:10px 14px;border-radius:8px;margin-bottom:14px">Dialog cetak akan terbuka otomatis. Pilih <b>Simpan sebagai PDF</b> sebagai printer. <button onclick="print()">Cetak / Simpan PDF</button></div>' + badan + '<script>setTimeout(function(){print()},500)<\/script></body></html>';
  if (!w || w.closed) { Toast.tampil('Jendela cetak diblokir peramban. Izinkan pop-up untuk situs ini lalu coba lagi.', 'galat'); return; }
  w.document.open(); w.document.write(html); w.document.close();
}
function blokQR(kode, ket) { return '<div class="qr">' + QR.svg(urlVerifikasi(kode), 96) + '<div><b>Dokumen terverifikasi elektronik</b><br>Pindai kode QR atau buka alamat berikut untuk memeriksa keaslian dokumen.<br><span class="kode">' + h(kode) + '</span><br><small>' + h(urlVerifikasi(kode)) + '</small>' + (ket ? '<br>' + h(ket) : '') + '</div></div>'; }
