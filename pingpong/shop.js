// Pingpong bolt: mintázatok és színek. A számok a beallitasok.js-ben vannak,
// a képek a bolt/ mappában (a bolt_kivagas.js vágja ki őket a tervekből).
(() => {
  // [azonosító, név, leírás, színek: alap, minta, csillanás]
  const MINTAK = [
    ['csikos',    'Csíkos',     'Klasszikus, sportos mintázat.',  ['#0a6fe0', '#2aa6ff', '#8fd4ff']],
    ['pottyos',   'Pöttyös',    'Vidám, játékos minta.',       ['#0b63c8', '#3aa6ee', '#9bd8ff']],
    ['csillagos', 'Csillagos',  'Csillagokkal díszített dizájn.',            ['#143f9e', '#ffc81f', '#ffe680']],
    ['mehsejtes', 'Méhsejtes',  'Modern, technikai stílus.',     ['#0c55b4', '#2f97e8', '#7cc6ff']],
    ['cikkcakk',  'Cikkcakk',   'Dinamikus, lendületes minta.',      ['#a90f1d', '#e8343b', '#ff8a8f']],
    ['terep',     'Terepminta', 'Katonai stílusú mintázat.',        ['#4c5c1f', '#2e3c13', '#74832f']],
    ['langok',    'Lángok',     'Látványos, tüzes dizájn.',               ['#8e1012', '#ff7410', '#ffd42a']],
    ['villamok',  'Villámok',   'Energetikus, villámos minta.',      ['#0a2c8f', '#2fa8ff', '#d8f6ff']],
    ['sima',      'Sima',       'Az eredeti, egyszínű borítás.',  ['#2f66bd', '#2f66bd', '#8fb8f5']],
  ];
  const SZINEK = [
    ['eredeti', 'Eredeti', 'A mintázat saját színei.', null],
    ['piros',   'Piros',     'Tüzes piros.',       ['#a80f1c', '#ee3b42', '#ff9a9e']],
    ['kek',     'Kék',       'Tengerkék.',         ['#0a4fb0', '#2f9dff', '#a5d8ff']],
    ['zold',    'Zöld',      'Friss zöld.',        ['#156a2c', '#3fc35c', '#a8efb6']],
    ['lila',    'Lila',      'Királyi lila.',      ['#471c92', '#9a5cf5', '#d3b5ff']],
    ['narancs', 'Narancs',   'Meleg narancs.',     ['#b04c08', '#ff9a24', '#ffd28f']],
    ['rozsa',   'Rózsaszín', 'Feltűnő rózsaszín.', ['#9d1a63', '#fa5faa', '#ffbcdd']],
    ['fekete',  'Fekete',    'Elegáns fekete.',    ['#16161b', '#4b4b58', '#9a9aa8']],
  ];
  const keres = (lista, id) => lista.find(e => e[0] === id) || lista[0];

  // ---------- mentett állapot ----------
  const KULCS = 'pingpongBolt';
  let allapot = {};
  try { allapot = JSON.parse(localStorage.getItem(KULCS)) || {}; } catch (e) {}
  if (allapot.kezdoErme !== BEALLITASOK.erme) {          // átírták a kezdő pénzt
    allapot.kezdoErme = allapot.erme = BEALLITASOK.erme;
  }
  allapot.megvan = allapot.megvan || [];
  allapot.minta = allapot.minta || 'sima';
  allapot.szin = allapot.szin || 'eredeti';
  const ment = () => { try { localStorage.setItem(KULCS, JSON.stringify(allapot)); } catch (e) {} };

  let ful = 'minta';
  const valasztott = {
    minta: allapot.minta === 'sima' ? 'csikos' : allapot.minta,
    szin: allapot.szin,
  };
  const megvan = (fajta, id) => ar(fajta, id) === 0 || allapot.megvan.includes(fajta + ':' + id);
  const ar = (fajta, id) => (fajta === 'minta' ? BEALLITASOK.mintaArak : BEALLITASOK.szinArak)[id] || 0;

  // ---------- mintázatok (SVG pattern) ----------
  const NS = 'http://www.w3.org/2000/svg';
  const tar = document.createElementNS(NS, 'svg');
  tar.setAttribute('width', 0);
  tar.setAttribute('height', 0);
  tar.style.cssText = 'position:absolute';
  document.body.appendChild(tar);

  // a tervből kivágott textúrák mérete (bolt/minta_*.png)
  const MERET = {
    csikos: [43, 43], pottyos: [172, 95], csillagos: [172, 95], mehsejtes: [164, 95],
    cikkcakk: [188, 97], terep: [173, 97], langok: [173, 97], villamok: [166, 97],
  };

  // átszínezés: a textúra sötét, közepes és világos részei a választott szín három árnyalatát kapják
  function szuro(szin) {
    const azon = 'bs-' + szin;
    if (!document.getElementById(azon)) {
      const arnyalatok = keres(SZINEK, szin)[3];
      const tabla = i => arnyalatok.map(h => (parseInt(h.substr(1 + 2 * i, 2), 16) / 255).toFixed(3)).join(' ');
      const f = document.createElementNS(NS, 'filter');
      f.id = azon;
      f.setAttribute('color-interpolation-filters', 'sRGB');
      f.innerHTML = '<feColorMatrix type="saturate" values="0"/><feComponentTransfer>' +
        ['R', 'G', 'B'].map((c, i) => `<feFunc${c} type="table" tableValues="${tabla(i)}"/>`).join('') + '</feComponentTransfer>';
      tar.appendChild(f);
    }
    return `url(#${azon})`;
  }

  function mintaUrl(minta, szin, lepték) {
    const azon = `bm-${minta}-${szin}-${String(lepték).replace('.', '_')}`;
    if (!document.getElementById(azon)) {
      const p = document.createElementNS(NS, 'pattern');
      p.id = azon;
      p.setAttribute('patternUnits', 'userSpaceOnUse');
      p.setAttribute('patternTransform', `scale(${lepték})`);
      if (minta === 'sima') {
        p.setAttribute('width', 10);
        p.setAttribute('height', 10);
        p.innerHTML = `<rect width="10" height="10" fill="${(keres(SZINEK, szin)[3] || keres(MINTAK, minta)[3])[1]}"/>`;
      } else {
        // tükrözve ismételjük, hogy ne látsszon a csempék széle (a lángok nem állhatnak fejjel lefelé)
        const [w, h] = MERET[minta], csikos = minta === 'csikos', fuggoleges = !csikos && minta !== 'langok';
        p.setAttribute('width', csikos ? w : 2 * w);
        p.setAttribute('height', fuggoleges ? 2 * h : h);
        const kep = t => `<image href="bolt/minta_${minta}.png" width="${w}" height="${h}" transform="${t}"/>`;
        let tartalom = kep('') + (csikos ? '' : kep(`translate(${2 * w} 0) scale(-1 1)`));   // a csík magától illeszkedik
        if (fuggoleges) tartalom += kep(`translate(0 ${2 * h}) scale(1 -1)`) + kep(`translate(${2 * w} ${2 * h}) scale(-1 -1)`);
        p.innerHTML = szin === 'eredeti' ? tartalom : `<g filter="${szuro(szin)}">${tartalom}</g>`;
      }
      tar.appendChild(p);
    }
    return `url(#${azon})`;
  }

  // ---------- elemek a bolt/ mappából ----------
  const kep = (nev, stilus = '', osztaly = '') => `<img src="bolt/${nev}.png" alt="" class="${osztaly}" style="${stilus}">`;
  const erme = m => kep('erme', `width:${m}px;height:${m}px`);

  // minta a lista sorában, illetve a leírás ablakában
  const minta = (m, sz, w, h) => {
    const keret = `<rect x="1.5" y="1.5" width="${w - 3}" height="${h - 3}" rx="10" fill="none" stroke="#171226" stroke-width="3"/>`;
    if (m === 'sima') return `<svg width="${w}" height="${h}"><rect width="${w}" height="${h}" rx="10" fill="${mintaUrl(m, sz, 1)}"/>${keret}</svg>`;
    const szurve = sz === 'eredeti' ? '' : `filter="${szuro(sz)}"`;
    return `<svg width="${w}" height="${h}"><svg x="2" y="2" width="${w - 4}" height="${h - 4}" viewBox="0 0 101 ${['terep', 'langok', 'villamok'].includes(m) ? 49 : 57}" preserveAspectRatio="none" style="border-radius:10px">
      <image href="bolt/ablak_${m}.png" width="101" height="${['terep', 'langok', 'villamok'].includes(m) ? 49 : 57}" ${szurve}/></svg>${keret}</svg>`;
  };

  // jobb oldali előnézet: az elemlap képe, a kék részein a választott mintával
  function elonezet(m, sz) {
    const reteg = m === 'csikos' && sz === 'eredeti' ? '' : `<mask id="em" maskUnits="userSpaceOnUse" x="0" y="0" width="327" height="525">
        <image href="bolt/elonezet_maszk.png" width="327" height="525"/></mask>
      <rect width="327" height="525" fill="${mintaUrl(m, sz, .5)}" mask="url(#em)"/>`;
    return `<svg width="434" height="662" viewBox="0 0 327 525" preserveAspectRatio="none">
      <image href="bolt/elonezet.png" width="327" height="525"/>${reteg}</svg>`;
  }

  // ---------- a bolt felépítése ----------
  const bolt = document.createElement('div');
  bolt.id = 'bolt';
  bolt.hidden = true;
  bolt.innerHTML = `<div class="fal"></div><div class="padlo"></div><div id="bolt-vaszon">
    <div class="kep cim" role="img" aria-label="Shop"></div>
    <div class="kep szamlalo" style="left:1090px;background-image:url('bolt/kupa_doboz.png')"><span id="bolt-kupa"></span></div>
    <div class="kep szamlalo" style="left:1318px;background-image:url('bolt/erme_doboz.png')"><span id="bolt-erme"></span></div>
    <div class="hely keret" style="left:48px;top:112px;width:1488px;height:690px"></div>
    <div class="hely" style="left:1090px;top:128px" id="bolt-elonezet"></div>
    <button type="button" class="ful" data-ful="minta" style="left:108px">${kep('ikon_minta', 'width:62px')}MINTÁZAT</button>
    <button type="button" class="ful" data-ful="szin" style="left:506px">${kep('ikon_szin', 'width:68px')}SZÍN</button>
    <div class="hely vonal"></div>
    <div class="hely racs" id="bolt-racs"></div>
    <button type="button" class="nyil" data-lepes="-1" style="top:251px;background-image:url('bolt/fel.png')" aria-label="Fel"></button>
    <div class="hely sav"><div class="csuszka" id="bolt-csuszka"></div></div>
    <button type="button" class="nyil" data-lepes="1" style="top:747px;background-image:url('bolt/le.png')" aria-label="Le"></button>
    <div class="hely keret leiras" id="bolt-leiras"></div>
    <button type="button" class="vissza" aria-label="Vissza"></button>
    <button type="button" class="vasarlas" id="bolt-vasarlas"></button>
  </div>`;
  document.body.appendChild(bolt);

  const $ = id => document.getElementById(id);
  const racs = $('bolt-racs'), gomb = $('bolt-vasarlas');

  function rajzol() {
    const lista = ful === 'minta' ? MINTAK : SZINEK;
    const gorgetes = racs.scrollTop;
    racs.innerHTML = lista.map(([id, nev, leiras]) => {
      const ablak = ful === 'minta' ? minta(id, valasztott.szin, 224, 48) : minta(valasztott.minta, id, 224, 48);
      const aktiv = valasztott[ful] === id;
      const also = megvan(ful, id) ? `<small>${allapot[ful] === id ? 'Használod' : 'Megvan'}</small>` : erme(36) + ar(ful, id);
      return `<button type="button" class="sor${aktiv ? ' valasztott' : ''}" data-id="${id}">
        ${ablak}<span class="nev">${nev}</span><span class="rovid">${leiras}</span><span class="ar">${also}</span>
        ${aktiv ? kep('pipa', '', 'pipa') : ''}</button>`;
    }).join('');
    racs.scrollTop = gorgetes;

    for (const f of bolt.querySelectorAll('.ful')) f.classList.toggle('aktiv', f.dataset.ful === ful);
    $('bolt-elonezet').innerHTML = elonezet(valasztott.minta, valasztott.szin);

    const id = valasztott[ful], [, nev, leiras] = keres(lista, id);
    $('bolt-leiras').innerHTML = `${minta(valasztott.minta, valasztott.szin, 132, 90)}<div><b>${nev}</b><span>${leiras}</span></div>`;

    const kell = ar(ful, id);
    gomb.disabled = false;
    if (!megvan(ful, id)) {
      if (allapot.erme >= kell) gomb.innerHTML = `${kep('kosar', 'width:62px')}VÁSÁRLÁS ${erme(50)}${kell}`;
      else { gomb.disabled = true; gomb.innerHTML = `KEVÉS ÉRME ${erme(46)}${kell}`; }
    } else if (allapot[ful] !== id) gomb.innerHTML = 'HASZNÁLOM';
    else { gomb.disabled = true; gomb.innerHTML = 'HASZNÁLATBAN'; }

    szamok();
    csuszka();
  }

  function csuszka() {
    const teljes = racs.scrollHeight || 1, latszik = Math.min(1, racs.clientHeight / teljes);
    $('bolt-csuszka').style.height = 443 * latszik + 'px';
    $('bolt-csuszka').style.top = 443 * racs.scrollTop / teljes + 'px';
  }

  // a kupa és az érme a boltban és a játék képernyőjén is
  function szamok() {
    $('bolt-kupa').textContent = BEALLITASOK.kupa;
    $('bolt-erme').textContent = allapot.erme;
    $('kupa-szam').textContent = BEALLITASOK.kupa;
    $('erme-szam').textContent = allapot.erme;
  }

  // a használatban lévő minta rákerül a játék asztalára, ütőjére és labdájára
  function jatekraTesz() {
    const eredeti = allapot.minta === 'sima' && allapot.szin === 'eredeti';
    for (const [id, lepték] of [['asztal-minta', 1], ['uto-minta', .8]]) {
      $(id).style.display = eredeti ? 'none' : '';
      if (!eredeti) for (const e of $(id).querySelectorAll('[data-minta]')) e.style.fill = mintaUrl(allapot.minta, allapot.szin, lepték);
    }
    $('labda').style.fill = eredeti ? '' : mintaUrl(allapot.minta, allapot.szin, .3);
  }

  racs.addEventListener('click', e => {
    const k = e.target.closest('.sor');
    if (!k) return;
    valasztott[ful] = k.dataset.id;
    rajzol();
  });
  racs.addEventListener('scroll', csuszka);

  bolt.addEventListener('click', e => {
    const f = e.target.closest('.ful'), n = e.target.closest('.nyil');
    if (f) { ful = f.dataset.ful; racs.scrollTop = 0; rajzol(); }
    if (n) racs.scrollBy(0, 132 * n.dataset.lepes);
    if (e.target.closest('.vissza')) bezar();
  });

  gomb.onclick = () => {
    const id = valasztott[ful];
    if (!megvan(ful, id)) {
      if (allapot.erme < ar(ful, id)) return;
      allapot.erme -= ar(ful, id);
      allapot.megvan.push(ful + ':' + id);
    }
    allapot[ful] = id;                // amit megveszel, rögtön használatba is kerül
    ment();
    jatekraTesz();
    rajzol();
  };

  function meretez() {
    const k = Math.min(innerWidth / 1584, innerHeight / 993);
    $('bolt-vaszon').style.transform = `translate(-50%,-50%) scale(${k})`;
  }
  function nyit() {
    window.boltNyitva = true;         // a játék addig megáll
    bolt.hidden = false;
    meretez();
    rajzol();
  }
  function bezar() {
    window.boltNyitva = false;
    bolt.hidden = true;
  }

  $('shop').onclick = nyit;
  // fejlesztői gomb: csak a pénz áll vissza, a megvett dolgok megmaradnak
  $('penz-vissza').onclick = () => {
    allapot.erme = BEALLITASOK.erme;
    ment();
    szamok();
  };
  addEventListener('resize', meretez);
  addEventListener('keydown', e => { if (e.key === 'Escape' && !bolt.hidden) bezar(); });

  ment();
  szamok();
  jatekraTesz();
  if (location.hash === '#shop') nyit();
})();
