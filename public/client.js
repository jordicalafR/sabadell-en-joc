// El client només envia accions i dibuixa (i anima) l'estat que li envia el servidor.
const socket = io();
const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const QUIET = matchMedia('(prefers-reduced-motion: reduce)').matches;
const pausa = (ms) => new Promise((r) => setTimeout(r, QUIET ? 0 : ms));
const icona = (nom, cls = 'icona') => `<svg class="${cls}" aria-hidden="true"><use href="#i-${nom}"/></svg>`;
const N = 40;
const NIVELL_HOTEL = 5;
const COLORS_CLARS = ['#FEF200', '#8FD3F5']; // capçaleres on cal text fosc

// Il·lustració de Sabadell: Torre de l'Aigua, xemeneies dels vapors, campanar de Sant Fèlix i cases modernistes.
const SKYLINE = `<svg class="skyline" viewBox="0 0 400 120" preserveAspectRatio="xMidYMax meet" aria-hidden="true">
  <circle class="sol" cx="332" cy="40" r="15"/>
  <g class="nuvol"><ellipse cx="40" cy="24" rx="18" ry="6"/><ellipse cx="52" cy="19" rx="11" ry="7"/></g>
  <g class="nuvol n2"><ellipse cx="0" cy="14" rx="15" ry="5"/><ellipse cx="9" cy="10" rx="9" ry="6"/></g>
  <path class="fons" d="M0 120V84h20V74h16v46zM96 120V66h24v54zM176 120V80h14v40zM226 120V74h14v-8h14v54zM296 120V64h20v56zM318 120V84h26v36zM350 120V72h18v-6h14v54zM384 120V80h16v40z"/>
  <g class="fum"><circle cx="153" cy="34" r="4"/><circle cx="153" cy="34" r="4"/><circle cx="153" cy="34" r="4"/></g>
  <g class="fum"><circle cx="267" cy="44" r="3.5"/><circle cx="267" cy="44" r="3.5"/><circle cx="267" cy="44" r="3.5"/></g>
  <g class="davant">
    <path d="M62 120l4-62h12l4 62z"/>
    <path d="M52 58h40V38a6 6 0 0 0-6-6H58a6 6 0 0 0-6 6z"/>
    <path d="M56 32q16-20 32 0z"/><rect x="70" y="10" width="4" height="8" rx="2"/>
    <path d="M148 120l3-82h4l3 82z"/><rect x="146" y="36" width="14" height="5" rx="1.5"/>
    <path d="M114 120V96l14-10v10l14-10v10l14-10v10l14-10v34z"/>
    <path d="M262 120l3-72h4l3 72z"/><rect x="260" y="46" width="14" height="4" rx="1.5"/>
    <path d="M196 120V56h18v64z"/><path d="M193 57l12-24 12 24z"/><rect x="203.5" y="24" width="3" height="10" rx="1"/>
    <path d="M0 120V98q11-12 22 0v22zM22 120V92h9l6-7 6 7h9v28zM90 120V92q12-12 24 0v28zM216 120V94h26v26zM242 120V88q12-12 24 0v32zM278 120V86h8l8-8 8 8h8v34zM312 120V98q13-11 26 0v22zM338 120V90h28v30zM366 120V100q17-12 34 0v20z"/>
    <rect y="116" width="400" height="4"/>
  </g>
  <rect class="finestra" x="60" y="42" width="5" height="6" rx="1"/><rect class="finestra parpelleja" x="69.5" y="42" width="5" height="6" rx="1"/><rect class="finestra" x="79" y="42" width="5" height="6" rx="1"/>
  <path class="finestra" d="M201.5 72v-5a3.5 3.5 0 0 1 7 0v5z"/>
  <rect class="finestra" x="122" y="104" width="6" height="5" rx="1"/><rect class="finestra parpelleja" x="136" y="104" width="6" height="5" rx="1"/><rect class="finestra" x="150" y="104" width="6" height="5" rx="1"/>
  <path class="finestra" d="M96 108v-6a3 3 0 0 1 6 0v6zM104 108v-6a3 3 0 0 1 6 0v6zM28 106h5v6h-5zM38 106h5v6h-5zM248 104v-6a3 3 0 0 1 6 0v6zM256 104v-6a3 3 0 0 1 6 0v6zM284 98h6v6h-6zM296 98h6v6h-6zM344 100h6v6h-6zM354 100h6v6h-6z"/>
  <rect class="finestra parpelleja" x="222" y="102" width="5" height="6" rx="1"/><rect class="finestra" x="231" y="102" width="5" height="6" rx="1"/>
</svg>`;

