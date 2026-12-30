/**
 * Spielt die Dateien aus `sql/` der Reihe nach ein und merkt sich in
 * `schema_migrations`, welche schon gelaufen sind.
 *
 *   npm run migrate                  offene Migrationen einspielen
 *   npm run migrate -- --status      nur anzeigen, was gelaufen ist und was offen ist
 *                                    (rein lesend: legt auch die Protokolltabelle nicht an)
 *   npm run migrate -- --baseline    alle vorhandenen Dateien als erledigt markieren,
 *                                    OHNE sie auszufuehren (fuer Datenbanken, in die
 *                                    bisher von Hand eingespielt wurde)
 *
 * Reines JavaScript ohne Build-Werkzeug, damit es im Produktions-Image laeuft
 * (dort gibt es weder tsx noch dotenv). Zugangsdaten kommen aus der Umgebung; eine
 * lokale .env wird nur geladen, wenn dotenv installiert ist.
 *
 * Jede Datei laeuft in einer Transaktion: Bricht sie ab, bleibt nichts Halbes
 * zurueck und sie gilt weiter als offen.
 */
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import pg from "pg";

try {
  await import("dotenv/config");
} catch {
  // Im Produktions-Image nicht vorhanden - dort steht alles in der Umgebung.
}

const SQL_DIR = path.resolve(process.cwd(), "sql");
const LEDGER = "schema_migrations";

async function main() {
  const args = new Set(process.argv.slice(2));

  for (const key of ["DB_HOST", "DB_USER", "DB_NAME"]) {
    if (!process.env[key]) throw new Error(`Umgebungsvariable ${key} fehlt.`);
  }

  const client = new pg.Client({
    host: process.env.DB_HOST,
    port: Number(process.env.DB_PORT ?? 5432),
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD ?? "",
    database: process.env.DB_NAME,
  });
  await client.connect();

  try {
    const { rows: tables } = await client.query("SELECT to_regclass($1) IS NOT NULL AS present", [LEDGER]);
    const ledgerExists = tables[0].present;

    if (!ledgerExists && !args.has("--status")) {
      await client.query(
        `CREATE TABLE IF NOT EXISTS ${LEDGER} (
           name       VARCHAR(190) PRIMARY KEY,
           applied_at TIMESTAMPTZ  NOT NULL
         )`,
      );
    }

    const files = (await readdir(SQL_DIR)).filter((f) => /^\d+_.+\.sql$/.test(f)).sort();
    const done = new Set();
    if (ledgerExists || !args.has("--status")) {
      const { rows } = await client.query(`SELECT name FROM ${LEDGER}`);
      for (const row of rows) done.add(row.name);
    }
    const pending = files.filter((f) => !done.has(f));

    console.log(`Datenbank: ${process.env.DB_NAME} @ ${process.env.DB_HOST}:${process.env.DB_PORT ?? 5432}`);
    if (!ledgerExists) console.log("(noch keine Protokolltabelle - alle Dateien gelten als offen)");
    for (const f of files) console.log(`  ${done.has(f) ? "[x]" : "[ ]"} ${f}`);

    if (args.has("--status")) return;

    if (args.has("--baseline")) {
      for (const f of pending) {
        await client.query(`INSERT INTO ${LEDGER} (name, applied_at) VALUES ($1, NOW())`, [f]);
      }
      console.log(`${pending.length} Datei(en) als erledigt markiert, nichts ausgefuehrt.`);
      return;
    }

    if (pending.length === 0) {
      console.log("Nichts zu tun.");
      return;
    }

    for (const f of pending) {
      process.stdout.write(`Spiele ${f} ein ... `);
      await client.query("BEGIN");
      try {
        await client.query(await readFile(path.join(SQL_DIR, f), "utf8"));
        await client.query(`INSERT INTO ${LEDGER} (name, applied_at) VALUES ($1, NOW())`, [f]);
        await client.query("COMMIT");
      } catch (error) {
        await client.query("ROLLBACK");
        throw error;
      }
      console.log("ok");
    }
  } finally {
    await client.end();
  }
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
