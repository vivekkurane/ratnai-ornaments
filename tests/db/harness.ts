/**
 * In-memory Postgres (PGlite) with minimal stand-ins for the parts of Supabase
 * the migrations rely on: the anon/authenticated/service_role roles, auth.uid()
 * and auth.users, and the storage tables. Lets the real migrations, RLS
 * policies and functions be tested without Docker or a Supabase project.
 *
 * Not a full Supabase: no PostgREST, GoTrue or Storage API. Policies are
 * exercised by switching role and setting the JWT subject, as PostgREST does.
 */
import { PGlite, type Transaction } from "@electric-sql/pglite";
import { citext } from "@electric-sql/pglite/contrib/citext";
import { pgcrypto } from "@electric-sql/pglite/contrib/pgcrypto";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

const ROOT = join(import.meta.dirname, "..", "..", "supabase");

const PRELUDE = `
create schema if not exists extensions;
create role anon nologin;
create role authenticated nologin;
create role service_role nologin bypassrls;

create schema auth;
create table auth.users (
  id uuid primary key,
  email text,
  email_confirmed_at timestamptz,
  last_sign_in_at timestamptz
);
create function auth.uid() returns uuid language sql stable as
  $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;

create schema storage;
create table storage.buckets (
  id text primary key, name text not null, public boolean default false,
  file_size_limit bigint, allowed_mime_types text[]
);
create table storage.objects (
  id uuid primary key default gen_random_uuid(),
  bucket_id text references storage.buckets (id), name text, owner uuid
);
alter table storage.objects enable row level security;

grant usage on schema public, auth, extensions, storage to anon, authenticated, service_role;
grant execute on function auth.uid() to anon, authenticated, service_role;
grant select, insert, update, delete on storage.objects to authenticated, service_role;
alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
alter default privileges in schema public grant all on sequences to anon, authenticated, service_role;
alter default privileges in schema public grant execute on functions to anon, authenticated, service_role;
`;

export const USERS = {
  owner: "00000000-0000-0000-0000-0000000000a1",
  catalog: "00000000-0000-0000-0000-0000000000a2",
  enquiry: "00000000-0000-0000-0000-0000000000a3",
} as const;

export async function createDb({ seed = false } = {}): Promise<PGlite> {
  const db = new PGlite({ extensions: { citext, pgcrypto } });
  await db.exec(PRELUDE);

  const dir = join(ROOT, "migrations");
  for (const file of readdirSync(dir).sort()) {
    if (!file.endsWith(".sql")) continue;
    try {
      await db.exec(readFileSync(join(dir, file), "utf8"));
    } catch (error) {
      throw new Error(`Migration ${file} failed: ${(error as Error).message}`);
    }
  }
  if (seed) await db.exec(readFileSync(join(ROOT, "seed.sql"), "utf8"));

  await db.exec(`
    insert into auth.users (id, email) values
      ('${USERS.owner}', 'owner@test.local'),
      ('${USERS.catalog}', 'catalog@test.local'),
      ('${USERS.enquiry}', 'enquiry@test.local');
    insert into public.admin_users (id, full_name, role) values
      ('${USERS.owner}', 'Owner', 'owner'),
      ('${USERS.catalog}', 'Catalogue', 'catalog_manager'),
      ('${USERS.enquiry}', 'Enquiry', 'enquiry_manager');
  `);
  return db;
}

/** Runs fn as a signed-in user (role authenticated) or as anon; always rolled back. */
export async function as<T>(
  db: PGlite,
  who: string | "anon",
  fn: (tx: Transaction) => Promise<T>,
): Promise<T> {
  let result: T;
  await db
    .transaction(async (tx) => {
      if (who === "anon") {
        await tx.exec(`set local role anon; select set_config('request.jwt.claim.sub', '', true);`);
      } else {
        await tx.exec(
          `set local role authenticated; select set_config('request.jwt.claim.sub', '${who}', true);`,
        );
      }
      result = await fn(tx);
      throw ROLLBACK;
    })
    .catch((e) => {
      if (e !== ROLLBACK) throw e;
    });
  return result!;
}

/** Like `as`, but commits (for setting up data through the real code path). */
export async function asCommit<T>(
  db: PGlite,
  who: string,
  fn: (tx: Transaction) => Promise<T>,
): Promise<T> {
  return db.transaction(async (tx) => {
    await tx.exec(
      `set local role authenticated; select set_config('request.jwt.claim.sub', '${who}', true);`,
    );
    return fn(tx);
  });
}

const ROLLBACK = Symbol("rollback");
