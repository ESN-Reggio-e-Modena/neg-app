/**
 * Convert a flag emoji (e.g. "🇵🇹") to an ISO-3166-1 alpha-2 code ("pt").
 * Returns null if the input isn't exactly a two-regional-indicator emoji.
 *
 * Used to bridge Firestore's stored flag emojis to flag-icons SVG classes
 * without changing the data model.
 */
export function emojiToIso(emoji: string | undefined | null): string | null {
  if (!emoji) return null;
  const codepoints = [...emoji].map((c) => c.codePointAt(0) ?? 0);
  if (codepoints.length !== 2) return null;
  const OFFSET = 0x1F1E6;
  if (codepoints.some((cp) => cp < OFFSET || cp > 0x1F1FF)) return null;
  return String.fromCharCode(...codepoints.map((cp) => cp - OFFSET + 97)).toLowerCase();
}
