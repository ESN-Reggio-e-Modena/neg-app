<img src="docs/assets/esn-logo.svg" alt="ESN" width="120">

# National Erasmus Games: app dei tornei (template)

Template pubblico per gestire un **torneo multi-sport** con un sito pubblico in
diretta e una console di amministrazione protetta da password. Nasce per i
National Erasmus Games (NEG) e mantiene il design system e il marchio ESN,
mentre tutto ciò che cambia ogni anno — città, date, squadre, sedi, partner,
calendario, risultati — sono **dati in Firestore**, modificabili dalla console.

- **Sito pubblico** (`/`): home con conto alla rovescia, partite in diretta,
  calendario, pagine per sport (classifiche, tabellone, regolamento), classifica
  generale, organizzatori.
- **Console** (`/admin`): edizione, sport, sezioni (squadre), sorteggio gironi,
  partite e punteggi, ricalcolo classifiche, registro delle modifiche, dati di
  prova.
- **Struttura facile da rivedere**: motore di punteggio puro in `lib/scoring/`
  condiviso con una Cloud Function, accesso a Firestore isolato in
  `lib/firestore/`, test di controllo, verifiche di accessibilità e CI a ogni
  modifica.

English? Read [README.md](README.md).

> Sei un bot o un agente? Leggi prima [AGENTS.md](AGENTS.md) e [CLAUDE.md](CLAUDE.md).

## Usare questo template

1. Su GitHub premi **Use this template → Create a new repository** (oppure
   `gh repo create my-tournament --template ESN-Reggio-e-Modena/neg-app`).
2. Clona il tuo nuovo repository e installa:
   ```bash
   git clone <indirizzo-del-tuo-repository>
   cd <cartella>
   npm install
   npm ci --prefix functions   # dipendenze delle Cloud Functions (servono per pubblicarle)
   ```
3. **Provalo in locale con dati finti** (senza un progetto Firebase):
   ```bash
   npm run emulators        # terminale 1: emulatori Auth + Firestore
   npm run dev:emulators    # terminale 2: sito su http://localhost:3000
   ```
   - Apri il pannello degli emulatori su <http://127.0.0.1:4000> →
     Authentication → «Add user» (per esempio `demo@example.org` con una
     password).
   - Dai all'utente il ruolo di amministratore:
     `npm run admin:grant -- demo@example.org --emulator`
   - Entra su `/admin/login`, apri `/admin/seed` e premi «Seed demo data»:
     crea l'edizione finta `demo` (NEG 2027, Exampleville) per riempire tutte le
     pagine.
   - Servono Java 21 o più recente e la Firebase CLI (`npm i -g firebase-tools`).
4. **Collega il tuo progetto Firebase**:
   ```bash
   cp .env.example .env.local   # incolla i valori della tua app web Firebase
   firebase login
   firebase use --add           # aggiungi l'id del tuo progetto (o usa --project)
   ```
   Crea un progetto Firebase con Firestore, Authentication (Email/Password),
   Hosting e Cloud Functions attivi. Le Cloud Functions v2 (`nodejs22`)
   richiedono il piano a consumo **Blaze**. Aggiungi l'app web, incolla la sua
   configurazione SDK in `.env.local` e l'id del progetto in `.firebaserc`
   (`"default": "il-tuo-progetto"`).
5. **Pubblica regole, Functions e sito**:
   ```bash
   npm run build
   firebase deploy --only firestore:rules,functions,hosting
   ```
6. **Crea il primo amministratore**:
   - Aggiungi un utente in Firebase console → Authentication → Users.
   - Accedi per le operazioni di amministrazione con Application Default
     Credentials: `gcloud auth application-default login` (oppure imposta
     `GOOGLE_APPLICATION_CREDENTIALS` su un file di servizio tenuto fuori dal
     repository).
   - Concedi il custom claim `admin`:
     ```bash
     npm run admin:grant -- organizzatore@example.org --project <id-progetto>
     ```
   - Entra su `/admin/login`. Dopo la modifica del claim l'utente deve uscire e
     rientrare, perché il claim viaggia nell'ID token.
   - **Progetto già esistente?** Concedi il claim a tutti gli organizzatori
     attuali (e falli uscire e rientrare) **prima** di pubblicare le nuove
     `firestore.rules`: altrimenti i loro salvataggi dalla console si fermano
     finché non ricevono il claim.
