import { describe, expect, it } from "vitest";
import {
  adminUserUpdateSchema,
  businessSettingsSchema,
  grantableRoles,
  inviteSchema,
} from "./schemas";

const errorsOf = (r: { error?: { issues: { path: PropertyKey[] }[] } }) =>
  r.error?.issues.map((i) => i.path.join(".")) ?? [];

describe("businessSettingsSchema", () => {
  it("normalises contact details and drops empty values", () => {
    const r = businessSettingsSchema.parse({
      business_name: " Ratnai  Ornaments ",
      phone_primary: "98765 43210",
      whatsapp_number: "+91 98765-43210",
      phone_secondary: "",
      email_general: " Info@Example.COM ",
      gstin: "27abcde1234f1z5",
      postal_code: "416 203",
      business_hours: { en: "Mon–Sat, 10 am – 7 pm", mr: "", hi: "" },
      social: { instagram: "https://instagram.com/x", facebook: "" },
      years_of_experience: "20",
      enquiry_notification_emails: "a@example.com\nb@example.com, a@example.com",
    });
    expect(r).toMatchObject({
      business_name: "Ratnai Ornaments",
      phone_primary: "+919876543210",
      whatsapp_number: "+919876543210",
      phone_secondary: null,
      email_general: "info@example.com",
      gstin: "27ABCDE1234F1Z5",
      postal_code: "416203",
      business_hours: { en: "Mon–Sat, 10 am – 7 pm" },
      social_links: { instagram: "https://instagram.com/x" },
      years_of_experience: 20,
      enquiry_notification_emails: ["a@example.com", "b@example.com"],
      map_url: null,
    });
  });

  it("rejects malformed or unsafe values", () => {
    const r = businessSettingsSchema.safeParse({
      business_name: "",
      phone_primary: "12345",
      postal_code: "012345",
      gstin: "ABC",
      map_url: "http://maps.example.com",
      social: { youtube: "javascript:alert(1)" },
      enquiry_notification_emails: "not-an-email",
    });
    expect(errorsOf(r).sort()).toEqual(
      [
        "business_name",
        "enquiry_notification_emails",
        "gstin",
        "map_url",
        "phone_primary",
        "postal_code",
        "social.youtube",
      ].sort(),
    );
  });
});

describe("admin users", () => {
  it("only owners can grant the owner role", () => {
    expect(grantableRoles("owner")).toContain("owner");
    expect(grantableRoles("admin")).not.toContain("owner");
    expect(grantableRoles("catalog_manager")).toEqual([]);
  });

  it("validates invitations and updates", () => {
    expect(
      inviteSchema.parse({
        full_name: "Asha",
        email: " Asha@Example.com ",
        role: "content_editor",
      }),
    ).toEqual({ full_name: "Asha", email: "asha@example.com", role: "content_editor" });
    expect(
      adminUserUpdateSchema.parse({
        id: "11111111-1111-4111-8111-111111111111",
        full_name: "Asha",
        role: "admin",
      }).is_active,
    ).toBe(false);
  });
});
