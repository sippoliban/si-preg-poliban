/* halaman.js — seluruh halaman aplikasi. Tiap halaman: {judul, st, muat(S), render(d,S), aksi{}} */
'use strict';
var Me = {}, Boot = {};
var JENIS_AJU = ['Cuti', 'Sakit', 'Izin', 'Dinas Luar', 'Tugas Belajar'];
var STATUS_PEG = ['CPNS', 'PNS', 'PPPK', 'Honorer'];
function cocok(teks, q) { return !q || String(teks).toLowerCase().indexOf(q.toLowerCase()) >= 0; }
function sandiKotak(judul, nip, sandi, ket) {
  Modal.buka(Modal.kepala(judul) + '<p>Berikan kata sandi sementara ini kepada <b>' + h(nip) + '</b>. Kata sandi <b>hanya tampil sekali</b> dan tidak disimpan dalam bentuk terbaca.</p><div class="sandi-kotak" id="sk">' + h(sandi) + '</div><p class="sub-teks">' + h(ket || 'Minta pengguna menggantinya setelah masuk (menu profil → Ganti kata sandi).') + '</p><div class="modal-kaki"><button class="btn" id="sk-salin">Salin</button><button class="btn utama" data-a="m-tutup">Selesai</button></div>');
  $('#sk-salin').onclick = function () { navigator.clipboard && navigator.clipboard.writeText(sandi).then(function () { Toast.tampil('Disalin', 'sukses'); }); };
}
function dataBerkas(file) { return new Promise(function (ok, no) { var r = new FileReader(); r.onload = function () { ok(String(r.result).split(',')[1]); }; r.onerror = function () { no(new Error('Gagal membaca berkas.')); }; r.readAsDataURL(file); }); }

/* ===================== BERANDA SAYA ===================== */

/* ===================== DASHBOARD ===================== */

/* ===================== PEGAWAI ===================== */
function formPegawai(p, pilihan, units) {
  p = p || {}; var baru = !p.nip;
  return '<div class="grid-fld">' + fld('NIP / ID Pegawai', inp('nip', p.nip, { ro: !baru, mode: 'numeric', max: 30 }), { wajib: 1, id: 'f-nip' }) + fld('Nama (beserta gelar)', inp('nama', p.nama, { max: 150 }), { wajib: 1, id: 'f-nama' }) +
    fld('Pangkat / Gol', inp('pangkatGol', p.pangkatGol, { ph: 'mis. III/d', max: 30 })) + fld('Status Kepegawaian', sel('status', STATUS_PEG, p.status || 'PNS'), { wajib: 1 }) + fld('Jenis', sel('jenis', ['Dosen', 'Tendik'], p.jenis || 'Dosen'), { wajib: 1 }) +
    fld('Jabatan', inp('jabatan', p.jabatan, { max: 150 })) + fld('TMT Jabatan', inp('tmtJabatan', p.tmtJabatan, { type: 'date' })) + fld('Unit Kerja / Homebase', '<input class="in" name="unit" list="dl-unit" value="' + h(p.unit || '') + '" maxlength="150"><datalist id="dl-unit">' + units.map(function (u) { return '<option value="' + h(u) + '">'; }).join('') + '</datalist>') +
    fld('Atasan Langsung', '<select class="sel" name="atasan"><option value="">— tidak ada —</option>' + pilihan.map(function (x) { return '<option value="' + h(x.nip) + '"' + (x.nip === p.atasan ? ' selected' : '') + '>' + h(x.nama) + ' — ' + h(x.jabatan || x.nip) + '</option>'; }).join('') + '</select>') +
    fld('No. HP (WhatsApp)', inp('hp', p.hp, { mode: 'tel', ph: '08xxxxxxxxxx', max: 20 })) + fld('Email', inp('email', p.email, { type: 'email', max: 120 })) + '</div>';
}
function dialogPegawai(c, p) {
  Data.muat([['pegawai.pilihan', {}], ['organisasi.list', {}], ['pegawai.semua', {}]]).then(function (d) {
    var units = Array.from(new Set(d[1].rows.map(function (o) { return o.nama; }).concat(d[2].rows.map(function (x) { return x.unit; }).filter(Boolean))));
    Modal.form({ judul: p ? 'Ubah Data Pegawai' : 'Tambah Pegawai', lebar: true, isi: formPegawai(p, d[0].rows, units), kirim: function (v) { return Data.T('pegawai.simpan', v); },
      selesai: function (r) { c.ulang(); if (r.data.sandiAwal) sandiKotak('Akun pegawai dibuat', r.data.nip, r.data.sandiAwal); else Toast.tampil('Data pegawai disimpan.', 'sukses'); } });
  }).catch(function (e) { Toast.tampil(e.message, 'galat'); });
}
function dialogImpor(c) {
  var peta = { nip: ['nip', 'nomorindukpegawai', 'nomorinduk', 'nippegawai', 'nipnik', 'id', 'idpegawai', 'nik'], nama: ['nama', 'namapegawai', 'namalengkap', 'namadosen', 'namatendik'], pangkatGol: ['pangkatgol', 'pangkatgolongan', 'golongan', 'gol', 'pangkat', 'golru', 'golonganruang'], status: ['status', 'statuskepegawaian', 'statuspegawai', 'jenispegawai', 'statuspns'], jenis: ['jenis', 'kategori', 'kategoripegawai', 'dosentendik', 'jenisptk', 'ptk'], jabatan: ['jabatan', 'namajabatan', 'jabatanfungsional'], tmtJabatan: ['tmtjabatan', 'tmt'], unit: ['unit', 'unitkerja', 'homebase', 'unitorganisasi', 'prodi', 'jurusan', 'unitprodi', 'satker'], atasan: ['atasan', 'nipatasan', 'atasanlangsung', 'nipatasanlangsung'], hp: ['hp', 'nohp', 'nomorhp', 'telepon', 'telp', 'whatsapp', 'wa', 'nowa'], email: ['email', 'surel', 'emailkantor'] };
  var kecuali = { nip: ['atasan'], nama: ['atasan', 'ibu', 'ayah', 'jabatan'], status: ['aktif'], jenis: ['kelamin', 'jabatan'], jabatan: ['tmt', 'atasan'], unit: ['atasan'], pangkatGol: ['tmt'] };
  var rows = null;
  var k = Modal.buka(Modal.kepala('Impor Pegawai Massal') + '<p class="sub-teks">Unggah <b>.xlsx</b> atau <b>.csv</b>. Judul kolom dikenali otomatis (urutan bebas, boleh ada judul laporan di atasnya): NIP, Nama, Pangkat/Gol, Status, Jenis, Jabatan, TMT Jabatan, Unit, Atasan (NIP), HP, Email. Aman diulang: NIP yang sudah ada hanya diperbarui.</p>' +
    '<p style="margin:0 0 10px"><button type="button" class="btn kecil" id="im-templat">' + Ik('unduh') + 'Unduh templat Excel</button></p>' +
    '<label class="zona-taruh" id="zt"><input type="file" id="berkas" accept=".xlsx,.csv" hidden>' + Ik('unggah') + '<div><b>Pilih berkas</b> atau jatuhkan di sini</div></label><div id="im-hasil" style="margin-top:12px"></div><div class="modal-kaki"><button class="btn" data-a="m-tutup">Tutup</button><button class="btn" id="im-cek" disabled>Periksa (simulasi)</button><button class="btn utama" id="im-ok" disabled>Impor</button></div>', true);
  $('#im-templat', k).onclick = function () { unduhXlsx('templat-impor-pegawai', 'Pegawai', [['NIP', 'Nama', 'Pangkat/Gol', 'Status', 'Jenis', 'Jabatan', 'TMT Jabatan', 'Unit', 'Atasan (NIP)', 'HP', 'Email'], ['198001012005011001', 'Contoh Nama, S.T., M.T.', 'III/d', 'PNS', 'Dosen', 'Lektor', '2020-01-01', 'Jurusan Teknik Sipil', '', '081234567890', 'contoh@poliban.ac.id'], ['', '(hapus baris contoh ini; kolom NIP wajib berformat TEKS agar 18 digit tidak berubah)', '', 'PPPK', 'Tendik', '', '', '', '', '', '']]); };
  function ringkas(r) { return '<div class="info-biru"><b>' + r.tambah + '</b> pegawai baru · <b>' + r.perbarui + '</b> diperbarui · <b>' + r.galat.length + '</b> baris bermasalah</div>' + (r.galat.length ? '<div class="tabel-bungkus"><table class="tb"><thead><tr><th>Baris</th><th>NIP</th><th>Masalah</th></tr></thead><tbody>' + r.galat.slice(0, 15).map(function (g) { return '<tr><td>' + g.baris + '</td><td>' + h(g.nip) + '</td><td>' + h(g.pesan) + '</td></tr>'; }).join('') + '</tbody></table></div>' : ''); }
  $('#berkas', k).onchange = function (e) {
    var f = e.target.files[0]; if (!f) return; $('#im-hasil', k).innerHTML = '<div class="skel skel-b"></div>';
    XLSX_MINI.baca(f).then(function (raw) {
      var o = XLSX_MINI.keObjek(raw, peta, kecuali); rows = o.rows;
      if (o.kolom.nip === undefined || o.kolom.nama === undefined) {
        var terbaca = raw.slice(0, 6).filter(function (r) { return r.join('') !== ''; }).map(function (r, i) { return r.filter(Boolean).slice(0, 12).join(' | '); }).slice(0, 3);
        throw new Error('Kolom ' + (o.kolom.nip === undefined ? 'NIP' : '') + (o.kolom.nip === undefined && o.kolom.nama === undefined ? ' dan ' : '') + (o.kolom.nama === undefined ? 'Nama' : '') + ' tidak ditemukan. Baris-baris awal yang terbaca: «' + terbaca.join('» «') + '». Ubah judul kolom agar memuat kata "NIP" dan "Nama", atau unduh templat.');
      }
      var ilmiah = rows.filter(function (r) { return /^\d+(\.\d+)?e\+\d+$/i.test(r.nip); }).length;
      var petaNama = Object.keys(o.nama).map(function (x) { return x + ' ← "' + h(o.nama[x]) + '"'; }).join(', ');
      $('#im-hasil', k).innerHTML = '<div class="info-biru">' + Ik('info') + '<div>' + rows.length + ' baris terbaca dari <b>' + h(f.name) + '</b> (judul kolom di baris ' + o.baris + ').<br><small>Kolom dikenali: ' + petaNama + '</small></div></div>' + (ilmiah ? '<div class="info-merah">' + ilmiah + ' NIP terbaca sebagai angka ilmiah (mis. 1,99E+17): Excel sudah memotong digitnya. Ubah format kolom NIP menjadi <b>Teks</b>, ketik ulang NIP-nya, lalu simpan dan unggah lagi.</div>' : ''); $('#im-cek').disabled = false; $('#im-ok').disabled = false;
    }).catch(function (er) { rows = null; $('#im-hasil', k).innerHTML = '<div class="info-merah">' + h(er.message) + '</div>'; });
  };
  function jalan(dry) {
    var b = dry ? $('#im-cek') : $('#im-ok'); b.disabled = true;
    Data.T('pegawai.impor', { rows: rows, dry: dry }).then(function (r) {
      var d = r.data; $('#im-hasil', k).innerHTML = ringkas(d); b.disabled = false;
      if (!dry) {
        c.ulang(); Toast.tampil('Impor selesai: ' + d.tambah + ' baru, ' + d.perbarui + ' diperbarui.', 'sukses'); $('#im-ok').disabled = true; $('#im-cek').disabled = true;
        if (d.kredensial.length) { var kb = document.createElement('button'); kb.className = 'btn utama'; kb.innerHTML = Ik('unduh') + 'Unduh sandi awal (' + d.kredensial.length + ')'; kb.onclick = function () { unduhCsv('sandi-awal-pegawai', [['NIP', 'Nama', 'Sandi Awal']].concat(d.kredensial.map(function (x) { return [x.nip, x.nama, x.sandi]; }))); }; $('#im-hasil', k).appendChild(kb); $('#im-hasil', k).insertAdjacentHTML('beforeend', '<p class="sub-teks">Simpan berkas ini di tempat aman lalu hapus setelah dibagikan. Sandi tidak dapat dilihat lagi.</p>'); }
      }
    }).catch(function (er) { b.disabled = false; $('#im-hasil', k).innerHTML = '<div class="info-merah">' + h(er.message) + '</div>'; });
  }
  $('#im-cek').onclick = function () { jalan(true); }; $('#im-ok').onclick = function () { jalan(false); };
}

