import { describe, expect, it } from "vitest";
import { buildWhatsAppUrl, composeProductMessage } from "./whatsapp";

describe("WhatsApp enquiry links", () => {
  const message = composeProductMessage({
    intro: "Hello",
    labels: { product: "Product", code: "Code", size: "Size", link: "Link" },
    product: { name: "Payal & Co", code: "RO-101" },
    size: "10 inch",
    url: "https://example.com/en/products/payal",
  });

  it("includes product code, size and link", () => {
    expect(message).toBe(
      "Hello\n\nProduct: Payal & Co\nCode: RO-101\nSize: 10 inch\nLink: https://example.com/en/products/payal",
    );
  });

  it("omits the size line when no size is chosen", () => {
    expect(
      composeProductMessage({
        intro: "Hi",
        labels: { product: "P", code: "C", size: "S", link: "L" },
        product: { name: "N", code: "X-1" },
        url: "u",
      }),
    ).not.toContain("S:");
  });

  it("uses digits only and URL-encodes the text", () => {
    const url = buildWhatsAppUrl("+91 98765 43210", message);
    expect(url.startsWith("https://wa.me/919876543210?text=")).toBe(true);
    expect(decodeURIComponent(url.split("text=")[1])).toBe(message);
    expect(url).not.toContain("&Co");
  });
});
