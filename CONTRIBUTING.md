# Come contribuire

Questo progetto è il sito e la console dei National Erasmus Games. Chi scrive di solito non è uno sviluppatore: va bene, il README spiega tutto in italiano semplice.

## Prima di proporre una modifica
Lancia i tre controlli e controlla che finiscano **senza errori**:

```bash
npm test
npm run lint
npm run typecheck
```

Se hai toccato il motore di punteggio (`lib/scoring/`) o le Cloud Functions, lancia anche `node functions/scripts/sync-shared.mjs` e `cd functions && npm run build`. Su GitHub gli stessi controlli partono da soli a ogni modifica.

## Regole del progetto
Stanno in [CLAUDE.md](CLAUDE.md) (in italiano) e [AGENTS.md](AGENTS.md) (in inglese). Le più importanti:
- niente segreti, chiavi di servizio o dati personali nel codice, nei test o nei commit;
- non allentare `firestore.rules`;
- il motore di punteggio (`lib/scoring/`) si cambia solo con i test;
- i colori vengono solo dai token ESN, mai scritti a mano.

## Messaggi di commit
In italiano, chiari: che cosa cambia e perché. Un commit per argomento.

## L'indirizzo email nei commit
Ogni commit porta l'email di chi l'ha fatto, e resta nella storia per sempre. Usa l'indirizzo «noreply» di GitHub (in GitHub: Settings → Emails, l'indirizzo che finisce con `users.noreply.github.com`) e impostalo nel repository:

```bash
git config user.email "<email-noreply>"
```

## Togliere un'email dalla storia (solo chi gestisce il repository)
Se un indirizzo personale è finito nei commit vecchi, l'unico modo per toglierlo è **riscrivere la storia**. È un'operazione distruttiva: la fa solo chi gestisce il repository, con una copia di sicurezza, e dopo tutti devono clonare di nuovo il progetto.

1. Fai una copia di sicurezza: `git clone --mirror <indirizzo-del-repository> copia-di-sicurezza.git`.
2. In una cartella a parte scrivi un file `mappa.txt` con una riga per ogni indirizzo da sostituire, nel formato `Nome Cognome <email-noreply> <vecchia-email>`.
3. Con [`git filter-repo`](https://github.com/newren/git-filter-repo) lancia `git filter-repo --mailmap mappa.txt` dentro un clone nuovo.
4. Controlla il risultato: `git log --format='%ae' | sort -u` deve mostrare solo gli indirizzi voluti.
5. Pubblica con `git push --force --all` e avvisa chi lavora sul progetto di clonarlo di nuovo.

Anche così, le copie e i fork già fatti prima conservano la vecchia storia.
