"use server";

import { formDataToObject, IMAGE_RULES } from "@/features/admin/catalog/schemas";
import { readImageSize } from "@/features/admin/catalog/image-size";
import { BANNERS_TAG, SITE_MEDIA_BUCKET } from "@/features/content/banners";
import { checkMessage } from "@/features/content/message-check";
import { translationOverridesTag } from "@/features/content/translation-overrides";
import { sniffFileType } from "@/features/enquiries/server/attachments";
import type { ActionState } from "../action-state";
import {
  adminClient,
  CONTENT_WRITERS,
  fromDbError,
  idFrom,
  invalid,
  published,
} from "../action-helpers";
import { isEditableId, LANGS, originalText, shippedText, splitId, type Lang } from "./messages";
import { BANNER_IMAGE_RULES, bannerSchema } from "./schemas";

type Checked = { bytes: Uint8Array; mime: string; ext: string };

/** Validates an uploaded banner image; returns null when no file was chosen. */
async function checkImage(
  value: FormDataEntryValue | null,
  field: string,
  minWidth: number,
): Promise<Checked | null | ActionState> {
  if (!(value instanceof File) || value.size === 0) return null;
  const fail = (message: string): ActionState => ({
    ok: false,
    message,
    fieldErrors: { [field]: message },
  });
  if (value.size > IMAGE_RULES.maxBytes) return fail("Images must be 8 MB or smaller.");
  const bytes = new Uint8Array(await value.arrayBuffer());
  const type = sniffFileType(bytes);
  if (!type || type.mime === "application/pdf") return fail("Upload a JPG, PNG or WebP image.");
  const size = readImageSize(bytes);
  if (size && size.width < minWidth) {
    return fail(
      `This image is ${size.width}px wide; use at least ${minWidth}px so it stays sharp.`,
    );
  }
  return { bytes, mime: type.mime, ext: type.ext };
}

const isState = (v: unknown): v is ActionState => typeof v === "object" && v !== null && "ok" in v;

export async function saveBanner(_: ActionState, formData: FormData): Promise<ActionState> {
  const supabase = await adminClient(CONTENT_WRITERS);
  const parsed = bannerSchema.safeParse(formDataToObject(formData));
  if (!parsed.success) return invalid(parsed.error.issues);
  const { id, translations, ...values } = parsed.data;

  const desktop = await checkImage(
    formData.get("image"),
    "image",
    BANNER_IMAGE_RULES.minDesktopWidth,
  );
  if (isState(desktop)) return desktop;
  const mobile = await checkImage(
    formData.get("mobile_image"),
    "mobile_image",
    BANNER_IMAGE_RULES.minMobileWidth,
  );
  if (isState(mobile)) return mobile;
  if (!id && !desktop) {
    return { ok: false, message: "Choose an image.", fieldErrors: { image: "Required" } };
  }

  let previous: { image_path: string; mobile_image_path: string | null } | null = null;
  if (id) {
    const { data, error } = await supabase
      .from("banners")
      .select("image_path, mobile_image_path")
      .eq("id", id)
      .maybeSingle();
    if (error) return fromDbError(error);
    if (!data) return { ok: false, message: "This banner no longer exists." };
    previous = data;
  }

  // Upload new files first; undo them if anything later fails.
  const uploaded: string[] = [];
  const upload = async (file: Checked) => {
    const path = `banners/${crypto.randomUUID()}.${file.ext}`;
    const { error } = await supabase.storage.from(SITE_MEDIA_BUCKET).upload(path, file.bytes, {
      contentType: file.mime,
      upsert: false,
      cacheControl: "31536000",
    });
    if (error) throw error;
    uploaded.push(path);
    return path;
  };
  const cleanup = () =>
    uploaded.length ? supabase.storage.from(SITE_MEDIA_BUCKET).remove(uploaded) : null;

  let bannerId = id;
  try {
    const imagePath = desktop ? await upload(desktop) : previous!.image_path;
    const removeMobile = formData.get("remove_mobile_image") === "on";
    const mobilePath = mobile
      ? await upload(mobile)
      : removeMobile
        ? null
        : (previous?.mobile_image_path ?? null);

    // A new banner row must exist before its translations. An existing row is
    // updated last, so it never points at an upload that a later failure removes.
    const row = { ...values, image_path: imagePath, mobile_image_path: mobilePath };
    if (!id) {
      const { data, error } = await supabase.from("banners").insert(row).select("id").single();
      if (error) {
        await cleanup();
        return fromDbError(error);
      }
      bannerId = data.id;
    }

    // Translations: English always; Marathi/Hindi only when something is filled
    // in (their image description falls back to the English one).
    const en = translations.en;
    const rows = (["en", "mr", "hi"] as const).flatMap((locale) => {
      const t = translations[locale];
      if (!t) return [];
      const hasContent = Boolean(t.title || t.subtitle || t.cta_label || t.alt_text);
      if (locale !== "en" && !hasContent) return [];
      return [
        {
          banner_id: bannerId!,
          locale,
          title: t.title,
          subtitle: t.subtitle,
          cta_label: t.cta_label,
          alt_text: t.alt_text ?? en.alt_text!,
        },
      ];
    });
    const keep = rows.map((r) => r.locale);
    const del = await supabase
      .from("banner_translations")
      .delete()
      .eq("banner_id", bannerId!)
      .not("locale", "in", `(${keep.join(",")})`);
    const up = del.error
      ? del
      : await supabase.from("banner_translations").upsert(rows, { onConflict: "banner_id,locale" });
    if (up.error) {
      if (!id) await supabase.from("banners").delete().eq("id", bannerId!);
      await cleanup();
      return fromDbError(up.error);
    }

    if (id) {
      const { error } = await supabase.from("banners").update(row).eq("id", id);
      if (error) {
        await cleanup();
        return fromDbError(error);
      }
    }

    // Replaced files are removed only after everything saved.
    const stale = [
      desktop ? previous?.image_path : null,
      mobile || removeMobile ? previous?.mobile_image_path : null,
    ].filter((p): p is string => Boolean(p));
    if (stale.length) await supabase.storage.from(SITE_MEDIA_BUCKET).remove(stale);
  } catch (e) {
    console.error("[admin/banners] save failed", (e as Error).message);
    await cleanup();
    if (!id && bannerId) await supabase.from("banners").delete().eq("id", bannerId);
    return { ok: false, message: "The banner could not be saved. Please try again." };
  }

  return published(id ? "Banner saved." : "Banner added.", BANNERS_TAG);
}