/* ---------- hari libur ---------- */
daftarHal('libur', {
  judul: 'Hari Libur', st: {}, muat: function () { return [['libur.list', {}]]; },
  render: function (d) { return judulHal('Hari Libur', '<button class="btn utama" data-a="baru">' + Ik('tambah') + 'Tambah Hari Libur</button>', 'Tanggal pada daftar ini tidak dihitung sebagai hari kerja (presensi, cuti, dan uang makan).') + '<div class="info-kuning">Lengkapi sesuai SKB 3 Menteri tentang hari libur nasional dan cuti bersama tahun berjalan.</div>' + tabel([{ h: 'Tanggal', c: function (x) { return tglID(x.tanggal); } }, { h: 'Keterangan', c: function (x) { return h(x.keterangan); } }, { h: '', cls: 'aksi', c: function (x) { return '<button class="ikon-btn" style="color:var(--galat)" data-a="hapus" data-v="' + x.tanggal + '" aria-label="Hapus ' + tglID(x.tanggal) + '">' + Ik('hapus') + '</button>'; } }], d[0].rows); },
  aksi: {
    baru: function (c) { Modal.form({ judul: 'Tambah Hari Libur', isi: fld('Tanggal', inp('tanggal', '', { type: 'date' }), { wajib: 1 }) + fld('Keterangan', inp('keterangan', '', { max: 100 }), { wajib: 1 }), kirim: function (v) { return Data.T('libur.simpan', v); }, selesai: function () { Toast.tampil('Hari libur disimpan.', 'sukses'); c.ulang(); } }); },
    hapus: function (c, el) { Modal.konfirm('Hapus hari libur', 'Tanggal ' + tglID(el.dataset.v) + ' akan dihitung sebagai hari kerja biasa.', 'Hapus', true).then(function () { return Data.T('libur.hapus', { tanggal: el.dataset.v }); }).then(function () { c.ulang(); }).catch(function (e) { if (e) Toast.tampil(e.message, 'galat'); }); }
  }
});

/* ===================== KEHADIRAN ===================== */
daftarHal('riwayat', {
  judul: 'Riwayat Perekaman Kehadiran', st: { bulan: bulanIni(), q: '', page: 1, per: 15 }, muat: function (S) { return [['presensi.riwayat', { bulan: S.bulan, q: S.q, page: S.page, per: S.per }]]; },
  render: function (d, S) { var D = d[0]; return headKehadiran() + tabKehadiran('riwayat') + '<div class="bbar-bulan">' + bulanSel(S.bulan) + '</div><div class="bar-filter"><div class="fld lebar"><label for="f-q">Nama atau NIP</label><input class="in pil" id="f-q" data-f="q" value="' + h(S.q) + '" placeholder="Cari…" autocomplete="off"></div></div>' + tabel([{ h: 'Tanggal', c: function (r) { return tglID(r.tanggal); } }, { h: 'Nama', c: function (r) { return '<span class="nama">' + h(r.nama) + '</span><small>' + h(r.nip) + '</small>'; } }, { h: 'Unit', c: function (r) { return h(r.unit); } }, { h: 'Masuk', c: function (r) { return (r.masuk || '—') + (r.tl ? ' ' + badge('Terlambat', 'kuning') : ''); } }, { h: 'Pulang', c: function (r) { return (r.pulang || '—') + (r.pa ? ' ' + badge('Awal', 'ungu') : ''); } }, { h: 'Sumber', c: function (r) { return h(r.sumber); } }], D.rows, { kosong: kosongHtml('Belum ada rekaman', 'Tidak ada data presensi pada bulan ini.') }) + paging(D.total, S.page, S.per); }
});
daftarHal('status', {
  judul: 'Status Kehadiran Pegawai', st: { bulan: bulanIni(), q: '', jenis: 'Semua', page: 1, per: 25 }, muat: function (S) { return [['presensi.status', { bulan: S.bulan, jenis: S.jenis }]]; },
  render: function (d, S) {
    var D = d[0], f = D.rows.filter(function (r) { return cocok(r.nama + ' ' + r.nip, S.q); }), hal = f.slice((S.page - 1) * S.per, S.page * S.per);
    var g = '<div class="tabel-bungkus"><table class="grid" aria-label="Status kehadiran per hari"><thead><tr><th></th>' + D.hari.map(function (x) { return '<th>' + x + '</th>'; }).join('') + '<th style="padding-left:8px">H</th></tr></thead><tbody>' + hal.map(function (r) { return '<tr><td class="nm"><b>' + h(r.nama) + '</b></td>' + r.s.split('').map(function (k, i) { var kls = k === '-' ? 'c-L' : k === '.' ? 'c-x' : 'c-' + k, ttl = (STATUS[k] ? STATUS[k][0] : k === '-' ? 'Libur / akhir pekan' : 'Belum berjalan') + ' · tgl ' + D.hari[i]; return '<td class="sel-n ' + kls + '" title="' + h(ttl) + '">' + (STATUS[k] && k !== 'L' && k !== '-' ? k : '') + '</td>'; }).join('') + '<td style="padding-left:8px;font-weight:700">' + (r.n.H || 0) + '</td></tr>'; }).join('') + '</tbody></table></div>';
    return '<div class="hal-kepala"><h1>Status Kehadiran Pegawai</h1>' + bulanSel(S.bulan) + '</div><div class="bar-filter"><div class="fld lebar"><label for="f-q">Nama atau NIP</label><input class="in pil" id="f-q" data-f="q" value="' + h(S.q) + '" placeholder="Cari…" autocomplete="off"></div><div class="fld"><label for="f-jenis">Jenis</label>' + sel('jenis', ['Semua', 'PNS', 'PPPK', 'Non ASN'], S.jenis, { data: 'data-f="jenis"' }) + '</div></div>' + legendaHtml(['H', 'D', 'C', 'S', 'T', 'I', 'A', 'B']) + '<div style="margin-top:12px">' + (hal.length ? g : kosongHtml('Tidak ada pegawai', '')) + '</div>' + paging(f.length, S.page, S.per);
  }
});

/* ---------- unggah presensi ---------- */

/* ---------- pengajuan ---------- */
function barisAju(a, o) {
  o = o || {}; return '<div class="aju"><div><div class="jdl">' + (o.nama ? h(a.nama) + ' · ' : '') + h(a.jenis) + ' ' + badgeAju(a.status) + '</div><small>' + tglID(a.mulai) + (a.mulai !== a.selesai ? ' – ' + tglID(a.selesai) : '') + ' · ' + a.hari + ' hari kerja' + (o.nama ? ' · ' + h(a.unit) : '') + '</small></div><div class="aksi-baris">' + (o.aksi || '') + '</div>' +
    '<div class="alasan">' + h(a.alasan) + (a.lampiran ? ' · <a href="' + h(a.lampiran) + '" target="_blank" rel="noopener">Lampiran</a>' : '') + (a.catatan ? '<br><b>Catatan atasan:</b> ' + h(a.catatan) : '') + '</div></div>';
}
daftarHal('persetujuan', {
  judul: 'Persetujuan', st: {}, muat: function () { return [['pengajuan.list', { scope: 'inbox' }], ['pengajuan.list', { scope: 'riwayat' }]]; },
  render: function (d) {
    var a = d[0].rows, r = d[1].rows.slice(0, 15);
    return headCuti() + tabCuti('persetujuan') + (a.length ? '<div class="daftar-baris">' + a.map(function (x) { return barisAju(x, { nama: 1, aksi: '<button class="btn kecil garis-bahaya" data-a="tolak" data-v="' + x.id + '">Tolak</button><button class="btn kecil utama" data-a="setuju" data-v="' + x.id + '">Setujui</button>' }); }).join('') + '</div>' : kosongHtml('Tidak ada pengajuan menunggu', 'Semua pengajuan sudah diputuskan.')) +
      (r.length ? '<h3 style="margin:26px 0 10px;font-size:15px">Keputusan terakhir</h3><div class="daftar-baris">' + r.map(function (x) { return barisAju(x, { nama: 1 }); }).join('') + '</div>' : '');
  },
  aksi: {
    setuju: function (c, el) { Modal.konfirm('Setujui pengajuan', 'Pegawai akan menerima pemberitahuan dan saldo cuti dipotong otomatis bila jenisnya cuti.', 'Setujui').then(function () { return Data.T('pengajuan.putus', { id: el.dataset.v, keputusan: 'Disetujui' }); }).then(function () { Toast.tampil('Pengajuan disetujui.', 'sukses'); Boot.badge.persetujuan = Math.max(0, Boot.badge.persetujuan - 1); Router.badge(); c.ulang(); }).catch(function (e) { if (e) Toast.tampil(e.message, 'galat'); }); },
    tolak: function (c, el) { Modal.form({ judul: 'Tolak Pengajuan', bahaya: true, label: 'Tolak', isi: fld('Alasan penolakan', area('catatan', '', 'Wajib diisi — akan dikirim ke pemohon'), { wajib: 1 }), kirim: function (v) { return Data.T('pengajuan.putus', { id: el.dataset.v, keputusan: 'Ditolak', catatan: v.catatan }); }, selesai: function () { Toast.tampil('Pengajuan ditolak.', 'sukses'); Boot.badge.persetujuan = Math.max(0, Boot.badge.persetujuan - 1); Router.badge(); c.ulang(); } }); }
  }
});
daftarHal('saldo', {
  judul: 'Saldo Cuti Pegawai', st: { q: '', page: 1, per: 15 }, muat: function () { return [['saldo.daftar', {}]]; },
  render: function (d, S) { var D = d[0], f = D.rows.filter(function (r) { return cocok(r.nama + r.nip, S.q); }); return judulHal('Saldo Cuti Pegawai ' + D.tahun, '', 'Kuota default diatur di Pengaturan Sistem. Ubah per pegawai bila ada penyesuaian.') + '<div class="bar-filter"><div class="fld lebar"><label for="f-q">Nama atau NIP</label><input class="in pil" id="f-q" data-f="q" value="' + h(S.q) + '" placeholder="Cari…" autocomplete="off"></div></div>' + tabel([{ h: 'Nama', c: function (r) { return '<span class="nama">' + h(r.nama) + '</span><small>' + h(r.nip) + '</small>'; } }, { h: 'Unit', c: function (r) { return h(r.unit); } }, { h: 'Kuota', cls: 'angka', c: function (r) { return r.kuota; } }, { h: 'Terpakai', cls: 'angka', c: function (r) { return r.terpakai; } }, { h: 'Sisa', cls: 'angka', c: function (r) { return '<b>' + r.sisa + '</b>'; } }, { h: '', cls: 'aksi', c: function (r) { return '<button class="ikon-btn" data-a="ubah" data-v="' + h(r.nip) + '" aria-label="Ubah kuota ' + h(r.nama) + '">' + Ik('edit') + '</button>'; } }], f.slice((S.page - 1) * S.per, S.page * S.per)) + paging(f.length, S.page, S.per); },
  aksi: { ubah: function (c, el) { var r = c.d[0].rows.filter(function (x) { return x.nip === el.dataset.v; })[0]; Modal.form({ judul: 'Kuota Cuti — ' + r.nama, isi: '<input type="hidden" name="nip" value="' + h(r.nip) + '"><input type="hidden" name="tahun" value="' + r.tahun + '">' + fld('Kuota ' + r.tahun + ' (hari)', inp('kuota', r.kuota, { type: 'number', mode: 'numeric' })), kirim: function (v) { return Data.T('saldo.simpan', v); }, selesai: function () { Toast.tampil('Kuota diperbarui.', 'sukses'); c.ulang(); } }); } }
});
daftarHal('catatan', {
  judul: 'Catatan Harian Pegawai', st: { bulan: bulanIni() }, muat: function (S) { return [['catatan.list', { bulan: S.bulan }]]; },
  render: function (d, S) { var rows = d[0].rows; return '<div class="hal-kepala"><h1>Catatan Harian Pegawai</h1>' + bulanSel(S.bulan) + '</div><div class="bar-aksi"><button class="btn utama" data-a="baru">' + Ik('tambah') + 'Catatan Baru</button></div>' + (rows.length ? rows.map(function (r) { return '<div class="catatan-kartu"><b>' + tglID(r.tanggal) + '</b><div>' + h(r.catatan) + '</div></div>'; }).join('') : kosongHtml('Belum ada catatan', 'Catat kegiatan kerja harian Anda.')); },
  aksi: { baru: function (c) { Modal.form({ judul: 'Catatan Harian', isi: fld('Tanggal', inp('tanggal', hariIni(), { type: 'date' }), { wajib: 1 }) + fld('Kegiatan', area('catatan', '', 'Apa yang Anda kerjakan hari ini?'), { wajib: 1 }), kirim: function (v) { return Data.T('catatan.simpan', v); }, selesai: function () { Toast.tampil('Catatan disimpan.', 'sukses'); c.ulang(); } }); } }
});

