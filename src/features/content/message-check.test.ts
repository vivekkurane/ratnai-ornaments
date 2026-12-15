import { describe, expect, it } from "vitest";
import en from "../../../messages/en.json";
import hi from "../../../messages/hi.json";
import mr from "../../../messages/mr.json";
import { checkMessage } from "./message-check";

describe("checkMessage", () => {
  it("accepts reworded text with the same placeholders", () => {
    expect(
      checkMessage("© {year} Ratnai. All rights reserved.", "© {year} Ratnai Ornaments"),
    ).toBeNull();
    expect(checkMessage("रत्नाई © {year}", "© {year} Ratnai Ornaments")).toBeNull();
  });

  it("refuses removed, added or broken placeholders", () => {
    expect(checkMessage("All rights reserved.", "© {year} Ratnai")).toMatch(/Keep \{year\}/);
    expect(checkMessage("© {year} {name}", "© {year} Ratnai")).toMatch(/Remove \{name\}/);
    expect(checkMessage("© {year Ratnai", "© {year} Ratnai")).toMatch(/curly brackets/);
  });

  it("keeps rich-text tags", () => {
    expect(checkMessage("Read <link>this</link>", "See <link>the policy</link>")).toBeNull();
    expect(checkMessage("Read this", "See <link>the policy</link>")).toMatch(/<link>/);
  });

  it("checks plural and select arguments", () => {
    const original = "{count, plural, one {# piece} other {# pieces}}";
    expect(checkMessage("{count, plural, one {# नग} other {# नग}}", original)).toBeNull();
    expect(checkMessage("Some pieces", original)).toMatch(/Keep \{count\}/);
  });

  it("refuses empty and overlong text", () => {
    expect(checkMessage("  ", "Hello")).toMatch(/Enter some text/);
    expect(checkMessage("x".repeat(2001), "Hello")).toMatch(/2,000/);
  });

  it("accepts every shipped translation as an edit of its English original", () => {
    type Tree = { [k: string]: string | Tree };
    const flat = (t: Tree, prefix = ""): [string, string][] =>
      Object.entries(t).flatMap(([k, v]) =>
        typeof v === "string"
          ? [[`${prefix}${k}`, v] as [string, string]]
          : flat(v, `${prefix}${k}.`),
      );
    const english = new Map(flat(en as unknown as Tree));
    const problems: string[] = [];
    for (const [name, file] of [
      ["en", en],
      ["mr", mr],
      ["hi", hi],
    ] as const) {
      for (const [key, value] of flat(file as unknown as Tree)) {
        const original = english.get(key);
        if (original === undefined) continue;
        const problem = checkMessage(value, original);
        if (problem) problems.push(`${name}:${key}: ${problem}`);
      }
    }
    expect(problems).toEqual([]);
  });
});
