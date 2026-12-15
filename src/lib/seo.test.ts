import { describe, expect, it } from "vitest";
import { buildAlternates } from "./seo";

describe("buildAlternates", () => {
  it("builds canonical and hreflang links for every locale", () => {
    expect(buildAlternates("mr", "/about")).toEqual({
      canonical: "/mr/about",
      languages: {
        "en-IN": "/en/about",
        "mr-IN": "/mr/about",
        "hi-IN": "/hi/about",
        "x-default": "/en/about",
      },
    });
  });
  it("handles the home page", () => {
    expect(buildAlternates("en", "/")?.canonical).toBe("/en");
  });
});
