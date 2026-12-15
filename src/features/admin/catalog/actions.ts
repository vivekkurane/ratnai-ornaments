"use server";

import { refresh, revalidateTag } from "next/cache";
import { redirect } from "next/navigation";
import { CATALOG_TAG } from "@/features/catalog/queries";
import { PRODUCT_IMAGES_BUCKET } from "@/features/catalog/images";
import { sniffFileType } from "@/features/enquiries/server/attachments";
import { requireAdmin } from "@/lib/auth/guards";
import { createClient } from "@/lib/supabase/server";
import type { AdminRole, Json } from "@/types/database.types";
import { readImageSize } from "./image-size";
import {
  categorySchema,
  collectionSchema,
  formDataToObject,
  IMAGE_RULES,
  imageDetailsSchema,
  imageUploadSchema,
  issuesToFieldErrors,
  productSchema,
  stockMovementSchema,
  variantSchema,
} from "./schemas";

export type ActionState = {
  ok: boolean;
  message?: string;
  fieldErrors?: Record<string, string>;
} | null;

const CATALOG_ROLES: AdminRole[] = ["owner", "admin", "catalog_manager"];

/** Re-checks the role on every call: pages are not a security boundary. */
async function catalogClient() {
  await requireAdmin(CATALOG_ROLES);
  return createClient();
}

type DbError = { code?: string; message?: string } | null;

const UNIQUE_FIELDS: [RegExp, string, string][] = [
  [/products_code_key/, "code", "Another product already uses this code"],
  [/products_slug_key/, "slug", "Another product already uses this slug"],
  [/product_variants_sku_key/, "sku", "Another size/variant already uses this SKU"],
  [/categories_slug_key/, "slug", "Another category already uses this slug"],
  [/collections_slug_key/, "slug", "Another collection already uses this slug"],
];

/** Turns database errors into messages an admin can act on, without internals. */
function fromDbError(error: DbError, fallback = "Could not save. Please try again."): ActionState {
  const message = error?.message ?? "";
  if (error?.code === "23505") {
    const hit = UNIQUE_FIELDS.find(([re]) => re.test(message));
    if (hit) return { ok: false, message: hit[2], fieldErrors: { [hit[1]]: hit[2] } };
    return { ok: false, message: "That value is already in use." };
  }
  if (error?.code === "42501") return { ok: false, message: "Your role cannot make this change." };
  if (error?.code === "P0002") return { ok: false, message: "This item no longer exists." };
  if (error?.code === "23514" || error?.code === "P0001") {
    if (/stock_qty/.test(message)) {
      return { ok: false, message: "Not enough stock for that change." };
    }
    if (/inside itself|English name/.test(message)) return { ok: false, message };
    return { ok: false, message: "Some values are not allowed. Check the form and try again." };
  }
  console.error("[admin/catalog]", error?.code, message);
  return { ok: false, message: fallback };
}

function invalid(issues: Parameters<typeof issuesToFieldErrors>[0]): ActionState {
  return {
    ok: false,
    message: "Please correct the highlighted fields.",
    fieldErrors: issuesToFieldErrors(issues),
  };
}

/** Public pages read the catalogue from cache; mark it stale and refresh this page. */
function saved(message: string): ActionState {
  revalidateTag(CATALOG_TAG, "max");
  refresh();
  return { ok: true, message };
}

const idFrom = (formData: FormData, key = "id") => {
  const v = formData.get(key);
  return typeof v === "string" && /^[0-9a-f-]{36}$/i.test(v) ? v : null;
};

// ---------------------------------------------------------------------------
// Products
// ---------------------------------------------------------------------------

export async function saveProduct(_: ActionState, formData: FormData): Promise<ActionState> {
  const supabase = await catalogClient();
  const parsed = productSchema.safeParse(formDataToObject(formData));
  if (!parsed.success) return invalid(parsed.error.issues);

  const { data: id, error } = await supabase.rpc("admin_save_product", {
    payload: parsed.data as unknown as Json,
  });
  if (error || !id) return fromDbError(error);

  if (!parsed.data.id) {
    revalidateTag(CATALOG_TAG, "max");
    redirect(`/admin/products/${id}?created=1`);
  }
  return saved("Product saved.");
}

