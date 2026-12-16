@AGENTS.md

# Per chi non è esperto (leggi anche questo)

National Erasmus Games (NEG): sito pubblico e console `/admin` per i tornei dei Giochi Nazionali Erasmus di ESN Italia (Next.js + Firebase, nessun LLM). Chi ti scrive di solito **non è uno sviluppatore**: spiega in italiano semplice, senza gergo, e chiarisci ogni sigla la prima volta. `AGENTS.md` (in inglese) ha le regole di architettura: rispettale.

## Cos'è
- Il **sito pubblico** (calendario, risultati in diretta, pagine degli sport, classifica generale, staff) e la **console** `/admin` (edizione, sport, squadre, sorteggio, partite, risultati).
- Quello che cambia da un'edizione all'altra è **dato in Firestore**, non codice: si cambia dalla console.
- Il sito è un export statico (`output: 'export'`): niente server, i dati si leggono dal browser.

## Mappa dei file
- `app/(public)/`, `components/public/`, `components/Navbar.tsx`, `components/Footer.tsx`: sito pubblico (testi in inglese).
- `app/admin/`: console. Ogni pagina ha `page.tsx`, `_hooks/` e `<pagina>.helpers.ts`. `app/admin/seed/` sono dati di prova del 2026.
- `lib/scoring/`: motore di punteggio, puro e con test: **fonte di verità**. `functions/src/_shared/` ne è una copia generata, insieme a `types/index.ts` → `_shared/domain.ts` (non si modifica).
- `lib/siteConfig.ts`: **punto unico di personalizzazione** (nome del sito, organizzatore, anno e paese di riserva, id degli sport con pagina). Niente valori di un'edizione (città, partner, regolamento) nei componenti: vanno nell'edizione in Firestore.
- `app/admin/_components/`: pezzi condivisi della console: `Modal` (finestre) e `FeedbackProvider` (`useConfirm()` per le conferme, `useNotify()` per gli errori). `lib/useEscapeKey.ts` chiude i menu con Esc.
- `.github/workflows/ci.yml`: i controlli che GitHub lancia a ogni modifica. `SECURITY.md` e `CONTRIBUTING.md`: segnalazioni e regole per chi contribuisce.
- `lib/firestore/`: tutto l'accesso ai dati. `lib/time.ts` formatta le date. `lib/sportTheme.ts` ha i colori degli sport.
- `functions/`: Cloud Function che ricalcola le classifiche (`src/index.ts`) e `scripts/sync-shared.mjs` (risponde a `--help`).
- `firestore.rules`: regole di sicurezza. `firebase.json` e `.firebaserc`: progetto e pubblicazione.
- `app/esn-tokens.css`: token ESN (l'unico file con colori scritti a mano). `app/globals.css`: alias `--neg-*`, font, pulsanti, campi, striscia `esn-bar`. `public/logo/` e `components/EsnLogo.tsx`: logo ESN.
- `RULES.md` (regole di punteggio), `docs/ARCHITECTURE.md` e `docs/FEATURES.md` (da leggere prima di cambiare qualcosa).

## Comandi
- `npm install`, `npm run dev` (locale, <http://localhost:3000>, serve `.env.local`).
- `npm test` (Vitest), `npm run lint`, `npm run typecheck`: **tutti e tre devono passare** dopo ogni modifica.
- `npm run test:rules`: prova `firestore.rules` sull'emulatore (serve Java; gira anche su GitHub). Non fa parte di `npm test`.
- Prove senza toccare i dati veri: `npm run emulators` (un terminale) e `npm run dev:emulators` (un altro); passi nel README, «Prove in locale con dati finti». Non mettere mai `NEXT_PUBLIC_USE_EMULATORS` in `.env.local`.
- `npm run build` (sito in `out/`): senza un progetto vero usa i valori finti scritti nel README, sezione «Configurazione».
- `node functions/scripts/sync-shared.mjs` dopo ogni modifica a `lib/scoring/`; `cd functions && npm run build` controlla anche le Functions.

## Regole
- **Mai segreti in git**: `.env.local`, chiavi di servizio (`…-firebase-adminsdk-….json`), password degli organizzatori.
- **Mai dati personali** di giocatori, squadre o organizzatori (nomi di persone, email, telefoni) nei test, nel codice o nei commit: nei test usa nomi finti.
- **Non allentare `firestore.rules`** (per esempio aprire le scritture a tutti o togliere l'immutabilità del log di audit).
- **Il motore di punteggio è la fonte di verità** (`RULES.md`, `lib/scoring/`): ogni modifica va con i test, poi `node functions/scripts/sync-shared.mjs`, e `RULES.md` si aggiorna se cambia il comportamento. Non toccare `functions/src/_shared/`.
- Design ESN (skill `esn-design-system`): i colori sono **solo token** (`app/esn-tokens.css`; mai esadecimali nel resto del codice) e il TESTO non usa i colori pieni del marchio ma `--accent-ink`, `--t-*-ink`, `--danger`, `--ok`, `--warn` (contrasto AA). Niente gradienti, sfocature, ombre colorate, maiuscolo forzato o lettere spaziate; testo da almeno 13 px; aree toccabili da almeno 44 px (`.btn-*`, `.icon-btn`, link); niente emoji decorative. `lib/design.test.ts` e `lib/sportTheme.test.ts` controllano queste regole: se falliscono, correggi il file che indicano, non il test. Font Lato e Kelson Sans, logo ESN (`components/EsnLogo.tsx`; i file in `public/logo/` e `docs/assets/` non si modificano). Il sito è oggi solo a tema chiaro: la grafica non si rifà senza una richiesta esplicita.
- Console: niente `confirm()` né `alert()` (si usano `useConfirm()` e `useNotify()`), le finestre usano `Modal`, e nei componenti niente blocchi `<style>` (gli stili stanno in un `.css` accanto). Lo controlla `lib/structure.test.ts`: se fallisce, correggi il codice, non il test.
- Gli id degli sport con pagina pubblica sono elencati in `lib/siteConfig.ts` (`SITE.sportPageIds`): uno sport nuovo non ha pagina finché non si aggiunge lì il suo id.
- `/admin/seed` sostituisce i dati dell'edizione `2026` con dati di prova: non lanciarlo e non proporlo sul progetto vero.
- Nessun LLM in questo progetto: non aggiungerne.
- Documenti per i soci in italiano; codice, commenti e testi del sito in inglese, come ora; messaggi di commit in italiano.

## Come spiegare le modifiche
Dì **cosa è cambiato** (in una o due frasi), **in quali file** e **come verificarlo** (per esempio «avvia `npm run dev` e guarda il piè di pagina»). Prima di dire «fatto» lancia i controlli e riporta l'esito vero, copiando le ultime righe dell'output.

## Quando chiedere conferma
Chiedi prima di:
- `git push`, riscrivere la storia di git, cancellare file;
- qualunque `firebase deploy` (sito, regole o Functions): pubblica il sito vero;
- tutto ciò che scrive su Firestore o su Authentication del progetto vero (salvataggi dalla console, `/admin/seed`, script con credenziali);
- cambiare `firestore.rules`, `functions/`, `firebase.json`, `.firebaserc`, i colori ESN o i loghi.
