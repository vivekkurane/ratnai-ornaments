import { describe, expect, it } from "vitest";
import en from "../../messages/en.json";
import hi from "../../messages/hi.json";
import mr from "../../messages/mr.json";

function keys(obj: Record<string, unknown>, prefix = ""): string[] {
  return Object.entries(obj).flatMap(([k, v]) =>
    v && typeof v === "object"
      ? keys(v as Record<string, unknown>, `${prefix}${k}.`)
      : [`${prefix}${k}`],
  );
}

const enKeys = new Set(keys(en));

describe.each([
  ["mr", mr],
  ["hi", hi],
])("%s messages", (_, messages) => {
  it("contain no keys that are missing from English", () => {
    const extra = keys(messages).filter((k) => !k.startsWith("_") && !enKeys.has(k));
    expect(extra).toEqual([]);
  });
});
