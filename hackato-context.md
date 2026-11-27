# Context del projecte: Hackató TIAE (UAB) – Mini-Monopoly multijugador

> Aquest document recull (1) el contingut de la pàgina oficial del hackató
> (https://uab.davidayala.me/hackato/) i (2) les decisions preses sobre el joc que farem.
> Fes-lo servir com a context abans de començar a programar.

---

## PART 1 · Contingut de la pàgina del hackató

**Universitat Autònoma de Barcelona · Curs 2026–27**
**Hackató · Tecnologies Intel·ligents i Arquitectura d'Empresa**

### Organització de la jornada
Una sola sessió per passar d'una idea a un joc publicat i jugable.

- **2 h 30 min – Construir:** temps per idear, desenvolupar, desplegar i provar el joc.
- **1 h 30 min – Mostrar:** presentacions de tots els grups, amb demo en directe.
- **Equips:** grups aleatoris. Com a la feina real: col·laborar amb qui et toca i repartir-vos els rols.
- **Eines:** IA obligatòria. Es pot, i de fet s'ha d'utilitzar, IA per desenvolupar (Copilot, Claude, ChatGPT, Gemini, Cursor…).

### El repte: crea un joc multijugador en línia
Petit, senzill i que funcioni de veritat: millor un joc acabat que un de gran a mitges.

1. **Multijugador:** mínim dos jugadors jugant alhora, cadascun des del seu dispositiu.
2. **En línia i en temps real:** el que fa un jugador ho veu l'altre a l'instant, sense recarregar la pàgina.
3. **Publicat:** a internet, no a «localhost». El joc ha de tenir una URL pública que qualsevol pugui obrir des del mòbil.
4. **Tecnologia lliure, però pensa en web:** cal un backend (servidor que coordina els jugadors) i un frontend (el que veu qui juga). El més senzill: HTML, CSS i JavaScript.

### Desplegament gratuït
El temps real necessita una connexió oberta entre jugadors i servidor (WebSockets). No tots els serveis gratuïts la permeten.

- **Opció A · Tot en un – Node.js + Socket.IO a Render.** Un sol projecte: el servidor coordina la partida i serveix també l'HTML del joc. Render té un pla gratuït compatible amb WebSockets. ⚠️ S'adorm si no s'usa: obriu-lo abans de presentar.
- **Opció B · Sense servidor propi – Vercel / Netlify + Supabase o Firebase.** El frontend es publica a Vercel, Netlify o GitHub Pages, i la sincronització en temps real la fa Supabase Realtime o Firebase Realtime Database (plans gratuïts). Menys codi de servidor.
- **Opció C · Edge – Cloudflare Workers + Durable Objects.** Un Durable Object fa de «sala» de joc i manté els WebSockets dels jugadors. Disponible al pla gratuït de Cloudflare. També: Deno Deploy. El més escalable.
- **Compte amb Vercel:** és ideal per al frontend, però les seves funcions no mantenen connexions WebSocket obertes. Si l'useu, combineu-lo amb l'opció B per al temps real.

### Consells per aprofitar les 2 h 30 min
- **Primers 20 minuts – Decidiu i repartiu:** trieu un joc senzill i les seves regles; escolliu l'opció de desplegament; repartiu rols (frontend, servidor, desplegament, presentació).
- **Primera hora – Publiqueu aviat:** desplegueu un «hola món» abans de programar el joc; comproveu que dos dispositius es veuen en temps real; feu servir un repositori Git compartit.
- **Amb la IA – Pilot, no passatger:** expliqueu el context (joc, tecnologia i on es desplega); demaneu canvis petits i proveu-los un a un; guardeu els prompts o les specs que funcionin: els explicareu.

### Les presentacions: què heu d'explicar
1. **Demo en directe:** compartiu la URL i feu que els companys hi juguin des del mòbil.
2. **Arquitectura:** frontend, backend, com es comuniquen i on està desplegada cada peça.
3. **Ús de la IA:** quines eines heu fet servir, quins prompts han funcionat i on us ha fallat.
4. **Aprenentatges:** què ha costat més, què faríeu diferent i com ho milloraríeu amb més temps.

*«Que comenci el joc.»*

---

## PART 2 · El joc que farem: mini-Monopoly multijugador

### Decisió
Un Monopoly **simplificat**, amb nom i tauler propis (no el Monopoly oficial; per exemple, carrers del campus o de Barcelona). Un Monopoly complet no hi cap en 2 h 30 min: cal una llista tancada de regles i no afegir-ne cap fins que la versió mínima estigui publicada i funcionant a dos mòbils.

### Stack recomanat
- **Opció A:** Node.js + Express + Socket.IO, desplegat a **Render** (un sol projecte que serveix l'HTML i gestiona els WebSockets).
- Frontend: HTML + CSS + JavaScript sense frameworks.
- Repositori Git compartit.

### Regles incloses
- Tauler petit: **16–20 caselles**.
- Tipus de casella: `sortida`, `propietat`, `sort` (opcional: `presó` o «perd un torn").
- Torns: el jugador actiu tira el dau i avança.
- Passar per la sortida: es cobra una quantitat fixa.
- **Propietat lliure:** es pot comprar.
- **Propietat d'un altre:** es paga lloguer segons el nivell de construcció.
- **Cartes de sort** variades, amb 4–5 tipus d'efecte:
  - cobrar o pagar diners («Guanyes 100 €», «Paga 50 € de multa»)
  - moure's («Avança 3 caselles», «Torna a la sortida»)
  - afectar els altres («Cada jugador et paga 20 €»)
  - perdre un torn
  - Objectiu: 15–20 cartes.
- **Cases i hotels (simplificat):**
  - Es pot construir a qualsevol propietat pròpia (sense haver de tenir el grup de color).
  - Nivells 0–4: 0 = sense res, 1–3 = cases, 4 = hotel.
  - Cada propietat té `preuCasa` i una llista `lloguers` de 5 valors (un per nivell).
  - Es mostra al tauler amb un número o icones.
- **Final de partida:** guanya qui tingui més diners al cap de X minuts / X voltes, o l'últim que no hagi fet fallida.

### Regles excloses (no fer)
Hipoteques, subhastes, negociació entre jugadors, construcció equilibrada, límit de cases, grups de color obligatoris.

### Dades i estat
- **No cal base de dades.** Els preus són fixos i van en un fitxer del codi:

```js
const tauler = [
  { nom: "Sortida", tipus: "sortida" },
  { nom: "Carrer de la Pau", tipus: "propietat", preu: 60, preuCasa: 50, lloguers: [4, 20, 60, 180, 300] },
  { nom: "Sort", tipus: "sort" },
  // ...
];
```

- L'estat de la partida (posicions, diners, propietaris, nivell de cada propietat, torn actual) es guarda **a la memòria del servidor**. Si el servidor es reinicia, la partida es perd (acceptable per a la demo).

### Arquitectura clau
- **El servidor és l'àrbitre:** tira el dau, aplica totes les regles i envia l'estat a tots els jugadors.
- El client (mòbil) només envia accions (`tirar`, `comprar`, `construir`, `passar torn`) i dibuixa l'estat que rep.
- Avantatges: tothom veu el mateix, no hi ha trampes i l'arquitectura és fàcil d'explicar a la presentació.

### Ordre de desenvolupament
1. «Hola món» desplegat a Render i dos dispositius connectats en temps real.
2. Tauler, torns i dau.
3. Comprar propietats i pagar lloguers.
4. Cartes de sort.
5. Publicar i provar amb dos mòbils.
6. Cases i hotels.
7. Final de partida i detalls visuals.

### Recordatoris per a la presentació
- Obrir la URL de Render uns minuts abans (s'adorm si no s'usa).
- Guardar els prompts que funcionin i apuntar on ha fallat la IA.
- Preparar un esquema de l'arquitectura: client ↔ Socket.IO ↔ servidor Node a Render.