export async function deleteProduct(_: ActionState, formData: FormData): Promise<ActionState> {
  const supabase = await catalogClient();
  const id = idFrom(formData);
  if (!id) return { ok: false, message: "Unknown product." };

  const { data: product } = await supabase
    .from("products")
    .select("status, product_images(storage_path)")
    .eq("id", id)
    .maybeSingle()
    .overrideTypes<
      { status: string; product_images: { storage_path: string }[] },
      { merge: false }
    >();
  if (!product) return { ok: false, message: "This product no longer exists." };
  if (product.status === "published") {
    return { ok: false, message: "Unpublish (archive) the product before deleting it." };
  }

  const { count } = await supabase
    .from("inventory_movements")
    .select("id, product_variants!inner(product_id)", { count: "exact", head: true })
    .eq("product_variants.product_id", id);
  if (count) {
    return {
      ok: false,
      message: "This product has stock history. Archive it instead, so the history is kept.",
    };
  }

  const { error } = await supabase.from("products").delete().eq("id", id);
  if (error) return fromDbError(error, "Could not delete the product.");

  const files = product.product_images
    .map((i) => i.storage_path)
    .filter((p) => !p.startsWith("placeholders/"));
  if (files.length) await supabase.storage.from(PRODUCT_IMAGES_BUCKET).remove(files);

  revalidateTag(CATALOG_TAG, "max");
  redirect("/admin/products?deleted=1");
}

// ---------------------------------------------------------------------------
// Variants (sizes)
// ---------------------------------------------------------------------------

export async function saveVariant(_: ActionState, formData: FormData): Promise<ActionState> {
  const supabase = await catalogClient();
  const parsed = variantSchema.safeParse(formDataToObject(formData));
  if (!parsed.success) return invalid(parsed.error.issues);
  const { id, ...values } = parsed.data;

  const { error } = id
    ? await supabase.from("product_variants").update(values).eq("id", id)
    : await supabase.from("product_variants").insert(values);
  if (error) return fromDbError(error);
  return saved(id ? "Size updated." : "Size added.");
}

export async function deleteVariant(_: ActionState, formData: FormData): Promise<ActionState> {
  const supabase = await catalogClient();
  const id = idFrom(formData);
  if (!id) return { ok: false, message: "Unknown size." };

  const { count } = await supabase
    .from("inventory_movements")
    .select("id", { count: "exact", head: true })
    .eq("variant_id", id);
  if (count) {
    return {
      ok: false,
      message: "This size has stock history. Mark it inactive instead, so the history is kept.",
    };
  }
  const { error } = await supabase.from("product_variants").delete().eq("id", id);
  if (error) return fromDbError(error, "Could not delete the size.");
  return saved("Size deleted.");
}

// ---------------------------------------------------------------------------
// Images
// ---------------------------------------------------------------------------

const altJson = (v: { alt_en: string | null; alt_mr: string | null; alt_hi: string | null }) =>
  Object.fromEntries(
    Object.entries({ en: v.alt_en, mr: v.alt_mr, hi: v.alt_hi }).filter(([, t]) => t),
  ) as Json;

