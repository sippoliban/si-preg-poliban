/* app.js — router hash, kerangka aplikasi, login/logout, delegasi event */
'use strict';
var Router = {
  id: null, def: null, S: null, d: null, ver: 0, pernah: {}, izin: {},
  ctx: function () { return { id: Router.id, S: Router.S, d: Router.d, ulang: function () { Router.tampil(); } }; },
  ke: function (id) { if (location.hash === '#/' + id) Router.tampil(); else location.hash = '#/' + id; },
  badge: function () { var n = (Boot.badge && Boot.badge.persetujuan) || 0, e = $('#b-persetujuan'); if (e) { e.textContent = n; e.hidden = !n; } },
  tampil: function () {
    var id = (location.hash.match(/^#\/([\w-]+)/) || [])[1] || Boot.awal;
    if (!Router.izin[id] || !HAL[id]) { if (id !== Boot.awal) { location.replace('#/' + Boot.awal); return; } }
    var def = HAL[id], S = St(id, def.st), my = ++Router.ver, kartu = $('#isi'), ganti = Router.id !== id;
    Router.id = id; Router.def = def; Router.S = S;
    document.title = def.judul + ' — SI-PREG POLIBAN';
    $$('.m-item,.m-sub a').forEach(function (a) { var on = a.dataset.id === id; a.classList.toggle('aktif', on); if (on) { a.setAttribute('aria-current', 'page'); var g = a.closest('.m-sub'); if (g) { g.hidden = false; var b = g.previousElementSibling; if (b) b.setAttribute('aria-expanded', 'true'); } } else a.removeAttribute('aria-current'); });
    var list = def.muat(S), bar = $('#bar-muat');
    function gambar(d) {
      if (my !== Router.ver) return;
      var aktif = document.activeElement, fid = aktif && aktif.id && aktif.closest('#isi-hal') ? aktif.id : null, ss = fid && aktif.selectionStart != null ? [aktif.selectionStart, aktif.selectionEnd] : null, sy = window.scrollY;
      Router.d = d; $('#isi-hal').innerHTML = def.render(d, S); kartu.classList.remove('memuat-ulang');
      if (ganti || !Router.pernah[id]) { $('#isi-hal').classList.remove('hal-masuk'); void $('#isi-hal').offsetWidth; $('#isi-hal').classList.add('hal-masuk'); }
      Router.pernah[id] = 1; bar.style.width = '100%'; setTimeout(function () { bar.style.opacity = 0; bar.style.width = 0; }, 200);
      if (fid) { var e = document.getElementById(fid); if (e) { e.focus(); if (ss && e.setSelectionRange) try { e.setSelectionRange(ss[0], ss[1]); } catch (x) { } } }
      else if (ganti) { kartu.focus({ preventScroll: true }); window.scrollTo(0, 0); } else window.scrollTo(0, sy);
      if (def.aksi && def.aksi.siap) def.aksi.siap(Router.ctx());
      if (!def.id) return;
    }
    if (!list.length) { gambar([]); return; }
    var tunda = setTimeout(function () { if (my === Router.ver) { if (!Router.pernah[id] || ganti) { $('#isi-hal').innerHTML = skeleton(); } else kartu.classList.add('memuat-ulang'); bar.style.opacity = 1; bar.style.width = '65%'; } }, 140);
    Data.muat(list, function (baru) { if (my === Router.ver) gambar(baru); }).then(function (d) { clearTimeout(tunda); gambar(d); })
      .catch(function (e) { clearTimeout(tunda); if (my !== Router.ver) return; kartu.classList.remove('memuat-ulang'); if (e.code === 'AUTH_REQUIRED') return; $('#isi-hal').innerHTML = '<div class="kosong">' + Ik('kosong') + '<b>Gagal memuat halaman</b><div>' + h(e.message) + '</div><p><button class="btn utama" data-a="coba-lagi">Coba lagi</button></p></div>'; bar.style.width = 0; });
  }
};

/* ---------- kerangka ---------- */
function bangunMenu(menu) {
  Router.izin = { saya: 1 }; var s = '<div class="merek"><span class="tile">' + Ik('gedung') + '</span><div><b>INTRA POLIBAN</b><small>SIMPEG &amp; Presensi</small></div></div>';
  menu.forEach(function (m) {
    if (m.grup) {
      var gid = 'g-' + m.grup.toLowerCase(); s += '<button class="m-grup" aria-expanded="true" aria-controls="' + gid + '" data-a="grup">' + Ik(m.ikon) + '<span>' + h(m.grup) + '</span>' + Ik('panah', 'panah') + '</button><div class="m-sub" id="' + gid + '">';
      m.item.forEach(function (i) { Router.izin[i.id] = 1; s += '<a href="#/' + i.id + '" data-id="' + i.id + '" data-label="' + h(i.label.toLowerCase()) + '">' + h(i.label) + (i.badge ? '<span class="lencana" id="b-' + i.badge + '" hidden>0</span>' : '') + '</a>'; });
      s += '</div>';
    } else { Router.izin[m.id] = 1; s += '<a class="m-item" href="#/' + m.id + '" data-id="' + m.id + '" data-label="' + h(m.label.toLowerCase()) + '">' + Ik(m.ikon) + '<span>' + h(m.label) + '</span></a>'; }
  });
  $('#menu').innerHTML = s;
}
function bukaDrawer(b) { $('#samping').classList.toggle('buka', b); $('#tirai').hidden = !b; $('#burger').setAttribute('aria-expanded', b); }
function masukApp(boot) {
  Boot = boot; Me = boot.me; $('#masuk').hidden = true; $('#app').hidden = false;
  $('#u-nama').textContent = Me.nama; $('#u-nip').textContent = Me.nip; $('#u-avatar').textContent = inisial(Me.nama); $('#badge-demo').hidden = !API.demo;
  bangunMenu(boot.menu); Router.badge();
  if (!/^#\/[\w-]+/.test(location.hash)) location.replace('#/' + boot.awal);
  Router.tampil();
}
function tandaAman() {
  var aman = location.protocol === 'https:' || /^(localhost|127\.0\.0\.1)$/.test(location.hostname) || location.protocol === 'file:', v = $('#verif'), t = $('#verif-teks');
  v.classList.toggle('waspada', !aman); t.textContent = aman ? 'Verifikasi Keamanan Sesi Aplikasi' : 'Koneksi tidak terenkripsi (HTTP) — jangan masukkan kata sandi';
}
function keLogin(pesan) {
  Sesi.hapus(); Data.bersihkan(); HST = {}; Router.id = null; Router.pernah = {}; Router.ver++; $('#app').hidden = true; $('#masuk').hidden = false; document.title = 'Masuk — SI-PREG POLIBAN'; bukaDrawer(false);
  if (location.hash) history.replaceState(null, '', location.pathname);
  var g = $('#gal-masuk'); if (pesan) { g.textContent = pesan; g.hidden = false; } else g.hidden = true;
  $('#in-sandi').value = ''; try { var n = localStorage.getItem('sipreg.nip'); if (n) { $('#in-nip').value = n; $('#in-ingat').checked = true; } } catch (e) { } tandaAman(); setTimeout(function () { ($('#in-nip').value ? $('#in-sandi') : $('#in-nip')).focus(); }, 50); infoDemo();
}
function infoDemo() {
  var dg = $('#diagnosa-baris'); if (dg) dg.hidden = API.demo;
  if (!API.demo) return; var d = $('#demo-info'); API.siapDemo().then(function () {
    d.hidden = false; d.innerHTML = '<b>Mode demo</b> — data contoh fiktif, tersimpan di peramban ini. Kata sandi semua akun: <code>Demo12345</code><br>' + (window.DEMO_AKUN || []).map(function (a) { return '<button type="button" data-isi="' + a[1] + '">' + h(a[0]) + '</button>'; }).join('') + '<br><button type="button" data-a="reset-demo" style="margin-top:6px">Reset data demo</button>';
  });
}
function mulaiMasuk(e) {
  e.preventDefault(); var nip = $('#in-nip').value.trim(), sandi = $('#in-sandi').value, g = $('#gal-masuk'), b = $('#btn-masuk');
  if (!nip || !sandi) { g.textContent = 'NIP dan kata sandi wajib diisi.'; g.hidden = false; return; }
  g.hidden = true; b.disabled = true; b.innerHTML = '<span class="putar"></span>';
  try { if ($('#in-ingat').checked) localStorage.setItem('sipreg.nip', nip); else localStorage.removeItem('sipreg.nip'); } catch (e) { }
  var bln = bulanIni();
  API.panggil('auth.login', { nip: nip, sandi: sandi, _sesudah: [['auth.boot', {}], ['dash.data', { bulan: bln, jenis: 'Semua' }]] }).then(function (r) {
    Sesi.set(r.data.token); var bt = r.sesudah && r.sesudah[0];
    if (r.sesudah && r.sesudah[1] && r.sesudah[1].ok) Data.c[Data.kunci('dash.data', { bulan: bln, jenis: 'Semua' })] = { t: Date.now(), d: r.sesudah[1].data };   // dasbor langsung siap (tab Kehadiran)
    if (bt && bt.ok) return bt.data; return API.panggil('auth.boot').then(function (x) { return x.data; });
  }).then(function (boot) { b.disabled = false; b.innerHTML = '<span>Masuk</span>'; masukApp(boot); })
    .catch(function (er) { b.disabled = false; b.innerHTML = '<span>Masuk</span>'; g.textContent = er.message; g.hidden = false; $('#in-sandi').select(); });
}
function dialogGantiSandi() {
  $('#menu-pengguna').hidden = true;
  Modal.form({ judul: 'Ganti Kata Sandi', isi: fld('Kata sandi lama', inp('lama', '', { type: 'password', ac: 'current-password' }), { wajib: 1 }) + fld('Kata sandi baru (min. 8 karakter, huruf & angka)', inp('baru', '', { type: 'password', ac: 'new-password' }), { wajib: 1 }) + fld('Ulangi kata sandi baru', inp('ulang', '', { type: 'password', ac: 'new-password' }), { wajib: 1 }),
    kirim: function (v) { if (v.baru !== v.ulang) return Promise.reject(Object.assign(new Error('Pengulangan kata sandi tidak sama.'), { fields: { ulang: 'Tidak sama' } })); return API.panggil('auth.gantiSandi', { lama: v.lama, baru: v.baru }); }, selesai: function () { Toast.tampil('Kata sandi diganti.', 'sukses'); } });
}

/* ---------- delegasi event ---------- */
document.addEventListener('click', function (e) {
  var pop = $('#menu-pengguna'); if (pop && !pop.hidden && !e.target.closest('#menu-pengguna') && !e.target.closest('#btn-pengguna')) pop.hidden = true;
  if (e.target.closest('[data-isi]')) { var b = e.target.closest('[data-isi]'); $('#in-nip').value = b.dataset.isi; $('#in-sandi').value = 'Demo12345'; $('#in-sandi').focus(); return; }
  var el = e.target.closest('[data-a]'); if (!el) { if (e.target.closest('.m-sub a,.m-item')) bukaDrawer(false); return; }
  var a = el.dataset.a, S = Router.S;
  switch (a) {
    case 'm-tutup': Modal.tutup(); return;
    case 'keluar': keLogin(); return;
    case 'ganti-sandi': dialogGantiSandi(); return;
    case 'reset-demo': DemoServer.reset(); Toast.tampil('Data demo direset.', 'sukses'); return;
    case 'tutup-verif': e.preventDefault(); history.replaceState(null, '', location.pathname); location.reload(); return;
    case 'diagnosa': {
      var k = Modal.buka(Modal.kepala('Diagnosa koneksi backend') + '<div id="dg-isi"><div class="skel skel-b"></div><div class="skel skel-b"></div></div><div class="modal-kaki"><button class="btn" data-a="m-tutup">Tutup</button></div>');
      API.diagnosa().then(function (hs) {
        $('#dg-isi', k).innerHTML = hs.map(function (x) { return '<div class="' + (x.ok ? 'kotak-info hijau' : 'kotak-info merah') + '" style="align-items:flex-start">' + Ik(x.ok ? 'cek' : 'silang') + '<div><b>' + h(x.judul) + '</b><br><span style="font-weight:500;font-size:13px">' + h(x.ket) + '</span>' + (x.link ? '<br><a class="btn kecil" style="margin-top:8px" href="' + h(x.link) + '" target="_blank" rel="noopener">Buka ?ping di tab baru</a>' : '') + '</div></div>'; }).join('') + (hs.every(function (x) { return x.ok; }) ? '<p class="sub-teks">Backend sehat. Jika login tetap gagal, periksa NIP/sandi (sandi admin ada di Log eksekusi saat setup).</p>' : '<p class="sub-teks">Perbaiki butir merah dari atas ke bawah; yang pertama biasanya akar masalahnya.</p>');
      });
      return;
    }
    case 'coba-lagi': Router.tampil(); return;
    case 'bantuan': Modal.buka(Modal.kepala('Bantuan') + '<p>Kendala masuk atau data tidak sesuai? Hubungi <b>Admin Kepegawaian</b> Poliban. Lupa kata sandi: minta reset melalui Super Admin.</p><ul style="padding-left:18px;line-height:1.8"><li>Atasan langsung otomatis dapat memantau dan menyetujui pengajuan bawahannya.</li><li>Pengajuan cuti memotong kuota hanya setelah disetujui.</li><li>Dokumen ber-QR dapat diperiksa keasliannya lewat pemindaian kode QR.</li></ul><div class="modal-kaki"><button class="btn utama" data-a="m-tutup">Mengerti</button></div>'); return;
    case 'grup': { var ex = el.getAttribute('aria-expanded') === 'true'; el.setAttribute('aria-expanded', !ex); el.nextElementSibling.hidden = ex; return; }
    case 'hal': if (!el.disabled) { S.page = +el.dataset.v; Router.tampil(); } return;
    case 'bln': if (!el.disabled) { S.bulan = geserBulan(S.bulan, +el.dataset.v); S.page = 1; Router.tampil(); } return;
  }
  var f = Router.def && Router.def.aksi && Router.def.aksi[a]; if (f) { if (el.tagName === 'A') e.preventDefault(); f(Router.ctx(), el, e); }
});
document.addEventListener('keydown', function (e) { if ((e.key === 'Enter' || e.key === ' ') && e.target.matches && e.target.matches('.bar[data-a]')) { e.preventDefault(); e.target.dispatchEvent(new MouseEvent('click', { bubbles: true })); } });
function ubahFilter(el) {
  var S = Router.S; if (!S) return; var k = el.dataset.f, v = el.value; if (k === 'per') v = +v; S[k] = v; if (k !== 'page') S.page = 1; Router.tampil();
}
var ubahTunda = debounce(ubahFilter, 230);
document.addEventListener('input', function (e) { if (e.target.matches && e.target.matches('input[data-f]')) ubahTunda(e.target); });
document.addEventListener('change', function (e) {
  var t = e.target; if (t.matches && t.matches('select[data-f]')) ubahFilter(t);
  else if (t.matches && t.matches('[data-c]') && Router.def && Router.def.aksi && Router.def.aksi[t.dataset.c]) Router.def.aksi[t.dataset.c](Router.ctx(), t);
});
['dragover', 'drop'].forEach(function (n) {
  document.addEventListener(n, function (e) {
    var z = e.target.closest && e.target.closest('.zona-taruh'); if (!z) return; e.preventDefault();
    if (n === 'drop') { var inp = $('input[type=file]', z); if (inp && e.dataTransfer.files.length) { inp.files = e.dataTransfer.files; inp.dispatchEvent(new Event('change', { bubbles: true })); } }
  });
});
function kodeVerifikasi() { var m = location.hash.match(/^#\/verifikasi\/([A-Za-z0-9\-]{4,20})/); return m ? m[1].toUpperCase() : null; }
function tampilVerifikasi(kode) {
  $('#masuk').hidden = true; $('#app').hidden = true; $('#verifikasi').hidden = false; var el = $('#verifikasi-isi');
  el.innerHTML = '<div class="verifikasi"><div class="skel skel-h" style="margin:0 auto 18px"></div><div class="skel skel-b"></div></div>';
  API.panggil('dok.verifikasi', { kode: kode }).then(function (r) {
    var d = r.data, kembali = '<p style="margin-top:22px"><a href="#/" data-a="tutup-verif" class="btn">Ke aplikasi</a></p>';
    if (!d.valid) { el.innerHTML = '<div class="verifikasi"><div class="cap no">' + Ik('silang') + '</div><h2>Dokumen tidak ditemukan</h2><p class="sub-teks">Kode <b>' + h(kode) + '</b> tidak terdaftar. Dokumen mungkin palsu, salah ketik, atau berasal dari sistem lain.</p>' + kembali + '</div>'; return; }
    var rg = d.ringkas || {}, baris = [['Kode', d.kode], ['Jenis', d.judul], ['Periode', d.periode], ['Diterbitkan', (d.dibuat || '').slice(0, 16)], ['Penerbit', d.penerbit]];
    if (d.jenis === 'PENGAJUAN') baris.push(['Pegawai', rg.nama + ' (' + rg.nip + ')'], ['Keperluan', labelJenis(rg.jenis) + ', ' + tglID(rg.mulai) + ' s.d. ' + tglID(rg.selesai) + ' (' + rg.hari + ' hari kerja)']);
    else baris.push(['Cakupan', angka(rg.pegawai) + ' pegawai, ' + angka(rg.totalHari) + ' hari-pegawai']);
    el.innerHTML = '<div class="verifikasi"><div class="cap ok">' + Ik('cek') + '</div><h2>Dokumen terdaftar &amp; asli</h2><p class="sub-teks">Dokumen ini tercatat resmi pada sistem SIP Hadir POLIBAN.</p><dl>' + baris.map(function (b) { return '<dt>' + h(b[0]) + '</dt><dd>' + h(b[1]) + '</dd>'; }).join('') + '</dl>' + kembali + '</div>';
  }).catch(function (e) { el.innerHTML = '<div class="verifikasi"><div class="cap no">' + Ik('silang') + '</div><h2>Gagal memeriksa</h2><p class="sub-teks">' + h(e.message) + '</p></div>'; });
}
window.addEventListener('hashchange', function () { var k = kodeVerifikasi(); if (k) { tampilVerifikasi(k); return; } if (!$('#verifikasi').hidden) { $('#verifikasi').hidden = true; if (Sesi.get() && Boot.me) $('#app').hidden = false; else { $('#masuk').hidden = false; } } if (!$('#app').hidden) Router.tampil(); });
document.addEventListener('sipreg:sesi-habis', function () { if (!$('#app').hidden) { keLogin('Sesi Anda berakhir. Silakan masuk kembali.'); } });
window.addEventListener('offline', function () { Toast.tampil('Anda sedang offline. Perubahan tidak dapat disimpan.', 'peringatan'); });
window.addEventListener('online', function () { Toast.tampil('Kembali online.', 'sukses'); });

/* ---------- inisialisasi ---------- */
(function () {
  $('#form-masuk').addEventListener('submit', mulaiMasuk);
  $('#mata').addEventListener('click', function () { var i = $('#in-sandi'), s = i.type === 'password'; i.type = s ? 'text' : 'password'; this.setAttribute('aria-label', s ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'); });
  $('#burger').addEventListener('click', function () { bukaDrawer(!$('#samping').classList.contains('buka')); });
  $('#tirai').addEventListener('click', function () { bukaDrawer(false); });
  $('#btn-pengguna').addEventListener('click', function () { var p = $('#menu-pengguna'); p.hidden = !p.hidden; this.setAttribute('aria-expanded', !p.hidden); });
  $('#cari-menu').addEventListener('input', function () {
    var q = this.value.trim().toLowerCase();
    $$('#menu a').forEach(function (a) { var on = !q || a.dataset.label.indexOf(q) >= 0; a.style.display = on ? '' : 'none'; });
    $$('#menu .m-sub').forEach(function (g) { var ada = $$('a', g).some(function (a) { return a.style.display !== 'none'; }); g.hidden = q ? !ada : g.hidden; g.previousElementSibling.style.display = (!q || ada) ? '' : 'none'; });
  });
  var pf = function (e) { var a = e.target.closest && e.target.closest('#menu a[data-id]'); if (!a || !HAL[a.dataset.id]) return; var d = HAL[a.dataset.id]; try { var l = d.muat(St(a.dataset.id, d.st)); if (l.length) Data.prefetch(l); } catch (x) { } };
  $('#menu').addEventListener('mouseover', pf); $('#menu').addEventListener('touchstart', pf, { passive: true }); $('#menu').addEventListener('focusin', pf);
  document.addEventListener('visibilitychange', function () { if (!document.hidden && !$('#app').hidden && Router.id) { Data.c = {}; Router.tampil(); } });
  if (kodeVerifikasi()) { tampilVerifikasi(kodeVerifikasi()); return; }
  if (Sesi.get()) {
    API.panggil('auth.boot').then(function (r) { masukApp(r.data); }).catch(function () { $('#masuk').hidden = false; keLogin(); });
  } else { $('#masuk').hidden = false; tandaAman(); infoDemo(); try { var n0 = localStorage.getItem('sipreg.nip'); if (n0) { $('#in-nip').value = n0; $('#in-ingat').checked = true; } } catch (e) { } }
  if ('serviceWorker' in navigator && /^https:|localhost|127\.0\.0\.1/.test(location.protocol + location.hostname)) navigator.serviceWorker.register('sw.js').catch(function () { });
})();
