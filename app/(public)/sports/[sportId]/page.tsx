import { SITE } from '@/lib/siteConfig';
import SportPageClient from './SportPageClient';

// Gli id con una pagina pubblica si elencano in lib/siteConfig.ts (SITE.sportPageIds).
export function generateStaticParams() {
  return SITE.sportPageIds.map((sportId) => ({ sportId }));
}

export default async function Page({ params }: { params: Promise<{ sportId: string }> }) {
  const { sportId } = await params;
  return <SportPageClient sportId={sportId} />;
}
