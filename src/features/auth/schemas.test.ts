import { describe, expect, it } from "vitest";
import { loginSchema, safeAdminRedirect, setPasswordSchema } from "./schemas";

describe("safeAdminRedirect", () => {
  it("allows admin paths", () => {
    expect(safeAdminRedirect("/admin/products")).toBe("/admin/products");
  });
  it.each([null, undefined, "", "/en", "https://evil.example", "//evil.example", "/admin\\..\\x"])(
    "falls back to /admin for %s",
    (value) => {
      expect(safeAdminRedirect(value)).toBe("/admin");
    },
  );
});

describe("loginSchema", () => {
  it("normalises email", () => {
    const r = loginSchema.parse({ email: "  Owner@Example.COM ", password: "x" });
    expect(r.email).toBe("owner@example.com");
  });
  it("rejects invalid email", () => {
    expect(loginSchema.safeParse({ email: "nope", password: "x" }).success).toBe(false);
  });
});

describe("setPasswordSchema", () => {
  it("requires strength and matching confirmation", () => {
    expect(setPasswordSchema.safeParse({ password: "short", confirm: "short" }).success).toBe(
      false,
    );
    expect(
      setPasswordSchema.safeParse({ password: "GoodPassword123", confirm: "GoodPassword124" })
        .success,
    ).toBe(false);
    expect(
      setPasswordSchema.safeParse({ password: "GoodPassword123", confirm: "GoodPassword123" })
        .success,
    ).toBe(true);
  });
});
