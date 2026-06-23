export default function EmptyState({ children }: { children: React.ReactNode }) {
  return (
    <div className="card" style={{ textAlign: 'center', padding: '48px 20px', color: 'var(--neg-grey)', fontSize: '0.92rem' }}>
      {children}
    </div>
  );
}