/* ---------- laporan ---------- */
function unitOpsi(rows) { return ['', ].concat(Array.from(new Set(rows.map(function (r) { return r.unit; }).filter(Boolean))).sort()).map(function (u) { return [u, u || 'Semua unit']; }); }
daftarHal('rekap', {
  judul: 'Laporan Rekapitulasi Bulanan', st: { bulan: bulanIni(), q: '', unit: '', jenis: 'Semua', page: 1, per: 15 }, muat: function (S) { return [['rekap.bulanan', { bulan: S.bulan, jenis: S.jenis }]]; },
  render: function (d, S) {
    var D = d[0], f = D.rows.filter(function (r) { return cocok(r.nama + r.nip, S.q) && (!S.unit || r.unit === S.unit); }), t = D.total;
    return '<div class="hal-kepala"><h1>Laporan Rekapitulasi Bulanan</h1>' + bulanSel(S.bulan) + '</div><div class="kpi-grid">' + kpi('Hari Kerja', D.hariKerja, 'berjalan', 'var(--primer)') + kpi('Hadir', angka(t.H), 'hari-pegawai', 'var(--hadir)') + kpi('Cuti, Sakit, Izin', angka(t.C + t.S + t.I), 'hari-pegawai', 'var(--cuti)') + kpi('Tidak Hadir', angka(t.A), 'hari-pegawai', 'var(--alpha)') + '</div>' +
      '<div class="bar-filter"><div class="fld lebar"><label for="f-q">Nama atau NIP</label><input class="in pil" id="f-q" data-f="q" value="' + h(S.q) + '" placeholder="Cari…" autocomplete="off"></div><div class="fld"><label for="f-unit">Unit</label>' + sel('unit', unitOpsi(D.rows), S.unit, { data: 'data-f="unit"' }) + '</div><div class="fld"><label for="f-jenis">Jenis</label>' + sel('jenis', ['Semua', 'PNS', 'PPPK', 'Non ASN'], S.jenis, { data: 'data-f="jenis"' }) + '</div><button class="btn" data-a="unduh">' + Ik('unduh') + 'Unduh Excel</button></div>' +
      tabel([{ h: 'Nama', c: function (r) { return '<span class="nama">' + h(r.nama) + '</span><small>' + h(r.nip) + '</small>'; } }, { h: 'Unit', c: function (r) { return h(r.unit); } }].concat(['H', 'D', 'C', 'S', 'I', 'T', 'A', 'B'].map(function (k) { return { h: { H: 'Hadir', D: 'Dinas', C: 'Cuti', S: 'Sakit', I: 'Izin', T: 'T.Belajar', A: 'Alpha', B: 'Blm Presensi' }[k], cls: 'angka', c: function (r) { return r.n[k] || '–'; } }; })).concat([{ h: 'Terlambat', cls: 'angka', c: function (r) { return r.n.tl || '–'; } }]), f.slice((S.page - 1) * S.per, S.page * S.per)) + paging(f.length, S.page, S.per);
  },
  aksi: { unduh: function (c) { var S = c.S, D = c.d[0]; unduhXlsx('rekap-kehadiran-' + S.bulan, 'Rekap', [['NIP', 'Nama', 'Unit', 'Hadir', 'Dinas', 'Cuti', 'Sakit', 'Izin', 'Tugas Belajar', 'Tidak Hadir', 'Belum Presensi', 'Terlambat']].concat(D.rows.filter(function (r) { return cocok(r.nama + r.nip, S.q) && (!S.unit || r.unit === S.unit); }).map(function (r) { return [r.nip, r.nama, r.unit, r.n.H, r.n.D, r.n.C, r.n.S, r.n.I, r.n.T, r.n.A, r.n.B, r.n.tl]; }))); } }
});
daftarHal('pelanggaran', {
  judul: 'Laporan Pelanggaran Perekaman', st: { bulan: bulanIni(), tipe: 'tl', q: '', page: 1, per: 15 }, muat: function (S) { return [['pelanggaran.list', { bulan: S.bulan, tipe: S.tipe }]]; },
  render: function (d, S) { var D = d[0], f = D.rows.filter(function (r) { return cocok(r.nama + r.nip, S.q); }); return '<div class="hal-kepala"><h1>Laporan Pelanggaran Perekaman</h1>' + bulanSel(S.bulan) + '</div><div class="bar-filter"><div class="fld"><label for="f-tipe">Jenis pelanggaran</label>' + sel('tipe', [['tl', 'Terlambat'], ['pa', 'Pulang sebelum waktu'], ['ld', 'Lupa absen datang'], ['lp', 'Lupa absen pulang'], ['A', 'Tidak hadir tanpa keterangan']], S.tipe, { data: 'data-f="tipe"' }) + '</div><div class="fld lebar"><label for="f-q">Nama atau NIP</label><input class="in pil" id="f-q" data-f="q" value="' + h(S.q) + '" placeholder="Cari…" autocomplete="off"></div></div>' + tabel([{ h: 'Nama', c: function (r) { return '<span class="nama">' + h(r.nama) + '</span><small>' + h(r.nip) + '</small>'; } }, { h: 'Unit', c: function (r) { return h(r.unit); } }, { h: 'Jumlah', cls: 'angka', c: function (r) { return badge(r.jumlah + ' hari', r.jumlah >= 5 ? 'merah' : 'kuning'); } }, { h: 'Tanggal', c: function (r) { return h(r.tanggal); } }], f.slice((S.page - 1) * S.per, S.page * S.per), { kosong: kosongHtml('Tidak ada pelanggaran', 'Tidak ditemukan pelanggaran jenis ini pada bulan terpilih.') }) + paging(f.length, S.page, S.per); }
});
function baris(c) { var S = c.S, out = [['NIP', 'Nama', 'Tanggal Kehadiran']]; c.d[0].rows.filter(function (r) { return cocok(r.nama + r.nip, S.q) && (!S.unit || r.unit === S.unit); }).forEach(function (r) { r.tanggal.forEach(function (t) { out.push([r.nip, r.nama, t]); }); }); return out; }

/* ===================== PENGATURAN ===================== */
daftarHal('pengguna', {
  judul: 'Pengguna & Peran', st: { q: '', page: 1, per: 15 }, muat: function () { return [['pengguna.list', {}]]; },
  render: function (d, S) { var f = d[0].rows.filter(function (u) { return cocok(u.nama + u.nip, S.q); }); return judulHal('Pengguna & Peran', '', 'Atur peran akun. Atasan langsung otomatis memperoleh akses memantau dan menyetujui bawahannya, apa pun perannya.') + '<div class="bar-filter"><div class="fld lebar"><label for="f-q">Nama atau NIP</label><input class="in pil" id="f-q" data-f="q" value="' + h(S.q) + '" placeholder="Cari…" autocomplete="off"></div></div>' + tabel([{ h: 'Nama', c: function (u) { return '<span class="nama">' + h(u.nama) + '</span><small>' + h(u.nip) + '</small>'; } }, { h: 'Peran', c: function (u) { return badge({ superadmin: 'Super Admin', admin: 'Admin Kepegawaian', pimpinan: 'Pimpinan', atasan: 'Atasan', pegawai: 'Pegawai' }[u.role], u.role === 'superadmin' ? 'merah' : u.role === 'admin' ? 'ungu' : u.role === 'pimpinan' ? 'biru' : 'abu'); } }, { h: 'Status', c: function (u) { return badge(u.aktif, u.aktif === 'Aktif' ? 'hijau' : 'abu'); } }, { h: 'Terakhir masuk', c: function (u) { return h((u.terakhirMasuk || '—').slice(0, 16)); } }, { h: '', cls: 'aksi', c: function (u) { return '<button class="ikon-btn" data-a="ubah" data-v="' + h(u.nip) + '" aria-label="Ubah ' + h(u.nama) + '">' + Ik('edit') + '</button><button class="ikon-btn" data-a="reset" data-v="' + h(u.nip) + '" aria-label="Reset sandi ' + h(u.nama) + '" title="Reset kata sandi">' + Ik('kunci') + '</button>'; } }], f.slice((S.page - 1) * S.per, S.page * S.per)) + paging(f.length, S.page, S.per); },
  aksi: {
    ubah: function (c, el) { var u = c.d[0].rows.filter(function (x) { return x.nip === el.dataset.v; })[0]; Modal.form({ judul: 'Ubah Pengguna — ' + u.nama, isi: '<input type="hidden" name="nip" value="' + h(u.nip) + '">' + fld('Peran', sel('role', [['superadmin', 'Super Admin'], ['admin', 'Admin Kepegawaian'], ['pimpinan', 'Pimpinan (Direktur/Wadir)'], ['atasan', 'Atasan'], ['pegawai', 'Pegawai']], u.role)) + fld('Status akun', sel('aktif', ['Aktif', 'Nonaktif'], u.aktif)), kirim: function (v) { return Data.T('pengguna.simpan', v); }, selesai: function () { Toast.tampil('Pengguna diperbarui.', 'sukses'); c.ulang(); } }); },
    reset: function (c, el) { Modal.konfirm('Reset kata sandi', 'Kata sandi lama tidak berlaku lagi. Sandi sementara baru akan ditampilkan sekali.', 'Reset', true).then(function () { return Data.T('pengguna.resetSandi', { nip: el.dataset.v }); }).then(function (r) { sandiKotak('Kata sandi direset', r.data.nip, r.data.sandi); }).catch(function (e) { if (e) Toast.tampil(e.message, 'galat'); }); }
  }
});
daftarHal('log', {
  judul: 'Log Aktivitas', st: { q: '', page: 1 }, muat: function (S) { return [['log.list', { q: S.q, page: S.page }]]; },
  render: function (d, S) { var D = d[0]; return judulHal('Log Aktivitas', '', 'Catatan siapa melakukan apa dan kapan. Sandi dan token tidak pernah dicatat.') + '<div class="bar-filter"><div class="fld lebar"><label for="f-q">Cari aksi, NIP, atau detail</label><input class="in pil" id="f-q" data-f="q" value="' + h(S.q) + '" placeholder="mis. LOGIN_GAGAL" autocomplete="off"></div></div>' + tabel([{ h: 'Waktu', c: function (r) { return h(r.waktu); } }, { h: 'NIP', c: function (r) { return h(r.nip); } }, { h: 'Aksi', c: function (r) { return badge(r.aksi, /GAGAL|HAPUS|NONAKTIF|RESET|TOLAK/.test(r.aksi) ? 'merah' : 'biru'); } }, { h: 'Detail', c: function (r) { return h(r.detail); } }], D.rows) + paging(D.total, S.page, D.per, { per: false }); }
});
daftarHal('pengaturan', {
  judul: 'Pengaturan Sistem', st: {}, muat: function () { return [['pengaturan.baca', {}]]; },
  render: function (d) {
    var s = d[0].setelan, r = d[0].rahasia.FONNTE_TOKEN || {}, tg = function (k, l) { return '<label style="display:flex;gap:10px;align-items:center;margin:8px 0"><input type="checkbox" name="' + k + '"' + (s[k] === 'on' ? ' checked' : '') + ' style="width:18px;height:18px"> ' + l + '</label>'; };
    return judulHal('Pengaturan Sistem', '', '') + '<form id="fp" novalidate><div class="kartu-isi"><h3>Jam kerja & cuti</h3><div class="grid-fld">' + fld('Nama instansi', inp('NAMA_INSTANSI', s.NAMA_INSTANSI, { max: 100 })) + fld('Jam masuk (batas terlambat)', inp('JAM_MASUK', s.JAM_MASUK, { ph: '08:00' })) + fld('Jam pulang (batas pulang awal)', inp('JAM_PULANG', s.JAM_PULANG, { ph: '16:00' })) + fld('Kuota cuti default (hari/tahun)', inp('KUOTA_CUTI', s.KUOTA_CUTI, { type: 'number' })) + '</div></div>' +
      '<div class="kartu-isi"><h3>Notifikasi</h3>' + tg('NOTIF_EMAIL_AKTIF', 'Kirim notifikasi <b>email</b> (pengajuan baru, disetujui, ditolak)') + tg('NOTIF_WA_AKTIF', 'Kirim notifikasi <b>WhatsApp</b> via Fonnte') + '<div class="grid-fld" style="margin-top:10px">' + fld('Token Fonnte' + (r.ada ? ' (tersimpan: ' + r.tersamar + ')' : ''), '<input class="in" name="FONNTE_TOKEN" type="password" autocomplete="off" placeholder="' + (r.ada ? 'Kosongkan jika tidak diubah' : 'Tempel token dari fonnte.com') + '">') + '</div><p class="sub-teks">Token disimpan aman di Script Properties server dan tidak pernah dikirim kembali ke peramban.' + (r.ada ? ' Ketik <code>__HAPUS__</code> untuk menghapusnya.' : '') + '</p><div class="bar-aksi" style="justify-content:flex-start"><input class="in" id="hp-uji" placeholder="No. HP untuk uji, mis. 0812…" style="max-width:240px" inputmode="tel"><button type="button" class="btn" data-a="uji">Kirim pesan uji</button></div></div>' +
      '<p class="galat-teks" id="fp-gal" role="alert" hidden></p><button class="btn utama" type="submit">Simpan Pengaturan</button></form>';
  },
  aksi: {
    uji: function (c) { var hp = $('#hp-uji').value; Data.muat([['pengaturan.baca', {}]], null, false); API.panggil('notif.uji', { hp: hp }).then(function (r) { Toast.tampil(r.data.pesan || (r.data.ok ? 'Terkirim' : 'Gagal'), r.data.ok ? 'sukses' : 'galat'); }).catch(function (e) { Toast.tampil(e.message, 'galat'); }); },
    siap: function (c) {
      var f = $('#fp'); if (!f) return;
      f.onsubmit = function (e) {
        e.preventDefault(); var v = ambilForm(f), set = {}; ['NAMA_INSTANSI', 'JAM_MASUK', 'JAM_PULANG', 'KUOTA_CUTI'].forEach(function (k) { set[k] = v[k]; }); ['NOTIF_EMAIL_AKTIF', 'NOTIF_WA_AKTIF'].forEach(function (k) { set[k] = v[k] ? 'on' : 'off'; });
        var rah = {}; if (v.FONNTE_TOKEN) rah.FONNTE_TOKEN = v.FONNTE_TOKEN;
        Data.T('pengaturan.simpan', { setelan: set, rahasia: rah }).then(function () { Toast.tampil('Pengaturan disimpan.', 'sukses'); Boot.setelan.NAMA_INSTANSI = set.NAMA_INSTANSI; c.ulang(); }).catch(function (er) { var g = $('#fp-gal'); g.textContent = er.message; g.hidden = false; });
      };
    }
  }
});

