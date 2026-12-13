const CATEGORY_PILL_CLASSES: Record<string, string> = {
  conference: 'bg-accent-lavender text-ink-primary border-stroke',
  tech: 'bg-accent-lavender text-ink-primary border-stroke',
  academic: 'bg-accent-lavender text-ink-primary border-stroke',
  workshop: 'bg-accent-sky text-ink-primary border-stroke',
  technical: 'bg-accent-sky text-ink-primary border-stroke',
  concert: 'bg-accent-coral text-ink-primary border-stroke',
  music: 'bg-accent-coral text-ink-primary border-stroke',
  vocational: 'bg-accent-coral text-ink-primary border-stroke',
  sports: 'bg-accent-blue text-ink-primary border-stroke',
  comedy: 'bg-accent-butter text-ink-primary border-stroke',
  theatre: 'bg-accent-pink text-ink-primary border-stroke',
  festival: 'bg-accent-orange text-ink-primary border-stroke',
};

const FALLBACK_CATEGORY_PALETTE = [
  'bg-accent-primary text-ink-primary border-stroke',
  'bg-accent-lavender text-ink-primary border-stroke',
  'bg-accent-sky text-ink-primary border-stroke',
  'bg-accent-coral text-ink-primary border-stroke',
  'bg-accent-butter text-ink-primary border-stroke',
];

/**
 * Maps an event category label to a deterministic Neo-Brutalist pastel pill class.
 */
export function getCategoryBadgeClass(category: string): string {
  const normalized = category.trim().toLowerCase();
  if (CATEGORY_PILL_CLASSES[normalized]) {
    return CATEGORY_PILL_CLASSES[normalized];
  }

  for (const [key, classes] of Object.entries(CATEGORY_PILL_CLASSES)) {
    if (normalized.includes(key)) {
      return classes;
    }
  }

  const hash = Array.from(normalized).reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
  return FALLBACK_CATEGORY_PALETTE[hash % FALLBACK_CATEGORY_PALETTE.length];
}
