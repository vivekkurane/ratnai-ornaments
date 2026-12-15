"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect } from "react";
import { toast } from "sonner";

const MESSAGES: Record<string, string> = {
  saved: "Saved.",
  created: "Created. You can now add sizes and images.",
  deleted: "Deleted.",
};

/** Shows a one-off toast for ?saved=1 / ?created=1 / ?deleted=1, then cleans the URL. */
export function Flash() {
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  useEffect(() => {
    const key = Object.keys(MESSAGES).find((k) => params.get(k) === "1");
    if (!key) return;
    toast.success(MESSAGES[key]);
    const next = new URLSearchParams(params);
    next.delete(key);
    router.replace(next.size ? `${pathname}?${next}` : pathname, { scroll: false });
  }, [params, pathname, router]);
  return null;
}
