/**
 * Database types — HAND-WRITTEN BOOTSTRAP mirroring supabase/migrations.
 *
 * Replace with generated types once the Supabase dev project is linked:
 *   npm run db:types
 * (Generated output has the same top-level shape, so imports keep working.)
 */

export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

type Timestamps = { created_at: string; updated_at: string };
type Actors = { created_by: string | null; updated_by: string | null };

/** Insert = required columns + optional rest; Update = all optional. */
type Table<Row, Required extends keyof Row> = {
  Row: Row;
  Insert: Pick<Row, Required> & Partial<Omit<Row, Required>>;
  Update: Partial<Row>;
  Relationships: [];
};

export type LocaleCode = "en" | "mr" | "hi";
export type AdminRole =
  "owner" | "admin" | "catalog_manager" | "content_editor" | "enquiry_manager";
export type PublishStatus = "draft" | "published" | "archived";
export type AvailabilityStatus = "in_stock" | "made_to_order" | "out_of_stock" | "discontinued";
export type MakingChargeType = "fixed" | "per_gram";
export type PriceDisplayMode = "request_price" | "calculated" | "hidden";
export type PriceComponentKind = "tax" | "charge";
export type CalcMethod = "percent" | "fixed";
export type CalcBase = "silver_value" | "making_charge" | "subtotal";
export type EnquiryType =
  "general" | "product" | "wholesale" | "bulk_manufacturing" | "private_label" | "custom_design";
export type EnquiryStatus = "new" | "in_progress" | "quoted" | "won" | "lost" | "closed" | "spam";
export type InventoryReason =
  "opening_stock" | "production" | "sale" | "adjustment" | "return" | "damage";

type AdminUserRow = {
  id: string;
  full_name: string;
  role: AdminRole;
  is_active: boolean;
  created_by: string | null;
} & Timestamps;

type PurityGradeRow = {
  id: string;
  code: string;
  purity_percent: number;
  label: string;
  is_active: boolean;
  sort_order: number;
} & Timestamps &
  Actors;

type CategoryRow = {
  id: string;
  slug: string;
  parent_id: string | null;
  sort_order: number;
  is_active: boolean;
  image_path: string | null;
  default_making_charge_type: MakingChargeType | null;
  default_making_charge_value: number | null;
} & Timestamps &
  Actors;

type CategoryTranslationRow = {
  category_id: string;
  locale: LocaleCode;
  name: string;
  description: string | null;
  seo_title: string | null;
  seo_description: string | null;
};

type CollectionRow = {
  id: string;
  slug: string;
  sort_order: number;
  is_active: boolean;
  hero_image_path: string | null;
} & Timestamps &
  Actors;

type CollectionTranslationRow = {
  collection_id: string;
  locale: LocaleCode;
  name: string;
  tagline: string | null;
  description: string | null;
  seo_title: string | null;
  seo_description: string | null;
};

type ProductRow = {
  id: string;
  code: string;
  slug: string;
  category_id: string | null;
  status: PublishStatus;
  availability: AvailabilityStatus;
  purity_grade_id: string | null;
  purity_verified: boolean;
  gross_weight_g: number | null;
  net_weight_g: number | null;
  weight_tolerance_note: string | null;
  making_charge_type: MakingChargeType | null;
  making_charge_value: number | null;
  price_display_mode: PriceDisplayMode;
  is_featured: boolean;
  is_customisable: boolean;
  min_order_qty_wholesale: number | null;
  sort_order: number;
  published_at: string | null;
} & Timestamps &
  Actors;

type ProductTranslationRow = {
  product_id: string;
  locale: LocaleCode;
  name: string;
  short_description: string | null;
  description: string | null;
  care_instructions: string | null;
  seo_title: string | null;
  seo_description: string | null;
  og_image_path: string | null;
};

type ProductCollectionRow = { product_id: string; collection_id: string };

type ProductVariantRow = {
  id: string;
  product_id: string;
  sku: string;
  size_label: string | null;
  variant_label: string | null;
  net_weight_g: number | null;
  gross_weight_g: number | null;
  making_charge_type: MakingChargeType | null;
  making_charge_value: number | null;
  availability: AvailabilityStatus | null;
  stock_qty: number;
  is_active: boolean;
  sort_order: number;
} & Timestamps &
  Actors;

type ProductImageRow = {
  id: string;
  product_id: string;
  variant_id: string | null;
  storage_path: string;
  width: number | null;
  height: number | null;
  is_primary: boolean;
  is_placeholder: boolean;
  sort_order: number;
  alt_text: Json;
} & Timestamps &
  Actors;

