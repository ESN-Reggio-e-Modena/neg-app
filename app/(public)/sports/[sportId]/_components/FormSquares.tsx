'use client';

export function FormSquares({ form }: { form: ('W' | 'D' | 'L')[] }) {
  if (form.length === 0) return <span style={{ color: 'var(--neg-mute)', fontSize: '0.75rem' }}>—</span>;
  const colors = { W: '#22c55e', D: '#9ca3af', L: '#ef4444' };
  const labels = { W: 'Win', D: 'Draw', L: 'Loss' };
  return (
    <div style={{ display: 'flex', gap: 3, alignItems: 'center', justifyContent: 'center' }}>
      {form.map((r, i) => (
        <span key={i} title={labels[r]} style={{
          display: 'inline-block', width: 9, height: 9,
          borderRadius: 2, background: colors[r],
          flexShrink: 0,
        }} />
      ))}
    </div>
  );
}