/* =====================================================================
   HALAMAN SESUAI DESAIN "INTRA POLIBAN" (DESIGN.md + tangkapan layar Stitch)
   ===================================================================== */
function adm() { return Me.role === 'superadmin' || Me.role === 'admin'; }
function unitList(rows) { return Array.from(new Set(rows.map(function (r) { return r.unit; }).filter(Boolean))).sort(); }
function opsiUnit(rows, label) { return [['', label || 'Semua Unit / Prodi']].concat(unitList(rows).map(function (u) { return [u, u]; })); }
function labelJenis(j) { return { 'Cuti': 'Cuti Tahunan', 'Dinas Luar': 'Dinas Luar (DL)', 'Tugas Belajar': 'Tugas Belajar (Tubel)' }[j] || j; }
function opsiBulan() { var o = [], b = bulanIni(); for (var i = 0; i < 12; i++) { o.push([b, labelBulan(b)]); b = geserBulan(b, -1); } return o; }
var BADGE_STATUS = { H: ['Hadir', 'hijau'], D: ['Dinas Luar', 'biru'], C: ['Cuti', 'kuning'], S: ['Sakit', 'merah'], T: ['Tugas Belajar', 'ungu'], I: ['Izin', 'biru'], A: ['Tidak Hadir', 'merah'], B: ['Belum Presensi', 'abu'] };
var NAMA_GOL = { I: 'Juru', II: 'Pengatur', III: 'Penata', IV: 'Pembina' };

/* ---- tab & kepala bersama ---- */
function headKehadiran() { return '<div class="hal-kepala"><div><h1>Manajemen Kehadiran' + (adm() ? ' &amp; Impor Presensi' : '') + '</h1><p class="sub-teks">Kelola riwayat perekaman kehadiran' + (adm() ? ' dan impor batch data presensi pegawai (.xlsx)' : ' Anda') + '.</p></div></div>'; }
function tabKehadiran(a) { var t = [['riwayat', 'Riwayat Perekaman Kehadiran']]; if (adm()) t.push(['unggah', 'Impor Presensi (.xlsx)']); return '<div class="tab-garis" role="tablist">' + t.map(function (x) { return '<a href="#/' + x[0] + '"' + (x[0] === a ? ' aria-current="page"' : '') + '>' + x[1] + '</a>'; }).join('') + '</div>'; }
function headCuti() { return '<div class="hal-kepala"><div><h1>Cuti &amp; Persetujuan Atasan</h1><p class="sub-teks">Kelola pengajuan cuti, izin, dinas luar, serta persetujuan bawahan secara terintegrasi.</p></div></div>'; }
function tabCuti(a) { var ap = adm() || Me.atasan, n = (Boot.badge && Boot.badge.persetujuan) || 0; return '<div class="tab-pil"><a href="#/pengajuan"' + (a === 'pengajuan' ? ' aria-current="page"' : '') + '>' + Ik('file') + 'Pengajuan Cuti / Izin / DL</a>' + (ap ? '<a href="#/persetujuan"' + (a === 'persetujuan' ? ' aria-current="page"' : '') + '>' + Ik('cek') + 'Persetujuan Atasan' + (n ? ' <span class="lencana">' + n + '</span>' : '') + '</a>' : '') + '</div>'; }

/* ---- surat persetujuan ber-QR ---- */
function cetakSuratPengajuan(id) {
  var w = bukaJendelaCetak();
  API.panggil('dok.pengajuan', { id: id }).then(function (r) {
    var d = r.data, a = d.pengajuan, p = d.pegawai;
    isiJendelaCetak(w, 'Surat Persetujuan ' + a.jenis, '<div class="kop"><div><h1>' + h(d.instansi) + '</h1><small>Sistem Informasi Kepegawaian &amp; Presensi</small></div><div class="kanan"><b>SURAT PERSETUJUAN</b><br><small>No. verifikasi ' + h(d.kode) + '</small></div></div>' +
      '<p>Dengan ini diterangkan bahwa pengajuan berikut telah <b>DISETUJUI</b>:</p><table><tr><th style="width:30%">Nama</th><td>' + h(p.nama) + '</td></tr><tr><th>NIP</th><td>' + h(p.nip) + '</td></tr><tr><th>Jabatan</th><td>' + h(p.jabatan || '-') + '</td></tr><tr><th>Unit Kerja</th><td>' + h(p.unit || '-') + '</td></tr><tr><th>Jenis</th><td>' + h(labelJenis(a.jenis)) + '</td></tr><tr><th>Periode</th><td>' + tglID(a.mulai) + ' s.d. ' + tglID(a.selesai) + ' (' + a.hari + ' hari kerja)</td></tr><tr><th>Alasan</th><td>' + h(a.alasan) + '</td></tr><tr><th>Disetujui oleh</th><td>' + h(d.penyetuju.nama) + (d.penyetuju.jabatan ? ', ' + h(d.penyetuju.jabatan) : '') + ' pada ' + h((a.diputus || '').slice(0, 16)) + '</td></tr></table>' +
      '<div class="ttd"><div>Pemohon<br><br><br><br><b>' + h(p.nama) + '</b></div><div>Atasan / Penyetuju<br><br><br><br><b>' + h(d.penyetuju.nama) + '</b></div></div>' + blokQR(d.kode, 'Diterbitkan ' + d.dibuat.slice(0, 16)));
  }).catch(function (e) { if (w) w.close(); Toast.tampil(e.message, 'galat'); });
}

/* ===================== DASHBOARD PRIBADI ===================== */
daftarHal('saya', {
  judul: 'Dashboard Pribadi', st: { bulan: bulanIni() },
  muat: function (S) { return [['saya.ringkas', {}], ['saya.bulan', { bulan: S.bulan }], ['pengajuan.list', { scope: 'saya' }]]; },
  render: function (d, S) {
    var r = d[0], p = r.pegawai || {}, bl = d[1].rows, aj = d[2].rows.slice(0, 4), s = r.saldo;
    var tabelBulan = bl.length ? '<div class="tabel-bungkus tabel-resp"><table class="tb"><thead><tr><th>Tanggal</th><th>Masuk</th><th>Pulang</th><th>Status</th><th>Keterangan</th></tr></thead><tbody>' + bl.map(function (x) { var b = BADGE_STATUS[x.s]; return '<tr><td class="num" data-l="Tanggal">' + tglID(x.tgl) + '</td><td class="num" data-l="Masuk">' + (x.m || '—') + (x.tl ? ' ' + badge('Terlambat', 'kuning') : '') + '</td><td class="num" data-l="Pulang">' + (x.k || '—') + '</td><td data-l="Status">' + badge(b[0], b[1]) + '</td><td data-l="Keterangan">' + h(x.ket) + '</td></tr>'; }).join('') + '</tbody></table></div>' : kosongHtml('Belum ada data kehadiran', 'Data muncul setelah presensi Anda diunggah oleh Admin Kepegawaian.');
    var tl = aj.length ? '<ul class="timeline">' + aj.map(function (a) { return '<li><span class="dot ' + (a.status === 'Disetujui' ? '' : a.status === 'Diajukan' ? 'kuning' : 'abu') + '"></span><div class="t"><span>' + h(labelJenis(a.jenis)) + ' • ' + tglID(a.mulai) + '</span>' + badgeAju(a.status) + '</div><p>' + h(a.alasan) + ' (' + a.hari + ' hari)</p>' + (a.status === 'Disetujui' ? '<button class="btn kecil" data-a="pdf-aju" data-v="' + a.id + '">' + Ik('unduh') + 'Unduh PDF</button>' : '') + '</li>'; }).join('') + '</ul>' : kosongHtml('Belum ada pengajuan', 'Pengajuan Anda akan tampil di sini.');
    return '<div class="profil-kartu"><div class="foto" aria-hidden="true">' + h(inisial(p.nama || Me.nama)) + '</div><div class="sp"><h2>' + h(p.nama || Me.nama) + '</h2><div class="chips"><span class="chip-mini">' + Ik('id') + '<span class="num">' + h(Me.nip) + '</span></span>' + (p.jenis ? '<span class="chip-mini biru">' + h(p.jenis) + '</span>' : '') + (p.status ? '<span class="chip-mini biru">' + h(p.status) + '</span>' : '') + '</div><div class="sub-teks" style="font-size:14px;color:#414750">' + h([p.jabatan, p.unit].filter(Boolean).join(' • ') || 'Profil kepegawaian belum dihubungkan dengan akun ini.') + '</div></div><div class="tombol"><button class="btn utama" data-a="aju-baru">' + Ik('tambah') + 'Ajukan Cuti / Izin / DL / Tubel</button><button class="btn" data-a="riwayat">' + Ik('riwayat') + 'Riwayat Lengkap</button></div></div>' +
      '<div class="kpi-grid tiga"><div class="kpi-ikon"><div><div class="ttl">Kuota Awal</div><div class="besar">' + s.kuota + ' Hari</div><div class="ket">Tahun Berjalan ' + s.tahun + '</div></div><span class="tile">' + Ik('kalender') + '</span></div><div class="kpi-ikon emas"><div><div class="ttl">Terpakai</div><div class="besar">' + s.terpakai + ' Hari</div><div class="ket">Cuti Tahunan Disetujui</div></div><span class="tile">' + Ik('cek') + '</span></div><div class="kpi-ikon"><div><div class="ttl">Sisa Kuota Cuti</div><div class="besar">' + s.sisa + ' Hari</div><div class="ket">Tersedia untuk diajukan</div></div><span class="tile">' + Ik('lambang') + '</span></div></div>' +
      '<div class="dua-kolom"><section class="kartu-isi" aria-labelledby="t-pres" style="margin:0"><div class="hal-kepala" style="margin-bottom:10px"><div><h3 id="t-pres" style="font-size:18px;margin:0">Tabel Presensi Bulanan Pribadi</h3><p class="sub-teks">Rekapitulasi kehadiran harian dan status presensi Anda</p></div>' + bulanSel(S.bulan) + '</div>' + tabelBulan + '</section>' +
      '<section class="kartu-isi" style="margin:0"><div class="hal-kepala" style="margin-bottom:6px"><h3 style="font-size:18px;margin:0">Pengajuan Terakhir</h3>' + Ik('grafik') + '</div>' + tl + '</section></div>';
  },
  aksi: { 'aju-baru': function () { Router.ke('pengajuan'); }, riwayat: function () { Router.ke('riwayat'); }, 'pdf-aju': function (c, el) { cetakSuratPengajuan(el.dataset.v); } }
});

