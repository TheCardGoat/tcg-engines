import type { FleshAndBloodCard } from "@tcg/flesh-and-blood-types";

export function normalizedCreatedObjectSlug(value: string): string {
  return value
    .replace(/^token:/i, "")
    .trim()
    .normalize("NFKD")
    .replace(/\p{M}/gu, "")
    .replace(/\s+/g, "-")
    .toLowerCase();
}

/** Close authored dependencies transitively. Visiting canonical ids also terminates cycles. */
export function closeCreatedObjectDependencies(
  initial: ReadonlyMap<string, FleshAndBloodCard>,
  tokenSlugs: Iterable<string>,
  resolve: (slug: string) => FleshAndBloodCard,
): ReadonlyMap<string, FleshAndBloodCard> {
  const cards = new Map(initial);
  const visited = new Set<string>();
  const pending = new Set(tokenSlugs);
  const collect = (card: FleshAndBloodCard) => {
    if (visited.has(card.canonicalId)) return;
    visited.add(card.canonicalId);
    collectCreatedObjectSlugs(card, pending);
  };
  for (const card of initial.values()) collect(card);
  for (const slug of pending) {
    const card = resolve(slug);
    cards.set(`token:${slug}`, card);
    cards.set(card.canonicalId, card);
    collect(card);
  }
  return cards;
}

/** Collect authored create-object references without interpreting printed text. */
export function collectCreatedObjectSlugs(
  value: unknown,
  found = new Set<string>(),
): ReadonlySet<string> {
  if (Array.isArray(value)) {
    for (const item of value) collectCreatedObjectSlugs(item, found);
    return found;
  }
  if (value === null || typeof value !== "object") return found;

  const record = value as Readonly<Record<string, unknown>>;
  const token = record.token;
  if (typeof token === "string" && token.trim().length > 0) {
    found.add(normalizedCreatedObjectSlug(token));
  }
  if (record.type === "create-card" && typeof record.name === "string" && record.name.trim()) {
    found.add(normalizedCreatedObjectSlug(record.name));
  }
  if (record.type === "choose-and-create-token" && Array.isArray(record.options)) {
    for (const option of record.options) {
      if (typeof option === "string" && option.trim().length > 0) {
        found.add(normalizedCreatedObjectSlug(option));
      }
    }
  }
  for (const nested of Object.values(record)) collectCreatedObjectSlugs(nested, found);
  return found;
}
