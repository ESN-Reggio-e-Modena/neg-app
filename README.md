<img src="docs/assets/esn-logo.svg" alt="ESN" width="120">

# National Erasmus Games: app dei tornei

Sito web e console di gestione dei **National Erasmus Games (NEG)**, il torneo multi-sport tra le sezioni ESN. Il **sito pubblico** mostra a partecipanti e pubblico il calendario, i risultati in diretta, una pagina per ogni sport, la classifica generale e lo staff. La **console** (`/admin`, con email e password) serve allo staff per inserire edizione, sport, squadre, sorteggio, partite e risultati. Le classifiche si calcolano da sole.
La usa lo **staff dei Giochi** (chi organizza e chi inserisce i risultati durante l'evento) e chi mantiene il sito. Quello che cambia da un'edizione all'altra (città, date, squadre, calendario) sta nel database e si cambia dalla console, senza toccare il codice.

- Indirizzo previsto del sito: <https://neg-app-test.web.app>; la console è su `/admin/login` e serve un account organizzatore. **Il 15/12/2026 l'indirizzo risponde «Site Not Found»**: il sito non è pubblicato o il progetto Firebase non esiste più. Chiedi a chi lo gestisce prima di contarci.
- Progetto Firebase: `neg-app-test`. Firebase è il servizio Google che ospita il sito (Hosting), tiene i dati (Cloud Firestore) e gli accessi degli organizzatori (Authentication).
- Repo: <https://github.com/ESN-Reggio-e-Modena/neg-app> (privata: serve un account GitHub con accesso)

> Sei un bot o un agente? Leggi prima [AGENTS.md](AGENTS.md) e [CLAUDE.md](CLAUDE.md). Il riferimento tecnico completo, in inglese, è in fondo a questo file.

## Cosa serve
- **Node.js 22 o più recente** (con `npm`): `node -v` dice quale hai.
- **Git** e un account GitHub con accesso alla repo.
- I **sei valori di configurazione Firebase** del progetto, da chi lo gestisce (sono pubblici, vedi «Configurazione»). Senza si può aprire il sito con valori finti, ma resta vuoto.
- Per entrare nella console: un **account organizzatore** (email e password creati in Firebase console → Authentication → Users).
- Per pubblicare: la **Firebase CLI** (`npm install -g firebase-tools`) e un account Google con permesso sul progetto. Per provare e modificare non serve.

## Primo avvio
```bash
git clone https://github.com/ESN-Reggio-e-Modena/neg-app.git
cd neg-app
npm install
cp .env.example .env.local     # poi apri .env.local e incolla i valori Firebase (vedi «Configurazione»)
npm run dev                    # apri http://localhost:3000
```
- Il sito è su <http://localhost:3000> e la console su <http://localhost:3000/admin/login>. Per fermare `npm run dev` premi `Ctrl+C`.
- Se la porta 3000 è occupata: `npm run dev -- -p 3001`.
- Anche in locale il sito legge e scrive i **dati veri** del progetto scritto in `.env.local`. Se entri nella console e salvi qualcosa, lo vedono tutti. Per provare senza toccare i dati veri usa gli emulatori (vedi «Prove in locale con dati finti»).

## Dove si cambia cosa
| Voglio cambiare… | Dove |
|---|---|
| Anno, città, date, cerimonia di apertura (conto alla rovescia), descrizione, slogan, sedi, organizzatori, partner, link al regolamento | Console → **Edition** (`/admin/edition`); i dati stanno in Firestore, `editions/{id}`. Il PDF del regolamento si mette in `public/rules/` (poi il sito va ripubblicato) e il suo indirizzo si scrive nell'edizione |
| Quale edizione vede il pubblico | Console → Edition → pulsante «Set as current» (documento `settings/current`) |
| Sport: nome, gironi, quante squadre passano, punti per vittoria e pareggio | Console → **Sports** (`/admin/sports`) |
| Punti per piazzamento (9, 6, 4, 3, 2, 1) | Console → Sports → tabella dei punti. Valori di partenza: `DEFAULT_POINTS_TABLE` in `lib/scoring/types.ts` |
| Squadre (sezioni ESN): nome, paese, bandiera, sport a cui partecipano | Console → **Sections** (`/admin/sections`) |
| Sorteggio dei gironi | Console → **Draw** (`/admin/draw`) |
| Partite, orari, campi, risultati | Console → **Matches** (`/admin/matches`). Le classifiche si ricalcolano da sole |
| Regole di calcolo (3 punti per vittoria, spareggi, tabellone, piazzamenti) | `lib/scoring/`, spiegate in `RULES.md`. Solo con i test (vedi «Modificarlo con Claude») |
| Nome del sito, sigla, seconda parola del marchio («ITALY»), organizzatore, valori di riserva (anno, paese), id degli sport con pagina pubblica | **`lib/siteConfig.ts`**: è il punto unico di personalizzazione (ha i commenti e si prova con `npm test`) |
| Testi fissi del sito (titoli, pulsanti, piè di pagina), in inglese | `components/public/*.tsx`, `components/Navbar.tsx`, `components/Footer.tsx`, `app/(public)/**/page.tsx`. Titolo della scheda del browser: `app/layout.tsx` |
| Colori e font | I colori ESN sono in `app/esn-tokens.css` (valori ufficiali del design system: non si cambiano a mano); `app/globals.css` ha le variabili `--neg-*` e gli stili condivisi (pulsanti, campi, tabelle). Font in `public/fonts/`. Colori degli sport: `lib/sportTheme.ts`. Le regole di grafica le controlla `npm test` (vedi «Design») |
| Logo ESN | `public/logo/` (file ufficiali, non si modificano) e `components/EsnLogo.tsx`; è usato in `components/Navbar.tsx` |
| Logo NEG e icona della scheda | `public/logo.png`, `public/Favicon.png` |
| Partner e loro loghi | Console → Edition → Partners (campo `logoUrl`: l'indirizzo dell'immagine). Se l'edizione non ne ha, il sito mostra solo chi organizza (da `lib/siteConfig.ts`); i loghi si caricano in `public/partners/` |
| Pagine degli sport | `app/(public)/sports/[sportId]/` (gli id ammessi sono in `lib/siteConfig.ts`, vedi «Nuova edizione») |
| Progetto Firebase | `.firebaserc` (progetto di partenza `neg-app-test`) e `.env.local` |
| Regole di sicurezza del database | `firestore.rules` (non toccare) |
| Ricalcolo delle classifiche sul server | `functions/src/index.ts` (non toccare) |

Quello che sta nella console si cambia dal sito, senza ripubblicare. Tutto il resto è codice: dopo la modifica va ripubblicato.

## Modificarlo con Claude
Apri la cartella in Claude Code e incolla una richiesta, per esempio:
- «Nel piè di pagina cambia la frase "Organised by ESN Italy…" con questo testo: …, poi dimmi come controllarlo.»
- «Controlla che i colori del sito siano quelli ufficiali ESN e dimmi cosa non lo è, senza cambiare niente.»
- «Spiegami in parole semplici cosa fa la Cloud Function in `functions/src/index.ts`, senza modificarla.»
- «Lancia test, lint e controllo dei tipi e dimmi in italiano semplice se è tutto a posto.»
- «Fammi l'elenco delle cose scritte nel codice (non nella console) da controllare per la nuova edizione, senza modificarle.»

Claude legge `CLAUDE.md` e `AGENTS.md`. **Non fargli toccare:**
- `firestore.rules` (chi può leggere e scrivere i dati) e `functions/` (la Cloud Function; `functions/src/_shared/` è una copia generata);
- `lib/scoring/` (il motore di punteggio, che è la fonte di verità) senza test: ogni modifica va con i test, poi `node functions/scripts/sync-shared.mjs`, e se cambia il comportamento si aggiorna `RULES.md`;
- `app/admin/seed/` e la pagina `/admin/seed`: sostituiscono i dati dell'edizione `2026` con dati di prova;
- `public/logo/` e `docs/assets/` (loghi ufficiali: si sostituiscono solo con i file ufficiali);
- `.env.local` e qualunque file con chiavi o password.

Chiedigli sempre di spiegare cosa ha cambiato e come controllarlo, e di non fare `git push` né `firebase deploy` senza il tuo ok.

## Configurazione
Le impostazioni stanno in **`.env.local`**, solo sul tuo computer e mai in git (il modello è `.env.example`). Sono i valori del **client web** di Firebase e sono pubblici per natura, perché finiscono dentro il sito: la sicurezza sta nelle regole di `firestore.rules` e nell'accesso con password, non nel nascondere questi valori.

| Variabile | Cosa è |
|---|---|
| `NEXT_PUBLIC_FIREBASE_API_KEY` | Chiave del client web |
| `NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN` | Dominio dell'accesso con password (di solito `<progetto>.firebaseapp.com`) |
| `NEXT_PUBLIC_FIREBASE_PROJECT_ID` | Nome del progetto Firebase (qui `neg-app-test`) |
| `NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET` | Spazio file del progetto |
| `NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID` | Numero del progetto |
| `NEXT_PUBLIC_FIREBASE_APP_ID` | Identificativo dell'app web |

I valori veri si leggono in Firebase console → Impostazioni progetto → «Le tue app» → configurazione SDK. **Mai** metterci chiavi di servizio (i file `…-firebase-adminsdk-….json`): a questo progetto non servono e non vanno nella repo.

Per provare l'interfaccia o la build **senza** un progetto vero ci sono valori finti: il sito si apre ma resta vuoto e non legge né scrive dati veri.
```bash
NEXT_PUBLIC_FIREBASE_API_KEY=fake-api-key \
NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN=localhost \
NEXT_PUBLIC_FIREBASE_PROJECT_ID=demo-neg \
NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET=demo-neg.appspot.com \
NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID=000000000000 \
NEXT_PUBLIC_FIREBASE_APP_ID=1:000000000000:web:0000000000000000 \
npm run build
```
### Prove in locale con dati finti (emulatori)
Per provare la console e salvare cose **senza toccare il progetto vero** si usano gli emulatori Firebase: un finto database e un finto accesso, sul tuo computer, che si svuotano quando li spegni. Servono la Firebase CLI (`npm install -g firebase-tools`) e Java 21 o più recente: `java -version` deve rispondere (su Mac `brew install openjdk@21`, poi esegui le due righe che brew scrive alla fine per renderlo visibile al terminale). Non serve fare `firebase login`.
1. In un terminale: `npm run emulators`. Lascialo acceso; il pannello degli emulatori è su <http://127.0.0.1:4000>.
2. In un secondo terminale: `npm run dev:emulators`. Apre il sito su <http://localhost:3000> collegato agli emulatori (usa valori finti scritti nello script: **non serve** `.env.local` e non lo cambia).
3. Nel pannello → Authentication → «Add user»: crea un utente qualsiasi (per esempio `prova@example.com` con una password a tua scelta). Entra con quello su `/admin/login`.
4. Apri `/admin/seed`, premi «Seed demo data» e conferma con «Seed demo data» nella finestra che compare: ora il sito ha sport, squadre e partite finte, e puoi provare tutta la console. È l'unico caso in cui `/admin/seed` è sicuro.
5. (Facoltativo) Con gli emulatori e `dev:emulators` accesi, `node scripts/smoke-emulators.mjs` crea da solo l'utente di prova, lancia il seed e controlla 16 route (tutte le pagine pubbliche e quelle della console; login e seed fanno parte del flusso), più la scheda Bracket, a 360/768/1280 px con i dati caricati (axe, layout, errori in console, ricalcolo classifiche). Serve `npm install --no-save playwright@1.66.0 axe-core@4.14.1`. Prima di scrivere verifica che il sito stia davvero usando gli emulatori (richieste verso 127.0.0.1:9099 e 8080) e altrimenti si ferma senza toccare nulla.
Per spegnere tutto `Ctrl+C` nei due terminali. Il sito pubblicato e `npm run build` non sono mai collegati agli emulatori: lo script `dev:emulators` è l'unico che lo fa.

## Pubblicare
Qui non c'è la pubblicazione automatica: si pubblica a mano, da chi ha accesso al progetto Firebase, con `firebase login`, `npm run build` e `firebase deploy --only hosting` (passi completi in «Deployment (Firebase)» nel riferimento tecnico). Per cambiare risultati o partite **non serve ripubblicare**: basta la console. Si ripubblica solo quando cambia il codice. Chiedi sempre conferma prima di lanciare `firebase deploy`: aggiorna il sito vero.

## Script
| Comando | Cosa fa |
|---|---|
| `npm run dev` | Sito in locale su <http://localhost:3000> (serve `.env.local`) |
| `npm run emulators` | Accende gli emulatori Firebase (finto database e finto accesso), per le prove senza toccare i dati veri. Serve la Firebase CLI e Java |
| `npm run dev:emulators` | Come `npm run dev`, ma collegato agli emulatori con valori finti (non serve `.env.local`). Vedi «Prove in locale con dati finti» |
| `npm run build` | Costruisce il sito statico nella cartella `out/` (serve `.env.local` o i valori finti) |
| `npm test` | Test automatici (Vitest) |
| `npm run test:watch` | Come `npm test`, ma si rilancia da solo a ogni modifica |
| `npm run lint` | Controllo dello stile e delle regole del codice (ESLint) |
| `npm run typecheck` | Controllo dei tipi (TypeScript) |
| `node functions/scripts/sync-shared.mjs` | Copia il motore di punteggio da `lib/scoring/` e i tipi da `types/` in `functions/src/_shared/`. `--help` spiega scopo, uso ed esempio |
| `cd functions && npm run build` | Lancia la copia di sopra e controlla i tipi delle Functions |
| `cd functions && npm run serve` | Prova le Functions con l'emulatore (serve la Firebase CLI) |
| `cd functions && npm run logs` | Legge i log delle Functions pubblicate (serve `firebase login`) |
| `cd functions && npm run deploy` | **Pubblica** le Functions: solo con la conferma di chi gestisce il progetto |

Ogni script in `functions/scripts/` risponde a `--help` senza fare altro.

## Nuova edizione
Si fa quasi tutta dalla console, senza cambiare il codice: segui [Running a new edition (yearly playbook)](#running-a-new-edition-yearly-playbook) nel riferimento tecnico. Alcune cose però sono scritte **nel codice** e vanno controllate prima di aprire l'edizione:
- **Pagine degli sport.** Esistono solo per gli id elencati in `SITE.sportPageIds` di `lib/siteConfig.ts` (oggi `sp-futsal`, `sp-volleyball`, `sp-basket`, `sp-beach`). La console dà ai nuovi sport un id casuale: finché quell'id non è aggiunto lì e il sito non è ricostruito e ripubblicato, la pagina dello sport dà errore 404.
- **Anno nell'intestazione.** «NEG ITALY 20 27» segue l'anno dell'edizione corrente: se l'edizione non c'è, usa `SITE.fallbackYear` in `lib/siteConfig.ts` (oggi 2027). Anche la seconda parola del marchio («ITALY») sta lì.
- **Niente valori del 2026 nel codice.** Città, sedi, partner e regolamento vengono sempre dall'edizione. Se un campo è vuoto il sito non inventa nulla: la città non si scrive, i partner sono solo chi organizza e il link al regolamento non compare (così il PDF dell'anno scorso non finisce sotto l'edizione nuova). Ricordati quindi di compilare **Rules PDF URL** in `/admin/edition`.
- **Immagini del 2026.** `public/partners/` e `public/rules/NEG 2026 Rulebook.pdf` sono dell'edizione scorsa: solo i dati di prova (`app/admin/seed/seed.ts`) richiamano ancora il regolamento: si possono togliere o sostituire con quelli nuovi, ricordando che il seed non si usa sul progetto vero.
- **Dati di prova.** La pagina `/admin/seed` (non compare nel menu) sostituisce i dati dell'edizione con id `2026` con dati di prova e la imposta come corrente: non usarla sul progetto con i dati veri.

## Test
| Comando | Cosa controlla |
|---|---|
| `npm test` | Motore di punteggio, funzioni di supporto delle pagine, colori ESN (`lib/brand.test.ts`), loghi (`components/EsnLogo.test.ts`), **regole di grafica** (`lib/design.test.ts`: colori solo da token, niente gradienti né maiuscolo spaziato, testo da 13 px, niente emoji decorative, testo mai nei colori pieni) e contrasto dei colori degli sport (`lib/sportTheme.test.ts`). Non usa Firebase né la rete |
| `npm run lint` | Stile e regole del codice, comprese quelle di React Compiler |
| `npm run typecheck` | Controllo dei tipi |
| `npm run build` | Costruzione del sito in `out/` (serve `.env.local` o i valori finti) |
| `cd functions && npm run build` | Copia del motore e controllo dei tipi delle Functions |
| `node scripts/a11y-check.mjs` | Controlla accessibilità (axe) e layout a 360/768/1280 px delle pagine pubbliche e di `/admin/login` costruite in `out/`; serve `npm install --no-save playwright@1.66.0 axe-core@4.14.1`. Non vede la console con dati |
| `node scripts/smoke-emulators.mjs` | Con emulatori e `dev:emulators` accesi: login, seed, ricalcolo classifiche e controllo di 16 route (pubbliche e console) più la scheda Bracket a 360/768/1280 px con i dati di prova (axe, layout, errori in console). Si ferma se il sito non è collegato agli emulatori; scrive solo nell'emulatore; stessi strumenti di `a11y-check.mjs`. Non gira in CI |
| `npm run test:rules` | Prova le regole di `firestore.rules` contro l'emulatore di Firestore. Serve **Java 21** e la Firebase CLI; non fa parte di `npm test` e gira su GitHub (`.github/workflows/ci.yml`). `npm test` ha già un controllo statico delle regole (`lib/firestoreRules.test.ts`) |

A ogni pull request e a ogni push su `main` gli stessi controlli (lint, tipi, test, build del sito e delle Functions, prove delle regole, controllo di accessibilità e layout) partono da soli. `npm test`, `npm run lint` e `npm run typecheck` devono finire senza errori prima di salvare una modifica; prima di pubblicare lancia anche `npm run build`. Le pagine non hanno test di componente: dopo una modifica apri il sito e guardalo, da telefono e da computer.

## Limiti noti
Cose che chi rivede il progetto deve sapere, dette senza giri di parole:
- **Chiunque abbia un account Firebase può scrivere i dati.** Le regole (`firestore.rules`) fanno scrivere a ogni utente collegato, non solo agli organizzatori: va bene finché le credenziali le hanno solo persone fidate e la registrazione libera è spenta. Prima di aprirla va stretta (guida nel commento in cima al file).
- **Le prove delle regole sull'emulatore richiedono Java 21** e la Firebase CLI: `npm run test:rules`. Se `java` non è nel PATH ma Java è installato con Homebrew: `export JAVA_HOME=$(brew --prefix openjdk@21)/libexec/openjdk.jdk/Contents/Home; export PATH="$JAVA_HOME/bin:$PATH"`. Girano anche su GitHub a ogni modifica (scheda *Actions*, lavoro «Regole di sicurezza»).
- **La console (`/admin`) non è coperta dai controlli automatici di GitHub oltre alla pagina di accesso `/admin/login`**: le altre pagine stanno dietro il login e serve un database. In locale si provano con gli emulatori e `node scripts/smoke-emulators.mjs` (vedi «Prove in locale con dati finti»); dopo una modifica che tocca la console va comunque aperta e guardata a mano.
- **Le pagine pubbliche degli sport esistono solo per gli id elencati in `lib/siteConfig.ts`.** Uno sport nuovo non ha pagina finché non si aggiunge il suo id (vedi «Nuova edizione»).
- **Pagine degli sport, CSS sbagliato da sempre** (`app/(public)/sports/[sportId]/SportPageClient.css`, commento «KNOWN ISSUE»): una parentesi fuori posto fa valere a ogni larghezza regole pensate per il telefono. Non è stato corretto perché cambia l'aspetto su computer: va deciso guardando una pagina sport con dati veri.
- **Circa 830 stili sono scritti dentro i componenti** (`style={{ … }}`) invece che in file CSS. Funziona, ma rende più difficile cambiare la grafica. I blocchi `<style>` interi sono invece già stati spostati in file `.css`.
- **`npm audit` segnala 3 avvisi «high» su `zod`**, che arriva da `eslint-plugin-react-compiler`: è uno strumento che serve solo a chi sviluppa e non finisce nel sito pubblico. Non lanciare `npm audit fix --force`.
- **La storia di git contiene un indirizzo email personale** in molti vecchi commit. Toglierlo vuol dire riscrivere la storia: lo può fare solo chi gestisce il repository (istruzioni in `CONTRIBUTING.md`).

## Privacy
- Il sito non usa cookie propri né strumenti di analisi.
- La sezione «Venues» (Match Locations) della home incorpora una **mappa di Google Maps**: quando si carica, Google riceve l'indirizzo IP di chi guarda la pagina. Sotto la mappa il sito lo dice.
- Gli organizzatori hanno anche un campo `email` nell'edizione, ma **nessuna pagina pubblica lo mostra** (lo controlla `lib/structure.test.ts`).
- Nel codice, nei test e nei commit non devono comparire dati personali di giocatori, squadre o organizzatori.

## Design
Il sito segue il design system ESN (cartella `design-system`, regole in `DESIGN.md`, skill `esn-design-system`) per le parti **misurabili**, e `npm test` le controlla: se un test fallisce, il messaggio dice file e riga da correggere (`lib/design.test.ts`, `lib/sportTheme.test.ts`).
- **Colori solo da token.** Gli esadecimali stanno in un unico file, `app/esn-tokens.css` (copia del tema chiaro di `design-system/esn.css`: il test li confronta quando le due cartelle sono vicine). Il resto del codice usa `var(--…)`; le variabili `--neg-*` di `app/globals.css` sono nomi storici che puntano a quei token.
- **Il testo non usa mai i colori pieni del marchio.** Cyan, Magenta, Green e Orange su bianco non arrivano a 4,5:1: per il testo ci sono `--accent-ink`, `--t-magenta-ink`, `--t-green-ink`, `--t-orange-ink`; per errori, conferme e avvisi `--danger`, `--ok`, `--warn` (il magenta non è un colore d'errore). Gli sport hanno tre colori in `lib/sportTheme.ts`: `fill` (riempimento), `on` (testo sul riempimento) e `ink` (testo su bianco); il test ne misura il contrasto.
- **Forma.** Niente gradienti (tranne la striscia ESN, classe `esn-bar`), sfocature o ombre colorate; niente maiuscolo forzato né lettere spaziate; testo da almeno 13 px; raggi dalla scala 6 / 10 / 14 / 20 / pillola; niente emoji decorative (le bandiere e le icone degli sport sono dati scelti dagli organizzatori e restano).
- **Interazione.** Ogni controllo è alto almeno 44 px (pulsanti `.btn-*`, pulsanti con sola icona `.icon-btn`, link del menu, filtri), campi da 48 px e 16 px di testo, anello di focus arancio su link e pulsanti, `prefers-reduced-motion` spegne le animazioni. Tra un controllo e l'altro ci sono almeno 8 px, tranne nelle liste a righe con filetto di separazione (sedi, menu su telefono, classifiche), che il design system tratta come un blocco unico.
- **Font e logo.** Lato e Kelson Sans (woff2 del design system in `public/fonts/`); DM Mono, da Google Fonts in `app/layout.tsx`, resta solo per i numeri dei punteggi. Il logo ESN è in intestazione, piè di pagina, accesso e menu della console.

**Verifica.** Il 15/12/2026 le pagine pubbliche e la console (18 pagine) sono state misurate in Chrome a 360, 390, 768, 1280 e 1440 px, più 18 stati interattivi (moduli aperti, menu, modifica del punteggio, riquadri che si aprono): nessun controllo sotto i 44 px, nessun testo sotto il contrasto 4,5:1 (compresi i testi con trasparenza), nessuno scorrimento orizzontale. Questa misura **non è un test automatico** e non è nel repository: `npm test` controlla solo le regole che si leggono nel codice. Dopo una modifica grafica rilevante si può chiedere a Claude di rifarla in Chrome.

**Non allineato** (richiede un lavoro di grafica a parte, da chiedere esplicitamente):
- il tema scuro: il sito è solo chiaro;
- il testo corrente è spesso 14-15 px, mentre il design system chiede 16 px (le didascalie da 13 px sono a norma);
- la scala di spaziatura a 4 px, la colonna centrata da 760 px e la barra di navigazione in basso su telefono: il sito ha il suo impianto, pensato per un evento a squadre;
- il logo del design system porta la dicitura «Modena e Reggio Emilia»: per un evento nazionale di ESN Italy può non essere quella giusta. Se serve un logo ESN senza la sezione, si sostituiscono i due file in `public/logo/` e in `docs/assets/` e si adattano le proporzioni in `components/EsnLogo.tsx` (`npm test` dice se non tornano). Decisione di chi gestisce l'immagine di ESN Italy.

## Problemi comuni
| Problema | Cosa fare |
|---|---|
| Aprendo l'indirizzo del sito Firebase risponde «Site Not Found» | Quel sito non è pubblicato (o il progetto non c'è più). Serve pubblicarlo da chi ha accesso al progetto (vedi «Pubblicare»), oppure creare un progetto Firebase nuovo e cambiare `.firebaserc` e `.env.local` |
| `Firebase: Error (auth/invalid-api-key)` aprendo il sito con `npm run dev` (errore 500) o durante `npm run build` | Manca `.env.local` o ha i valori vuoti: `cp .env.example .env.local` e incolla i valori, oppure usa quelli finti di «Configurazione» |
| Il sito si apre ma è vuoto (nessuno sport, nessuna partita) | I valori Firebase sono finti, oppure il progetto non ha un'edizione corrente: in Firestore deve esistere `settings/current` con `editionId` (si imposta da Console → Edition → «Set as current») |
| `⨯ Another next dev server is already running.` | C'è già un `npm run dev` acceso in un altro terminale: usa quello (l'indirizzo è scritto nel messaggio) oppure chiudilo con `Ctrl+C` |
| Porta 3000 occupata da un altro programma | `npm run dev -- -p 3001` |
| `Page "/(public)/sports/[sportId]/page" is missing param … in "generateStaticParams()"` in locale, oppure la pagina di uno sport dà 404 sul sito | L'id di quello sport non è tra quelli di `SITE.sportPageIds` in `lib/siteConfig.ts`: vedi «Nuova edizione» |
| `src/index.ts(…): error TS2307: Cannot find module './_shared'` (nelle Functions) | Manca la copia del motore di punteggio: `node functions/scripts/sync-shared.mjs` oppure `cd functions && npm run build` |
| Nella console esce «Invalid email or password.» | L'account deve esistere in Firebase console → Authentication → Users: crealo lì e riprova |
| `command not found: next` o `Cannot find module` | Lancia `npm install` nella cartella del progetto (e in `functions/` per le Functions) |
| `npm install` segnala «vulnerabilities» | Sono avvisi sulle dipendenze. Non lanciare `npm audit fix --force`: può rompere il sito. Chiedi a chi mantiene il progetto |

---

# Riferimento tecnico

Da qui in poi il testo è in inglese e descrive come è fatto il progetto: stack, struttura, modello dei dati, regole di sicurezza e pubblicazione.

## National Erasmus Games — Tournament App

A web app for the **National Erasmus Games (NEG)** — a multi‑sport tournament
for Erasmus Student Network (ESN) sections. It serves two audiences from one
codebase:

- **Public site** — schedule, live scores, sport pages, overall standings and
  the organising team, for participants and spectators.
- **Admin console** — a password‑protected back office where organisers manage
  the edition, sports, sections (teams), matches, the group draw and standings.

Everything that changes from year to year (host city, dates, branding, rules,
teams, schedule…) is **data**, edited from the admin UI — not code. Running a
new edition is an admin task, not a redeploy.

🔗 **Live:** the address depends on the Firebase project you deploy to (`https://<project-id>.web.app`); see the section on deployment.

---

## Tech stack

| Area        | Choice                                                            |
|-------------|-------------------------------------------------------------------|
| Framework   | [Next.js](https://nextjs.org) 16 (App Router, Turbopack)          |
| Language    | TypeScript, React 19 (React Compiler enabled)                     |
| Styling     | Tailwind CSS v4 + plain CSS variables                             |
| Data        | Firebase **Firestore** (real‑time)                                |
| Auth        | Firebase **Auth** (email/password)                                |
| Server      | Firebase **Cloud Functions** v2 (standings recompute)             |
| Hosting     | Firebase **Hosting** (static export)                              |
| Tests       | [Vitest](https://vitest.dev) — the scoring engine is unit‑tested  |

The site is built as a **static export** (`output: 'export'`) and served from
Firebase Hosting. All live data is read from Firestore in the browser, so the
static HTML never needs to be rebuilt when results change.

---

## Quick start

### Prerequisites

- **Node.js 22+** and npm
- A **Firebase project** (Firestore + Auth + Hosting). You can reuse the
  existing `neg-app-test` project or create your own.
- The [Firebase CLI](https://firebase.google.com/docs/cli): `npm i -g firebase-tools`

### 1. Install

```bash
git clone <this-repo-url>
cd neg-app
npm install
```

### 2. Configure environment

Copy the example file and fill in your Firebase **web app** config (Firebase
console → Project settings → *Your apps* → SDK setup):

```bash
cp .env.example .env.local
```

```dotenv
# .env.local — all values are public client config (safe to expose)
NEXT_PUBLIC_FIREBASE_API_KEY=...
NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN=...
NEXT_PUBLIC_FIREBASE_PROJECT_ID=...
NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET=...
NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID=...
NEXT_PUBLIC_FIREBASE_APP_ID=...
```

> These `NEXT_PUBLIC_*` values ship in the browser bundle by design — that is
> normal for Firebase. Access control lives in the Firestore security rules and
> Auth, **not** in hiding the API key.

### 3. Run

```bash
npm run dev        # http://localhost:3000  (public site)
                   # http://localhost:3000/admin/login  (admin)
```

### 4. Create the first admin

Any user who can sign in is treated as an organiser (see
[Security](#security)). Create an account in the Firebase console
(**Authentication → Users → Add user**), then log in at `/admin/login`.

---

## Useful commands

```bash
npm run dev        # Dev server with hot reload
npm test           # Unit tests (Vitest) — scoring engine + helper modules
npm run typecheck  # tsc --noEmit
npm run build      # Production build → static export in ./out (needs .env.local or the fake values above)
```

> The site is a **static export** (`output: 'export'`). To preview a build,
> serve the generated `./out` folder with any static server — `next start`
> does not apply to exported output.

---

## Project structure

```
app/
  esn-tokens.css     ESN design-system tokens (the only file with hand-written colours)
  globals.css        Shared styles: --neg-* aliases, buttons, forms, .esn-bar stripe
  (public)/          Public site (home, schedule, sports, overall, organizers)
  admin/             Back office (login, edition, sports, sections, matches,
                     draw, standings, seed) — gated by app/admin/layout.tsx
components/          Shared + public UI components (home sections, schedule cards)
app/admin/_components/  Console building blocks: Modal (accessible dialog) and
                     FeedbackProvider (useConfirm / useNotify, instead of confirm() / alert())
lib/
  firebase.ts        Firebase SDK init (reads NEXT_PUBLIC_* env)
  auth.tsx           Auth context / useAuth()
  edition.tsx        Current-edition context / useCurrentEdition()
  hooks.ts           useEditionData — the one pattern for realtime subscriptions
  firestore/         All Firestore reads/writes; barrel index.ts + one module
                     per collection (_client.ts is private wiring)
  siteConfig.ts      Single customisation point: site name, organiser, fallbacks, sport page ids
  useEscapeKey.ts    Esc closes menus and dialogs
  time.ts            Deterministic date/time formatting helpers
  scoring/           Pure, unit-tested scoring engine (points, standings,
                     group advancement, placements, tie-breaks…)
functions/
  src/index.ts       Cloud Function: recompute standings on any match write
  src/_shared/       COPY of lib/scoring + types/index.ts (domain.ts), used server-side (see note below)
firestore.rules      Security rules (checked by lib/firestoreRules.test.ts and, on GitHub, by tests/rules/ on the emulator)
.github/workflows/ci.yml  Lint, typecheck, tests, builds, rules tests and accessibility/layout check on every pull request and push to main
SECURITY.md / CONTRIBUTING.md  How to report a problem / how to contribute
firebase.json        Hosting / Functions / Firestore / emulators config (npm run emulators)
types/index.ts       Shared TypeScript types (Edition, Sport, Section, Match…)
docs/                ARCHITECTURE.md and FEATURES.md (feature → code map)
AGENTS.md            Conventions for AI coding agents
```

### The scoring engine is shared, and it's the source of truth

`lib/scoring/` (client) and `functions/src/_shared/` (server) must stay in sync
— the Cloud Function recomputes standings as a safety net using the same logic.
After changing anything under `lib/scoring/`, mirror it:

```bash
node functions/scripts/sync-shared.mjs
```

The engine is covered by Vitest tests — **run `npm test` before committing
scoring changes.**

---

## Data model

All collections live in Firestore. The "which edition is live" pointer is the
singleton `settings/current`.

| Collection         | Holds                                                         |
|--------------------|---------------------------------------------------------------|
| `editions/{id}`    | Year, city, dates, branding, rules link, venues, organisers…  |
| `settings/current` | `{ editionId }` — the edition the public site displays         |
| `sports/{id}`      | A sport: scoring rules, groups, advancement, points table     |
| `sections/{id}`    | A team / ESN section (name, country, flag)                    |
| `matches/{id}`     | A fixture: sport, two sections, datetime, venue, stage, score |
| `standings/{editionId}` | Computed standings (overall + per sport)                 |
| `draws/{editionId}`| Group-draw slot → section assignments                          |
| `auditLog/{id}`    | Append-only admin action log — the admin UI appends an entry after every successful mutation |

The **2026 edition** is populated with the real tournament results (29 ESN
sections; full group-stage and knockout matches across all four sports). Group
standings, brackets, placements and the overall leaderboard are all computed by
the scoring engine from those match documents.

---

## Running a new edition (yearly playbook)

No code changes needed:

1. **Admin → Edition** — create a new edition (year, host city, dates, opening
   ceremony, cover image, rules PDF link). Mark it **current** to flip the whole
   public site over.
2. **Admin → Sports** — add/enable the sports for this edition and their scoring
   rules and final-placement points table.
3. **Admin → Sections** — add the participating ESN sections (teams).
4. **Admin → Draw** — assign sections to group slots, then *apply* the draw to
   generate/seed matches.
5. **Admin → Matches** — schedule fixtures (date, time, venue, stage).
6. **During the event** — enter scores in **Matches**; standings recompute
   automatically (client-side and via the Cloud Function safety net).

The rules PDF is read from `/public/rules/` — drop the new year's PDF there and
point the edition's *rules URL* at it (e.g. `/rules/NEG 2027 Rulebook.pdf`).

---

## Deployment (Firebase)

```bash
firebase login
firebase use <your-project-id>          # e.g. neg-app-test

# Hosting (static site)
npm run build && firebase deploy --only hosting

# Security rules
firebase deploy --only firestore:rules

# Cloud Functions (standings recompute)
firebase deploy --only functions
```

`firebase.json` is already configured: Hosting serves `./out`, Functions deploy
from `./functions` (Node 22), and the emulator suite is wired for local dev
(`firebase emulators:start`).

---

## Security

The Firestore rules give **public read** access (the site is public) and allow
**writes to any signed-in user**. This is a deliberate single-organisation
model: there is one admin role, and every authenticated organiser may edit the
shared dataset.

⚠️ **Before opening sign-up to the public**, harden this — see the commented
guidance at the top of [`firestore.rules`](./firestore.rules): gate writes on a
custom `admin` claim and/or disable public email/password sign-up in the
Firebase console. Until then, only hand out credentials to trusted organisers.

---

## Contributing / maintenance notes

- **Branch off `main`**, open a PR. Keep changes scoped.
- **Run `npm test`, `npm run lint`, `npm run typecheck` and `npm run build`** before pushing; all must be green (GitHub runs them too). See `CONTRIBUTING.md`.
- Console code never calls `confirm()` / `alert()` or defines `<style>` blocks; `lib/structure.test.ts` enforces it.
- The codebase targets the **React Compiler** — avoid `setState` directly in an
  effect body and `try/finally` in components (the compiler can't optimise them;
  prefer derived state, the during-render adjust pattern, or cleanup-time resets).
- Keep `lib/scoring/` and `functions/src/_shared/` in sync (see above).
- Yearly/variable content belongs in the `edition` document, not in code, with a
  sensible fallback for when a field is unset.

---

## License

Released under the [MIT License](./LICENSE).
