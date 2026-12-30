import { timestamp } from "drizzle-orm/pg-core";

/** Zeitpunkt mit Zeitzone. In der Datenbank eindeutig, in JavaScript ein `Date`. */
export function timestamptz<TName extends string>(name: TName) {
  return timestamp(name, { withTimezone: true, mode: "date" });
}
