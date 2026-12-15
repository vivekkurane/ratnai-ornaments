import { cn } from "@/lib/utils";

const STYLES: Record<string, string> = {
  published: "bg-emerald-50 text-emerald-800 ring-emerald-600/20",
  draft: "bg-amber-50 text-amber-800 ring-amber-600/20",
  archived: "bg-slate-100 text-slate-700 ring-slate-500/20",
  active: "bg-emerald-50 text-emerald-800 ring-emerald-600/20",
  inactive: "bg-slate-100 text-slate-700 ring-slate-500/20",
  low: "bg-red-50 text-red-800 ring-red-600/20",
  // Enquiry workflow
  new: "bg-amber-50 text-amber-800 ring-amber-600/20",
  in_progress: "bg-sky-50 text-sky-800 ring-sky-600/20",
  quoted: "bg-violet-50 text-violet-800 ring-violet-600/20",
  won: "bg-emerald-50 text-emerald-800 ring-emerald-600/20",
  lost: "bg-slate-100 text-slate-700 ring-slate-500/20",
  closed: "bg-slate-100 text-slate-700 ring-slate-500/20",
  spam: "bg-red-50 text-red-800 ring-red-600/20",
};

export function StatusBadge({ status, label }: { status: string; label?: string }) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium capitalize ring-1 ring-inset",
        STYLES[status] ?? STYLES.inactive,
      )}
    >
      {label ?? status}
    </span>
  );
}
