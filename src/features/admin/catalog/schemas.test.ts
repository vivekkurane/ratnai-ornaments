import { describe, expect, it } from "vitest";
import { readImageSize } from "./image-size";
import {
  categorySchema,
  formDataToObject,
  issuesToFieldErrors,
  productSchema,
  signedQuantity,
  slugify,
  stockMovementSchema,
  variantSchema,
} from "./schemas";

const UUID = "3f2b8c1e-4a5d-4e6f-8a9b-0c1d2e3f4a5b";
const UUID2 = "9a8b7c6d-5e4f-4a3b-9c1d-0e1f2a3b4c5d";

const fd = (entries: [string, string][]) => {
  const f = new FormData();
  for (const [k, v] of entries) f.append(k, v);
  return f;
};

const productForm = (extra: [string, string][] = []) =>
  fd([
    ["code", " ro-pay-001 "],
    ["slug", "Hupari-Payal"],
    ["status", "draft"],
    ["availability", "made_to_order"],
    ["category_id", ""],
    ["purity_grade_id", ""],
    ["gross_weight_g", "42.5"],
    ["net_weight_g", "40,25"],
    ["translations.en.name", "  Hupari   Payal "],
    ["translations.en.description", "Line one\r\n\r\n\r\nLine two"],
    ["translations.mr.name", "हुपरी पैंजण"],
    ["translations.hi.name", ""],
    ["collection_ids[]", UUID],
    ["collection_ids[]", UUID2],
    ...extra,
  ]);

describe("formDataToObject", () => {
  it("nests dotted names and collects [] arrays", () => {
    const obj = formDataToObject(productForm());
    expect(obj).toMatchObject({
      code: " ro-pay-001 ",
      translations: { en: { name: "  Hupari   Payal " }, mr: { name: "हुपरी पैंजण" } },
      collection_ids: [UUID, UUID2],
    });
  });

  it("ignores files and unsafe key segments", () => {
    const f = new FormData();
    f.append("__proto__.polluted", "x");
    f.append("a.constructor.prototype", "x");
    f.append("ok", "1");
    f.append("upload", new File(["x"], "x.txt"));
    const obj = formDataToObject(f);
    expect(obj).toEqual({ ok: "1", a: { constructor: { prototype: "x" } } });
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });
});

describe("productSchema", () => {
  it("normalises a valid product", () => {
    const p = productSchema.parse(formDataToObject(productForm()));
    expect(p).toMatchObject({
      code: "RO-PAY-001",
      slug: "hupari-payal",
      category_id: null,
      purity_verified: false,
      is_featured: false,
      gross_weight_g: 42.5,
      net_weight_g: 40.25,
      sort_order: 0,
      collection_ids: [UUID, UUID2],
    });
    expect(p.translations.en.name).toBe("Hupari Payal");
    expect(p.translations.en.description).toBe("Line one\n\nLine two");
    expect(p.translations.hi.name).toBe("");
  });

  it("requires an English name, valid code and slug", () => {
    const r = productSchema.safeParse(
      formDataToObject(
        fd([
          ["code", "RO PAY"],
          ["slug", "bad slug!"],
          ["status", "draft"],
          ["availability", "in_stock"],
          ["translations.en.name", " "],
        ]),
      ),
    );
    expect(r.success).toBe(false);
    const errors = issuesToFieldErrors(r.error!.issues);
    expect(Object.keys(errors)).toEqual(
      expect.arrayContaining(["code", "slug", "translations.en.name"]),
    );
  });

  it("rejects net weight above gross weight", () => {
    const bad = formDataToObject(productForm());
    bad.net_weight_g = "50";
    const e = productSchema.safeParse(bad);
    expect(issuesToFieldErrors(e.error!.issues)).toMatchObject({
      net_weight_g: "Net weight cannot exceed gross weight",
    });
  });

  it("does not allow verified purity without a grade", () => {
    const obj = formDataToObject(productForm([["purity_verified", "on"]]));
    const e = productSchema.safeParse(obj);
    expect(issuesToFieldErrors(e.error!.issues)).toHaveProperty("purity_grade_id");
    obj.purity_grade_id = UUID;
    expect(productSchema.parse(obj).purity_verified).toBe(true);
  });

  it("rejects malformed weights", () => {
    for (const w of ["-1", "0", "12.3456", "abc"]) {
      const obj = formDataToObject(productForm());
      obj.gross_weight_g = w;
      expect(productSchema.safeParse(obj).success).toBe(false);
    }
  });

  it("rejects unknown statuses and collection ids that are not uuids", () => {
    const obj = formDataToObject(productForm());
    obj.status = "deleted";
    expect(productSchema.safeParse(obj).success).toBe(false);
    const obj2 = formDataToObject(productForm());
    obj2.collection_ids = ["1 or 1=1"];
    expect(productSchema.safeParse(obj2).success).toBe(false);
  });
});

