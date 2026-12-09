// v0.11.0 added ONE stylesheet block that is on by default: the "Related
// posts" section (`related_posts: "on"`). The byte-compat fixtures were
// captured before it, so they are compared with that block removed, which also
// proves it is the ONLY stylesheet change for a config that sets no new key.
// It throws unless the block is present exactly once.

import { RELATED_POSTS_CSS } from "../../src/theme/css";
import { prefixStylesheet } from "../../src/theme/classes";

// The class prefix the stylesheet was built with ("" for none), read from the
// block's own first selector when the caller does not pass it.
function detectPrefix(css: string): string {
  const match = css.match(/\.(?:([a-z][a-z0-9-]*)-)?related-posts\{/);
  return match?.[1] ?? "";
}

export function withoutRelatedPostsCss(css: string, classPrefix: string | null = null): string {
  // Optional blocks are joined by one blank line, so the block and the blank
  // line before it go together.
  const block = `\n\n${prefixStylesheet(RELATED_POSTS_CSS, classPrefix ?? detectPrefix(css))}`;
  const hits = css.split(block).length - 1;
  if (hits !== 1) throw new Error(`expected the related-posts block exactly once, found ${hits}`);
  return css.replace(block, "");
}