/* ===================== DASHBOARD ===================== */
function kpiKlik(lbl, nilai, status) { var isi = '<div class="lbl">' + h(lbl) + '</div><div class="nilai" style="color:var(--korporat)">' + angka(nilai) + '</div>'; return adm() && status !== undefined ? '<button class="kpi" data-a="ke-nominatif" data-v="' + status + '" style="text-align:left;cursor:pointer;font-family:inherit" aria-label="' + h(lbl) + ': ' + nilai + '. Buka daftar nominatif">' + isi + '</button>' : '<div class="kpi">' + isi + '</div>'; }
daftarHal('dashboard', {
  judul: 'Dashboard', st: { tab: 'struktur', bulan: bulanIni(), jenis: 'Semua' },
  muat: function (S) { var l = [['dash.data', { bulan: S.bulan, jenis: S.jenis }]]; if (S.tab !== 'kehadiran') l.push(['dash.tren', { bulan: S.bulan, jenis: S.jenis }]); return l; },
  render: function (d, S) {
    var D = d[0], k = D.kpi, st = D.struktur, T = d[1] ? d[1].rows : [], nama = Boot.setelan.NAMA_INSTANSI || '';
    var tab = '<div class="tab-hal" role="tablist">' + [['struktur', 'Struktur Pegawai'], ['kehadiran', 'Kehadiran'], ['statistik', 'Statistik & Grafik']].map(function (t) { return '<button role="tab" aria-selected="' + (S.tab === t[0]) + '" data-a="tab" data-v="' + t[0] + '">' + t[1] + '</button>'; }).join('') + '</div>';
    var chips = '<div class="chip-baris">Jenis Pegawai: ' + ['Semua', 'PNS', 'PPPK', 'Non ASN'].map(function (j) { return '<button class="chip" aria-pressed="' + (S.jenis === j) + '" data-a="jenis" data-v="' + j + '">' + j + '</button>'; }).join('') + '</div>';
    if (S.tab === 'struktur') {
      var sk = st.status, tot = st.total || 1, kat = st.kategori;
      var gol = st.golongan.map(function (g) { return '<tr><td>' + (NAMA_GOL[g.rom] ? 'Golongan ' + g.rom + ' (' + NAMA_GOL[g.rom] + ')' : 'Golongan ' + g.rom) + '</td><td class="r">' + (g.pns || '-') + '</td><td class="r">' + (g.pppk || '-') + '</td><td class="r b">' + (g.pns + g.pppk) + '</td></tr>'; }).join('') || '<tr><td colspan="4" style="color:var(--redup)">Belum ada data golongan.</td></tr>';
      var totGol = st.golongan.reduce(function (a, g) { return a + g.pns + g.pppk; }, 0);
      var unitBar = st.perUnit.slice(0, 6).map(function (u) { return '<div class="batang-unit"><div class="bar-h"><b>' + h(u.unit) + '</b><span>' + u.hadir + '% / ' + u.izin + '%</span></div><div class="dwi" role="img" aria-label="' + h(u.unit) + ': hadir ' + u.hadir + ' persen, izin atau sakit ' + u.izin + ' persen"><i style="width:' + u.hadir + '%"></i><i style="width:' + u.izin + '%"></i></div></div>'; }).join('') || kosongHtml('Belum ada data', '');
      return tab + '<div class="hal-kepala"><div><h1 style="font-size:28px">' + h(nama) + '</h1><p class="sub-teks" style="font-size:14px">Ringkasan Eksekutif Sumber Daya Manusia &amp; Kehadiran Pegawai</p></div><span class="sinkron-pil">' + Ik('sinkron') + 'Data Tersinkronisasi</span></div>' + chips +
        '<div class="kpi-grid lima">' + kpiKlik('Total Pegawai', st.total, '') + kpiKlik('PNS', sk.PNS || 0, 'PNS') + kpiKlik('CPNS', sk.CPNS || 0, 'CPNS') + kpiKlik('PPPK', sk.PPPK || 0, 'PPPK') + kpiKlik('Honorer', sk.Honorer || 0, 'Honorer') + '</div>' +
        '<div class="dua-kolom" style="grid-template-columns:1fr 1fr"><section class="kartu-rata"><h3>Golongan (PNS / PPPK) <small>Total: ' + totGol + '</small></h3><table><thead><tr><th>Golongan</th><th class="r">PNS</th><th class="r">PPPK</th><th class="r">Total</th></tr></thead><tbody>' + gol + '</tbody></table></section>' +
        '<section class="kartu-rata"><h3>Kategori &amp; Jenjang Jabatan</h3><table><thead><tr><th>Kategori</th><th class="r">Jumlah</th><th class="r">Persentase</th></tr></thead><tbody>' + [['Dosen (Lektor Kepala / Lektor / Asisten Ahli)', kat.Dosen], ['Tendik (JFT &amp; JFU)', kat.Tendik], ['Honorer / Tenaga Kontrak', kat.Honorer]].map(function (x) { return '<tr><td>' + x[0] + '</td><td class="r b">' + x[1] + '</td><td class="r">' + (x[1] / tot * 100).toFixed(1) + '%</td></tr>'; }).join('') + '</tbody></table></section></div>' +
        '<div class="tiga-kolom"><section class="kartu-rata"><h3>Tingkat Kehadiran per Jurusan / Unit</h3><div class="isi"><div class="legenda-bulat" style="margin:0 0 4px"><span><i style="background:#349FFF"></i>Hadir (%)</span><span><i style="background:#FDBA4D"></i>Izin / Sakit (%)</span></div>' + unitBar + '</div></section>' +
        '<section class="kartu-rata"><h3>Komposisi Status Kepegawaian</h3><div class="isi">' + donat([{ l: 'PNS', n: sk.PNS || 0, w: '#005B9F' }, { l: 'PPPK', n: sk.PPPK || 0, w: '#349FFF' }, { l: 'CPNS', n: sk.CPNS || 0, w: '#FDBA4D' }, { l: 'Honorer', n: sk.Honorer || 0, w: '#CBD5E1' }], st.total, 'Pegawai') + '</div></section>' +
        '<section class="kartu-rata"><h3>Tren Kehadiran &amp; Ketidakhadiran Bulanan</h3><div class="isi">' + garisTren(T) + '</div></section></div>';
    }
    if (S.tab === 'statistik') {
      return tab + '<div class="hal-kepala"><h1>Statistik &amp; Grafik</h1>' + bulanSel(S.bulan) + '</div>' + chips + '<div class="dua-kolom" style="grid-template-columns:1fr 1fr"><section class="kartu-rata"><h3>Tren 6 Bulan Terakhir</h3><div class="isi">' + garisTren(T) + '</div></section><section class="kartu-rata"><h3>Kehadiran per Unit (bulan ini)</h3><table><thead><tr><th>Unit</th><th class="r">Pegawai</th><th class="r">Hadir</th><th class="r">Izin/Sakit</th></tr></thead><tbody>' + st.perUnit.map(function (u) { return '<tr><td>' + h(u.unit) + '</td><td class="r">' + u.n + '</td><td class="r b">' + u.hadir + '%</td><td class="r">' + u.izin + '%</td></tr>'; }).join('') + '</tbody></table></section></div>' +
        '<section class="kartu-rata" style="margin-top:16px"><h3>Status Kehadiran Harian (jumlah pegawai)</h3><div class="isi">' + grafikHarian(D.harian) + legendaHtml(['H', 'D', 'C', 'S', 'T', 'I', 'A', 'B']) + '<p class="sub-teks">Klik batang untuk melihat daftar pegawainya.</p></div></section>';
    }
    return tab + '<div class="hal-kepala"><h1>Kehadiran ' + h(nama) + '</h1>' + bulanSel(S.bulan) + '</div>' + chips +
      '<div class="info-kuning">Data dihitung pada ' + h(D.sinkron.slice(0, 16)) + ' · ' + D.hariKerja + ' hari kerja berjalan bulan ini.</div>' +
      '<div class="kpi-grid">' + kpi('Indeks Kehadiran', D.indeks + '%', 'Pegawai belum pernah presensi: ' + D.belumPersen + '%', 'var(--korporat)') + kpi('Hadir', angka(k.H), 'hari-pegawai', 'var(--hadir)') + kpi('Dinas (Surat Tugas)', angka(k.D), 'hari-pegawai', 'var(--dinas)') + kpi('Cuti', angka(k.C), 'hari-pegawai', 'var(--cuti)') +
      kpi('Sakit & Izin', angka(k.S + k.I), 'hari-pegawai', 'var(--sakit)') + kpi('Tugas Belajar', angka(k.T), 'hari-pegawai', 'var(--tb)') + kpi('Tidak Hadir', angka(k.A), 'hari-pegawai', 'var(--alpha)') + kpi('Belum Pernah Presensi', D.belumPernah + ' pegawai', angka(k.B) + ' hari tidak terekam', 'var(--belum)') + '</div>' +
      '<div class="kartu-isi"><h3>Status Kehadiran Harian (jumlah pegawai)</h3>' + grafikHarian(D.harian) + legendaHtml(['H', 'D', 'C', 'S', 'T', 'I', 'A', 'B']) + '<p class="sub-teks">Klik batang untuk melihat daftar pegawainya.</p></div>' +
      '<div class="kpi-grid enam">' + kpi('Terlambat', angka(k.tl), 'hari-pegawai', 'var(--cuti)', 1) + kpi('Pulang Sebelum Waktu', angka(k.pa), 'hari-pegawai', 'var(--tb)', 1) + kpi('Lupa Absen Datang', angka(k.ld), 'hari-pegawai', 'var(--dinas)', 1) + kpi('Lupa Absen Pulang', angka(k.lp), 'hari-pegawai', '#14B8A6', 1) + kpi('Tidak Hadir Tanpa Keterangan', angka(k.A), 'hari-pegawai', 'var(--alpha)', 1) + kpi('Pengajuan Menunggu', D.menunggu, 'perlu keputusan', 'var(--indigo)', 1) + '</div>';
  },
  aksi: {
    tab: function (c, el) { c.S.tab = el.dataset.v; c.ulang(); },
    jenis: function (c, el) { c.S.jenis = el.dataset.v; c.ulang(); },
    'ke-nominatif': function (c, el) { var n = St('nominatif', HAL.nominatif.st); n.status = el.dataset.v; n.page = 1; Router.ke('nominatif'); },
    hari: function (c, el) {
      var tgl = el.dataset.v, st = 'H';
      function tampil() {
        Data.muat([['dash.hari', { tgl: tgl, st: st, jenis: c.S.jenis }]]).then(function (r) {
          var d = r[0], k = Modal.buka(Modal.kepala('Kehadiran ' + tglID(tgl)) + '<div class="chip-baris">' + ['H', 'D', 'C', 'S', 'T', 'I', 'A', 'B'].map(function (x) { return '<button class="chip" aria-pressed="' + (x === st) + '" data-x="' + x + '">' + STATUS[x][0].replace(' (Surat Tugas)', '') + '</button>'; }).join('') + '</div><p class="sub-teks">' + angka(d.total) + ' pegawai</p>' +
            tabel([{ h: 'Nama', c: function (x) { return '<span class="nama">' + h(x.nama) + '</span><small class="nip">' + h(x.nip) + '</small>'; } }, { h: 'Unit', c: function (x) { return h(x.unit); } }, { h: 'Masuk', c: function (x) { return x.masuk || '—'; } }, { h: 'Pulang', c: function (x) { return x.pulang || '—'; } }], d.rows, { kosong: kosongHtml('Tidak ada pegawai', 'Tidak ada pegawai dengan status ini pada tanggal tersebut.') }) + '<div class="modal-kaki"><button class="btn utama" data-a="m-tutup">Tutup</button></div>', true);
          $$('.chip[data-x]', k).forEach(function (b) { b.onclick = function () { st = b.dataset.x; tampil(); }; });
        }).catch(function (e) { Toast.tampil(e.message, 'galat'); });
      }
      tampil();
    }
  }
});

