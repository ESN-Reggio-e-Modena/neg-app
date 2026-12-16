import { describe, it, expect } from 'vitest';
import { SITE, editionTitle, editionPlace, editionYear, rulesLink, yearDigits } from './siteConfig';

describe('editionYear', () => {
  it('usa l\'anno dell\'edizione', () => expect(editionYear({ year: 2031 })).toBe(2031));
  it('senza edizione usa la riserva', () => {
    expect(editionYear(null)).toBe(SITE.fallbackYear);
    expect(editionYear({})).toBe(SITE.fallbackYear);
  });
});

describe('editionTitle', () => {
  it('città e anno', () => expect(editionTitle({ city: 'Testville', year: 2030 })).toBe('NEG Testville 2030'));
  it('senza città non scrive una città inventata', () => {
    expect(editionTitle({ year: 2030 })).toBe('NEG 2030');
    expect(editionTitle({ city: '   ', year: 2030 })).toBe('NEG 2030');
  });
  it('senza edizione usa solo sigla e anno di riserva', () => {
    expect(editionTitle(null)).toBe(`NEG ${SITE.fallbackYear}`);
  });
});

describe('editionPlace', () => {
  it('città · paese', () => expect(editionPlace({ city: 'Testville', country: 'Testland' })).toBe('Testville · Testland'));
  it('senza città solo il paese; senza paese quello di riserva', () => {
    expect(editionPlace({ country: 'Testland' })).toBe('Testland');
    expect(editionPlace(null)).toBe(SITE.fallbackCountry);
  });
});

describe('yearDigits', () => {
  it('divide in due coppie', () => expect(yearDigits(2027)).toEqual(['20', '27']));
});

describe('rulesLink', () => {
  it('senza url non c\'è nessun link (niente PDF dell\'anno scorso)', () => {
    expect(rulesLink(null)).toBeNull();
    expect(rulesLink({ rulesUrl: '  ' })).toBeNull();
  });
  it('con url e etichetta li usa', () => {
    expect(rulesLink({ rulesUrl: '/rules/x.pdf', rulesLabel: 'Custom' })).toEqual({ url: '/rules/x.pdf', label: 'Custom' });
  });
  it('con url ma senza etichetta ne compone una con l\'anno', () => {
    expect(rulesLink({ rulesUrl: '/rules/x.pdf', year: 2030 })).toEqual({ url: '/rules/x.pdf', label: 'NEG 2030 Rulebook' });
  });
});
