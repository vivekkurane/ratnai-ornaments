import { getRequestConfig } from "next-intl/server";
import { locale as rootLocale } from "next/root-params";
import { getTranslationOverrides } from "@/features/content/translation-overrides";
import { isAppLocale, routing, type AppLocale } from "./routing";

type Messages = Record<string, unknown>;

async function loadMessages(locale: AppLocale): Promise<Messages> {
  const [base, localized] = await Promise.all([
    import("../../messages/en.json").then((m) => m.default as Messages),
    locale === "en"
      ? Promise.resolve({} as Messages)
      : import(`../../messages/${locale}.json`).then((m) => m.default as Messages),
  ]);
  // English is the fallback for any key not yet translated.
  return deepMerge(base, localized);
}

function deepMerge(target: Messages, source: Messages): Messages {
  const out: Messages = { ...target };
  for (const [key, value] of Object.entries(source)) {
    const existing = out[key];
    out[key] = isPlainObject(value) && isPlainObject(existing) ? deepMerge(existing, value) : value;
  }
  return out;
}

function isPlainObject(value: unknown): value is Messages {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** Applies admin-edited overrides (namespace + dotted key) on top of file messages. */
function applyOverrides(
  messages: Messages,
  overrides: { namespace: string; key: string; value: string }[],
): Messages {
  const out = structuredClone(messages);
  for (const { namespace, key, value } of overrides) {
    const path = [...namespace.split("."), ...key.split(".")];
    let node: Messages = out;
    for (const segment of path.slice(0, -1)) {
      // Arrays (e.g. "About.story.0") are containers too; only create missing nodes.
      if (typeof node[segment] !== "object" || node[segment] === null) node[segment] = {};
      node = node[segment] as Messages;
    }
    node[path.at(-1)!] = value;
  }
  return out;
}

export default getRequestConfig(async ({ locale: explicitLocale }) => {
  // Admin routes live outside the [locale] root segment; they fall back to English.
  let candidate: string | undefined = explicitLocale;
  if (!candidate) {
    try {
      candidate = await rootLocale();
    } catch {
      candidate = undefined;
    }
  }
  const locale: AppLocale = isAppLocale(candidate) ? candidate : routing.defaultLocale;

  const [messages, overrides] = await Promise.all([
    loadMessages(locale),
    getTranslationOverrides(locale),
  ]);

  return {
    locale,
    timeZone: "Asia/Kolkata",
    messages: overrides.length ? applyOverrides(messages, overrides) : messages,
  };
});
