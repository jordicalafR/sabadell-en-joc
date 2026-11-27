// Tauler de 40 caselles amb carrers de Sabadell i cartes de Sort. Dades fixes: no cal base de dades.
const COLORS = { marro: '#8B4513', celeste: '#8FD3F5', rosa: '#D93A96', taronja: '#F7941D', vermell: '#ED1B24', groc: '#FEF200', verd: '#1FB25A', blau: '#0072BB' };
const PREU_CASA = { marro: 50, celeste: 50, rosa: 100, taronja: 100, vermell: 150, groc: 150, verd: 200, blau: 200 };

// lloguers: [sense res, 1 casa, 2 cases, 3 cases, 4 cases, hotel]
const carrer = (nom, grup, preu) => {
  const b = Math.round(preu * 0.08);
  return { nom, tipus: 'propietat', grup, color: COLORS[grup], preu, preuCasa: PREU_CASA[grup], lloguers: [b, b * 5, b * 15, b * 40, b * 55, b * 70] };
};
// lloguers d'estació segons quantes en té l'amo: 1, 2, 3, 4
const estacio = (nom) => ({ nom, tipus: 'estacio', preu: 200, lloguers: [25, 50, 100, 200] });
const sort = { nom: 'Sort', tipus: 'sort' };

const tauler = [
  { nom: 'Sortida', tipus: 'sortida' },
  carrer('Carrer de Torre-romeu', 'marro', 60),
  sort,
  carrer('Avinguda de Barberà', 'marro', 70),
  { nom: "Impost de l'IBI", tipus: 'impost', valor: 150 },
  estacio('Estació Sabadell Centre'),
  carrer('Carrer de la Creu Alta', 'celeste', 100),
  sort,
  carrer('Carrer de Sant Oleguer', 'celeste', 100),
  carrer('Carrer de Covadonga', 'celeste', 120),
  { nom: 'Presó', tipus: 'preso' },
  carrer('Carrer de Tres Creus', 'rosa', 140),
  sort,
  carrer('Carrer de Calderón', 'rosa', 140),
  carrer('Carrer de Sant Pau', 'rosa', 160),
  estacio('Estació Sabadell Nord'),
  carrer('Carrer de la Indústria', 'taronja', 180),
  sort,
  carrer('Via Massagué', 'taronja', 180),
  carrer('Carrer de Gràcia', 'taronja', 200),
  { nom: 'Parking', tipus: 'parking' },
  carrer('Avinguda de Matadepera', 'vermell', 220),
  sort,
  carrer('Ronda de Zamenhof', 'vermell', 220),
  carrer('Passeig de Manresa', 'vermell', 240),
  estacio('Estació Sabadell Rambla'),
  carrer('Avinguda de Francesc Macià', 'groc', 260),
  carrer('Plaça de Sant Roc', 'groc', 260),
  sort,
  carrer('Plaça del Doctor Robert', 'groc', 280),
  { nom: 'Ves a la presó', tipus: 'anarPreso' },
  carrer('Carrer de Sant Joan', 'verd', 300),
  carrer('Passeig de la Plaça Major', 'verd', 300),
  sort,
  carrer('Gran Via', 'verd', 320),
  estacio('Estació Sabadell Plaça Major'),
  sort,
  carrer('Plaça Major', 'blau', 350),
  { nom: 'Taxa de residus', tipus: 'impost', valor: 100 },
  carrer('La Rambla', 'blau', 400),
];

const cartes = [
  { text: 'Et pillen fent una pintada al Vapor Vell: ves directament a la presó', tipus: 'preso' },
  { text: 'Viatges sense bitllet al bus: ves directament a la presó', tipus: 'preso' },
  { text: 'Torna a la Sortida i cobra 200 €', tipus: 'anar', valor: 0 },
  { text: 'Fas un passeig per La Rambla', tipus: 'anar', valor: 39 },
  { text: "Agafes el tren a l'Estació Sabadell Rambla", tipus: 'anar', valor: 25 },
  { text: 'Vas de compres al Carrer de Tres Creus', tipus: 'anar', valor: 11 },
  { text: 'Quedes amb amics al Passeig de Manresa', tipus: 'anar', valor: 24 },
  { text: "T'has deixat les claus: retrocedeix 3 caselles", tipus: 'moure', valor: -3 },
  { text: 'Multa per excés de velocitat a la Gran Via: paga 100 €', tipus: 'pagar', valor: 100 },
  { text: "Multa d'aparcament a la zona blava: paga 50 €", tipus: 'pagar', valor: 50 },
  { text: 'Despeses del dentista: paga 80 €', tipus: 'pagar', valor: 80 },
  { text: 'Factura de la llum: paga 60 €', tipus: 'pagar', valor: 60 },
  { text: "Matrícula de l'escola: paga 150 €", tipus: 'pagar', valor: 150 },
  { text: 'Reparacions a casa: paga 25 € per cada casa i 100 € per cada hotel', tipus: 'reparacions', valor: 25, hotel: 100 },
  { text: 'Guanyes un concurs de la Festa Major: cobres 100 €', tipus: 'cobrar', valor: 100 },
  { text: "Devolució d'Hisenda: cobres 50 €", tipus: 'cobrar', valor: 50 },
  { text: "Reps una herència: cobres 150 €", tipus: 'cobrar', valor: 150 },
  { text: 'És el teu aniversari: cada jugador et paga 20 €', tipus: 'cobrarTots', valor: 20 },
  { text: "Et nomenen president de l'associació de veïns: paga 25 € a cada jugador", tipus: 'pagarTots', valor: 25 },
];

const FIGURES = ['🚗', '🎩', '🐶', '🐱', '🚂', '⛵', '🦖', '🐧', '🦆', '🎸', '⚽', '🛵', '🚲', '🦄', '🐢', '👑', '🍕', '🌵', '🚀', '🐸'];

module.exports = { tauler, cartes, FIGURES };
