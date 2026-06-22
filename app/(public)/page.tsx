import type { Metadata } from 'next';
import HeroSection from '@/components/public/HeroSection';
import SportCards from '@/components/public/SportCards';
import LiveMatchesSection from '@/components/public/LiveMatchesSection';
import LeaderboardPreview from '@/components/public/LeaderboardPreview';
import VenuesSection from '@/components/public/VenuesSection';
import SectionsGrid from '@/components/public/SectionsGrid';
import PartnersSection from '@/components/public/PartnersSection';

export const metadata: Metadata = {
  title: 'International Erasmus Games',
  description: 'The official home of the International Erasmus Games — schedule, sports, leaderboard.',
};

export default function HomePage() {
  return (
    <>
      <HeroSection />
      <SportCards />
      <LiveMatchesSection />
      <LeaderboardPreview />
      <VenuesSection />
      <PartnersSection />
      <SectionsGrid />
    </>
  );
}
