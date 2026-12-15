import { ATTACHMENT_RULES } from "../schema";

export type CheckedAttachment = {
  bytes: Uint8Array;
  mime: "image/jpeg" | "image/png" | "image/webp" | "application/pdf";
  ext: "jpg" | "png" | "webp" | "pdf";
  size: number;
  originalName: string;
};

const startsWith = (bytes: Uint8Array, sig: number[], offset = 0) =>
  sig.every((b, i) => bytes[offset + i] === b);

/**
 * Identifies a file by its content (magic bytes), never by the name or the
 * browser-supplied type, so a renamed script cannot pass as an image.
 */
export function sniffFileType(bytes: Uint8Array): Pick<CheckedAttachment, "mime" | "ext"> | null {
  if (startsWith(bytes, [0xff, 0xd8, 0xff])) return { mime: "image/jpeg", ext: "jpg" };
  if (startsWith(bytes, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) {
    return { mime: "image/png", ext: "png" };
  }
  if (
    startsWith(bytes, [0x52, 0x49, 0x46, 0x46]) &&
    startsWith(bytes, [0x57, 0x45, 0x42, 0x50], 8)
  ) {
    return { mime: "image/webp", ext: "webp" };
  }
  if (startsWith(bytes, [0x25, 0x50, 0x44, 0x46, 0x2d]))
    return { mime: "application/pdf", ext: "pdf" };
  return null;
}

/** Keeps a display-only copy of the original file name; never used as a path. */
export function safeOriginalName(name: string): string {
  const cleaned = name
    .normalize("NFC")
    .replace(/[\\/]/g, "_")
    .replace(/[\u0000-\u001F\u007F]/g, "")
    .trim();
  return (cleaned || "file").slice(-200);
}

/**
 * Validates uploaded files. Empty file inputs (size 0) are ignored.
 * Returns null when any file breaks the rules.
 */
export async function checkAttachments(
  entries: FormDataEntryValue[],
): Promise<CheckedAttachment[] | null> {
  const files = entries.filter((e): e is File => typeof e !== "string" && e.size > 0);
  if (files.length > ATTACHMENT_RULES.maxFiles) return null;

  let total = 0;
  const checked: CheckedAttachment[] = [];
  for (const file of files) {
    if (file.size > ATTACHMENT_RULES.maxFileBytes) return null;
    total += file.size;
    if (total > ATTACHMENT_RULES.maxTotalBytes) return null;

    const bytes = new Uint8Array(await file.arrayBuffer());
    const type = sniffFileType(bytes);
    if (!type) return null;
    checked.push({ bytes, ...type, size: file.size, originalName: safeOriginalName(file.name) });
  }
  return checked;
}
