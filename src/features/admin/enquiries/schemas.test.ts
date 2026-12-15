import { describe, expect, it } from "vitest";
import {
  csvCell,
  inboxHref,
  noteSchema,
  parseInboxFilters,
  searchTerm,
  toCsv,
  workflowSchema,
} from "./schemas";

describe("parseInboxFilters", () => {
  it("defaults to open enquiries of every type, page 1", () => {
    expect(parseInboxFilters({})).toEqual({
      type: null,
      status: "open",
      q: "",
      assigned: null,
      page: 1,
    });
  });
  it("accepts known values and ignores the rest", () => {
    expect(
      parseInboxFilters({ type: "wholesale", status: "won", assigned: "me", page: "3", q: "Rao" }),
    ).toMatchObject({ type: "wholesale", status: "won", assigned: "me", page: 3, q: "Rao" });
    expect(
      parseInboxFilters({ type: "x", status: "deleted", assigned: "all", page: "-2" }),
    ).toMatchObject({ type: null, status: "open", assigned: null, page: 1 });
  });
});

describe("searchTerm", () => {
  it("keeps names, phones and emails", () => {
    expect(searchTerm("  +91 98765  ")).toBe("+91 98765");
    expect(searchTerm("a.b@example.com")).toBe("a.b@example.com");
    expect(searchTerm("सुनील पाटील")).toBe("सुनील पाटील");
  });
  it("strips characters that could alter the PostgREST filter", () => {
    expect(searchTerm('x),name.eq.y,(z"*%')).toBe("x name.eq.y z");
  });
});

describe("inboxHref", () => {
  it("omits defaults", () => {
    expect(inboxHref({ status: "open", page: 1 })).toBe("/admin/enquiries");
    expect(inboxHref({ type: "product", status: "all", q: "a b", page: 2 })).toBe(
      "/admin/enquiries?type=product&status=all&q=a+b&page=2",
    );
  });
});

describe("workflow and notes", () => {
  const id = "11111111-1111-4111-8111-111111111111";
  it("treats an empty assignee as unassigned", () => {
    expect(workflowSchema.parse({ id, status: "quoted", assigned_to: "" })).toEqual({
      id,
      status: "quoted",
      assigned_to: null,
    });
    expect(workflowSchema.safeParse({ id, status: "deleted" }).success).toBe(false);
  });
  it("trims notes and refuses empty ones", () => {
    expect(noteSchema.parse({ enquiry_id: id, body: " Called back\r\n " }).body).toBe(
      "Called back",
    );
    expect(noteSchema.safeParse({ enquiry_id: id, body: "   " }).success).toBe(false);
  });
});

describe("CSV", () => {
  it("quotes separators and neutralises formulas", () => {
    expect(csvCell('He said "hi", then left')).toBe('"He said ""hi"", then left"');
    expect(csvCell('=HYPERLINK("x")')).toBe('"\'=HYPERLINK(""x"")"');
    expect(csvCell("+919876543210")).toBe("'+919876543210");
    expect(csvCell("-5")).toBe("'-5");
    expect(csvCell(null)).toBe("");
    expect(csvCell(12)).toBe("12");
  });
  it("starts with a BOM and uses CRLF", () => {
    const csv = toCsv(["A", "B"], [["1", "line\nbreak"]]);
    expect(csv.charCodeAt(0)).toBe(0xfeff);
    expect(csv.slice(1)).toBe('A,B\r\n1,"line\nbreak"\r\n');
  });
});
