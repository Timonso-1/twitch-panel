import { describe, expect, it } from "vitest";
import { toPostgresRegex } from "./watch-term-pattern";

describe("toPostgresRegex", () => {
  it.each([
    ["\\bgift\\b", "\\ygift\\y"],
    ["a\\Bb", "a\\Yb"],
    ["(free|gratis)\\s+\\w+", "(free|gratis)\\s+\\w+"],
    ["(?<wort>abc)", "(abc)"],
    ["(?<=a)b(?<!c)", "(?<=a)b(?<!c)"],
    ["\\x41bc", "\\u0041bc"],
    ["[\\b(?<x>]", "[\\b(?<x>]"],
    // Ein maskierter Backslash vor einem b ist keine Wortgrenze.
    ["\\\\b", "\\\\b"],
    ["abc\\", "abc\\"],
  ])("%s", (source, expected) => {
    expect(toPostgresRegex(source)).toBe(expected);
  });
});
