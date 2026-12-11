export const brand = {
  name: 'Dounao',
  baseline: {
    fr: 'Swipe, joue, défie ton cerveau.',
    en: 'Swipe, play, challenge your brain.',
  },
} as const;

export type Brand = typeof brand;