/* ===================== DAFTAR NOMINATIF ===================== */
var NOM_ST = { status: '', kategori: '', unit: '', nip: '', nama: '', page: 1, per: 5 };
function saringPegawai(S, rows, berhenti) {
  return rows.filter(function (p) { return (p.aktif !== 'Nonaktif') === !berhenti && (!S.status || p.status === S.status) && (!S.kategori || p.jenis === S.kategori) && (!S.unit || p.unit === S.unit) && cocok(p.nip, S.nip) && cocok(p.nama, S.nama); });
}
function filterPegawai(S, rows, berhenti) {
  function f(l, id, inner) { return '<div class="fld"><label for="f-' + id + '">' + l + '</label>' + inner + '</div>'; }
  var pil = function (x) { return x.replace('class="sel"', 'class="sel pil"'); };
  return '<div class="bar-filter">' + f('Status Kepegawaian', 'status', pil(sel('status', [['', 'Status Kepegawaian (Semua)']].concat(STATUS_PEG), S.status, { data: 'data-f="status"' }))) +
    f('Kategori', 'kategori', pil(sel('kategori', [['', 'Kategori (Dosen/Tendik)'], 'Dosen', 'Tendik'], S.kategori, { data: 'data-f="kategori"' }))) +
    f('Unit / Prodi', 'unit', '<select class="sel pil" id="f-unit" name="unit" data-f="unit">' + opsiUnit(rows, 'Unit / 22 Prodi').map(function (o) { return '<option value="' + h(o[0]) + '"' + (o[0] === S.unit ? ' selected' : '') + '>' + h(o[1]) + '</option>'; }).join('') + '</select>') +
    '<div class="fld lebar"><label for="f-nip">NIP / ID Pegawai</label><input class="in pil" id="f-nip" data-f="nip" value="' + h(S.nip) + '" placeholder="Cari NIP / ID Pegawai.." autocomplete="off"></div><div class="fld lebar"><label for="f-nama">Nama</label><input class="in pil" id="f-nama" data-f="nama" value="' + h(S.nama) + '" placeholder="Cari Nama.." autocomplete="off"></div></div>';
}
function tabelPegawai(S, rows, berhenti) {
  var f = saringPegawai(S, rows, berhenti), hal = f.slice((S.page - 1) * S.per, S.page * S.per);
  return { total: f.length, html: tabel([{ h: 'No', c: function (p, i) { return '<span class="num">' + ((S.page - 1) * S.per + i + 1) + '</span>'; } }, { h: 'Nama', c: function (p) { return '<span class="nama">' + h(p.nama) + '</span><small class="nip">' + h(p.nip) + '</small>'; } }, { h: 'Jabatan & Kategori', c: function (p) { return h(p.jabatan || '—') + '<small>' + h(p.jenis) + ' - Fungsional Tertentu</small>'; } }, { h: 'Golongan', c: function (p) { return h(p.pangkatGol || '—'); } }, { h: 'Status', c: function (p) { return h(p.status) + (p.tmtJabatan ? '<small style="white-space:nowrap">TMT ' + tglID(p.tmtJabatan) + '</small>' : ''); } }, { h: 'Unit Organisasi / Homebase', c: function (p) { return h(p.unit || '—') + (p.atasanNama ? '<small>Atasan: ' + h(p.atasanNama) + '</small>' : ''); } }, { h: 'Status Aktif', c: function (p) { return badge(p.aktif, p.aktif === 'Aktif' ? 'hijau' : 'abu'); } },
    { h: 'Aksi', cls: 'aksi', c: function (p) { return (berhenti ? '<button class="btn kecil" data-a="aktifkan" data-v="' + h(p.nip) + '">Aktifkan kembali</button>' : '<button class="ikon-btn" data-a="ubah" data-v="' + h(p.nip) + '" aria-label="Ubah ' + h(p.nama) + '" title="Ubah data">' + Ik('pengaturan') + '</button>') + '<button class="ikon-btn" data-a="detail" data-v="' + h(p.nip) + '" aria-label="Lihat detail ' + h(p.nama) + '" title="Lihat detail">' + Ik('mata2') + '</button>' + (berhenti ? '' : '<button class="ikon-btn" style="color:var(--galat)" data-a="nonaktif" data-v="' + h(p.nip) + '" aria-label="Nonaktifkan ' + h(p.nama) + '" title="Nonaktifkan">' + Ik('keluar') + '</button>'); } }], hal, { kosong: kosongHtml('Tidak ada pegawai ditemukan', 'Ubah kata kunci atau filter pencarian.') }) + paging(f.length, S.page, S.per) };
}
var aksiPegawai = {
  tambah: function (c) { dialogPegawai(c, null); }, impor: function (c) { dialogImpor(c); }, 'ke-unit': function () { Router.ke('unit'); },
  ubah: function (c, el) { var p = c.d[0].rows.filter(function (x) { return x.nip === el.dataset.v; })[0]; dialogPegawai(c, p); },
  detail: function (c, el) {
    var p = c.d[0].rows.filter(function (x) { return x.nip === el.dataset.v; })[0], v = function (l, x) { return '<div><span>' + l + '</span><b>' + h(x || '—') + '</b></div>'; };
    Modal.buka(Modal.kepala('Detail Pegawai') + '<div class="profil-kartu" style="border:0;padding:0 0 14px"><div class="foto">' + h(inisial(p.nama)) + '</div><div><h2 style="font-size:20px">' + h(p.nama) + '</h2><div class="chips"><span class="chip-mini"><span class="num">' + h(p.nip) + '</span></span>' + badge(p.aktif, p.aktif === 'Aktif' ? 'hijau' : 'abu') + '</div></div></div><div class="profil">' + v('Status kepegawaian', p.status) + v('Kategori', p.jenis) + v('Pangkat / Gol', p.pangkatGol) + v('Jabatan', p.jabatan) + v('TMT jabatan', p.tmtJabatan && tglID(p.tmtJabatan)) + v('Unit / Homebase', p.unit) + v('Atasan langsung', p.atasanNama) + v('No. HP', p.hp) + v('Email', p.email) + '</div><div class="modal-kaki"><button class="btn utama" data-a="m-tutup">Tutup</button></div>', true);
  },
  nonaktif: function (c, el) { Modal.konfirm('Nonaktifkan pegawai', 'Pegawai tidak akan bisa masuk dan dikeluarkan dari perhitungan presensi. Data lama tetap tersimpan.', 'Nonaktifkan', true).then(function () { return Data.T('pegawai.aktif', { nip: el.dataset.v, aktif: false }); }).then(function () { Toast.tampil('Pegawai dinonaktifkan.', 'sukses'); c.ulang(); }).catch(function (e) { if (e) Toast.tampil(e.message, 'galat'); }); },
  aktifkan: function (c, el) { Data.T('pegawai.aktif', { nip: el.dataset.v, aktif: true }).then(function () { Toast.tampil('Pegawai diaktifkan kembali.', 'sukses'); c.ulang(); }).catch(function (e) { Toast.tampil(e.message, 'galat'); }); },
  unduh: function (c) {
    Modal.buka(Modal.kepala('Unduh Nominatif') + '<p>Hasil mengikuti filter yang sedang aktif (' + angka(saringPegawai(c.S, c.d[0].rows, false).length) + ' pegawai).</p><div class="modal-kaki" style="justify-content:flex-start"><button class="btn royal" data-a="unduh-xlsx">' + Ik('unduh') + 'Excel (.xlsx)</button><button class="btn" data-a="unduh-pdf">' + Ik('cetak') + 'PDF (cetak)</button></div>');
  },
  'unduh-xlsx': function (c) { Modal.tutup(); unduhXlsx('nominatif-pegawai', 'Nominatif', [['NIP', 'Nama', 'Pangkat/Gol', 'Status', 'Kategori', 'Jabatan', 'TMT Jabatan', 'Unit', 'NIP Atasan', 'HP', 'Email', 'Aktif']].concat(saringPegawai(c.S, c.d[0].rows, false).map(function (p) { return [p.nip, p.nama, p.pangkatGol, p.status, p.jenis, p.jabatan, p.tmtJabatan, p.unit, p.atasan, p.hp, p.email, p.aktif]; }))); },
  'unduh-pdf': function (c) {
    var w = bukaJendelaCetak(); Modal.tutup(); var rows = saringPegawai(c.S, c.d[0].rows, false);
    isiJendelaCetak(w, 'Daftar Nominatif', '<div class="kop"><div><h1>' + h(Boot.setelan.NAMA_INSTANSI) + '</h1><small>Daftar Nominatif Pegawai — dicetak ' + h(hariIni()) + ' oleh ' + h(Me.nama) + '</small></div></div><table><thead><tr><th>No</th><th>NIP</th><th>Nama</th><th>Gol</th><th>Status</th><th>Jabatan</th><th>Unit</th></tr></thead><tbody>' + rows.map(function (p, i) { return '<tr><td>' + (i + 1) + '</td><td>' + h(p.nip) + '</td><td>' + h(p.nama) + '</td><td>' + h(p.pangkatGol) + '</td><td>' + h(p.status) + '</td><td>' + h(p.jabatan) + '</td><td>' + h(p.unit) + '</td></tr>'; }).join('') + '</tbody></table>');
  }
};
daftarHal('nominatif', {
  judul: 'Daftar Nominatif', st: NOM_ST, muat: function () { return [['pegawai.semua', {}]]; },
  render: function (d, S) { var t = tabelPegawai(S, d[0].rows, false); return '<div class="hal-kepala"><h1>Daftar Nominatif</h1></div>' + filterPegawai(S, d[0].rows) + '<div class="bar-aksi"><button class="btn utama" data-a="tambah">' + Ik('tambah') + 'Tambah Pegawai</button><button class="btn ungu" data-a="ke-unit">' + Ik('pegawai') + 'Unit &amp; 22 Prodi</button><button class="btn garis-ungu" data-a="impor">' + Ik('unggah') + 'Impor Massal</button><button class="btn royal" data-a="unduh">' + Ik('unduh') + 'Unduh Nominatif (.xlsx / .pdf)</button></div>' + t.html; },
  aksi: aksiPegawai
});
daftarHal('berhenti', {
  judul: 'Pegawai Berhenti', st: { status: '', kategori: '', unit: '', nip: '', nama: '', page: 1, per: 10 }, muat: function () { return [['pegawai.semua', {}]]; },
  render: function (d, S) { return judulHal('Pegawai Berhenti', '', 'Pegawai nonaktif. Riwayat presensi dan pengajuan tetap tersimpan.') + filterPegawai(S, d[0].rows, true) + tabelPegawai(S, d[0].rows, true).html; }, aksi: aksiPegawai
});

/* ---------- unit organisasi (dipulihkan) ---------- */
daftarHal('unit', {
  judul: 'Pengaturan Unit Organisasi', st: {}, muat: function () { return [['organisasi.list', {}]]; },
  render: function (d) { var rows = d[0].rows; return judulHal('Pengaturan Unit Organisasi', '<button class="btn utama" data-a="org-baru">' + Ik('tambah') + 'Tambah Unit</button>', 'Jurusan, program studi (homebase), dan unit kerja beserta hirarkinya.') + '<div class="kartu-isi">' + (rows.length ? pohonOrg(rows) : kosongHtml('Belum ada unit', 'Tambahkan jurusan, prodi, atau unit kerja.')) + '</div>'; },
  aksi: { 'org-baru': function (c) { formUnit(c, null); }, 'org-ubah': function (c, el) { formUnit(c, c.d[0].rows.filter(function (x) { return x.id === el.dataset.v; })[0]); } }
});
function formUnit(c, o) {
  var rows = c.d[0].rows; o = o || {};
  Modal.form({ judul: o.id ? 'Ubah Unit' : 'Tambah Unit', isi: '<input type="hidden" name="id" value="' + h(o.id || '') + '">' + fld('Tipe', sel('tipe', ['Jurusan', 'Prodi', 'Unit'], o.tipe || 'Prodi'), { wajib: 1 }) + fld('Nama', inp('nama', o.nama, { max: 150 }), { wajib: 1, id: 'f-nama' }) + fld('Induk', '<select class="sel" name="induk"><option value="">— tingkat teratas —</option>' + rows.filter(function (x) { return x.id !== o.id; }).map(function (x) { return '<option value="' + h(x.id) + '"' + (x.id === o.induk ? ' selected' : '') + '>' + h(x.tipe + ' · ' + x.nama) + '</option>'; }).join('') + '</select>') + fld('Kode', inp('kode', o.kode, { max: 20 })),
    kirim: function (v) { return Data.T('organisasi.simpan', v); }, selesai: function () { Toast.tampil('Unit disimpan.', 'sukses'); c.ulang(); } });
}

