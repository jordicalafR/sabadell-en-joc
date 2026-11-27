// Lògica d'una partida. El servidor és l'àrbitre: tot es decideix aquí.
const { tauler, cartes, FIGURES } = require('./dades');

const DINERS_INICIALS = 1500;
const SOU = 200;
const MAX_JUGADORS = 8;
const TORNS_PRESO = 3;
const NIVELL_HOTEL = 5;
const COLORS = ['#e63946', '#2a9d8f', '#f4a261', '#6a4c93', '#3a86ff', '#ff006e', '#8ac926', '#495057'];
const N = tauler.length;
const POS_PRESO = tauler.findIndex((c) => c.tipus === 'preso');
const esComprable = (c) => c.tipus === 'propietat' || c.tipus === 'estacio';

function barrejar(llista) {
  const a = [...llista];
  for (let i = a.length - 1; i > 0; i--) {
    const k = Math.floor(Math.random() * (i + 1));
    [a[i], a[k]] = [a[k], a[i]];
  }
  return a;
}

class Partida {
  constructor({ dau, baralla, duradaMin = 30 } = {}) {
    this.dau = dau || (() => 1 + Math.floor(Math.random() * 6));
    this.ferBaralla = baralla || (() => barrejar(cartes));
    this.duradaMs = duradaMin * 60000;
    this.jugadors = [];
    this.seguentId = 1;
    this.reiniciar();
  }

  reiniciar() {
    this.fase = 'sala'; // sala | jugant | final
    this.props = {}; // índex de casella -> { owner, nivell }
    this.pot = 0; // el que s'ha pagat de multes, despeses i impostos: s'ho emporta qui cau al Parking
    this.torn = 0;
    this.haTirat = false;
    this.ultimDau = null;
    this.ultimaCarta = null;
    this.tirades = 0; // comptador perquè el client sàpiga quan animar els daus
    this.tirador = null;
    this.fi = null;
    this.guanyador = null;
    this.log = [];
    this.baralla = [];
    this.jugadors = this.jugadors.filter((j) => j.connectat);
    for (const j of this.jugadors) Object.assign(j, { pos: 0, diners: DINERS_INICIALS, preso: 0, fallit: false });
  }

  apunta(text) {
    this.log.push(text);
    if (this.log.length > 30) this.log.shift();
  }

  jugador(id) { return this.jugadors.find((j) => j.id === id); }
  actiu() { return this.jugadors[this.torn]; }
  esElSeuTorn(id) { return this.fase === 'jugant' && this.actiu()?.id === id; }
  // L'amfitrió és qui va crear la sala; si marxa, el següent connectat.
  amfitrio() { return this.jugadors.find((j) => j.connectat)?.id ?? null; }

  afegir(nom, figura) {
    if (this.fase !== 'sala') return 'La partida ja ha començat';
    if (this.jugadors.length >= MAX_JUGADORS) return 'La partida és plena';
    if (!FIGURES.includes(figura)) return 'Tria una figura';
    if (this.jugadors.some((j) => j.figura === figura)) return "Aquesta figura ja l'ha triada algú, tria'n una altra";
    const color = COLORS.find((c) => !this.jugadors.some((x) => x.color === c));
    const j = { id: this.seguentId++, nom, figura, color, pos: 0, diners: DINERS_INICIALS, preso: 0, fallit: false, connectat: true };
    this.jugadors.push(j);
    this.apunta(`${figura} ${nom} entra a la partida`);
    return j;
  }

  connectar(id, connectat) {
    const j = this.jugador(id);
    if (!j) return;
    j.connectat = connectat;
    // Si el jugador actiu marxa (o tothom havia marxat i algú torna), el torn passa.
    if (this.fase === 'jugant' && !this.actiu().connectat) this.seguentTorn();
  }

  comencar(id) {
    if (this.fase !== 'sala') return 'La partida ja ha començat';
    if (id !== this.amfitrio()) return 'Només qui ha creat la partida la pot començar';
    if (this.jugadors.filter((j) => j.connectat).length < 2) return 'Calen almenys 2 jugadors';
    this.fase = 'jugant';
    this.fi = Date.now() + this.duradaMs;
    this.torn = this.jugadors.length - 1;
    this.apunta('🎉 Comença la partida!');
    this.seguentTorn();
  }