export async function uploadProductImage(_: ActionState, formData: FormData): Promise<ActionState> {
  const supabase = await catalogClient();
  const parsed = imageUploadSchema.safeParse(formDataToObject(formData));
  if (!parsed.success) return invalid(parsed.error.issues);

  const file = formData.get("file");
  if (!(file instanceof File) || file.size === 0) {
    return { ok: false, message: "Choose an image to upload.", fieldErrors: { file: "Required" } };
  }
  if (file.size > IMAGE_RULES.maxBytes) {
    return {
      ok: false,
      message: "Images must be 8 MB or smaller.",
      fieldErrors: { file: "Too large" },
    };
  }
  const bytes = new Uint8Array(await file.arrayBuffer());
  const type = sniffFileType(bytes);
  if (!type || type.mime === "application/pdf") {
    return {
      ok: false,
      message: "Upload a JPG, PNG or WebP image.",
      fieldErrors: { file: "Unsupported file" },
    };
  }
  const size = readImageSize(bytes);

  const productId = parsed.data.product_id;
  const { data: existing } = await supabase
    .from("product_images")
    .select("sort_order")
    .eq("product_id", productId)
    .order("sort_order", { ascending: false })
    .limit(1);
  const isFirst = !existing?.length;

  const path = `products/${productId}/${crypto.randomUUID()}.${type.ext}`;
  const upload = await supabase.storage
    .from(PRODUCT_IMAGES_BUCKET)
    .upload(path, bytes, { contentType: type.mime, upsert: false, cacheControl: "31536000" });
  if (upload.error) {
    console.error("[admin/catalog] image upload failed", upload.error.message);
    return { ok: false, message: "The image could not be uploaded. Please try again." };
  }

  const { error } = await supabase.from("product_images").insert({
    product_id: productId,
    storage_path: path,
    width: size?.width ?? null,
    height: size?.height ?? null,
    is_primary: isFirst,
    is_placeholder: parsed.data.kind === "placeholder",
    sort_order: isFirst ? 0 : (existing![0].sort_order ?? 0) + 1,
    alt_text: altJson(parsed.data),
  });
  if (error) {
    await supabase.storage.from(PRODUCT_IMAGES_BUCKET).remove([path]);
    return fromDbError(error, "The image could not be saved.");
  }
  return saved("Image uploaded.");
}

export async function updateImageDetails(_: ActionState, formData: FormData): Promise<ActionState> {
  const supabase = await catalogClient();
  const parsed = imageDetailsSchema.safeParse(formDataToObject(formData));
  if (!parsed.success) return invalid(parsed.error.issues);

  const { error } = await supabase
    .from("product_images")
    .update({ is_placeholder: parsed.data.kind === "placeholder", alt_text: altJson(parsed.data) })
    .eq("id", parsed.data.id)
    .eq("product_id", parsed.data.product_id);
  if (error) return fromDbError(error);
  return saved("Image details saved.");
}

export async function setPrimaryImage(_: ActionState, formData: FormData): Promise<ActionState> {
  const supabase = await catalogClient();
  const id = idFrom(formData);
  if (!id) return { ok: false, message: "Unknown image." };
  const { error } = await supabase.rpc("admin_set_primary_image", { image_id: id });
  if (error) return fromDbError(error);
  return saved("Main image updated.");
}

export async function moveImage(_: ActionState, formData: FormData): Promise<ActionState> {
  const supabase = await catalogClient();
  const id = idFrom(formData);
  const productId = idFrom(formData, "product_id");
  const direction = formData.get("direction") === "up" ? -1 : 1;
  if (!id || !productId) return { ok: false, message: "Unknown image." };

  const { data: images, error: readError } = await supabase
    .from("product_images")
    .select("id")
    .eq("product_id", productId)
    .order("sort_order")
    .order("created_at");
  if (readError || !images) return fromDbError(readError);

  const ids = images.map((i) => i.id);
  const from = ids.indexOf(id);
  const to = from + direction;
  if (from < 0 || to < 0 || to >= ids.length) return { ok: true };
  [ids[from], ids[to]] = [ids[to], ids[from]];

  const { error } = await supabase.rpc("admin_reorder_product_images", {
    product: productId,
    image_ids: ids,
  });
  if (error) return fromDbError(error);
  return saved("Order updated.");
}

export async function deleteImage(_: ActionState, formData: FormData): Promise<ActionState> {
  const supabase = await catalogClient();
  const id = idFrom(formData);
  if (!id) return { ok: false, message: "Unknown image." };

  const { data: image } = await supabase
    .from("product_images")
    .select("product_id, storage_path, is_primary")
    .eq("id", id)
    .maybeSingle();
  if (!image) return { ok: false, message: "This image no longer exists." };

  const { error } = await supabase.from("product_images").delete().eq("id", id);
  if (error) return fromDbError(error, "Could not delete the image.");
  if (!image.storage_path.startsWith("placeholders/")) {
    await supabase.storage.from(PRODUCT_IMAGES_BUCKET).remove([image.storage_path]);
  }

  // Keep a main image when others remain.
  if (image.is_primary) {
    const { data: next } = await supabase
      .from("product_images")
      .select("id")
      .eq("product_id", image.product_id)
      .order("sort_order")
      .limit(1)
      .maybeSingle();
    if (next) await supabase.rpc("admin_set_primary_image", { image_id: next.id });
  }
  return saved("Image deleted.");
}

