/** A time as this device writes it, "9:20 PM" or "21:20", but always in English. */
function clock(time: Date) {
  const { hourCycle } = new Intl.DateTimeFormat(undefined, { hour: "numeric" }).resolvedOptions();
  const options = { hour: "numeric", minute: "2-digit", ...(hourCycle && { hourCycle }) } as const;
  return new Intl.DateTimeFormat("en", options).format(time);
}

const dayOf = (time: Date) => new Date(time).setHours(0, 0, 0, 0);

/** "today at 9:20 PM" or "tomorrow at 9:20 AM". It's never more than a day away. */
export function inWords(time: Date, now = new Date()) {
  const isToday = dayOf(time) === dayOf(now);
  return `${isToday ? "today" : "tomorrow"} at ${clock(time)}`;
}
