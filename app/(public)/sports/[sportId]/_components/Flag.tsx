'use client';
import { emojiToIso } from '@/lib/flags';
import type { Section } from '@/types';

export function Flag({ section, size = 'md' }: { section: Section | undefined; size?: 'md' | 'lg' }) {
  const iso = emojiToIso(section?.flagEmoji);
  const cls = size === 'lg' ? 'flag flag--xl' : 'flag flag--lg';
  if (!section) return <span className={`${cls} flag-empty`} aria-hidden="true" />;
  return iso
    ? <span className={`fi fi-${iso} fis ${cls}`} aria-label={section.country || section.name} />
    : <span className={`${cls} flag-empty`} aria-hidden="true" />;
}
