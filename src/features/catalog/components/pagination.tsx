import { ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";

/** Plain links that keep the current filters; `basePath` already includes the locale. */
export function Pagination({
  basePath,
  query,
  page,
  pageCount,
  labels,
}: {
  basePath: string;
  query: Record<string, string | undefined>;
  page: number;
  pageCount: number;
  labels: { nav: string; previous: string; next: string; status: string };
}) {
  if (pageCount <= 1) return null;

  const href = (p: number) => {
    const qs = new URLSearchParams();
    for (const [k, v] of Object.entries(query)) if (v && k !== "page") qs.set(k, v);
    if (p > 1) qs.set("page", String(p));
    const s = qs.toString();
    return s ? `${basePath}?${s}` : basePath;
  };

  const linkClass =
    "inline-flex h-10 items-center gap-1 rounded-sm border border-border bg-white px-3 text-sm text-navy hover:border-gold";
  const disabled = "opacity-40";

  const edge = (
    target: number,
    isDisabled: boolean,
    rel: "prev" | "next",
    children: React.ReactNode,
  ) =>
    isDisabled ? (
      <span className={cn(linkClass, disabled)} aria-hidden="true">
        {children}
      </span>
    ) : (
      <a href={href(target)} className={linkClass} rel={rel}>
        {children}
      </a>
    );

  return (
    <nav aria-label={labels.nav} className="mt-10 flex items-center justify-between gap-4">
      {edge(
        page - 1,
        page <= 1,
        "prev",
        <>
          <ChevronLeft aria-hidden="true" className="size-4" />
          {labels.previous}
        </>,
      )}
      <p className="text-sm text-muted-foreground">{labels.status}</p>
      {edge(
        page + 1,
        page >= pageCount,
        "next",
        <>
          {labels.next}
          <ChevronRight aria-hidden="true" className="size-4" />
        </>,
      )}
    </nav>
  );
}
