import { describe, it, expect } from 'vitest';
import { createConfirmQueue } from './confirmQueue';

describe('createConfirmQueue', () => {
  it('una richiesta alla volta, in ordine', () => {
    const q = createConfirmQueue();
    void q.ask({ message: 'prima' });
    void q.ask({ message: 'seconda' });
    expect(q.current()?.message).toBe('prima');
  });

  it('answer(true) risolve true e passa alla successiva', async () => {
    const q = createConfirmQueue();
    const a = q.ask({ message: 'prima' });
    const b = q.ask({ message: 'seconda' });
    q.answer(true);
    await expect(a).resolves.toBe(true);
    expect(q.current()?.message).toBe('seconda');
    q.answer(false);
    await expect(b).resolves.toBe(false);
    expect(q.current()).toBeNull();
  });

  it('cancelAll risolve false tutte: nessuna promessa resta appesa', async () => {
    const q = createConfirmQueue();
    const a = q.ask({ message: 'prima' });
    const b = q.ask({ message: 'seconda' });
    q.cancelAll();
    await expect(Promise.all([a, b])).resolves.toEqual([false, false]);
    expect(q.current()).toBeNull();
  });

  it('subscribe notifica a ogni cambio e si può annullare', () => {
    const q = createConfirmQueue();
    let chiamate = 0;
    const stop = q.subscribe(() => { chiamate++; });
    void q.ask({ message: 'x' });
    q.answer(true);
    expect(chiamate).toBe(2);
    stop();
    void q.ask({ message: 'y' });
    expect(chiamate).toBe(2);
  });

  it('answer senza richieste non fa nulla', () => {
    const q = createConfirmQueue();
    let chiamate = 0;
    q.subscribe(() => { chiamate++; });
    q.answer(true);
    expect(chiamate).toBe(0);
    expect(q.current()).toBeNull();
  });
});
