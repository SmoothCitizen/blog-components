// Browser checks over the fixture site (./gallery.ts), in Chromium:
//   - no sideways scroll at 320px on any page (long words and bare URLs wrap);
//   - no layout shift while the pages load (images reserve their box);
//   - exactly one <h1>, and a visually hidden one is really hidden;
//   - the preview image links are out of the tab order, every "Read more" link
//     has a distinct accessible name;
//   - screenshots of every page at 375px and 1280px when VISUAL_OUT is set.
//
// Run: `npm run test:visual` (Chromium via `npx playwright install chromium`).

import { mkdirSync, writeFileSync } from "node:fs";
import { createServer, type Server } from "node:http";
import { tmpdir } from "node:os";
import path from "node:path";

import { chromium, type Browser, type Page } from "playwright";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { buildGallery, IMAGES } from "./gallery";

const PAGES = buildGallery();
const SHOTS = process.env.VISUAL_OUT ?? null;

let server: Server;
let origin = "";
let browser: Browser;

beforeAll(async () => {
  const files = new Map<string, { type: string; body: string }>();
  for (const p of PAGES) files.set(`/${p.name}.html`, { type: "text/html; charset=utf-8", body: p.html });
  for (const [file, svg] of Object.entries(IMAGES)) files.set(`/${file}`, { type: "image/svg+xml", body: svg });
  server = createServer((req, res) => {
    const file = files.get((req.url ?? "/").split("?")[0] ?? "/");
    if (!file) {
      res.writeHead(404).end();
      return;
    }
    res.writeHead(200, { "content-type": file.type }).end(file.body);
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const address = server.address();
  origin = typeof address === "object" && address ? `http://127.0.0.1:${address.port}` : "";
  browser = await chromium.launch();
  if (SHOTS) mkdirSync(SHOTS, { recursive: true });
});

afterAll(async () => {
  await browser?.close();
  await new Promise<void>((resolve) => server?.close(() => resolve()));
});

async function open(name: string, width: number): Promise<Page> {
  const page = await browser.newPage({ viewport: { width, height: 900 } });
  // Collect layout shifts from the first paint on.
  await page.addInitScript(() => {
    (window as unknown as { __cls: number }).__cls = 0;
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries() as unknown as { value: number; hadRecentInput: boolean }[]) {
        if (!entry.hadRecentInput) (window as unknown as { __cls: number }).__cls += entry.value;
      }
    }).observe({ type: "layout-shift", buffered: true });
  });
  await page.goto(`${origin}/${name}.html`, { waitUntil: "load" });
  return page;
}

describe("fixture site in Chromium", () => {
  it("no page scrolls sideways at 320px", async () => {
    const wide: string[] = [];
    for (const { name } of PAGES) {
      const page = await open(name, 320);
      const scrollWidth = await page.evaluate(() => document.documentElement.scrollWidth);
      if (scrollWidth > 320) wide.push(`${name}: ${scrollWidth}px`);
      await page.close();
    }
    expect(wide).toEqual([]);
  });

  it("no layout shift while a page loads, at phone and desktop widths", async () => {
    const shifted: string[] = [];
    for (const { name } of PAGES) {
      for (const width of [375, 1280]) {
        const page = await open(name, width);
        await page.waitForTimeout(50);
        const cls = await page.evaluate(() => (window as unknown as { __cls: number }).__cls);
        if (cls > 0.001) shifted.push(`${name}@${width}: ${cls.toFixed(4)}`);
        await page.close();
      }
    }
    expect(shifted).toEqual([]);
  });

  it("one <h1> per page; a hidden intro heading is visually hidden but present", async () => {
    for (const { name } of PAGES) {
      const page = await open(name, 1280);
      const h1s = await page.locator("h1").all();
      expect(h1s.length, name).toBe(1);
      const box = await h1s[0]!.boundingBox();
      if (/-none-(light|dark)$/.test(name)) {
        expect(box && box.width <= 1 && box.height <= 1, `${name}: hidden h1`).toBe(true);
      } else {
        expect(box && box.height > 10, `${name}: visible h1`).toBe(true);
      }
      await page.close();
    }
  });

  it("preview image links are out of the tab order; read-more links have distinct names", async () => {
    for (const { name } of PAGES.filter((p) => p.name.startsWith("index-") && !p.name.startsWith("index-none-"))) {
      const page = await open(name, 1280);
      const media = page.locator(".post-preview-media");
      expect(await media.count(), name).toBe(3);
      for (const link of await media.all()) {
        expect(await link.getAttribute("tabindex")).toBe("-1");
        expect(await link.getAttribute("aria-hidden")).toBe("true");
      }
      const names = await page.locator(".read-more").evaluateAll((links) => links.map((a) => a.textContent ?? ""));
      expect(names.length).toBe(4);
      expect(new Set(names).size).toBe(4);
      await page.close();
    }
  });

  it.runIf(SHOTS)("saves a screenshot of every page at 375px and 1280px", async () => {
    for (const { name } of PAGES) {
      for (const width of [375, 1280]) {
        const page = await open(name, width);
        await page.screenshot({ path: path.join(SHOTS ?? tmpdir(), `${name}@${width}.png`), fullPage: true });
        await page.close();
      }
    }
    writeFileSync(path.join(SHOTS ?? tmpdir(), "index.txt"), PAGES.map((p) => p.name).join("\n"));
  });
});
