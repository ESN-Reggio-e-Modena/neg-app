'use client';

export function Empty({ title, body }: { title: string; body: string }) {
  return (
    <div style={{ padding: '72px 0', borderTop: '1px solid var(--neg-line)', textAlign: 'center' }}>
      <div className="eyebrow eyebrow--mute" style={{ marginBottom: 14 }}>No data</div>
      <h2 style={{ fontSize: '1.4rem', margin: '0 0 10px' }}>{title}</h2>
      <p style={{ color: 'var(--neg-mute)', maxWidth: 420, margin: '0 auto', fontSize: '0.92rem' }}>{body}</p>
    </div>
  );
}
