/* =====================================================================
   Logika.gs — SI-PREG POLIBAN · logika bisnis MURNI
   ---------------------------------------------------------------------
   Berkas ini dipakai sama persis oleh:
     1) server Google Apps Script  (adaptor: Kode.gs)
     2) mode demo di peramban      (adaptor: frontend/js/demo.js)
     3) uji Node                   (tools/uji.js)
   Hanya memakai CC.env (db, now, today, uuid, hmac, lock, ...).
   Kontrak API: POST text/plain { action, token, payload }
                → { ok, data, error:{code,message,fields}, ms, v, cached }
   ===================================================================== */

var CC = { A: {}, env: null, VERSI: '1.0.0' };

/* ---------- konstanta & skema ---------- */
var SESI_JAM = 12;
var LUAS = ['superadmin', 'admin', 'pimpinan'];      // peran yang melihat seluruh pegawai
var ADM = ['superadmin', 'admin'];
var STATUS_KEPEG = ['CPNS', 'PNS', 'PPPK', 'Honorer'];
var JENIS_PEG = ['Dosen', 'Tendik'];
var JENIS_AJU = ['Cuti', 'Sakit', 'Izin', 'Dinas Luar', 'Tugas Belajar'];
var KODE_AJU = { 'Cuti': 'C', 'Sakit': 'S', 'Izin': 'I', 'Dinas Luar': 'D', 'Tugas Belajar': 'T' };

var KUNCI_TAB = {
  Pegawai: 'nip', Pengguna: 'nip', Pengaturan: 'kunci', HariLibur: 'tanggal',
  Dokumen: 'kode', Organisasi: 'id', Pengajuan: 'id', SaldoCuti: 'id', Log: 'id', AntrianNotif: 'id', CatatanHarian: 'id'
};
var SKEMA = {
  Pegawai: ['nip', 'nama', 'pangkatGol', 'status', 'jenis', 'jabatan', 'tmtJabatan', 'unit', 'atasan', 'aktif', 'hp', 'email', 'presensiPertama', 'dibuat'],
  Organisasi: ['id', 'tipe', 'nama', 'induk', 'kode'],
  Pengguna: ['nip', 'nama', 'role', 'hash', 'salt', 'aktif', 'gagal', 'kunciSampai', 'terakhirMasuk'],
  Pengajuan: ['id', 'nip', 'jenis', 'mulai', 'selesai', 'hari', 'alasan', 'lampiran', 'status', 'approver', 'catatan', 'dibuat', 'diputus'],
  SaldoCuti: ['id', 'nip', 'tahun', 'kuota', 'terpakai'],
  HariLibur: ['tanggal', 'keterangan', 'aktif'],
  Pengaturan: ['kunci', 'nilai'],
  Log: ['id', 'waktu', 'nip', 'aksi', 'detail'],
  Dokumen: ['kode', 'jenis', 'judul', 'periode', 'ringkas', 'cek', 'penerbit', 'dibuat'],
  AntrianNotif: ['id', 'kanal', 'tujuan', 'nama', 'subjek', 'pesan', 'event', 'status', 'percobaan', 'respon', 'dibuat', 'dikirim'],
  CatatanHarian: ['id', 'nip', 'tanggal', 'catatan', 'dibuat'],
  PRESENSI: ['id', 'nip', 'tanggal', 'masuk', 'pulang', 'sumber']
};
var PENGATURAN_DEF = {
  NAMA_INSTANSI: 'Politeknik Negeri Banjarmasin', JAM_MASUK: '08:00', JAM_PULANG: '16:00', KUOTA_CUTI: '12',
  NOTIF_WA_AKTIF: 'off', NOTIF_EMAIL_AKTIF: 'off'
};
var PENGATURAN_PUBLIK = ['NAMA_INSTANSI', 'JAM_MASUK', 'JAM_PULANG'];
var NOTIF = {
  PENGAJUAN_BARU: { subjek: 'Pengajuan {jenis} menunggu persetujuan', pesan: 'Yth. {nama}, {pemohon} mengajukan {jenis} ({mulai} s.d. {selesai}). Mohon ditindaklanjuti di SI-PREG POLIBAN.' },
  PENGAJUAN_DISETUJUI: { subjek: 'Pengajuan {jenis} disetujui', pesan: 'Yth. {nama}, pengajuan {jenis} Anda ({mulai} s.d. {selesai}) telah DISETUJUI.' },
  PENGAJUAN_DITOLAK: { subjek: 'Pengajuan {jenis} ditolak', pesan: 'Yth. {nama}, pengajuan {jenis} Anda ({mulai} s.d. {selesai}) DITOLAK. Catatan: {catatan}' }
};

