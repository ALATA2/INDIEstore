# Break Bang - Modern Synthwave Edition

Un clone moderno, responsive ed estremamente coinvolgente del classico gioco Breakout, sviluppato in HTML5, CSS3 e JavaScript. Ottimizzato sia per dispositivi mobili che per computer desktop.

## ✨ Caratteristiche Principali
- **Design Cyberpunk / Synthwave**: Un'interfaccia scura e immersiva con sfumature al neon, effetti di luce dinamici e pannelli *glassmorphic*.
- **256 Livelli Generati Proceduralmente**: I livelli crescono in complessità e densità, alternando forme geometriche (griglie, onde sinusoidali, piramidi, colonne alternate e anelli concentrici) e modificando la velocità di base.
- **Sintetizzatore Audio Integrato**: Sfrutta la **Web Audio API** per sintetizzare effetti sonori procedurali in tempo reale. Include note che salgono di tono all'aumentare della combo di colpi.
- **Feedback Dinamico ("Game Juice")**:
  - **Starfield di sottofondo**: Stelle che fluttuano dinamicamente a cascata per un effetto di profondità.
  - **Paddle Neon Core**: Racchetta in stile tubo a luce neon (capsule) con anima bianca riflettente.
  - **Gradients Glossy per i Mattoncini**: Finitura lucida 3D e bordi con bagliori per rendere i mattoncini incredibilmente belli.
  - **Screen Shake**: Scuotimento dello schermo proporzionato all'intensità dell'impatto.
  - **Effetti Particellari**: I mattoncini esplodono in frammenti di particelle neon.
  - **Scia Luminosa (Trail)**: La pallina proietta una scia neon la cui lunghezza dipende dalla velocità di movimento.
  - **Punti Fluttuanti**: Valore del punteggio e moltiplicatori fluttuano direttamente dal blocco distrutto.
- **8 Power-up & Malus**:
  - 🌟 **Multiball**: Moltiplica ogni pallina attiva sul campo per tre.
  - 🛡️ **Scudo Energetico**: Crea una barriera sul fondo che salva la pallina in caso di caduta.
  - 🔫 **Cannoni Laser**: Equipaggia la racchetta con laser che sparano ai mattoncini (tasto Spazio su PC o Tap su Mobile).
  - 📏 **Espansione Racchetta**: Rende la racchetta più grande.
  - 🤏 **Contrazione Racchetta**: Rende la racchetta più piccola (Hazard).
  - ❄️ **Slow Motion**: Rallenta temporaneamente la velocità delle palline.
  - ⚡ **Turbo Speed**: Accelera temporaneamente la velocità delle palline (Hazard).
  - 🔥 **Pallina di Fuoco**: La pallina attraversa ed elimina i mattoncini senza rimbalzare.

## 🎮 Controlli
- **Su Desktop**: 
  - Muovi il mouse per muovere la racchetta (segue il cursore orizzontalmente), oppure usa i tasti **A / D** o **Frecce Sinistra / Destra**.
  - Premi **Barra Spaziatrice** per lanciare la pallina o sparare i laser.
  - Premi **ESC** per mettere in pausa.
- **Su Mobile**:
  - **Trascinamento Touch Relativo**: Trascina il dito in qualsiasi punto dello schermo per muovere la racchetta in modo relativo.
  - **Tap Singolo**: Tocca lo schermo per lanciare la pallina all'inizio o per sparare i laser.

## 🚀 Come Giocare
Basta aprire il file `index.html` in qualsiasi browser web moderno! Non è richiesto alcun server o installazione speciale.

```bash
# Se vuoi lanciare un server locale al volo su porta 8000:
python -m http.server 8000
# o se usi Node.js:
npx serve .
```