  tirar(id) {
    if (!this.esElSeuTorn(id)) return 'No és el teu torn';
    if (this.haTirat) return 'Ja has tirat';
    const j = this.actiu();
    const d1 = this.dau();
    const d2 = this.dau();
    this.haTirat = true;
    this.ultimDau = [d1, d2];
    this.ultimaCarta = null;
    this.tirades++;
    this.tirador = j.id;
    this.apunta(`🎲 ${j.nom} treu ${d1} + ${d2}`);
    this.moure(j, d1 + d2);
    this.resoldre(j);
    if (j.fallit && this.fase === 'jugant') this.seguentTorn();
  }

  moure(j, passos) {
    const nova = (((j.pos + passos) % N) + N) % N;
    if (passos > 0 && nova < j.pos) {
      j.diners += SOU;
      this.apunta(`${j.nom} passa per la Sortida i cobra ${SOU} €`);
    }
    j.pos = nova;
  }

  anarPreso(j) {
    j.pos = POS_PRESO;
    j.preso = TORNS_PRESO;
    this.apunta(`🔒 ${j.nom} va a la presó durant ${TORNS_PRESO} torns`);
  }

  lloguer(idx) {
    const c = tauler[idx];
    const p = this.props[idx];
    if (c.tipus === 'estacio') {
      const n = Object.entries(this.props).filter(([i, x]) => x.owner === p.owner && tauler[i].tipus === 'estacio').length;
      return c.lloguers[n - 1];
    }
    return c.lloguers[p.nivell];
  }

  resoldre(j, desDeCarta = false) {
    const c = tauler[j.pos];
    this.apunta(`${j.nom} cau a ${c.nom}`);
    const p = this.props[j.pos];
    if (esComprable(c) && p && p.owner !== j.id) {
      this.pagar(j, this.jugador(p.owner), this.lloguer(j.pos), `lloguer de ${c.nom}`);
    } else if (c.tipus === 'sort' && !desDeCarta) {
      this.carta(j);
    } else if (c.tipus === 'impost') {
      this.pagar(j, null, c.valor, c.nom);
    } else if (c.tipus === 'parking' && this.pot > 0) {
      j.diners += this.pot;
      this.apunta(`🅿️ ${j.nom} s'emporta el pot del Parking: ${this.pot} €`);
      this.pot = 0;
    } else if (c.tipus === 'anarPreso') {
      this.anarPreso(j);
    }
  }

  // a = null vol dir que es paga a la banca: va al pot del Parking.
  pagar(de, a, quantitat, motiu) {
    de.diners -= quantitat;
    if (a) a.diners += quantitat;
    else this.pot += quantitat;
    this.apunta(`${de.nom} paga ${quantitat} €${a ? ` a ${a.nom}` : ''} (${motiu})`);
    this.comprovarFallida(de);
  }

  comprovarFallida(j) {
    if (j.diners >= 0 || j.fallit) return;
    j.fallit = true;
    for (const [idx, p] of Object.entries(this.props)) if (p.owner === j.id) delete this.props[idx];
    this.apunta(`💸 ${j.nom} fa fallida!`);
    if (this.fase === 'jugant' && this.jugadors.filter((x) => !x.fallit).length <= 1) this.acabar('Només queda un jugador');
  }

  carta(j) {
    if (!this.baralla.length) this.baralla = this.ferBaralla();
    const c = this.baralla.pop();
    this.ultimaCarta = c.text;
    this.apunta(`🃏 ${j.nom}: ${c.text}`);
    const altres = this.jugadors.filter((x) => x !== j && !x.fallit);
    switch (c.tipus) {
      case 'preso':
        this.anarPreso(j);
        break;
      case 'anar':
        this.moure(j, (c.valor - j.pos + N) % N);
        this.resoldre(j, true);
        break;
      case 'moure':
        this.moure(j, c.valor);
        this.resoldre(j, true);
        break;
      case 'pagar':
        this.pagar(j, null, c.valor, 'Sort');
        break;
      case 'cobrar':
        j.diners += c.valor;
        break;
      case 'reparacions': {
        const cost = Object.values(this.props)
          .filter((p) => p.owner === j.id)
          .reduce((s, p) => s + (p.nivell === NIVELL_HOTEL ? c.hotel : p.nivell * c.valor), 0);
        if (cost) this.pagar(j, null, cost, 'reparacions');
        break;
      }
      case 'cobrarTots':
        for (const x of altres) this.pagar(x, j, c.valor, 'Sort');
        break;
      case 'pagarTots':
        for (const x of altres) this.pagar(j, x, c.valor, 'Sort');
        break;
    }
  }