/* ---------- util ---------- */
function galat_(code, msg, fields) { var e = new Error(msg); e.code = code; if (fields) e.fields = fields; return e; }
function pad2_(n) { return n < 10 ? '0' + n : '' + n; }
function tglParse_(s) { var p = String(s).split('-'); return new Date(Date.UTC(+p[0], +p[1] - 1, +p[2])); }
function tglStr_(d) { return d.getUTCFullYear() + '-' + pad2_(d.getUTCMonth() + 1) + '-' + pad2_(d.getUTCDate()); }
function hariKe_(s) { return tglParse_(s).getUTCDay(); }
function akhirBulan_(bln) { var p = bln.split('-'); return new Date(Date.UTC(+p[0], +p[1], 0)).getUTCDate(); }
function tanggalBulan_(bln) { var n = akhirBulan_(bln), a = []; for (var i = 1; i <= n; i++) a.push(bln + '-' + pad2_(i)); return a; }
function tambahHari_(s, n) { var d = tglParse_(s); d.setUTCDate(d.getUTCDate() + n); return tglStr_(d); }
function rentang_(a, b) { var r = [], d = a; while (d <= b && r.length < 400) { r.push(d); d = tambahHari_(d, 1); } return r; }
function jam_(v) { if (v === null || v === undefined || v === '') return ''; var m = String(v).trim().replace('.', ':').match(/^(\d{1,2}):(\d{2})/); return (m && +m[1] < 24 && +m[2] < 60) ? pad2_(+m[1]) + ':' + m[2] : ''; }
function tgl_(v) {
  var s = String(v || '').trim(), m;
  if ((m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/))) return m[1] + '-' + pad2_(+m[2]) + '-' + pad2_(+m[3]);
  if ((m = s.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})/))) return m[3] + '-' + pad2_(+m[2]) + '-' + pad2_(+m[1]);
  return '';
}
function nipBersih_(v) { return String(v == null ? '' : v).replace(/[\s'"]/g, ''); }
function str_(v, maks) { return String(v == null ? '' : v).trim().slice(0, maks || 300); }
function bulanValid_(b) { if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(String(b || ''))) throw galat_('VALIDATION', 'Format bulan harus YYYY-MM.'); return b; }
function db_() { return CC.env.db; }
function tabP_(bln) { return 'P_' + bln.replace('-', '_'); }
function isi_(t, o) { return String(t).replace(/\{(\w+)\}/g, function (m, k) { return o[k] == null ? '' : o[k]; }); }
function daftar_(nama, roles, tulis, fn, publik) { CC.A[nama] = { roles: roles, tulis: !!tulis, publik: !!publik, fn: fn }; }

function setelan_() {
  var o = {}; Object.keys(PENGATURAN_DEF).forEach(function (k) { o[k] = PENGATURAN_DEF[k]; });
  db_().all('Pengaturan').forEach(function (r) { if (r.kunci && PENGATURAN_DEF[r.kunci] !== undefined) o[r.kunci] = String(r.nilai); });
  return o;
}
function catat_(u, aksi, detail) {
  db_().insert('Log', [{ id: CC.env.uuid(), waktu: CC.env.now(), nip: u ? u.nip : '-', aksi: aksi, detail: str_(detail, 400) }]);
}
function bawahan_(nip) {
  var peta = {}, hasil = {}, antri = [nip];
  db_().all('Pegawai').forEach(function (p) { if (p.atasan) (peta[p.atasan] = peta[p.atasan] || []).push(p.nip); });
  while (antri.length) { var x = antri.pop(); (peta[x] || []).forEach(function (y) { if (!hasil[y]) { hasil[y] = 1; antri.push(y); } }); }
  return hasil;
}
function lingkup_(u) {
  if (LUAS.indexOf(u.role) >= 0) return function () { return true; };
  var b = bawahan_(u.nip);
  return function (p) { return p.nip === u.nip || !!b[p.nip]; };
}
function punyaBawahan_(nip) { return db_().all('Pegawai').some(function (p) { return p.atasan === nip && p.aktif !== 'Nonaktif'; }); }
function filterJenis_(p, jenis) {
  if (!jenis || jenis === 'Semua') return true;
  if (jenis === 'PNS') return p.status === 'PNS' || p.status === 'CPNS';
  if (jenis === 'Non ASN') return p.status === 'Honorer';
  return p.status === jenis;
}
function pegAktif_(u, q) {
  q = (q && typeof q === 'object') ? q : { jenis: q };
  var ok = lingkup_(u);
  return db_().all('Pegawai').filter(function (p) {
    return p.aktif !== 'Nonaktif' && ok(p) && filterJenis_(p, q.jenis) && (!q.status || p.status === q.status) && (!q.kategori || p.jenis === q.kategori) && (!q.unit || p.unit === q.unit);
  });
}
function antre_(event, nipTujuan, v) {
  var s = setelan_(), p = db_().get('Pegawai', nipTujuan), t = NOTIF[event];
  if (!p || !t) return;
  v = v || {}; v.nama = p.nama;
  var now = CC.env.now(), rows = [];
  if (s.NOTIF_WA_AKTIF === 'on' && p.hp) rows.push({ id: CC.env.uuid(), kanal: 'WA', tujuan: p.hp, nama: p.nama, subjek: '', pesan: isi_(t.pesan, v), event: event, status: 'Antri', percobaan: 0, respon: '', dibuat: now, dikirim: '' });
  if (s.NOTIF_EMAIL_AKTIF === 'on' && p.email) rows.push({ id: CC.env.uuid(), kanal: 'EMAIL', tujuan: p.email, nama: p.nama, subjek: isi_(t.subjek, v), pesan: isi_(t.pesan, v), event: event, status: 'Antri', percobaan: 0, respon: '', dibuat: now, dikirim: '' });
  if (rows.length) { db_().insert('AntrianNotif', rows); CC.env.nq(); }
}

/* ---------- sesi (token HMAC tanpa penyimpanan) ---------- */
function tandai_(p) { var b = CC.env.b64enc(JSON.stringify(p)); return b + '.' + CC.env.hmac(b); }
function buatToken_(nip, role, nama) { var now = Date.now(); return tandai_({ u: nip, r: role, n: nama || '', i: now, x: now + SESI_JAM * 3600e3 }); }
CC.verifikasi = function (t, sesi) {
  try {
    var q = String(t || '').split('.');
    if (q.length !== 2 || !CC.env.samaAman(CC.env.hmac(q[0]), q[1])) return null;
    var p = JSON.parse(CC.env.b64dec(q[0])), now = Date.now();
    if (!p.x || p.x < now) return null;
    var pg = db_().get('Pengguna', p.u);                       // peran & status selalu dibaca terbaru
    if (!pg || pg.aktif === 'Nonaktif') return null;
    if (sesi && now - p.i > SESI_JAM * 1800e3) sesi.tokenBaru = buatToken_(pg.nip, pg.role, pg.nama);
    return { nip: pg.nip, role: pg.role, nama: pg.nama };
  } catch (e) { return null; }
};
CC.handle = function (req) {
  var a = CC.A[req.action];
  if (!a) return { ok: false, error: { code: 'NOT_FOUND', message: 'Aksi tidak dikenal.' } };
  var u = null, sesi = {};
  if (!a.publik) {
    u = CC.verifikasi(req.token, sesi);
    if (!u) return { ok: false, error: { code: 'AUTH_REQUIRED', message: 'Sesi berakhir. Silakan masuk kembali.' } };
    if (a.roles && a.roles.indexOf(u.role) < 0) return { ok: false, error: { code: 'FORBIDDEN', message: 'Anda tidak memiliki akses ke fitur ini.' } };
  }
  try {
    var run = function () { return a.fn({ u: u }, req.payload || {}); };
    var res = { ok: true, data: a.tulis ? CC.env.lock(run) : run() };
    if (sesi.tokenBaru) res.tokenBaru = sesi.tokenBaru;
    return res;
  } catch (e) { return { ok: false, error: { code: e.code || 'SERVER', message: e.message || 'Terjadi kesalahan.', fields: e.fields } }; }
};

/* ============================ AUTENTIKASI ============================ */
daftar_('auth.login', null, true, function (c, p) {
  var nip = nipBersih_(p.nip), pg = db_().get('Pengguna', nip), now = Date.now();
  var salah = galat_('AUTH_FAILED', 'NIP atau kata sandi salah.');
  if (!nip || !p.sandi) throw galat_('VALIDATION', 'NIP dan kata sandi wajib diisi.');
  if (!pg || pg.aktif === 'Nonaktif') throw salah;
  if (Number(pg.kunciSampai || 0) > now) throw galat_('LOCKED', 'Akun terkunci sementara karena terlalu banyak percobaan. Coba lagi beberapa menit lagi.');
  if (!CC.env.samaAman(CC.env.hash(String(p.sandi), pg.salt), pg.hash)) {
    var g = Number(pg.gagal || 0) + 1;
    db_().update('Pengguna', nip, { gagal: g, kunciSampai: g >= 5 ? now + 15 * 60e3 : '' });
    if (g >= 5) db_().update('Pengguna', nip, { gagal: 0 });
    catat_({ nip: nip }, 'LOGIN_GAGAL', 'percobaan ' + g);
    CC.env.simpanSekarang && CC.env.simpanSekarang();
    throw salah;
  }
  db_().update('Pengguna', nip, { gagal: 0, kunciSampai: '', terakhirMasuk: CC.env.now() });
  catat_({ nip: nip }, 'LOGIN', '');
  return { token: buatToken_(pg.nip, pg.role, pg.nama), me: { nip: pg.nip, nama: pg.nama, role: pg.role } };
}, true);

daftar_('auth.gantiSandi', null, true, function (c, p) {
  var pg = db_().get('Pengguna', c.u.nip);
  if (!CC.env.samaAman(CC.env.hash(String(p.lama || ''), pg.salt), pg.hash)) throw galat_('VALIDATION', 'Kata sandi lama tidak cocok.', { lama: 'Tidak cocok' });
  var baru = String(p.baru || '');
  if (baru.length < 8 || !/\d/.test(baru) || !/[A-Za-z]/.test(baru)) throw galat_('VALIDATION', 'Kata sandi baru minimal 8 karakter dan memuat huruf serta angka.', { baru: 'Terlalu lemah' });
  var salt = CC.env.uuid() + CC.env.uuid();
  db_().update('Pengguna', c.u.nip, { salt: salt, hash: CC.env.hash(baru, salt) });
  catat_(c.u, 'GANTI_SANDI', '');
  return { ok: true };
});

function menu_(u, bawahan) {
  var adm = ADM.indexOf(u.role) >= 0, luas = LUAS.indexOf(u.role) >= 0, pantau = luas || bawahan, super_ = u.role === 'superadmin';
  var m = [];
  if (pantau) m.push({ id: 'dashboard', label: 'Dashboard', ikon: 'dashboard' }); else m.push({ id: 'saya', label: 'Dashboard Pribadi', ikon: 'dashboard' });
  var pg = [];
  if (adm) { pg.push({ id: 'nominatif', label: 'Daftar Nominatif' }, { id: 'berhenti', label: 'Pegawai Berhenti' }, { id: 'unit', label: 'Pengaturan Unit Organisasi' }, { id: 'libur', label: 'Hari Libur' }); }
  if (pg.length) m.push({ grup: 'Pegawai', ikon: 'pegawai', item: pg });
  var kh = [];
  if (pantau) kh.push({ id: 'riwayat', label: 'Riwayat Perekaman Kehadiran' }, { id: 'status', label: 'Status Kehadiran Pegawai' });
  else kh.push({ id: 'riwayat', label: 'Riwayat Kehadiran Saya' });
  if (adm) kh.push({ id: 'unggah', label: 'Unggah Presensi' });
  kh.push({ id: 'pengajuan', label: 'Surat Tugas, Cuti & Izin' });
  if (adm || bawahan) kh.push({ id: 'persetujuan', label: 'Persetujuan', badge: 'persetujuan' });
  kh.push({ id: 'catatan', label: 'Catatan Harian Pegawai' });
  if (pantau) kh.push({ id: 'rekap', label: 'Laporan Rekapitulasi Bulanan' }, { id: 'pelanggaran', label: 'Laporan Pelanggaran Perekaman' });
  if (adm) kh.push({ id: 'saldo', label: 'Saldo Cuti Pegawai' });
  m.push({ grup: 'Kehadiran', ikon: 'kehadiran', item: kh });
  if (luas) m.push({ id: 'uangmakan', label: 'Uang Makan', ikon: 'uang' });
  if (super_) m.push({ grup: 'Pengaturan', ikon: 'pengaturan', item: [{ id: 'pengguna', label: 'Pengguna & Peran' }, { id: 'log', label: 'Log Aktivitas' }, { id: 'pengaturan', label: 'Pengaturan Sistem' }] });
  return m;
}
function jmlMenunggu_(u) {
  var adm = ADM.indexOf(u.role) >= 0, pegMap = {};
  db_().all('Pegawai').forEach(function (p) { pegMap[p.nip] = p; });
  return db_().all('Pengajuan').filter(function (a) {
    if (a.status !== 'Diajukan' || a.nip === u.nip) return false;
    return adm || (pegMap[a.nip] && pegMap[a.nip].atasan === u.nip);
  }).length;
}
daftar_('auth.boot', null, false, function (c) {
  var u = c.u, s = setelan_(), b = punyaBawahan_(u.nip), pub = {};
  PENGATURAN_PUBLIK.forEach(function (k) { pub[k] = s[k]; });
  var peg = db_().get('Pegawai', u.nip);
  return {
    me: { nip: u.nip, nama: u.nama, role: u.role, jabatan: peg ? peg.jabatan : '', unit: peg ? peg.unit : '', atasan: b },
    menu: menu_(u, b), badge: { persetujuan: jmlMenunggu_(u) }, setelan: pub,
    awal: (LUAS.indexOf(u.role) >= 0 || b) ? 'dashboard' : 'saya'
  };
});

/* ============================ PEGAWAI & ORGANISASI ============================ */
function pubPeg_(p) {
  return { nip: p.nip, nama: p.nama, pangkatGol: p.pangkatGol, status: p.status, jenis: p.jenis, jabatan: p.jabatan, tmtJabatan: p.tmtJabatan, unit: p.unit, atasan: p.atasan, aktif: p.aktif, hp: p.hp, email: p.email };
}
daftar_('pegawai.semua', ADM, false, function (c, p) {
  var nama = {}; db_().all('Pegawai').forEach(function (x) { nama[x.nip] = x.nama; });
  return { rows: db_().all('Pegawai').map(function (x) { var o = pubPeg_(x); o.atasanNama = nama[x.atasan] || ''; return o; }) };
});
daftar_('pegawai.pilihan', null, false, function () {            // ringkas, untuk dropdown atasan
  return { rows: db_().all('Pegawai').filter(function (x) { return x.aktif !== 'Nonaktif'; }).map(function (x) { return { nip: x.nip, nama: x.nama, jabatan: x.jabatan, unit: x.unit, status: x.status, jenis: x.jenis }; }) };
});
function normStatus_(v) {
  var raw = String(v == null ? '' : v).trim(), s = raw.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  if (!s) return '';
  if (/^cpns|calon pns|calon pegawai negeri/.test(s)) return 'CPNS';
  if (/pppk|p3k|perjanjian kerja/.test(s)) return 'PPPK';
  if (/honor|non asn|nonasn|kontrak|tidak tetap|outsourc|\bblu\b|\bbadan layanan/.test(s)) return 'Honorer';
  if (/^pns|pegawai negeri|^asn\b/.test(s)) return 'PNS';
  return raw;
}
function normJenis_(v) {
  var raw = String(v == null ? '' : v).trim(), s = raw.toLowerCase();
  if (!s) return '';
  if (/dosen|pengajar|guru besar|lektor|asisten ahli/.test(s)) return 'Dosen';
  if (/tendik|kependidikan|\bjft\b|\bjfu\b|administrasi|pranata|teknisi|pustakawan|arsiparis|\bstaf|staff|pelaksana/.test(s)) return 'Tendik';
  return raw;
}
function validasiPeg_(p) {
  var f = {}, o = {
    nip: nipBersih_(p.nip), nama: str_(p.nama, 150), pangkatGol: str_(p.pangkatGol, 30), status: normStatus_(str_(p.status, 40)), jenis: normJenis_(str_(p.jenis, 40)),
    jabatan: str_(p.jabatan, 150), tmtJabatan: tgl_(p.tmtJabatan) || '', unit: str_(p.unit, 150), atasan: nipBersih_(p.atasan),
    hp: str_(p.hp, 20).replace(/[^\d+]/g, ''), email: str_(p.email, 120).toLowerCase()
  };
  if (/^\d+(\.\d+)?e\+\d+$/i.test(o.nip)) f.nip = 'NIP terbaca sebagai angka ilmiah (Excel) — ubah kolom NIP menjadi format Teks lalu isi ulang';
  else if (!/^[0-9A-Za-z.\-]{5,30}$/.test(o.nip)) f.nip = 'NIP/ID tidak valid (5–30 karakter huruf/angka)';
  if (!o.nama) f.nama = 'Nama wajib diisi';
  if (STATUS_KEPEG.indexOf(o.status) < 0) f.status = 'Pilih status kepegawaian';
  if (JENIS_PEG.indexOf(o.jenis) < 0) f.jenis = 'Pilih Dosen atau Tendik';
  if (o.email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(o.email)) f.email = 'Format email salah';
  if (o.atasan && o.atasan === o.nip) f.atasan = 'Atasan tidak boleh diri sendiri';
  return { o: o, f: f };
}
function buatPengguna_(nip, nama, sandi) {
  var salt = CC.env.uuid() + CC.env.uuid();
  db_().insert('Pengguna', [{ nip: nip, nama: nama, role: 'pegawai', hash: CC.env.hash(sandi, salt), salt: salt, aktif: 'Aktif', gagal: 0, kunciSampai: '', terakhirMasuk: '' }]);
}
daftar_('pegawai.simpan', ADM, true, function (c, p) {
  var v = validasiPeg_(p);
  if (Object.keys(v.f).length) throw galat_('VALIDATION', 'Periksa kembali isian yang ditandai.', v.f);
  var ada = db_().get('Pegawai', v.o.nip), sandiAwal = '';
  if (ada) { db_().update('Pegawai', v.o.nip, v.o); db_().update('Pengguna', v.o.nip, { nama: v.o.nama }); }
  else {
    v.o.aktif = 'Aktif'; v.o.presensiPertama = ''; v.o.dibuat = CC.env.now();
    db_().insert('Pegawai', [v.o]);
    if (!db_().get('Pengguna', v.o.nip)) { sandiAwal = CC.env.sandiAcak(10); buatPengguna_(v.o.nip, v.o.nama, sandiAwal); }
  }
  catat_(c.u, ada ? 'PEGAWAI_UBAH' : 'PEGAWAI_TAMBAH', v.o.nip + ' ' + v.o.nama);
  return { nip: v.o.nip, baru: !ada, sandiAwal: sandiAwal };
});
daftar_('pegawai.aktif', ADM, true, function (c, p) {
  var nip = nipBersih_(p.nip), pg = db_().get('Pegawai', nip); if (!pg) throw galat_('NOT_FOUND', 'Pegawai tidak ditemukan.');
  var st = p.aktif ? 'Aktif' : 'Nonaktif';
  db_().update('Pegawai', nip, { aktif: st });
  if (db_().get('Pengguna', nip)) db_().update('Pengguna', nip, { aktif: st });
  catat_(c.u, p.aktif ? 'PEGAWAI_AKTIF' : 'PEGAWAI_NONAKTIF', nip);
  return { nip: nip, aktif: st };
});
/* Impor massal: aman diulang (upsert by NIP), ada dry-run. */
daftar_('pegawai.impor', ADM, true, function (c, p) {
  var rows = (p.rows || []).slice(0, 1500), dry = !!p.dry, hasil = { tambah: 0, perbarui: 0, galat: [], kredensial: [] }, lihat = {};
  rows.forEach(function (r, i) {
    var v = validasiPeg_(r);
    if (Object.keys(v.f).length) { hasil.galat.push({ baris: i + 2, nip: v.o.nip, pesan: Object.keys(v.f).map(function (k) { return k + ': ' + v.f[k]; }).join('; ') }); return; }
    if (lihat[v.o.nip]) { hasil.galat.push({ baris: i + 2, nip: v.o.nip, pesan: 'NIP dobel di berkas' }); return; }
    lihat[v.o.nip] = 1;
    var ada = db_().get('Pegawai', v.o.nip);
    if (ada) { hasil.perbarui++; if (!dry) db_().update('Pegawai', v.o.nip, v.o); }
    else {
      hasil.tambah++;
      if (!dry) {
        v.o.aktif = 'Aktif'; v.o.presensiPertama = ''; v.o.dibuat = CC.env.now(); db_().insert('Pegawai', [v.o]);
        if (!db_().get('Pengguna', v.o.nip)) { var s = CC.env.sandiAcak(10); buatPengguna_(v.o.nip, v.o.nama, s); hasil.kredensial.push({ nip: v.o.nip, nama: v.o.nama, sandi: s }); }
      }
    }
  });
  if (!dry) catat_(c.u, 'PEGAWAI_IMPOR', 'tambah ' + hasil.tambah + ', perbarui ' + hasil.perbarui);
  hasil.dry = dry; hasil.galat = hasil.galat.slice(0, 50);
  return hasil;
});

daftar_('organisasi.list', null, false, function () { return { rows: db_().all('Organisasi') }; });
daftar_('organisasi.simpan', ADM, true, function (c, p) {
  var tipe = str_(p.tipe, 10), nama = str_(p.nama, 150);
  if (['Jurusan', 'Prodi', 'Unit'].indexOf(tipe) < 0) throw galat_('VALIDATION', 'Tipe tidak valid.', { tipe: 'Pilih tipe' });
  if (!nama) throw galat_('VALIDATION', 'Nama wajib diisi.', { nama: 'Wajib diisi' });
  var id = str_(p.id, 40);
  var o = { tipe: tipe, nama: nama, induk: str_(p.induk, 40), kode: str_(p.kode, 20) };
  if (id && db_().get('Organisasi', id)) db_().update('Organisasi', id, o);
  else { o.id = 'ORG' + CC.env.uuid().slice(0, 8); db_().insert('Organisasi', [o]); }
  catat_(c.u, 'ORG_SIMPAN', tipe + ' ' + nama);
  return { ok: true };
});

/* ============================ PERHITUNGAN KEHADIRAN ============================ */
function hitung_(bln, pegList) {
  var set = setelan_(), today = CC.env.today(), libur = {}, pres = {}, izin = {}, tab = tabP_(bln);
  db_().all('HariLibur').forEach(function (h) { if (h.aktif !== 'N') libur[h.tanggal] = h.keterangan || 'Libur'; });
  if (db_().ada(tab)) db_().all(tab).forEach(function (r) { pres[r.nip + '|' + r.tanggal] = r; });
  db_().all('Pengajuan').forEach(function (a) {
    if (a.status === 'Disetujui' && a.mulai <= bln + '-31' && a.selesai >= bln + '-01') (izin[a.nip] = izin[a.nip] || []).push(a);
  });
  var semua = tanggalBulan_(bln);
  var kerja = semua.filter(function (d) { return d <= today && !libur[d] && hariKe_(d) !== 0 && hariKe_(d) !== 6; });
  var HM = set.JAM_MASUK, HP = set.JAM_PULANG, out = [];
  pegList.forEach(function (p) {
    var cel = {};
    kerja.forEach(function (d) {
      var ex = null, lst = izin[p.nip] || [], r = pres[p.nip + '|' + d], s, cl;
      for (var i = 0; i < lst.length; i++) if (lst[i].mulai <= d && lst[i].selesai >= d) { ex = lst[i]; break; }
      if (ex) s = KODE_AJU[ex.jenis] || 'I';
      else if (r && (r.masuk || r.pulang)) s = 'H';
      else s = (p.presensiPertama && p.presensiPertama <= d) ? 'A' : 'B';
      cl = { s: s };
      if (s === 'H') {
        if (r.masuk && r.masuk > HM) cl.tl = 1;
        if (r.pulang && r.pulang < HP) cl.pa = 1;
        if (!r.masuk) cl.ld = 1;
        if (!r.pulang) cl.lp = 1;
        cl.m = r.masuk || ''; cl.k = r.pulang || '';
      }
      cel[d] = cl;
    });
    out.push({ p: p, cel: cel });
  });
  return { semua: semua, kerja: kerja, libur: libur, data: out, today: today };
}
var ROM = { I: 1, II: 2, III: 3, IV: 4, V: 5, VI: 6, VII: 7, VIII: 8, IX: 9, X: 10, XI: 11, XII: 12, XIII: 13, XIV: 14, XV: 15, XVI: 16, XVII: 17 };
function golRomawi_(g) { var m = String(g || '').toUpperCase().trim().match(/^(XVII|XVI|XV|XIV|XIII|XII|XI|IX|X|VIII|VII|VI|IV|V|III|II|I)(?![A-Z])/); return m ? m[1] : ''; }
function bulanIni_() { return CC.env.today().slice(0, 7); }

daftar_('dash.data', null, false, function (c, q) {
  var bln = bulanValid_(q.bulan || bulanIni_()), h = hitung_(bln, pegAktif_(c.u, q));
  var harian = h.semua.map(function (d) { return { tgl: d, H: 0, D: 0, C: 0, S: 0, T: 0, I: 0, A: 0, B: 0, L: (h.kerja.indexOf(d) < 0) ? 1 : 0 }; });
  var idx = {}; harian.forEach(function (x, i) { idx[x.tgl] = i; });
  var k = { H: 0, D: 0, C: 0, S: 0, T: 0, I: 0, A: 0, B: 0, tl: 0, pa: 0, ld: 0, lp: 0 }, belum = 0;
  h.data.forEach(function (r) {
    if (!r.p.presensiPertama) belum++;
    Object.keys(r.cel).forEach(function (d) {
      var cl = r.cel[d]; k[cl.s]++; harian[idx[d]][cl.s]++;
      if (cl.tl) k.tl++; if (cl.pa) k.pa++; if (cl.ld) k.ld++; if (cl.lp) k.lp++;
    });
  });
  var peg = h.data.length, indeks = (k.H + k.A) ? Math.round(k.H / (k.H + k.A) * 1000) / 10 : 0;
  var struktur = { total: peg, status: {}, jenis: {}, unit: {}, golongan: [], kategori: { Dosen: 0, Tendik: 0, Honorer: 0 }, perUnit: [] }, gol = {}, pu = {};
  h.data.forEach(function (r) {
    var p = r.p; struktur.status[p.status] = (struktur.status[p.status] || 0) + 1; struktur.jenis[p.jenis] = (struktur.jenis[p.jenis] || 0) + 1; struktur.unit[p.unit || '-'] = (struktur.unit[p.unit || '-'] || 0) + 1;
    if (p.status === 'Honorer') struktur.kategori.Honorer++; else struktur.kategori[p.jenis === 'Dosen' ? 'Dosen' : 'Tendik']++;
    var rm = golRomawi_(p.pangkatGol);
    if (rm && p.status !== 'Honorer') { var g = gol[rm] = gol[rm] || { rom: rm, pns: 0, pppk: 0 }; if (p.status === 'PPPK') g.pppk++; else g.pns++; }
    var u = pu[p.unit || '-'] = pu[p.unit || '-'] || { unit: p.unit || '-', n: 0, H: 0, izin: 0, A: 0 };
    u.n++; Object.keys(r.cel).forEach(function (d) { var s2 = r.cel[d].s; if (s2 === 'H') u.H++; else if (s2 === 'A') u.A++; else if (s2 !== 'B') u.izin++; });
  });
  struktur.golongan = Object.keys(gol).map(function (k) { return gol[k]; }).sort(function (a, b) { var ka = ROM[a.rom] <= 4 ? 0 : 1, kb = ROM[b.rom] <= 4 ? 0 : 1; return ka !== kb ? ka - kb : (ka === 0 ? ROM[b.rom] - ROM[a.rom] : ROM[a.rom] - ROM[b.rom]); });
  struktur.perUnit = Object.keys(pu).map(function (k) { var u = pu[k], t = u.H + u.izin + u.A; return { unit: u.unit, n: u.n, hadir: t ? Math.round(u.H / t * 100) : 0, izin: t ? Math.round(u.izin / t * 100) : 0 }; }).sort(function (a, b) { return b.n - a.n; });
  var menunggu = db_().all('Pengajuan').filter(function (a) { return a.status === 'Diajukan'; }).length;
  return { bulan: bln, pegawai: peg, hariKerja: h.kerja.length, kpi: k, indeks: indeks, belumPernah: belum, belumPersen: peg ? Math.round(belum / peg * 1000) / 10 : 0, harian: harian, struktur: struktur, menunggu: menunggu, sinkron: CC.env.now() };
});
daftar_('dash.hari', null, false, function (c, q) {
  var tgl = tgl_(q.tgl), st = String(q.st || 'H'); if (!tgl) throw galat_('VALIDATION', 'Tanggal tidak valid.');
  var h = hitung_(tgl.slice(0, 7), pegAktif_(c.u, { jenis: q.jenis })), rows = [];
  h.data.forEach(function (r) { var cl = r.cel[tgl]; if (cl && cl.s === st) rows.push({ nip: r.p.nip, nama: r.p.nama, unit: r.p.unit, masuk: cl.m || '', pulang: cl.k || '' }); });
  return { tgl: tgl, status: st, rows: rows.slice(0, 500), total: rows.length };
});

daftar_('dash.tren', null, false, function (c, q) {
  var akhir = bulanValid_(q.bulan || bulanIni_()), out = [], pg = pegAktif_(c.u, q);
  for (var i = 5; i >= 0; i--) {
    var b = akhir.split('-'), d = new Date(Date.UTC(+b[0], +b[1] - 1 - i, 1)), bl = d.getUTCFullYear() + '-' + pad2_(d.getUTCMonth() + 1);
    if (!db_().ada(tabP_(bl))) { out.push({ bulan: bl, hadir: null, tidak: null }); continue; }
    var h = hitung_(bl, pg), H = 0, A = 0, Z = 0;
    h.data.forEach(function (r) { Object.keys(r.cel).forEach(function (k) { var s2 = r.cel[k].s; if (s2 === 'H') H++; else if (s2 === 'A') A++; else if (s2 !== 'B') Z++; }); });
    var t = H + A + Z; out.push({ bulan: bl, hadir: t ? Math.round(H / t * 1000) / 10 : null, tidak: t ? Math.round((A + Z) / t * 1000) / 10 : null });
  }
  return { rows: out };
});
daftar_('presensi.riwayat', null, false, function (c, q) {
  var bln = bulanValid_(q.bulan || bulanIni_()), tab = tabP_(bln), ok = lingkup_(c.u), per = Math.min(Math.max(+q.per || 15, 5), 100), page = Math.max(+q.page || 1, 1);
  var pm = {}, kw = str_(q.q, 60).toLowerCase(), set = setelan_();
  db_().all('Pegawai').forEach(function (p) { if (ok(p)) pm[p.nip] = p; });
  if (c.u.role === 'pegawai' && !punyaBawahan_(c.u.nip)) Object.keys(pm).forEach(function (k) { if (k !== c.u.nip) delete pm[k]; });
  var rows = db_().ada(tab) ? db_().all(tab).filter(function (r) { var p = pm[r.nip]; return p && (!kw || p.nama.toLowerCase().indexOf(kw) >= 0 || r.nip.indexOf(kw) >= 0); }) : [];
  rows.sort(function (a, b) { return a.tanggal < b.tanggal ? 1 : a.tanggal > b.tanggal ? -1 : (a.nip < b.nip ? -1 : 1); });
  var total = rows.length;
  return {
    bulan: bln, total: total, page: page, per: per, rows: rows.slice((page - 1) * per, page * per).map(function (r) {
      var p = pm[r.nip];
      return { nip: r.nip, nama: p.nama, unit: p.unit, tanggal: r.tanggal, masuk: r.masuk, pulang: r.pulang, sumber: r.sumber, tl: !!(r.masuk && r.masuk > set.JAM_MASUK), pa: !!(r.pulang && r.pulang < set.JAM_PULANG) };
    })
  };
});
daftar_('presensi.status', null, false, function (c, q) {
  var bln = bulanValid_(q.bulan || bulanIni_()), pg = pegAktif_(c.u, q);
  if (c.u.role === 'pegawai' && !punyaBawahan_(c.u.nip)) pg = pg.filter(function (p) { return p.nip === c.u.nip; });
  var h = hitung_(bln, pg), rows = h.data.map(function (r) {
    var s = '', n = {};
    h.semua.forEach(function (d) { var cl = r.cel[d]; var k = cl ? cl.s : (h.libur[d] || hariKe_(d) === 0 || hariKe_(d) === 6 ? '-' : '.'); s += k; if (cl) n[cl.s] = (n[cl.s] || 0) + 1; });
    return { nip: r.p.nip, nama: r.p.nama, unit: r.p.unit, s: s, n: n };
  });
  return { bulan: bln, hari: h.semua.map(function (d) { return d.slice(8); }), rows: rows };
});
daftar_('presensi.impor', ADM, true, function (c, p) {
  var rows = (p.rows || []).slice(0, 1500), sumber = str_(p.sumber, 30) || 'Unggah', dry = !!p.dry;
  var hasil = { baru: 0, diperbarui: 0, takDikenal: 0, contohTakDikenal: [], tidakValid: 0 }, per = {}, awal = {};
  rows.forEach(function (r) {
    var nip = nipBersih_(r.nip), tg = tgl_(r.tanggal), m = jam_(r.masuk), k = jam_(r.pulang);
    if (!nip || !tg) { hasil.tidakValid++; return; }
    if (!db_().get('Pegawai', nip)) { hasil.takDikenal++; if (hasil.contohTakDikenal.length < 5 && hasil.contohTakDikenal.indexOf(nip) < 0) hasil.contohTakDikenal.push(nip); return; }
    if (!m && !k) { hasil.tidakValid++; return; }
    var bln = tg.slice(0, 7); (per[bln] = per[bln] || []).push({ nip: nip, tanggal: tg, masuk: m, pulang: k });
    if (!awal[nip] || tg < awal[nip]) awal[nip] = tg;
  });
  Object.keys(per).forEach(function (bln) {
    var tab = tabP_(bln);
    if (!dry) db_().pastikan(tab, SKEMA.PRESENSI);
    per[bln].forEach(function (r) {
      var id = r.nip + '|' + r.tanggal, ada = (dry && !db_().ada(tab)) ? null : db_().get(tab, id);
      if (ada) { hasil.diperbarui++; if (!dry) db_().update(tab, id, { masuk: r.masuk || ada.masuk, pulang: r.pulang || ada.pulang, sumber: sumber }); }
      else { hasil.baru++; if (!dry) db_().insert(tab, [{ id: id, nip: r.nip, tanggal: r.tanggal, masuk: r.masuk, pulang: r.pulang, sumber: sumber }]); }
    });
  });
  if (!dry) Object.keys(awal).forEach(function (nip) { var pg = db_().get('Pegawai', nip); if (!pg.presensiPertama || awal[nip] < pg.presensiPertama) db_().update('Pegawai', nip, { presensiPertama: awal[nip] }); });
  if (!dry) catat_(c.u, 'PRESENSI_IMPOR', sumber + ' baru ' + hasil.baru + ', perbarui ' + hasil.diperbarui);
  hasil.dry = dry; return hasil;
});

/* ============================ PENGAJUAN & CUTI ============================ */
function hariKerjaRentang_(mulai, selesai) {
  var libur = {}; db_().all('HariLibur').forEach(function (h) { if (h.aktif !== 'N') libur[h.tanggal] = 1; });
  return rentang_(mulai, selesai).filter(function (d) { return hariKe_(d) !== 0 && hariKe_(d) !== 6 && !libur[d]; }).length;
}
function saldo_(nip, tahun) {
  var r = db_().get('SaldoCuti', nip + '|' + tahun), set = setelan_();
  var kuota = r ? Number(r.kuota) : Number(set.KUOTA_CUTI || 12), terpakai = r ? Number(r.terpakai || 0) : 0;
  return { nip: nip, tahun: tahun, kuota: kuota, terpakai: terpakai, sisa: kuota - terpakai };
}
function tahunIni_() { return CC.env.today().slice(0, 4); }
function bentukAju_(a, pegMap) {
  var p = pegMap[a.nip] || {}, ap = pegMap[a.approver] || {};
  return { id: a.id, nip: a.nip, nama: p.nama || a.nip, unit: p.unit || '', jenis: a.jenis, mulai: a.mulai, selesai: a.selesai, hari: Number(a.hari), alasan: a.alasan, lampiran: a.lampiran, status: a.status, approver: a.approver, approverNama: ap.nama || '', catatan: a.catatan, dibuat: a.dibuat, diputus: a.diputus };
}
daftar_('pengajuan.list', null, false, function (c, q) {
  var scope = q.scope || 'saya', adm = ADM.indexOf(c.u.role) >= 0, ok = lingkup_(c.u), pegMap = {};
  db_().all('Pegawai').forEach(function (p) { pegMap[p.nip] = p; });
  var rows = db_().all('Pengajuan').filter(function (a) {
    var p = pegMap[a.nip]; if (!p) return false;
    if (scope === 'saya') return a.nip === c.u.nip;
    if (scope === 'inbox') return a.status === 'Diajukan' && a.nip !== c.u.nip && (adm || p.atasan === c.u.nip);
    if (scope === 'riwayat') return a.status !== 'Diajukan' && a.nip !== c.u.nip && (adm || p.atasan === c.u.nip);
    return ok(p);
  });
  if (q.jenis) rows = rows.filter(function (a) { return a.jenis === q.jenis; });
  if (q.status) rows = rows.filter(function (a) { return a.status === q.status; });
  rows.sort(function (a, b) { return a.dibuat < b.dibuat ? 1 : -1; });
  var th = tahunIni_();
  return { scope: scope, rows: rows.slice(0, 300).map(function (a) { return bentukAju_(a, pegMap); }), saldo: saldo_(c.u.nip, th) };
});
daftar_('pengajuan.buat', null, true, function (c, p) {
  var jenis = str_(p.jenis, 20), mulai = tgl_(p.mulai), selesai = tgl_(p.selesai), alasan = str_(p.alasan, 500), f = {};
  if (JENIS_AJU.indexOf(jenis) < 0) f.jenis = 'Pilih jenis pengajuan';
  if (!mulai) f.mulai = 'Tanggal mulai wajib'; if (!selesai) f.selesai = 'Tanggal selesai wajib';
  if (mulai && selesai && selesai < mulai) f.selesai = 'Tidak boleh sebelum tanggal mulai';
  if (!alasan) f.alasan = 'Alasan wajib diisi';
  if (Object.keys(f).length) throw galat_('VALIDATION', 'Periksa kembali isian yang ditandai.', f);
  if (rentang_(mulai, selesai).length >= 366) throw galat_('VALIDATION', 'Rentang terlalu panjang.', { selesai: 'Maksimal 1 tahun' });
  var hari = hariKerjaRentang_(mulai, selesai);
  if (hari < 1) throw galat_('VALIDATION', 'Rentang tanggal tidak memuat hari kerja.', { mulai: 'Tidak ada hari kerja' });
  var tabrak = db_().all('Pengajuan').some(function (a) { return a.nip === c.u.nip && (a.status === 'Diajukan' || a.status === 'Disetujui') && a.mulai <= selesai && a.selesai >= mulai; });
  if (tabrak) throw galat_('VALIDATION', 'Sudah ada pengajuan lain yang bertabrakan dengan tanggal ini.', { mulai: 'Bertabrakan' });
  if (jenis === 'Cuti') { var s = saldo_(c.u.nip, mulai.slice(0, 4)); if (hari > s.sisa) throw galat_('VALIDATION', 'Sisa cuti ' + s.sisa + ' hari tidak cukup untuk ' + hari + ' hari.', { selesai: 'Melebihi sisa cuti' }); }
  var peg = db_().get('Pegawai', c.u.nip), id = 'AJU' + CC.env.uuid().slice(0, 8).toUpperCase();
  var lampiran = '';
  if (p.lampiranData && CC.env.simpanBerkas) lampiran = CC.env.simpanBerkas(str_(p.lampiranNama, 80) || 'lampiran', str_(p.lampiranMime, 60), p.lampiranData, id);
  db_().insert('Pengajuan', [{ id: id, nip: c.u.nip, jenis: jenis, mulai: mulai, selesai: selesai, hari: hari, alasan: alasan, lampiran: lampiran, status: 'Diajukan', approver: peg ? peg.atasan : '', catatan: '', dibuat: CC.env.now(), diputus: '' }]);
  if (peg && peg.atasan) antre_('PENGAJUAN_BARU', peg.atasan, { pemohon: peg.nama, jenis: jenis, mulai: mulai, selesai: selesai });
  catat_(c.u, 'AJU_BUAT', id + ' ' + jenis + ' ' + mulai + '..' + selesai);
  return { id: id, hari: hari };
});
daftar_('pengajuan.putus', null, true, function (c, p) {
  var a = db_().get('Pengajuan', str_(p.id, 20)); if (!a) throw galat_('NOT_FOUND', 'Pengajuan tidak ditemukan.');
  var peg = db_().get('Pegawai', a.nip), adm = ADM.indexOf(c.u.role) >= 0, kep = p.keputusan;
  if (a.status !== 'Diajukan') throw galat_('VALIDATION', 'Pengajuan ini sudah diputuskan.');
  if (a.nip === c.u.nip) throw galat_('FORBIDDEN', 'Anda tidak dapat memutuskan pengajuan sendiri.');
  if (!(adm || (peg && peg.atasan === c.u.nip))) throw galat_('FORBIDDEN', 'Hanya atasan langsung atau admin yang dapat memutuskan.');
  if (kep !== 'Disetujui' && kep !== 'Ditolak') throw galat_('VALIDATION', 'Keputusan tidak valid.');
  var cat = str_(p.catatan, 300);
  if (kep === 'Ditolak' && !cat) throw galat_('VALIDATION', 'Catatan wajib diisi saat menolak.', { catatan: 'Wajib diisi' });
  if (kep === 'Disetujui' && a.jenis === 'Cuti') {
    var th = a.mulai.slice(0, 4), s = saldo_(a.nip, th);
    if (Number(a.hari) > s.sisa) throw galat_('VALIDATION', 'Sisa cuti pegawai tidak mencukupi (' + s.sisa + ' hari).');
    var idS = a.nip + '|' + th;
    if (db_().get('SaldoCuti', idS)) db_().update('SaldoCuti', idS, { terpakai: s.terpakai + Number(a.hari) });
    else db_().insert('SaldoCuti', [{ id: idS, nip: a.nip, tahun: th, kuota: s.kuota, terpakai: Number(a.hari) }]);
  }
  db_().update('Pengajuan', a.id, { status: kep, approver: c.u.nip, catatan: cat, diputus: CC.env.now() });
  antre_(kep === 'Disetujui' ? 'PENGAJUAN_DISETUJUI' : 'PENGAJUAN_DITOLAK', a.nip, { jenis: a.jenis, mulai: a.mulai, selesai: a.selesai, catatan: cat || '-' });
  catat_(c.u, 'AJU_' + kep.toUpperCase(), a.id);
  return { id: a.id, status: kep };
});
daftar_('pengajuan.batal', null, true, function (c, p) {
  var a = db_().get('Pengajuan', str_(p.id, 20));
  if (!a || a.nip !== c.u.nip) throw galat_('NOT_FOUND', 'Pengajuan tidak ditemukan.');
  if (a.status !== 'Diajukan') throw galat_('VALIDATION', 'Hanya pengajuan yang masih menunggu yang dapat dibatalkan.');
  db_().update('Pengajuan', a.id, { status: 'Dibatalkan', diputus: CC.env.now() });
  catat_(c.u, 'AJU_BATAL', a.id);
  return { id: a.id };
});
daftar_('saldo.daftar', ADM, false, function (c, q) {
  var th = str_(q.tahun, 4) || tahunIni_();
  return { tahun: th, rows: db_().all('Pegawai').filter(function (p) { return p.aktif !== 'Nonaktif'; }).map(function (p) { var s = saldo_(p.nip, th); s.nama = p.nama; s.unit = p.unit; return s; }) };
});
daftar_('saldo.simpan', ADM, true, function (c, p) {
  var nip = nipBersih_(p.nip), th = str_(p.tahun, 4), kuota = Number(p.kuota);
  if (!db_().get('Pegawai', nip)) throw galat_('NOT_FOUND', 'Pegawai tidak ditemukan.');
  if (!/^\d{4}$/.test(th) || !(kuota >= 0 && kuota <= 60)) throw galat_('VALIDATION', 'Kuota harus 0 sampai 60 hari.');
  var s = saldo_(nip, th), id = nip + '|' + th;
  if (db_().get('SaldoCuti', id)) db_().update('SaldoCuti', id, { kuota: kuota });
  else db_().insert('SaldoCuti', [{ id: id, nip: nip, tahun: th, kuota: kuota, terpakai: s.terpakai }]);
  catat_(c.u, 'SALDO_UBAH', nip + ' ' + th + ' kuota ' + kuota);
  return { ok: true };
});

/* ============================ CATATAN HARIAN ============================ */
daftar_('catatan.list', null, false, function (c, q) {
  var bln = bulanValid_(q.bulan || bulanIni_());
  return { bulan: bln, rows: db_().all('CatatanHarian').filter(function (r) { return r.nip === c.u.nip && r.tanggal.slice(0, 7) === bln; }).sort(function (a, b) { return a.tanggal < b.tanggal ? 1 : -1; }) };
});
daftar_('catatan.simpan', null, true, function (c, p) {
  var tg = tgl_(p.tanggal), cat = str_(p.catatan, 1000);
  if (!tg) throw galat_('VALIDATION', 'Tanggal wajib diisi.', { tanggal: 'Wajib' });
  if (!cat) throw galat_('VALIDATION', 'Catatan wajib diisi.', { catatan: 'Wajib diisi' });
  var id = c.u.nip + '|' + tg;
  if (db_().get('CatatanHarian', id)) db_().update('CatatanHarian', id, { catatan: cat });
  else db_().insert('CatatanHarian', [{ id: id, nip: c.u.nip, tanggal: tg, catatan: cat, dibuat: CC.env.now() }]);
  return { ok: true };
});

/* ============================ LAPORAN ============================ */
function pegLaporan_(c, q) {
  var pg = pegAktif_(c.u, q);
  if (c.u.role === 'pegawai' && !punyaBawahan_(c.u.nip)) pg = pg.filter(function (p) { return p.nip === c.u.nip; });
  return pg;
}
daftar_('rekap.bulanan', null, false, function (c, q) {
  var bln = bulanValid_(q.bulan || bulanIni_()), h = hitung_(bln, pegLaporan_(c, q)), tot = { H: 0, D: 0, C: 0, S: 0, T: 0, I: 0, A: 0, B: 0, tl: 0 };
  var rows = h.data.map(function (r) {
    var n = { H: 0, D: 0, C: 0, S: 0, T: 0, I: 0, A: 0, B: 0, tl: 0 };
    Object.keys(r.cel).forEach(function (d) { var cl = r.cel[d]; n[cl.s]++; if (cl.tl) n.tl++; });
    Object.keys(n).forEach(function (k) { tot[k] += n[k]; });
    return { nip: r.p.nip, nama: r.p.nama, unit: r.p.unit, status: r.p.status, n: n };
  });
  return { bulan: bln, hariKerja: h.kerja.length, rows: rows, total: tot };
});
daftar_('pelanggaran.list', null, false, function (c, q) {
  var bln = bulanValid_(q.bulan || bulanIni_()), jn = ['tl', 'pa', 'ld', 'lp', 'A'].indexOf(q.tipe) >= 0 ? q.tipe : 'tl', h = hitung_(bln, pegLaporan_(c, q)), rows = [];
  h.data.forEach(function (r) {
    var n = 0, tg = [];
    Object.keys(r.cel).forEach(function (d) { var cl = r.cel[d]; if ((jn === 'A' && cl.s === 'A') || (jn !== 'A' && cl[jn])) { n++; tg.push(d.slice(8)); } });
    if (n) rows.push({ nip: r.p.nip, nama: r.p.nama, unit: r.p.unit, jumlah: n, tanggal: tg.join(', '), terakhir: tg[tg.length - 1] });
  });
  rows.sort(function (a, b) { return b.jumlah - a.jumlah; });
  return { bulan: bln, tipe: jn, rows: rows };
});
daftar_('uangmakan.hitung', LUAS, false, function (c, q) {
  var bln = bulanValid_(q.bulan || bulanIni_()), h = hitung_(bln, pegLaporan_(c, q)), rows = [], total = 0;
  h.data.forEach(function (r) {
    var tg = Object.keys(r.cel).filter(function (d) { return r.cel[d].s === 'H'; }).sort();     // hadir = ada masuk ATAU pulang; cuti/alpha/DL/TB dikecualikan
    if (tg.length) { rows.push({ nip: r.p.nip, nama: r.p.nama, jabatan: r.p.jabatan, unit: r.p.unit, jumlah: tg.length, tanggal: tg }); total += tg.length; }
  });
  rows.sort(function (a, b) { return a.nama < b.nama ? -1 : 1; });
  return { bulan: bln, hariKerja: h.kerja.length, rows: rows, totalHari: total, pegawaiTanpaKehadiran: h.data.length - rows.length };
});
daftar_('saya.bulan', null, false, function (c, q) {
  var bln = bulanValid_(q.bulan || bulanIni_()), p = db_().get('Pegawai', c.u.nip), rows = [];
  if (!p) return { bulan: bln, rows: [] };
  var h = hitung_(bln, [p]), cel = h.data[0].cel, tab = tabP_(bln), aju = db_().all('Pengajuan').filter(function (a) { return a.nip === p.nip && a.status === 'Disetujui'; });
  Object.keys(cel).sort().reverse().forEach(function (d) {
    var cl = cel[d], ket = '', r = db_().ada(tab) ? db_().get(tab, p.nip + '|' + d) : null;
    if (cl.s === 'H') ket = 'Presensi ' + (r && r.sumber ? r.sumber : '');
    else if (cl.s === 'A') ket = 'Tanpa keterangan';
    else if (cl.s === 'B') ket = 'Belum ada rekaman presensi';
    else { var a = aju.filter(function (x) { return x.mulai <= d && x.selesai >= d; })[0]; ket = a ? a.jenis + ' — ' + a.alasan : ''; }
    rows.push({ tgl: d, s: cl.s, m: cl.m || '', k: cl.k || '', tl: !!cl.tl, ket: ket });
  });
  return { bulan: bln, rows: rows };
});
daftar_('saya.ringkas', null, false, function (c) {
  var bln = bulanIni_(), p = db_().get('Pegawai', c.u.nip), h = hitung_(bln, p ? [p] : []), n = { H: 0, D: 0, C: 0, S: 0, T: 0, I: 0, A: 0, B: 0, tl: 0 };
  if (h.data[0]) Object.keys(h.data[0].cel).forEach(function (d) { var cl = h.data[0].cel[d]; n[cl.s]++; if (cl.tl) n.tl++; });
  var hari = h.data[0] ? Object.keys(h.data[0].cel).sort().reverse().slice(0, 7).map(function (d) { var cl = h.data[0].cel[d]; return { tgl: d, s: cl.s, m: cl.m || '', k: cl.k || '' }; }) : [];
  return { bulan: bln, pegawai: p ? pubPeg_(p) : null, saldo: saldo_(c.u.nip, tahunIni_()), n: n, hariKerja: h.kerja.length, terbaru: hari, menunggu: db_().all('Pengajuan').filter(function (a) { return a.nip === c.u.nip && a.status === 'Diajukan'; }).length };
});

/* ============================ HARI LIBUR ============================ */
daftar_('libur.list', null, false, function () { return { rows: db_().all('HariLibur').filter(function (h) { return h.aktif !== 'N'; }).sort(function (a, b) { return a.tanggal < b.tanggal ? -1 : 1; }) }; });
daftar_('libur.simpan', ADM, true, function (c, p) {
  var tg = tgl_(p.tanggal), ket = str_(p.keterangan, 100);
  if (!tg) throw galat_('VALIDATION', 'Tanggal wajib diisi.', { tanggal: 'Wajib' });
  if (!ket) throw galat_('VALIDATION', 'Keterangan wajib diisi.', { keterangan: 'Wajib' });
  if (db_().get('HariLibur', tg)) db_().update('HariLibur', tg, { keterangan: ket, aktif: 'Y' }); else db_().insert('HariLibur', [{ tanggal: tg, keterangan: ket, aktif: 'Y' }]);
  catat_(c.u, 'LIBUR_SIMPAN', tg + ' ' + ket); return { ok: true };
});
daftar_('libur.hapus', ADM, true, function (c, p) {
  var tg = tgl_(p.tanggal); if (!db_().get('HariLibur', tg)) throw galat_('NOT_FOUND', 'Tanggal tidak ditemukan.');
  db_().update('HariLibur', tg, { aktif: 'N' }); catat_(c.u, 'LIBUR_HAPUS', tg); return { ok: true };
});

/* ============================ PENGGUNA, LOG, PENGATURAN ============================ */
daftar_('pengguna.list', ['superadmin'], false, function () {
  return { rows: db_().all('Pengguna').map(function (u) { return { nip: u.nip, nama: u.nama, role: u.role, aktif: u.aktif, terakhirMasuk: u.terakhirMasuk }; }) };
});
daftar_('pengguna.simpan', ['superadmin'], true, function (c, p) {
  var nip = nipBersih_(p.nip), pg = db_().get('Pengguna', nip), role = str_(p.role, 20);
  if (!pg) throw galat_('NOT_FOUND', 'Pengguna tidak ditemukan.');
  if (['superadmin', 'admin', 'pimpinan', 'atasan', 'pegawai'].indexOf(role) < 0) throw galat_('VALIDATION', 'Peran tidak valid.');
  if (nip === c.u.nip && role !== 'superadmin') throw galat_('VALIDATION', 'Anda tidak dapat menurunkan peran Anda sendiri.');
  var aktif = p.aktif === false || p.aktif === 'Nonaktif' ? 'Nonaktif' : 'Aktif';
  if (nip === c.u.nip && aktif === 'Nonaktif') throw galat_('VALIDATION', 'Anda tidak dapat menonaktifkan akun sendiri.');
  db_().update('Pengguna', nip, { role: role, aktif: aktif });
  catat_(c.u, 'PENGGUNA_UBAH', nip + ' → ' + role + '/' + aktif); return { ok: true };
});
daftar_('pengguna.resetSandi', ['superadmin'], true, function (c, p) {
  var nip = nipBersih_(p.nip), pg = db_().get('Pengguna', nip); if (!pg) throw galat_('NOT_FOUND', 'Pengguna tidak ditemukan.');
  var sandi = CC.env.sandiAcak(10), salt = CC.env.uuid() + CC.env.uuid();
  db_().update('Pengguna', nip, { salt: salt, hash: CC.env.hash(sandi, salt), gagal: 0, kunciSampai: '' });
  catat_(c.u, 'SANDI_RESET', nip); return { nip: nip, sandi: sandi };
});
daftar_('log.list', ['superadmin'], false, function (c, q) {
  var kw = str_(q.q, 50).toLowerCase(), per = 25, page = Math.max(+q.page || 1, 1);
  var rows = db_().all('Log').filter(function (r) { return !kw || (r.aksi + ' ' + r.nip + ' ' + r.detail).toLowerCase().indexOf(kw) >= 0; }).sort(function (a, b) { return a.waktu < b.waktu ? 1 : -1; });
  return { total: rows.length, page: page, per: per, rows: rows.slice((page - 1) * per, page * per) };
});
daftar_('pengaturan.baca', ['superadmin'], false, function () {
  var s = setelan_(), r = {}; if (CC.env.rahasia) r = CC.env.rahasia.status();
  return { setelan: s, rahasia: r };
});
daftar_('pengaturan.simpan', ['superadmin'], true, function (c, p) {
  var kunci = Object.keys(PENGATURAN_DEF), s = p.setelan || {};
  Object.keys(s).forEach(function (k) {
    if (kunci.indexOf(k) < 0) return;
    var v = str_(s[k], 100);
    if (k === 'JAM_MASUK' || k === 'JAM_PULANG') { if (!jam_(v)) throw galat_('VALIDATION', 'Format jam harus HH:mm (00:00–23:59).'); v = jam_(v); }
    if (k === 'KUOTA_CUTI' && !(Number(v) >= 0 && Number(v) <= 60)) throw galat_('VALIDATION', 'Kuota cuti 0 sampai 60.');
    if (k.indexOf('NOTIF_') === 0) v = v === 'on' ? 'on' : 'off';
    if (db_().get('Pengaturan', k)) db_().update('Pengaturan', k, { nilai: v }); else db_().insert('Pengaturan', [{ kunci: k, nilai: v }]);
  });
  if (p.rahasia && CC.env.rahasia) CC.env.rahasia.simpan(p.rahasia);     // allowlist ketat di adaptor
  catat_(c.u, 'PENGATURAN_UBAH', Object.keys(s).join(','));
  return { ok: true };
});
daftar_('notif.kuras', null, false, function () { return CC.env.kuras ? CC.env.kuras() : { terkirim: 0 }; });
daftar_('notif.uji', ['superadmin'], false, function (c, p) { return CC.env.ujiNotif ? CC.env.ujiNotif(str_(p.hp, 20)) : { ok: false, pesan: 'Tidak tersedia di mode demo.' }; });

/* ============================ DOKUMEN TERVERIFIKASI (berita acara & surat persetujuan) ============================ */
function kodeDok_() { var s = CC.env.sandiAcak(12).toUpperCase().replace(/[IO]/g, 'X'); return s.slice(0, 4) + '-' + s.slice(4, 8) + '-' + s.slice(8, 12); }
function terbit_(c, jenis, judul, periode, ringkas, isi) {
  var kode = kodeDok_(), cek = CC.env.hmac(kode + '|' + JSON.stringify(isi)).slice(0, 20);
  db_().insert('Dokumen', [{ kode: kode, jenis: jenis, judul: judul, periode: periode, ringkas: JSON.stringify(ringkas), cek: cek, penerbit: c.u.nama + ' (' + c.u.nip + ')', dibuat: CC.env.now() }]);
  catat_(c.u, 'DOK_TERBIT', jenis + ' ' + kode);
  return { kode: kode, cek: cek, dibuat: CC.env.now(), penerbit: c.u.nama };
}
daftar_('dok.uangMakan', LUAS, true, function (c, q) {
  var bln = bulanValid_(q.bulan || bulanIni_()), h = hitung_(bln, pegLaporan_(c, q)), rows = [], total = 0;
  h.data.forEach(function (r) { var tg = Object.keys(r.cel).filter(function (d) { return r.cel[d].s === 'H'; }).sort(); if (tg.length) { rows.push({ nip: r.p.nip, nama: r.p.nama, jabatan: r.p.jabatan, unit: r.p.unit, jumlah: tg.length }); total += tg.length; } });
  rows.sort(function (a, b) { return a.nama < b.nama ? -1 : 1; });
  var ringkas = { pegawai: rows.length, totalHari: total, hariKerja: h.kerja.length }, d = terbit_(c, 'UANG_MAKAN', 'Berita Acara Rekap Uang Makan', bln, ringkas, rows.map(function (r) { return r.nip + ':' + r.jumlah; }));
  return { kode: d.kode, dibuat: d.dibuat, penerbit: d.penerbit, bulan: bln, ringkas: ringkas, rows: rows, instansi: setelan_().NAMA_INSTANSI };
});
daftar_('dok.pengajuan', null, true, function (c, q) {
  var a = db_().get('Pengajuan', str_(q.id, 20)); if (!a) throw galat_('NOT_FOUND', 'Pengajuan tidak ditemukan.');
  var p = db_().get('Pegawai', a.nip), adm = ADM.indexOf(c.u.role) >= 0, ap = db_().get('Pegawai', a.approver);
  if (!(adm || a.nip === c.u.nip || (p && p.atasan === c.u.nip))) throw galat_('FORBIDDEN', 'Tidak berhak mengunduh dokumen ini.');
  if (a.status !== 'Disetujui') throw galat_('VALIDATION', 'Dokumen hanya tersedia untuk pengajuan yang disetujui.');
  var ringkas = { nama: p ? p.nama : a.nip, nip: a.nip, jenis: a.jenis, mulai: a.mulai, selesai: a.selesai, hari: Number(a.hari) };
  var d = terbit_(c, 'PENGAJUAN', 'Surat Persetujuan ' + a.jenis, a.mulai, ringkas, [a.id, a.nip, a.jenis, a.mulai, a.selesai, a.status, a.approver]);
  return { kode: d.kode, dibuat: d.dibuat, instansi: setelan_().NAMA_INSTANSI, pegawai: p ? pubPeg_(p) : { nip: a.nip, nama: a.nip }, pengajuan: bentukAju_(a, (function () { var m = {}; db_().all('Pegawai').forEach(function (x) { m[x.nip] = x; }); return m; })()), penyetuju: ap ? { nama: ap.nama, jabatan: ap.jabatan } : { nama: a.approver, jabatan: '' } };
});
daftar_('dok.verifikasi', null, false, function (c, q) {
  var kode = str_(q.kode, 20).toUpperCase(), d = db_().get('Dokumen', kode);
  if (!d) return { valid: false };
  var r = {}; try { r = JSON.parse(d.ringkas); } catch (e) { }
  return { valid: true, kode: d.kode, jenis: d.jenis, judul: d.judul, periode: d.periode, penerbit: d.penerbit, dibuat: d.dibuat, ringkas: r };
}, true);
