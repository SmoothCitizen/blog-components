// v0.10.0: style variants for the repeated post pieces (summary, author box,
// FAQ), index image previews, the index intro option, the summary label and the
// always-on long-word wrap. Logic only: parsing/validation of every new key,
// the CSS each value emits (and that the defaults emit nothing), the preview
// image lookup, and the markup decisions (one shared structure, one <h1>, the
// accessible names of the preview links).

import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

import { AuthorProfile, FaqBlock, PostArticle, PostIndex, PostList } from "../src/components/posts";
import { parseFrontmatter } from "../src/content/frontmatter";
import { withSummaryHeading } from "../src/content/html-body";
import { defaultReadMoreLabel } from "../src/content/languages";
import { parseCoverFocus, postPreviewImage } from "../src/content/post-image";
import type { Post } from "../src/content/types";
import { parseSiteConfig } from "../src/site/schema";
import { themeCss } from "../src/theme/css";
import {
  AUTHOR_BOX_STYLES,
  FAQ_STYLES,
  INDEX_INTROS,
  INDEX_PREVIEWS,
  parseSummaryHeading,
  parseTheme,
  READ_MORE_LABEL_MAX,
  READ_MORE_STYLES,
  SUMMARY_HEADING_LANGS_MAX,
  SUMMARY_HEADING_MAX,
  SUMMARY_STYLES,
  summaryHeadingFor,
} from "../src/theme/schema";
import { styleVariantCss } from "../src/theme/variants";
import { SAMPLE_POSTS, SAMPLE_SITE } from "./fixtures/v0_5_0-sample";
import { SAMPLE_THEMES_061 } from "./fixtures/v0_6_1-sample";
import { withoutWrapRule } from "./helpers/wrap-rule";
import { withoutRelatedPostsCss } from "./helpers/related-posts-css";

const FIXTURE_061: Record<string, string> = JSON.parse(
  readFileSync(new URL("./fixtures/v0_6_1-markup.json", import.meta.url), "utf8"),
);
const html = (el: unknown) => renderToStaticMarkup(el as never);
const BASE = { brand_name: "Example Blog", layout_variant: "journal" };
const css = (over: Record<string, unknown>) => themeCss(parseTheme({ ...BASE, ...over }));
const site = parseSiteConfig(SAMPLE_SITE);

// Every v0.10.0 key at its explicit default value.
const DEFAULTS_0100 = {
  summary_style: "box",
  author_box_style: "plain",
  faq_style: "rules",
  index_preview: "none",
  index_intro: "heading_and_description",
  index_read_more_style: "text",
};

const SUMMARY_BODY =
  '<article><header><h1>Title</h1></header><section class="key-takeaways"><p>The short answer.</p><ul><li>One</li></ul></section>' +
  "<section><h2>First</h2><p>Body.</p></section>" +
  '<aside class="author-box"><p class="author-box-byline">By <span class="author-box-name">Jane Doe</span>.</p>' +
  '<p class="author-box-updated">Last updated 2026-12-01.</p></aside></article>';

