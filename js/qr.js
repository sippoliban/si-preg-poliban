/* Pembuat kode QR mini (mode byte, koreksi galat M, versi 1–10, tanpa pustaka luar).
   Algoritma mengikuti spesifikasi ISO/IEC 18004: Reed–Solomon GF(256), 8 pola masker. */
var QR = (function () {
  var ECC = [0, 10, 16, 26, 18, 24, 16, 18, 22, 22, 26], BLK = [0, 1, 1, 2, 2, 4, 4, 4, 5, 5, 5];
  function rawModules(v) { var r = (16 * v + 128) * v + 64; if (v >= 2) { var n = Math.floor(v / 7) + 2; r -= (25 * n - 10) * n - 55; if (v >= 7) r -= 36; } return r; }
  function dataCw(v) { return Math.floor(rawModules(v) / 8) - ECC[v] * BLK[v]; }
  function mult(x, y) { var z = 0; for (var i = 7; i >= 0; i--) { z = (z << 1) ^ ((z >>> 7) * 0x11D); z ^= ((y >>> i) & 1) * x; } return z; }
  function divisor(d) { var r = []; for (var i = 0; i < d - 1; i++) r.push(0); r.push(1); var root = 1; for (i = 0; i < d; i++) { for (var j = 0; j < r.length; j++) { r[j] = mult(r[j], root); if (j + 1 < r.length) r[j] ^= r[j + 1]; } root = mult(root, 2); } return r; }
  function remainder(data, div) { var r = div.map(function () { return 0; }); data.forEach(function (b) { var f = b ^ r.shift(); r.push(0); div.forEach(function (c, i) { r[i] ^= mult(c, f); }); }); return r; }
  function utf8(s) { return Array.prototype.slice.call(new TextEncoder().encode(s)); }
  function buat(teks, paksa) {
    var bytes = utf8(teks), v, bits = [];
    for (v = 1; v <= 10; v++) { var cc = v < 10 ? 8 : 16; if (4 + cc + bytes.length * 8 <= dataCw(v) * 8) break; }
    if (v > 10) throw new Error('Teks terlalu panjang untuk QR');
    function put(val, n) { for (var i = n - 1; i >= 0; i--) bits.push((val >>> i) & 1); }
    put(4, 4); put(bytes.length, v < 10 ? 8 : 16); bytes.forEach(function (b) { put(b, 8); });
    var cap = dataCw(v) * 8; put(0, Math.min(4, cap - bits.length)); while (bits.length % 8) bits.push(0);
    for (var pad = 0xEC; bits.length < cap; pad ^= 0xEC ^ 0x11) put(pad, 8);
    var data = []; for (var i = 0; i < bits.length; i += 8) { var x = 0; for (var k = 0; k < 8; k++) x = (x << 1) | bits[i + k]; data.push(x); }
    /* ECC + interleave */
    var nb = BLK[v], el = ECC[v], raw = Math.floor(rawModules(v) / 8), ns = nb - raw % nb, sl = Math.floor(raw / nb), blocks = [], div = divisor(el), kk = 0;
    for (i = 0; i < nb; i++) { var len = sl - el + (i < ns ? 0 : 1), dat = data.slice(kk, kk + len); kk += len; var e = remainder(dat, div); if (i < ns) dat.push(0); blocks.push(dat.concat(e)); }
    var all = []; for (i = 0; i < blocks[0].length; i++) blocks.forEach(function (b, j) { if (i !== sl - el || j >= ns) all.push(b[i]); });
    /* matriks */
    var size = v * 4 + 17, m = [], fn = []; for (i = 0; i < size; i++) { m.push(new Array(size).fill(false)); fn.push(new Array(size).fill(false)); }
    function setF(x, y, d) { m[y][x] = d; fn[y][x] = true; }
    for (i = 0; i < size; i++) { setF(6, i, i % 2 === 0); setF(i, 6, i % 2 === 0); }
    function finder(cx, cy) { for (var dy = -4; dy <= 4; dy++) for (var dx = -4; dx <= 4; dx++) { var d = Math.max(Math.abs(dx), Math.abs(dy)), xx = cx + dx, yy = cy + dy; if (xx >= 0 && xx < size && yy >= 0 && yy < size) setF(xx, yy, d !== 2 && d !== 4); } }
    finder(3, 3); finder(size - 4, 3); finder(3, size - 4);
    var pos = []; if (v > 1) { var na = Math.floor(v / 7) + 2, step = Math.ceil((v * 4 + 4) / (na * 2 - 2)) * 2; pos = [6]; for (var p = size - 7; pos.length < na; p -= step) pos.splice(1, 0, p); }
    for (i = 0; i < pos.length; i++) for (var j = 0; j < pos.length; j++) { if ((i === 0 && j === 0) || (i === 0 && j === pos.length - 1) || (i === pos.length - 1 && j === 0)) continue; for (var dy = -2; dy <= 2; dy++) for (var dx = -2; dx <= 2; dx++) setF(pos[i] + dx, pos[j] + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1); }
    function fmt(mask) {
      var d = (0 << 3) | mask, r = d; for (var q = 0; q < 10; q++) r = (r << 1) ^ ((r >>> 9) * 0x537);
      var b = ((d << 10) | r) ^ 0x5412, g = function (n) { return ((b >>> n) & 1) !== 0; };
      for (q = 0; q <= 5; q++) setF(8, q, g(q)); setF(8, 7, g(6)); setF(8, 8, g(7)); setF(7, 8, g(8)); for (q = 9; q < 15; q++) setF(14 - q, 8, g(q));
      for (q = 0; q < 8; q++) setF(size - 1 - q, 8, g(q)); for (q = 8; q < 15; q++) setF(8, size - 15 + q, g(q)); setF(8, size - 8, true);
    }
    fmt(0);
    if (v >= 7) { var rr = v; for (i = 0; i < 12; i++) rr = (rr << 1) ^ ((rr >>> 11) * 0x1F25); var vb = (v << 12) | rr; for (i = 0; i < 18; i++) { var col = ((vb >>> i) & 1) !== 0, a = size - 11 + i % 3, b2 = Math.floor(i / 3); setF(a, b2, col); setF(b2, a, col); } }
    var idx = 0; for (var right = size - 1; right >= 1; right -= 2) { if (right === 6) right = 5; for (var vert = 0; vert < size; vert++) for (j = 0; j < 2; j++) { var x2 = right - j, up = ((right + 1) & 2) === 0, y2 = up ? size - 1 - vert : vert; if (!fn[y2][x2] && idx < all.length * 8) { m[y2][x2] = ((all[idx >>> 3] >>> (7 - (idx & 7))) & 1) !== 0; idx++; } } }
    function mask(k) { for (var y = 0; y < size; y++) for (var x = 0; x < size; x++) { var inv; switch (k) { case 0: inv = (x + y) % 2 === 0; break; case 1: inv = y % 2 === 0; break; case 2: inv = x % 3 === 0; break; case 3: inv = (x + y) % 3 === 0; break; case 4: inv = (Math.floor(x / 3) + Math.floor(y / 2)) % 2 === 0; break; case 5: inv = x * y % 2 + x * y % 3 === 0; break; case 6: inv = (x * y % 2 + x * y % 3) % 2 === 0; break; default: inv = ((x + y) % 2 + x * y % 3) % 2 === 0; } if (!fn[y][x] && inv) m[y][x] = !m[y][x]; } }
    function penalti() {
      var s = 0, y, x, run, dark = 0;
      for (y = 0; y < size; y++) { run = 1; for (x = 1; x < size; x++) { if (m[y][x] === m[y][x - 1]) { run++; if (run === 5) s += 3; else if (run > 5) s++; } else run = 1; } }
      for (x = 0; x < size; x++) { run = 1; for (y = 1; y < size; y++) { if (m[y][x] === m[y - 1][x]) { run++; if (run === 5) s += 3; else if (run > 5) s++; } else run = 1; } }
      for (y = 0; y < size - 1; y++) for (x = 0; x < size - 1; x++) { var c = m[y][x]; if (c === m[y][x + 1] && c === m[y + 1][x] && c === m[y + 1][x + 1]) s += 3; }
      var pa = /(?=00001011101|10111010000)/g;                                 // aturan N3: pola mirip pencari
      for (y = 0; y < size; y++) { var rs = '', cs = ''; for (x = 0; x < size; x++) { rs += m[y][x] ? '1' : '0'; cs += m[x][y] ? '1' : '0'; } s += 40 * ((rs.match(pa) || []).length + (cs.match(pa) || []).length); }
      for (y = 0; y < size; y++) for (x = 0; x < size; x++) if (m[y][x]) dark++;
      return s + Math.floor(Math.abs(dark * 20 - size * size * 10) / (size * size)) * 10;
    }
    var best = 0, min = 1e9; for (i = 0; i < 8; i++) { mask(i); fmt(i); var pn = penalti(); if (pn < min) { min = pn; best = i; } mask(i); }
    if (paksa !== undefined) best = paksa;
    mask(best); fmt(best);
    return m;
  }
  function svg(teks, px) {
    var m = buat(teks), n = m.length, q = 4, d = '';
    for (var y = 0; y < n; y++) for (var x = 0; x < n; x++) if (m[y][x]) d += 'M' + (x + q) + ' ' + (y + q) + 'h1v1h-1z';
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + (n + 2 * q) + ' ' + (n + 2 * q) + '" width="' + (px || 160) + '" height="' + (px || 160) + '" shape-rendering="crispEdges" role="img" aria-label="Kode QR verifikasi dokumen"><rect width="100%" height="100%" fill="#fff"/><path d="' + d + '" fill="#000" stroke="none"/></svg>';
  }
  return { matriks: buat, svg: svg };
})();
if (typeof module !== 'undefined') module.exports = QR;
