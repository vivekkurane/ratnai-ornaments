import type { AdminRole } from "@/types/database.types";

const ALL: AdminRole[] = ["owner", "admin", "catalog_manager", "content_editor", "enquiry_manager"];
const CATALOG: AdminRole[] = ["owner", "admin", "catalog_manager"];
const CONTENT: AdminRole[] = ["owner", "admin", "content_editor"];
const ENQUIRY: AdminRole[] = ["owner", "admin", "enquiry_manager"];
const SETTINGS: AdminRole[] = ["owner", "admin"];
/** Roles that manage the catalogue (mirrors the RLS policies). */
export const CATALOG_ROLES = CATALOG;
/** Roles that work the enquiry inbox. */
export const ENQUIRY_ROLES = ENQUIRY;
/** Roles that edit banners, page copy and language content. */
export const CONTENT_ROLES = CONTENT;
/** Roles that manage taxes, rate corrections and business settings. */
export const SETTINGS_ROLES = SETTINGS;

export type AdminNavItem = {
  href: string;
  label: string;
  icon: string;
  roles: AdminRole[];
  /** Roadmap phase in which the module is delivered; undefined = available now. */
  phase?: "P4" | "P5" | "P6";
};

export type AdminNavGroup = { label: string; items: AdminNavItem[] };

/** Role-aware back-office navigation (mirrors the RLS role matrix). */
export const adminNav: AdminNavGroup[] = [
  {
    label: "General",
    items: [{ href: "/admin", label: "Overview", icon: "LayoutDashboard", roles: ALL }],
  },
  {
    label: "Catalogue",
    items: [
      { href: "/admin/products", label: "Products", icon: "Gem", roles: CATALOG },
      {
        href: "/admin/categories",
        label: "Categories",
        icon: "FolderTree",
        roles: CATALOG,
      },
      {
        href: "/admin/collections",
        label: "Collections",
        icon: "Layers",
        roles: CATALOG,
      },
      { href: "/admin/inventory", label: "Inventory", icon: "Boxes", roles: CATALOG },
    ],
  },
  {
    label: "Pricing",
    items: [
      {
        href: "/admin/pricing/purity-grades",
        label: "Purity grades",
        icon: "BadgeCheck",
        roles: CATALOG,
      },
      {
        href: "/admin/pricing/silver-rates",
        label: "Silver rates",
        icon: "TrendingUp",
        roles: CATALOG,
      },
      {
        href: "/admin/pricing/making-charges",
        label: "Making charges",
        icon: "Hammer",
        roles: CATALOG,
      },
      {
        href: "/admin/pricing/taxes",
        label: "Taxes & charges",
        icon: "Percent",
        roles: SETTINGS,
      },
    ],
  },
  {
    label: "Enquiries",
    items: [
      {
        href: "/admin/enquiries",
        label: "Enquiries",
        icon: "Inbox",
        roles: ENQUIRY,
      },
    ],
  },
  {
    label: "Website",
    items: [
      {
        href: "/admin/banners",
        label: "Banners",
        icon: "GalleryHorizontal",
        roles: CONTENT,
      },
      {
        href: "/admin/content",
        label: "Page content",
        icon: "FileText",
        roles: CONTENT,
      },
      {
        href: "/admin/translations",
        label: "Language content",
        icon: "Languages",
        roles: CONTENT,
      },
    ],
  },
  {
    label: "Administration",
    items: [
      {
        href: "/admin/settings",
        label: "Business settings",
        icon: "Settings",
        roles: SETTINGS,
      },
      { href: "/admin/users", label: "Admin users", icon: "Users", roles: SETTINGS },
    ],
  },
];

export const roleLabels: Record<AdminRole, string> = {
  owner: "Owner",
  admin: "Administrator",
  catalog_manager: "Catalogue manager",
  content_editor: "Content editor",
  enquiry_manager: "Enquiry manager",
};

export function navForRole(role: AdminRole): AdminNavGroup[] {
  return adminNav
    .map((g) => ({ ...g, items: g.items.filter((i) => i.roles.includes(role)) }))
    .filter((g) => g.items.length > 0);
}
