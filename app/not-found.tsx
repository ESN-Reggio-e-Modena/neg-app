import Link from 'next/link';

// Shown for addresses that do not exist (also exported as out/404.html).
export default function NotFoundPage() {
  return (
    <main style={{ maxWidth: 720, margin: '0 auto', padding: '120px 32px', textAlign: 'center' }}>
      <h1 style={{ fontSize: '2rem', margin: '0 0 12px' }}>Page not found</h1>
      <p style={{ color: 'var(--neg-mute)', margin: '0 auto 28px', maxWidth: 440 }}>
        This address does not exist or has moved. Go back to the home page to find what you were looking for.
      </p>
      <Link href="/" className="btn-primary">Back to the home page</Link>
    </main>
  );
}
