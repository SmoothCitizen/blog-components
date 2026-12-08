// v0.10.0 style variants: the CSS for each repeated post piece's chosen look.
// The markup of every piece is shared (see components/posts.tsx); only these
// rules differ per blog. Each block is emitted ONLY when its key is set to a
// non-default value, so a config that sets none adds nothing here.
//
// Every colour is a surface / accent token (`--bg`, `--ink`, `--muted`,
// `--line`, `--panel`, `--accent`, `--link`), so each variant follows a dark
// surface automatically. Nothing animates, every image box has a fixed aspect
// ratio (no layout shift), and nothing needs JavaScript.

import type { ThemeConfig } from "./schema";

type VariantTheme = Partial<
  Pick<
    ThemeConfig,
    | "summary_style"
    | "summary_heading"
    | "author_box_style"
    | "faq_style"
    | "index_preview"
    | "index_intro"
    | "index_read_more_style"
  >
>;

// The classes the preview list and the hidden index heading use. One rule,
// emitted when either needs it.
const VISUALLY_HIDDEN =
  ".visually-hidden{position:absolute;width:1px;height:1px;margin:-1px;padding:0;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap;border:0}";

const FADE_MASK = "linear-gradient(to bottom,#000 0%,#000 55%,transparent 92%)";

export function styleVariantCss(theme: VariantTheme): string[] {
  const parts: string[] = [];
  const summary = summaryCss(theme);
  if (summary) parts.push(summary);
  const author = authorBoxCss(theme);
  if (author) parts.push(author);
  const faq = faqCss(theme);
  if (faq) parts.push(faq);
  const preview = indexPreviewCss(theme);
  if (preview) parts.push(preview);
  const hiddenNeeded = previewOn(theme) || theme.index_intro === "none";
  if (hiddenNeeded) parts.push(`/* visually hidden text (v0.10.0) */\n${VISUALLY_HIDDEN}`);
  return parts;
}

function previewOn(theme: VariantTheme): boolean {
  return theme.index_preview === "full_image" || theme.index_preview === "fade_image" || theme.index_preview === "thumb_left";
}

// The key-takeaways block at the top of a post body. `box` is the base
// stylesheet's rule (accent tint + accent-line border) and adds nothing.
function summaryCss(theme: VariantTheme): string | null {
  const block = ".post-body .key-takeaways";
  const lines: string[] = [];
  const style = theme.summary_style;
  if (style === "left_rule") {
    lines.push(
      `${block}{background:none;border:0;border-inline-start:3px solid var(--accent);border-radius:0;padding:2px 0;padding-inline:18px 0}`,
    );
  } else if (style === "tinted") {
    // The neutral raised panel instead of the accent tint; the border goes
    // transparent (not away) so the box keeps the same size as `box`.
    lines.push(`${block}{background:var(--panel);border-color:transparent}`);
  } else if (style === "plain") {
    lines.push(`${block}{background:none;border:0;border-radius:0;padding:0}`);
  }
  if (theme.summary_heading) {
    const flush = style === "plain" || style === "left_rule";
    lines.push(
      `.post-body .key-takeaways-heading{margin:${flush ? "0 0 4px" : "12px 0 4px"};font-family:var(--font-heading);font-size:14px;font-weight:700;letter-spacing:.06em;text-transform:uppercase;color:var(--ink)}`,
    );
  }
  return lines.length ? `/* summary style (v0.10.0) */\n${lines.join("\n")}` : null;
}

// The author box at the end of a generated post body
// (`aside.author-box > p.author-box-byline + p.author-box-updated`). `plain`
// keeps the body's own paragraphs, unstyled, as before.
function authorBoxCss(theme: VariantTheme): string | null {
  const box = ".post-body .author-box";
  if (theme.author_box_style === "card") {
    return (
      `/* author box: card (v0.10.0) */\n` +
      `${box}{margin:34px 0 0;padding:16px 20px;background:var(--panel);border:1px solid var(--line);border-radius:var(--radius)}\n` +
      `${box} p{margin:0}\n` +
      `${box} p+p{margin-top:4px}\n` +
      `${box} .author-box-name{font-weight:700;color:var(--ink)}\n` +
      `${box} .author-box-updated{color:var(--muted);font-size:14px}`
    );
  }
  if (theme.author_box_style === "inline") {
    return (
      `/* author box: inline (v0.10.0) */\n` +
      `${box}{margin:34px 0 0;padding:14px 0 0;border-top:1px solid var(--line);color:var(--muted);font-size:15px}\n` +
      `${box} p{display:inline;margin:0}\n` +
      `${box} p+p{margin-inline-start:.4em}\n` +
      `${box} .author-box-name{font-weight:700;color:var(--ink)}`
    );
  }
  return null;
}

