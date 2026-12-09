// v0.11.0: the "Related posts" section. Logic only — which posts a parent and
// a child list (live, same blog, same language, newest first, capped), the
// business-page parent, no section when nothing is related, the frontmatter
// validation of the parent keys, the `related_posts` theme switch and its
// stylesheet block, and the section's accessible structure.

import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { PostArticle } from "../src/components/posts";
import { parseFrontmatter } from "../src/content/frontmatter";
import { defaultRelatedHeading } from "../src/content/languages";
import { relatedPosts, RELATED_CHILDREN_MAX, RELATED_SIBLINGS_MAX } from "../src/content/related";
import type { Post, PostFrontmatter } from "../src/content/types";
import { parseSiteConfig } from "../src/site/schema";
import { RELATED_POSTS_CSS, themeCss } from "../src/theme/css";
import { parseTheme } from "../src/theme/schema";

const BASE = { brand_name: "Example Blog", layout_variant: "journal" };
const site = parseSiteConfig({
  site_name: "Example Blog",
  canonical_hostname: "blog.example.com",
  language: "en",
  authors: [{ slug: "jane-doe", name: "Jane Doe", title: "Editor", bio: "", expertise: [] }],
});

let day = 0;
const post = (slug: string, over: Partial<PostFrontmatter> = {}): Post => {
  day += 1;
  return {
    slug,
    frontmatter: {
      title: `Title of ${slug}`,
      description: null,
      status: "published",
      // One hour apart per post: later posts are newer.
      publishAt: new Date(Date.parse("2026-10-01T00:00:00Z") + day * 3_600_000).toISOString(),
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
    html: "<p>Body.</p>",
  };
};

const hrefs = (p: Post, all: Post[]) => relatedPosts(p, all, "en").map((link) => link.href);

describe("relatedPosts: a parent lists its children", () => {
  it("lists its live children, newest first", () => {
    const parent = post("hotel-guide");
    const older = post("onsen-hotels", { parent: "hotel-guide" });
    const newer = post("view-hotels", { parent: "hotel-guide" });
    const unrelated = post("train-tips");

    expect(hrefs(parent, [parent, older, newer, unrelated])).toEqual(["/posts/view-hotels", "/posts/onsen-hotels"]);
  });

  it(`stops at ${RELATED_CHILDREN_MAX} children`, () => {
    const parent = post("hotel-guide");
    const children = Array.from({ length: 7 }, (_, i) => post(`child-${i}`, { parent: "hotel-guide" }));

    expect(hrefs(parent, [parent, ...children])).toHaveLength(RELATED_CHILDREN_MAX);
  });

  it("leaves out a child that is not published (scheduled or draft status)", () => {
    const parent = post("hotel-guide");
    const scheduled = post("onsen-hotels", { parent: "hotel-guide", status: "scheduled" });
    const draft = post("view-hotels", { parent: "hotel-guide", status: "draft" as PostFrontmatter["status"] });

    expect(hrefs(parent, [parent, scheduled, draft])).toEqual([]);
  });

  it("only lists children in the parent's language", () => {
    const parent = post("hotel-guide");
    const spanish = post("hoteles-onsen", { parent: "hotel-guide", lang: "es" });

    expect(hrefs(parent, [parent, spanish])).toEqual([]);
  });
});

describe("relatedPosts: a child lists its parent, then siblings", () => {
  it("puts the live parent first, then up to the sibling cap, newest first, never itself", () => {
    const parent = post("hotel-guide");
    const self = post("onsen-hotels", { parent: "hotel-guide" });
    const siblings = Array.from({ length: 5 }, (_, i) => post(`sibling-${i}`, { parent: "hotel-guide" }));

    const list = hrefs(self, [parent, self, ...siblings]);

    expect(list[0]).toBe("/posts/hotel-guide");
    expect(list.slice(1)).toEqual(["/posts/sibling-4", "/posts/sibling-3", "/posts/sibling-2"]);
    expect(list).toHaveLength(1 + RELATED_SIBLINGS_MAX);
  });

  it("shows siblings without the parent while the parent is not live", () => {
    const parent = post("hotel-guide", { status: "scheduled" });
    const self = post("onsen-hotels", { parent: "hotel-guide" });
    const sibling = post("view-hotels", { parent: "hotel-guide" });

    expect(hrefs(self, [parent, self, sibling])).toEqual(["/posts/view-hotels"]);
  });

  it("never links a post outside the posts it is given (another blog's post is not here)", () => {
    const self = post("onsen-hotels", { parent: "a-post-on-another-blog" });

    expect(hrefs(self, [self])).toEqual([]);
  });

  it("matches a parent written in another language to its translation in the child's language", () => {
    const parentEn = post("hotel-guide");
    const parentEs = post("guia-hoteles", { lang: "es", translationOf: "hotel-guide" });
    const child = post("hoteles-onsen", { lang: "es", parent: "hotel-guide" });

    expect(hrefs(child, [parentEn, parentEs, child])).toEqual(["/es/posts/guia-hoteles"]);
  });

  it("links the business's own page first when that is the parent, then the page's other children", () => {
    const self = post("onsen-hotels", { parentUrl: "https://www.example-hotel.com/stay", parentTitle: "Stay with us" });
    const sibling = post("view-hotels", { parentUrl: "https://www.example-hotel.com/stay/", parentTitle: "Stay" });

    const links = relatedPosts(self, [self, sibling], "en");

    expect(links[0]).toEqual({
      title: "Stay with us",
      href: "https://www.example-hotel.com/stay",
      publishAt: null,
      lang: "en",
    });
    expect(links.map((link) => link.href).slice(1)).toEqual(["/posts/view-hotels"]);
  });
});

describe("relatedPosts: nothing related", () => {
  it("is empty for a post with no parent and no children (never filled with other posts)", () => {
    const lonely = post("train-tips");

    expect(relatedPosts(lonely, [lonely, post("hotel-guide"), post("food-guide")], "en")).toEqual([]);
  });
});

describe("parent frontmatter", () => {
  const raw = { title: "T", status: "published", publishAt: "2026-11-01T00:00:00Z", author: "A", authorSlug: "a" };

  it("reads parent, or parentUrl + parentTitle, and adds no key to a post without them", () => {
    expect(parseFrontmatter({ ...raw, parent: "hotel-guide" }, "x").parent).toBe("hotel-guide");
    expect(parseFrontmatter({ ...raw, parentUrl: "https://example.com/p", parentTitle: "P" }, "x")).toMatchObject({
      parentUrl: "https://example.com/p",
      parentTitle: "P",
    });
    expect(Object.keys(parseFrontmatter(raw, "x"))).not.toContain("parent");
  });

  it.each([
    [{ parent: "a", parentUrl: "https://example.com/p", parentTitle: "P" }, /both parent and parentUrl/],
    [{ parent: "Not A Slug" }, /not a post slug/],
    [{ parentUrl: "javascript:alert(1)", parentTitle: "P" }, /absolute http\(s\) URL/],
    [{ parentUrl: "/relative", parentTitle: "P" }, /absolute http\(s\) URL/],
    [{ parentUrl: "https://example.com/p" }, /without parentTitle/],
  ])("fails the build on a malformed reference %#", (over, message) => {
    expect(() => parseFrontmatter({ ...raw, ...over }, "x")).toThrow(message);
  });
});

describe("the section on the post page", () => {
  const parent = post("hotel-guide");
  const child = post("onsen-hotels", { parent: "hotel-guide" });
  const render = (p: Post, theme: Record<string, unknown> = {}, classPrefix = "") =>
    renderToStaticMarkup(
      createElement(PostArticle, {
        post: p,
        site,
        theme: parseTheme({ ...BASE, ...theme }),
        related: relatedPosts(p, [parent, child], "en"),
        classPrefix,
      }),
    );

  it("renders a labelled nav with a heading and a list of title links with dates, after the body", () => {
    const html = render(parent);

    expect(html).toContain('<nav class="related-posts" aria-labelledby="related-posts-heading">');
    expect(html).toContain('<h2 id="related-posts-heading">Related posts</h2>');
    expect(html).toContain('<a class="related-posts-link" href="/posts/onsen-hotels">Title of onsen-hotels</a>');
    expect(html).toMatch(/<time dateTime="2026-10-\d\dT\d\d:00:00\.000Z">/);
    expect(html.indexOf("<p>Body.</p>")).toBeLessThan(html.indexOf("related-posts"));
  });

  it("renders nothing when the theme turns it off, or when there are no related links", () => {
    expect(render(parent, { related_posts: "off" })).not.toContain("related-posts");
    expect(renderToStaticMarkup(createElement(PostArticle, { post: parent, site }))).not.toContain("related-posts");
  });

  it("namespaces the classes with the class prefix", () => {
    expect(render(child, {}, "exr")).toContain('class="exr-related-posts"');
  });

  it("localizes the heading by the post language", () => {
    expect(defaultRelatedHeading("es")).toBe("Artículos relacionados");
    expect(defaultRelatedHeading("ja")).toBe("関連記事");
    expect(defaultRelatedHeading("pt-BR")).toBe("Artigos relacionados");
    expect(defaultRelatedHeading("xx")).toBe("Related posts");
  });
});

describe("related_posts theme key + stylesheet", () => {
  it("defaults to on, accepts off, and drops anything else back to on", () => {
    expect(parseTheme(BASE).related_posts).toBe("on");
    expect(parseTheme({ ...BASE, related_posts: "off" }).related_posts).toBe("off");
    expect(parseTheme({ ...BASE, related_posts: "maybe" }).related_posts).toBe("on");
  });

  it("emits the section's block once when on and not at all when off", () => {
    const on = themeCss(parseTheme(BASE));
    expect(on.split(RELATED_POSTS_CSS).length - 1).toBe(1);
    expect(themeCss(parseTheme({ ...BASE, related_posts: "off" }))).not.toContain("related-posts");
  });

  it("styles only from theme tokens (no raw colours)", () => {
    expect(RELATED_POSTS_CSS).not.toMatch(/#[0-9a-f]{3,6}\b/i);
    expect(RELATED_POSTS_CSS).toContain("var(--line)");
  });
});
