/** Public site navigation. Labels are message keys in the "Nav" namespace. */
export const collectionNav = [
  { href: "/collections/baby-kids", label: "babyKids" },
  { href: "/collections/women", label: "women" },
  { href: "/collections/men", label: "men" },
  { href: "/collections/traditional", label: "traditional" },
] as const;

export const primaryNav = [
  { href: "/custom-manufacturing", label: "customManufacturing" },
  { href: "/wholesale", label: "wholesale" },
  { href: "/about", label: "about" },
  { href: "/contact", label: "contact" },
] as const;

export type NavLabel =
  (typeof collectionNav)[number]["label"] | (typeof primaryNav)[number]["label"] | "products";
