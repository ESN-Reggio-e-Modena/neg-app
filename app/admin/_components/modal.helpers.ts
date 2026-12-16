// Dove va il focus quando si preme Tab (o Maiusc+Tab) dentro una finestra.
// `current` è la posizione dell'elemento col focus tra quelli selezionabili (-1 = il focus è fuori dalla finestra).
// Restituisce la posizione successiva con giro completo, oppure -1 se non ci sono elementi.
export function nextFocusIndex(current: number, count: number, backwards: boolean): number {
  if (count <= 0) return -1;
  if (current < 0) return backwards ? count - 1 : 0;
  return backwards ? (current - 1 + count) % count : (current + 1) % count;
}
