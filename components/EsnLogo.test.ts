import { describe, it, expect } from 'vitest';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import EsnLogo from './EsnLogo';

const read = (rel: string) => readFileSync(fileURLToPath(new URL(rel, import.meta.url)));

describe('EsnLogo', () => {
  it('renders the colour logo with alt="ESN" by default', () => {
    const html = renderToStaticMarkup(createElement(EsnLogo, { height: 32 }));
    expect(html).toContain('alt="ESN"');
    expect(html).toContain('src="/logo/esn-logo.svg"');
    expect(html).toContain('height="32"');
  });

  it('uses the dark-background file for the dark variant', () => {
    const html = renderToStaticMarkup(createElement(EsnLogo, { variant: 'dark' }));
    expect(html).toContain('src="/logo/esn-logo-dark.svg"');
    expect(html).toContain('alt="ESN"');
  });

  it.each([['light', 'esn-logo.svg'], ['dark', 'esn-logo-dark.svg']] as const)(
    'keeps the aspect ratio of the %s SVG',
    (variant, file) => {
      const [, , w, h] = /viewBox="([^"]+)"/.exec(read(`../public/logo/${file}`).toString('utf8'))![1].trim().split(/\s+/).map(Number);
      const html = renderToStaticMarkup(createElement(EsnLogo, { height: 100, variant }));
      const width = Number(/width="(\d+)"/.exec(html)![1]);
      expect(Math.abs(width / 100 - w / h)).toBeLessThan(0.01);
    },
  );

  it('public/logo and docs/assets hold identical copies of the design-system logos', () => {
    for (const file of ['esn-logo.svg', 'esn-logo-dark.svg']) {
      expect(read(`../public/logo/${file}`).equals(read(`../docs/assets/${file}`))).toBe(true);
    }
  });
});
