import "server-only";
import { ilike, or, sql, type SQL } from "drizzle-orm";
import { db } from "@/lib/db";
import { messages } from "@/lib/db/schema";
import { toPostgresRegex } from "@/lib/watch-term-pattern";
import { buildTermPattern, type WatchTermLike } from "@/lib/watchlist";

/** Muster -> von PostgreSQL verstanden? Muster ändern sich selten. */
const usablePatterns = new Map<string, boolean>();

async function isUsable(pattern: string): Promise<boolean> {
  const known = usablePatterns.get(pattern);
  if (known !== undefined) return known;

  let usable = true;
  try {
    await db.execute(sql`SELECT '' ~* ${pattern}::text`);
  } catch (error) {
    // 2201B = ungültiger regulärer Ausdruck. Alles andere (etwa eine
    // unterbrochene Verbindung) sagt nichts über das Muster aus.
    const cause = (error as { cause?: { code?: string } }).cause;
    if (cause?.code !== "2201B") throw error;
    usable = false;
  }

  if (usablePatterns.size > 500) usablePatterns.clear();
  usablePatterns.set(pattern, usable);
  return usable;
}

/**
 * SQL-Bedingung für die Nachrichten, die einen Begriff treffen könnten.
 *
 * Die Vorauswahl ist absichtlich grob, Wortgrenzen und Groß-/Kleinschreibung
 * prüft danach `findMatches`. Ein Muster, das nur JavaScript versteht, darf die
 * Seite nicht lahmlegen: Dann entfällt die Vorauswahl für diesen Begriff.
 */
export async function watchTermCondition(term: WatchTermLike): Promise<SQL> {
  if (term.matchType !== "regex") return ilike(messages.content, `%${term.term}%`);

  // Ungültiges Muster: `findMatches` findet damit nie etwas.
  if (!buildTermPattern(term)) return sql`FALSE`;

  const pattern = toPostgresRegex(term.term);
  return (await isUsable(pattern)) ? sql`${messages.content} ~* ${pattern}` : sql`TRUE`;
}

/** Wie `watchTermCondition`, für mehrere Begriffe mit ODER verknüpft. */
export async function watchTermsCondition(terms: WatchTermLike[]): Promise<SQL | undefined> {
  return or(...(await Promise.all(terms.map(watchTermCondition))));
}
