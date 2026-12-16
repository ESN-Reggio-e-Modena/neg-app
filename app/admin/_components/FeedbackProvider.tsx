'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import { usePathname } from 'next/navigation';
import { X } from 'lucide-react';
import Modal from './Modal';
import { createConfirmQueue, type ConfirmOptions } from './confirmQueue';

// Al posto di confirm() e alert() del browser: conferme in una finestra accessibile e avvisi nella pagina.
//   const ask = useConfirm();   if (!(await ask({ message: 'Delete?', danger: true }))) return;
//   const notify = useNotify(); notify('Could not save.', 'error');

type NoticeKind = 'error' | 'info';
interface Notice { id: number; message: string; kind: NoticeKind }
interface Feedback {
  ask: (options: ConfirmOptions) => Promise<boolean>;
  notify: (message: string, kind?: NoticeKind) => void;
}

const FeedbackContext = createContext<Feedback | null>(null);
const NOTICE_MS = 8000;
let nextNoticeId = 1;

export function FeedbackProvider({ children }: { children: React.ReactNode }) {
  const [queue] = useState(createConfirmQueue);
  const current = useSyncExternalStore(queue.subscribe, queue.current, queue.current);
  const [notices, setNotices] = useState<Notice[]>([]);

  // Il layout della console resta montato quando si cambia pagina: la pulizia dell'effetto parte a ogni
  // cambio di percorso e alla chiusura, così nessuna conferma resta aperta (e nessuna scrittura parte) per una pagina che non c'è più.
  const pathname = usePathname();
  useEffect(() => () => queue.cancelAll(), [queue, pathname]);

  const dismiss = useCallback((id: number) => setNotices((list) => list.filter((n) => n.id !== id)), []);
  const notify = useCallback((message: string, kind: NoticeKind = 'error') => {
    const id = nextNoticeId++;
    setNotices((list) => [...list, { id, message, kind }]);
    setTimeout(() => dismiss(id), NOTICE_MS);
  }, [dismiss]);

  const value = useMemo<Feedback>(() => ({ ask: queue.ask, notify }), [queue, notify]);

  return (
    <FeedbackContext.Provider value={value}>
      {children}

      <Modal open={current !== null} title={current?.title ?? 'Please confirm'} onClose={() => queue.answer(false)}>
        <div style={{ padding: 24, display: 'flex', flexDirection: 'column', gap: 20 }}>
          <p style={{ margin: 0, lineHeight: 1.5 }}>{current?.message}</p>
          <div style={{ display: 'flex', gap: 12, justifyContent: 'flex-end', flexWrap: 'wrap' }}>
            <button className="btn-ghost" onClick={() => queue.answer(false)}>Cancel</button>
            <button className={current?.danger ? 'btn-danger' : 'btn-primary'} onClick={() => queue.answer(true)}>
              {current?.confirmLabel ?? 'Confirm'}
            </button>
          </div>
        </div>
      </Modal>

      <div className="admin-notices">
        {notices.map((n) => (
          <div key={n.id} className={`admin-notice admin-notice--${n.kind}`} role={n.kind === 'error' ? 'alert' : 'status'}>
            <span style={{ flex: 1 }}>{n.message}</span>
            <button className="icon-btn" aria-label="Dismiss" onClick={() => dismiss(n.id)}>
              <X size={16} />
            </button>
          </div>
        ))}
      </div>
    </FeedbackContext.Provider>
  );
}

function useFeedback(): Feedback {
  const ctx = useContext(FeedbackContext);
  if (!ctx) throw new Error('FeedbackProvider mancante: avvolgi la console in <FeedbackProvider>.');
  return ctx;
}

export function useConfirm(): Feedback['ask'] {
  return useFeedback().ask;
}

export function useNotify(): Feedback['notify'] {
  return useFeedback().notify;
}
