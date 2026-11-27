const path = require('path');
const http = require('http');
const crypto = require('crypto');
const express = require('express');
const { Server } = require('socket.io');
const { Partida } = require('./game');
const { FIGURES } = require('./dades');

const app = express();
app.use(express.static(path.join(__dirname, 'public')));
app.get('/figures', (req, res) => res.json(FIGURES));
const server = http.createServer(app);
const io = new Server(server);

// Estat a memòria: si el servidor es reinicia, les partides es perden (acceptable per a la demo).
const sales = new Map(); // codi -> { partida, tokens: Map(token secret -> id jugador) }
const DURADA_MIN = Number(process.env.DURADA_MIN) || 30;
const LLETRES = 'ABCDEFGHJKLMNPQRSTUVWXYZ'; // sense I ni O per no confondre'ls amb 1 i 0

function nouCodi() {
  let codi;
  do codi = Array.from({ length: 4 }, () => LLETRES[crypto.randomInt(LLETRES.length)]).join('');
  while (sales.has(codi));
  return codi;
}

const enviar = (codi) => {
  const sala = sales.get(codi);
  if (sala) io.to(codi).emit('estat', { ...sala.partida.estat(), codi });
};

io.on('connection', (socket) => {
  let codi = null;
  let id = null;
  const sala = () => sales.get(codi);

  const entrar = (c, jugadorId, token) => {
    codi = c;
    id = jugadorId;
    socket.join(codi);
    socket.emit('jo', { id, token, codi });
    enviar(codi);
  };

  const nouJugador = (c, { nom, figura } = {}) => {
    nom = typeof nom === 'string' ? nom.trim().slice(0, 16) : '';
    if (!nom) return 'Escriu el teu nom';
    const s = sales.get(c);
    const r = s.partida.afegir(nom, figura);
    if (typeof r === 'string') return r;
    const token = crypto.randomUUID();
    s.tokens.set(token, r.id);
    entrar(c, r.id, token);
  };

  socket.on('crear', (dades) => {
    if (id) return;
    const c = nouCodi();
    sales.set(c, { partida: new Partida({ duradaMin: DURADA_MIN }), tokens: new Map() });
    const err = nouJugador(c, dades);
    if (err) {
      sales.delete(c);
      socket.emit('avis', err);
    }
  });

  socket.on('unir', (dades = {}) => {
    if (id) return;
    const c = typeof dades.codi === 'string' ? dades.codi.trim().toUpperCase() : '';
    if (!sales.has(c)) return socket.emit('avis', 'No hi ha cap partida amb aquest codi');
    const err = nouJugador(c, dades);
    if (err) socket.emit('avis', err);
  });

  socket.on('reconnectar', ({ codi: c, token } = {}) => {
    if (id) return;
    const s = sales.get(c);
    const jugadorId = s && typeof token === 'string' && s.tokens.get(token);
    if (!jugadorId || !s.partida.jugador(jugadorId)) return socket.emit('sessio-caducada');
    s.partida.connectar(jugadorId, true);
    entrar(c, jugadorId, token);
  });

  const accio = (nomEvent, fn) =>
    socket.on(nomEvent, (arg) => {
      if (!id || !sala()) return;
      const err = fn(sala().partida, arg);
      if (err) socket.emit('avis', err);
      enviar(codi);
    });

  accio('comencar', (p) => p.comencar(id));
  accio('tirar', (p) => p.tirar(id));
  accio('comprar', (p) => p.comprar(id));
  accio('construir', (p, idx) => p.construir(id, Number(idx)));
  accio('passar', (p) => p.passar(id));
  accio('nova', (p) => p.nova());

  socket.on('disconnect', () => {
    const s = sala();
    if (!s) return;
    s.partida.connectar(id, false);
    enviar(codi);
    // Esborra la sala si al cap de 10 minuts no hi queda ningú connectat.
    const c = codi;
    setTimeout(() => {
      const ara = sales.get(c);
      if (ara && !ara.partida.jugadors.some((j) => j.connectat)) sales.delete(c);
    }, 10 * 60000);
  });
});

setInterval(() => {
  for (const [codi, s] of sales) if (s.partida.comprovarTemps()) enviar(codi);
}, 1000);

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => console.log(`Joc escoltant a http://localhost:${PORT}`));