type SilverRateRow = {
  id: string;
  purity_grade_id: string;
  rate_per_gram: number;
  effective_date: string;
  source: string | null;
  notes: string | null;
  created_at: string;
  created_by: string | null;
};

type PriceComponentRow = {
  id: string;
  code: string;
  name: string;
  kind: PriceComponentKind;
  method: CalcMethod;
  base: CalcBase;
  value: number;
  is_active: boolean;
  sort_order: number;
  valid_from: string | null;
  valid_to: string | null;
} & Timestamps &
  Actors;

type InventoryMovementRow = {
  id: number;
  variant_id: string;
  quantity_change: number;
  reason: InventoryReason;
  reference: string | null;
  note: string | null;
  created_by: string | null;
  created_at: string;
};

type EnquiryRow = {
  id: string;
  reference: string;
  type: EnquiryType;
  status: EnquiryStatus;
  name: string;
  phone: string | null;
  email: string | null;
  company_name: string | null;
  gst_number: string | null;
  city: string | null;
  state: string | null;
  country: string;
  message: string;
  product_id: string | null;
  variant_id: string | null;
  quantity: number | null;
  details: Json;
  preferred_contact: "whatsapp" | "phone" | "email" | null;
  locale: LocaleCode;
  consent: boolean;
  assigned_to: string | null;
  ip_hash: string | null;
  user_agent: string | null;
} & Timestamps;

type EnquiryNoteRow = {
  id: string;
  enquiry_id: string;
  author_id: string | null;
  body: string;
  created_at: string;
};

type EnquiryAttachmentRow = {
  id: string;
  enquiry_id: string;
  storage_path: string;
  mime_type: string;
  size_bytes: number;
  original_name: string | null;
  created_at: string;
};

type RateLimitEventRow = { id: number; bucket: string; ip_hash: string; created_at: string };

type BusinessSettingsRow = {
  id: number;
  business_name: string;
  tagline: Json;
  address_line1: string | null;
  address_line2: string | null;
  village_city: string | null;
  taluka: string | null;
  district: string | null;
  state: string | null;
  postal_code: string | null;
  country: string;
  phone_primary: string | null;
  phone_secondary: string | null;
  whatsapp_number: string | null;
  email_general: string | null;
  email_wholesale: string | null;
  gstin: string | null;
  business_hours: Json;
  map_url: string | null;
  social_links: Json;
  years_of_experience: number | null;
  default_price_display_mode: PriceDisplayMode;
  prices_globally_enabled: boolean;
  price_rounding: "none" | "nearest_1" | "nearest_10";
  show_price_breakup: boolean;
  rate_staleness_days: number;
  enquiry_notification_emails: string[];
  updated_at: string;
  updated_by: string | null;
};

type PublicBusinessSettingsRow = Pick<
  BusinessSettingsRow,
  | "business_name"
  | "tagline"
  | "address_line1"
  | "address_line2"
  | "village_city"
  | "taluka"
  | "district"
  | "state"
  | "postal_code"
  | "country"
  | "phone_primary"
  | "phone_secondary"
  | "whatsapp_number"
  | "email_general"
  | "email_wholesale"
  | "gstin"
  | "business_hours"
  | "map_url"
  | "social_links"
  | "years_of_experience"
  | "default_price_display_mode"
  | "prices_globally_enabled"
>;

type BannerRow = {
  id: string;
  placement: string;
  image_path: string;
  mobile_image_path: string | null;
  link_href: string | null;
  starts_at: string | null;
  ends_at: string | null;
  is_active: boolean;
  sort_order: number;
} & Timestamps &
  Actors;

type BannerTranslationRow = {
  banner_id: string;
  locale: LocaleCode;
  title: string | null;
  subtitle: string | null;
  cta_label: string | null;
  alt_text: string;
};

type SiteContentRow = {
  id: string;
  page: "home" | "about" | "wholesale" | "custom" | "contact";
  section_key: string;
  sort_order: number;
  is_active: boolean;
  image_path: string | null;
} & Timestamps &
  Actors;

type SiteContentTranslationRow = {
  content_id: string;
  locale: LocaleCode;
  heading: string | null;
  body: string | null;
  extra: Json;
};

type TranslationOverrideRow = {
  locale: LocaleCode;
  namespace: string;
  key: string;
  value: string;
  updated_at: string;
  updated_by: string | null;
};

