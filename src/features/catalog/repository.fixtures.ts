import "server-only";
import type {
  CatalogEntry,
  CatalogRepository,
  RawCategory,
  RawCollection,
  RawProductDetail,
} from "./types";

/*
 * DEVELOPMENT-ONLY demo catalogue, used when Supabase is not configured and
 * NODE_ENV !== "production". Every item is fictional (codes prefixed DEMO-)
 * and uses flagged placeholder artwork — these are not real products.
 */

const placeholder = {
  path: "placeholders/product.svg",
  isPlaceholder: true,
  alt: { en: "Photograph coming soon", mr: "छायाचित्र लवकरच", hi: "तस्वीर जल्द आ रही है" },
  width: 800,
  height: 800,
};

const collections: RawCollection[] = [
  {
    id: "col-baby",
    slug: "baby-kids",
    sortOrder: 10,
    heroImagePath: null,
    text: {
      en: {
        name: "Baby & Kids",
        tagline: "Little ornaments for life's first celebrations",
        description:
          "Light, smooth-finished silver anklets, bracelets and kada made for little ones — from naming ceremonies to first birthdays.",
        seoTitle: null,
        seoDescription: null,
      },
      mr: {
        name: "बाळ व मुले",
        tagline: "आयुष्यातील पहिल्या सोहळ्यांसाठी नाजूक दागिने",
        description: null,
        seoTitle: null,
        seoDescription: null,
      },
      hi: {
        name: "शिशु एवं बच्चे",
        tagline: "जीवन के पहले उत्सवों के लिए नन्हे आभूषण",
        description: null,
        seoTitle: null,
        seoDescription: null,
      },
    },
  },
  {
    id: "col-women",
    slug: "women",
    sortOrder: 20,
    heroImagePath: null,
    text: {
      en: {
        name: "Women",
        tagline: "Everyday grace and festive radiance",
        description:
          "Payal, toe rings, chains and waist ornaments for everyday wear and festive occasions.",
        seoTitle: null,
        seoDescription: null,
      },
      mr: {
        name: "महिला",
        tagline: "दैनंदिन सौंदर्य आणि सणासुदीची झळाळी",
        description: null,
        seoTitle: null,
        seoDescription: null,
      },
      hi: {
        name: "महिलाएँ",
        tagline: "रोज़ की सादगी और त्योहारों की चमक",
        description: null,
        seoTitle: null,
        seoDescription: null,
      },
    },
  },
  {
    id: "col-men",
    slug: "men",
    sortOrder: 30,
    heroImagePath: null,
    text: {
      en: {
        name: "Men",
        tagline: "Bold silver, quietly crafted",
        description: "Kada, chains and rings with a confident, understated finish.",
        seoTitle: null,
        seoDescription: null,
      },
      mr: {
        name: "पुरुष",
        tagline: "दमदार चांदी, शांत कारागिरी",
        description: null,
        seoTitle: null,
        seoDescription: null,
      },
      hi: {
        name: "पुरुष",
        tagline: "दमदार चाँदी, सधी हुई कारीगरी",
        description: null,
        seoTitle: null,
        seoDescription: null,
      },
    },
  },
  {
    id: "col-trad",
    slug: "traditional",
    sortOrder: 40,
    heroImagePath: null,
    text: {
      en: {
        name: "Traditional",
        tagline: "Heritage designs from Hupari",
        description:
          "Classic Maharashtrian silver designs and pooja articles, made the way Hupari has made them for generations.",
        seoTitle: null,
        seoDescription: null,
      },
      mr: {
        name: "पारंपरिक",
        tagline: "हुपरीतील वारसा डिझाइन्स",
        description: null,
        seoTitle: null,
        seoDescription: null,
      },
      hi: {
        name: "पारंपरिक",
        tagline: "हुपरी की विरासत डिज़ाइनें",
        description: null,
        seoTitle: null,
        seoDescription: null,
      },
    },
  },
];

const cat = (
  id: string,
  slug: string,
  en: string,
  mr: string,
  hi: string,
  sortOrder: number,
): RawCategory => ({
  id,
  slug,
  parentId: null,
  sortOrder,
  text: {
    en: { name: en, description: null },
    mr: { name: mr, description: null },
    hi: { name: hi, description: null },
  },
});

