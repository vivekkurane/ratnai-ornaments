import type { PGlite } from "@electric-sql/pglite";
import { beforeAll, describe, expect, it } from "vitest";
import { as, createDb, USERS } from "./harness";

let db: PGlite;
let enquiryId: string;

beforeAll(async () => {
  db = await createDb();
  // Inserted as the server would (no signed-in user).
  const { rows } = await db.query<{ id: string }>(
    `insert into public.enquiries (type, name, phone, message, consent)
     values ('wholesale', 'Sunil Patil', '+919876543210', 'Need 500 anklets', true)
     returning id`,
  );
  enquiryId = rows[0].id;
}, 60_000);

describe("enquiry workflow", () => {
  it("enquiry managers change status and assignment", async () => {
    const row = await as(db, USERS.enquiry, async (tx) => {
      await tx.query(
        "update public.enquiries set status = 'quoted', assigned_to = $2 where id = $1",
        [enquiryId, USERS.enquiry],
      );
      const { rows } = await tx.query<{ status: string; assigned_to: string }>(
        "select status, assigned_to from public.enquiries where id = $1",
        [enquiryId],
      );
      return rows[0];
    });
    expect(row).toEqual({ status: "quoted", assigned_to: USERS.enquiry });
  });

  it("nobody can change what the customer sent", async () => {
    await expect(
      as(db, USERS.owner, (tx) =>
        tx.query("update public.enquiries set message = 'edited' where id = $1", [enquiryId]),
      ),
    ).rejects.toThrow(/Only status and assignment/);
  });

  it("catalogue managers cannot see enquiries", async () => {
    const count = await as(db, USERS.catalog, async (tx) => {
      const { rows } = await tx.query<{ n: number }>(
        "select count(*)::int as n from public.enquiries",
      );
      return rows[0].n;
    });
    expect(count).toBe(0);
  });

  it("notes are written as the signed-in user and deleted only by author or owner", async () => {
    const result = await as(db, USERS.enquiry, async (tx) => {
      const { rows } = await tx.query<{ id: string; author_id: string }>(
        "insert into public.enquiry_notes (enquiry_id, body) values ($1, 'Called back') returning id, author_id",
        [enquiryId],
      );
      const forged = await tx
        .query(
          "insert into public.enquiry_notes (enquiry_id, body, author_id) values ($1, 'x', $2)",
          [enquiryId, USERS.owner],
        )
        .then(
          () => "inserted",
          (e: Error) => e.message,
        );
      return { note: rows[0], forged };
    });
    expect(result.note.author_id).toBe(USERS.enquiry);
    expect(result.forged).toMatch(/row-level security/);
  });
});

describe("staff directory", () => {
  const directory = (who: string) =>
    as(db, who, async (tx) => {
      const { rows } = await tx.query<{ full_name: string }>(
        "select full_name from public.admin_user_directory()",
      );
      return rows.map((r) => r.full_name);
    });

  it("lists every admin's name for any admin", async () => {
    expect(await directory(USERS.enquiry)).toEqual(["Catalogue", "Enquiry", "Owner"]);
  });

  it("is empty for signed-in non-admins and refused to anon", async () => {
    expect(await directory("00000000-0000-0000-0000-0000000000ff")).toEqual([]);
    await expect(
      as(db, "anon", (tx) => tx.query("select * from public.admin_user_directory()")),
    ).rejects.toThrow(/permission denied/);
  });

  it("nobody can remove their own access", async () => {
    const removed = await as(db, USERS.owner, async (tx) => {
      const { rows } = await tx.query("delete from public.admin_users where id = $1 returning id", [
        USERS.owner,
      ]);
      return rows.length;
    });
    expect(removed).toBe(0);
  });

  it("owners can remove others; non-owners cannot touch owners", async () => {
    const removed = await as(db, USERS.owner, async (tx) => {
      const { rows } = await tx.query<{ id: string }>(
        "delete from public.admin_users where id = $1 returning id",
        [USERS.catalog],
      );
      return rows.length;
    });
    expect(removed).toBe(1);
    // An enquiry manager has no write access to admin_users at all.
    const changed = await as(db, USERS.enquiry, async (tx) => {
      const { rows } = await tx.query(
        "update public.admin_users set full_name = 'x' where id = $1 returning id",
        [USERS.owner],
      );
      return rows.length;
    });
    expect(changed).toBe(0);
  });

  it("shows sign-in emails only to owners and admins", async () => {
    const overview = (who: string) =>
      as(db, who, async (tx) => {
        const { rows } = await tx.query<{ email: string }>(
          "select email from public.admin_users_overview()",
        );
        return rows.map((r) => r.email);
      });
    expect(await overview(USERS.owner)).toHaveLength(3);
    expect(await overview(USERS.enquiry)).toEqual([]);
  });
});