/* ===================== IMPOR PRESENSI (3 LANGKAH) ===================== */
var UP = { nama: '', val: null };
function validasiUnggahan(rows, pegawai) {
  var peta = {}; pegawai.forEach(function (p) { peta[p.nip] = p.nama; });
  var lihat = {}, out = [], rg = { total: rows.length, siap: 0, cocok: 0, dup: 0, rusak: 0 };
  rows.forEach(function (r) {
    var nip = String(r.nip || '').replace(/[\s'"]/g, ''), tg = tglN(r.tanggal), m = jamN(r.masuk), k = jamN(r.pulang), st, kunci = nip + '|' + tg;
    if (!nip || !tg || (!m && !k)) st = 'rusak'; else if (peta[nip] === undefined) st = 'cocok'; else if (lihat[kunci]) st = 'dup'; else { st = 'siap'; lihat[kunci] = 1; }
    rg[st]++; out.push({ nip: nip, nama: peta[nip] || '', tanggal: tg || String(r.tanggal), masuk: m, pulang: k, st: st });
  });
  return { rows: out, ringkas: rg };
}
function kirimBatch(c) {
  var siap = UP.val.rows.filter(function (r) { return r.st === 'siap'; }), N = 400, i = 0, tot = { baru: 0, diperbarui: 0, takDikenal: 0, tidakValid: 0 };
  var bar = $('#up-bar'), tx = $('#up-teks'); $$('[data-a=simpan],[data-a=reset]').forEach(function (b) { b.disabled = true; }); $('#up-prog').hidden = false;
  (function langkah() {
    if (i >= siap.length) { Toast.tampil('Presensi tersimpan: ' + tot.baru + ' baru, ' + tot.diperbarui + ' diperbarui.', 'sukses'); c.S.hasil = tot; UP = { nama: '', val: null }; c.ulang(); return; }
    Data.T('presensi.impor', { rows: siap.slice(i, i + N), sumber: c.S.sumber }).then(function (r) { ['baru', 'diperbarui', 'takDikenal', 'tidakValid'].forEach(function (k) { tot[k] += r.data[k]; }); i += N; var pc = Math.min(100, Math.round(i / siap.length * 100)); bar.style.width = pc + '%'; tx.textContent = pc + '% (' + Math.min(i, siap.length) + ' / ' + siap.length + ' baris)'; langkah(); })
      .catch(function (e) { Toast.tampil(e.message, 'galat'); $$('[data-a=simpan],[data-a=reset]').forEach(function (b) { b.disabled = false; }); });
  })();
}
daftarHal('unggah', {
  judul: 'Impor Presensi', st: { sumber: 'Intra Presensi', hasil: null }, muat: function () { return [['pegawai.pilihan', {}]]; },
  render: function (d, S) {
    var V = UP.val, rg = V ? V.ringkas : null, pil = { siap: ['ps-siap', 'Siap Impor'], cocok: ['ps-cocok', 'NIP Tidak Cocok'], dup: ['ps-dup', 'Duplikat Dilewati'], rusak: ['ps-rusak', 'Data Tidak Valid'] };
    var kartuSumber = function (v, jdl, ket) { var a = S.sumber === v; return '<label class="' + (a ? 'aktif' : '') + '"><b><input type="radio" name="sumber" value="' + v + '" data-c="sumber"' + (a ? ' checked' : '') + '> ' + jdl + (a ? '<span class="aktif-pil">Aktif</span>' : '') + '</b><p>' + ket + '</p></label>'; };
    var hasil = S.hasil && !V ? '<div class="info-biru">' + Ik('cek') + '<div>Impor terakhir: <b>' + angka(S.hasil.baru) + '</b> baris baru dan <b>' + angka(S.hasil.diperbarui) + '</b> diperbarui.</div></div>' : '';
    return headKehadiran() + tabKehadiran('unggah') + hasil +
      '<div class="langkah"><span class="no">1</span>Langkah 1: Pilihan Sumber Data</div><div class="pilih-kartu" role="radiogroup">' + kartuSumber('Intra Presensi', 'Intradikti (Tendik GPS / Fingerprint)', 'Format ekspor presensi harian Tenaga Kependidikan dari mesin fingerprint dan aplikasi GPS Intradikti.') + kartuSumber('Laporan Dosen', 'LaporanAbsen Dosen (laporanabsen.poliban.ac.id)', 'Format rekapitulasi kehadiran Dosen dari portal laporanabsen.poliban.ac.id.') + '</div>' +
      '<div class="langkah"><span class="no">2</span>Langkah 2: Unggah File Excel (.xlsx)</div><label class="zona-taruh' + (V ? ' ada' : '') + '"><input type="file" id="berkas" accept=".xlsx,.csv" data-c="file" hidden>' + Ik('unggah') + '<div><b>' + (V ? h(UP.nama) : 'Tarik &amp; lepas file .xlsx di sini') + '</b></div><div style="margin:6px 0 12px;font-size:13px">Dibaca langsung di peramban Anda • Format .xlsx atau .csv • Kolom: NIP, Tanggal, Jam Masuk, Jam Pulang</div><span class="btn">Pilih File dari Komputer</span></label>' +
      (V ? '<div class="langkah"><span class="no">3</span>Langkah 3: Ringkasan Validasi &amp; Pratinjau Data</div><div class="stat-kartu"><div><small>Total Baris</small><b>' + angka(rg.total) + '</b></div><div class="biru"><small>Siap Impor</small><b>' + angka(rg.siap) + '</b></div><div class="oranye"><small>NIP Tidak Cocok</small><b>' + angka(rg.cocok) + '</b></div><div class="abu"><small>Duplikat Dilewati</small><b>' + angka(rg.dup) + '</b></div></div>' + (rg.rusak ? '<div class="info-kuning">' + rg.rusak + ' baris tidak valid (NIP/tanggal kosong atau jam tidak terbaca) dan akan dilewati.</div>' : '') +
        tabel([{ h: 'NIP', c: function (r) { return '<span class="num">' + h(r.nip) + '</span>'; } }, { h: 'Nama', c: function (r) { return r.nama ? '<span class="nama">' + h(r.nama) + '</span>' : '<span style="color:var(--redup)">—</span>'; } }, { h: 'Tanggal', c: function (r) { return tglID(r.tanggal); } }, { h: 'Jam Masuk', c: function (r) { return '<span class="num">' + (r.masuk || '—') + '</span>'; } }, { h: 'Jam Pulang', c: function (r) { return '<span class="num">' + (r.pulang || '—') + '</span>'; } }, { h: 'Sumber', c: function () { return h(S.sumber); } }, { h: 'Status Validasi', c: function (r) { return '<span class="pil-status ' + pil[r.st][0] + '">' + pil[r.st][1] + '</span>'; } }], V.rows.slice(0, 8)) + (V.rows.length > 8 ? '<p class="sub-teks">Menampilkan 8 dari ' + angka(V.rows.length) + ' baris.</p>' : '') +
        '<div id="up-prog" hidden><div class="progres-baris"><span>Progres Batch Upload</span><span id="up-teks">0%</span></div><div class="progres tebal"><i id="up-bar"></i></div></div><div class="bar-aksi" style="margin-top:20px"><button class="btn" data-a="reset">Reset</button><button class="btn utama" data-a="simpan"' + (rg.siap ? '' : ' disabled') + '>' + Ik('cek') + 'Simpan Batch Presensi (' + angka(rg.siap) + ')</button></div>' : '');
  },
  aksi: {
    sumber: function (c, el) { c.S.sumber = el.value; c.ulang(); },
    file: function (c, el) {
      var f = el.files[0]; if (!f) return; if (f.size > 10 * 1024 * 1024) { Toast.tampil('Ukuran berkas maksimal 10 MB.', 'galat'); return; }
      XLSX_MINI.baca(f).then(function (raw) {
        var o = XLSX_MINI.keObjek(raw, { nip: ['nip', 'nomorindukpegawai', 'nik', 'id', 'idpegawai', 'userid', 'nippegawai'], tanggal: ['tanggal', 'tgl', 'date', 'tanggalpresensi', 'tanggalabsen', 'hari'], masuk: ['jammasuk', 'masuk', 'datang', 'jamdatang', 'checkin', 'in', 'waktumasuk', 'absenmasuk', 'jamdatang'], pulang: ['jampulang', 'pulang', 'keluar', 'checkout', 'out', 'waktupulang', 'absenpulang', 'jamkeluar'] }, { nip: ['atasan'], tanggal: ['lahir'] });
        if (o.kolom.nip === undefined || o.kolom.tanggal === undefined) throw new Error('Kolom NIP dan Tanggal tidak ditemukan. Periksa judul kolom pada baris pertama.');
        if (o.kolom.masuk === undefined && o.kolom.pulang === undefined) throw new Error('Kolom Jam Masuk / Jam Pulang tidak ditemukan.');
        if (o.rows.length > 20000) throw new Error('Maksimal 20.000 baris per berkas. Pisahkan per bulan.');
        UP = { nama: f.name, val: validasiUnggahan(o.rows, c.d[0].rows) }; c.S.hasil = null; c.ulang();
      }).catch(function (e) { UP = { nama: '', val: null }; Toast.tampil(e.message, 'galat'); c.ulang(); });
    },
    reset: function (c) { UP = { nama: '', val: null }; c.S.hasil = null; c.ulang(); },
    simpan: function (c) { kirimBatch(c); }
  }
});

/* ===================== CUTI & PERSETUJUAN ===================== */
daftarHal('pengajuan', {
  judul: 'Cuti & Persetujuan Atasan', st: { filter: 'Semua' }, muat: function () { return [['pengajuan.list', { scope: 'saya' }], ['libur.list', {}]]; },
  render: function (d, S) {
    var D = d[0], s = D.saldo, rows = D.rows.filter(function (a) { return S.filter === 'Semua' || (S.filter === 'Menunggu' ? a.status === 'Diajukan' : a.status === S.filter); });
    var chips = ['Semua', 'Menunggu', 'Disetujui', 'Ditolak'].map(function (f) { return '<button class="chip" aria-pressed="' + (S.filter === f) + '" data-a="filter" data-v="' + f + '">' + f + '</button>'; }).join('');
    var tb = rows.length ? tabel([{ h: 'Jenis', c: function (a) { return '<b>' + h(labelJenis(a.jenis)) + '</b>'; } }, { h: 'Rentang Tanggal', c: function (a) { return tglID(a.mulai) + (a.mulai !== a.selesai ? ' – ' + tglID(a.selesai) : ''); } }, { h: 'Hari', c: function (a) { return '<span class="num">' + a.hari + '</span> Hari'; } }, { h: 'Status', c: function (a) { return badgeAju(a.status); } },
      { h: 'Aksi', cls: 'aksi', c: function (a) { return a.status === 'Disetujui' ? '<button class="btn kecil" data-a="pdf" data-v="' + a.id + '">' + Ik('cetak') + 'Unduh PDF Ber-QR</button>' : a.status === 'Diajukan' ? '<small style="display:inline">Menunggu atasan</small> <button class="btn kecil garis-bahaya" data-a="batal" data-v="' + a.id + '">Batalkan</button>' : '<small style="display:inline">' + h(a.catatan || '—') + '</small>'; } }], rows) : kosongHtml('Belum ada pengajuan', 'Riwayat pengajuan Anda tampil di sini.');
    return headCuti() + tabCuti('pengajuan') + '<div class="dua-lajur"><section class="form-kartu" aria-labelledby="t-aju"><h3 id="t-aju">' + Ik('file') + 'Ajukan Cuti / Izin / DL / Tubel</h3><form id="fp-aju" novalidate>' +
      fld('Jenis Pengajuan', '<select class="sel" id="f-jenis" name="jenis">' + JENIS_AJU.map(function (j) { return '<option value="' + j + '">' + labelJenis(j) + '</option>'; }).join('') + '</select>', { wajib: 1 }) +
      '<div class="kotak-info" id="info-kuota">' + Ik('info') + '<span>Sisa Kuota Cuti Tahunan Anda: ' + s.sisa + ' Hari</span></div>' +
      '<div class="grid-fld" style="grid-template-columns:1fr 1fr">' + fld('Tgl Mulai', inp('mulai', hariIni(), { type: 'date' }), { wajib: 1, id: 'f-mulai' }) + fld('Tgl Selesai', inp('selesai', hariIni(), { type: 'date' }), { wajib: 1, id: 'f-selesai' }) + '</div>' +
      '<div class="kotak-info" id="info-hari">' + Ik('kalender') + '<span id="info-hari-t">1 Hari Kerja Efektif (Akhir pekan &amp; Hari Libur dikecualikan)</span></div>' +
      fld('Alasan', area('alasan', '', 'Tuliskan alasan pengajuan cuti, izin, atau keterangan tugas dinas...'), { wajib: 1, id: 'f-alasan' }) +
      '<div class="fld"><label>Dokumen Pendukung</label><label class="zona-taruh" style="padding:18px"><input type="file" name="lampiran" id="f-lampiran" accept=".pdf,.jpg,.jpeg,.png" hidden>' + Ik('unggah') + '<div><b id="lamp-nama">Unggah dokumen pendukung</b></div><small>Format PDF/JPG/PNG maksimal 2 MB (Surat Dokter / Surat Tugas)</small></label></div>' +
      '<p class="galat-teks" id="aju-gal" role="alert" hidden></p><button class="btn utama blok" type="submit" id="aju-ok">' + Ik('kirim') + 'Kirim Pengajuan</button></form></section>' +
      '<section class="kartu-isi" style="margin:0"><div class="hal-kepala" style="margin-bottom:12px"><h3 style="font-size:19px;margin:0;display:flex;gap:10px;align-items:center">' + Ik('riwayat') + 'Riwayat Pengajuan &amp; Pratinjau</h3><div class="chip-baris" style="margin:0">' + chips + '</div></div>' + tb + '</section></div>';
  },
  aksi: {
    filter: function (c, el) { c.S.filter = el.dataset.v; c.ulang(); },
    pdf: function (c, el) { cetakSuratPengajuan(el.dataset.v); },
    batal: function (c, el) { Modal.konfirm('Batalkan pengajuan', 'Pengajuan ini akan dibatalkan.', 'Batalkan pengajuan', true).then(function () { return Data.T('pengajuan.batal', { id: el.dataset.v }); }).then(function () { Toast.tampil('Pengajuan dibatalkan.', 'sukses'); c.ulang(); }).catch(function (e) { if (e) Toast.tampil(e.message, 'galat'); }); },
    siap: function (c) {
      var f = $('#fp-aju'); if (!f) return; var libur = {}; c.d[1].rows.forEach(function (x) { libur[x.tanggal] = 1; }); var s = c.d[0].saldo;
      function hitungInfo() {
        var v = ambilForm(f), n = hariKerjaKlien(v.mulai, v.selesai, libur), el = $('#info-hari'), t = $('#info-hari-t');
        t.textContent = n ? n + ' Hari Kerja Efektif (Akhir pekan & Hari Libur dikecualikan)' : 'Rentang tanggal tidak memuat hari kerja'; el.className = 'kotak-info' + (n ? '' : ' merah');
        var k = $('#info-kuota'); k.querySelector('span').textContent = v.jenis === 'Cuti' ? 'Sisa Kuota Cuti Tahunan Anda: ' + s.sisa + ' Hari' + (n > s.sisa ? ' — tidak cukup untuk ' + n + ' hari' : '') : 'Jenis ini tidak memotong kuota cuti tahunan.'; k.className = 'kotak-info' + (v.jenis === 'Cuti' && n > s.sisa ? ' merah' : '');
      }
      ['f-jenis', 'f-mulai', 'f-selesai'].forEach(function (id) { $('#' + id).addEventListener('input', hitungInfo); $('#' + id).addEventListener('change', hitungInfo); }); hitungInfo();
      $('#f-lampiran').addEventListener('change', function () { var x = this.files[0]; $('#lamp-nama').textContent = x ? x.name : 'Unggah dokumen pendukung'; });
      f.onsubmit = function (e) {
        e.preventDefault(); var v = ambilForm(f), b = $('#aju-ok'), g = $('#aju-gal'), tx = b.innerHTML; g.hidden = true;
        $$('.fld.salah', f).forEach(function (x) { x.classList.remove('salah'); var p = $('.pesan', x); if (p) p.remove(); });
        var file = v.lampiran, p = { jenis: v.jenis, mulai: v.mulai, selesai: v.selesai, alasan: v.alasan };
        if (file && file.size > 2 * 1024 * 1024) { g.textContent = 'Lampiran terlalu besar (maksimal ±2 MB).'; g.hidden = false; return; }
        b.disabled = true; b.innerHTML = '<span class="putar"></span>';
        (file ? dataBerkas(file).then(function (x) { p.lampiranData = x; p.lampiranNama = file.name; p.lampiranMime = file.type; }) : Promise.resolve()).then(function () { return Data.T('pengajuan.buat', p); })
          .then(function (r) { Toast.tampil('Pengajuan terkirim (' + r.data.hari + ' hari kerja).', 'sukses'); c.ulang(); })
          .catch(function (er) { b.disabled = false; b.innerHTML = tx; if (er.fields) tampilGalat(f, er.fields); g.textContent = er.message; g.hidden = false; });
      };
    }
  }
});

/* ===================== UANG MAKAN ===================== */
function baris(c) { var out = [['NIP', 'Nama', 'Tanggal Kehadiran']]; saringUM(c).forEach(function (r) { r.tanggal.forEach(function (t) { out.push([r.nip, r.nama, t]); }); }); return out; }
function saringUM(c) { var S = c.S; return c.d[0].rows.filter(function (r) { return cocok(r.nama + ' ' + r.nip, S.q); }); }
daftarHal('uangmakan', {
  judul: 'Uang Makan', st: { bulan: bulanIni(), kategori: '', status: '', unit: '', q: '', page: 1, per: 5 },
  muat: function (S) { return [['uangmakan.hitung', { bulan: S.bulan, kategori: S.kategori, status: S.status, unit: S.unit }], ['pegawai.pilihan', {}]]; },
  render: function (d, S) {
    var D = d[0], f = saringUM({ c: 0, S: S, d: d }), hal = f.slice((S.page - 1) * S.per, S.page * S.per);
    function fl(l, id, inner) { return '<div class="fld"><label for="f-' + id + '">' + l + '</label>' + inner + '</div>'; }
    return '<div class="hal-kepala"><div><h1>Rekap Uang Makan</h1><p class="sub-teks">Rekapitulasi hari kerja pegawai untuk perhitungan tunjangan uang makan bulanan.</p></div></div>' +
      '<div class="info-biru">' + Ik('info') + '<div>Menghitung hari kerja yang memiliki catatan Jam Masuk <b>ATAU</b> Jam Pulang; otomatis mengecualikan Akhir Pekan, Hari Libur, Cuti, Alpha, Dinas Luar, dan Tugas Belajar.</div></div>' +
      '<div class="bar-filter">' + fl('Bulan / Tahun', 'bulan', sel('bulan', opsiBulan(), S.bulan, { data: 'data-f="bulan"' }).replace('class="sel"', 'class="sel pil"')) + fl('Kategori', 'kategori', sel('kategori', [['', 'Semua Kategori'], 'Dosen', 'Tendik'], S.kategori, { data: 'data-f="kategori"' }).replace('class="sel"', 'class="sel pil"')) + fl('Status Kepegawaian', 'status', sel('status', [['', 'Semua Status']].concat(STATUS_PEG), S.status, { data: 'data-f="status"' }).replace('class="sel"', 'class="sel pil"')) +
      fl('Unit / 22 Prodi', 'unit', '<select class="sel pil" id="f-unit" name="unit" data-f="unit">' + opsiUnit(d[1].rows, 'Semua Unit / 22 Prodi').map(function (o) { return '<option value="' + h(o[0]) + '"' + (o[0] === S.unit ? ' selected' : '') + '>' + h(o[1]) + '</option>'; }).join('') + '</select>') + fl('Cari NIP / Nama', 'q', '<input class="in pil" id="f-q" data-f="q" value="' + h(S.q) + '" placeholder="Cari NIP atau Nama..." autocomplete="off">') + '</div>' +
      '<div class="bar-aksi"><button class="btn" data-a="csv">' + Ik('unduh') + 'Unduh CSV</button><button class="btn royal" data-a="xlsx">' + Ik('kosong') + 'Unduh Excel (.xlsx)</button><button class="btn royal" data-a="pdf">' + Ik('cetak') + 'Cetak PDF Berita Acara Ber-QR</button></div>' +
      '<div class="kpi-grid" style="grid-template-columns:repeat(4,minmax(0,1fr))">' + kpi('Hari Kerja', D.hariKerja, 'berjalan bulan ini', 'var(--korporat)') + kpi('Pegawai Berhak', angka(D.rows.length), 'memiliki hari hadir', 'var(--hadir)') + kpi('Total Hari Uang Makan', angka(D.totalHari), 'hari-pegawai', 'var(--cuti)') + kpi('Tanpa Hari Hadir', angka(D.pegawaiTanpaKehadiran), 'pegawai', 'var(--alpha)') + '</div>' +
      tabel([{ h: 'No', c: function (r, i) { return '<span class="num">' + ((S.page - 1) * S.per + i + 1) + '</span>'; } }, { h: 'NIP', c: function (r) { return '<span class="nama num">' + h(r.nip) + '</span>'; } }, { h: 'Nama', c: function (r) { return '<b>' + h(r.nama) + '</b><small>' + h([r.jabatan, r.unit].filter(Boolean).join(' • ')) + '</small>'; } },
        { h: 'Tanggal Kehadiran', c: function (r) { return '<div class="tgl-list">' + r.tanggal.map(function (t) { return t.slice(8); }).join(', ') + '</div><span class="hari-badge">' + r.jumlah + ' Hari</span>'; } }], hal, { kosong: kosongHtml('Belum ada data', 'Belum ada pegawai dengan hari hadir pada filter ini.') }) + paging(f.length, S.page, S.per);
  },
  aksi: {
    xlsx: function (c) { unduhXlsx('uang-makan-' + c.S.bulan, 'Uang Makan', baris(c)); }, csv: function (c) { unduhCsv('uang-makan-' + c.S.bulan, baris(c)); },
    pdf: function (c) {
      var w = bukaJendelaCetak(), S = c.S;
      API.panggil('dok.uangMakan', { bulan: S.bulan, kategori: S.kategori, status: S.status, unit: S.unit }).then(function (r) {
        var d = r.data, filt = [S.kategori, S.status, S.unit].filter(Boolean).join(' · ') || 'Semua pegawai';
        isiJendelaCetak(w, 'Berita Acara Uang Makan ' + d.bulan, '<div class="kop"><div><h1>' + h(d.instansi) + '</h1><small>Berita Acara Rekapitulasi Uang Makan</small></div><div class="kanan"><b>PERIODE ' + h(labelBulan(d.bulan).toUpperCase()) + '</b><br><small>No. verifikasi ' + h(d.kode) + '</small></div></div>' +
          '<p>Rekapitulasi hari kerja pegawai untuk perhitungan uang makan. Kehadiran dihitung bila terdapat catatan jam masuk atau jam pulang pada hari kerja (tanpa Sabtu, Minggu, dan hari libur); hari cuti, alpha, dinas luar, dan tugas belajar tidak dihitung. Cakupan: <b>' + h(filt) + '</b>.</p>' +
          '<table><thead><tr><th>No</th><th>NIP</th><th>Nama</th><th>Unit</th><th class="kanan">Jumlah Hari</th></tr></thead><tbody>' + d.rows.map(function (x, i) { return '<tr><td>' + (i + 1) + '</td><td>' + h(x.nip) + '</td><td>' + h(x.nama) + '</td><td>' + h(x.unit) + '</td><td class="kanan">' + x.jumlah + '</td></tr>'; }).join('') + '<tr><th colspan="4" class="kanan">Total (' + d.ringkas.pegawai + ' pegawai)</th><th class="kanan">' + d.ringkas.totalHari + '</th></tr></tbody></table>' +
          '<div class="ttd"><div>Disiapkan oleh<br><br><br><br><b>' + h(d.penerbit) + '</b></div><div>Mengetahui<br><br><br><br><b>…………………………</b></div></div>' + blokQR(d.kode, 'Diterbitkan ' + d.dibuat.slice(0, 16) + ' · ' + d.ringkas.totalHari + ' hari-pegawai'));
      }).catch(function (e) { if (w) w.close(); Toast.tampil(e.message, 'galat'); });
    }
  }
});
