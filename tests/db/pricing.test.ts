import type { PGlite } from "@electric-sql/pglite";
import { beforeAll, describe, expect, it } from "vitest";
import { calculatePrice } from "@/features/pricing/calculate";
import { as, asCommit, createDb, USERS } from "./harness";

type Inputs = {
  enabled: boolean;
  today?: string;
  rounding?: "none" | "nearest_1" | "nearest_10";
  stale_days?: number;
  grades?: { id: string; rate: number | null; rate_date: string | null }[];
  components?: { code: string; kind: string }[];
  products?: {
    id: string;
    grade_id: string;
    verified: boolean;
    net: number;
    making_type: string | null;
    making_value: number | null;
    variants: { id: string; net: number | null; making_type: string | null }[];
  }[];
};

let db: PGlite;
let ids: { grade: string; calculated: string; requestPrice: string; draft: string };

const publicInputs = () =>
  as(db, "anon", async (tx) => {
    const { rows } = await tx.query<{ v: Inputs }>("select public.public_price_inputs() as v");
    return rows[0].v;
  });

beforeAll(async () => {
  db = await createDb();

  ids = await asCommit(db, USERS.owner, async (tx) => {
    const grade = await tx.query<{ id: string }>(
      "update public.purity_grades set is_active = true where code = '925' returning id",
    );
    const gradeId = grade.rows[0].id;
    await tx.query(
      `insert into public.silver_rates (purity_grade_id, rate_per_gram, effective_date, source)
       values ($1, 95.50, (now() at time zone 'Asia/Kolkata')::date, 'test'),
              ($1, 80.00, (now() at time zone 'Asia/Kolkata')::date - 3, 'test')`,
      [gradeId],
    );
    await tx.query(
      `insert into public.price_components (code, name, kind, method, base, value, is_active)
       values ('HALLMARK', 'Hallmarking', 'charge', 'fixed', 'subtotal', 45, true),
              ('GST_TEST', 'GST (test)', 'tax', 'percent', 'subtotal', 3, true),
              ('OLD', 'Inactive', 'tax', 'percent', 'subtotal', 50, false)`,
    );
    const cat = await tx.query<{ id: string }>("select public.admin_save_category($1) as id", [
      { slug: "anklets", translations: { en: { name: "Anklets" } } },
    ]);
    await tx.query(
      "update public.categories set default_making_charge_type = 'per_gram', default_making_charge_value = 12 where id = $1",
      [cat.rows[0].id],
    );

    const save = async (code: string, status: string) =>
      (
        await tx.query<{ id: string }>("select public.admin_save_product($1) as id", [
          {
            code,
            slug: code.toLowerCase(),
            status,
            availability: "in_stock",
            category_id: cat.rows[0].id,
            purity_grade_id: gradeId,
            purity_verified: true,
            net_weight_g: 40.25,
            translations: { en: { name: code } },
          },
        ])
      ).rows[0].id;
    const calculated = await save("RO-CALC", "published");
    const requestPrice = await save("RO-REQ", "published");
    const draft = await save("RO-DRAFT", "draft");
    await tx.query(
      "update public.products set price_display_mode = 'calculated' where id = any($1)",
      [[calculated, draft]],
    );
    await tx.query(
      `insert into public.product_variants (product_id, sku, size_label, net_weight_g, making_charge_type, making_charge_value)
       values ($1, 'RO-CALC-9', '9 inch', 38.5, null, null),
              ($1, 'RO-CALC-10', '10 inch', null, 'fixed', 500)`,
      [calculated],
    );
    return { grade: gradeId, calculated, requestPrice, draft };
  });
}, 60_000);

