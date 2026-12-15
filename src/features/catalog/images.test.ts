import { describe, expect, it } from "vitest";
import { PLACEHOLDER_IMAGE, resolveImageUrl } from "./images";

describe("resolveImageUrl", () => {
  it("serves bundled placeholders from /public", () => {
    expect(resolveImageUrl("placeholders/product.svg")).toBe("/placeholders/product.svg");
  });
  it("falls back to the placeholder when there is no path or no Supabase URL", () => {
    expect(resolveImageUrl(null)).toBe(PLACEHOLDER_IMAGE);
    expect(resolveImageUrl("abc/photo 1.jpg")).toBe(PLACEHOLDER_IMAGE);
  });
});
