import { sql, type SQL } from "drizzle-orm";
import type { PgColumn } from "drizzle-orm/pg-core";

/**
 * SQL-Bausteine für Auswertungen nach Ortszeit.
 *
 * Die Zeitstempel liegen als `timestamptz` in der Datenbank. Gruppiert wird in
 * der Zeitzone des Prozesses, weil JavaScript die Achsen der Diagramme mit
 * denselben lokalen Tages- und Stundengrenzen aufbaut (siehe `lib/buckets.ts`).
 * Im Docker-Image ist das über `TZ` Europe/Berlin.
 *
 * Formate und Zeitzone stehen als Literal im SQL und nicht als Parameter:
 * PostgreSQL erkennt zwei Ausdrücke mit verschiedenen Parametern nicht als
 * gleich und lehnt das GROUP BY sonst ab.
 */
const TIME_ZONE = sql.raw(`'${Intl.DateTimeFormat().resolvedOptions().timeZone}'`);

/** Ortszeit einer Zeitstempelspalte, ohne Zeitzone. */
export function localTime(column: PgColumn): SQL {
  return sql`(${column} AT TIME ZONE ${TIME_ZONE})`;
}

export type BucketFormat = "YYYY-MM-DD" | "YYYY-MM-DD HH24" | "YYYY-MM-DD HH24:00:00";

/** Tag oder Stunde als Text, passend zu `bucketKey` aus `lib/buckets.ts`. */
export function timeBucket(column: PgColumn, format: BucketFormat): SQL<string> {
  return sql<string>`to_char(${localTime(column)}, ${sql.raw(`'${format}'`)})`;
}

/** Stunde des Tages, 0 bis 23. */
export function localHour(column: PgColumn): SQL<number> {
  return sql<number>`EXTRACT(HOUR FROM ${localTime(column)})`.mapWith(Number);
}

/** Wochentag, 0 = Montag bis 6 = Sonntag. */
export function localWeekday(column: PgColumn): SQL<number> {
  return sql<number>`EXTRACT(ISODOW FROM ${localTime(column)}) - 1`.mapWith(Number);
}

/** Jüngster Zeitpunkt einer Gruppe als `Date`. */
export function latest(column: PgColumn): SQL<Date> {
  return sql`MAX(${column})`.mapWith(column) as SQL<Date>;
}