7. **Personalizzalo** — vedi [Dove si cambia cosa](#dove-si-cambia-cosa).

> `/admin/seed` scrive documenti dell'edizione con id `demo` (sezioni e partite
> con id `demo-*`), ma imposta anche `settings/current` su `demo` e usa gli id
> fissi degli sport (`sp-futsal`, `sp-volleyball`, `sp-basket`, `sp-beach`):
> si rifiuta di partire se un'altra edizione possiede uno di quegli sport. Non
> usarlo su un progetto di produzione con edizioni vere.

## Cosa serve
- **Node.js 22 o più recente** (con `npm`): `node -v` dice quale hai.
- **Git** e un account GitHub.
- I **sei valori di configurazione Firebase** del tuo progetto per collegare il
  sito a dati veri (sono pubblici, vedi «Configurazione»). Senza si può provare
  tutto con gli emulatori.
- Per entrare nella console: un **account organizzatore** con il claim `admin`.
- Per pubblicare: la **Firebase CLI** (`npm install -g firebase-tools`) e un
  account Google con permesso sul progetto.

## Primo avvio
Per sviluppare senza toccare dati veri usa gli emulatori (vedi «Prove in locale
con dati finti»): `npm run emulators` e `npm run dev:emulators`.

Per collegarti a un progetto Firebase vero:
```bash
cp .env.example .env.local     # incolla i valori Firebase (vedi «Configurazione»)
npm run dev                    # apri http://localhost:3000
```
- Il sito è su <http://localhost:3000> e la console su <http://localhost:3000/admin/login>.
- Se la porta 3000 è occupata: `npm run dev -- -p 3001`.
- Con `.env.local` il sito legge e scrive i **dati veri** del progetto: per
  provare senza rischi usa gli emulatori. Il sito pubblicato e `npm run build`
  non sono mai collegati agli emulatori.

## Dove si cambia cosa
| Voglio cambiare… | Dove |
|---|---|
| Nome del sito, sigla, seconda parola del marchio («ITALY»), organizzatore, valori di riserva (anno, paese), id degli sport con pagina pubblica | **`lib/siteConfig.ts`**: punto unico di personalizzazione (si prova con `npm test`) |
| Anno, città, date, cerimonia di apertura, descrizione, slogan, sedi, organizzatori, partner, link al regolamento | Console → **Edition** (`/admin/edition`), dati in `editions/{id}`. Il PDF del regolamento si mette in `public/rules/` (poi il sito va ripubblicato) e il suo indirizzo si scrive nell'edizione |
| Quale edizione vede il pubblico | Console → Edition → «Set as current» (`settings/current`) |
| Sport: nome, gironi, quante squadre passano, punti per vittoria e pareggio | Console → **Sports** (`/admin/sports`) |
| Punti per piazzamento (9, 6, 4, 3, 2, 1) | Console → Sports → tabella dei punti; valori di partenza in `DEFAULT_POINTS_TABLE` (`lib/scoring/types.ts`) |
| Squadre (sezioni): nome, paese, bandiera, sport | Console → **Sections** (`/admin/sections`) |
| Sorteggio dei gironi | Console → **Draw** (`/admin/draw`) |
| Partite, orari, campi, risultati | Console → **Matches** (`/admin/matches`). Le classifiche si ricalcolano da sole |
| Regole di calcolo (punti, spareggi, tabellone, piazzamenti) | `lib/scoring/`, spiegate in `RULES.md`. Solo con i test |
| Testi fissi del sito | `components/public/*.tsx`, `components/Navbar.tsx`, `components/Footer.tsx`, `app/(public)/**/page.tsx`; titolo della scheda in `app/layout.tsx` |
| Colori, font, logo | Token ESN in `app/esn-tokens.css` (non si cambiano a mano), stili condivisi in `app/globals.css`; font in `public/fonts/`; logo ESN in `public/logo/` e `components/EsnLogo.tsx`; logo e icona dell'app in `public/logo.png` e `public/Favicon.png` |
| Partner e loro loghi | Console → Edition → Partners (`logoUrl`). Se servi tu le immagini, mettile in `public/partners/` |
| Regolamento PDF | Metti il PDF in `public/rules/`, ricostruisci e ripubblica, poi scrivi il percorso nell'edizione |
| Pagine degli sport | `app/(public)/sports/[sportId]/`; gli id ammessi sono in `SITE.sportPageIds` (`lib/siteConfig.ts`), poi ricostruisci il sito |
| Progetto Firebase | `.firebaserc` e `.env.local` |
| Regole di sicurezza del database | `firestore.rules` (le scritture richiedono il claim `admin`) |
| Ricalcolo delle classifiche sul server | `functions/src/recompute.ts` e `functions/src/index.ts` |
| Licenza e note sul marchio | `LICENSE` e le note sul marchio qui sotto |