// ---------------------------------------------------------------------------
// Categories & collections
// ---------------------------------------------------------------------------

export async function saveCategory(_: ActionState, formData: FormData): Promise<ActionState> {
  const supabase = await catalogClient();
  const parsed = categorySchema.safeParse(formDataToObject(formData));
  if (!parsed.success) return invalid(parsed.error.issues);
  const { data: id, error } = await supabase.rpc("admin_save_category", {
    payload: parsed.data as unknown as Json,
  });
  if (error || !id) return fromDbError(error);
  if (!parsed.data.id) {
    revalidateTag(CATALOG_TAG, "max");
    redirect("/admin/categories?saved=1");
  }
  return saved("Category saved.");
}

export async function deleteCategory(_: ActionState, formData: FormData): Promise<ActionState> {
  const supabase = await catalogClient();
  const id = idFrom(formData);
  if (!id) return { ok: false, message: "Unknown category." };

  const [{ count: products }, { count: children }] = await Promise.all([
    supabase.from("products").select("id", { count: "exact", head: true }).eq("category_id", id),
    supabase.from("categories").select("id", { count: "exact", head: true }).eq("parent_id", id),
  ]);
  if (products || children) {
    return {
      ok: false,
      message:
        "This category still has products or sub-categories. Move them first, or mark the category inactive.",
    };
  }
  const { error } = await supabase.from("categories").delete().eq("id", id);
  if (error) return fromDbError(error, "Could not delete the category.");
  revalidateTag(CATALOG_TAG, "max");
  redirect("/admin/categories?deleted=1");
}

export async function saveCollection(_: ActionState, formData: FormData): Promise<ActionState> {
  const supabase = await catalogClient();
  const parsed = collectionSchema.safeParse(formDataToObject(formData));
  if (!parsed.success) return invalid(parsed.error.issues);
  const { data: id, error } = await supabase.rpc("admin_save_collection", {
    payload: parsed.data as unknown as Json,
  });
  if (error || !id) return fromDbError(error);
  if (!parsed.data.id) {
    revalidateTag(CATALOG_TAG, "max");
    redirect("/admin/collections?saved=1");
  }
  return saved("Collection saved.");
}

export async function deleteCollection(_: ActionState, formData: FormData): Promise<ActionState> {
  const supabase = await catalogClient();
  const id = idFrom(formData);
  if (!id) return { ok: false, message: "Unknown collection." };
  const { count } = await supabase
    .from("product_collections")
    .select("product_id", { count: "exact", head: true })
    .eq("collection_id", id);
  if (count) {
    return {
      ok: false,
      message:
        "Products are still in this collection. Remove them first, or mark the collection inactive.",
    };
  }
  const { error } = await supabase.from("collections").delete().eq("id", id);
  if (error) return fromDbError(error, "Could not delete the collection.");
  revalidateTag(CATALOG_TAG, "max");
  redirect("/admin/collections?deleted=1");
}

// ---------------------------------------------------------------------------
// Inventory
// ---------------------------------------------------------------------------

export async function recordStockMovement(
  _: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const supabase = await catalogClient();
  const parsed = stockMovementSchema.safeParse(formDataToObject(formData));
  if (!parsed.success) return invalid(parsed.error.issues);

  const { error } = await supabase.from("inventory_movements").insert(parsed.data);
  if (error) return fromDbError(error, "Could not record the stock change.");
  const n = parsed.data.quantity_change;
  return saved(`Stock ${n > 0 ? "increased" : "reduced"} by ${Math.abs(n)}.`);
}
