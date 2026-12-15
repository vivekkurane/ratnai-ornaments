import { cn } from "@/lib/utils";

/**
 * RO monogram emblem — concept artwork for approval.
 * A temple-arch (mehrab) crest with a kalash finial and a fine beaded border,
 * enclosing an interlaced R and O. Final production logo should be
 * vector-refined by a designer (outlined letterforms, no live text).
 */
export function Emblem({
  className,
  title = "Ratnai Ornaments emblem",
  tone = "gold",
}: {
  className?: string;
  title?: string;
  tone?: "gold" | "navy";
}) {
  const stroke = tone === "gold" ? "var(--color-gold)" : "var(--color-navy)";
  const letter = tone === "gold" ? "var(--color-gold)" : "var(--color-navy)";
  return (
    <svg
      viewBox="0 0 64 80"
      {...(title ? { role: "img", "aria-label": title } : { "aria-hidden": true })}
      className={cn("h-12 w-auto", className)}
    >
      {title ? <title>{title}</title> : null}
      {/* Kalash finial */}
      <circle cx="32" cy="4" r="2.2" fill={stroke} />
      <path d="M28.5 9.5 h7 l-1 3 h-5 z" fill={stroke} />
      {/* Outer arch */}
      <path
        d="M6 77 V36 C6 24 16 16 32 12 C48 16 58 24 58 36 V77 Z"
        fill="none"
        stroke={stroke}
        strokeWidth="1.6"
      />
      {/* Inner arch */}
      <path
        d="M11 73 V37.5 C11 28 19 21.5 32 18 C45 21.5 53 28 53 37.5 V73 Z"
        fill="none"
        stroke={stroke}
        strokeWidth="0.7"
        strokeDasharray="0.1 2.4"
        strokeLinecap="round"
      />
      {/* Interlaced R O */}
      <g fontFamily="var(--font-cormorant), 'Cormorant Garamond', Georgia, serif" fill={letter}>
        <text x="17.5" y="57" fontSize="26" fontWeight="600">
          R
        </text>
        <text x="29" y="57" fontSize="26" fontWeight="500">
          O
        </text>
      </g>
      {/* Base hairline with lotus bud */}
      <path d="M16 66 H48" stroke={stroke} strokeWidth="0.7" />
      <path d="M32 62.5 c-2 1.6 -2 3.4 0 5 c2 -1.6 2 -3.4 0 -5 z" fill={stroke} />
    </svg>
  );
}

/** Full lockup: emblem + wordmark (+ optional tagline). */
export function Logo({
  className,
  tone = "gold",
  showTagline = false,
  tagline,
}: {
  className?: string;
  tone?: "gold" | "navy";
  showTagline?: boolean;
  tagline?: string;
}) {
  const text = tone === "gold" ? "text-ivory" : "text-navy";
  const accent = tone === "gold" ? "text-gold" : "text-gold-deep";
  return (
    <span className={cn("inline-flex items-center gap-3", className)}>
      <Emblem tone={tone} className="h-11" title="" />
      <span className="flex flex-col leading-none">
        <span
          className={cn(
            "font-heading text-[1.35rem] font-semibold tracking-[0.18em] uppercase",
            text,
          )}
        >
          Ratnai
        </span>
        <span className={cn("mt-1 text-[0.62rem] tracking-[0.42em] uppercase", accent)}>
          Ornaments
        </span>
        {showTagline && tagline ? (
          <span className={cn("mt-2 text-xs italic", accent)}>{tagline}</span>
        ) : null}
      </span>
    </span>
  );
}

/** Small ornamental divider (lotus between gold hairlines). */
export function OrnamentDivider({ className }: { className?: string }) {
  return (
    <div className={cn("flex items-center justify-center gap-3", className)} aria-hidden="true">
      <span className="hairline-gold w-16 sm:w-24" />
      <svg viewBox="0 0 24 12" className="h-3 w-6 text-gold" fill="currentColor">
        <path d="M12 0c-2.5 2.5-2.5 6 0 12 2.5-6 2.5-9.5 0-12z" />
        <path
          d="M12 12C9 8 5 6.5 1 7c3 1.5 6 3.5 11 5zM12 12c3-4 7-5.5 11-5-3 1.5-6 3.5-11 5z"
          opacity=".7"
        />
      </svg>
      <span className="hairline-gold w-16 sm:w-24" />
    </div>
  );
}
