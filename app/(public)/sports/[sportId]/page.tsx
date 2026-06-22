import SportPageClient from './SportPageClient';

export function generateStaticParams() {
  return ['sp-futsal', 'sp-volleyball', 'sp-basket', 'sp-beach'].map((sportId) => ({ sportId }));
}

export default async function Page({ params }: { params: Promise<{ sportId: string }> }) {
  const { sportId } = await params;
  return <SportPageClient sportId={sportId} />;
}
