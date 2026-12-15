import { describe, expect, it } from "vitest";
import { enquirySchema } from "../schema";
import { checkAttachments, safeOriginalName, sniffFileType } from "./attachments";
import { buildNotification } from "./notify";
import { clientIp, hashIp } from "./request-info";

const bytes = (...b: number[]) => new Uint8Array([...b, ...new Array(16).fill(0)]);
const PNG = bytes(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a);
const file = (data: Uint8Array, name: string, type = "image/png") =>
  new File([data as BlobPart], name, { type });

describe("attachments", () => {
  it("identifies files by content", () => {
    expect(sniffFileType(bytes(0xff, 0xd8, 0xff, 0xe0))?.mime).toBe("image/jpeg");
    expect(sniffFileType(PNG)?.mime).toBe("image/png");
    expect(
      sniffFileType(bytes(0x52, 0x49, 0x46, 0x46, 1, 2, 3, 4, 0x57, 0x45, 0x42, 0x50))?.mime,
    ).toBe("image/webp");
    expect(sniffFileType(bytes(0x25, 0x50, 0x44, 0x46, 0x2d))?.mime).toBe("application/pdf");
    expect(sniffFileType(new TextEncoder().encode("<svg onload=alert(1)>"))).toBeNull();
  });

  it("rejects a script renamed to .png", async () => {
    const fake = file(new TextEncoder().encode("#!/bin/sh\nrm -rf /"), "photo.png");
    expect(await checkAttachments([fake])).toBeNull();
  });

  it("accepts valid files and ignores empty inputs", async () => {
    const result = await checkAttachments([file(PNG, "sketch.png"), file(new Uint8Array(), "")]);
    expect(result).toHaveLength(1);
    expect(result?.[0]).toMatchObject({
      mime: "image/png",
      ext: "png",
      originalName: "sketch.png",
    });
  });

  it("enforces file count and size", async () => {
    const four = Array.from({ length: 4 }, (_, i) => file(PNG, `${i}.png`));
    expect(await checkAttachments(four)).toBeNull();
    const big = new Uint8Array(5 * 1024 * 1024 + 1);
    big.set(PNG);
    expect(await checkAttachments([file(big, "big.png")])).toBeNull();
  });

  it("makes original names safe to display", () => {
    expect(safeOriginalName("../../etc/passwd")).toBe(".._.._etc_passwd");
    expect(safeOriginalName("a\u0000b.png")).toBe("ab.png");
    expect(safeOriginalName("   ")).toBe("file");
  });
});

describe("request info", () => {
  it("takes the first forwarded IP", () => {
    expect(clientIp(new Headers({ "x-forwarded-for": "203.0.113.5, 10.0.0.1" }))).toBe(
      "203.0.113.5",
    );
    expect(clientIp(new Headers({ "x-real-ip": "198.51.100.7" }))).toBe("198.51.100.7");
    expect(clientIp(new Headers())).toBeNull();
  });

  it("hashes IPs with a salt (stable, not reversible by lookup without the salt)", () => {
    const a = hashIp("203.0.113.5", "salt-one-salt-one-salt-one-salt-one");
    expect(a).toMatch(/^[0-9a-f]{64}$/);
    expect(hashIp("203.0.113.5", "salt-one-salt-one-salt-one-salt-one")).toBe(a);
    expect(hashIp("203.0.113.5", "salt-two-salt-two-salt-two-salt-two")).not.toBe(a);
  });
});

describe("staff notification", () => {
  it("escapes customer input in the HTML email", () => {
    const data = enquirySchema.parse({
      type: "custom_design",
      name: "<img src=x onerror=alert(1)>",
      email: "a@b.in",
      message: "Hi <script>alert(1)</script> & thanks",
      consent: true,
    });
    const { subject, text, html } = buildNotification("RO-2026-000001", data, 2);
    expect(subject).toContain("RO-2026-000001");
    expect(subject).toContain("custom design");
    expect(html).not.toContain("<script>");
    expect(html).not.toContain("<img");
    expect(html).toContain("&lt;script&gt;");
    expect(text).toContain("Attachments: 2 file(s)");
  });
});
