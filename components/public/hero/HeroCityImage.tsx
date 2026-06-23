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
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={coverImageUrl}
            alt={`${city || 'Host city'} illustration`}
            className="hero-vector-image"
            loading="eager"
          />
        ) : (
          <div className="hero-wordmark" aria-hidden="true">
            <span className="hero-wordmark-neg">NEG</span>
            <span className="hero-wordmark-italy">ITALY</span>
            <span className="hero-wordmark-year">{year || 2026}</span>
          </div>
        )}
      </div>
    </div>
  );
}
