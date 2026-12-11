// The moon: four phases in a four-day cycle. Each phase multiplies how much a
// watered crop grows overnight, so the calendar becomes a planting plan.
// Day 1 is waxing; every fourth day (4, 8, 12, ...) the full moon is up.

export const MOON_PHASES = [
  {
    id: 'waxing', name: 'Waxing Moon', bonus: 1.1, nights: 1,
    note: '+10% growth overnight',
    tip: 'A fair night to sow anything.',
    lit: 0.55,
  },
  {
    id: 'new', name: 'New Moon', bonus: 0.85, nights: 1,
    note: '-15% growth overnight',
    tip: 'Dark sky: a poor night for ripening, fine for tilling.',
    lit: 0.12,
  },
  {
    id: 'waning', name: 'Waning Moon', bonus: 1.0, nights: 1,
    note: 'no growth change',
    tip: 'Even light, even growth.',
    lit: 0.4,
  },
  {
    id: 'full', name: 'Full Moon', bonus: 1.3, nights: 1,
    note: '+30% growth overnight',
    tip: 'The whole farm drinks the moonlight: plant the slow crops now.',
    lit: 1,
  },
];

/** Which phase is up on a given day of the season. */
export function moonOf(day) {
  return MOON_PHASES[(day - 1) % MOON_PHASES.length];
}

/** Days until the next full moon (0 when it is up tonight). */
export function nightsToFull(day) {
  for (let i = 0; i < MOON_PHASES.length; i++) {
    if (MOON_PHASES[(day - 1 + i) % MOON_PHASES.length].id === 'full') return i;
  }
  return 0;
}
