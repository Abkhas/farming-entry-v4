// The 28-day season calendar: four festivals and two working nights. The dates
// are fixed so a player can plan a whole season of planting around them.

export const SEASON = { days: 28, name: 'Harvestmoon', number: 2 };

export const EVENTS = [
  {
    day: 5, id: 'meteor', name: 'Meteor Night', short: 'Meteor',
    colour: '#a8d8ff', icon: 'star',
    blurb: 'Falling stars seed the north rows: all growth +1 night.',
  },
  {
    day: 12, id: 'market', name: 'Market Night', short: 'Market',
    colour: '#ffd27a', icon: 'coin', priceMult: 1.4,
    blurb: 'Lantern stalls pay 40% more for every crop tonight.',
  },
  {
    day: 20, id: 'harvest', name: 'Harvest Moon Festival', short: 'Festival',
    colour: '#ff86c8', icon: 'moon', priceMult: 1.6, orderMult: 2,
    blurb: 'The big festival: every sale and order pays 60% more.',
  },
  {
    day: 26, id: 'longnight', name: 'Long Night', short: 'Long Night',
    colour: '#8ef0b0', icon: 'owl',
    blurb: 'Owls hunt until dawn: no pest damage, +20 energy at waking.',
  },
];

export function eventOn(day) {
  return EVENTS.find((e) => e.day === day) ?? null;
}

/** The next event on or after `day`, or null late in the season. */
export function nextEvent(day) {
  return EVENTS.find((e) => e.day >= day) ?? null;
}

/** Nights from `day` to the next event, or Infinity. */
export function nightsUntilEvent(day) {
  const e = nextEvent(day);
  return e ? e.day - day : Infinity;
}

/** Sell multiplier active on a given day (1 when no market night is on). */
export function eventPriceMult(day) {
  return eventOn(day)?.priceMult ?? 1;
}

/** Order reward multiplier active on a given day. */
export function eventOrderMult(day) {
  return eventOn(day)?.orderMult ?? 1;
}

/** A festival is worth holding stock for; the market panel says so. */
export function holdAdvice(day) {
  const e = nextEvent(day);
  if (!e || !e.priceMult) return null;
  return { event: e, nights: e.day - day, mult: e.priceMult };
}
