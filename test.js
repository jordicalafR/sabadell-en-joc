// Comprovació ràpida de les regles: node test.js
const assert = require('node:assert');
const { Partida } = require('./game');

let daus = [];
let carta = null;
const p = new Partida({ dau: () => daus.shift(), baralla: () => [carta] });
const tira = (j, a, b = 0) => { daus = [a, b]; assert.ifError(p.tirar(j.id)); };
const passa = (j) => assert.ifError(p.passar(j.id));

const A = p.afegir('Anna', '🚗');
const B = p.afegir('Biel', '🐶');
assert.strictEqual(typeof p.afegir('Carla', '🚗'), 'string', 'figura repetida');
assert.ok(p.comencar(B.id), "només l'amfitrió comença");
assert.ifError(p.comencar(A.id));
assert.strictEqual(p.actiu(), A);

// Comprar i pagar lloguer (Torre-romeu, 60 €, lloguer 5 €)
tira(A, 1);
assert.ifError(p.comprar(A.id));
assert.strictEqual(A.diners, 1440);
assert.ok(p.tirar(B.id), 'B no pot tirar fora del seu torn');
passa(A);
tira(B, 1);
assert.deepStrictEqual([A.diners, B.diners], [1445, 1495]);
passa(B);

// Construir només amb tot el color
assert.ok(p.construir(A.id, 1), 'falta Avinguda de Barberà');
p.props[3] = { owner: A.id, nivell: 0 };
for (let k = 0; k < 5; k++) assert.ifError(p.construir(A.id, 1));
assert.strictEqual(p.props[1].nivell, 5, '4 cases + hotel');
assert.ok(p.construir(A.id, 1), 'no es pot passar de l\'hotel');
A.diners = 1445;

// Impost: va al pot del Parking
tira(A, 3);
assert.deepStrictEqual([A.diners, p.pot], [1295, 150]);
passa(A);

// Parking: s'emporta el pot
B.pos = 19;
tira(B, 1);
assert.deepStrictEqual([B.diners, p.pot], [1645, 0]);
passa(B);

// Ves a la presó: 3 torns sense jugar
A.pos = 29;
tira(A, 1);
assert.deepStrictEqual([A.pos, A.preso], [10, 3]);
passa(A);
for (let k = 0; k < 3; k++) {
  tira(B, 0);
  passa(B);
  assert.strictEqual(p.actiu(), B, `A segueix a la presó (torn ${k + 1})`);
}
tira(B, 0);
passa(B);
assert.strictEqual(p.actiu(), A, 'A surt de la presó');

// Estacions: lloguer segons quantes en té l'amo
p.props[5] = { owner: A.id, nivell: 0 };
p.props[15] = { owner: A.id, nivell: 0 };
tira(A, 0);
passa(A);
B.pos = 3;
const abans = B.diners;
tira(B, 2);
assert.strictEqual(abans - B.diners, 50);
passa(B);

// Carta de Sort: les multes van al pot; la de presó t'hi envia
carta = { text: 'Multa', tipus: 'pagar', valor: 50 };
A.pos = 10;
tira(A, 2);
assert.strictEqual(p.pot, 50);
passa(A);
carta = { text: 'Presó', tipus: 'preso' };
B.pos = 5;
tira(B, 2);
assert.deepStrictEqual([B.pos, B.preso], [10, 3]);
passa(B);

// Passar per la Sortida
A.pos = 38;
const dinersA = A.diners;
tira(A, 3);
assert.strictEqual(A.diners - dinersA, 200, 'cobra 200 i cau a Torre-romeu, que és seva');
passa(A);

// Fallida i final: B salta 3 torns de presó, A torna a jugar
for (let k = 0; k < 3; k++) { tira(A, 0); passa(A); }
assert.strictEqual(p.actiu(), B);
B.pos = 0;
B.diners = 100;
tira(B, 1); // hotel a Torre-romeu: lloguer 350
assert.ok(B.fallit);
assert.strictEqual(p.fase, 'final');
assert.strictEqual(p.guanyador, '🚗 Anna');

// Final per temps
const q = new Partida({ duradaMin: 0 });
const x = q.afegir('X', '🐸');
q.afegir('Y', '🚀');
q.comencar(x.id);
assert.ok(q.comprovarTemps());
assert.strictEqual(q.fase, 'final');

console.log('✅ Totes les proves passen');
