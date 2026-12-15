import { cn } from "@/lib/utils";
import type { AvailabilityStatus } from "@/types/database.types";

const styles: Record<AvailabilityStatus, string> = {
  in_stock: "border-emerald-700/30 bg-emerald-50 text-emerald-800",
  made_to_order: "border-gold-deep/30 bg-accent text-gold-deep",
  out_of_stock: "border-border bg-muted text-muted-foreground",
  discontinued: "border-border bg-muted text-muted-foreground line-through decoration-1",
};

export function AvailabilityBadge({
  status,
  label,
  className,
}: {
  status: AvailabilityStatus;
  label: string;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-sm border px-2 py-0.5 text-xs font-medium",
        styles[status],
        className,
      )}
    >
      {label}
    </span>
  );
}
