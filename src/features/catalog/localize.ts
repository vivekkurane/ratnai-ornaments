import type { AppLocale } from "@/i18n/routing";
import { PLACEHOLDER_IMAGE, resolveImageUrl } from "./images";
import type {
  CatalogEntry,
  CategoryView,
  CollectionView,
  ImageView,
  Localized,
  ProductCardView,
  ProductDetailView,
  RawCategory,
  RawCollection,
  RawImage,
  RawProductDetail,
} from "./types";

/** Requested locale, falling back to English, then to any available translation. */
export function pick<T>(
  text: Localized<T>,
  locale: AppLocale,
): { value: T | undefined; translated: boolean } {
  if (text[locale] !== undefined) return { value: text[locale], translated: true };
  const fallback = text.en ?? Object.values(text)[0];
  return { value: fallback, translated: false };
}

export function toImageView(
  image: RawImage | null,
  locale: AppLocale,
  fallbackAlt: string,
): ImageView {
  if (!image) {
    return {
      src: PLACEHOLDER_IMAGE,
      alt: fallbackAlt,
      isPlaceholder: true,
      width: 800,
      height: 800,
    };
  }
  return {
    src: resolveImageUrl(image.path),
    alt: pick(image.alt, locale).value || fallbackAlt,
    isPlaceholder: image.isPlaceholder,
    width: image.width,
    height: image.height,
  };
}

export function toCollectionView(c: RawCollection, locale: AppLocale): CollectionView {
  const text = pick(c.text, locale).value;
  return {
    slug: c.slug,
    name: text?.name ?? c.slug,
    tagline: text?.tagline ?? null,
    description: text?.description ?? null,
    seoTitle: text?.seoTitle ?? null,
    seoDescription: text?.seoDescription ?? null,
  };
}

export function toCategoryView(c: RawCategory, locale: AppLocale): CategoryView {
  return { id: c.id, slug: c.slug, name: pick(c.text, locale).value?.name ?? c.slug };
}

export function toCardView(entry: CatalogEntry, locale: AppLocale): ProductCardView {
  const { value, translated } = pick(entry.text, locale);
  const name = value?.name ?? entry.code;
  return {
    id: entry.id,
    code: entry.code,
    slug: entry.slug,
    name,
    shortDescription: value?.shortDescription ?? null,
    availability: entry.availability,
    isCustomisable: entry.isCustomisable,
    netWeightG: entry.netWeightG,
    image: toImageView(entry.primaryImage, locale, name),
    isTranslated: translated,
  };
}

export function toDetailView(
  product: RawProductDetail,
  locale: AppLocale,
  categories: RawCategory[],
  collections: RawCollection[],
): ProductDetailView {
  const card = toCardView(product, locale);
  const detail = pick(product.detailText, locale).value;
  const category = categories.find((c) => c.id === product.categoryId);
  const images = product.images.length
    ? product.images.map((img) => toImageView(img, locale, card.name))
    : [card.image];

  return {
    ...card,
    category: category ? toCategoryView(category, locale) : null,
    collections: collections
      .filter((c) => product.collectionSlugs.includes(c.slug))
      .map((c) => toCollectionView(c, locale)),
    description: detail?.description ?? null,
    careInstructions: detail?.careInstructions ?? null,
    seoTitle: detail?.seoTitle ?? null,
    seoDescription: detail?.seoDescription ?? null,
    grossWeightG: product.grossWeightG,
    weightToleranceNote: product.weightToleranceNote,
    priceDisplayMode: product.priceDisplayMode,
    minOrderQtyWholesale: product.minOrderQtyWholesale,
    purity: product.purity,
    images,
    variants: product.variants.map((v) => ({
      ...v,
      availability: v.availability ?? product.availability,
    })),
  };
}