Quello che sta nella console si cambia dal sito, senza ripubblicare. Tutto il
resto è codice: dopo la modifica va ricostruito e ripubblicato.

## Configurazione
Le impostazioni stanno in **`.env.local`**, solo sul tuo computer e mai in git
(il modello è `.env.example`). Sono i valori del **client web** di Firebase e
sono pubblici per natura, perché finiscono dentro il sito: la sicurezza sta nelle
regole di `firestore.rules` e nell'accesso con password, non nel nascondere
questi valori.

| Variabile | Cosa è |
|---|---|
| `NEXT_PUBLIC_FIREBASE_API_KEY` | Chiave del client web |
| `NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN` | Dominio dell'accesso con password (di solito `<progetto>.firebaseapp.com`) |
| `NEXT_PUBLIC_FIREBASE_PROJECT_ID` | Nome del tuo progetto Firebase |
| `NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET` | Spazio file del progetto |
| `NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID` | Numero del progetto |
| `NEXT_PUBLIC_FIREBASE_APP_ID` | Identificativo dell'app web |

I valori si leggono in Firebase console → Impostazioni progetto → «Le tue app» →
configurazione SDK. **Mai** metterci chiavi di servizio (i file
`…-firebase-adminsdk-….json`): non vanno nella repo.

Per provare l'interfaccia o la build **senza** un progetto vero ci sono valori
finti: il sito si apre ma resta vuoto.
```bash
NEXT_PUBLIC_FIREBASE_API_KEY=fake-api-key \
NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN=localhost \
NEXT_PUBLIC_FIREBASE_PROJECT_ID=demo-neg \
NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET=demo-neg.appspot.com \
NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID=000000000000 \
NEXT_PUBLIC_FIREBASE_APP_ID=1:000000000000:web:0000000000000000 \
npm run build
```

## Prove in locale con dati finti (emulatori)
Per provare la console e salvare cose **senza toccare il progetto vero** si usano
gli emulatori Firebase: un finto database e un finto accesso sul tuo computer,
che si svuotano quando li spegni. Servono la Firebase CLI
(`npm install -g firebase-tools`) e Java 21 o più recente. Non serve fare
`firebase login`.

1. In un terminale: `npm run emulators`. Lascialo acceso; il pannello è su
   <http://127.0.0.1:4000>.
2. In un secondo terminale: `npm run dev:emulators`. Apre il sito su
   <http://localhost:3000> collegato agli emulatori (non richiede `.env.local`:
   i valori finti scritti nello script hanno la precedenza su quelli del file).
3. Nel pannello → Authentication → «Add user»: crea un utente qualsiasi (per
   esempio `demo@example.org` con una password a tua scelta).
4. Concedi il ruolo di amministratore all'utente dell'emulatore:
   `npm run admin:grant -- demo@example.org --emulator`.
5. Entra con quell'utente su `/admin/login`, apri `/admin/seed`, premi «Seed demo
   data» e conferma. Ora il sito ha sport, squadre e partite finte e puoi
   provare tutta la console. È l'unico caso in cui `/admin/seed` è sicuro.
6. (Facoltativo) Con gli emulatori e `dev:emulators` accesi,
   `node scripts/smoke-emulators.mjs` crea da solo l'utente di prova con il
   claim, entra, lancia il seed e controlla 16 route (tutte le pagine pubbliche
   e quelle della console, più la scheda Bracket) a 360/768/1280 px con i dati
   caricati (axe, layout, errori in console, ricalcolo classifiche). Serve
   `npm install --no-save playwright@1.66.0 axe-core@4.14.1`. Prima di scrivere
   verifica che il sito stia davvero usando gli emulatori e altrimenti si ferma.

