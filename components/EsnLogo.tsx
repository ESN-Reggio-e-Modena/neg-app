// ESN logo from the ESN design system. The SVG files in public/logo/ are
// unmodified copies: do not edit them. `light` is the colour logo for light
// backgrounds, `dark` the version for dark backgrounds.
const LOGOS = {
  light: { src: '/logo/esn-logo.svg', ratio: 7373 / 3811 },
  dark: { src: '/logo/esn-logo-dark.svg', ratio: 1597 / 827 },
} as const;

export type EsnLogoVariant = keyof typeof LOGOS;

export default function EsnLogo({ height = 32, variant = 'light' }: { height?: number; variant?: EsnLogoVariant }) {
  const { src, ratio } = LOGOS[variant];
  return (
    <img
      src={src}
      alt="ESN"
      width={Math.round(height * ratio)}
      height={height}
      style={{ display: 'block', flexShrink: 0 }}
    />
  );
}
