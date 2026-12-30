import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import * as schema from "./schema";

/**
 * Ein einziger Connection-Pool pro Prozess.
 * Im Dev-Modus wird er am globalThis gecacht, damit Hot-Reload keine Pools leakt.
 */
const globalForDb = globalThis as unknown as {
  __twitchPanelPool?: Pool;
};

/** Obergrenze für eine einzelne Abfrage. Der Server bricht sie danach ab. */
const STATEMENT_TIMEOUT_MS = 15_000;

/**
 * Wartezeit auf eine Verbindung, egal ob neu aufgebaut oder aus dem vollen Pool.
 *
 * Bei einer Störung scheitern Anfragen dadurch schnell und sichtbar, statt
 * unbegrenzt in der Warteschlange zu hängen.
 */
const CONNECT_TIMEOUT_MS = 10_000;

function createPool(): Pool {
  const required = ["DB_HOST", "DB_USER", "DB_NAME"] as const;
  for (const key of required) {
    if (!process.env[key]) {
      throw new Error(`Umgebungsvariable ${key} fehlt. Bitte .env prüfen.`);
    }
  }

  const created = new Pool({
    host: process.env.DB_HOST,
    port: Number(process.env.DB_PORT ?? 5432),
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD ?? "",
    database: process.env.DB_NAME,
    max: Number(process.env.DB_CONNECTION_LIMIT ?? 15),
    connectionTimeoutMillis: CONNECT_TIMEOUT_MS,
    statement_timeout: STATEMENT_TIMEOUT_MS,
    keepAlive: true,
    application_name: "twitch-panel",
  });

  // Ohne diesen Handler beendet eine im Leerlauf getrennte Verbindung
  // (Neustart der Datenbank) den ganzen Prozess.
  created.on("error", (error) => {
    console.error("[db] Verbindung im Leerlauf verloren:", error.message);
  });

  return created;
}

export const pool: Pool = globalForDb.__twitchPanelPool ?? createPool();

if (process.env.NODE_ENV !== "production") {
  globalForDb.__twitchPanelPool = pool;
}

export const db = drizzle(pool, { schema });

export { schema };
export type Database = typeof db;
