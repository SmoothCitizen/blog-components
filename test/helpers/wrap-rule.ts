// v0.10.0 added ONE always-on rule to the base stylesheet: long unbroken words
// and bare URLs in a post wrap instead of pushing a phone page sideways
// (`article.post{overflow-wrap:break-word}`). The byte-compat fixtures were
// captured before it, so they are compared with that one line removed — which
// also proves it is the ONLY stylesheet change for a config that sets no new
// key. It throws unless the rule is present exactly once.

const WRAP_RULE_RE = /\narticle\.(?:[a-z][a-z0-9-]*-)?post\{overflow-wrap:break-word\}/g;

export function withoutWrapRule(css: string): string {
  const hits = css.match(WRAP_RULE_RE) ?? [];
  if (hits.length !== 1) throw new Error(`expected the wrap rule exactly once, found ${hits.length}`);
  return css.replace(WRAP_RULE_RE, "");
}
