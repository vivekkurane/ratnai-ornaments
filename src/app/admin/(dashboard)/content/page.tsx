import { ExternalLink } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { PageHeading, Section } from "@/features/admin/components/form-kit";
import { MessageBadges, MessageEditor } from "@/features/admin/components/message-editor";
import {
  getMessageEntries,
  PAGE_GROUPS,
  PAGE_PREVIEW_PATH,
  type PageGroupSlug,
} from "@/features/admin/content/messages";
import { CONTENT_ROLES } from "@/features/admin/navigation";
import { requireAdmin } from "@/lib/auth/guards";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Page content" };

async function PageContent({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireAdmin(CONTENT_ROLES);
  const sp = await searchParams;
  const slug = (Array.isArray(sp.page) ? sp.page[0] : sp.page) ?? "home";
  const group = PAGE_GROUPS.find((g) => g.slug === slug) ?? PAGE_GROUPS[0];
  const entries = (await getMessageEntries()).filter((e) =>
    (group.namespaces as readonly string[]).includes(e.namespace),
  );
  const preview = PAGE_PREVIEW_PATH[group.slug as PageGroupSlug];

  return (
    <div className="space-y-5">
      <nav aria-label="Page" className="-mx-1 overflow-x-auto">
        <div className="flex gap-1 border-b px-1">
          {PAGE_GROUPS.map((g) => (
            <Link
              key={g.slug}
              href={g.slug === "home" ? "/admin/content" : `/admin/content?page=${g.slug}`}
              aria-current={g.slug === group.slug ? "page" : undefined}
              className={cn(
                "-mb-px border-b-2 px-3 py-2 text-sm whitespace-nowrap",
                g.slug === group.slug
                  ? "border-gold-deep font-medium text-navy"
                  : "border-transparent text-muted-foreground hover:text-navy",
              )}
            >
              {g.label}
            </Link>
          ))}
        </div>
      </nav>

      <Section
        title={group.label}
        description={
          <>
            {entries.length} texts, in the order they appear in the site&apos;s text files. Open one
            to edit it in English, Marathi and Hindi.{" "}
            {preview ? (
              <a
                href={`/en${preview === "/" ? "" : preview}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-gold-deep hover:underline"
              >
                View the page <ExternalLink aria-hidden="true" className="size-3.5" />
              </a>
            ) : null}
          </>
        }
      >
        <ul className="divide-y">
          {entries.map((e) => (
            <li key={e.id} className="py-3">
              <details>
                <summary className="cursor-pointer">
                  <span className="flex flex-wrap items-center gap-2">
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
      </Section>
    </div>
  );
}

export default function ContentPage({ searchParams }: PageProps<"/admin/content">) {
  return (
    <div className="space-y-6">
      <PageHeading
        eyebrow="Website"
        title="Page content"
        description="Change the wording of any page without a developer. Edits appear on the website within a minute; clearing a box brings back the original text."
      />
      <Suspense fallback={<Skeleton className="h-96 w-full" />}>
        <PageContent searchParams={searchParams} />
      </Suspense>
    </div>
  );
}