export async function deleteBanner(_: ActionState, formData: FormData): Promise<ActionState> {
  const supabase = await adminClient(CONTENT_WRITERS);
  const id = idFrom(formData);
  if (!id) return { ok: false, message: "Unknown banner." };
  const { data, error } = await supabase
    .from("banners")
    .delete()
    .eq("id", id)
    .select("image_path, mobile_image_path");
  if (error) return fromDbError(error, "Could not delete the banner.");
  if (!data?.length) return { ok: false, message: "This banner no longer exists." };
  const paths = [data[0].image_path, data[0].mobile_image_path].filter((p): p is string =>
    Boolean(p),
  );
  if (paths.length) await supabase.storage.from(SITE_MEDIA_BUCKET).remove(paths);
  return published("Banner deleted.", BANNERS_TAG);
}

// ---------------------------------------------------------------------------
// Website text (page content and language content share one store)
// ---------------------------------------------------------------------------

/**
 * Saves one text in up to three languages. An empty box, or text identical to
 * the shipped version, removes the override so the shipped text is used.
 */
export async function saveMessage(_: ActionState, formData: FormData): Promise<ActionState> {
  const supabase = await adminClient(CONTENT_WRITERS);
  const id = String(formData.get("id") ?? "");
  if (!isEditableId(id)) return { ok: false, message: "Unknown text." };
  const original = originalText(id)!;
  const { namespace, key } = splitId(id);

  const fieldErrors: Record<string, string> = {};
  const upserts: { locale: Lang; namespace: string; key: string; value: string }[] = [];
  const resets: Lang[] = [];
  for (const lang of LANGS) {
    const raw = formData.get(`value.${lang}`);
    if (typeof raw !== "string") continue;
    const value = raw.replace(/\r\n?/g, "\n").trim();
    if (!value || value === shippedText(id, lang)) {
      resets.push(lang);
      continue;
    }
    const problem = checkMessage(value, original);
    if (problem) fieldErrors[`value.${lang}`] = problem;
    else upserts.push({ locale: lang, namespace, key, value });
  }
  if (Object.keys(fieldErrors).length) {
    return { ok: false, message: "Please correct the highlighted text.", fieldErrors };
  }

  if (resets.length) {
    const { error } = await supabase
      .from("translation_overrides")
      .delete()
      .eq("namespace", namespace)
      .eq("key", key)
      .in("locale", resets);
    if (error) return fromDbError(error);
  }
  if (upserts.length) {
    const { error } = await supabase
      .from("translation_overrides")
      .upsert(upserts, { onConflict: "locale,namespace,key" });
    if (error) return fromDbError(error);
  }

  return published(
    upserts.length ? "Text saved." : "Original text restored.",
    ...LANGS.map((l) => translationOverridesTag(l)),
  );
}
