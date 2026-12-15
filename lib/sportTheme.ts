export type SportTheme = {
  color: string;      // colore ESN dello sport (puntini, bordi, strisce): riferimento a un token CSS
  fill: string;       // riempimento di schede e intestazioni che portano del testo (per il magenta è il tono con testo bianco ≥ 4,5:1)
  on: string;         // colore del testo SOPRA il riempimento
  ink: string;        // colore del testo dello sport SU SFONDO CHIARO (il colore pieno non ha contrasto sufficiente)
  cssVar: string;     // come color, tenuto per compatibilità
  vector: string;     // percorso dell'atleta in SVG in /public
};

const VERDE:   Omit<SportTheme, 'vector'> = { color: 'var(--neg-green)',  fill: 'var(--neg-green)',    on: 'var(--on-green)',   ink: 'var(--t-green-ink)',   cssVar: 'var(--neg-green)' };
const ARANCIO: Omit<SportTheme, 'vector'> = { color: 'var(--neg-orange)', fill: 'var(--neg-orange)',   on: 'var(--on-orange)',  ink: 'var(--t-orange-ink)',  cssVar: 'var(--neg-orange)' };
const MAGENTA: Omit<SportTheme, 'vector'> = { color: 'var(--neg-pink)',   fill: 'var(--magenta-solid)', on: 'var(--neg-white)',  ink: 'var(--t-magenta-ink)', cssVar: 'var(--neg-pink)' };
const CIANO:   Omit<SportTheme, 'vector'> = { color: 'var(--neg-blue)',   fill: 'var(--neg-blue)',     on: 'var(--on-accent)',  ink: 'var(--accent-ink)',    cssVar: 'var(--neg-blue)' };
const NEUTRO:  Omit<SportTheme, 'vector'> = { color: 'var(--neg-mute)',   fill: 'var(--neg-mute)',     on: 'var(--neg-white)',  ink: 'var(--neg-mute)',      cssVar: 'var(--neg-mute)' };

export function getSportTheme(sportName: string): SportTheme {
  const n = sportName.toLowerCase();
  if (n.includes('futsal') || n.includes('football') || n.includes('soccer')) return { ...VERDE,   vector: '/vectors/sports/sports_green_futsal_vector_1.svg' };
  if (n.includes('basket'))                                                   return { ...ARANCIO, vector: '/vectors/sports/sports_orange_basket_vector_1.svg' };
  if (n.includes('beach'))                                                    return { ...MAGENTA, vector: '/vectors/sports/sports_blue_volleyball_vector_1.svg' };
  if (n.includes('volley'))                                                   return { ...CIANO,   vector: '/vectors/sports/sports_blue_volleyball_vector_1.svg' };
  if (n.includes('athletic') || n.includes('running') || n.includes('track')) return { ...MAGENTA, vector: '/vectors/sports/sports_pink_athletism_vector_1.svg' };
  return { ...NEUTRO, vector: '' };
}

/** Colore di TESTO leggibile su sfondo chiaro per una variabile di marchio (es. '--neg-pink' o 'var(--neg-pink)'). */
export function inkOf(variabile: string): string {
  const nome = variabile.replace(/^var\(|\)$/g, '');
  const mappa: Record<string, string> = {
    '--neg-blue': 'var(--accent-ink)', '--neg-cyan': 'var(--accent-ink)',
    '--neg-pink': 'var(--t-magenta-ink)', '--neg-magenta': 'var(--t-magenta-ink)',
    '--neg-green': 'var(--t-green-ink)', '--neg-orange': 'var(--t-orange-ink)',
  };
  return mappa[nome] ?? `var(${nome})`;
}
