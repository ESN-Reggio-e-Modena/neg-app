# Sicurezza

## Cosa è pubblico per natura
I valori `NEXT_PUBLIC_FIREBASE_*` (la configurazione del client web di Firebase) finiscono dentro il sito e quindi sono pubblici: non sono un segreto. La sicurezza dei dati sta nelle regole di `firestore.rules` e nell'accesso con password degli organizzatori. Le **chiavi di servizio** (file `…-firebase-adminsdk-….json`) invece non servono a questo progetto e non devono mai finire nel repository.

## Come segnalare un problema
Se trovi un problema di sicurezza (per esempio un modo per scrivere dati senza essere organizzatore, o un segreto finito per sbaglio nel codice), **non aprire una segnalazione pubblica** e non scrivere i dettagli in una Pull Request.

Usa la segnalazione privata di GitHub: nella pagina del repository, scheda **Security** → **Report a vulnerability**. Così la segnalazione la vede solo chi gestisce il progetto.

Scrivi cosa hai visto, come si ripete e quale effetto ha. Non allegare dati personali di giocatori, squadre o organizzatori.

## Cosa non c'è
- Il sito non usa cookie propri né strumenti di analisi.
- Non ci sono versioni diverse da supportare: la correzione va su `main`.

## Limiti noti
I limiti di sicurezza già conosciuti (per esempio chi può scrivere nel database) sono elencati nel README, sezione «Limiti noti».