Per spegnere tutto `Ctrl+C` nei due terminali.

## Pubblicare
Non c'è pubblicazione automatica: si pubblica a mano, da chi ha accesso al
progetto Firebase, con `firebase login`, `firebase use --add`, `npm run build` e
`firebase deploy --only hosting` (e `--only firestore:rules` / `--only
functions` per regole e Functions; prima installa le dipendenze con
`npm ci --prefix functions`). Per cambiare risultati o partite **non serve
ripubblicare**: basta la console. Si ripubblica solo quando cambia il codice.
`firebase deploy` aggiorna il sito reale: controlla che il progetto attivo sia
quello giusto. Passi completi nel [README.md](README.md).

## Script
| Comando | Cosa fa |
|---|---|
| `npm run dev` | Sito in locale su <http://localhost:3000> (serve `.env.local`) |
| `npm run emulators` | Accende gli emulatori Firebase (finto database e finto accesso). Serve la Firebase CLI e Java |
| `npm run dev:emulators` | Come `npm run dev`, ma collegato agli emulatori con valori finti |
| `npm run build` | Costruisce il sito statico nella cartella `out/` |
| `npm test` | Test automatici (Vitest) |
| `npm run test:watch` | Come `npm test`, ma si rilancia a ogni modifica |
| `npm run lint` | Controllo dello stile e delle regole del codice (ESLint) |
| `npm run typecheck` | Controllo dei tipi (TypeScript) |
| `npm run test:rules` | Prova `firestore.rules` sull'emulatore (serve Java 21 e la Firebase CLI) |
| `npm run admin:grant -- <email> [--project <id>] [--revoke] [--emulator]` | Concede o toglie il claim `admin` (ADC per un progetto vero, REST locale con `--emulator`) |
| `node scripts/a11y-check.mjs` | Controlla accessibilità (axe) e layout delle pagine pubbliche e di `/admin/login` costruite in `out/` |
| `node scripts/smoke-emulators.mjs` | Prova completa con gli emulatori (login, seed, 16 route, scheda Bracket) |
| `node functions/scripts/sync-shared.mjs` | Copia il motore di punteggio e i tipi in `functions/src/_shared/`. `--help` spiega scopo, uso ed esempio |
| `cd functions && npm run build` | Lancia la copia di sopra e controlla i tipi delle Functions |
| `cd functions && npm test` | Test delle Cloud Functions (Vitest) |
| `cd functions && npm run serve` | Prova le Functions con l'emulatore |
| `cd functions && npm run logs` | Legge i log delle Functions pubblicate |
| `cd functions && npm run deploy` | **Pubblica** le Functions sul progetto attivo: verifica prima l'id del progetto |

Ogni script in `functions/scripts/` e `scripts/grant-admin.mjs` risponde a
`--help` senza fare altro.

## Nuova edizione
Si fa quasi tutta dalla console, senza cambiare il codice:
1. **Admin → Edition**: crea la nuova edizione (anno, città, date, cerimonia,
   immagine, percorso del regolamento) e impostala come **current**.
2. **Admin → Sports**: aggiungi o attiva gli sport dell'edizione con gironi,
   regole di punteggio e tabella dei piazzamenti.
3. **Admin → Sections**: aggiungi le sezioni partecipanti (squadre).
4. **Admin → Draw**: assegna le sezioni ai posti dei gironi e applica il sorteggio.
5. **Admin → Matches**: inserisci le partite (data, ora, sede, fase).
6. **Durante l'evento**: inserisci i punteggi in **Matches**; le classifiche si
   ricalcolano da sole.

Da controllare nel codice prima di aprire l'edizione:
- **Pagine degli sport.** Esistono solo per gli id elencati in
  `SITE.sportPageIds` di `lib/siteConfig.ts` (di partenza `sp-futsal`,
  `sp-volleyball`, `sp-basket`, `sp-beach`). La console dà ai nuovi sport un id
  casuale: aggiungi quell'id alla lista e ricostruisci il sito.
