import type { MakingCharge } from "@/features/pricing/calculate";

/** "₹12.00 per gram" / "₹250.00 per piece" / "—". */
export function describeMaking(m: MakingCharge | null | undefined) {
  if (!m) return "—";
  return m.type === "per_gram"
    ? `₹${m.value.toFixed(2)} per gram`
    : `₹${m.value.toFixed(2)} per piece`;
}