const categories: RawCategory[] = [
  cat("cat-anklets", "anklets", "Anklets (Payal)", "पैंजण", "पायल", 10),
  cat("cat-bangles", "bangles", "Bangles & Kada", "बांगड्या व कडे", "चूड़ियाँ और कड़ा", 20),
  cat("cat-chains", "chains", "Chains", "चेन", "चेन", 30),
  cat("cat-rings", "rings", "Rings", "अंगठ्या", "अंगूठियाँ", 40),
  cat("cat-toe", "toe-rings", "Toe Rings (Jodvi)", "जोडवी", "बिछिया", 50),
  cat("cat-waist", "waist-chains", "Waist Chains", "कमरपट्टा", "कमरबंद", 60),
  cat("cat-pooja", "pooja-articles", "Pooja Articles", "पूजा साहित्य", "पूजा सामग्री", 70),
];

type Seed = {
  n: number;
  slug: string;
  category: string;
  collections: string[];
  availability: CatalogEntry["availability"];
  featured?: boolean;
  customisable?: boolean;
  net: number;
  gross: number;
  en: string;
  mr?: string;
  hi?: string;
  short: string;
  sizes?: string[];
};

const seeds: Seed[] = [
  {
    n: 1,
    slug: "demo-baby-ghungroo-payal",
    category: "cat-anklets",
    collections: ["baby-kids"],
    availability: "made_to_order",
    featured: true,
    customisable: true,
    net: 11.5,
    gross: 12,
    en: "Demo Baby Ghungroo Payal",
    mr: "डेमो बाळ घुंगरू पैंजण",
    hi: "डेमो शिशु घुंघरू पायल",
    short: "Soft-edged anklet pair with tiny bells.",
    sizes: ["0–6 months", "6–12 months", "1–2 years"],
  },
  {
    n: 2,
    slug: "demo-baby-nazariya-bracelet",
    category: "cat-bangles",
    collections: ["baby-kids"],
    availability: "in_stock",
    net: 6.2,
    gross: 6.5,
    en: "Demo Baby Nazariya Bracelet",
    mr: "डेमो बाळ नजरिया ब्रेसलेट",
    hi: "डेमो शिशु नज़रिया ब्रेसलेट",
    short: "Light bracelet with black-bead accent.",
  },
  {
    n: 3,
    slug: "demo-kids-kada",
    category: "cat-bangles",
    collections: ["baby-kids"],
    availability: "made_to_order",
    customisable: true,
    net: 14,
    gross: 14,
    en: "Demo Kids Plain Kada",
    short: "Smooth round kada for growing wrists.",
    sizes: ["1.6", "1.8", "2.0"],
  },
  {
    n: 4,
    slug: "demo-hupari-payal",
    category: "cat-anklets",
    collections: ["women", "traditional"],
    availability: "in_stock",
    featured: true,
    net: 46,
    gross: 48,
    en: "Demo Hupari Payal",
    mr: "डेमो हुपरी पैंजण",
    hi: "डेमो हुपरी पायल",
    short: "Classic Hupari-style anklet pair.",
    sizes: ["9 inch", "10 inch", "11 inch"],
  },
  {
    n: 5,
    slug: "demo-jodvi-pair",
    category: "cat-toe",
    collections: ["women", "traditional"],
    availability: "in_stock",
    net: 5.5,
    gross: 6,
    en: "Demo Jodvi Pair",
    mr: "डेमो जोडवी जोडी",
    hi: "डेमो बिछिया जोड़ी",
    short: "Adjustable toe rings, traditional pattern.",
  },
  {
    n: 6,
    slug: "demo-kamarpatta",
    category: "cat-waist",
    collections: ["women", "traditional"],
    availability: "made_to_order",
    featured: true,
    customisable: true,
    net: 120,
    gross: 126,
    en: "Demo Kamarpatta",
    short: "Layered waist ornament for festive wear.",
  },
  {
    n: 7,
    slug: "demo-everyday-chain",
    category: "cat-chains",
    collections: ["women"],
    availability: "out_of_stock",
    net: 18,
    gross: 18,
    en: "Demo Everyday Chain",
    short: "Fine chain for daily wear.",
    sizes: ["16 inch", "18 inch"],
  },
  {
    n: 8,
    slug: "demo-mens-kada",
    category: "cat-bangles",
    collections: ["men"],
    availability: "made_to_order",
    featured: true,
    customisable: true,
    net: 60,
    gross: 60,
    en: "Demo Men's Kada",
    mr: "डेमो पुरुषांचे कडे",
    hi: "डेमो पुरुषों का कड़ा",
    short: "Solid kada with a brushed finish.",
    sizes: ["2.4", "2.6", "2.8"],
  },
  {
    n: 9,
    slug: "demo-mens-rope-chain",
    category: "cat-chains",
    collections: ["men"],
    availability: "in_stock",
    net: 32,
    gross: 32,
    en: "Demo Men's Rope Chain",
    short: "Rope-weave chain, 20 inch.",
    sizes: ["20 inch", "22 inch"],
  },
  {
    n: 10,
    slug: "demo-signet-ring",
    category: "cat-rings",
    collections: ["men"],
    availability: "made_to_order",
    customisable: true,
    net: 9,
    gross: 9,
    en: "Demo Signet Ring",
    short: "Flat-top ring, can be engraved.",
    sizes: ["18", "20", "22"],
  },
  {
    n: 11,
    slug: "demo-pooja-diya",
    category: "cat-pooja",
    collections: ["traditional"],
    availability: "made_to_order",
    net: 80,
    gross: 80,
    en: "Demo Pooja Diya",
    mr: "डेमो पूजा दिवा",
    hi: "डेमो पूजा दीया",
    short: "Traditional lamp for daily pooja.",
  },
  {
    n: 12,
    slug: "demo-kalash",
    category: "cat-pooja",
    collections: ["traditional"],
    availability: "discontinued",
    net: 150,
    gross: 150,
    en: "Demo Kalash",
    short: "Small ceremonial kalash.",
  },
];

