import { toWhatsAppDigits } from "@/lib/format";

/** https://wa.me click-to-chat link with a prefilled message. */
export function buildWhatsAppUrl(e164: string, message: string): string {
  return `https://wa.me/${toWhatsAppDigits(e164)}?text=${encodeURIComponent(message)}`;
}

export type ProductMessageParts = {
  intro: string;
  labels: { product: string; code: string; size: string; link: string };
  product: { name: string; code: string };
  size?: string | null;
  url: string;
};

/** Plain-text product enquiry; values come from the catalogue, not from user input. */
export function composeProductMessage(p: ProductMessageParts): string {
  const lines = [
    p.intro,
    "",
    `${p.labels.product}: ${p.product.name}`,
    `${p.labels.code}: ${p.product.code}`,
  ];
  if (p.size) lines.push(`${p.labels.size}: ${p.size}`);
  lines.push(`${p.labels.link}: ${p.url}`);
  return lines.join("\n");
}