- **Anno nell'intestazione.** «NEG ITALY 20 27» segue l'anno dell'edizione
  corrente: se manca usa `SITE.fallbackYear` in `lib/siteConfig.ts`. Anche la
  seconda parola del marchio («ITALY») sta lì.
- **Nessun valore di un'edizione nel codice.** Città, sedi, partner e
  regolamento vengono sempre dall'edizione. Se un campo è vuoto il sito non
  inventa nulla: la città non si scrive, i partner sono solo chi organizza e il
  link al regolamento non compare. Ricordati di compilare **Rules PDF URL** in
  `/admin/edition` e di mettere il PDF in `public/rules/`.
- **Dati di prova.** `/admin/seed` (non compare nel menu) sostituisce i dati
  dell'edizione con id `demo` con dati di prova, la imposta come corrente
  (`settings/current`) e usa gli id fissi degli sport (`sp-*`, rifiutandosi se
  appartengono a un'altra edizione): non usarla sul progetto con i dati veri.

## Test
| Comando | Cosa controlla |
|---|---|
| `npm test` | Motore di punteggio, funzioni di supporto, colori ESN (`lib/brand.test.ts`), loghi (`components/EsnLogo.test.ts`), regole di grafica (`lib/design.test.ts`) e contrasto degli sport (`lib/sportTheme.test.ts`), più i test di struttura e standard del repository. Non usa Firebase né la rete |
| `npm run lint` | Stile e regole del codice, comprese quelle di React Compiler |
| `npm run typecheck` | Controllo dei tipi |
| `npm run build` | Costruzione del sito in `out/` (serve `.env.local` o i valori finti) |
| `cd functions && npm run build` | Copia del motore e controllo dei tipi delle Functions |
| `cd functions && npm test` | Test delle Cloud Functions (`functions/test/recompute.test.ts`) |
| `node scripts/a11y-check.mjs` | Accessibilità (axe) e layout a 360/768/1280 px delle pagine pubbliche e di `/admin/login` in `out/`; serve `npm install --no-save playwright@1.66.0 axe-core@4.14.1`. Non vede la console con dati |
| `node scripts/smoke-emulators.mjs` | Con emulatori e `dev:emulators` accesi: login, seed, ricalcolo classifiche e controllo di 16 route più la scheda Bracket a 360/768/1280 px con i dati di prova. Si ferma se il sito non è collegato agli emulatori; scrive solo nell'emulatore. Non gira in CI |
| `npm run test:rules` | Prova le regole di `firestore.rules` contro l'emulatore di Firestore. Serve **Java 21** e la Firebase CLI; non fa parte di `npm test` e gira su GitHub (`.github/workflows/ci.yml`). `npm test` ha già un controllo statico delle regole (`lib/firestoreRules.test.ts`) |

A ogni pull request e a ogni push su `main` gli stessi controlli (lint, tipi,
test, build del sito e test/build delle Functions, prove delle regole, controllo
di accessibilità e layout) partono da soli. `npm test`, `npm run lint` e
`npm run typecheck` devono finire senza errori prima di salvare una modifica;
prima di pubblicare lancia anche `npm run build`. Le pagine non hanno test di
componente: dopo una modifica apri il sito e guardalo, da telefono e da
computer. Dettagli in [docs/QUALITY.md](docs/QUALITY.md).

## Limiti noti
- **Le scritture richiedono il claim `admin`.** Le regole (`firestore.rules`)
  permettono la lettura pubblica e riservano scritture e registro delle
  modifiche a chi ha il custom claim `admin`. Senza claim un utente collegato
  legge ma non scrive. Concedilo con `npm run admin:grant`; puoi anche
  disattivare la registrazione libera in Firebase console → Authentication.
- **Le prove delle regole sull'emulatore richiedono Java 21** e la Firebase CLI:
  `npm run test:rules`. Se `java` non è nel PATH ma Java è installato con
  Homebrew: `export JAVA_HOME=$(brew --prefix openjdk@21)/libexec/openjdk.jdk/Contents/Home; export PATH="$JAVA_HOME/bin:$PATH"`.
- **La console (`/admin`) non è coperta dai controlli automatici di GitHub oltre
  alla pagina di accesso `/admin/login`**: le altre pagine stanno dietro il login
  e serve un database. In locale si provano con gli emulatori e
  `node scripts/smoke-emulators.mjs`; dopo una modifica alla console aprila
  comunque e guardala a mano.
- **Le pagine pubbliche degli sport esistono solo per gli id elencati in
  `lib/siteConfig.ts`.** Uno sport nuovo non ha pagina finché non si aggiunge il
  suo id.
- **Circa 830 stili sono scritti dentro i componenti** (`style={{ … }}`) invece
  che in file CSS. Funziona, ma rende più difficile cambiare la grafica. I
  blocchi `<style>` interi sono già stati spostati in file `.css`.
- **Il sito è solo a tema chiaro.**
- **Dati di prova e sport fissi.** Il seed usa gli id `sp-*` attesi dalle
  pagine sport: se un'altra edizione possiede uno di quegli sport, il seed si
  rifiuta di partire. Il seed imposta anche `settings/current` su `demo`.
- **`npm audit` può segnalare avvisi su dipendenze di sviluppo** (per esempio
  `zod` da `eslint-plugin-react-compiler`): non finiscono nel sito pubblico. Non
  lanciare `npm audit fix --force`.

## Privacy
- Il sito non usa cookie propri né strumenti di analisi.
- La sezione «Venues» della home incorpora una **mappa di Google Maps**: quando
  si carica, Google riceve l'indirizzo IP di chi guarda la pagina. Sotto la
  mappa il sito lo dice.
- Gli organizzatori hanno un campo `email` nell'edizione, ma **nessuna pagina
  pubblica lo mostra** (lo controlla `lib/structure.test.ts`).
- Nel codice, nei test e nei commit non devono comparire dati personali di
  giocatori, squadre o organizzatori.

## Design
Il sito segue il design system ESN per le parti **misurabili**, e `npm test` le
controlla: se un test fallisce, il messaggio dice file e riga da correggere
(`lib/design.test.ts`, `lib/sportTheme.test.ts`).

- **Colori solo da token.** Gli esadecimali stanno in un unico file,
  `app/esn-tokens.css`. Il resto del codice usa `var(--…)`; le variabili
  `--neg-*` di `app/globals.css` sono nomi storici che puntano a quei token.
- **Il testo non usa mai i colori pieni del marchio.** Cyan, Magenta, Green e
  Orange su bianco non arrivano a 4,5:1: per il testo ci sono `--accent-ink`,
  `--t-magenta-ink`, `--t-green-ink`, `--t-orange-ink`; per errori, conferme e
  avvisi `--danger`, `--ok`, `--warn`. Gli sport hanno tre colori in
  `lib/sportTheme.ts` (`fill`, `on`, `ink`) e il test ne misura il contrasto.
- **Forma.** Niente gradienti (tranne la striscia ESN, classe `esn-bar`),
  sfocature o ombre colorate; niente maiuscolo forzato né lettere spaziate;
  testo da almeno 13 px; raggi dalla scala 6 / 10 / 14 / 20 / pillola; niente
  emoji decorative (le bandiere e le icone degli sport sono dati scelti dagli
  organizzatori e restano).
- **Interazione.** Ogni controllo è alto almeno 44 px (pulsanti `.btn-*`,
  pulsanti con sola icona `.icon-btn`, link del menu, filtri), campi da 48 px e
  16 px di testo, anello di focus arancio su link e pulsanti,
  `prefers-reduced-motion` spegne le animazioni.
- **Font e logo.** Lato e Kelson Sans (woff2 in `public/fonts/`); DM Mono, da
  Google Fonts in `app/layout.tsx`, resta solo per i numeri dei punteggi. Il
  logo ESN è in intestazione, piè di pagina, accesso e menu della console.

**Licenza e marchio.** La licenza MIT copre il codice. Il nome e i loghi ESN,
`public/logo/`, `docs/assets/`, Kelson Sans e le illustrazioni degli sport
restano di chi li possiede e non vengono relicenziati dalla MIT; Lato è sotto
SIL Open Font License (vedi [NOTICE.md](NOTICE.md)). Sostituiscili se usi il
template fuori da ESN. I file del logo ESN in questo template riportano la
dicitura della sezione; se serve un logo senza sezione, sostituisci i file
ufficiali in `public/logo/` e `docs/assets/` mantenendo le proporzioni attese da
`components/EsnLogo.tsx` (`npm test` dice se non tornano).

**Non allineato** (richiede un lavoro di grafica a parte):
- il tema scuro;
- il testo corrente è spesso 14-15 px, mentre il design system chiede 16 px (le
  didascalie da 13 px sono a norma);
- la scala di spaziatura a 4 px, la colonna centrata da 760 px e la barra di
  navigazione in basso su telefono: il sito ha il suo impianto, pensato per un
  evento a squadre.

## Problemi comuni
| Problema | Cosa fare |
|---|---|
| `Firebase: Error (auth/invalid-api-key)` aprendo il sito con `npm run dev` o durante `npm run build` | Manca `.env.local` o ha valori vuoti: `cp .env.example .env.local` e incolla i valori, oppure usa quelli finti di «Configurazione» |
| Il sito si apre ma è vuoto | I valori Firebase sono finti, oppure il progetto non ha un'edizione corrente: in Firestore deve esistere `settings/current` con `editionId` (Console → Edition → «Set as current») |
| Nella console un salvataggio dà «Missing or insufficient permissions» / permission denied | All'utente manca il claim `admin`: eseguilo con `npm run admin:grant -- <email> --project <id>` (o `--emulator` in locale), poi fai uscire e rientrare l'account |
| `⨯ Another next dev server is already running.` | C'è già un `npm run dev` acceso in un altro terminale: usa quello o chiudilo con `Ctrl+C` |
| Porta 3000 occupata da un altro programma | `npm run dev -- -p 3001` |
| `Page "/(public)/sports/[sportId]/page" is missing param … in "generateStaticParams()"` in locale, oppure la pagina di uno sport dà 404 | L'id di quello sport non è tra quelli di `SITE.sportPageIds` in `lib/siteConfig.ts`: vedi «Nuova edizione» |
| `src/index.ts(…): error TS2307: Cannot find module './_shared'` (nelle Functions) | Manca la copia del motore di punteggio: `node functions/scripts/sync-shared.mjs` oppure `cd functions && npm run build` |
| Nella console esce «Invalid email or password.» | L'account deve esistere in Firebase console → Authentication → Users: crealo lì e riprova |
| `command not found: next` o `Cannot find module` | Lancia `npm install` nella cartella del progetto (e in `functions/` per le Functions) |
| `npm install` segnala «vulnerabilities» | Sono avvisi sulle dipendenze. Non lanciare `npm audit fix --force`: può rompere il sito |

---

## Riferimento tecnico

Il riferimento completo in inglese (stack, struttura, modello dei dati, regole
di sicurezza, pubblicazione, mappa per la revisione) è in [README.md](README.md).
In breve:

- **Stack**: Next.js 16 (App Router, export statico), React 19 + React Compiler,
  TypeScript, Tailwind v4 + CSS, Firebase (Firestore, Auth, Hosting, Cloud
  Functions v2), Vitest.
- **Dati**: tutte le collezioni stanno in Firestore; `settings/current` indica
  l'edizione pubblica. Collezioni: `editions`, `settings`, `sports`, `sections`,
  `matches`, `standings`, `draws`, `auditLog`. I tipi sono in `types/index.ts`.
- **Motore di punteggio**: `lib/scoring/` è puro e condiviso con la Cloud
  Function tramite `node functions/scripts/sync-shared.mjs` (copia generata in
  `functions/src/_shared/`, non si modifica a mano). Le regole sono in `RULES.md`.
- **Sicurezza**: lettura pubblica; scritture e registro delle modifiche solo con
  custom claim `admin` (`firestore.rules`). Il claim si gestisce con
  `scripts/grant-admin.mjs`. I valori `NEXT_PUBLIC_FIREBASE_*` sono pubblici per
  natura; le chiavi di servizio non vanno mai nel repository.
- **Architettura e mappa delle funzioni**: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md),
  [docs/FEATURES.md](docs/FEATURES.md), [docs/QUALITY.md](docs/QUALITY.md).
- **Licenza**: [MIT](./LICENSE), con le note sul marchio e sugli asset ESN sopra.
