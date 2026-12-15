import { OrnamentDivider } from "@/components/brand/logo";
import { Link } from "@/i18n/navigation";

export type Crumb = { label: string; href?: string };

/** Navy page banner with breadcrumbs, used by all inner public pages. */
export function PageHeader({
  eyebrow,
  title,
  description,
  crumbs,
  breadcrumbLabel,
}: {
  eyebrow?: string;
  title: string;
  description?: string | null;
  crumbs?: Crumb[];
  breadcrumbLabel?: string;
}) {
  return (
    <section className="bg-jaali text-ivory">
      <div className="mx-auto max-w-7xl px-4 pt-8 pb-14 sm:px-6 lg:px-8">
        {crumbs?.length ? (
          <nav aria-label={breadcrumbLabel} className="mb-8 text-sm">
            <ol className="flex flex-wrap items-center gap-2 text-ivory/60">
              {crumbs.map((c, i) => (
                <li key={`${c.label}-${i}`} className="flex items-center gap-2">
                  {i > 0 ? <span aria-hidden="true">/</span> : null}
                  {c.href ? (
                    <Link href={c.href} className="hover:text-gold">
                      {c.label}
                    </Link>
                  ) : (
                    <span aria-current="page" className="text-ivory/90">
                      {c.label}
                    </span>
                  )}
                </li>
              ))}
            </ol>
          </nav>
        ) : null}
        {eyebrow ? <p className="eyebrow text-gold">{eyebrow}</p> : null}
        <h1 className="mt-3 font-heading text-4xl font-semibold text-balance sm:text-5xl">
          {title}
        </h1>
        <OrnamentDivider className="mt-5 justify-start [&>span:first-child]:hidden" />
        {description ? (
          <p className="mt-5 max-w-2xl text-lg leading-relaxed text-ivory/80">{description}</p>
        ) : null}
      </div>
    </section>
  );
}
