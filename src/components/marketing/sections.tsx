import type { LucideIcon } from "lucide-react";
import { MessageCircle, Send } from "lucide-react";
import { OrnamentDivider } from "@/components/brand/logo";
import { buildWhatsAppUrl } from "@/features/enquiries/whatsapp";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";

export type TextItem = { title: string; body: string };

export function SectionHeading({
  eyebrow,
  title,
  intro,
  align = "center",
  id,
}: {
  eyebrow?: string;
  title: string;
  intro?: string;
  align?: "center" | "left";
  id?: string;
}) {
  return (
    <div className={cn(align === "center" ? "mx-auto max-w-2xl text-center" : "max-w-2xl")}>
      {eyebrow ? <p className="eyebrow text-gold-deep">{eyebrow}</p> : null}
      <h2 id={id} className="mt-3 font-heading text-3xl font-semibold text-navy sm:text-4xl">
        {title}
      </h2>
      <OrnamentDivider
        className={cn("mt-5", align === "left" && "justify-start [&>span:first-child]:hidden")}
      />
      {intro ? <p className="mt-5 text-lg leading-relaxed text-muted-foreground">{intro}</p> : null}
    </div>
  );
}

export function FeatureGrid({ items, icons }: { items: TextItem[]; icons: LucideIcon[] }) {
  return (
    <ul className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
      {items.map((item, i) => {
        const Icon = icons[i % icons.length];
        return (
          <li key={item.title} className="rounded-sm border border-border bg-white p-6">
            <span className="flex size-12 items-center justify-center rounded-full border border-gold/60 bg-navy text-gold">
              <Icon aria-hidden="true" className="size-5" strokeWidth={1.5} />
            </span>
            <h3 className="mt-4 font-heading text-xl font-semibold text-navy">{item.title}</h3>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{item.body}</p>
          </li>
        );
      })}
    </ul>
  );
}

export function StepList({ items }: { items: TextItem[] }) {
  return (
    <ol className="grid gap-6 md:grid-cols-2 lg:grid-cols-5">
      {items.map((item, i) => (
        <li key={item.title} className="relative border-t-2 border-gold pt-5">
          <span className="font-heading text-4xl text-gold-deep/60" aria-hidden="true">
            {String(i + 1).padStart(2, "0")}
          </span>
          <h3 className="mt-2 font-heading text-lg font-semibold text-navy">{item.title}</h3>
          <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{item.body}</p>
        </li>
      ))}
    </ol>
  );
}

export function ChecklistCard({ title, items }: { title: string; items: string[] }) {
  return (
    <div className="rounded-sm border border-gold/50 bg-white p-6">
      <h3 className="font-heading text-xl font-semibold text-navy">{title}</h3>
      <ul className="mt-4 space-y-2 text-sm text-charcoal/85">
        {items.map((item) => (
          <li key={item} className="flex gap-3">
            <span className="mt-2 size-1.5 shrink-0 rotate-45 bg-gold" aria-hidden="true" />
            {item}
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Navy call-to-action band. WhatsApp shows only when a number is configured. */
export function CtaBand({
  title,
  body,
  primary,
  whatsapp,
}: {
  title: string;
  body: string;
  primary: { label: string; href: string };
  whatsapp?: { label: string; number: string | null; message: string };
}) {
  return (
    <section className="bg-jaali text-ivory">
      <div className="mx-auto flex max-w-5xl flex-col items-center px-4 py-16 text-center sm:px-6">
        <h2 className="font-heading text-3xl font-semibold sm:text-4xl">{title}</h2>
        <p className="mt-4 max-w-2xl text-ivory/80">{body}</p>
        <div className="mt-8 flex flex-wrap justify-center gap-4">
          <Link
            href={primary.href}
            className="inline-flex h-12 items-center gap-2 rounded-sm bg-gold px-6 font-medium text-navy hover:bg-gold-light"
          >
            <Send aria-hidden="true" className="size-4" />
            {primary.label}
          </Link>
          {whatsapp?.number ? (
            <a
              href={buildWhatsAppUrl(whatsapp.number, whatsapp.message)}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-12 items-center gap-2 rounded-sm border border-ivory/40 px-6 font-medium text-ivory hover:border-gold hover:text-gold"
            >
              <MessageCircle aria-hidden="true" className="size-5" />
              {whatsapp.label}
            </a>
          ) : null}
        </div>
      </div>
    </section>
  );
}
