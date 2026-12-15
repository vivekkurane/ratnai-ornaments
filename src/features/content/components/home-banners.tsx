import { ArrowRight } from "lucide-react";
import { getImageProps } from "next/image";
import type { Banner } from "@/features/content/banners";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";

/** One banner image, with an optional phone crop (art direction). */
function BannerImage({ banner, sizes }: { banner: Banner; sizes: string }) {
  // Lazy-loaded: banners sit below the hero, which keeps loading priority.
  const common = { alt: banner.alt, sizes, fill: true } as const;
  const {
    props: { srcSet: desktop, ...rest },
  } = getImageProps({ ...common, src: banner.imageUrl });
  const mobile = banner.mobileImageUrl
    ? getImageProps({ ...common, src: banner.mobileImageUrl }).props.srcSet
    : null;
  return (
    <picture>
      {mobile ? <source media="(max-width: 639px)" srcSet={mobile} /> : null}
      <source media="(min-width: 640px)" srcSet={desktop} />
      {/* eslint-disable-next-line jsx-a11y/alt-text -- alt comes from getImageProps */}
      <img
        {...rest}
        className="object-cover transition-transform duration-500 group-hover:scale-[1.02]"
      />
    </picture>
  );
}

function BannerCard({ banner, single }: { banner: Banner; single: boolean }) {
  const hasText = Boolean(banner.title || banner.subtitle || banner.ctaLabel);
  const body = (
    <div
      className={cn(
        "group relative overflow-hidden rounded-sm border border-gold/40 bg-navy",
        single
          ? banner.mobileImageUrl
            ? "aspect-[4/5] sm:aspect-[21/9]"
            : "aspect-[16/9] sm:aspect-[21/9]"
          : "aspect-[4/3]",
      )}
    >
      <BannerImage
        banner={banner}
        sizes={single ? "(min-width: 1280px) 1216px, 100vw" : "(min-width: 768px) 33vw, 100vw"}
      />
      {hasText ? (
        <div className="absolute inset-0 flex flex-col justify-end bg-gradient-to-t from-navy/85 via-navy/25 to-transparent p-6 text-ivory sm:p-8">
          {banner.title ? (
            <h3
              className={cn(
                "font-heading font-semibold text-balance",
                single ? "text-2xl sm:text-4xl" : "text-xl sm:text-2xl",
              )}
            >
              {banner.title}
            </h3>
          ) : null}
          {banner.subtitle ? (
            <p className="mt-2 max-w-2xl text-sm text-ivory/85 sm:text-base">{banner.subtitle}</p>
          ) : null}
          {banner.ctaLabel && banner.href ? (
            <span className="mt-4 inline-flex items-center gap-2 self-start rounded-sm bg-gold px-4 py-2 text-sm font-medium text-navy">
              {banner.ctaLabel} <ArrowRight aria-hidden="true" className="size-4" />
            </span>
          ) : null}
        </div>
      ) : null}
    </div>
  );

  if (!banner.href) return body;
  const linkClass =
    "block rounded-sm focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-gold-deep";
  return banner.href.startsWith("/") ? (
    <Link href={banner.href} className={linkClass}>
      {body}
    </Link>
  ) : (
    <a href={banner.href} target="_blank" rel="noopener noreferrer" className={linkClass}>
      {body}
    </a>
  );
}

/** Admin-managed promotional banners. Renders nothing when none are live. */
export function HomeBanners({ banners, label }: { banners: Banner[]; label: string }) {
  if (!banners.length) return null;
  const single = banners.length === 1;
  return (
    <section aria-label={label} className="mx-auto max-w-7xl px-4 pt-14 sm:px-6 lg:px-8">
      <ul
        className={cn(
          "grid gap-6",
          !single && "md:grid-cols-2",
          banners.length === 3 && "lg:grid-cols-3",
        )}
      >
        {banners.map((b) => (
          <li key={b.id}>
            <BannerCard banner={b} single={single} />
          </li>
        ))}
      </ul>
    </section>
  );
}
