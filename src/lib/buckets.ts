/**
 * Zeitabschnitte der Diagramme.
 *
 * Die Schlüssel entsprechen dem, was `timeBucket` aus `lib/db/sql.ts` liefert.
 */

const HOUR_MS = 60 * 60 * 1000;

const pad = (value: number) => String(value).padStart(2, "0");

/** `YYYY-MM-DD` bzw. `YYYY-MM-DD HH` in Ortszeit. */
export function bucketKey(date: Date, hourly: boolean): string {
  const day = `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
  return hourly ? `${day} ${pad(date.getHours())}` : day;
}

/**
 * Alle Abschnitte zwischen zwei Zeitpunkten, jeweils mit ihrem Beginn.
 *
 * Tage werden im Kalender weitergezählt und nicht in Schritten von 24 Stunden:
 * An den Tagen der Zeitumstellung sind es 23 oder 25, ein fester Schritt würde
 * einen Tag doppelt zählen.
 */
export function bucketStarts(start: Date, end: Date, hourly: boolean): Date[] {
  const result: Date[] = [];
  const current = new Date(start);

  if (hourly) {
    current.setMinutes(0, 0, 0);
    for (let time = current.getTime(); time <= end.getTime(); time += HOUR_MS) result.push(new Date(time));
    return result;
  }

  current.setHours(0, 0, 0, 0);
  while (current.getTime() <= end.getTime()) {
    result.push(new Date(current));
    current.setDate(current.getDate() + 1);
  }

  return result;
}
