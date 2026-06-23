import Link from 'next/link';
import { AlertCircle } from 'lucide-react';

export default function NoCurrentEdition({
  entity = 'data',
  body,
}: {
  entity?: string;
  body?: string;
}) {
  const resolvedBody =
    body ??
    `${entity.charAt(0).toUpperCase() + entity.slice(1)} belong to an edition. Create one and mark it as current first.`;

  return (
    <div className="card" style={{ display: 'flex', gap: 16, alignItems: 'flex-start', maxWidth: 640 }}>
      <AlertCircle size={22} color="var(--neg-orange)" style={{ flexShrink: 0, marginTop: 2 }} />
      <div>
        <h2 style={{ fontSize: '1.05rem', margin: '0 0 6px' }}>No current edition set</h2>
        <p style={{ color: 'var(--neg-grey)', fontSize: '0.9rem', margin: '0 0 16px' }}>
          {resolvedBody}
        </p>
        <Link href="/admin/edition" className="btn-primary" style={{ fontSize: '0.85rem', padding: '8px 16px' }}>
          Go to Edition Management
        </Link>
      </div>
    </div>
  );
}
