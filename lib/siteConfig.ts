/**
 * Punto unico di personalizzazione del sito.
 *
 * Qui stanno i valori che NON cambiano da un'edizione all'altra e le poche
 * «riserve» usate quando nell'edizione (Firestore) manca un dato.
 * Tutto ciò che cambia ogni anno (città, date, sedi, partner, organizzatori,
 * regolamento) si imposta da /admin/edition, non qui.
 *
 * Funzioni pure, senza Firebase né React: si provano con i test (siteConfig.test.ts).
 */
import type { Edition } from '@/types';

export const SITE = {
  /** Nome esteso: titolo della scheda del browser e piè di pagina. */
  name: 'National Erasmus Games',
  /** Sigla: intestazione, titoli di pagina. */
  shortName: 'NEG',
  /** Seconda parola del marchio in alto («NEG ITALY 20 27»). */
  wordmarkSuffix: 'ITALY',
  /** Chi organizza (piè di pagina, partner di riserva). */
  organiser: {
    name: 'ESN Italy',
    fullName: 'Erasmus Student Network',
    url: 'https://www.esnitaly.org/',
  },
  /** Usati solo se l'edizione non ha il dato. La città NON ha riserva: se manca, non si scrive. */
  fallbackCountry: 'Italy',
  fallbackYear: 2027,
  /**
   * Id degli sport che hanno una pagina pubblica (/sports/<id>).
   * Il sito è un export statico: una pagina esiste solo per gli id elencati qui.
   * Uno sport nuovo dalla console non ha pagina finché non se ne aggiunge qui l'id
   * e si ricostruisce il sito (vedi README, «Nuova edizione»).
   */
  sportPageIds: ['sp-futsal', 'sp-volleyball', 'sp-basket', 'sp-beach'],
} as const;

type EditionLike = Partial<Pick<Edition, 'year' | 'city' | 'country' | 'rulesUrl' | 'rulesLabel'>> | null | undefined;

/** Anno dell'edizione, o la riserva se manca. */
export function editionYear(edition: EditionLike): number {
  return edition?.year || SITE.fallbackYear;
}

/** «NEG Exampleville 2027»; senza città: «NEG 2027». */
export function editionTitle(edition: EditionLike): string {
  return [SITE.shortName, edition?.city?.trim(), editionYear(edition)].filter(Boolean).join(' ');
}

/** «Exampleville · Italy»; senza città solo il paese. */
export function editionPlace(edition: EditionLike): string {
  return [edition?.city?.trim(), edition?.country?.trim() || SITE.fallbackCountry].filter(Boolean).join(' · ');
}

/** Le due coppie di cifre dell'anno per il marchio: 2027 → ['20', '27']. */
export function yearDigits(year: number): [string, string] {
  const s = String(year).padStart(4, '0');
  return [s.slice(0, 2), s.slice(2)];
}

/**
 * Link al regolamento dell'edizione, o null se non è stato impostato.
 * Nessun PDF di riserva: un regolamento dell'anno scorso non deve comparire
 * per sbaglio sotto l'edizione nuova.
 */
export function rulesLink(edition: EditionLike): { url: string; label: string } | null {
  const url = edition?.rulesUrl?.trim();
  if (!url) return null;
  return { url, label: edition?.rulesLabel?.trim() || `${SITE.shortName} ${editionYear(edition)} Rulebook` };
}
