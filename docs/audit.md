# Audit di prontezza per la produzione

Data: 2026-12-16. Ramo `audit-produzione` (9 commit sopra `main`, circa 490 righe aggiunte in 21 file). Riuso previsto: **su un nuovo progetto Firebase**, non sullo stesso. Tutto quanto segue è misurato con i comandi indicati; dove non si è potuto misurare, c'è scritto.

## Prima e dopo

| Controllo | Prima (`main`) | Dopo | Comando |
|---|---|---|---|
| Test | 164 in 32 file, 1,9 s | **171 in 32 file**, 1,9 s | `npm test` |
| Lint, tipi | 0, 0 | 0, 0 | `npm run lint`, `npm run typecheck` |
| Build (valori Firebase finti) | 0 | 0, partendo da `npm ci` e senza `out/` | `npm run build` |
| Build Functions | 0 | 0 | `cd functions && npm run build` |
| Copertura istruzioni / rami / funzioni / righe | 20,70 / 17,81 / 15,43 / 19,27 % | **21,15 / 19,25 / 16,08 / 19,75 %** | `npx vitest run --coverage` (coverage-v8 installato con `--no-save`, solo `lib`, `app`, `components`) |
| axe + overflow, 9 pagine × 360/768/1280 px | 0 problemi (strumento nuovo) | 0 problemi | `node scripts/a11y-check.mjs` |

## 1. Modularità e manutenibilità

Il motore di punteggio è puro e sincronizzato con le Functions; la configurazione di edizione sta in `lib/siteConfig.ts`. Non ci sono valori di un'edizione nei componenti (`grep` di città e partner: solo `placeholder` e commenti). Una sola duplicazione di logica di dominio, corretta.

| Gravità | `file:riga` | Evidenza | Stato |
|---|---|---|---|
| Importante | `lib/scoring/groups.ts:4,59` | `setsWon` era definita anche in `sets.ts`: una regola sui set andava cambiata in due posti | Risolto, commit `fdbdeac`; test `lib/structure.test.ts:115` fallisce se torna una definizione doppia (provato sul codice di prima) |
| Minore | `app/(public)/overall/page.tsx:229`, `app/(public)/sports/[sportId]/_components/Empty.tsx:3`; `StaffList.tsx:23`, `OCList.tsx:21` | `Empty` e `initials` copiati | Backlog: duplicazione piccola, non ostacola le modifiche |

## 2. Usabilità

| Gravità | `file:riga` | Evidenza | Stato |
|---|---|---|---|
| Importante | `app/` (assenti `error.tsx`, `not-found.tsx`) | un errore di rendering o un indirizzo sbagliato mostravano la schermata generica di Next | Risolto, `19f1996`; test `lib/structure.test.ts:102` |
| Minore | `app/admin/matches/_hooks/useMatchForm.ts:75-76` | se il ricalcolo delle classifiche falliva, l'errore andava solo nella console del browser | Risolto, `19f1996`; test `lib/structure.test.ts:106` |

## 3. Accessibilità e responsive

Pagine pubbliche e `/admin/login` senza dati: nessuna violazione serious o critical (axe, WCAG 2.0/2.1 A e AA, contrasto incluso) e nessun elemento oltre il bordo a 360, 768 e 1280 px. Lo strumento rileva davvero: su una copia di `out/` con difetti inseriti a mano è uscito con codice 1 (`button-name`, `image-alt`, elemento largo 900 px). **Non verificabile:** la console `/admin` oltre il login e le pagine con dati veri (servono account e Firestore; Java assente, quindi niente emulatore). Per la console vale il test statico sulle etichette e la lettura del codice.

