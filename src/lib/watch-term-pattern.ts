/**
 * Übersetzt ein JavaScript-Muster in die Schreibweise von PostgreSQL.
 *
 * Beide Dialekte sind sich bei den üblichen Mustern einig, drei Stellen
 * weichen ab: `\b` ist in PostgreSQL ein Rückschritt-Zeichen und keine
 * Wortgrenze, `\xHH` liest beliebig viele Hex-Ziffern, und benannte Gruppen
 * gibt es nicht. Ohne Übersetzung fände `\bwort\b` nie etwas.
 */
export function toPostgresRegex(source: string): string {
  let result = "";
  let inClass = false;

  for (let index = 0; index < source.length; index++) {
    const char = source[index]!;

    if (char === "\\") {
      const next = source[index + 1] ?? "";
      const hex = next === "x" ? /^[0-9a-fA-F]{2}/.exec(source.slice(index + 2))?.[0] : undefined;

      if (hex) {
        result += `\\u00${hex}`;
        index += 3;
        continue;
      }

      if (!inClass && next === "b") result += "\\y";
      else if (!inClass && next === "B") result += "\\Y";
      else result += char + next;
      index += 1;
      continue;
    }

    if (inClass) {
      if (char === "]") inClass = false;
    } else if (char === "[") {
      inClass = true;
    } else if (char === "(") {
      const named = /^\(\?<[A-Za-z_$][\w$]*>/.exec(source.slice(index))?.[0];
      if (named) {
        result += "(";
        index += named.length - 1;
        continue;
      }
    }

    result += char;
  }

  return result;
}
