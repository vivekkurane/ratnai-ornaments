import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { isSupabaseConfigured } from "@/lib/env";
import { createPublicClient } from "@/lib/supabase/public";
import type { AppLocale } from "@/i18n/routing";

export const translationOverridesTag = (locale: AppLocale) => `translation-overrides:${locale}`;

export type TranslationOverride = { namespace: string; key: string; value: string };

/**
 * Admin-edited UI string overrides for a locale. Cached; the admin
 * Language Content module (P6) revalidates the tag on save.
 */
export async function getTranslationOverrides(locale: AppLocale): Promise<TranslationOverride[]> {
  "use cache";
  cacheLife("hours");
  cacheTag(translationOverridesTag(locale));

  if (!isSupabaseConfigured) return [];

  const { data, error } = await createPublicClient()
    .from("translation_overrides")
    .select("namespace, key, value")
    .eq("locale", locale);

  if (error) {
    console.error("[i18n] Failed to load translation overrides", error.message);
    return [];
  }
  return data ?? [];
}
