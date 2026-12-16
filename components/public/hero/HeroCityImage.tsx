import { SITE } from '@/lib/siteConfig';

interface HeroCityImageProps {
  coverImageUrl?: string;
  city?: string;
  year?: number;
}

export default function HeroCityImage({ coverImageUrl, city, year }: HeroCityImageProps) {
  return (
    <div className="hero-right">
      <div className="hero-image-container">
        {coverImageUrl ? (
          <img
            src={coverImageUrl}
            alt={`${city || 'Host city'} illustration`}
            className="hero-vector-image"
            loading="eager"
          />
        ) : (
          <div className="hero-wordmark" aria-hidden="true">
            <span className="hero-wordmark-neg">{SITE.shortName}</span>
            <span className="hero-wordmark-italy">{SITE.wordmarkSuffix}</span>
            <span className="hero-wordmark-year">{year || SITE.fallbackYear}</span>
          </div>
        )}
      </div>
    </div>
  );
}