  comprar(id) {
    if (!this.esElSeuTorn(id) || !this.haTirat) return 'Ara no pots comprar';
    const j = this.actiu();
    const c = tauler[j.pos];
    if (!esComprable(c) || this.props[j.pos]) return 'Aquesta casella no està en venda';
    if (j.diners < c.preu) return 'No tens prou diners';
    j.diners -= c.preu;
    this.props[j.pos] = { owner: id, nivell: 0 };
    this.apunta(`🏷️ ${j.nom} compra ${c.nom} per ${c.preu} €`);
  }

  grupComplet(id, grup) {
    return tauler.every((c, i) => c.grup !== grup || this.props[i]?.owner === id);
  }

  construir(id, idx) {
    if (!this.esElSeuTorn(id)) return 'Només pots construir al teu torn';
    const j = this.actiu();
    const c = tauler[idx];
    const p = Object.hasOwn(this.props, idx) ? this.props[idx] : null;
    if (!p || p.owner !== id || c.tipus !== 'propietat') return 'Aquesta propietat no és teva';
    if (!this.grupComplet(id, c.grup)) return 'Per construir necessites tots els carrers del mateix color';
    if (p.nivell >= NIVELL_HOTEL) return 'Ja hi ha un hotel';
    if (j.diners < c.preuCasa) return 'No tens prou diners';
    j.diners -= c.preuCasa;
    p.nivell++;
    this.apunta(p.nivell === NIVELL_HOTEL ? `🏨 ${j.nom} construeix un hotel a ${c.nom}` : `🏠 ${j.nom} construeix la casa ${p.nivell} a ${c.nom}`);
  }

  passar(id) {
    if (!this.esElSeuTorn(id)) return 'No és el teu torn';
    if (!this.haTirat) return 'Primer has de tirar els daus';
    this.seguentTorn();
  }

  seguentTorn() {
    this.haTirat = false;
    const n = this.jugadors.length;
    for (let i = 0; i < n * (TORNS_PRESO + 1); i++) {
      this.torn = (this.torn + 1) % n;
      const j = this.actiu();
      if (j.fallit || !j.connectat) continue;
      if (j.preso > 0) {
        j.preso--;
        this.apunta(j.preso ? `🔒 ${j.nom} és a la presó (${j.preso} torns més)` : `🔓 ${j.nom} surt de la presó al proper torn`);
        continue;
      }
      return;
    }
  }

  nova() {
    if (this.fase !== 'final') return 'La partida encara no ha acabat';
    this.reiniciar();
  }

  comprovarTemps() {
    if (this.fase === 'jugant' && Date.now() >= this.fi) {
      this.acabar("S'ha acabat el temps");
      return true;
    }
    return false;
  }

  acabar(motiu) {
    this.fase = 'final';
    const vius = this.jugadors.filter((j) => !j.fallit);
    const millor = vius.reduce((a, b) => (b.diners > a.diners ? b : a), vius[0]);
    this.guanyador = millor ? `${millor.figura} ${millor.nom}` : null;
    this.apunta(`🏁 ${motiu}. Guanya ${this.guanyador}!`);
  }

  estat() {
    return {
      fase: this.fase,
      tauler,
      jugadors: this.jugadors,
      props: this.props,
      pot: this.pot,
      amfitrio: this.amfitrio(),
      torn: this.torn,
      haTirat: this.haTirat,
      ultimDau: this.ultimDau,
      ultimaCarta: this.ultimaCarta,
      tirades: this.tirades,
      tirador: this.tirador,
      restantMs: this.fi ? Math.max(0, this.fi - Date.now()) : null,
      guanyador: this.guanyador,
      log: this.log,
    };
  }
}

module.exports = { Partida, DINERS_INICIALS, SOU };
