/* Pembaca .xlsx / .csv mini (tanpa pustaka luar).
   .xlsx = berkas ZIP berisi XML; dibaca dengan DecompressionStream bawaan peramban modern.
   Hasil: array baris (array sel). Tanggal serial Excel dikonversi ke YYYY-MM-DD / HH:mm. */
var XLSX_MINI = (function () {
  function u16(b, o) { return b[o] | (b[o + 1] << 8); }
  function u32(b, o) { return (b[o] | (b[o + 1] << 8) | (b[o + 2] << 16) | (b[o + 3] << 24)) >>> 0; }
  function inflate(data) {
    var ds = new DecompressionStream('deflate-raw'), w = ds.writable.getWriter();
    w.write(data); w.close();
    return new Response(ds.readable).arrayBuffer().then(function (b) { return new Uint8Array(b); });
  }
  function unzip(buf) {
    var b = new Uint8Array(buf), i = b.length - 22;
    while (i >= 0 && u32(b, i) !== 0x06054b50) i--;
    if (i < 0) throw new Error('Berkas bukan .xlsx yang valid.');
    var n = u16(b, i + 10), off = u32(b, i + 16), files = {}, jobs = [], dec = new TextDecoder();
    for (var k = 0; k < n; k++) {
      var met = u16(b, off + 10), csz = u32(b, off + 20), nl = u16(b, off + 28), el = u16(b, off + 30), cl = u16(b, off + 32), lo = u32(b, off + 42);
      var nama = dec.decode(b.subarray(off + 46, off + 46 + nl)); off += 46 + el + nl + cl;
      if (!/^xl\/(worksheets\/sheet\d+\.xml|sharedStrings\.xml|workbook\.xml|styles\.xml)$/.test(nama)) continue;
      var ln = u16(b, lo + 26), le = u16(b, lo + 28), ds = lo + 30 + ln + le, raw = b.subarray(ds, ds + csz);
      (function (nm, m, r) { jobs.push((m === 0 ? Promise.resolve(r) : inflate(r)).then(function (d) { files[nm] = dec.decode(d); })); })(nama, met, raw);
    }
    return Promise.all(jobs).then(function () { return files; });
  }
  function dekode(s) { return s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&#(\d+);/g, function (m, d) { return String.fromCharCode(+d); }).replace(/&amp;/g, '&'); }
  function kolom(ref) { var c = ref.match(/^[A-Z]+/)[0], n = 0; for (var i = 0; i < c.length; i++) n = n * 26 + c.charCodeAt(i) - 64; return n - 1; }
  function serialKeTgl(v) { var d = new Date(Math.round((v - 25569) * 86400 * 1000)); return d.getUTCFullYear() + '-' + ('0' + (d.getUTCMonth() + 1)).slice(-2) + '-' + ('0' + d.getUTCDate()).slice(-2); }
  function serialKeJam(v) { var m = Math.round((v % 1) * 1440); return ('0' + Math.floor(m / 60) % 24).slice(-2) + ':' + ('0' + m % 60).slice(-2); }
  function parse(files) {
    var nama = Object.keys(files).filter(function (k) { return /worksheets\/sheet\d+\.xml$/.test(k); }).sort()[0];
    if (!nama) throw new Error('Tidak ada lembar kerja di berkas.');
    var ss = [], mm, re = /<si>([\s\S]*?)<\/si>/g;
    if (files['xl/sharedStrings.xml']) while ((mm = re.exec(files['xl/sharedStrings.xml']))) { var t = '', r2 = /<t[^>]*>([\s\S]*?)<\/t>/g, x; while ((x = r2.exec(mm[1]))) t += x[1]; ss.push(dekode(t)); }
    // gaya sel → apakah format tanggal/jam
    var fmtTgl = {}, fmtJam = {};
    if (files['xl/styles.xml']) {
      var xf = (files['xl/styles.xml'].match(/<cellXfs[\s\S]*?<\/cellXfs>/) || [''])[0].match(/<xf [^>]*>/g) || [];
      var kus = {}; (files['xl/styles.xml'].match(/<numFmt [^>]*>/g) || []).forEach(function (n) { var id = n.match(/numFmtId="(\d+)"/)[1], kode = (n.match(/formatCode="([^"]*)"/) || [])[1] || ''; kus[id] = kode; });
      xf.forEach(function (e, i) {
        var id = (e.match(/numFmtId="(\d+)"/) || [])[1], kode = kus[id] || '';
        if ((+id >= 14 && +id <= 17) || /y|d{1,4}/i.test(kode.replace(/\[.*?\]|"[^"]*"/g, '')) && /y/i.test(kode)) fmtTgl[i] = 1;
        else if ((+id >= 18 && +id <= 21) || +id === 45 || +id === 46 || /^h{1,2}[:.]m/i.test(kode)) fmtJam[i] = 1;
      });
    }
    var rows = [], rr = /<row [^>]*?(?:\/>|>([\s\S]*?)<\/row>)/g, rm;
    while ((rm = rr.exec(files[nama]))) {
      var baris = [], cr = /<c ([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g, cm;
      while ((cm = cr.exec(rm[1] || ''))) {
        var at = cm[1], ref = (at.match(/r="([A-Z]+\d+)"/) || [])[1]; if (!ref) continue;
        var tp = (at.match(/t="(\w+)"/) || [])[1], st = +((at.match(/s="(\d+)"/) || [])[1] || 0), v = (cm[2] || '').match(/<v>([\s\S]*?)<\/v>/), val = '';
        if (tp === 'inlineStr') { var is = (cm[2] || '').match(/<t[^>]*>([\s\S]*?)<\/t>/); val = is ? dekode(is[1]) : ''; }
        else if (v) {
          if (tp === 's') val = ss[+v[1]] || ''; else if (tp === 'str' || tp === 'b' || tp === 'e') val = dekode(v[1]);
          else { var num = parseFloat(v[1]); val = fmtTgl[st] ? serialKeTgl(num) : fmtJam[st] ? serialKeJam(num) : (v[1]); }
        }
        baris[kolom(ref)] = val;
      }
      for (var q = 0; q < baris.length; q++) if (baris[q] === undefined) baris[q] = '';
      rows.push(baris);
    }
    return rows;
  }
  function csv(teks) {
    var baris = [], sel = '', row = [], q = false, sep = (teks.split('\n')[0].match(/;/g) || []).length > (teks.split('\n')[0].match(/,/g) || []).length ? ';' : ',';
    for (var i = 0; i < teks.length; i++) {
      var c = teks[i];
      if (q) { if (c === '"') { if (teks[i + 1] === '"') { sel += '"'; i++; } else q = false; } else sel += c; }
      else if (c === '"') q = true;
      else if (c === sep) { row.push(sel); sel = ''; }
      else if (c === '\n' || c === '\r') { if (c === '\r' && teks[i + 1] === '\n') i++; row.push(sel); sel = ''; if (row.join('') !== '') baris.push(row); row = []; }
      else sel += c;
    }
    row.push(sel); if (row.join('') !== '') baris.push(row);
    return baris;
  }
  function baca(file) {
    if (/\.csv$|\.txt$/i.test(file.name)) return file.text().then(function (t) { return csv(t.replace(/^\ufeff/, '')); });
    if (!/\.xlsx$/i.test(file.name)) return Promise.reject(new Error('Gunakan berkas .xlsx atau .csv. (Format .xls lama: simpan ulang sebagai .xlsx.)'));
    if (typeof DecompressionStream === 'undefined') return Promise.reject(new Error('Peramban Anda terlalu lama untuk membaca .xlsx. Gunakan Chrome/Edge/Firefox/Safari terbaru, atau simpan sebagai .csv.'));
    return file.arrayBuffer().then(unzip).then(parse);
  }
  /* petakan baris → objek. peta[k] = daftar alias (sudah dinormalisasi: huruf kecil, tanpa spasi/simbol).
     Lulus 1: judul sama persis dengan alias. Lulus 2: judul MEMUAT alias (mis. "Nama Lengkap" ⊃ "nama"), kecuali memuat kata terlarang
     (kecuali[k]). Satu kolom hanya dipakai satu kunci. Baris judul dicari di 25 baris pertama (melewati judul laporan / baris kosong). */
  function norm(s) { return String(s == null ? '' : s).toLowerCase().replace(/[^a-z0-9]/g, ''); }
  function petakan(header, peta, kecuali) {
    var hn = header.map(norm), kolom = {}, pakai = {}, nama = {};
    Object.keys(peta).forEach(function (k) { for (var ci = 0; ci < hn.length; ci++) if (kolom[k] === undefined && !pakai[ci] && hn[ci] && peta[k].indexOf(hn[ci]) >= 0) { kolom[k] = ci; pakai[ci] = 1; nama[k] = header[ci]; } });
    Object.keys(peta).forEach(function (k) {
      if (kolom[k] !== undefined) return;
      var al = peta[k].filter(function (x) { return x.length >= 3; }).sort(function (a, b) { return b.length - a.length; }), tolak = (kecuali && kecuali[k]) || [];
      for (var ci = 0; ci < hn.length; ci++) {
        var n = hn[ci]; if (!n || pakai[ci]) continue;
        if (tolak.some(function (x) { return n.indexOf(x) >= 0; })) continue;
        if (al.some(function (x) { return n.indexOf(x) >= 0; })) { kolom[k] = ci; pakai[ci] = 1; nama[k] = header[ci]; break; }
      }
    });
    return { kolom: kolom, nama: nama, hit: Object.keys(kolom).length };
  }
  function keObjek(rows, peta, kecuali) {
    if (!rows.length) return { rows: [], kolom: {}, nama: {}, header: [], baris: 0 };
    var best = null, bi = 0;
    for (var r = 0; r < Math.min(rows.length, 25); r++) { var m = petakan(rows[r], peta, kecuali); if (!best || m.hit > best.hit) { best = m; bi = r; } }
    if (best.hit < 2) { best = petakan(rows[0], peta, kecuali); bi = 0; }
    var out = rows.slice(bi + 1).filter(function (r) { return r.join('') !== ''; }).map(function (r) { var o = {}; Object.keys(best.kolom).forEach(function (k) { o[k] = r[best.kolom[k]] === undefined ? '' : String(r[best.kolom[k]]).trim(); }); return o; });
    return { rows: out, kolom: best.kolom, nama: best.nama, header: rows[bi] || [], baris: bi + 1 };
  }
  return { baca: baca, keObjek: keObjek, csv: csv };
})();

/* Penulis .xlsx mini: ZIP "stored" (tanpa kompresi) + inline string. Cukup untuk ekspor tabel. */
XLSX_MINI.tulis = function (namaLembar, rows) {
  var enc = new TextEncoder(), tab = (function () { var t = [], c, n, k; for (n = 0; n < 256; n++) { c = n; for (k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
  function crc(b) { var c = 0xFFFFFFFF; for (var i = 0; i < b.length; i++) c = tab[(c ^ b[i]) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; }
  function esc(v) { return String(v == null ? '' : v).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }
  function kol(i) { var s = ''; i++; while (i > 0) { var m = (i - 1) % 26; s = String.fromCharCode(65 + m) + s; i = Math.floor((i - 1) / 26); } return s; }
  var sheet = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData>';
  rows.forEach(function (r, ri) {
    sheet += '<row r="' + (ri + 1) + '">';
    r.forEach(function (v, ci) {
      var ref = kol(ci) + (ri + 1);
      if (typeof v === 'number' && isFinite(v)) sheet += '<c r="' + ref + '"><v>' + v + '</v></c>';
      else sheet += '<c r="' + ref + '" t="inlineStr"' + (ri === 0 ? ' s="1"' : '') + '><is><t xml:space="preserve">' + esc(v) + '</t></is></c>';
    });
    sheet += '</row>';
  });
  sheet += '</sheetData></worksheet>';
  var arsip = {
    '[Content_Types].xml': '<?xml version="1.0" encoding="UTF-8"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>',
    '_rels/.rels': '<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>',
    'xl/workbook.xml': '<?xml version="1.0" encoding="UTF-8"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="' + esc(namaLembar).slice(0, 31) + '" sheetId="1" r:id="rId1"/></sheets></workbook>',
    'xl/_rels/workbook.xml.rels': '<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>',
    'xl/styles.xml': '<?xml version="1.0" encoding="UTF-8"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="2"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/></cellXfs></styleSheet>',
    'xl/worksheets/sheet1.xml': sheet
  };
  var potong = [], pusat = [], off = 0;
  function w16(a, v) { a.push(v & 255, (v >> 8) & 255); } function w32(a, v) { a.push(v & 255, (v >> 8) & 255, (v >> 16) & 255, (v >>> 24) & 255); }
  Object.keys(arsip).forEach(function (n) {
    var nb = enc.encode(n), db = enc.encode(arsip[n]), c = crc(db), h = [];
    w32(h, 0x04034b50); w16(h, 20); w16(h, 0x0800); w16(h, 0); w16(h, 0); w16(h, 0x21); w32(h, c); w32(h, db.length); w32(h, db.length); w16(h, nb.length); w16(h, 0);
    potong.push(new Uint8Array(h), nb, db);
    var z = []; w32(z, 0x02014b50); w16(z, 20); w16(z, 20); w16(z, 0x0800); w16(z, 0); w16(z, 0); w16(z, 0x21); w32(z, c); w32(z, db.length); w32(z, db.length); w16(z, nb.length); w16(z, 0); w16(z, 0); w16(z, 0); w16(z, 0); w32(z, 0); w32(z, off);
    pusat.push(new Uint8Array(z), nb); off += h.length + nb.length + db.length;
  });
  var psz = pusat.reduce(function (a, b) { return a + b.length; }, 0), e = []; w32(e, 0x06054b50); w16(e, 0); w16(e, 0); w16(e, Object.keys(arsip).length); w16(e, Object.keys(arsip).length); w32(e, psz); w32(e, off); w16(e, 0);
  return new Blob(potong.concat(pusat, [new Uint8Array(e)]), { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
};
