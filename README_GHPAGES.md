# Digital Lectern · GitHub Pages Edition

Questa cartella contiene la versione **pronta per GitHub Pages** con miglioramenti grafici e di layout
(senza modificare la logica/“backend” JS).

## Struttura
```
digital-lectern-ghpages/
├─ index.html
└─ assets/
   ├─ style.css
   └─ app.js
```

- **index.html** utilizza Tailwind via CDN e carica JS/CSS esterni.
- **assets/style.css** somma gli stili originali + polishing non invasivo (glass effect, ombre, icone più leggibili).
- **assets/app.js** contiene **esattamente** il codice logico originale (nessuna modifica funzionale).

## Pubblicazione su GitHub Pages
1. Crea un nuovo repository oppure una directory `docs/` in un repo esistente.
2. Copia l'intera cartella `digital-lectern-ghpages/` nel repo (puoi rinominarla in root del repo se preferisci).
3. Se usi **branch `main`**:
   - Vai su **Settings → Pages**.
   - In **Build and deployment**, setta **Source = Deploy from a branch**.
   - Scegli **Branch = main** e **/ (root)** (o `/docs` se metti i file là).
4. Salva: GitHub Pages genererà l'URL pubblico (di solito `https://<tuo-utente>.github.io/<repo>/`).

## Note
- Non è necessario alcun build-step: è **tutto statico**.
- Le dipendenze esterne (pdf.js, mammoth, xlsx) restano su CDN.
- Puoi personalizzare il `favicon` aggiornando il tag `<link rel="icon">` in `index.html`.
- Se vuoi aggiungere un CNAME personalizzato, crea il file `CNAME` nella root del repo con il tuo dominio.

—
Aggiornato automaticamente: progetto esportato da `digital-lectern.html` e ottimizzato per Pages.
