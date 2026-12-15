import {
  Cormorant_Garamond,
  Mukta,
  Tiro_Devanagari_Hindi,
  Tiro_Devanagari_Marathi,
} from "next/font/google";

/** Display serif for Latin headings. */
export const cormorant = Cormorant_Garamond({
  subsets: ["latin"],
  weight: ["500", "600", "700"],
  style: ["normal", "italic"],
  variable: "--font-cormorant",
  display: "swap",
});

/** Body face with Latin + Devanagari coverage, used for all three languages. */
export const mukta = Mukta({
  subsets: ["latin", "devanagari"],
  weight: ["300", "400", "500", "600"],
  variable: "--font-mukta",
  display: "swap",
});

/** Devanagari display faces; not preloaded — only downloaded when glyphs are used. */
export const tiroMarathi = Tiro_Devanagari_Marathi({
  subsets: ["devanagari"],
  weight: "400",
  variable: "--font-tiro-mr",
  display: "swap",
  preload: false,
});

export const tiroHindi = Tiro_Devanagari_Hindi({
  subsets: ["devanagari"],
  weight: "400",
  variable: "--font-tiro-hi",
  display: "swap",
  preload: false,
});

export const fontVariables = [cormorant, mukta, tiroMarathi, tiroHindi]
  .map((f) => f.variable)
  .join(" ");
