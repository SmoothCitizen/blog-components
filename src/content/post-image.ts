// A post's preview image for the index (v0.10.0 `index_preview`), found at
// build time from the post itself — no extra frontmatter is required.
//
// The image is the frontmatter `coverImage` when one is set; otherwise it is the
// first figure image in the body that lives under the post's own image folder
// (`/images/posts/<slug>/…`), which is where a generated post keeps the header
// image near its top. An HTML `<figure><img …>` and a standalone markdown
// `![alt](src)` both count. No such image -> null, and the preview renders
// without an image block (never an empty box).

import type { Post } from "./types";

export interface PostPreviewImage {
  src: string;
  alt: string;
  // Intrinsic size for the `width`/`height` attributes, which reserve the box
  // before the image loads (no layout shift). The CSS crops to a fixed aspect
  // ratio, so a missing size falls back to 16:9.
  width: number;
  height: number;
  // A validated CSS `object-position` (frontmatter `coverFocus`), or null.
  focus: string | null;
}

export const PREVIEW_FALLBACK_WIDTH = 1600;
export const PREVIEW_FALLBACK_HEIGHT = 900;

// Bounded, non-greedy matches over our own sanitized body HTML.
const FIGURE_IMG_RE = /<figure\b[^>]*>\s*(?:<a\b[^>]*>\s*)?<img\b([^>]*)>/gi;
const MARKDOWN_IMG_RE = /^!\[([^\]]*)\]\(([^)\s]+)(?:\s+"[^"]*")?\)\s*$/gm;

const ENTITIES: Readonly<Record<string, string>> = {
  "&amp;": "&",
  "&quot;": '"',
  "&#39;": "'",
  "&#x27;": "'",
  "&apos;": "'",
  "&lt;": "<",
  "&gt;": ">",
};

function decodeEntities(value: string): string {
  return value.replace(/&(?:amp|quot|#39|#x27|apos|lt|gt);/g, (entity) => ENTITIES[entity] ?? entity);
}

function attribute(attrs: string, name: string): string | null {
  const match = new RegExp(`\\s${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)')`, "i").exec(attrs);
  if (!match) return null;
  return decodeEntities(match[1] ?? match[2] ?? "");
}

function dimension(attrs: string, name: string): number | null {
  const raw = attribute(attrs, name);
  const value = raw ? Number(raw) : NaN;
  return Number.isInteger(value) && value > 0 ? value : null;
}

// Only a site-relative path inside the post's own image folder counts, so a
// remote or unrelated image in the body never becomes the preview art.
export function isOwnPostImage(src: string, slug: string): boolean {
  return src.startsWith(`/images/posts/${slug}/`) && !src.includes("..") && !/[\s"'<>\\]/.test(src);
}

function firstBodyImage(post: Pick<Post, "slug" | "html">): Omit<PostPreviewImage, "focus"> | null {
  let found: { at: number; image: Omit<PostPreviewImage, "focus"> } | null = null;
  for (const match of post.html.matchAll(FIGURE_IMG_RE)) {
    const attrs = match[1] ?? "";
    const src = attribute(attrs, "src");
    if (!src || !isOwnPostImage(src, post.slug)) continue;
    found = {
      at: match.index ?? 0,
      image: {
        src,
        alt: attribute(attrs, "alt") ?? "",
        width: dimension(attrs, "width") ?? PREVIEW_FALLBACK_WIDTH,
        height: dimension(attrs, "height") ?? PREVIEW_FALLBACK_HEIGHT,
      },
    };
    break;
  }
  for (const match of post.html.matchAll(MARKDOWN_IMG_RE)) {
    const src = match[2] ?? "";
    if (!isOwnPostImage(src, post.slug)) continue;
    if (!found || (match.index ?? 0) < found.at) {
      found = {
        at: match.index ?? 0,
        image: { src, alt: match[1] ?? "", width: PREVIEW_FALLBACK_WIDTH, height: PREVIEW_FALLBACK_HEIGHT },
      };
    }
    break;
  }
  return found?.image ?? null;
}

export function postPreviewImage(post: Pick<Post, "slug" | "html" | "frontmatter">): PostPreviewImage | null {
  const fm = post.frontmatter;
  const focus = parseCoverFocus(fm.coverFocus);
  if (fm.coverImage) {
    return {
      src: fm.coverImage,
      alt: fm.coverImageAlt ?? "",
      width: PREVIEW_FALLBACK_WIDTH,
      height: PREVIEW_FALLBACK_HEIGHT,
      focus,
    };
  }
  const inBody = firstBodyImage(post);
  return inBody ? { ...inBody, focus } : null;
}

// `coverFocus` (v0.10.0): where the preview crop is centred. Accepts two
// percentages ("50% 30%", each 0-100) or one or two position keywords
// ("top", "center bottom"). It becomes an inline `object-position`, so
// anything else is dropped (null = centred) rather than escaped. A bad crop
// point is cosmetic, so it never fails the build.
const FOCUS_PERCENT_RE = /^(\d{1,3})% (\d{1,3})%$/;
const FOCUS_KEYWORDS = ["left", "center", "right", "top", "bottom"];

export function parseCoverFocus(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const v = value.trim().toLowerCase().replace(/\s+/g, " ");
  const pct = FOCUS_PERCENT_RE.exec(v);
  if (pct) return Number(pct[1]) <= 100 && Number(pct[2]) <= 100 ? v : null;
  const words = v.split(" ");
  if (words.length < 1 || words.length > 2) return null;
  return words.every((w) => FOCUS_KEYWORDS.includes(w)) ? v : null;
}