// The FAQ block (`.post-faq`: the body's own FAQ section and `FaqBlock`).
// `rules` is the base stylesheet's hairline between items.
function faqCss(theme: VariantTheme): string | null {
  if (theme.faq_style !== "cards") return null;
  return (
    `/* FAQ style: cards (v0.10.0) */\n` +
    `.post-faq dl{display:grid;gap:12px}\n` +
    `.post-faq dl>div{padding:14px 18px;border:1px solid var(--line);border-radius:var(--radius);background:var(--panel)}`
  );
}

// The index preview list (components/posts.tsx `PostPreviewList`). The image
// keeps a fixed aspect ratio and is cropped with `object-fit` (its focus point
// comes from the post's `coverFocus`), so nothing moves when it loads.
function indexPreviewCss(theme: VariantTheme): string | null {
  if (!previewOn(theme)) return null;
  const lines = [
    // Reset the `minimal` layout's flex row: a preview is a stacked block.
    `.post-list.post-previews>li{display:block;min-width:0}`,
    `.post-preview-media{display:block}`,
    `.post-preview-image{display:block;width:100%;height:auto;object-fit:cover}`,
  ];
  if (theme.index_preview === "full_image") {
    lines.push(`.post-previews-full .post-preview-image{aspect-ratio:16/9;border-radius:var(--radius);margin:0 0 14px}`);
  } else if (theme.index_preview === "fade_image") {
    // The image dissolves (a mask to transparent) into whatever the page
    // background is, and the text starts inside its faded band.
    lines.push(
      `.post-previews-fade .post-preview-image{aspect-ratio:16/9;border-radius:var(--radius) var(--radius) 0 0;-webkit-mask-image:${FADE_MASK};mask-image:${FADE_MASK}}`,
      `.post-previews-fade .post-preview-has-image .post-preview-text{position:relative;margin-top:-4%}`,
    );
  } else {
    lines.push(
      `.post-list.post-previews-thumb>li.post-preview-has-image{display:grid;grid-template-columns:88px minmax(0,1fr);gap:16px;align-items:start}`,
      `.post-previews-thumb .post-preview-image{aspect-ratio:1/1;border-radius:var(--radius)}`,
      `.post-previews-thumb .post-preview-text h2{margin-top:0}`,
      `@media (min-width:640px){.post-list.post-previews-thumb>li.post-preview-has-image{grid-template-columns:140px minmax(0,1fr);gap:22px}}`,
    );
  }
  lines.push(...readMoreCss(theme));
  return `/* index preview: ${theme.index_preview} (v0.10.0) */\n${lines.join("\n")}`;
}

// The preview's "Read more" link. Every style is a >= 36px tap target with a
// visible focus ring; colours are the link / ink tokens.
function readMoreCss(theme: VariantTheme): string[] {
  const focus = `.read-more:focus-visible{outline:2px solid var(--ink);outline-offset:3px}`;
  if (theme.index_read_more_style === "pill") {
    return [
      `.post-preview-more{margin:18px 0 0}`,
      `.read-more{display:inline-flex;align-items:center;min-height:36px;padding:0 18px;border:1px solid currentColor;border-radius:30px;color:var(--link,var(--muted));font-family:var(--font-heading);font-size:13px;letter-spacing:.06em;text-decoration:none}`,
      `.read-more:hover{color:var(--ink);text-decoration:none}`,
      focus,
    ];
  }
  if (theme.index_read_more_style === "caps") {
    return [
      `.post-preview-more{margin:10px 0 0}`,
      `.read-more{display:inline-flex;align-items:center;min-height:44px;color:var(--ink);font-family:var(--font-body);font-size:13px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;text-decoration:underline;text-decoration-thickness:1px;text-underline-offset:6px}`,
      `.read-more:hover{color:var(--ink);text-decoration:underline;text-decoration-thickness:2px}`,
      focus,
    ];
  }
  return [
    `.post-preview-more{margin:12px 0 0}`,
    `.read-more{display:inline-flex;align-items:center;min-height:44px;font-weight:600}`,
    focus,
  ];
}
