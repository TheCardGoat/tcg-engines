import { z } from "zod";
import type { FleshAndBloodSetDefinition } from "@tcg/flesh-and-blood-types/catalog";
import { cardVaultBase, type VaultRequest } from "./card-vault.ts";
import { reviewedProducts } from "./release-eligibility.ts";

const product = z.object({
  slug: z.string().regex(/^[a-z0-9][a-z0-9-]*$/),
  release_date: z.iso.date(),
});
const page = z.object({
  count: z.number().int().positive(),
  next: z.string().nullable(),
  results: z.array(product.extend({ products: z.array(product).min(1) })).min(1),
});
const endpoint = new URL("product-groups-products/", cardVaultBase);

// The endpoint includes every language. Only a reviewed English product
// can confirm a set date. Never follow an arbitrary pagination link.
export async function auditReleaseCalendar(
  sets: readonly FleshAndBloodSetDefinition[],
  request: VaultRequest,
) {
  const groups = new Set<string>();
  const products = new Map<string, string>();
  const reviewed = new Set(reviewedProducts.map((p) => p.slug));
  const pending: string[] = [];
  let expected: number | undefined;
  for (let index = 1; ; index++) {
    if (index > 100) throw new Error("Too many Card Vault product pages");
    const url = new URL(endpoint);
    if (index > 1) url.searchParams.set("page", String(index));
    const { count, next, results } = page.parse(await request(url));
    expected ??= count;
    if (count !== expected) throw new Error("Card Vault product count changed during import");
    for (const group of results) {
      if (groups.has(group.slug)) throw new Error("Duplicate product group " + group.slug);
      groups.add(group.slug);
      for (const p of group.products) {
        if (products.has(p.slug)) throw new Error("Duplicate product " + p.slug);
        products.set(p.slug, p.release_date);
        if (reviewed.has(p.slug) && p.release_date !== group.release_date)
          pending.push("group/" + p.slug + "/" + group.release_date);
      }
      if (
        !group.products.some((p) => reviewed.has(p.slug)) &&
        (group.release_date >= "2026-01-01" ||
          group.products.some((p) => p.release_date >= "2026-01-01"))
      )
        pending.push("new/" + group.slug + "/" + group.release_date);
    }
    if (next === null) break;
    if (next !== endpoint.href + "?page=" + (index + 1) || groups.size >= count)
      throw new Error("Invalid Card Vault next page");
  }
  if (groups.size !== expected) throw new Error("Incomplete Card Vault product groups");
  const catalog = new Map(sets.map((s) => [s.id, s.releaseDate?.slice(0, 10)]));
  for (const { slug, code, day } of reviewedProducts) {
    const found = products.get(slug);
    if (!found) pending.push("missing/" + slug);
    else if (found !== day) pending.push("date/" + slug + "/" + found);
    if (code && catalog.get(code) !== day)
      pending.push("catalog/" + code + "/" + (catalog.get(code) ?? "missing"));
  }
  return { checked: groups.size, reviewed: reviewed.size, pending: pending.sort() };
}
