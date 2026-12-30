import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { bucketKey, bucketStarts } from "./buckets";

const originalZone = process.env.TZ;

beforeAll(() => {
  process.env.TZ = "Europe/Berlin";
});

afterAll(() => {
  if (originalZone === undefined) delete process.env.TZ;
  else process.env.TZ = originalZone;
});

const days = (from: Date, to: Date) => bucketStarts(from, to, false).map((date) => bucketKey(date, false));

describe("bucketStarts", () => {
  it("zählt den 25-Stunden-Tag im Oktober nur einmal", () => {
    expect(days(new Date(2026, 9, 24), new Date(2026, 9, 27, 12))).toEqual([
      "2026-10-24",
      "2026-10-25",
      "2026-10-26",
      "2026-10-27",
    ]);
  });

  it("lässt den 23-Stunden-Tag im März nicht aus", () => {
    expect(days(new Date(2026, 2, 28), new Date(2026, 2, 30))).toEqual(["2026-03-28", "2026-03-29", "2026-03-30"]);
  });

  it("beginnt stündliche Abschnitte zur vollen Stunde", () => {
    const starts = bucketStarts(new Date(2026, 11, 30, 9, 20), new Date(2026, 11, 30, 11, 5), true);
    expect(starts.map((date) => bucketKey(date, true))).toEqual(["2026-12-30 09", "2026-12-30 10", "2026-12-30 11"]);
  });
});