const post = (slug: string, over: Record<string, unknown> = {}, body = SUMMARY_BODY): Post => ({
  slug,
  frontmatter: {
    title: `Post ${slug}`,
    description: "A short description.",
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
  html: body,
});

const figureBody = (slug: string, file = "hero.jpg", size = ' width="2000" height="1333"') =>
  `<article><section class="key-takeaways"><p>Answer.</p></section><section>` +
  `<figure class="post-illustration"><img src="/images/posts/${slug}/${file}" alt="A lake &amp; a mountain"${size}><figcaption>Cap</figcaption></figure>` +
  `<h2>Heading</h2><p>Body.</p></section></article>`;

const index = (theme: Record<string, unknown>, posts: readonly Post[], page = 1, classPrefix?: string) =>
  html(
    createElement(PostIndex, {
      posts,
      site,
      theme: parseTheme({ ...BASE, ...theme }),
      page,
      totalPages: 2,
      classPrefix,
    }),
  );

const article = (p: Post, theme?: Record<string, unknown>) =>
  html(createElement(PostArticle, { post: p, site, theme: theme ? parseTheme({ ...BASE, ...theme }) : undefined }));

const count = (haystack: string, needle: string | RegExp) =>
  typeof needle === "string" ? haystack.split(needle).length - 1 : (haystack.match(needle) ?? []).length;

describe("v0.10.0 parsing", () => {
  it("defaults every key when absent", () => {
    const t = parseTheme(BASE);
    expect(t.summary_style).toBe("box");
    expect(t.summary_heading).toBeNull();
    expect(t.author_box_style).toBe("plain");
    expect(t.faq_style).toBe("rules");
    expect(t.index_preview).toBe("none");
    expect(t.index_intro).toBe("heading_and_description");
    expect(t.index_read_more_style).toBe("text");
    expect(t.index_read_more_label).toBeNull();
  });

  it("accepts every allow-listed value and drops anything else to the default", () => {
    for (const v of SUMMARY_STYLES) expect(parseTheme({ ...BASE, summary_style: v }).summary_style).toBe(v);
    for (const v of AUTHOR_BOX_STYLES) expect(parseTheme({ ...BASE, author_box_style: v }).author_box_style).toBe(v);
    for (const v of FAQ_STYLES) expect(parseTheme({ ...BASE, faq_style: v }).faq_style).toBe(v);
    for (const v of INDEX_PREVIEWS) expect(parseTheme({ ...BASE, index_preview: v }).index_preview).toBe(v);
    for (const v of INDEX_INTROS) expect(parseTheme({ ...BASE, index_intro: v }).index_intro).toBe(v);
    for (const v of READ_MORE_STYLES) {
      expect(parseTheme({ ...BASE, index_read_more_style: v }).index_read_more_style).toBe(v);
    }
    const bad = parseTheme({
      ...BASE,
      summary_style: "boxed",
      author_box_style: 1,
      faq_style: "accordion",
      index_preview: "fade",
      index_intro: "hidden",
      index_read_more_style: "button",
    });
    expect(bad.summary_style).toBe("box");
    expect(bad.author_box_style).toBe("plain");
    expect(bad.faq_style).toBe("rules");
    expect(bad.index_preview).toBe("none");
    expect(bad.index_intro).toBe("heading_and_description");
    expect(bad.index_read_more_style).toBe("text");
  });

  it("bounds the read-more label", () => {
    expect(parseTheme({ ...BASE, index_read_more_label: "Continue" }).index_read_more_label).toBe("Continue");
    expect(parseTheme({ ...BASE, index_read_more_label: "x".repeat(READ_MORE_LABEL_MAX + 1) }).index_read_more_label).toBeNull();
    expect(parseTheme({ ...BASE, index_read_more_label: "  " }).index_read_more_label).toBeNull();
  });

  it("reads summary_heading as plain text or a language map", () => {
    expect(parseSummaryHeading("In short")).toBe("In short");
    expect(parseSummaryHeading("x".repeat(SUMMARY_HEADING_MAX + 1))).toBeNull();
    expect(parseSummaryHeading("")).toBeNull();
    expect(parseSummaryHeading(["In short"])).toBeNull();
    expect(parseSummaryHeading(7)).toBeNull();
    expect(parseSummaryHeading({ EN: "In short", ja: "要点", "pt-BR": "Em síntese", "not a lang": "x", es: "" })).toEqual({
      en: "In short",
      ja: "要点",
      "pt-br": "Em síntese",
    });
    expect(parseSummaryHeading({ "?": "x" })).toBeNull();
    const many = Object.fromEntries(Array.from({ length: 30 }, (_, i) => [`l${String.fromCharCode(97 + (i % 26))}${i < 26 ? "" : "a"}`, "x"]));
    expect(Object.keys(parseSummaryHeading(many) as object)).toHaveLength(SUMMARY_HEADING_LANGS_MAX);
  });

  it("resolves the label for a page language (exact, then base language)", () => {
    const map = parseSummaryHeading({ en: "In short", pt: "Em síntese", "pt-br": "Resumindo" });
    expect(summaryHeadingFor(map, "en")).toBe("In short");
    expect(summaryHeadingFor(map, "en-GB")).toBe("In short");
    expect(summaryHeadingFor(map, "pt-BR")).toBe("Resumindo");
    expect(summaryHeadingFor(map, "pt-PT")).toBe("Em síntese");
    expect(summaryHeadingFor(map, "ja")).toBeNull();
    expect(summaryHeadingFor("At a glance", "ja")).toBe("At a glance");
    expect(summaryHeadingFor(null, "en")).toBeNull();
    expect(summaryHeadingFor(undefined, "en")).toBeNull();
  });

  it("parses coverFocus from frontmatter, dropping anything unsafe", () => {
    const raw = { title: "T", status: "published", publishAt: "2026-11-01T09:00:00Z", author: "A", authorSlug: "a" };
    expect(parseFrontmatter({ ...raw, coverFocus: "50% 30%" }, "x").coverFocus).toBe("50% 30%");
    expect(parseFrontmatter(raw, "x").coverFocus).toBeNull();
    for (const ok of ["0% 100%", "center top", "top", "LEFT  bottom"]) expect(parseCoverFocus(ok), ok).not.toBeNull();
    expect(parseCoverFocus("LEFT  bottom")).toBe("left bottom");
    for (const bad of ["101% 0%", "50%", "50% 30%;color:red", "url(x)", "center top left", "", 50, null]) {
      expect(parseCoverFocus(bad), String(bad)).toBeNull();
    }
  });
});

describe("v0.10.0 byte-compatibility", () => {
  // The same inputs as the v0.6.1 fixture, with every v0.10.0 key at its
  // explicit default: identical stylesheet (minus the one wrap rule) + markup.
  const posts = SAMPLE_POSTS as unknown as Post[];
  const sampleSite = parseSiteConfig(SAMPLE_SITE);
  for (const [name, raw] of Object.entries(SAMPLE_THEMES_061)) {
    it(`${name} theme, v0.10.0 keys at explicit defaults: unchanged`, () => {
      const theme = parseTheme({ ...raw, ...DEFAULTS_0100 });
      const p = theme.class_prefix;
      expect(withoutRelatedPostsCss(withoutWrapRule(themeCss(theme)))).toBe(FIXTURE_061[`${name}:themeCss`]);
      for (const page of [1, 2]) {
        expect(html(createElement(PostIndex, { posts, site: sampleSite, theme, page, totalPages: 2, classPrefix: p }))).toBe(
          FIXTURE_061[`${name}:index${page}`],
        );
      }
      expect(html(createElement(PostList, { posts, site: sampleSite, theme, classPrefix: p }))).toBe(FIXTURE_061[`${name}:list`]);
      for (const post of posts) {
        expect(html(createElement(PostArticle, { post, site: sampleSite, theme, classPrefix: p }))).toBe(
          FIXTURE_061[`${name}:article:${post.slug}`],
        );
      }
      expect(
        html(createElement(AuthorProfile, { author: sampleSite.authors[0]!, posts, site: sampleSite, theme, classPrefix: p })),
      ).toBe(FIXTURE_061[`${name}:author`]);
    });
  }

  it("the default keys add no variant CSS", () => {
    expect(styleVariantCss(parseTheme(BASE))).toEqual([]);
    expect(styleVariantCss(parseTheme({ ...BASE, ...DEFAULTS_0100 }))).toEqual([]);
    expect(css(DEFAULTS_0100)).not.toContain("(v0.10.0)");
  });
});

describe("v0.10.0 long-word wrap (always on)", () => {
  it("every stylesheet carries the wrap rule on the post article, prefixed with the site's classes", () => {
    expect(css({})).toContain("\narticle.post{overflow-wrap:break-word}\n");
    expect(css({ class_prefix: "ex" })).toContain("\narticle.ex-post{overflow-wrap:break-word}\n");
  });

  it("does not let wrapping reach preformatted code (it keeps its own scroll)", () => {
    expect(css({})).toContain(".post-body pre{background:var(--panel);padding:14px;border-radius:6px;overflow-x:auto}");
  });
});

describe("v0.10.0 variant CSS", () => {
  it("summary styles restyle only the summary block, from tokens", () => {
    expect(css({ summary_style: "left_rule" })).toContain(
      ".post-body .key-takeaways{background:none;border:0;border-inline-start:3px solid var(--accent);border-radius:0;padding:2px 0;padding-inline:18px 0}",
    );
    expect(css({ summary_style: "tinted" })).toContain(".post-body .key-takeaways{background:var(--panel);border-color:transparent}");
    expect(css({ summary_style: "plain" })).toContain(
      ".post-body .key-takeaways{background:none;border:0;border-radius:0;padding:0}",
    );
  });

  it("emits the summary label rule only when a label is set", () => {
    expect(css({})).not.toContain("key-takeaways-heading");
    expect(css({ summary_heading: "In short" })).toContain(".post-body .key-takeaways-heading{margin:12px 0 4px;");
    expect(css({ summary_heading: "In short", summary_style: "plain" })).toContain(
      ".post-body .key-takeaways-heading{margin:0 0 4px;",
    );
  });

  it("author box and FAQ styles", () => {
    const card = css({ author_box_style: "card" });
    expect(card).toContain("/* author box: card (v0.10.0) */");
    expect(card).toContain("background:var(--panel);border:1px solid var(--line);border-radius:var(--radius)");
    const inline = css({ author_box_style: "inline" });
    expect(inline).toContain(".post-body .author-box p{display:inline;margin:0}");
    expect(css({ faq_style: "cards" })).toContain(
      ".post-faq dl>div{padding:14px 18px;border:1px solid var(--line);border-radius:var(--radius);background:var(--panel)}",
    );
  });

  it("each index preview emits its own block plus the visually-hidden helper", () => {
    const fade = css({ index_preview: "fade_image" });
    expect(fade).toContain("/* index preview: fade_image (v0.10.0) */");
    expect(fade).toContain("mask-image:linear-gradient(to bottom,#000 0%,#000 55%,transparent 92%)");
    expect(fade).toContain(".post-previews-fade .post-preview-has-image .post-preview-text{position:relative;margin-top:-4%}");
    expect(fade).toContain(".visually-hidden{position:absolute;");
    expect(css({ index_preview: "full_image" })).toContain(".post-previews-full .post-preview-image{aspect-ratio:16/9;");
    const thumb = css({ index_preview: "thumb_left" });
    expect(thumb).toContain("grid-template-columns:88px minmax(0,1fr)");
    expect(thumb).toContain(".post-previews-thumb .post-preview-image{aspect-ratio:1/1;");
    // The visually-hidden helper is emitted once even when both keys need it.
    expect(count(css({ index_preview: "fade_image", index_intro: "none" }), ".visually-hidden{")).toBe(1);
    expect(css({ index_intro: "none" })).toContain(".visually-hidden{");
  });

  it("read-more styles", () => {
    expect(css({ index_preview: "fade_image" })).toContain(".read-more{display:inline-flex;align-items:center;min-height:44px;font-weight:600}");
    const pill = css({ index_preview: "fade_image", index_read_more_style: "pill" });
    expect(pill).toContain("border:1px solid currentColor;border-radius:30px;color:var(--link,var(--muted))");
    const caps = css({ index_preview: "fade_image", index_read_more_style: "caps" });
    expect(caps).toContain("text-transform:uppercase;text-decoration:underline");
    // Without a preview list there is no read-more link, so no rule.
    expect(css({ index_read_more_style: "pill" })).not.toContain(".read-more");
  });

  it("no variant animates and no variant hard-codes a colour (tokens only)", () => {
    const all = styleVariantCss(
      parseTheme({
        ...BASE,
        summary_style: "left_rule",
        summary_heading: "In short",
        author_box_style: "card",
        faq_style: "cards",
        index_preview: "fade_image",
        index_intro: "none",
        index_read_more_style: "pill",
      }),
    ).join("\n");
    expect(all).not.toMatch(/transition|animation/);
    // The only literal colour is the mask's opaque stop (alpha only, never painted).
    expect(all.replace(/#000 /g, "")).not.toMatch(/#[0-9a-f]{3,6}\b/i);
  });

  it("prefixes every variant selector with the site's class prefix", () => {
    const out = css({ class_prefix: "ex", index_preview: "thumb_left", faq_style: "cards", index_intro: "none" });
    expect(out).toContain(".ex-post-list.ex-post-previews-thumb>li.ex-post-preview-has-image{display:grid;");
    expect(out).toContain(".ex-post-faq dl>div{");
    expect(out).toContain(".ex-visually-hidden{");
  });
});

describe("v0.10.0 summary label markup", () => {
  it("adds no markup when unset (the article is unchanged)", () => {
    const p = post("a");
    expect(article(p, { summary_style: "plain" })).toBe(article(p));
    expect(article(p)).not.toContain("key-takeaways-heading");
  });

  it("puts an escaped paragraph label at the top of the first summary block only", () => {
    const body = SUMMARY_BODY + '<section class="key-takeaways"><p>Second.</p></section>';
    const out = article(post("a", {}, body), { summary_heading: "Q & A <b>" });
    expect(out).toContain('<section class="key-takeaways"><p class="key-takeaways-heading">Q &amp; A &lt;b&gt;</p><p>The short answer.</p>');
    expect(count(out, "key-takeaways-heading")).toBe(1);
  });

  it("leaves the heading outline unchanged (the label is not a heading element)", () => {
    const plain = article(post("a"));
    const labelled = article(post("a"), { summary_heading: "In short" });
    const headings = (s: string) => s.match(/<h[1-6]\b[^>]*>/g);
    expect(headings(labelled)).toEqual(headings(plain));
  });

  it("follows the post's language with a language map", () => {
    const theme = { summary_heading: { en: "In short", ja: "要点" } };
    expect(article(post("a"), theme)).toContain(">In short</p>");
    expect(article(post("a", { lang: "ja" }), theme)).toContain(">要点</p>");
    expect(article(post("a", { lang: "fr" }), theme)).not.toContain("key-takeaways-heading");
  });

  it("is a no-op on a body without a summary block", () => {
    expect(withSummaryHeading("<p>Hi</p>", "In short")).toBe("<p>Hi</p>");
    expect(withSummaryHeading(SUMMARY_BODY, "  ")).toBe(SUMMARY_BODY);
    expect(withSummaryHeading(SUMMARY_BODY, null)).toBe(SUMMARY_BODY);
  });
});

describe("v0.10.0 shared markup across styles", () => {
  it("author box and FAQ styles change CSS only, never the article or FAQ markup", () => {
    const p = post("a", { faq: [{ question: "Q?", answer: "A." }] });
    const base = article(p);
    for (const author_box_style of AUTHOR_BOX_STYLES) {
      for (const faq_style of FAQ_STYLES) {
        for (const summary_style of SUMMARY_STYLES) {
          expect(article(p, { author_box_style, faq_style, summary_style })).toBe(base);
        }
      }
    }
    const items = [{ question: "Q?", answer: "A." }];
    expect(html(createElement(FaqBlock, { items }))).toContain('<section class="post-faq" aria-label="Frequently asked questions"><h2>');
  });
});

describe("postPreviewImage", () => {
  it("prefers the frontmatter cover image", () => {
    const p = post("a", { coverImage: "/images/cover.jpg", coverImageAlt: "Cover", coverFocus: "50% 20%" }, figureBody("a"));
    expect(postPreviewImage(p)).toEqual({ src: "/images/cover.jpg", alt: "Cover", width: 1600, height: 900, focus: "50% 20%" });
  });

  it("falls back to the first figure image in the post's own folder, with its size and decoded alt", () => {
    expect(postPreviewImage(post("a", {}, figureBody("a")))).toEqual({
      src: "/images/posts/a/hero.jpg",
      alt: "A lake & a mountain",
      width: 2000,
      height: 1333,
      focus: null,
    });
    expect(postPreviewImage(post("a", {}, figureBody("a", "hero.png", "")))?.width).toBe(1600);
  });

  it("ignores images outside the post's folder, remote images and traversal", () => {
    const foreign =
      '<figure><img src="https://cdn.example.com/x.jpg" alt=""></figure>' +
      '<figure><img src="/images/posts/b/x.jpg" alt=""></figure>' +
      '<figure><img src="/images/posts/a/../b/x.jpg" alt=""></figure>' +
      '<p><img src="/images/posts/a/inline.jpg" alt=""></p>';
    expect(postPreviewImage(post("a", {}, foreign))).toBeNull();
    expect(postPreviewImage(post("a", {}, foreign + figureBody("a", "late.jpg")))?.src).toBe("/images/posts/a/late.jpg");
  });

  it("reads a standalone markdown image, whichever image comes first wins", () => {
    const md = "Intro.\n\n![The shop](/images/posts/a/shop.jpg \"Caption\")\n\nMore.";
    expect(postPreviewImage(post("a", { bodyFormat: "markdown" }, md))).toMatchObject({ src: "/images/posts/a/shop.jpg", alt: "The shop" });
    expect(postPreviewImage(post("a", {}, `${figureBody("a")}\n${md}`))?.src).toBe("/images/posts/a/hero.jpg");
  });

  it("returns null for a post with no image", () => {
    expect(postPreviewImage(post("a"))).toBeNull();
  });
});

describe("v0.10.0 index preview markup", () => {
  const withImage = post("lake", {}, figureBody("lake"));
  const withCover = post("shop", { coverImage: "/images/shop.jpg", coverImageAlt: "Shop", coverFocus: "50% 30%" });
  const noImage = post("plain");
  const posts = [withImage, withCover, noImage];

  it("renders the plain list when the key is absent or none", () => {
    expect(index({}, posts)).toBe(index({ index_preview: "none" }, posts));
    expect(index({}, posts)).not.toContain("post-preview");
  });

  it("renders one preview per post with the mode's class", () => {
    for (const [mode, cls] of [
      ["full_image", "post-previews-full"],
      ["fade_image", "post-previews-fade"],
      ["thumb_left", "post-previews-thumb"],
    ] as const) {
      const out = index({ index_preview: mode }, posts);
      expect(out).toContain(`<ul class="post-list post-previews ${cls}">`);
      expect(count(out, /<li class="post-preview[ "]/g)).toBe(3);
    }
  });

  it("the image link is pointer-only and the read-more link is named by the title", () => {
    const out = index({ index_preview: "fade_image" }, posts);
    expect(out).toContain(
      '<a class="post-preview-media" href="/posts/lake" tabindex="-1" aria-hidden="true"><img class="post-preview-image" src="/images/posts/lake/hero.jpg" alt="" width="2000" height="1333" loading="eager" decoding="async"/></a>',
    );
    expect(out).toContain('<a class="read-more read-more-text" href="/posts/lake">Read more<span class="visually-hidden">: Post lake</span></a>');
    // Only the first image is eager; the cover image carries its crop point.
    expect(count(out, 'loading="eager"')).toBe(1);
    expect(out).toContain('src="/images/shop.jpg" alt="" width="1600" height="900" loading="lazy" decoding="async" style="object-position:50% 30%"');
  });

  it("a post without an image falls back to the text block alone", () => {
    const out = index({ index_preview: "fade_image" }, posts);
    expect(out).toContain('<li class="post-preview"><div class="post-preview-text"><h2><a href="/posts/plain">Post plain</a></h2>');
    expect(count(out, "post-preview-has-image")).toBe(2);
    expect(count(out, "<img")).toBe(2);
  });

  it("keeps the shared text block: title link, byline, excerpt", () => {
    const out = index({ index_preview: "full_image", date_format: "long" }, [withImage]);
    expect(out).toContain('<p class="post-meta"><time dateTime="2026-11-01T09:00:00Z">November 1, 2026</time> · <a href="/authors/jane-doe">Jane Doe</a></p>');
    expect(out).toContain('<p class="excerpt">A short description.</p>');
  });

  it("localizes the read-more label and honours the override and style", () => {
    expect(defaultReadMoreLabel("ja")).toBe("続きを読む");
    expect(defaultReadMoreLabel("es-MX")).toBe("Leer más");
    expect(defaultReadMoreLabel("it")).toBe("Read more");
    expect(index({ index_preview: "fade_image" }, [post("x", { lang: "ja" })])).toContain(">続きを読む<span");
    const custom = index({ index_preview: "fade_image", index_read_more_label: "Continue", index_read_more_style: "pill" }, [withImage]);
    expect(custom).toContain('<a class="read-more read-more-pill" href="/posts/lake">Continue<span');
  });

  it("applies the class prefix to every preview class", () => {
    const out = index({ index_preview: "thumb_left" }, [withImage], 1, "ex");
    expect(out).toContain('<ul class="ex-post-list ex-post-previews ex-post-previews-thumb">');
    expect(out).toContain('class="ex-post-preview ex-post-preview-has-image"');
    expect(out).toContain('class="ex-read-more ex-read-more-text"');
    expect(out).toContain('class="ex-visually-hidden"');
  });

  it("keeps the hero and the index label above a preview list", () => {
    const out = index({ index_preview: "fade_image", index_label: "Latest", hero: { title: "Welcome" } }, [withImage]);
    expect(out.indexOf("index-hero")).toBeLessThan(out.indexOf("index-label"));
    expect(out.indexOf("index-label")).toBeLessThan(out.indexOf("post-previews"));
  });
});

describe("v0.10.0 index intro", () => {
  const posts = [post("a")];

  it("none: one visually hidden <h1>, no rule and no hero", () => {
    const out = index({ index_intro: "none", hero: { title: "Welcome", subtitle: "Hi" } }, posts);
    expect(out.startsWith('<h1 class="visually-hidden">Example Blog</h1>')).toBe(true);
    expect(count(out, "<h1")).toBe(1);
    expect(out).not.toContain("accent-rule");
    expect(out).not.toContain("index-hero");
    expect(index({ index_intro: "none" }, posts, 2)).toContain('<h1 class="visually-hidden">Example Blog — page 2</h1>');
  });

  it("heading_and_description keeps today's heading (and the hero when set)", () => {
    expect(index({ index_intro: "heading_and_description" }, posts)).toBe(index({}, posts));
    expect(index({ hero: { title: "Welcome" } }, posts)).toContain('<h1 id="index-hero-title">Welcome</h1>');
  });

  it("every intro x preview combination renders exactly one <h1>", () => {
    for (const index_intro of INDEX_INTROS) {
      for (const index_preview of INDEX_PREVIEWS) {
        for (const hero of [undefined, { title: "Welcome" }]) {
          for (const page of [1, 2]) {
            const out = index({ index_intro, index_preview, ...(hero ? { hero } : {}) }, [post("a", {}, figureBody("a"))], page);
            expect(count(out, "<h1"), `${index_intro}/${index_preview}/${hero ? "hero" : "-"}/${page}`).toBe(1);
          }
        }
      }
    }
  });
});
