// El client només envia accions i dibuixa l'estat que li envia el servidor.
const socket = io();
const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const NIVELL_HOTEL = 5;

let jo = null;
let estat = null;
let rebutA = 0;
let figura = null;

function avis(text) {
  const a = $('avis');
  a.textContent = text;
  a.hidden = false;
  clearTimeout(a.timer);
  a.timer = setTimeout(() => (a.hidden = true), 3500);
}

// --- Pantalla d'inici: nom, figura, crear o unir-se amb codi ---
fetch('/figures')
  .then((r) => r.json())
  .then((figs) => {
    $('figures').innerHTML = figs.map((f) => `<button type="button" class="figura" aria-pressed="false">${f}</button>`).join('');
  });

$('figures').addEventListener('click', (e) => {
  const b = e.target.closest('.figura');
  if (!b) return;
  figura = b.textContent;
  for (const x of $('figures').children) x.setAttribute('aria-pressed', x === b);
});

function dadesJugador() {
  const nom = $('nom').value.trim();
  if (!nom) return avis('Escriu el teu nom'), null;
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
  location.reload();
});

// --- Connexió amb el servidor ---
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

socket.on('estat', (e) => {
  estat = e;
  rebutA = Date.now();
  if (jo) dibuixar();
});

for (const accio of ['comencar', 'tirar', 'comprar', 'passar', 'nova']) {
  $(`b-${accio}`).addEventListener('click', () => socket.emit(accio));
}
$('meves').addEventListener('click', (e) => {
  const b = e.target.closest('button[data-idx]');
  if (b) socket.emit('construir', b.dataset.idx);
});
$('tauler').addEventListener('click', (e) => {
  const c = e.target.closest('.casella');
  if (c) avis(detall(Number(c.dataset.i)));
});

// --- Dibuix ---
// Tauler 11x11: la Sortida a baix a la dreta i es gira en sentit horari.
function posicio(i) {
  if (i <= 10) return [11, 11 - i];
  if (i <= 20) return [21 - i, 1];
  if (i <= 30) return [1, i - 19];
  return [i - 29, 11];
}

const nivellIcones = (n) => (n === NIVELL_HOTEL ? '🏨' : '🏠'.repeat(n));
const ICONES = { sortida: '➡️', sort: '❓', impost: '💶', preso: '🔒', parking: '🅿️', anarPreso: '👮', estacio: '🚆' };

function detall(i) {
  const c = estat.tauler[i];
  const p = estat.props[i];
  const amo = p && estat.jugadors.find((j) => j.id === p.owner);
  let t = c.nom;
  if (c.tipus === 'propietat') t += ` · Preu ${c.preu} € · Casa ${c.preuCasa} € · Lloguers: ${c.lloguers.join(' / ')} €`;
  if (c.tipus === 'estacio') t += ` · Preu ${c.preu} € · Lloguer amb 1/2/3/4 estacions: ${c.lloguers.join(' / ')} €`;
  if (c.tipus === 'impost') t += ` · Paga ${c.valor} € (van al Parking)`;
  if (c.tipus === 'parking') t += ` · Pot acumulat: ${estat.pot} €`;
  if (amo) t += ` · Propietari: ${amo.figura} ${amo.nom}`;
  return t;
}

