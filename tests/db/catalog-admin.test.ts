import type { PGlite } from "@electric-sql/pglite";
import { beforeAll, describe, expect, it } from "vitest";
import { as, asCommit, createDb, USERS } from "./harness";

let db: PGlite;
let collections: Record<string, string>;

const productPayload = (overrides: Record<string, unknown> = {}) => ({
  code: "RO-PAY-001",
  slug: "hupari-payal",
  status: "draft",
  availability: "made_to_order",
  gross_weight_g: 42.5,
  net_weight_g: 40,
  translations: {
    en: { name: "Hupari Payal", short_description: "Traditional anklet" },
    mr: { name: "हुपरी पैंजण" },
    hi: { name: "" },
  },
  collection_ids: [collections["women"]],
  ...overrides,
});

const saveProduct = (who: string, payload: object) =>
  as(db, who, (tx) =>
    tx.query<{ id: string }>("select public.admin_save_product($1) as id", [payload]),
  );

beforeAll(async () => {
  db = await createDb({ seed: true });
  const { rows } = await db.query<{ slug: string; id: string }>(
    "select slug, id from public.collections",
  );
  collections = Object.fromEntries(rows.map((r) => [r.slug, r.id]));
}, 60_000);

describe("migrations", () => {
  it("apply cleanly with the dev seed", async () => {
    const { rows } = await db.query<{ n: number }>(
      "select count(*)::int as n from public.collections",
    );
    expect(rows[0].n).toBe(4);
  });
});

describe("admin_save_product", () => {
  it("creates a product with translations and collections in one call", async () => {
    await as(db, USERS.catalog, async (tx) => {
      const { rows } = await tx.query<{ id: string }>(
        "select public.admin_save_product($1) as id",
        [productPayload()],
      );
      const id = rows[0].id;
      const tr = await tx.query<{ locale: string; name: string }>(
        "select locale, name from public.product_translations where product_id = $1 order by locale",
        [id],
      );
      expect(tr.rows).toEqual([
        { locale: "en", name: "Hupari Payal" },
        { locale: "mr", name: "हुपरी पैंजण" },
      ]);
      const pc = await tx.query("select 1 from public.product_collections where product_id = $1", [
        id,
      ]);
      expect(pc.rows).toHaveLength(1);
      // Catalogue managers cannot read the audit log; check it as the database owner.
      await tx.exec("reset role");
      const audit = await tx.query<{ actor_id: string }>(
        "select distinct actor_id from public.audit_log where table_name = 'products' and record_id = $1",
        [id],
      );
      expect(audit.rows).toEqual([{ actor_id: USERS.catalog }]);
    });
  });

  it("updates in place, dropping cleared translations and replacing collections", async () => {
    const id = await asCommit(db, USERS.catalog, async (tx) => {
      const { rows } = await tx.query<{ id: string }>(
        "select public.admin_save_product($1) as id",
        [productPayload({ code: "RO-PAY-002", slug: "payal-two" })],
      );
      return rows[0].id;
    });

    await as(db, USERS.catalog, async (tx) => {
      await tx.query("select public.admin_save_product($1)", [
        productPayload({
          id,
          code: "RO-PAY-002",
          slug: "payal-two",
          status: "published",
          translations: { en: { name: "Payal Two" }, mr: { name: " " } },
          collection_ids: [collections["men"], collections["traditional"]],
        }),
      ]);
      const p = await tx.query<{ status: string; published_at: string | null }>(
        "select status, published_at from public.products where id = $1",
        [id],
      );
      expect(p.rows[0].status).toBe("published");
      expect(p.rows[0].published_at).not.toBeNull();
      const tr = await tx.query(
        "select locale from public.product_translations where product_id = $1",
        [id],
      );
      expect(tr.rows).toEqual([{ locale: "en" }]);
      const pc = await tx.query<{ slug: string }>(
        `select c.slug from public.product_collections pc join public.collections c on c.id = pc.collection_id
         where pc.product_id = $1 order by c.slug`,
        [id],
      );
      expect(pc.rows.map((r) => r.slug)).toEqual(["men", "traditional"]);
    });
  });

  it("requires an English name", async () => {
    await expect(
      saveProduct(USERS.catalog, productPayload({ translations: { mr: { name: "फक्त मराठी" } } })),
    ).rejects.toThrow(/English name/);
  });

  it("rolls back everything when part of the save fails", async () => {
    const before = await db.query<{ n: number }>("select count(*)::int as n from public.products");
    await expect(
      saveProduct(
        USERS.catalog,
        productPayload({ code: "RO-PAY-003", collection_ids: ["not-a-uuid"] }),
      ),
    ).rejects.toThrow();
    const after = await db.query<{ n: number }>("select count(*)::int as n from public.products");
    expect(after.rows[0].n).toBe(before.rows[0].n);
  });

  it("refuses admins without a catalogue role", async () => {
    await expect(saveProduct(USERS.enquiry, productPayload())).rejects.toThrow(/Not allowed/);
  });

  it("cannot be called by the public", async () => {
    await expect(saveProduct("anon", productPayload())).rejects.toThrow(/permission denied/);
  });
});

