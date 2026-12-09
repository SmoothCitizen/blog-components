// The "Related posts" lists (v0.11.0), computed at BUILD time from every post's
// `parent` / `parentUrl` frontmatter — a parent's file never changes when a
// child is added.
//
//   * A CHILD (it carries `parent` or `parentUrl`): its parent first — the live
//     post `parent` names, or the business's own page (`parentUrl` +
//     `parentTitle`) — then up to RELATED_SIBLINGS_MAX live siblings (same
//     parent), newest first.
//   * A PARENT (a live post names it as `parent`): up to RELATED_CHILDREN_MAX
//     live children, newest first.
//   * Anything else: [] — the section is never filled with unrelated posts.
//
// Only posts passed in are ever linked, so a related link never leaves the
// blog (the one exception is a child's `parentUrl`, the business's own page,
// written by the publisher). Pass the blog's LIVE posts (`livePosts`); a post
// whose `status` is not "published" is dropped here too. Every item is in the
// post's own language: a parent written in another language is matched to its
// translation in this one (by `translationOf` family), or left out.

import { familyRootSlug, postLang } from "./languages";
import type { Post } from "./types";
import { postPathFor } from "../seo/urls";

export const RELATED_CHILDREN_MAX = 5;
export const RELATED_SIBLINGS_MAX = 3;

export interface RelatedLink {
  title: string;
  href: string;
  // ISO-8601 publish time of a post; null for the business's own page.
  publishAt: string | null;
  // The linked post's language (the page language for the business's page),
  // used to format the date.
  lang: string;
}

export function relatedPosts(post: Post, posts: readonly Post[], defaultLang: string): RelatedLink[] {
  const lang = postLang(post, defaultLang);
  const sameLang = newestFirst(
    posts.filter((p) => p.frontmatter.status === "published" && postLang(p, defaultLang) === lang),
  );
  const rootOf = familyRootResolver(posts);
  const toLink = (p: Post): RelatedLink => ({
    title: p.frontmatter.title,
    href: postPathFor(p, defaultLang),
    publishAt: p.frontmatter.publishAt,
    lang,
  });
  const fm = post.frontmatter;

  if (fm.parent && fm.parent !== post.slug) {
    const parentRoot = rootOf(fm.parent);
    const parent =
      sameLang.find((p) => p.slug === fm.parent) ?? sameLang.find((p) => familyRootSlug(p) === parentRoot);
    const siblings = sameLang
      .filter((p) => p.slug !== post.slug && p.slug !== parent?.slug)
      .filter((p) => p.frontmatter.parent && rootOf(p.frontmatter.parent) === parentRoot)
      .slice(0, RELATED_SIBLINGS_MAX);
    return [...(parent ? [parent] : []), ...siblings].map(toLink);
  }

  if (fm.parentUrl && fm.parentTitle) {
    const page = sameUrl(fm.parentUrl);
    const siblings = sameLang
      .filter((p) => p.slug !== post.slug && p.frontmatter.parentUrl && sameUrl(p.frontmatter.parentUrl) === page)
      .slice(0, RELATED_SIBLINGS_MAX);
    return [{ title: fm.parentTitle, href: fm.parentUrl, publishAt: null, lang }, ...siblings.map(toLink)];
  }

  const ownRoot = familyRootSlug(post);
  return sameLang
    .filter((p) => p.slug !== post.slug && p.frontmatter.parent && rootOf(p.frontmatter.parent) === ownRoot)
    .slice(0, RELATED_CHILDREN_MAX)
    .map(toLink);
}

function newestFirst(posts: Post[]): Post[] {
  return [...posts].sort((a, b) => Date.parse(b.frontmatter.publishAt) - Date.parse(a.frontmatter.publishAt));
}

// A `parent` slug → the translation-family root of the post it names, so a
// child pointing at any language version of its parent resolves to the same
// family. A slug with no post here is its own root.
function familyRootResolver(posts: readonly Post[]): (slug: string) => string {
  const bySlug = new Map(posts.map((p) => [p.slug, p]));
  return (slug) => {
    const named = bySlug.get(slug);
    return named ? familyRootSlug(named) : slug;
  };
}

// Two references to the same page match regardless of a trailing slash or
// the host's case (the address a reader lands on is the same).
function sameUrl(url: string): string {
  try {
    const u = new URL(url);
    return `${u.protocol}//${u.host.toLowerCase()}${u.pathname.replace(/\/+$/, "")}${u.search}`;
  } catch {
    return url;
  }
}