const iso = (n: number) => new Date(Date.UTC(2026, 10, n)).toISOString();

function toDetail(s: Seed): RawProductDetail {
  const code = `DEMO-${String(s.n).padStart(3, "0")}`;
  return {
    id: `demo-${s.n}`,
    code,
    slug: s.slug,
    categoryId: s.category,
    collectionSlugs: s.collections,
    availability: s.availability,
    isFeatured: Boolean(s.featured),
    isCustomisable: Boolean(s.customisable),
    sortOrder: s.n * 10,
    publishedAt: iso(s.n),
    netWeightG: s.net,
    text: {
      en: { name: s.en, shortDescription: `${s.short} Demo item — not a real product.` },
      ...(s.mr ? { mr: { name: s.mr, shortDescription: "डेमो उत्पादन — प्रत्यक्ष उत्पादन नाही." } } : {}),
      ...(s.hi ? { hi: { name: s.hi, shortDescription: "डेमो उत्पाद — वास्तविक उत्पाद नहीं।" } } : {}),
    },
    primaryImage: placeholder,
    grossWeightG: s.gross,
    weightToleranceNote: s.gross > 30 ? "±5% (handmade)" : null,
    priceDisplayMode: "request_price",
    minOrderQtyWholesale: null,
    // One demo item exercises the verified-purity display; all others show "on request".
    purity: s.n === 4 ? { code: "925", label: "Sterling Silver 925", percent: 92.5 } : null,
    detailText: {
      en: {
        description: `${s.short}\n\nThis is a demonstration listing used while the real catalogue is prepared. Weights, sizes and availability are illustrative only.`,
        careInstructions:
          "Store in an airtight pouch. Wipe with a soft dry cloth after wearing. Avoid perfume and chemicals.",
        seoTitle: null,
        seoDescription: null,
      },
    },
    images: [placeholder, { ...placeholder }],
    variants: (s.sizes ?? [null]).map((size, i) => ({
      id: `demo-${s.n}-v${i}`,
      sku: `${code}-${size ? String(i + 1).padStart(2, "0") : "STD"}`,
      sizeLabel: size,
      variantLabel: null,
      netWeightG: null,
      grossWeightG: null,
      availability: null,
    })),
  };
}

const products = seeds.map(toDetail);

export const fixtureCatalogRepository: CatalogRepository = {
  async listEntries() {
    return products.map((p): CatalogEntry => ({
      id: p.id,
      code: p.code,
      slug: p.slug,
      categoryId: p.categoryId,
      collectionSlugs: p.collectionSlugs,
      availability: p.availability,
      isFeatured: p.isFeatured,
      isCustomisable: p.isCustomisable,
      sortOrder: p.sortOrder,
      publishedAt: p.publishedAt,
      netWeightG: p.netWeightG,
      text: p.text,
      primaryImage: p.primaryImage,
    }));
  },
  async getProductBySlug(slug) {
    return products.find((p) => p.slug === slug) ?? null;
  },
  async listCollections() {
    return collections;
  },
  async listCategories() {
    return categories;
  },
};
