export type SportTheme = {
  color: string;      // raw hex
  cssVar: string;     // CSS variable reference
  vector: string;     // path to athlete SVG in /public
};

export function getSportTheme(sportName: string): SportTheme {
  const n = sportName.toLowerCase();
  if (n.includes('futsal') || n.includes('football') || n.includes('soccer')) {
    return { color: '#8DC63F', cssVar: 'var(--neg-green)',  vector: '/vectors/sports/sports_green_futsal_vector_1.svg' };
  }
  if (n.includes('basket')) {
    return { color: '#F47920', cssVar: 'var(--neg-orange)', vector: '/vectors/sports/sports_orange_basket_vector_1.svg' };
  }
  if (n.includes('beach')) {
    return { color: '#EC008C', cssVar: 'var(--neg-pink)',   vector: '/vectors/sports/sports_blue_volleyball_vector_1.svg' };
  }
  if (n.includes('volley')) {
    return { color: '#00AEEF', cssVar: 'var(--neg-blue)',   vector: '/vectors/sports/sports_blue_volleyball_vector_1.svg' };
  }
  if (n.includes('athletic') || n.includes('running') || n.includes('track')) {
    return { color: '#EC008C', cssVar: 'var(--neg-pink)',   vector: '/vectors/sports/sports_pink_athletism_vector_1.svg' };
  }
  return { color: '#545454', cssVar: 'var(--neg-mute)', vector: '' };
}
