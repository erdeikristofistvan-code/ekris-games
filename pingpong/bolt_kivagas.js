// A bolt elemeit vágja ki a két tervrajzból a bolt/ mappába. Futtatás:  node bolt_kivagas.js
// Semmit nem rajzol át: a képpontokat változtatás nélkül másolja.
const fs = require('fs'), path = require('path'), zlib = require('zlib');
const itt = __dirname, ki = path.join(itt, 'bolt');
fs.mkdirSync(ki, { recursive: true });

// ---------- PNG olvasás / írás ----------
function olvas(nev) {
  const d = fs.readFileSync(path.join(itt, nev));
  const w = d.readUInt32BE(16), h = d.readUInt32BE(20), cs = d[25] === 6 ? 4 : 3;
  if (d[24] !== 8 || (d[25] !== 6 && d[25] !== 2) || d[28]) throw new Error(nev + ': nem támogatott PNG');
  let i = 8; const idat = [];
  while (i < d.length) { const L = d.readUInt32BE(i); if (d.toString('ascii', i + 4, i + 8) === 'IDAT') idat.push(d.subarray(i + 8, i + 8 + L)); i += L + 12; }
  const r = zlib.inflateSync(Buffer.concat(idat)), S = w * cs, nyers = Buffer.alloc(S * h);
  for (let y = 0; y < h; y++) {
    const f = r[y * (S + 1)];
    for (let x = 0; x < S; x++) {
      const a = x >= cs ? nyers[y * S + x - cs] : 0, b = y ? nyers[(y - 1) * S + x] : 0, c = x >= cs && y ? nyers[(y - 1) * S + x - cs] : 0;
      let p = 0;
      if (f === 1) p = a; else if (f === 2) p = b; else if (f === 3) p = (a + b) >> 1;
      else if (f === 4) { const q = a + b - c, pa = Math.abs(q - a), pb = Math.abs(q - b), pc = Math.abs(q - c); p = pa <= pb && pa <= pc ? a : pb <= pc ? b : c; }
      nyers[y * S + x] = (r[y * (S + 1) + 1 + x] + p) & 255;
    }
  }
  return { w, h, pont: (x, y) => { const k = y * S + x * cs; return [nyers[k], nyers[k + 1], nyers[k + 2], cs === 4 ? nyers[k + 3] : 255]; } };
}

const TABLA = [];
for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; TABLA[n] = c >>> 0; }
const crc = b => { let c = ~0; for (const v of b) c = TABLA[(c ^ v) & 255] ^ (c >>> 8); return (~c) >>> 0; };
function ment(nev, w, h, pont) {
  const nyers = Buffer.alloc((w * 4 + 1) * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) nyers.set(pont(x, y), y * (w * 4 + 1) + 1 + x * 4);
  const resz = (t, a) => {
    const hossz = Buffer.alloc(4), ossz = Buffer.alloc(4), td = Buffer.concat([Buffer.from(t), a]);
    hossz.writeUInt32BE(a.length); ossz.writeUInt32BE(crc(td));
    return Buffer.concat([hossz, td, ossz]);
  };
  const fej = Buffer.alloc(13); fej.writeUInt32BE(w, 0); fej.writeUInt32BE(h, 4); fej[8] = 8; fej[9] = 6;
  fs.writeFileSync(path.join(ki, nev + '.png'), Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    resz('IHDR', fej), resz('IDAT', zlib.deflateSync(nyers, { level: 9 })), resz('IEND', Buffer.alloc(0))]));
}
const kivag = (kep, nev, [x0, y0, w, h]) => ment(nev, w, h, (x, y) => kep.pont(x0 + x, y0 + y));

// ---------- elemlap ----------
const lap = olvas('Asztali játékbolt UI elemek.png');
const ELEMEK = {
  cim: [19, 23, 428, 124], ful_aktiv: [460, 45, 282, 89], ful: [743, 45, 285, 89],
  kupa_doboz: [1040, 41, 228, 99], erme_doboz: [1288, 41, 230, 99],
  ikon_minta: [36, 181, 90, 82], ikon_szin: [155, 178, 101, 87], pipa: [60, 286, 74, 63],
  fel: [38, 394, 91, 75], le: [37, 489, 91, 75], sav: [158, 388, 42, 100], csuszka: [158, 490, 42, 132],
  kartya_valasztott: [284, 175, 202, 227], kartya: [495, 177, 196, 223],
  labda: [1268, 171, 91, 90], uto: [1228, 274, 166, 190], asztal: [1141, 470, 356, 207],
  vissza: [21, 679, 138, 135], leiras: [187, 678, 807, 142], vasarlas: [1034, 691, 474, 121],
  keret: [16, 845, 544, 162], vonal: [748, 859, 147, 27], fal: [975, 840, 266, 161], padlo: [1259, 845, 262, 153],
};
for (const [nev, doboz] of Object.entries(ELEMEK)) kivag(lap, nev, doboz);

// érme ikon az érmedobozból: a doboz sötétkék hátterét a szélektől befelé átlátszóvá tesszük
{
  const [x0, y0, w, h] = [1312, 58, 66, 64], hatter = lap.pont(1450, 90), ures = new Set(), sor = [];
  const hasonlo = (x, y) => lap.pont(x0 + x, y0 + y).slice(0, 3).reduce((s, v, i) => s + Math.abs(v - hatter[i]), 0) < 36;
  const jelol = (x, y) => { if (x >= 0 && y >= 0 && x < w && y < h && !ures.has(y * w + x) && hasonlo(x, y)) { ures.add(y * w + x); sor.push([x, y]); } };
  for (let x = 0; x < w; x++) { jelol(x, 0); jelol(x, h - 1); }
  for (let y = 0; y < h; y++) { jelol(0, y); jelol(w - 1, y); }
  while (sor.length) { const [x, y] = sor.pop(); jelol(x + 1, y); jelol(x - 1, y); jelol(x, y + 1); jelol(x, y - 1); }
  ment('erme', w, h, (x, y) => (ures.has(y * w + x) ? [0, 0, 0, 0] : lap.pont(x0 + x, y0 + y)));
}

// maszkok: az ütő piros borítása és az asztal kék lapja, ide kerül a választott minta
function maszk(nev, [x0, y0, w, h], ide) {
  ment(nev, w, h, (x, y) => { const [r, g, b, a] = lap.pont(x0 + x, y0 + y); return a > 128 && ide(r, g, b) ? [255, 255, 255, 255] : [0, 0, 0, 0]; });
}
maszk('uto_maszk', ELEMEK.uto, (r, g, b) => r > 110 && g < 85 && b < 85 && r - g > 70);
maszk('asztal_maszk', ELEMEK.asztal, (r, g, b) => b > 135 && r < 90 && b - g > 55);

// ---------- minták textúrái a bolttervből ----------
const terv = olvas('Pingpongos mintabolt – Csíkos dizájn.png');
const MINTAK = {
  csikos: [262, 852, 43, 43], pottyos: [364, 292, 172, 95], csillagos: [596, 292, 172, 95], mehsejtes: [828, 292, 164, 95],
  cikkcakk: [115, 546, 188, 97], terep: [363, 546, 173, 97], langok: [595, 546, 173, 97], villamok: [828, 546, 166, 97],
};
for (const [nev, doboz] of Object.entries(MINTAK)) kivag(terv, 'minta_' + nev, doboz);

console.log('Kész:', fs.readdirSync(ki).length, 'kép a bolt/ mappában.');