| Gravità | `file:riga` | Evidenza | Stato |
|---|---|---|---|
| Importante | `MatchFormModal.tsx:38-110`, `sections/page.tsx:167-186`, `sports/page.tsx:104-179` | 17 `<label>` accanto al campo ma non collegate (`htmlFor`/`id`): lo screen reader non legge il nome | Risolto, `f055f80` |
| Importante | `SetEditor.tsx:39-60`, `app/admin/matches/_components/MatchCard.tsx:79-100`, `app/admin/matches/_components/MatchRow.tsx:71-92`, `matches/page.tsx:187`, `DrawSlotGrid.tsx:84` (righe dell'`aria-label`), `RulebookReference.tsx:74`, `edition/page.tsx:74` | 10 campi senza alcun nome | Risolto, `f055f80`; test `lib/structure.test.ts:84` fallisce sul codice di `main` (verificato rimettendolo) |
| Importante | `SportPageClient.css:7` e `17-…` (il commento «KNOWN ISSUE» è alle righe 8-16) | parentesi fuori posto: regole pensate per telefono valgono a ogni larghezza; il visualizzatore PDF non si nasconde su telefono | **Aperto**: correggerlo cambia l'aspetto su desktop; il commento nel file chiede una prova con dati veri |
| Minore | `app/globals.css:521` | `overflow-x: hidden` su `html, body` nasconde gli overflow: il controllo misura gli elementi, non `scrollWidth` | Backlog |

## 4. Documentazione per agenti

`AGENTS.md` esisteva; mancavano le procedure richieste e la build con codice 0. Aggiunti (commit `ef2033e`): «How to add a module» e «How to add a test», con esempi del repository; il comando di build con i valori finti; il controllo di accessibilità. Il README rimanda ad `AGENTS.md` (`README.md:12`). Il test `lib/repoStandards.test.ts` ha rifiutato un esempio inventato: corretto il documento.

## 5. Prontezza produzione

| Gravità | `file:riga` | Evidenza | Stato |
|---|---|---|---|
| Importante | `.firebaserc:3` | progetto `neg-app-test`: su un nuovo progetto va cambiato (`firebase use <id>`, `README.md:411`) | **Aperto**: file protetto, non toccato |
| Importante | `firestore.rules:14-15` | `isAdmin()` è «utente collegato»: chi ha un account scrive i dati | **Aperto**: file protetto; limite già scritto in `README.md:149`, con la correzione indicata nel commento delle regole |
| Importante | `functions/src/index.ts` | 77 righe senza test | **Aperto**: cartella protetta |
| Importante | `lib/scoring/placements.ts:11-17` | nei tornei a set la finale è decisa dai punti totali (`scoreA > scoreB`), mentre il podio della pagina sport (`display.ts:6`) conta i set vinti: set 25-20, 10-25, 15-13 danno 2-1 ad A ma 50-58 a B, quindi classifica generale e pagina sport possono assegnare l'oro a squadre diverse | Risolto: la finale, la finale per il 3° posto e le semifinali dei tornei a set ora contano i set vinti; test in `lib/scoring/placements.test.ts` (falliscono sul codice precedente), `RULES.md` §4 aggiornato. Trovato dalla revisione finale, esisteva già su `main` |
| Minore | `README.md:218` | indirizzo «Live» del vecchio progetto | Risolto, `ef2033e` |
| Minore | `AGENTS.md` (Commands) | diceva che la build voleva valori veri | Risolto, `ef2033e` |

### Checklist finale

| Voce | Stato | Prova |
|---|---|---|
| Nessun segreto nel repository | Sì | `git grep` di chiavi e `PRIVATE KEY`: 0; `git log --all -G`: 0; `.gitignore:35-36,66-67`; unico file env tracciato: `.env.example` |
| `.env.example` con tutte le variabili | Sì | 6 `NEXT_PUBLIC_FIREBASE_*` usate nel codice = 6 nel file; `NEXT_PUBLIC_USE_EMULATORS` esclusa di proposito (commento nel file) |
| Dipendenze di produzione senza vulnerabilità | Sì | `npm audit --omit=dev`: 0 |
| Avvio e build documentati e con codice 0 | Sì | `AGENTS.md` e README «Configurazione»; `npm ci` e `npm run build` con codice 0 |
| Build riproducibile | Sì | `.nvmrc` 22, `engines >=22`, `package-lock.json`; build da zero dopo `npm ci` |
| Gestione errori | Sì | `app/error.tsx`, `app/not-found.tsx` (`19f1996`) |
| Test, lint, tipi verdi; copertura non inferiore | Sì | tabella «Prima e dopo» |
| Accessibilità pagine pubbliche, senza dati | Sì | `a11y-check.mjs`: 0 problemi (9 pagine × 3 larghezze) |
| Accessibilità e layout della console con dati | **Non verificabile** | serve account e Firestore |
| Job CI «accessibilita» | Sì | verde su GitHub nella PR n. 1 (2m19s), dopo il push; stesso comando provato in locale |
| Prove delle regole sull'emulatore | Sì, solo su GitHub | verde nel job «Regole di sicurezza» della PR n. 1 (46s); in locale non eseguibile, Java assente |
| Pronto per un nuovo progetto Firebase | **No, 2 punti aperti** | `.firebaserc:3`; regole di scrittura |

## Deviazioni dai criteri

- I 3 test di `sport.helpers.test.ts` (`43171b5`) descrivono il comportamento esistente: passano anche sul codice di prima. Li ho aggiunti perché la copertura, dopo le correzioni, era scesa (20,44 %); i 4 test nuovi in `lib/structure.test.ts` falliscono tutti sul codice di `main` (verificato rimettendolo).
- `axe-core`, `playwright` e `coverage-v8` restano fuori da `package.json`: la copertura non è un comando permanente.

- La copertura è risalita con test su codice già esistente (`sport.helpers.ts`), non con test delle pagine nuove `error.tsx` e `not-found.tsx`: nel progetto non ci sono test di componente.
- Revisione finale con un secondo lettore: 3 difetti importanti dello script di controllo (server che cade su un file mancante, overflow cieco dentro `overflow: hidden`, build vecchia non riconosciuta) e il testo dell'avviso sulle classifiche sono stati corretti, ognuno con la prova prima/dopo. Nel backlog restano solo le rifiniture minori elencate sotto.

## Backlog

Rifiniture minori dei controlli (il test delle funzioni duplicate non vede arrow function né funzioni indentate; il rilevatore di overflow non vede contenuto che esce a sinistra e usa un'attesa fissa di 1,5 s; il controllo di «build vecchia» ignora `public/` e `types/`; i test di `sport.helpers` non provano l'ordinamento per data né il caso a set; il test delle etichette non verifica che `htmlFor` e `id` coincidano; il test dei `catch` guarda solo `_hooks`; messaggio se manca axe-core; etichetta di `RulebookReference.tsx:68` non collegata; versioni di playwright/axe non fissate in `AGENTS.md`; job CI nuovo non citato nel README); test delle Functions; regole di scrittura per ruolo; `.firebaserc`; CSS delle pagine sport (con dati veri); `overflow-x` su `html, body`; duplicati `Empty` e `initials`; prova della console con emulatori in locale (serve Java).
