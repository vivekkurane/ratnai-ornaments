import { Search } from "lucide-react";
import type { Metadata } from "next";
import Form from "next/form";
import Link from "next/link";
import { Suspense } from "react";
import { buttonVariants } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { inputClass, PageHeading, Section } from "@/features/admin/components/form-kit";
import { MessageBadges, MessageEditor } from "@/features/admin/components/message-editor";
import { getMessageEntries, type MessageEntry } from "@/features/admin/content/messages";
import { CONTENT_ROLES } from "@/features/admin/navigation";
import { requireAdmin } from "@/lib/auth/guards";

export const metadata: Metadata = { title: "Language content" };

const PAGE_SIZE = 30;
const SHOW = {
  all: "All texts",
  missing_mr: "Missing Marathi",
  missing_hi: "Missing Hindi",
  edited: "Edited",
} as const;
type Show = keyof typeof SHOW;

const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";

function matches(e: MessageEntry, show: Show, ns: string, q: string) {
  if (ns && e.namespace !== ns) return false;
  if (show === "missing_mr" && (e.translated.mr || e.overrides.mr)) return false;
  if (show === "missing_hi" && (e.translated.hi || e.overrides.hi)) return false;
  if (show === "edited" && !Object.keys(e.overrides).length) return false;
  if (!q) return true;
  const haystack = [e.id, e.label, ...Object.values(e.shipped), ...Object.values(e.overrides)]
    .join("\n")
    .toLocaleLowerCase();
  return haystack.includes(q.toLocaleLowerCase());
}

async function Translations({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireAdmin(CONTENT_ROLES);
  const sp = await searchParams;
  const showParam = first(sp.show);
  const show: Show = showParam in SHOW ? (showParam as Show) : "all";
  const q = first(sp.q).trim().slice(0, 80);
  const all = await getMessageEntries();
  const namespaces = [...new Set(all.map((e) => e.namespace))];
  const ns = namespaces.includes(first(sp.ns)) ? first(sp.ns) : "";
  const page = Math.max(1, Math.min(1000, Number(first(sp.page)) || 1));

  const filtered = all.filter((e) => matches(e, show, ns, q));
  const pages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const visible = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  const missing = {
    mr: all.filter((e) => !e.translated.mr && !e.overrides.mr).length,
    hi: all.filter((e) => !e.translated.hi && !e.overrides.hi).length,
  };
  const href = (patch: Record<string, string | number>) => {
    const p = new URLSearchParams();
    const merged = { show, ns, q, page: 1, ...patch };
    if (merged.show !== "all") p.set("show", String(merged.show));
    if (merged.ns) p.set("ns", String(merged.ns));
    if (merged.q) p.set("q", String(merged.q));
    if (Number(merged.page) > 1) p.set("page", String(merged.page));
    const s = p.toString();
    return s ? `/admin/translations?${s}` : "/admin/translations";
  };

  return (
    <div className="space-y-5">
      <p className="text-sm text-muted-foreground">
        {all.length} texts · {missing.mr} without Marathi · {missing.hi} without Hindi. Texts
        without a translation show in English.
      </p>
      <Form action="/admin/translations" className="flex flex-wrap items-end gap-3" role="search">
        <div className="space-y-1.5">
          <label htmlFor="t-show" className="block text-sm font-medium text-navy">
            Show
          </label>
          <select id="t-show" name="show" defaultValue={show} className={inputClass}>
            {(Object.keys(SHOW) as Show[]).map((s) => (
              <option key={s} value={s}>
                {SHOW[s]}
              </option>
            ))}
          </select>
        </div>
        <div className="space-y-1.5">
          <label htmlFor="t-ns" className="block text-sm font-medium text-navy">
            Section
          </label>
          <select id="t-ns" name="ns" defaultValue={ns} className={inputClass}>
            <option value="">All sections</option>
            {namespaces.map((n) => (
              <option key={n} value={n}>
                {n}
              </option>
            ))}
          </select>
        </div>
        <div className="min-w-60 flex-1 space-y-1.5">
          <label htmlFor="t-q" className="block text-sm font-medium text-navy">
            Search
          </label>
          <input
            id="t-q"
            name="q"
            type="search"
            defaultValue={q}
            placeholder="Words in any language"
            className={inputClass}
          />
        </div>
        <button type="submit" className={buttonVariants({ variant: "outline" })}>
          <Search aria-hidden="true" /> Filter
        </button>
      </Form>

      <Section title={`${filtered.length} text${filtered.length === 1 ? "" : "s"}`}>
        {visible.length ? (
          <ul className="divide-y">
            {visible.map((e) => (
              <li key={e.id} className="py-3">
                <details>
                  <summary className="cursor-pointer">
                    <span className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs text-muted-foreground">{e.namespace}</span>
                      <span className="font-medium text-navy">{e.label}</span>
                      <MessageBadges entry={e} />
                    </span>
                    <span className="mt-1 line-clamp-2 block text-sm text-muted-foreground">
                      {e.overrides.en ?? e.shipped.en}
                    </span>
                  </summary>
                  <div className="mt-4">
                    <MessageEditor entry={e} />
                  </div>
                </details>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-muted-foreground">Nothing matches these filters.</p>
        )}
        {pages > 1 ? (
          <nav aria-label="Pages" className="mt-4 flex items-center justify-between text-sm">
            {page > 1 ? (
              <Link href={href({ page: page - 1 })} className="text-gold-deep hover:underline">
                ← Previous
              </Link>
            ) : (
              <span />
            )}
            <span className="text-muted-foreground">
              Page {page} of {pages}
            </span>
            {page < pages ? (
              <Link href={href({ page: page + 1 })} className="text-gold-deep hover:underline">
                Next →
              </Link>
            ) : (
              <span />
            )}
          </nav>
        ) : null}
      </Section>
    </div>
  );
}

export default function TranslationsPage({ searchParams }: PageProps<"/admin/translations">) {
  return (
    <div className="space-y-6">
      <PageHeading
        eyebrow="Website"
        title="Language content"
        description="Every text on the website in English, Marathi and Hindi. Fill in missing translations or correct existing ones; a native speaker should review new Marathi and Hindi text."
      />
      <Suspense fallback={<Skeleton className="h-96 w-full" />}>
        <Translations searchParams={searchParams} />
      </Suspense>
    </div>
  );
}
