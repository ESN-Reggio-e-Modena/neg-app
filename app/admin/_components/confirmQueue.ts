// Coda di richieste di conferma, pura (senza React): una finestra alla volta, in ordine.
// FeedbackProvider la mostra; i test la provano da soli.

export interface ConfirmOptions {
  message: string;
  title?: string;
  confirmLabel?: string;
  /** Azione che cancella o sostituisce dati: il pulsante di conferma è rosso. */
  danger?: boolean;
}

export interface ConfirmQueue {
  /** Chiede conferma; la promessa si risolve con la risposta (true = confermato). */
  ask(options: ConfirmOptions): Promise<boolean>;
  /** La richiesta oggi visibile, o null. */
  current(): ConfirmOptions | null;
  /** Risponde alla richiesta visibile e passa alla successiva. Senza richieste non fa nulla. */
  answer(ok: boolean): void;
  /** Risolve con false tutte le richieste (per esempio quando la console si chiude). */
  cancelAll(): void;
  subscribe(listener: () => void): () => void;
}

interface Pending { options: ConfirmOptions; resolve: (ok: boolean) => void }

export function createConfirmQueue(): ConfirmQueue {
  let pending: Pending[] = [];
  const listeners = new Set<() => void>();
  const notify = () => listeners.forEach((l) => l());

  return {
    ask(options) {
      return new Promise<boolean>((resolve) => {
        pending = [...pending, { options, resolve }];
        notify();
      });
    },
    current: () => pending[0]?.options ?? null,
    answer(ok) {
      const first = pending[0];
      if (!first) return;
      pending = pending.slice(1);
      first.resolve(ok);
      notify();
    },
    cancelAll() {
      const all = pending;
      pending = [];
      all.forEach((p) => p.resolve(false));
      if (all.length > 0) notify();
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => { listeners.delete(listener); };
    },
  };
}
