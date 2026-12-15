import type { Metadata } from "next";
import { Toaster } from "@/components/ui/sonner";
import { fontVariables } from "../fonts";
import "../globals.css";

export const metadata: Metadata = {
  title: { default: "Admin · Ratnai Ornaments", template: "%s · Admin · Ratnai Ornaments" },
  robots: { index: false, follow: false },
};

/** Root layout for the English-only back-office (separate from the public [locale] root). */
export default function AdminRootLayout({ children }: LayoutProps<"/admin">) {
  return (
    <html lang="en" className={`${fontVariables} h-full`}>
      <body className="min-h-full bg-ivory">
        {children}
        <Toaster position="top-right" />
      </body>
    </html>
  );
}