describe("categorySchema", () => {
  it("parses translations and the active checkbox", () => {
    const c = categorySchema.parse(
      formDataToObject(
        fd([
          ["slug", "anklets"],
          ["sort_order", "3"],
          ["translations.en.name", "Anklets"],
          ["translations.mr.name", "पैंजण"],
        ]),
      ),
    );
    expect(c).toMatchObject({ slug: "anklets", sort_order: 3, is_active: false, parent_id: null });
  });
});

describe("variantSchema", () => {
  it("needs a size or variant name", () => {
    const r = variantSchema.safeParse({ product_id: UUID, sku: "RO-1-10IN" });
    expect(issuesToFieldErrors(r.error!.issues)).toHaveProperty("size_label");
    expect(
      variantSchema.parse({ product_id: UUID, sku: "ro-1-10in", size_label: "10 inch" }).sku,
    ).toBe("RO-1-10IN");
  });
});

describe("stock movements", () => {
  it("signs quantities by reason", () => {
    expect(signedQuantity("production", 5)).toBe(5);
    expect(signedQuantity("opening_stock", 5)).toBe(5);
    expect(signedQuantity("return", 1)).toBe(1);
    expect(signedQuantity("sale", 2)).toBe(-2);
    expect(signedQuantity("damage", 2)).toBe(-2);
    expect(signedQuantity("adjustment", 3, "in")).toBe(3);
    expect(signedQuantity("adjustment", 3, "out")).toBe(-3);
  });

  it("requires a direction for adjustments and a positive whole quantity", () => {
    const base = { variant_id: UUID, reason: "adjustment", quantity: "4" };
    expect(stockMovementSchema.safeParse(base).success).toBe(false);
    expect(stockMovementSchema.parse({ ...base, direction: "out" })).toMatchObject({
      quantity_change: -4,
      reference: null,
    });
    for (const q of ["0", "-3", "1.5", ""]) {
      expect(stockMovementSchema.safeParse({ ...base, direction: "in", quantity: q }).success).toBe(
        false,
      );
    }
  });
});

describe("slugify", () => {
  it("makes URL-safe slugs", () => {
    expect(slugify('Hupari Payal — Pair (10")')).toBe("hupari-payal-pair-10");
    expect(slugify("Café Ghungroo")).toBe("cafe-ghungroo");
    expect(slugify("पैंजण")).toBe("");
  });
});

describe("readImageSize", () => {
  it("reads PNG dimensions", () => {
    const b = new Uint8Array(24);
    b.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13, 0x49, 0x48, 0x44, 0x52]);
    new DataView(b.buffer).setUint32(16, 1200);
    new DataView(b.buffer).setUint32(20, 800);
    expect(readImageSize(b)).toEqual({ width: 1200, height: 800 });
  });

  it("reads JPEG dimensions after other segments", () => {
    const b = new Uint8Array([
      0xff,
      0xd8, // SOI
      0xff,
      0xe0,
      0x00,
      0x04,
      0x00,
      0x00, // APP0, length 4
      0xff,
      0xc0,
      0x00,
      0x11,
      0x08,
      0x02,
      0x58,
      0x03,
      0x20, // SOF0: h=600, w=800
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
    ]);
    expect(readImageSize(b)).toEqual({ width: 800, height: 600 });
  });

  it("reads WebP VP8X dimensions", () => {
    const b = new Uint8Array(30);
    b.set([0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 0x57, 0x45, 0x42, 0x50, 0x56, 0x50, 0x38, 0x58]);
    b.set([0xff, 0x03, 0x00], 24); // width - 1 = 1023
    b.set([0xff, 0x01, 0x00], 27); // height - 1 = 511
    expect(readImageSize(b)).toEqual({ width: 1024, height: 512 });
  });

  it("returns null for unknown or truncated data", () => {
    expect(readImageSize(new TextEncoder().encode("GIF89a........................"))).toBeNull();
    expect(readImageSize(new Uint8Array([0xff, 0xd8, 0xff]))).toBeNull();
  });
});
