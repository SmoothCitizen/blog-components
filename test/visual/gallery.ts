// A tiny fixture site for the visual checks: every v0.10.0 style variant
// rendered with the real components and the real stylesheet, on a light and a
// dark surface, as standalone HTML pages plus the SVG images they reference.
// `visual.browser.ts` serves it and drives it in Chromium; `gallery.test.ts`
// checks that it builds. Example content only — no real site or brand.

import { createElement, type ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";

import { SiteFooter, SiteHeader, htmlAttributes } from "../../src/components/chrome";
import { PostArticle, PostIndex } from "../../src/components/posts";
import type { Post } from "../../src/content/types";
import { parseSiteConfig } from "../../src/site/schema";
import { themeCss } from "../../src/theme/css";
import {
  AUTHOR_BOX_STYLES,
  FAQ_STYLES,
  INDEX_PREVIEWS,
  parseTheme,
  READ_MORE_STYLES,
  SUMMARY_STYLES,
} from "../../src/theme/schema";

export const SURFACES = {
  light: {},
  dark: { surface: { bg: "#14161a", ink: "#eef0f3", muted: "#a7adb7", line: "#2b3038" }, accent_color: "#7cc4a4" },
} as const;
export type SurfaceName = keyof typeof SURFACES;

const SITE = parseSiteConfig({
  site_name: "Example Journal",
  canonical_hostname: "blog.example.com",
  language: "en",
  authors: [{ slug: "jane-doe", name: "Jane Doe", title: "Editor", bio: "Writes guides.", expertise: [] }],
});

// Long unbroken text a generated body can carry: a bare URL and a long
// compound word. Without the wrap rule these push a 320px page sideways.
const LONG_URL = "https://www.example.com/a/very/long/path/that/keeps/going/and-going-and-going/without-any-breaks?with=query&and=more";
const LONG_WORD = "Donaudampfschifffahrtsgesellschaftskapitänswitwenrentenberechnungsgrundlage";

const body = (slug: string) =>
  `<article><header><h1>Ignored headline</h1></header>` +
  `<section class="key-takeaways"><p>The short answer: pick the base that matches your main reason for the trip.</p>` +
  `<ul><li>North shore for the view across the water.</li><li>Near the station for buses.</li></ul></section>` +
  `<section><figure class="post-illustration"><img src="/images/posts/${slug}/hero.svg" alt="An illustrated lake" width="1600" height="900"><figcaption>An illustrated lake</figcaption></figure>` +
  `<h2>What should you look for first?</h2><p>Start with the view. Source: ${LONG_URL} — and a long word: ${LONG_WORD}.</p>` +
  `<p>Read <a href="${LONG_URL}">${LONG_URL}</a> for the timetable.</p>` +
  `<section class="post-faq"><h2>Frequently asked questions</h2><dl>` +
  `<div><dt>Is one night enough?</dt><dd>Two mornings give you two chances at a clear view.</dd></div>` +
  `<div><dt>Do I need a car?</dt><dd>No. Buses run from the station.</dd></div></dl></section></section>` +
  `<aside class="author-box"><p class="author-box-byline">By <span class="author-box-name">Jane Doe</span>, ` +
  `<span class="author-box-role">Editor</span> at <a class="author-box-business" href="https://www.example.com/">Example Co</a>.</p>` +
  `<p class="author-box-updated">Last updated 2026-12-01.</p></aside></article>`;

const post = (slug: string, title: string, over: Partial<Post["frontmatter"]> = {}, html = body(slug)): Post => ({
  slug,
  frontmatter: {
    title,
    description: "A practical guide to choosing where to stay, with what to check before you book.",
    status: "published",
    publishAt: "2026-11-01T09:00:00Z",
    updatedAt: null,
    lang: null,
    author: "Jane Doe",
    authorSlug: "jane-doe",
    schemaVariant: null,
    translationOf: null,
    faqSchema: null,
    faq: [],
    coverImage: null,
    coverImageAlt: null,
    bodyFormat: "html",
    paidBrands: [],
    otherBrands: [],
    ...over,
  },
  html,
});

export const POSTS: readonly Post[] = [
  post("choosing-a-base", "Choosing a base by the lake"),
  post("a-day-trip", "A day trip, then an overnight", { coverImage: "/images/covers/day-trip.svg", coverImageAlt: "Hills", coverFocus: "50% 20%" }),
  post("no-image", "A post with no image", {}, `<article><p>Text only. ${LONG_URL}</p></article>`),
  post("private-baths", "Private baths: how to choose"),
];

// SVG art for every image the pages reference (path under the served root).
function svg(hue: number, label: string): string {
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="1600" height="900" viewBox="0 0 1600 900">` +
    `<defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="hsl(${hue},55%,72%)"/>` +
    `<stop offset="1" stop-color="hsl(${hue + 30},45%,38%)"/></linearGradient></defs>` +
    `<rect width="1600" height="900" fill="url(#g)"/><path d="M0 700 L500 300 L800 560 L1100 250 L1600 700 V900 H0Z" fill="hsl(${hue + 60},30%,25%)"/>` +
    `<text x="80" y="140" font-family="sans-serif" font-size="72" fill="#fff">${label}</text></svg>`
  );
}

export const IMAGES: Readonly<Record<string, string>> = {
  "images/posts/choosing-a-base/hero.svg": svg(200, "base"),
  "images/covers/day-trip.svg": svg(120, "cover"),
  "images/posts/private-baths/hero.svg": svg(20, "baths"),
  "images/posts/a-day-trip/hero.svg": svg(300, "unused"),
};

function page(themeRaw: Record<string, unknown>, content: (theme: ReturnType<typeof parseTheme>) => ReactElement): string {
  const theme = parseTheme({ brand_name: "Example Journal", ...themeRaw });
  const attrs = htmlAttributes("en", theme);
  const attrText = Object.entries(attrs)
    .map(([k, v]) => `${k}="${v}"`)
    .join(" ");
  const inner = renderToStaticMarkup(
    createElement(
      "body",
      null,
      createElement(SiteHeader, { theme }),
      createElement("main", { className: "wrap", id: "content" }, content(theme)),
      createElement(SiteFooter, { theme, year: 2026 }),
    ),
  );
  return (
    `<!doctype html><html ${attrText}><head><meta charset="utf-8">` +
    `<meta name="viewport" content="width=device-width,initial-scale=1"><title>Fixture</title>` +
    `<style>${themeCss(theme)}</style></head>${inner}</html>`
  );
}

export interface GalleryPage {
  name: string;
  html: string;
}

// Every page of the fixture site. Index pages: each preview mode x read-more
// style (plus the hidden intro); post pages: each summary / author box / FAQ
// style, with and without a summary label. All on both surfaces.
export function buildGallery(): GalleryPage[] {
  const pages: GalleryPage[] = [];
  for (const [surfaceName, surface] of Object.entries(SURFACES)) {
    const base = { layout_variant: "journal", date_format: "long", ...surface };
    for (const index_preview of INDEX_PREVIEWS) {
      for (const index_read_more_style of index_preview === "none" ? (["text"] as const) : READ_MORE_STYLES) {
        for (const index_intro of ["heading_and_description", "none"] as const) {
          const name = `index-${index_preview}-${index_read_more_style}-${index_intro}-${surfaceName}`;
          const html = page({ ...base, index_preview, index_read_more_style, index_intro }, (theme) =>
            createElement(PostIndex, { posts: POSTS, site: SITE, theme, page: 1, totalPages: 2 }),
          );
          pages.push({ name, html });
        }
      }
    }
    SUMMARY_STYLES.forEach((summary_style, i) => {
      const author_box_style = AUTHOR_BOX_STYLES[i % AUTHOR_BOX_STYLES.length]!;
      const faq_style = FAQ_STYLES[i % FAQ_STYLES.length]!;
      for (const labelled of [false, true]) {
        const name = `post-${summary_style}-${author_box_style}-${faq_style}${labelled ? "-label" : ""}-${surfaceName}`;
        const html = page(
          { ...base, summary_style, author_box_style, faq_style, ...(labelled ? { summary_heading: "In short" } : {}) },
          (theme) => createElement(PostArticle, { post: POSTS[0]!, site: SITE, theme }),
        );
        pages.push({ name, html });
      }
    });
  }
  return pages;
}
