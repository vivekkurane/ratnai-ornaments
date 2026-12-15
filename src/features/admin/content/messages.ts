import "server-only";
import en from "../../../../messages/en.json";
import hi from "../../../../messages/hi.json";
import mr from "../../../../messages/mr.json";
import { createClient } from "@/lib/supabase/server";

/**
 * Every website text that can be edited: the shipped message files, with
 * admin overrides (translation_overrides) on top. English is the master list.
 */

export type Lang = "en" | "mr" | "hi";
export const LANGS: Lang[] = ["en", "mr", "hi"];

type Tree = { [key: string]: string | Tree };

function flatten(tree: Tree, prefix = "", out = new Map<string, string>()) {
  for (const [k, v] of Object.entries(tree)) {
    const id = prefix ? `${prefix}.${k}` : k;
    if (typeof v === "string") out.set(id, v);
    else if (v && typeof v === "object") flatten(v as Tree, id, out);
  }
  return out;
}

const FILES: Record<Lang, Map<string, string>> = {
  en: flatten(en as unknown as Tree),
  mr: flatten(mr as unknown as Tree),
  hi: flatten(hi as unknown as Tree),
};

/** "Home.pillars.customTitle" → namespace "Home", key "pillars.customTitle". */
export function splitId(id: string): { namespace: string; key: string } {
  const dot = id.indexOf(".");
  return { namespace: id.slice(0, dot), key: id.slice(dot + 1) };
}

export function isEditableId(id: string): boolean {
  return FILES.en.has(id) && id.includes(".");
}

/** The shipped text for a language (Marathi/Hindi fall back to English). */
export function shippedText(id: string, lang: Lang): string {
  return FILES[lang].get(id) ?? FILES.en.get(id) ?? "";
}

/** The English original, used to check placeholders in every language. */
export function originalText(id: string): string | undefined {
  return FILES.en.get(id);
}

export type MessageEntry = {
  id: string;
  namespace: string;
  label: string;
  shipped: Record<Lang, string>;
  /** Whether the shipped file has its own Marathi/Hindi text (not the English fallback). */
  translated: Record<Lang, boolean>;
  overrides: Partial<Record<Lang, string>>;
};

/** "pillars.customTitle" → "Pillars › Custom title". */
function humanise(key: string): string {
  return key
    .split(".")
    .map((part) =>
      /^\d+$/.test(part)
        ? `#${Number(part) + 1}`
        : part
            .replace(/([a-z])([A-Z])/g, "$1 $2")
            .replace(/_/g, " ")
            .replace(/^./, (c) => c.toUpperCase())
            .replace(/ ([A-Z])(?=[a-z])/g, (_, c: string) => ` ${c.toLowerCase()}`),
    )
    .join(" › ");
}

export async function getMessageEntries(): Promise<MessageEntry[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("translation_overrides")
    .select("locale, namespace, key, value")
    .limit(10_000);
  if (error) throw error;

  const overrides = new Map<string, Partial<Record<Lang, string>>>();
  for (const o of data ?? []) {
    const id = `${o.namespace}.${o.key}`;
    overrides.set(id, { ...overrides.get(id), [o.locale]: o.value });
  }

  return [...FILES.en.keys()]
    .filter((id) => id.includes("."))
    .map((id) => {
      const { namespace, key } = splitId(id);
      return {
        id,
        namespace,
        label: humanise(key),
        shipped: {
          en: shippedText(id, "en"),
          mr: shippedText(id, "mr"),
          hi: shippedText(id, "hi"),
        },
        translated: { en: true, mr: FILES.mr.has(id), hi: FILES.hi.has(id) },
        overrides: overrides.get(id) ?? {},
      };
    });
}

/** Groups for the page-by-page editor. */
export const PAGE_GROUPS = [
  { slug: "home", label: "Home", namespaces: ["Home"] },
  { slug: "about", label: "About", namespaces: ["About"] },
  { slug: "wholesale", label: "Wholesale", namespaces: ["Wholesale"] },
  { slug: "custom", label: "Custom manufacturing", namespaces: ["Custom"] },
  { slug: "contact", label: "Contact", namespaces: ["Contact"] },
  { slug: "products", label: "Product pages", namespaces: ["Catalog"] },
  { slug: "enquiry", label: "Enquiry form", namespaces: ["Enquiry"] },
  {
    slug: "footer",
    label: "Header, footer & buttons",
    namespaces: ["Brand", "Nav", "Footer", "Cta", "Common", "Language"],
  },
  { slug: "seo", label: "Search engine titles", namespaces: ["Metadata"] },
] as const;

export type PageGroupSlug = (typeof PAGE_GROUPS)[number]["slug"];

/** Public page to open when checking an edit. */
export const PAGE_PREVIEW_PATH: Partial<Record<PageGroupSlug, string>> = {
  home: "/",
  about: "/about",
  wholesale: "/wholesale",
  custom: "/custom-manufacturing",
  contact: "/contact",
  products: "/products",
  enquiry: "/contact",
};