describe("public_price_inputs", () => {
  it("reveals nothing while prices are switched off", async () => {
    expect(await publicInputs()).toEqual({ enabled: false });
  });

  describe("when prices are switched on", () => {
    beforeAll(async () => {
      await asCommit(db, USERS.owner, (tx) =>
        tx.query(
          "update public.business_settings set prices_globally_enabled = true, price_rounding = 'nearest_1' where id = 1",
        ),
      );
    });

    it("returns only published products set to calculated", async () => {
      const inputs = await publicInputs();
      expect(inputs.enabled).toBe(true);
      expect(inputs.products?.map((p) => p.id)).toEqual([ids.calculated]);
    });

    it("returns today's rate, active components and the category making charge", async () => {
      const inputs = await publicInputs();
      expect(inputs.grades).toEqual([{ id: ids.grade, rate: 95.5, rate_date: inputs.today }]);
      expect(inputs.components?.map((c) => c.code).sort()).toEqual(["GST_TEST", "HALLMARK"]);
      const product = inputs.products![0];
      expect(product).toMatchObject({ making_type: "per_gram", making_value: 12, net: 40.25 });
      // Size overrides are passed through; the calculator applies size → product → category.
      expect(product.variants.map((v) => v.making_type).sort()).toEqual(["fixed", null]);
    });

    it("feeds the calculator to the hand-worked total (₹4,503)", async () => {
      const inputs = await publicInputs();
      const p = inputs.products![0];
      const grade = inputs.grades![0];
      const quote = calculatePrice({
        netWeightG: p.net,
        purity: { verified: p.verified, gradeActive: true },
        rate: { perGram: grade.rate!, effectiveDate: grade.rate_date! },
        making: { type: p.making_type as "per_gram", value: p.making_value! },
        components: inputs.components as never,
        rounding: inputs.rounding!,
        today: inputs.today!,
        staleDays: inputs.stale_days!,
      });
      expect(quote.ok && quote.totalPaise).toBe(450300);
    });
  });
});

describe("pricing permissions", () => {
  it("anon cannot read rates, components or making charges directly", async () => {
    for (const sql of [
      "select * from public.silver_rates",
      "select * from public.price_components",
      "select making_charge_value from public.products",
      "select default_making_charge_value from public.categories",
      "select making_charge_value from public.product_variants",
    ]) {
      await expect(as(db, "anon", (tx) => tx.query(sql))).rejects.toThrow(/permission denied/);
    }
  });

  it("catalogue managers enter rates but cannot correct or delete them", async () => {
    await as(db, USERS.catalog, async (tx) => {
      await tx.query(
        "insert into public.silver_rates (purity_grade_id, rate_per_gram, effective_date) values ($1, 96, (now() at time zone 'Asia/Kolkata')::date + 1)",
        [ids.grade],
      );
      const upd = await tx.query("update public.silver_rates set rate_per_gram = 1 returning id");
      expect(upd.rows).toHaveLength(0);
      const del = await tx.query("delete from public.silver_rates returning id");
      expect(del.rows).toHaveLength(0);
    });
  });

  it("owners can correct a rate", async () => {
    await as(db, USERS.owner, async (tx) => {
      const upd = await tx.query(
        "update public.silver_rates set rate_per_gram = 95.75 where rate_per_gram = 95.50 returning id",
      );
      expect(upd.rows).toHaveLength(1);
    });
  });

  it("only owners/admins change taxes and charges", async () => {
    await expect(
      as(db, USERS.catalog, (tx) =>
        tx.query(
          "insert into public.price_components (code, name, kind, method, value) values ('X', 'X', 'tax', 'percent', 1)",
        ),
      ),
    ).rejects.toThrow(/row-level security/);
  });

  it("allows one rate per grade per day", async () => {
    await expect(
      as(db, USERS.owner, (tx) =>
        tx.query(
          "insert into public.silver_rates (purity_grade_id, rate_per_gram, effective_date) values ($1, 99, (now() at time zone 'Asia/Kolkata')::date)",
          [ids.grade],
        ),
      ),
    ).rejects.toThrow(/duplicate key/);
  });

  it("new products start with the business default display mode", async () => {
    const modes = await as(db, USERS.owner, async (tx) => {
      await tx.query(
        "update public.business_settings set default_price_display_mode = 'calculated' where id = 1",
      );
      const saved = await tx.query<{ id: string }>("select public.admin_save_product($1) as id", [
        {
          code: "RO-NEW",
          slug: "ro-new",
          status: "draft",
          availability: "in_stock",
          translations: { en: { name: "New" } },
        },
      ]);
      // An explicit value is kept, not replaced by the default.
      const explicit = await tx.query<{ id: string }>(
        `insert into public.products (code, slug, status, availability, price_display_mode)
         values ('RO-HID', 'ro-hid', 'draft', 'in_stock', 'hidden') returning id`,
      );
      const { rows } = await tx.query<{ id: string; mode: string }>(
        "select id, price_display_mode as mode from public.products where id = any($1)",
        [[saved.rows[0].id, explicit.rows[0].id]],
      );
      const byId = new Map(rows.map((r) => [r.id, r.mode]));
      return [byId.get(saved.rows[0].id), byId.get(explicit.rows[0].id)];
    });
    expect(modes).toEqual(["calculated", "hidden"]);
  });
});
