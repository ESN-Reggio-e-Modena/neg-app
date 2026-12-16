import { SITE } from '@/lib/siteConfig';
import SportPageClient from './SportPageClient';

// Ids with a public page are listed in lib/siteConfig.ts (SITE.sportPageIds).
export function generateStaticParams() {
  return SITE.sportPageIds.map((sportId) => ({ sportId }));
}

export default async function Page({ params }: { params: Promise<{ sportId: string }> }) {
  const { sportId } = await params;
  return <SportPageClient sportId={sportId} />;
}
