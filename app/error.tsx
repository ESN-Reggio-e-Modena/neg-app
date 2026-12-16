'use client';

// Shown when a page crashes while rendering (a bug or a data problem). Without it the visitor sees a blank screen.
export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  return (
    <main style={{ maxWidth: 720, margin: '0 auto', padding: '120px 32px', textAlign: 'center' }}>
      <h1 style={{ fontSize: '2rem', margin: '0 0 12px' }}>Something went wrong</h1>
      <p style={{ color: 'var(--neg-mute)', margin: '0 auto 28px', maxWidth: 440 }}>
        This page could not be shown. Try again; if it keeps happening, reload the page or come back in a few minutes.
      </p>
      <button type="button" className="btn-primary" onClick={reset}>Try again</button>
    </main>
  );
}
