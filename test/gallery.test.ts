// The visual fixture site (test/visual/gallery.ts) builds, and every page
// keeps the shared structure: exactly one <h1>, and every referenced image
// exists in the fixture. The browser checks live in test/visual/.

import { describe, expect, it } from "vitest";

import { buildGallery, IMAGES } from "./visual/gallery";

describe("visual fixture site", () => {
  const pages = buildGallery();

  it("renders every variant page on both surfaces", () => {
    expect(pages.length).toBeGreaterThan(40);
    expect(new Set(pages.map((p) => p.name)).size).toBe(pages.length);
    expect(pages.some((p) => p.name.endsWith("-dark"))).toBe(true);
  });

  it("every page has exactly one <h1> and only fixture images", () => {
    for (const { name, html } of pages) {
      expect((html.match(/<h1\b/g) ?? []).length, name).toBe(1);
      for (const [, src] of html.matchAll(/<img\b[^>]*\bsrc="\/([^"]+)"/g)) {
        expect(IMAGES[src!], `${name}: ${src}`).toBeDefined();
      }
    }
  });
});