type AuditLogRow = {
  id: number;
  actor_id: string | null;
  action: "INSERT" | "UPDATE" | "DELETE";
  table_name: string;
  record_id: string | null;
  old_data: Json | null;
  new_data: Json | null;
  created_at: string;
};

export type Database = {
  public: {
    Tables: {
      admin_users: Table<AdminUserRow, "id" | "full_name" | "role">;
      purity_grades: Table<PurityGradeRow, "code" | "purity_percent" | "label">;
      categories: Table<CategoryRow, "slug">;
      category_translations: Table<CategoryTranslationRow, "category_id" | "locale" | "name">;
      collections: Table<CollectionRow, "slug">;
      collection_translations: Table<CollectionTranslationRow, "collection_id" | "locale" | "name">;
      products: Table<ProductRow, "code" | "slug">;
      product_translations: Table<ProductTranslationRow, "product_id" | "locale" | "name">;
      product_collections: Table<ProductCollectionRow, "product_id" | "collection_id">;
      product_variants: Table<ProductVariantRow, "product_id" | "sku">;
      product_images: Table<ProductImageRow, "product_id" | "storage_path">;
      silver_rates: Table<SilverRateRow, "purity_grade_id" | "rate_per_gram" | "effective_date">;
      price_components: Table<PriceComponentRow, "code" | "name" | "kind" | "method" | "value">;
      inventory_movements: Table<InventoryMovementRow, "variant_id" | "quantity_change" | "reason">;
      enquiries: Table<EnquiryRow, "type" | "name" | "message" | "consent">;
      enquiry_notes: Table<EnquiryNoteRow, "enquiry_id" | "body">;
      enquiry_attachments: Table<
        EnquiryAttachmentRow,
        "enquiry_id" | "storage_path" | "mime_type" | "size_bytes"
      >;
      rate_limit_events: Table<RateLimitEventRow, "bucket" | "ip_hash">;
      business_settings: Table<BusinessSettingsRow, never>;
      banners: Table<BannerRow, "placement" | "image_path">;
      banner_translations: Table<BannerTranslationRow, "banner_id" | "locale" | "alt_text">;
      site_content: Table<SiteContentRow, "page" | "section_key">;
      site_content_translations: Table<SiteContentTranslationRow, "content_id" | "locale">;
      translation_overrides: Table<
        TranslationOverrideRow,
        "locale" | "namespace" | "key" | "value"
      >;
      audit_log: Table<AuditLogRow, "action" | "table_name">;
    };
    Views: {
      public_business_settings: { Row: PublicBusinessSettingsRow; Relationships: [] };
    };
    Functions: {
      is_admin: { Args: Record<string, never>; Returns: boolean };
      has_admin_role: { Args: { roles: AdminRole[] }; Returns: boolean };
      current_admin_role: { Args: Record<string, never>; Returns: AdminRole | null };
      current_silver_rate: {
        Args: { grade: string };
        Returns: { rate_per_gram: number; effective_date: string }[];
      };
      public_price_inputs: { Args: Record<string, never>; Returns: Json };
      admin_save_product: { Args: { payload: Json }; Returns: string };
      admin_save_category: { Args: { payload: Json }; Returns: string };
      admin_save_collection: { Args: { payload: Json }; Returns: string };
      admin_set_primary_image: { Args: { image_id: string }; Returns: undefined };
      admin_reorder_product_images: {
        Args: { product: string; image_ids: string[] };
        Returns: undefined;
      };
      admin_user_directory: {
        Args: Record<string, never>;
        Returns: { id: string; full_name: string; role: AdminRole; is_active: boolean }[];
      };
      admin_users_overview: {
        Args: Record<string, never>;
        Returns: {
          id: string;
          full_name: string;
          role: AdminRole;
          is_active: boolean;
          email: string | null;
          invited_pending: boolean;
          last_sign_in_at: string | null;
          created_at: string;
        }[];
      };
    };
    Enums: {
      locale_code: LocaleCode;
      admin_role: AdminRole;
      publish_status: PublishStatus;
      availability_status: AvailabilityStatus;
      making_charge_type: MakingChargeType;
      price_display_mode: PriceDisplayMode;
      price_component_kind: PriceComponentKind;
      calc_method: CalcMethod;
      calc_base: CalcBase;
      enquiry_type: EnquiryType;
      enquiry_status: EnquiryStatus;
      inventory_reason: InventoryReason;
    };
    CompositeTypes: Record<string, never>;
  };
};