describe("admin_save_category", () => {
  it("prevents placing a category inside its own sub-category", async () => {
    const [parent, child] = await asCommit(db, USERS.catalog, async (tx) => {
      const p = await tx.query<{ id: string }>("select public.admin_save_category($1) as id", [
        { slug: "jewellery", translations: { en: { name: "Jewellery" } } },
      ]);
      const c = await tx.query<{ id: string }>("select public.admin_save_category($1) as id", [
        { slug: "payal", parent_id: p.rows[0].id, translations: { en: { name: "Payal" } } },
      ]);
      return [p.rows[0].id, c.rows[0].id];
    });

    await expect(
      as(db, USERS.catalog, (tx) =>
        tx.query("select public.admin_save_category($1)", [
          { id: parent, slug: "jewellery", parent_id: child, translations: { en: { name: "J" } } },
        ]),
      ),
    ).rejects.toThrow(/inside itself/);
  });
});

describe("product images", () => {
  it("keeps exactly one primary image and applies a new order", async () => {
    await as(db, USERS.catalog, async (tx) => {
      const { rows } = await tx.query<{ id: string }>(
        "select public.admin_save_product($1) as id",
        [productPayload({ code: "RO-IMG-001", slug: "img-test" })],
      );
      const pid = rows[0].id;
      const imgs = await tx.query<{ id: string }>(
        `insert into public.product_images (product_id, storage_path, is_primary, sort_order)
         values ($1, 'a.jpg', true, 0), ($1, 'b.jpg', false, 1), ($1, 'c.jpg', false, 2)
         returning id`,
        [pid],
      );
      const [a, b, c] = imgs.rows.map((r) => r.id);

      await tx.query("select public.admin_set_primary_image($1)", [c]);
      const primary = await tx.query<{ id: string }>(
        "select id from public.product_images where product_id = $1 and is_primary",
        [pid],
      );
      expect(primary.rows).toEqual([{ id: c }]);

      await tx.query("select public.admin_reorder_product_images($1, $2)", [pid, [c, a, b]]);
      const order = await tx.query<{ id: string }>(
        "select id from public.product_images where product_id = $1 order by sort_order",
        [pid],
      );
      expect(order.rows.map((r) => r.id)).toEqual([c, a, b]);
    });
  });
});

describe("inventory ledger", () => {
  it("moves stock only through movements and never below zero", async () => {
    await as(db, USERS.catalog, async (tx) => {
      const { rows } = await tx.query<{ id: string }>(
        "select public.admin_save_product($1) as id",
        [productPayload({ code: "RO-STK-001", slug: "stock-test" })],
      );
      const v = await tx.query<{ id: string }>(
        "insert into public.product_variants (product_id, sku, size_label) values ($1, 'RO-STK-001-9', '9 inch') returning id",
        [rows[0].id],
      );
      const vid = v.rows[0].id;

      await tx.query(
        "insert into public.inventory_movements (variant_id, quantity_change, reason) values ($1, 10, 'production'), ($1, -3, 'sale')",
        [vid],
      );
      const stock = await tx.query<{ stock_qty: number }>(
        "select stock_qty from public.product_variants where id = $1",
        [vid],
      );
      expect(stock.rows[0].stock_qty).toBe(7);

      await expect(
        tx.query("update public.product_variants set stock_qty = 100 where id = $1", [vid]),
      ).rejects.toThrow(/inventory movement/);
    });

    await expect(
      as(db, USERS.catalog, async (tx) => {
        const { rows } = await tx.query<{ id: string }>(
          "select id from public.product_variants limit 1",
        );
        await tx.query(
          "insert into public.inventory_movements (variant_id, quantity_change, reason) values ($1, -1000, 'sale')",
          [rows[0].id],
        );
      }),
    ).rejects.toThrow(/stock_qty/);
  });
});

describe("form → schema → database", () => {
  it("saves exactly what the product form schema produces", async () => {
    const { productSchema, formDataToObject } = await import("@/features/admin/catalog/schemas");
    const f = new FormData();
    for (const [k, v] of [
      ["code", "ro-frm-001"],
      ["slug", "form-product"],
      ["status", "published"],
      ["availability", "in_stock"],
      ["category_id", ""],
      ["purity_grade_id", ""],
      ["gross_weight_g", "10.5"],
      ["net_weight_g", ""],
      ["min_order_qty_wholesale", "50"],
      ["is_featured", "on"],
      ["translations.en.name", "Form Product"],
      ["translations.en.short_description", ""],
      ["translations.mr.name", "फॉर्म"],
      ["translations.hi.name", ""],
      ["collection_ids[]", collections["baby-kids"]],
    ]) {
      f.append(k, v);
    }
    const payload = productSchema.parse(formDataToObject(f));

    await as(db, USERS.catalog, async (tx) => {
      const { rows } = await tx.query<{ id: string }>(
        "select public.admin_save_product($1) as id",
        [payload],
      );
      const p = await tx.query<Record<string, unknown>>(
        "select code, status, gross_weight_g::text, net_weight_g, is_featured, min_order_qty_wholesale from public.products where id = $1",
        [rows[0].id],
      );
      expect(p.rows[0]).toEqual({
        code: "RO-FRM-001",
        status: "published",
        gross_weight_g: "10.500",
        net_weight_g: null,
        is_featured: true,
        min_order_qty_wholesale: 50,
      });
      const tr = await tx.query<{ locale: string; short_description: string | null }>(
        "select locale, short_description from public.product_translations where product_id = $1 order by locale",
        [rows[0].id],
      );
      expect(tr.rows).toEqual([
        { locale: "en", short_description: null },
        { locale: "mr", short_description: null },
      ]);
    });
  });
});
