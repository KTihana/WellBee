/** Today order, decided ONCE when the page opens (never while she is on it, so nothing moves under her finger). Pure; the caller passes the clock. */
export const MORNING_UNTIL_HOUR = 11;

/** Morning (before 11:00): the check-in comes first after the summary. Later: plan, eaten and water first, the check-in below them. */
export function checkinFirst(now: Date): boolean {
  return now.getHours() < MORNING_UNTIL_HOUR;
}

/** Which sleep value the Dreamt? row shows: Yes once a dream is saved today, No after "No", else nothing. */
export function dreamAnswer(hasDream: boolean, dismissedToday: boolean): 'yes' | 'no' | '' {
  return hasDream ? 'yes' : dismissedToday ? 'no' : '';
}
