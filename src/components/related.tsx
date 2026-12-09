// The "Related posts" section (v0.11.0) at the end of a post page: a labelled
// navigation landmark with one heading and a plain list of title links, each
// with its date (none for the business's own page). No script. The links come
// from `relatedPosts` (content/related.ts) — computed at build time — so this
// component only renders; it never decides what is related.

import type { RelatedLink } from "../content/related";
import { defaultRelatedHeading } from "../content/languages";
import { classer } from "../theme/classes";
import type { ThemeConfig } from "../theme/schema";
import { formatDisplayDate } from "../util";

export const RELATED_POSTS_HEADING_ID = "related-posts-heading";

export function RelatedPosts({
  links,
  lang,
  theme,
  classPrefix = "",
}: {
  links: readonly RelatedLink[];
  // The page (post) language: picks the heading's language.
  lang: string;
  theme?: Partial<ThemeConfig>;
  classPrefix?: string;
}) {
  if (links.length === 0 || theme?.related_posts === "off") return null; // never an empty section
  const c = classer(classPrefix);
  return (
    <nav className={c("related-posts")} aria-labelledby={RELATED_POSTS_HEADING_ID}>
      <h2 id={RELATED_POSTS_HEADING_ID}>{defaultRelatedHeading(lang)}</h2>
      <ul>
        {links.map((link) => (
          <li key={link.href}>
            <a className={c("related-posts-link")} href={link.href}>
              {link.title}
            </a>
            {link.publishAt ? (
              <span className={c("post-meta")}>
                <time dateTime={link.publishAt}>
                  {formatDisplayDate(link.publishAt, theme?.date_format, link.lang, theme?.date_order ?? null)}
                </time>
              </span>
            ) : null}
          </li>
        ))}
      </ul>
    </nav>
  );
}
