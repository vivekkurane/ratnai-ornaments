import { describe, expect, it } from "vitest";
import { withoutLocale } from "./schemas";

describe("withoutLocale", () => {
  it("drops a pasted language prefix from site links", () => {
    expect(withoutLocale("/en/collections/anklets")).toBe("/collections/anklets");
    expect(withoutLocale("/mr")).toBe("/");
    expect(withoutLocale("/hi?x=1")).toBe("/?x=1");
  });

  it("leaves other links alone", () => {
    expect(withoutLocale("/english-silver")).toBe("/english-silver");
    expect(withoutLocale("/products")).toBe("/products");
    expect(withoutLocale("https://example.com/en/x")).toBe("https://example.com/en/x");
    expect(withoutLocale("/en//evil.example")).toBe("//evil.example");
  });
});
