'use client';

import { emojiToIso } from '@/lib/flags';
import type { Section } from '@/types';

// Country flag for a section, rendered via flag-icons. Falls back to a
// dashed empty placeholder when the section or its flag emoji is missing.
export function Flag({ section, size = 'lg' }: { section: Section | undefined; size?: 'lg' | 'xl' }) {
  const cls = size === 'lg' ? 'flag flag--lg' : 'flag flag--xl';
  const iso = emojiToIso(section?.flagEmoji);
  if (!section || !iso) return <span className={`${cls} flag-empty`} aria-hidden="true" />;
  return <span role="img" className={`fi fi-${iso} fis ${cls}`} aria-label={section.country || section.name} />;
}
