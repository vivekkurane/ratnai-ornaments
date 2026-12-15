import { describe, expect, it } from "vitest";
import { cleanLine, cleanText, enquirySchema, normalizePhone } from "./schema";

const base = {
  type: "general",
  name: "Asha Patil",
  phone: "98765 43210",
  email: "",
  message: "Do you make silver payal for babies?",
  consent: true,
};

const errorsOf = (input: Record<string, unknown>) => {
  const r = enquirySchema.safeParse(input);
  if (r.success) return {};
  return Object.fromEntries(r.error.issues.map((i) => [String(i.path[0]), i.message]));
};

describe("normalizePhone", () => {
  it.each([
    ["9876543210", "+919876543210"],
    ["098765 43210", "+919876543210"],
    ["91-98765-43210", "+919876543210"],
    ["+91 98765 43210", "+919876543210"],
    ["0044 20 7946 0958", "+442079460958"],
    ["+1 (415) 555-0100", "+14155550100"],
  ])("%s → %s", (input, expected) => {
    expect(normalizePhone(input)).toBe(expected);
  });

  it.each(["12345", "5876543210", "abc", "+0123456789", "++919876543210"])("rejects %s", (v) => {
    expect(normalizePhone(v)).toBeNull();
  });
});

describe("text cleaning", () => {
  it("removes control, zero-width and bidi-override characters", () => {
    expect(cleanText("Hel\u0000lo​ ‮world﻿")).toBe("Hello world");
  });

  it("keeps line breaks in messages but limits blank lines", () => {
    expect(cleanText("  one\r\n\r\n\r\n\r\ntwo  \n")).toBe("one\n\ntwo");
  });

  it("collapses single-line fields", () => {
    expect(cleanLine(" Ratnai \n  Ornaments\t")).toBe("Ratnai Ornaments");
  });

  it("does not alter Devanagari text", () => {
    expect(cleanLine("चांदीचे पैंजण")).toBe("चांदीचे पैंजण");
  });
});

describe("enquirySchema", () => {
  it("accepts a minimal general enquiry and normalises it", () => {
    const r = enquirySchema.parse(base);
    expect(r.phone).toBe("+919876543210");
    expect(r.email).toBeUndefined();
    expect(r.companyName).toBeUndefined();
  });

  it("requires a phone or an email", () => {
    expect(errorsOf({ ...base, phone: "", email: "" })).toMatchObject({
      phone: "contactRequired",
    });
    expect(enquirySchema.safeParse({ ...base, phone: "", email: "A@B.in" }).success).toBe(true);
  });

  it("reports invalid phone and email with translation keys", () => {
    expect(errorsOf({ ...base, phone: "123" })).toMatchObject({ phone: "invalidPhone" });
    expect(errorsOf({ ...base, email: "not-an-email" })).toMatchObject({ email: "invalidEmail" });
  });

  it("requires consent", () => {
    expect(errorsOf({ ...base, consent: false })).toMatchObject({ consent: "consentRequired" });
  });

  it("rejects empty or whitespace-only required text", () => {
    expect(errorsOf({ ...base, name: "  ​ ", message: "\n\n" })).toMatchObject({
      name: "required",
      message: "required",
    });
  });

  it("enforces length limits after cleaning", () => {
    expect(errorsOf({ ...base, message: "x".repeat(4001) })).toMatchObject({ message: "tooLong" });
  });

  it("matches the contact preference to a provided channel", () => {
    expect(errorsOf({ ...base, preferredContact: "email" })).toMatchObject({
      email: "emailForPreference",
    });
    expect(
      errorsOf({ ...base, phone: "", email: "a@b.in", preferredContact: "whatsapp" }),
    ).toMatchObject({ phone: "phoneForPreference" });
  });

  it("applies the required fields of each enquiry type", () => {
    expect(errorsOf({ ...base, type: "wholesale" })).toMatchObject({
      companyName: "required",
      city: "required",
    });
    expect(errorsOf({ ...base, type: "bulk_manufacturing" })).toMatchObject({
      productInterest: "required",
      quantity: "required",
    });
    expect(errorsOf({ ...base, type: "private_label" })).toMatchObject({
      companyName: "required",
      productInterest: "required",
    });
    expect(errorsOf({ ...base, type: "product" })).toMatchObject({ productCode: "required" });
    expect(enquirySchema.safeParse({ ...base, type: "custom_design" }).success).toBe(true);
  });

  it("validates GSTIN and quantity", () => {
    const ok = enquirySchema.parse({
      ...base,
      type: "wholesale",
      companyName: "Shree Jewellers",
      city: "Pune",
      gstNumber: "27aaapl1234c1z5",
      quantity: "1,200",
    });
    expect(ok.gstNumber).toBe("27AAAPL1234C1Z5");
    expect(ok.quantity).toBe(1200);
    expect(errorsOf({ ...base, gstNumber: "27ABC" })).toMatchObject({ gstNumber: "invalidGst" });
    expect(errorsOf({ ...base, quantity: "2.5" })).toMatchObject({ quantity: "invalidQuantity" });
    expect(errorsOf({ ...base, quantity: "0" })).toMatchObject({ quantity: "invalidQuantity" });
  });

  it("rejects an unknown enquiry type", () => {
    expect(enquirySchema.safeParse({ ...base, type: "admin" }).success).toBe(false);
  });
});
