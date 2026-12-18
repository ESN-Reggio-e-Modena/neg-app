'use client';

import { emojiToIso, flagLabel } from '@/lib/flags';
import type { Section } from '@/types';

export function SectionFlag({ section }: { section: Section | undefined }) {
  const iso = emojiToIso(section?.flagEmoji);
  if (!iso) return <span aria-hidden="true" style={{ width: 20, display: 'inline-block' }} />;
  return (
    <span
      role="img"
      className={`fi fi-${iso} fis`}
      style={{ width: 20, height: 14, display: 'inline-block', borderRadius: 2, flexShrink: 0 }}
      aria-label={flagLabel(section)}
    />
  );
}
