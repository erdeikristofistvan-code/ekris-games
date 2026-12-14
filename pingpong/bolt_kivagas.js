// A bolt elemeit vágja ki az elemlapokból a bolt/ mappába. Futtatás:  node bolt_kivagas.js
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
const lap = olvas('bolt_object_sheet.png');
const ELEMEK = {
  cim: [30, 22, 402, 118], pipa: [1128, 545, 90, 72], vissza: [996, 541, 104, 90], vasarlas: [1252, 641, 368, 76],
  sor: [980, 271, 706, 66], sor_valasztott: [385, 200, 556, 64], elonezet: [19, 166, 327, 525], 
  fel: [1713, 173, 44, 38], le: [1713, 495, 44, 38], csuszka: [1718, 222, 34, 167], sav: [1724, 400, 24, 80],
  erme: [1505, 765, 100, 95],
};
for (const [nev, doboz] of Object.entries(ELEMEK)) kivag(lap, nev, doboz);

// Felirat nélküli változat: a feliratos részt soronként a mellette lévő tiszta oszlop színével töltjük ki.
function ures(nev, [x0, y0, w, h], [bal, fent, jobb, lent], oszlop) {
  ment(nev, w, h, (x, y) => {
    const X = x0 + x, Y = y0 + y;
    return lap.pont(X >= bal && X <= jobb && Y >= fent && Y <= lent ? oszlop : X, Y);
  });
}
ures('ful_sarga', [960, 34, 384, 98], [1012, 48, 1312, 122], 1005);
ures('ful_lila', [1355, 34, 352, 98], [1412, 46, 1640, 122], 1405);
ures('kupa_doboz', [466, 41, 209, 92], [566, 56, 658, 118], 562);
ures('erme_doboz', [705, 41, 209, 92], [802, 56, 896, 118], 798);
ures('arcimke', [1018, 650, 204, 70], [1062, 660, 1190, 710], 1058);

// a keret az alsó sávból, az elválasztó vonal és az ablak helye nélkül
ures('keret', [18, 759, 751, 111], [44, 759, 200, 870], 400);

// a kosár ikon: a zöld gombról csak a fehér képpontok
ment('kosar', 80, 68, (x, y) => { const p = lap.pont(1658 + x, 778 + y); return Math.min(p[0], p[1], p[2]) > 170 ? p : [0, 0, 0, 0]; });

// a minták ablakai a listához (a saját keretük nélkül)
const ABLAKOK = {
  csikos: [375, 596], pottyos: [496, 596], csillagos: [615, 596], mehsejtes: [735, 596],
  cikkcakk: [853, 596], terep: [424, 679], langok: [586, 679], villamok: [748, 679],
};
for (const [nev, [x, y]] of Object.entries(ABLAKOK)) kivag(lap, 'ablak_' + nev, [x + 5, y + 5, 101, y > 650 ? 49 : 57]);

// maszk az előnézethez: a labda, az ütő és az asztal kék részei (a háló kimarad)
ment('elonezet_maszk', 327, 525, (x, y) => {
  const [r, g, b, a] = lap.pont(19 + x, 166 + y), halo = y >= 357 && y <= 387;
  return a > 128 && !halo && b > 135 && r < 110 && b - g > (y < 340 ? 15 : 55) ? [255, 255, 255, 255] : [0, 0, 0, 0];
});

// a háttér (fal, padló) az első elemlapról
const regi = olvas('Asztali játékbolt UI elemek.png');
kivag(regi, 'fal', [975, 840, 266, 161]);
kivag(regi, 'padlo', [1259, 845, 262, 153]);
// a fülek ikonjai
kivag(regi, 'ikon_minta', [36, 181, 90, 82]);
// a paletta mögötti lila hátteret a szélektől befelé átlátszóvá tesszük
{
  const [x0, y0, w, h] = [155, 178, 101, 87], kint = new Set(), sor = [];
  const hatter = (x, y) => { const [r, g, b] = regi.pont(x0 + x, y0 + y); return b > r + 25 && b > g + 40; };
  const jelol = (x, y) => { if (x >= 0 && y >= 0 && x < w && y < h && !kint.has(y * w + x) && (hatter(x, y) || x < 8 || y < 6 || x > w - 9 || y > h - 7)) { kint.add(y * w + x); sor.push([x, y]); } };
  for (let x = 0; x < w; x++) { jelol(x, 0); jelol(x, h - 1); }
  for (let y = 0; y < h; y++) { jelol(0, y); jelol(w - 1, y); }
  while (sor.length) { const [x, y] = sor.pop(); jelol(x + 1, y); jelol(x - 1, y); jelol(x, y + 1); jelol(x, y - 1); }
  ment('ikon_szin', w, h, (x, y) => (kint.has(y * w + x) ? [0, 0, 0, 0] : regi.pont(x0 + x, y0 + y)));
}

// ---------- minták textúrái a bolttervből ----------
const terv = olvas('Pingpongos mintabolt – Csíkos dizájn.png');
const MINTAK = {
  csikos: [262, 852, 43, 43], pottyos: [364, 292, 172, 95], csillagos: [596, 292, 172, 95], mehsejtes: [828, 292, 164, 95],
  cikkcakk: [115, 546, 188, 97], terep: [363, 546, 173, 97], langok: [595, 546, 173, 97], villamok: [828, 546, 166, 97],
};
for (const [nev, doboz] of Object.entries(MINTAK)) kivag(terv, 'minta_' + nev, doboz);

console.log('Kész:', fs.readdirSync(ki).length, 'kép a bolt/ mappában.');