let jo = null;
let estat = null;
let rebutA = 0;
let figura = null;
let taulerFet = false;
const caselles = [];
const fitxes = {}; // id jugador -> element
const mostrat = {}; // id jugador -> posició on es veu la fitxa
let dinersVistos = {};
let escripturaOferta = null;
let eraElMeuTorn = false;
let finalVist = false;
let potVist = 0;

// ---------- Utilitats ----------
function avis(text) {
  const a = $('avis');
  a.textContent = text;
  a.hidden = false;
  a.style.animation = 'none';
  void a.offsetWidth;
  a.style.animation = '';
  clearTimeout(a.timer);
  a.timer = setTimeout(() => (a.hidden = true), 3200);
}

function nomCurt(c) {
  return c.nom.replace(/^Estació Sabadell /, '').replace(/^(Carrer|Avinguda|Plaça|Passeig|Ronda)( de l'| de la| del| de) /, '');
}

const edificisHTML = (n) =>
  n === NIVELL_HOTEL ? icona('hotel', 'hotel') : Array.from({ length: n }, () => icona('casa', 'casa')).join('');

const xip = (j, extra = '') => `<span class="xip ${extra}" style="--c:${j.color}">${j.figura}</span>`;

function lloguerActual(e, idx) {
  const c = e.tauler[idx];
  const p = e.props[idx];
  if (c.tipus === 'estacio') {
    const n = Object.entries(e.props).filter(([i, x]) => x.owner === p.owner && e.tauler[i].tipus === 'estacio').length;
    return c.lloguers[n - 1];
  }
  return c.lloguers[p.nivell];
}

// ---------- Pantalla d'inici ----------
$('hero-skyline').innerHTML = SKYLINE;
const params = new URLSearchParams(location.search);
if (params.get('codi')) $('codi').value = params.get('codi').toUpperCase().slice(0, 4);

fetch('/figures')
  .then((r) => r.json())
  .then((figs) => {
    $('figures').innerHTML = figs
      .map((f, k) => `<button type="button" class="figura" style="--k:${k}" aria-pressed="false" aria-label="Figura ${f}">${f}</button>`)
      .join('');
  });

$('figures').addEventListener('click', (e) => {
  const b = e.target.closest('.figura');
  if (!b) return;
  figura = b.textContent;
  for (const x of $('figures').children) x.setAttribute('aria-pressed', x === b);
});

function dadesJugador() {
  const nom = $('nom').value.trim();
  if (!nom) return avis('Escriu el teu nom'), $('nom').focus(), null;
  if (!figura) return avis('Tria una figura'), null;
  return { nom, figura };
}

$('b-crear').addEventListener('click', () => {
  const d = dadesJugador();
  if (d) socket.emit('crear', d);
});
$('form-unir').addEventListener('submit', (e) => {
  e.preventDefault();
  const d = dadesJugador();
  if (d) socket.emit('unir', { ...d, codi: $('codi').value });
});
$('b-sortir').addEventListener('click', () => {
  localStorage.removeItem('sessio');
  location.href = location.pathname;
});

// ---------- Connexió ----------
socket.on('connect', () => {
  const s = JSON.parse(localStorage.getItem('sessio') || 'null');
  if (s) socket.emit('reconnectar', s);
});

socket.on('jo', (d) => {
  jo = d.id;
  localStorage.setItem('sessio', JSON.stringify({ codi: d.codi, token: d.token }));
  $('inici').hidden = true;
  $('joc').hidden = false;
  $('b-sortir').hidden = false;
});

socket.on('sessio-caducada', () => {
  localStorage.removeItem('sessio');
  jo = null;
  $('inici').hidden = false;
  $('joc').hidden = true;
  $('b-sortir').hidden = true;
});

socket.on('avis', avis);

// Els estats es processen en ordre perquè les animacions no es trepitgin.
const cua = [];
let processant = false;
socket.on('estat', (e) => {
  cua.push(e);
  if (!processant) processar();
});
async function processar() {
  processant = true;
  while (cua.length) {
    const e = cua.shift();
    try {
      await aplicar(e, cua.length === 0);
    } catch (err) {
      console.error(err);
    }
  }
  processant = false;
}

for (const accio of ['comencar', 'tirar', 'comprar', 'passar', 'nova']) {
  $(`b-${accio}`).addEventListener('click', () => {
    if (accio === 'tirar') $('b-tirar').disabled = true;
    socket.emit(accio);
  });
}
$('meves').addEventListener('click', (e) => {
  const b = e.target.closest('button[data-idx]');
  if (b) socket.emit('construir', b.dataset.idx);
});

// ---------- Tauler ----------
// 11x11: la Sortida a baix a la dreta i es gira en sentit horari.
function posicio(i) {
  if (i <= 10) return [11, 11 - i];
  if (i <= 20) return [21 - i, 1];
  if (i <= 30) return [1, i - 19];
  return [i - 29, 11];
}
function costat(i) {
  if (i % 10 === 0) return 'cantonada';
  if (i < 10) return 'baix';
  if (i < 20) return 'esq';
  if (i < 30) return 'dalt';
  return 'dreta';
}
const ICONA_TIPUS = { sortida: 'sortida', sort: 'sort', impost: 'impost', preso: 'preso', parking: 'parking', anarPreso: 'policia', estacio: 'tren' };

const PIPS = { 1: [5], 2: [3, 7], 3: [3, 5, 7], 4: [1, 3, 7, 9], 5: [1, 3, 5, 7, 9], 6: [1, 3, 4, 6, 7, 9] };
const cara = (n) =>
  `<div class="cara c${n}">${PIPS[n].map((p) => `<i class="pip" style="grid-area:${Math.ceil(p / 3)}/${((p - 1) % 3) + 1}"></i>`).join('')}</div>`;
const DAU = `<div class="dau"><div class="cub">${[1, 2, 3, 4, 5, 6].map(cara).join('')}</div></div>`;
const ROT = { 1: [0, 0], 2: [-90, 0], 3: [0, -90], 4: [0, 90], 5: [90, 0], 6: [0, 180] };
let voltes = 0;

function construirTauler(e) {
  const t = $('tauler');
  t.innerHTML = `<div id="centre">
      <div class="centre-logo">Sabadell <span>en Joc</span></div>
      <div id="centre-info"></div>
      <div id="daus" hidden>${DAU}${DAU}</div>
      <div class="centre-skyline">${SKYLINE}</div>
    </div><div id="fitxes"></div>`;
  e.tauler.forEach((c, i) => {
    const el = document.createElement('button');
    const [fila, col] = posicio(i);
    el.className = `casella ${costat(i)} t-${c.tipus}`;
    el.style.gridArea = `${fila} / ${col}`;
    if (c.color) el.style.setProperty('--grup', c.color);
    el.setAttribute('aria-label', c.nom);
    const nom = c.tipus === 'propietat' || c.tipus === 'estacio' ? nomCurt(c) : c.nom;
    const peu = c.preu ? `${c.preu} €` : c.tipus === 'impost' ? `${c.valor} €` : c.tipus === 'sortida' ? '+200 €' : '';
    el.innerHTML = `${c.color ? '<div class="franja"><span class="edificis"></span></div>' : ''}
      <div class="cos">${ICONA_TIPUS[c.tipus] ? icona(ICONA_TIPUS[c.tipus]) : ''}
        <span class="nom ${Math.max(...nom.split(/[\s-]/).map((p) => p.length)) > 7 ? 'nom-llarg' : ''}">${esc(nom)}</span>
        ${peu ? `<span class="preu">${peu}</span>` : ''}
        ${c.tipus === 'parking' ? '<span class="pot">0 €</span>' : ''}
      </div>`;
    el.addEventListener('click', () => obrirInfo(i));
    t.append(el);
    caselles[i] = el;
  });
  $('centre').addEventListener('click', (ev) => {
    if (ev.target.closest('#b-compartir')) compartir();
  });
  new ResizeObserver(() => {
    if (estat) estat.jugadors.forEach((j, k) => posarFitxa(j, k, mostrat[j.id] ?? j.pos));
  }).observe(t);
  taulerFet = true;
}

function actualitzarCaselles(e) {
  e.tauler.forEach((c, i) => {
    const el = caselles[i];
    const p = e.props[i];
    const amo = p && e.jugadors.find((j) => j.id === p.owner);
    el.classList.toggle('propia', !!amo);
    if (amo) el.style.setProperty('--amo', amo.color);
    const ed = el.querySelector('.edificis');
    if (ed) {
      const nivell = p ? p.nivell : 0;
      if (ed.dataset.n !== String(nivell)) {
        ed.dataset.n = nivell;
        ed.innerHTML = edificisHTML(nivell);
      }
    }
  });
  const pot = caselles.find((c) => c.classList.contains('t-parking'))?.querySelector('.pot');
  if (pot) {
    pot.textContent = `${e.pot} €`;
    if (e.pot !== potVist) {
      pot.classList.remove('puja');
      void pot.offsetWidth;
      pot.classList.add('puja');
      potVist = e.pot;
    }
  }
}

// ---------- Fitxes ----------
const OFFS = [[-1, -1], [1, -1], [-1, 1], [1, 1], [0, -1.5], [0, 1.5], [-1.5, 0], [1.5, 0]];
function posarFitxa(j, k, pos) {
  const el = fitxes[j.id];
  const c = caselles[pos];
  if (!el || !c) return;
  const t = $('tauler');
  const x = ((c.offsetLeft + c.offsetWidth / 2) / t.clientWidth) * 100 + OFFS[k % 8][0] * 1.3;
  const y = ((c.offsetTop + c.offsetHeight / 2) / t.clientHeight) * 100 + OFFS[k % 8][1] * 1.3;
  el.style.left = `${x}%`;
  el.style.top = `${y}%`;
}

function reanimar(el, cls) {
  el.classList.remove(cls);
  void el.offsetWidth;
  el.classList.add(cls);
}

async function moureFitxes(e, animar, novaTirada) {
  const actiu = e.fase === 'jugant' ? e.jugadors[e.torn] : null;
  await Promise.all(
    e.jugadors.map(async (j, k) => {
      let el = fitxes[j.id];
      if (!el) {
        el = document.createElement('div');
        el.className = 'fitxa';
        el.innerHTML = `<div class="bola">${j.figura}</div>`;
        el.style.setProperty('--c', j.color);
        $('fitxes').append(el);
        fitxes[j.id] = el;
        mostrat[j.id] = j.pos;
        posarFitxa(j, k, j.pos);
      }
      el.classList.toggle('fallit', j.fallit);
      el.classList.toggle('presoner', j.preso > 0);
      el.classList.toggle('actiu', actiu?.id === j.id);
      const des = mostrat[j.id];
      if (des === j.pos) return;
      mostrat[j.id] = j.pos;
      let passos = (j.pos - des + N) % N;
      if (novaTirada && animar && j.id === e.tirador) passos = e.ultimDau[0] + e.ultimDau[1];
      else if (!animar || passos > 12) passos = 0;
      let pos = des;
      for (let s = 0; s < passos; s++) {
        pos = (pos + 1) % N;
        posarFitxa(j, k, pos);
        reanimar(el, 'salta');
        await pausa(185);
      }
      if (pos !== j.pos) {
        // Moviment per carta o presó: la fitxa desapareix i reapareix.
        if (animar) {
          reanimar(el, 'teleport');
          await pausa(260);
        }
        posarFitxa(j, k, j.pos);
        if (animar) await pausa(300);
      }
      if (animar) reanimar(caselles[j.pos], 'aterra');
    }),
  );
}

// ---------- Daus ----------
function posarDaus(d, animar) {
  if (!d) return;
  if (animar) voltes += 2;
  document.querySelectorAll('#daus .cub').forEach((cub, k) => {
    const [x, y] = ROT[d[k]];
    cub.style.transition = animar ? '' : 'none';
    cub.style.transform = `rotateX(${x + voltes * 360 * (k ? -1 : 1)}deg) rotateY(${y + voltes * 360}deg)`;
  });
}
async function tirarDaus(d) {
  const daus = $('daus');
  reanimar(daus, 'saltant');
  posarDaus(d, true);
  await pausa(1150);
}

// ---------- Centre ----------
function renderCentre(e) {
  const actiu = e.jugadors[e.torn];
  const elMeuTorn = e.fase === 'jugant' && actiu?.id === jo;
  let html = '';
  if (e.fase === 'sala') {
    html = `<p class="petit">Codi de la partida</p>
      <div class="codi-fitxes">${[...e.codi].map((l, k) => `<span style="--k:${k}">${l}</span>`).join('')}</div>
      <button id="b-compartir" class="btn btn-or btn-petit">${icona('compartir', 'ic-b')} Convida-hi amics</button>
      <div class="esperant">${e.jugadors.map((j) => xip(j)).join('')}</div>
      <p class="petit">${e.amfitrio === jo ? (e.jugadors.length < 2 ? 'Esperant que entri algú més…' : 'Quan hi siguin tots, prem «Començar»') : "Esperant que l'amfitrió comenci…"}</p>`;
  } else if (e.fase === 'final') {
    html = `${icona('trofeu', 'trofeu')}<p class="centre-tit">Guanya ${esc(e.guanyador)}!</p>`;
  } else if (actiu) {
    html = `<span class="torn-xip" style="--c:${actiu.color}">${actiu.figura}</span>
      <p class="centre-tit">${elMeuTorn ? 'És el teu torn!' : `Torn de ${esc(actiu.nom)}`}</p>
      <span class="xip-pot">${icona('parking', '')} Pot: ${e.pot} €</span>`;
  }
  $('centre-info').innerHTML = html;
  $('daus').hidden = e.fase !== 'jugant' || !e.ultimDau;
  document.querySelectorAll('#b-compartir svg').forEach((s) => Object.assign(s.style, { width: '1em', height: '1em', verticalAlign: '-2px' }));
}

async function compartir() {
  const url = `${location.origin}${location.pathname}?codi=${estat.codi}`;
  if (navigator.share) {
    try {
      await navigator.share({ title: 'Sabadell en Joc', text: `Uneix-te a la meva partida! Codi: ${estat.codi}`, url });
    } catch {}
  } else {
    await navigator.clipboard.writeText(url);
    avis('Enllaç copiat! Envia-l als teus amics');
  }
}

// ---------- Panell ----------
function renderAccions(e) {
  const meu = e.jugadors.find((j) => j.id === jo);
  const actiu = e.jugadors[e.torn];
  const elMeuTorn = e.fase === 'jugant' && actiu?.id === jo;
  const casella = meu && e.tauler[meu.pos];
  const enVenda = elMeuTorn && e.haTirat && (casella.tipus === 'propietat' || casella.tipus === 'estacio') && !e.props[meu.pos];
  $('b-comencar').hidden = !(e.fase === 'sala' && e.amfitrio === jo);
  $('b-comencar').disabled = e.jugadors.filter((j) => j.connectat).length < 2;
  $('b-tirar').hidden = !(elMeuTorn && !e.haTirat);
  $('b-tirar').disabled = false;
  $('b-comprar').hidden = !enVenda;
  if (enVenda) {
    $('b-comprar').textContent = `Comprar (${casella.preu} €)`;
    $('b-comprar').disabled = meu.diners < casella.preu;
  }
  $('b-passar').hidden = !(elMeuTorn && e.haTirat);
  $('b-nova').hidden = e.fase !== 'final';
  const capBoto = [...$('accions').querySelectorAll('.btn')].every((b) => b.hidden);
  $('espera').hidden = !capBoto;
  if (capBoto) {
    $('espera').innerHTML =
      e.fase === 'sala'
        ? `<span class="punts-espera">Esperant que comenci la partida</span>`
        : e.fase === 'jugant' && actiu
          ? `${actiu.figura} <span class="punts-espera">Juga ${esc(actiu.nom)}</span>`
          : '';
  }
}

function animarDiners(el, de, a) {
  if (de === a || QUIET) return void (el.textContent = `${a} €`);
  const t0 = performance.now();
  const pas = (t) => {
    const k = Math.min(1, (t - t0) / 800);
    el.textContent = `${Math.round(de + (a - de) * (1 - Math.pow(1 - k, 3)))} €`;
    if (k < 1) requestAnimationFrame(pas);
  };
  requestAnimationFrame(pas);
}

function renderJugadors(e) {
  const actiu = e.fase === 'jugant' ? e.jugadors[e.torn] : null;
  $('jugadors').innerHTML = e.jugadors
    .map((j) => {
      const etiq = [
        j.preso > 0 && `<span class="etiq presó">🔒 presó · ${j.preso}</span>`,
        j.fallit && '<span class="etiq">fallida</span>',
        !j.connectat && '<span class="etiq">desconnectat</span>',
        j.id === e.amfitrio && e.fase === 'sala' && '<span class="etiq">amfitrió</span>',
      ].filter(Boolean);
      const marques = Object.entries(e.props)
        .filter(([, p]) => p.owner === j.id)
        .map(([i]) => `<i style="--g:${e.tauler[i].color || '#334155'}"></i>`)
        .join('');
      return `<li class="jugador ${actiu?.id === j.id ? 'actiu' : ''} ${j.fallit ? 'fallit' : ''}" style="--c:${j.color}" data-id="${j.id}">
        ${xip(j)}
        <div class="info-j">
          <div class="nom-j">${esc(j.nom)}${j.id === jo ? ' <small>(tu)</small>' : ''} ${etiq.join(' ')}</div>
          <div class="marques">${marques}</div>
        </div>
        <span class="diners">${dinersVistos[j.id] ?? j.diners} €</span>
      </li>`;
    })
    .join('');
  for (const j of e.jugadors) {
    const fila = $('jugadors').querySelector(`[data-id="${j.id}"] .diners`);
    const abans = dinersVistos[j.id];
    animarDiners(fila, abans ?? j.diners, j.diners);
    if (abans != null && abans !== j.diners) {
      const d = j.diners - abans;
      fila.insertAdjacentHTML('beforeend', `<span class="delta ${d > 0 ? 'mes' : 'menys'}">${d > 0 ? '+' : ''}${d} €</span>`);
    }
    dinersVistos[j.id] = j.diners;
  }
}

function renderMeves(e) {
  const meu = e.jugadors.find((j) => j.id === jo);
  const actiu = e.jugadors[e.torn];
  const elMeuTorn = e.fase === 'jugant' && actiu?.id === jo;
  const grupComplet = (grup) => e.tauler.every((c, i) => c.grup !== grup || e.props[i]?.owner === jo);
  const grups = new Map();
  e.tauler.forEach((c, i) => {
    if (e.props[i]?.owner !== jo) return;
    const clau = c.tipus === 'estacio' ? 'estacio' : c.grup;
    if (!grups.has(clau)) grups.set(clau, []);
    grups.get(clau).push(i);
  });
  if (!grups.size) return void ($('meves').innerHTML = '<p class="buit">Encara no tens cap propietat. Compra carrers quan hi caiguis!</p>');
  $('meves').innerHTML = [...grups.entries()]
    .map(([clau, idxs]) => {
      const color = clau === 'estacio' ? '#334155' : e.tauler[idxs[0]].color;
      const complet = clau !== 'estacio' && grupComplet(clau);
      const files = idxs
        .map((i) => {
          const c = e.tauler[i];
          const p = e.props[i];
          let boto = '';
          if (c.tipus === 'propietat' && p.nivell < NIVELL_HOTEL) {
            const pot = elMeuTorn && complet && meu.diners >= c.preuCasa;
            boto = complet
              ? `<button class="btn btn-verd btn-petit" data-idx="${i}" ${pot ? '' : 'disabled'}>+ ${p.nivell === 4 ? 'Hotel' : 'Casa'} · ${c.preuCasa} €</button>`
              : '<small>Et falten carrers d\'aquest color</small>';
          }
          return `<div class="prop">
            <span class="prop-nom">${c.tipus === 'estacio' ? '🚆 ' : ''}${esc(c.nom)}</span>
            <span class="edificis-llista">${edificisHTML(p.nivell)}</span>
            <small>lloguer ${lloguerActual(e, i)} €</small>${boto}
          </div>`;
        })
        .join('');
      return `<div class="grup" style="--grup:${color}"><div class="grup-cap"></div>${files}</div>`;
    })
    .join('');
}

let darrerLog = null;
function renderLog(e) {
  const idx = darrerLog == null ? e.log.length - 1 : e.log.lastIndexOf(darrerLog);
  const nous = idx >= 0 ? e.log.length - 1 - idx : e.log.length;
  darrerLog = e.log[e.log.length - 1] ?? null;
  $('log').innerHTML = e.log
    .slice(-20)
    .reverse()
    .map((l, k) => `<li class="${k < nous ? 'nou' : ''}" style="animation-delay:${k * 60}ms">${esc(l)}</li>`)
    .join('');
}

function renderBarra(e) {
  $('pill-codi').hidden = !e.codi;
  $('pill-codi').textContent = `Sala ${e.codi}`;
}

// ---------- Fulls: escriptures i informació ----------
function tancarFull() {
  $('full').hidden = true;
}
$('full').addEventListener('click', (ev) => {
  if (ev.target === $('full') || ev.target.closest('[data-tancar]')) tancarFull();
  if (ev.target.closest('[data-comprar]')) {
    socket.emit('comprar');
    tancarFull();
  }
});
document.addEventListener('keydown', (ev) => {
  if (ev.key === 'Escape') tancarFull();
});

const DESCRIPCIONS = {
  sortida: 'Cada cop que hi passes cobres 200 €.',
  sort: 'Agafa una carta de Sort. Pot ser molt bona… o no!',
  impost: (c) => `Paga ${c.valor} €. Van a parar al pot del Parking.`,
  preso: "Si t'hi envien, t'hi quedes 3 torns. Si només hi caus, estàs de visita.",
  parking: (c, e) => `Qui hi caigui s'emporta tot el pot: ara hi ha ${e.pot} €.`,
  anarPreso: 'Directe a la presó durant 3 torns, sense passar per la Sortida.',
};

function obrirInfo(i, oferta = false) {
  const e = estat;
  const c = e.tauler[i];
  const p = e.props[i];
  const amo = p && e.jugadors.find((j) => j.id === p.owner);
  const meu = e.jugadors.find((j) => j.id === jo);
  const color = c.color || (c.tipus === 'estacio' ? '#334155' : '#1d3557');
  let cos;
  if (c.tipus === 'propietat' || c.tipus === 'estacio') {
    const files =
      c.tipus === 'estacio'
        ? c.lloguers.map((v, k) => `<tr><td>Amb ${k + 1} estaci${k ? 'ons' : 'ó'}</td><td>${v} €</td></tr>`).join('')
        : c.lloguers
            .map(
              (v, k) =>
                `<tr class="${p && p.nivell === k ? 'actual' : ''}"><td>${k === 0 ? 'Solar' : k === NIVELL_HOTEL ? `Amb ${icona('hotel', 'hotel')} hotel` : `Amb ${edificisHTML(k)}`}</td><td>${v} €</td></tr>`,
            )
            .join('');
    cos = `<table>${files}</table>
      <p class="extra">Preu ${c.preu} €${c.preuCasa ? ` · Cada casa ${c.preuCasa} €` : ''}</p>
      ${amo ? `<p class="amo">${xip(amo)} Propietat de ${esc(amo.nom)}</p>` : ''}`;
  } else {
    const d = DESCRIPCIONS[c.tipus];
    cos = `<p class="descr">${esc(typeof d === 'function' ? d(c, e) : d)}</p>`;
  }
  const peu = oferta
    ? `<button class="btn btn-blau" data-tancar>Ara no</button><button class="btn btn-verd" data-comprar ${meu.diners < c.preu ? 'disabled' : ''}>Comprar per ${c.preu} €</button>`
    : '<button class="btn btn-blau" data-tancar>Tancar</button>';
  $('full').innerHTML = `<div class="escriptura" role="dialog" aria-label="${esc(c.nom)}">
      <div class="cap ${COLORS_CLARS.includes(c.color) ? 'clar' : ''}" style="--grup:${color}">
        ${ICONA_TIPUS[c.tipus] ? icona(ICONA_TIPUS[c.tipus], '') : ''}
        <small>${c.tipus === 'propietat' ? 'Títol de propietat' : c.tipus === 'estacio' ? 'Estació de tren' : 'Casella especial'}</small>
        <h3>${esc(c.nom)}</h3>
      </div>
      <div class="cos-e">${cos}</div>
      <div class="peu">${peu}</div>
    </div>`;
  $('full').hidden = false;
  $('full').querySelector('.btn:last-child')?.focus();
}

// ---------- Carta de Sort ----------
function iconaCarta(t) {
  if (/presó/i.test(t)) return 'preso';
  if (/cobr|herència|aniversari/i.test(t)) return 'diners';
  if (/paga|multa|factura|despeses|matrícula|reparacions/i.test(t)) return 'impost';
  return 'pin';
}
function mostrarCarta(e) {
  const qui = e.jugadors.find((j) => j.id === e.tirador);
  const capa = $('capa-carta');
  capa.innerHTML = `<div class="carta" role="dialog" aria-label="Carta de Sort">
      <div class="dors">?</div>
      <div class="davant">
        <span class="tipus-c">SORT</span>
        <span class="icona-c">${icona(iconaCarta(e.ultimaCarta), '')}</span>
        <p class="text-c">${esc(e.ultimaCarta)}</p>
        ${qui ? `<span class="per-c">per a ${qui.figura} ${esc(qui.nom)}</span>` : ''}
      </div>
    </div>`;
  capa.hidden = false;
  return new Promise((resol) => {
    const tancar = async () => {
      capa.removeEventListener('click', tancar);
      clearTimeout(temps);
      capa.querySelector('.carta').classList.add('marxa');
      await pausa(380);
      capa.hidden = true;
      resol();
    };
    const temps = setTimeout(tancar, 5000);
    capa.addEventListener('click', tancar);
  });
}

// ---------- Final ----------
function mostrarFinal(e) {
  const ranking = [...e.jugadors].sort((a, b) => a.fallit - b.fallit || b.diners - a.diners);
  $('capa-final').innerHTML = `<div class="final" role="dialog" aria-label="Final de la partida">
      ${icona('trofeu', 'trofeu')}
      <h2>${esc(e.guanyador || 'Fi de la partida')}</h2>
      <p>${e.guanyador ? 'guanya la partida!' : ''}</p>
      <ol class="podi">${ranking
        .map((j, k) => `<li style="--k:${k}"><span class="pos">${k + 1}</span>${xip(j)} ${esc(j.nom)}<span class="d">${j.fallit ? 'fallida' : `${j.diners} €`}</span></li>`)
        .join('')}</ol>
      <button class="btn btn-or btn-gran" data-nova>Nova partida</button>
      <button class="btn btn-fantasma btn-petit" data-veure style="color:var(--tinta)">Veure el tauler</button>
    </div>`;
  $('capa-final').hidden = false;
  if (!QUIET) {
    const colors = ['#e4572e', '#f2b134', '#22977a', '#3a86ff', '#ff006e', '#8ac926'];
    for (let k = 0; k < 90; k++) {
      const c = document.createElement('i');
      c.className = 'confeti';
      c.style.left = `${Math.random() * 100}vw`;
      c.style.background = colors[k % colors.length];
      c.style.animationDuration = `${2.5 + Math.random() * 2.5}s`;
      c.style.animationDelay = `${Math.random() * 1.2}s`;
      document.body.append(c);
      setTimeout(() => c.remove(), 6000);
    }
  }
}
$('capa-final').addEventListener('click', (ev) => {
  if (ev.target.closest('[data-nova]')) socket.emit('nova');
  if (ev.target.closest('[data-veure]')) $('capa-final').hidden = true;
});

function bannerTorn() {
  const b = document.createElement('div');
  b.className = 'banner';
  b.textContent = 'És el teu torn!';
  document.body.append(b);
  setTimeout(() => b.remove(), 1900);
  navigator.vibrate?.(80);
}

// ---------- Aplicar un estat nou ----------
async function aplicar(e, animar) {
  const anterior = estat;
  estat = e;
  rebutA = Date.now();
  if (!jo) return;
  if (!taulerFet) construirTauler(e);

  const novaTirada = anterior && e.tirades !== anterior.tirades && e.ultimDau;
  const actiu = e.jugadors[e.torn];
  const elMeuTorn = e.fase === 'jugant' && actiu?.id === jo;

  renderBarra(e);
  actualitzarCaselles(e);
  renderCentre(e);
  renderMeves(e);
  renderLog(e);

  if (novaTirada && animar) {
    renderAccions({ ...e, haTirat: false, torn: -1 }); // amaga els botons mentre s'anima
    $('daus').hidden = false;
    await tirarDaus(e.ultimDau);
    await moureFitxes(e, true, true);
    if (e.ultimaCarta) await mostrarCarta(e);
  } else {
    posarDaus(e.ultimDau, false);
    await moureFitxes(e, animar && !!anterior, false);
  }
  renderJugadors(e);
  renderAccions(e);

  const meu = e.jugadors.find((j) => j.id === jo);
  const c = meu && e.tauler[meu.pos];
  if (elMeuTorn && e.haTirat && c && (c.tipus === 'propietat' || c.tipus === 'estacio') && !e.props[meu.pos] && escripturaOferta !== e.tirades) {
    escripturaOferta = e.tirades;
    obrirInfo(meu.pos, true);
  }
  if (elMeuTorn && !e.haTirat && !eraElMeuTorn && animar) bannerTorn();
  eraElMeuTorn = elMeuTorn;

  if (e.fase === 'final' && !finalVist) {
    finalVist = true;
    mostrarFinal(e);
  }
  if (e.fase !== 'final') {
    finalVist = false;
    $('capa-final').hidden = true;
  }
}

// Rellotge de la partida
setInterval(() => {
  const t = $('temps');
  if (!estat || estat.fase !== 'jugant' || estat.restantMs == null) return void (t.hidden = true);
  const s = Math.max(0, Math.round((estat.restantMs - (Date.now() - rebutA)) / 1000));
  t.hidden = false;
  t.innerHTML = `${icona('rellotge', '')} ${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  t.classList.toggle('urgent', s <= 60);
}, 500);
