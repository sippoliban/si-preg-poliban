/* =====================================================================
   demo.js — adaptor MODE DEMO (peramban / uji Node)
   Memakai Logika.gs yang sama dengan server, dengan database di memori.
   Dimuat HANYA bila GAS_API_URL di js/config.js masih kosong.
   Akun demo: lihat layar masuk. Semua kata sandi demo: Demo12345
   ===================================================================== */
(function (G) {
  var KEY = 'sipreg-demo-v2', toko = {}, idx = {};
  var simpanOk = (typeof localStorage !== 'undefined');
  function rng(seed) { return function () { seed |= 0; seed = seed + 0x6D2B79F5 | 0; var t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  function pilih(r, a) { return a[Math.floor(r() * a.length)]; }
  function lokalHariIni() { var d = new Date(); return d.getFullYear() + '-' + pad2_(d.getMonth() + 1) + '-' + pad2_(d.getDate()); }

  /* ----- database di memori (API sama dengan DB di Kode.gs) ----- */
  function tab(t) { if (!toko[t]) throw new Error('Tab "' + t + '" tidak ada.'); return toko[t]; }
  function indeks(t) { var k = KUNCI_TAB[t] || 'id', d = tab(t); if (!idx[t] || idx[t].n !== d.rows.length) { var m = {}; d.rows.forEach(function (r, i) { if (r[k] !== undefined && r[k] !== '') m[String(r[k])] = i; }); idx[t] = { m: m, n: d.rows.length }; } return idx[t]; }
  var DBM = {
    all: function (t) { return tab(t).rows; },
    get: function (t, k) { var i = indeks(t).m[String(k)]; return i === undefined ? null : tab(t).rows[i]; },
    ada: function (t) { return !!toko[t]; },
    pastikan: function (t, head) { if (!toko[t]) toko[t] = { rows: [] }; },
    insert: function (t, rows) { var d = tab(t), k = KUNCI_TAB[t] || 'id', ix = indeks(t); rows.forEach(function (r) { d.rows.push(r); if (r[k] !== undefined && r[k] !== '') ix.m[String(r[k])] = d.rows.length - 1; }); ix.n = d.rows.length; },
    update: function (t, k, patch) { var i = indeks(t).m[String(k)]; if (i === undefined) throw new Error('Baris ' + k + ' tidak ada di ' + t + '.'); Object.keys(patch).forEach(function (f) { tab(t).rows[i][f] = patch[f]; }); }
  };
  function persist() { if (!simpanOk) return; try { localStorage.setItem(KEY, JSON.stringify(toko)); } catch (e) { } }

  /* ----- hash/hmac sederhana: HANYA untuk demo (server memakai HMAC-SHA256 + salt) ----- */
  function h32(s) { var h = 2166136261; for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0).toString(36); }
  function hmacD(s) { return h32('a' + s) + h32('b' + s + 'x') + h32('c' + s + 'y') + h32(s.split('').reverse().join('')); }
  function b64(s) { var b = (typeof btoa !== 'undefined') ? btoa(unescape(encodeURIComponent(s))) : Buffer.from(s, 'utf8').toString('base64'); return b.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); }
  function unb64(b) { b = b.replace(/-/g, '+').replace(/_/g, '/'); while (b.length % 4) b += '='; return (typeof atob !== 'undefined') ? decodeURIComponent(escape(atob(b))) : Buffer.from(b, 'base64').toString('utf8'); }
  function acakD(n) { var a = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789', s = ''; while (s.length < n) s += a[Math.floor(Math.random() * a.length)]; return s; }
  var U = 0;

  CC.env = {
    db: DBM,
    now: function () { var t = CC.env.today(); var d = new Date(); return t + ' ' + pad2_(d.getHours()) + ':' + pad2_(d.getMinutes()) + ':' + pad2_(d.getSeconds()); },
    today: function () { return G.DEMO_TODAY || lokalHariIni(); },
    uuid: function () { U++; return (Date.now().toString(36) + U.toString(36) + Math.floor(Math.random() * 1e9).toString(36) + '0000000000').slice(0, 16); },
    hash: function (p, salt) { return hmacD(p + '|' + salt); }, samaAman: function (a, b) { return String(a) === String(b); },
    sandiAcak: function (n) { var s = acakD(n || 10); return /\d/.test(s) && /[A-Za-z]/.test(s) ? s : CC.env.sandiAcak(n); },
    hmac: function (s) { return hmacD('rahasia-demo' + s); }, b64enc: b64, b64dec: unb64,
    lock: function (fn) { var r = fn(); persist(); return r; }, nq: function () { }, simpanSekarang: function () { persist(); },
    simpanBerkas: function (nama) { return '(demo) ' + nama; },
    kuras: function () { return { terkirim: 0 }; },
    ujiNotif: function () { return { ok: false, pesan: 'Notifikasi WhatsApp tidak dikirim pada mode demo.' }; },
    rahasia: { status: function () { return { FONNTE_TOKEN: { ada: false, tersamar: '' } }; }, simpan: function () { } }
  };

  /* ----- data contoh (fiktif) ----- */
  function seed() {
    var r = rng(20261217), today = CC.env.today(), pw = 'Demo12345';
    Object.keys(SKEMA).forEach(function (t) { if (t !== 'PRESENSI') toko[t] = { rows: [] }; });
    idx = {};
    var D = DBM, now = CC.env.now();
    Object.keys(PENGATURAN_DEF).forEach(function (k) { D.insert('Pengaturan', [{ kunci: k, nilai: PENGATURAN_DEF[k] }]); });
    [['2026-01-01', 'Tahun Baru Masehi'], ['2026-05-01', 'Hari Buruh Internasional'], ['2026-06-01', 'Hari Lahir Pancasila'], ['2026-08-17', 'Hari Kemerdekaan RI'], ['2026-12-25', 'Hari Raya Natal']].forEach(function (h) { D.insert('HariLibur', [{ tanggal: h[0], keterangan: h[1], aktif: 'Y' }]); });
    var jur = ['Teknik Sipil', 'Teknik Mesin', 'Teknik Elektro', 'Akuntansi', 'Administrasi Bisnis', 'Teknologi Informasi'];
    D.insert('Organisasi', [{ id: 'ORG0001', tipe: 'Unit', nama: 'Politeknik Negeri Banjarmasin', induk: '', kode: 'POLIBAN' }]);
    jur.forEach(function (j, i) { D.insert('Organisasi', [{ id: 'ORGJ' + (i + 1), tipe: 'Jurusan', nama: 'Jurusan ' + j, induk: 'ORG0001', kode: 'J' + (i + 1) }]); });
    ['Bagian Akademik', 'Bagian Umum dan Kepegawaian', 'UPT Teknologi Informasi', 'Perpustakaan'].forEach(function (u, i) { D.insert('Organisasi', [{ id: 'ORGU' + (i + 1), tipe: 'Unit', nama: u, induk: 'ORG0001', kode: 'U' + (i + 1) }]); });

    var dep = ['Ahmad', 'Budi', 'Citra', 'Dewi', 'Eko', 'Fajar', 'Gita', 'Hadi', 'Indra', 'Joko', 'Kartika', 'Lukman', 'Maya', 'Nur', 'Oki', 'Putri', 'Rahmat', 'Siti', 'Taufik', 'Umar', 'Vina', 'Wawan', 'Yusuf', 'Zainal', 'Agus', 'Bayu', 'Dina', 'Erni', 'Farid', 'Hesti'];
    var bel = ['Santoso', 'Rahman', 'Wijaya', 'Hidayat', 'Saputra', 'Lestari', 'Pratama', 'Nugroho', 'Hakim', 'Kusuma', 'Maulana', 'Fitriani', 'Setiawan', 'Rahayu', 'Gunawan', 'Anwar', 'Yulianti', 'Permana', 'Susanto', 'Ramadhan'];
    var nipN = 0;
    function mkNip() { nipN++; var y = 1965 + Math.floor(r() * 32), m = 1 + Math.floor(r() * 12), d = 1 + Math.floor(r() * 28), a = 2000 + Math.floor(r() * 24); return String(y) + pad2_(m) + pad2_(d) + String(a) + pad2_(1 + Math.floor(r() * 12)) + (r() < .5 ? '1' : '2') + String(100 + nipN).slice(-3); }
    function nama(g) { return pilih(r, dep) + ' ' + pilih(r, bel) + (g || ''); }
    var P = [];
    function add(o) { o.nip = o.nip || mkNip(); o.hp = o.hp || ('08' + Math.floor(1e9 + r() * 9e9)).slice(0, 12); o.email = o.email || ''; o.aktif = 'Aktif'; o.presensiPertama = ''; o.dibuat = now; o.tmtJabatan = o.tmtJabatan || (2010 + Math.floor(r() * 15)) + '-' + pad2_(1 + Math.floor(r() * 12)) + '-01'; P.push(o); return o; }
    var dir = add({ nip: '197001151998031002', nama: 'Dr. Ir. Hendra Wijaya, M.T.', pangkatGol: 'IV/d', status: 'PNS', jenis: 'Dosen', jabatan: 'Direktur', unit: 'Direktorat', atasan: '', _role: 'pimpinan' });
    var w = [1, 2, 3].map(function (i) { return add({ nama: nama(', M.T.'), pangkatGol: 'IV/c', status: 'PNS', jenis: 'Dosen', jabatan: 'Wakil Direktur ' + ['I', 'II', 'III'][i - 1], unit: 'Direktorat', atasan: dir.nip, _role: 'pimpinan' }); });
    jur.forEach(function (j, i) {
      var kj = add({ nama: nama(', M.T.'), pangkatGol: pilih(r, ['IV/a', 'III/d', 'IV/b']), status: 'PNS', jenis: 'Dosen', jabatan: 'Ketua Jurusan', unit: 'Jurusan ' + j, atasan: w[0].nip });
      for (var k = 0; k < 5; k++) add({ nama: nama(pilih(r, [', S.T., M.T.', ', M.Kom.', ', S.E., M.Si.', ', M.Eng.'])), pangkatGol: pilih(r, ['III/b', 'III/c', 'III/d', 'IV/a']), status: r() < .12 ? 'CPNS' : 'PNS', jenis: 'Dosen', jabatan: pilih(r, ['Lektor', 'Asisten Ahli', 'Lektor Kepala']), unit: 'Jurusan ' + j, atasan: kj.nip });
    });
    var kAk = add({ nama: nama(', S.Sos., M.M.'), pangkatGol: 'III/d', status: 'PNS', jenis: 'Tendik', jabatan: 'Kepala Bagian Akademik', unit: 'Bagian Akademik', atasan: w[0].nip });
    var kUm = add({ nip: '198001012005011001', nama: 'Rina Kartika, S.Sos.', pangkatGol: 'III/d', status: 'PNS', jenis: 'Tendik', jabatan: 'Kepala Bagian Umum dan Kepegawaian', unit: 'Bagian Umum dan Kepegawaian', atasan: w[1].nip, _role: 'admin' });
    var kTi = add({ nama: nama(', S.Kom., M.T.'), pangkatGol: 'III/d', status: 'PNS', jenis: 'Tendik', jabatan: 'Kepala UPT TIK', unit: 'UPT Teknologi Informasi', atasan: w[1].nip });
    [[kAk, 'Bagian Akademik', 3], [kUm, 'Bagian Umum dan Kepegawaian', 3], [kTi, 'UPT Teknologi Informasi', 2], [kUm, 'Perpustakaan', 2]].forEach(function (x) {
      for (var k = 0; k < x[2]; k++) add({ nama: nama(pilih(r, ['', ', A.Md.', ', S.Kom.', ', S.E.'])), pangkatGol: pilih(r, ['II/c', 'III/a', 'III/b', 'IX', 'VII']), status: pilih(r, ['PNS', 'PPPK', 'PPPK', 'Honorer', 'CPNS']), jenis: 'Tendik', jabatan: pilih(r, ['Pranata Laboratorium Pendidikan', 'Pengelola Kepegawaian', 'Arsiparis', 'Teknisi', 'Pustakawan']), unit: x[1], atasan: x[0].nip });
    });
    P.forEach(function (p) {
      var role = p._role || 'pegawai'; delete p._role; D.insert('Pegawai', [p]);
      var salt = 'garam' + p.nip; D.insert('Pengguna', [{ nip: p.nip, nama: p.nama, role: role, hash: CC.env.hash(pw, salt), salt: salt, aktif: 'Aktif', gagal: 0, kunciSampai: '', terakhirMasuk: '' }]);
    });
    D.insert('Pengguna', [{ nip: 'admin', nama: 'Super Admin', role: 'superadmin', hash: CC.env.hash(pw, 'garamadmin'), salt: 'garamadmin', aktif: 'Aktif', gagal: 0, kunciSampai: '', terakhirMasuk: '' }]);

    /* presensi: bulan lalu + bulan ini s.d. hari ini */
    var bln = today.slice(0, 7), prev = (function () { var p = bln.split('-'), d = new Date(Date.UTC(+p[0], +p[1] - 2, 1)); return d.getUTCFullYear() + '-' + pad2_(d.getUTCMonth() + 1); })();
    var libur = {}; D.all('HariLibur').forEach(function (h) { libur[h.tanggal] = 1; });
    P.forEach(function (p, pi) {
      if (pi % 11 === 7) return;                                                // sebagian pegawai belum pernah presensi
      [prev, bln].forEach(function (b) {
        var tb = 'P_' + b.replace('-', '_'); if (!toko[tb]) toko[tb] = { rows: [] };
        tanggalBulan_(b).forEach(function (d) {
          if (d > today || libur[d] || hariKe_(d) === 0 || hariKe_(d) === 6) return;
          if (r() < 0.07) return;                                               // tidak hadir
          var m = r() < 0.02 ? '' : pad2_(7) + ':' + pad2_(30 + Math.floor(r() * 30)), mm = r() < 0.12 ? pad2_(8) + ':' + pad2_(1 + Math.floor(r() * 40)) : m;
          var k = r() < 0.05 ? '' : (r() < 0.05 ? '15:' + pad2_(20 + Math.floor(r() * 35)) : '16:' + pad2_(Math.floor(r() * 59)));
          if (!mm && !k) return;
          D.insert(tb, [{ id: p.nip + '|' + d, nip: p.nip, tanggal: d, masuk: mm, pulang: k, sumber: p.jenis === 'Dosen' ? 'Laporan Dosen' : (r() < .5 ? 'Intra Presensi' : 'Fingerprint') }]);
          var pg = D.get('Pegawai', p.nip); if (!pg.presensiPertama || d < pg.presensiPertama) pg.presensiPertama = d;
        });
      });
    });
    /* pengajuan contoh */
    function aju(i, jenis, a, b, st, alasan) { var p = P[i], hari = hariKerjaRentang_(a, b); D.insert('Pengajuan', [{ id: 'AJU' + (1000 + i) + jenis.slice(0, 1), nip: p.nip, jenis: jenis, mulai: a, selesai: b, hari: hari, alasan: alasan, lampiran: '', status: st, approver: p.atasan, catatan: '', dibuat: now, diputus: st === 'Diajukan' ? '' : now }]); }
    var t = today, d1 = tambahHari_(t, -9), d2 = tambahHari_(t, -8);
    aju(9, 'Sakit', d1, d2, 'Disetujui', 'Demam, istirahat dokter');
    aju(14, 'Dinas Luar', tambahHari_(t, -5), tambahHari_(t, -3), 'Disetujui', 'Seminar nasional di Surabaya');
    aju(20, 'Tugas Belajar', tambahHari_(t, -30), tambahHari_(t, 20), 'Disetujui', 'Studi doktoral');
    aju(25, 'Cuti', tambahHari_(t, 3), tambahHari_(t, 5), 'Diajukan', 'Keperluan keluarga');
    aju(31, 'Izin', tambahHari_(t, 1), tambahHari_(t, 1), 'Diajukan', 'Mengurus dokumen kependudukan');
    aju(40, 'Cuti', tambahHari_(t, 8), tambahHari_(t, 11), 'Diajukan', 'Liburan akhir tahun');
    D.insert('SaldoCuti', [{ id: P[9].nip + '|' + t.slice(0, 4), nip: P[9].nip, tahun: t.slice(0, 4), kuota: 12, terpakai: 2 }]);
    D.insert('Log', [{ id: 'L1', waktu: now, nip: 'admin', aksi: 'SETUP', detail: 'Data contoh mode demo dibuat' }]);
    persist();
  }
  function muat() {
    if (simpanOk) { try { var s = localStorage.getItem(KEY); if (s) { var o = JSON.parse(s); if (o && o.Pegawai && o.Pegawai.rows.length) { toko = o; idx = {}; return; } } } catch (e) { } }
    seed();
  }
  muat();
  (function () {
    var P = toko.Pegawai.rows, kj = P.filter(function (x) { return x.jabatan === 'Ketua Jurusan'; })[0], ds = P.filter(function (x) { return x.jenis === 'Dosen' && /Lektor|Asisten/.test(x.jabatan); })[0], dr = P.filter(function (x) { return x.jabatan === 'Direktur'; })[0], ad = P.filter(function (x) { return x.nip === '198001012005011001'; })[0];
    G.DEMO_AKUN = [['Super Admin', 'admin'], ['Direktur (Pimpinan)', dr && dr.nip], ['Admin Kepegawaian', ad && ad.nip], ['Ketua Jurusan (Atasan)', kj && kj.nip], ['Dosen (Pegawai)', ds && ds.nip]].filter(function (a) { return a[1]; });
  })();

  /* ----- peladen tiruan: batch + _sesudah + latensi buatan ----- */
  function proses(req) {
    var t0 = Date.now(), res;
    try {
      if (req.action === 'batch') {
        res = { ok: true, data: ((req.payload && req.payload.calls) || []).slice(0, 10).map(function (c) { var a = CC.A[c.action]; if (!a || a.tulis) return { ok: false, error: { code: 'VALIDATION', message: 'Batch hanya untuk aksi baca.' } }; return CC.handle({ action: c.action, token: req.token, payload: c.payload || {} }); }) };
      } else {
        var sd = req.payload && req.payload._sesudah; if (sd) delete req.payload._sesudah;
        res = CC.handle(req);
        if (res.ok && sd) { var tk = res.tokenBaru || (res.data && res.data.token) || req.token; res.sesudah = sd.slice(0, 6).map(function (c) { var a = CC.A[c[0]]; if (!a || a.tulis) return { ok: false, error: { code: 'VALIDATION', message: '_sesudah hanya untuk aksi baca.' } }; return CC.handle({ action: c[0], token: tk, payload: c[1] || {} }); }); }
      }
    } catch (e) { res = { ok: false, error: { code: 'SERVER', message: e.message } }; }
    res.ms = Date.now() - t0; res.v = CC.VERSI + '-demo'; return res;
  }
  G.DemoServer = {
    proses: proses,
    post: function (req) { return new Promise(function (ok) { setTimeout(function () { ok(JSON.parse(JSON.stringify(proses(req)))); }, 70 + Math.random() * 50); }); },
    reset: function () { if (simpanOk) try { localStorage.removeItem(KEY); } catch (e) { } toko = {}; idx = {}; seed(); }
  };
  if (typeof module !== 'undefined') module.exports = G.DemoServer;
})(typeof window !== 'undefined' ? window : globalThis);
