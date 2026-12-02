import { describe, expect, it } from "vitest";
import { validatePageEditorDraft } from "../src/lib/page-editor-draft";
import { DEFAULT_HEADER_CTA, DEFAULT_NAVIGATION } from "../src/lib/site-navigation";

const validNavigation = DEFAULT_NAVIGATION.map(item => ({ ...item }));
const validCta = { ...DEFAULT_HEADER_CTA };

describe("Page Editor draft validation", () => {
  it("accepts a valid section, navigation and header button", () => {
    expect(validatePageEditorDraft([{ id: "intro", type: "text", enabled: true, title: "Welcome", image: "/sofa.jpg", buttonLabel: "Explore", buttonUrl: "/collections" }], validNavigation, validCta)).toBeNull();
  });
  it("rejects an incomplete image URL instead of silently dropping it", () => {
    expect(validatePageEditorDraft([{ id: "intro", type: "image", enabled: true, image: "https://" }], validNavigation, validCta)).toContain("HTTPS image URL");
  });
  it("rejects a button with text but no link", () => {
    expect(validatePageEditorDraft([{ id: "intro", type: "text", enabled: true, buttonLabel: "Explore" }], validNavigation, validCta)).toContain("primary button");
  });
  it("rejects an unsafe navigation destination", () => {
    const navigation = [{ id: "bad", label: "Bad link", url: "javascript:alert(1)", enabled: true }];
    expect(validatePageEditorDraft([], navigation, validCta)).toContain("Navigation link");
  });
  it("allows an empty optional button and a disabled incomplete header button", () => {
    expect(validatePageEditorDraft([{ id: "intro", type: "text", enabled: true }], validNavigation, { label: "", url: "", enabled: false })).toBeNull();
  });
});
