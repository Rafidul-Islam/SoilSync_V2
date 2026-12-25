/** Bangladesh time (UTC+6), so "today" matches the farmer's calendar. */
export function localToday(): string {
  return new Date(Date.now() + 6 * 3600 * 1000).toISOString().slice(0, 10);
}