function dibuixar() {
  const e = estat;
  const meu = e.jugadors.find((j) => j.id === jo);
  const actiu = e.jugadors[e.torn];
  const elMeuTorn = e.fase === 'jugant' && actiu?.id === jo;

  let centre;
  if (e.fase === 'sala') {
    centre = `<p>Codi de la partida</p><p class="codi">${esc(e.codi)}</p>
      <p class="petit">Passa'l als altres perquè s'hi uneixin (${e.jugadors.length}/8)</p>
      <p class="figs">${e.jugadors.map((j) => j.figura).join(' ')}</p>
      ${e.amfitrio === jo ? '' : '<p class="petit">Esperant que l\'amfitrió comenci la partida…</p>'}`;
  } else if (e.fase === 'final') {
    centre = `<p class="gran">🏁</p><p>Guanya <b>${esc(e.guanyador)}</b>!</p>`;
  } else {
    centre = `<p>${elMeuTorn ? '<b>És el teu torn!</b>' : `Torn de <b>${actiu.figura} ${esc(actiu.nom)}</b>`}</p>
      ${e.ultimDau ? `<p class="gran">🎲 ${e.ultimDau[0]} + ${e.ultimDau[1]}</p>` : ''}
      ${e.ultimaCarta ? `<p class="carta">🃏 ${esc(e.ultimaCarta)}</p>` : ''}
      <p class="petit">🅿️ Pot del Parking: <b>${e.pot} €</b></p>`;
  }

  $('tauler').innerHTML =
    `<div id="centre">${centre}</div>` +
    e.tauler
      .map((c, i) => {
        const [fila, col] = posicio(i);
        const p = e.props[i];
        const amo = p && e.jugadors.find((j) => j.id === p.owner);
        const fitxes = e.jugadors
          .filter((j) => j.pos === i && !j.fallit)
          .map((j) => `<span title="${esc(j.nom)}">${j.figura}</span>`)
          .join('');
        return `<div class="casella ${c.tipus}" data-i="${i}" style="grid-row:${fila};grid-column:${col};${amo ? `box-shadow:inset 0 0 0 3px ${amo.color}` : ''}">
          ${c.color ? `<b class="franja" style="background:${c.color}"></b>` : ''}
          <span class="nom">${ICONES[c.tipus] ? ICONES[c.tipus] + ' ' : ''}${esc(c.nom)}</span>
          ${c.preu && !p ? `<span class="preu">${c.preu} €</span>` : ''}
          ${p && p.nivell ? `<span class="nivell">${nivellIcones(p.nivell)}</span>` : ''}
          <span class="fitxes">${fitxes}</span>
        </div>`;
      })
      .join('');

  // Botons
  const casella = meu && e.tauler[meu.pos];
  const enVenda = elMeuTorn && e.haTirat && (casella.tipus === 'propietat' || casella.tipus === 'estacio') && !e.props[meu.pos];
  $('b-comencar').hidden = !(e.fase === 'sala' && e.amfitrio === jo);
  $('b-tirar').hidden = !(elMeuTorn && !e.haTirat);
  $('b-comprar').hidden = !enVenda;
  if (enVenda) {
    $('b-comprar').textContent = `Comprar ${casella.nom} (${casella.preu} €)`;
    $('b-comprar').disabled = meu.diners < casella.preu;
  }
  $('b-passar').hidden = !(elMeuTorn && e.haTirat);
  $('b-nova').hidden = e.fase !== 'final';

  // Jugadors
  $('jugadors').innerHTML = e.jugadors
    .map((j) => {
      const estats = [j.fallit && 'fallida', !j.connectat && 'desconnectat', j.preso && `presó (${j.preso} torns)`].filter(Boolean);
      return `<li class="${j === actiu && e.fase === 'jugant' ? 'actiu' : ''}" style="border-left:5px solid ${j.color}">
        <span class="fig">${j.figura}</span> ${esc(j.nom)}${j.id === jo ? ' (tu)' : ''}
        <b>${j.diners} €</b> ${estats.length ? `<small>${estats.join(', ')}</small>` : ''}</li>`;
    })
    .join('');

  // Les meves propietats (es pot construir quan tens tot el color)
  const grupComplet = (grup) => e.tauler.every((c, i) => c.grup !== grup || e.props[i]?.owner === jo);
  const meves = Object.entries(e.props).filter(([, p]) => p.owner === jo);
  $('meves').innerHTML = meves.length
    ? meves
        .map(([idx, p]) => {
          const c = e.tauler[idx];
          if (c.tipus === 'estacio') return `<li>🚆 ${esc(c.nom)}</li>`;
          const complet = grupComplet(c.grup);
          const pot = elMeuTorn && complet && p.nivell < NIVELL_HOTEL && meu.diners >= c.preuCasa;
          const boto =
            p.nivell >= NIVELL_HOTEL ? '' : complet
              ? `<button data-idx="${idx}" ${pot ? '' : 'disabled'}>${p.nivell === 4 ? 'Hotel' : 'Casa'} (${c.preuCasa} €)</button>`
              : '<small>falten carrers del color</small>';
          return `<li><b class="punt" style="background:${c.color}"></b> ${esc(c.nom)} ${nivellIcones(p.nivell)}
            <small>lloguer ${c.lloguers[p.nivell]} €</small> ${boto}</li>`;
        })
        .join('')
    : '<li><small>Encara no en tens cap</small></li>';

  $('log').innerHTML = e.log.slice(-15).reverse().map((l) => `<li>${esc(l)}</li>`).join('');
}

setInterval(() => {
  if (!estat || estat.fase !== 'jugant' || estat.restantMs == null) return ($('temps').textContent = '');
  const s = Math.max(0, Math.round((estat.restantMs - (Date.now() - rebutA)) / 1000));
  $('temps').textContent = `⏱️ ${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}, 500);
