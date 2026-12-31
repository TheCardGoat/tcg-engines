import {
  FAB_SILVER_AGE_PRINT_RARITIES,
  type FleshAndBloodLegality,
  type FleshAndBloodPrinting,
} from "../../../packages/types/src/catalog-types.ts";
import type {
  FleshAndBloodCatalog,
  FleshAndBloodSetDefinition,
} from "@tcg/flesh-and-blood-types/catalog";

// TRP 7. Use retail dates, not reveals, prereleases or promotional art.
// Reviewed English product identifiers from Card Vault since January 2026.
// GEM packs use a shared promo set and have no single set release date.
// The Zyggy sales sheet specifies May 29. Keep its June 5 conflict visible.
export const reviewedProducts: readonly { slug: string; day: string; code?: string }[] = [
  { slug: "mastery-pack-brute", day: "2027-04-02", code: "MPB" },
  { slug: "outbreak", day: "2027-02-12", code: "OBK" },
  { slug: "silver-age-alpha-01-first-cogwarden", day: "2027-02-05", code: "SFC" },
  { slug: "armory-deck-min-genius", day: "2027-02-05", code: "AMG" },
  { slug: "silver-age-mortimer-living-virus", day: "2027-02-05", code: "SLV" },
  { slug: "armory-deck-dr-mortimer-blight-of-the-pits", day: "2026-11-14", code: "AMO" },
  { slug: "mastery-pack-assassin", day: "2026-11-14", code: "MPA" },
  { slug: "smash-palace-chorus-of-steel", day: "2026-10-30", code: "SPW" },
  { slug: "gem-pack-6", day: "2026-10-01" },
  { slug: "usurp-the-shadow-throne", day: "2026-09-25", code: "IAR" },
  { slug: "silver-age-viserai-between-worlds", day: "2026-09-18", code: "SBW" },
  { slug: "armory-deck-malice-domina-of-the-dead", day: "2026-09-18", code: "AMA" },
  { slug: "silver-age-prism-advent-of-thrones", day: "2026-09-18", code: "SAT" },
  { slug: "armory-deck-olympia-prized-fighter", day: "2026-08-07", code: "AOL" },
  { slug: "mastery-pack-warrior", day: "2026-08-07", code: "MPW" },
  { slug: "silver-age-chapter-3-lyath-goldmane", day: "2026-06-05", code: "SLY" },
  { slug: "silver-age-chapter-3-boltyn", day: "2026-06-05", code: "SBL" },
  { slug: "omens-of-the-third-age", day: "2026-06-05", code: "OMN" },
  { slug: "silver-age-chapter-3-briar", day: "2026-06-05", code: "SBA" },
  { slug: "armory-deck-zyggy-starlight", day: "2026-05-29", code: "AZS" },
  { slug: "silver-age-chapter-3-gravy-bones", day: "2026-06-05", code: "SGB" },
  { slug: "gem-pack-5", day: "2026-06-05" },
  { slug: "silver-age-chapter-3-blaze-firemind", day: "2026-06-05", code: "SBZ" },
  { slug: "armory-deck-hala-bladesaint-of-the-vow", day: "2026-04-17", code: "AHA" },
  { slug: "silver-age-chapter-1-iyslander", day: "2026-02-13", code: "SIY" },
  { slug: "silver-age-chapter-2-dorinthea", day: "2026-02-13", code: "SDO" },
  { slug: "silver-age-chapter-2-enigma", day: "2026-02-13", code: "SEN" },
  { slug: "silver-age-chapter-2-arakni-web-of-deceit", day: "2026-02-13", code: "SAR" },
  { slug: "compendium-of-rathe", day: "2026-02-13", code: "PEN" },
  { slug: "silver-age-chapter-1-dash", day: "2026-02-13", code: "SDA" },
  { slug: "gem-pack-4", day: "2026-02-13" },
  { slug: "silver-age-chapter-1-bravo-flattering-showman", day: "2026-02-13", code: "SBR" },
  { slug: "silver-age-chapter-1-kayo", day: "2026-02-13", code: "SKA" },
  { slug: "silver-age-chapter-1-viserai", day: "2026-02-13", code: "SVI" },
  { slug: "compendium-of-rathe-antiquity-pack", day: "2026-02-13", code: "ANQ" },
  { slug: "silver-age-chapter-2-fai", day: "2026-02-13", code: "SFA" },
  { slug: "silver-age-chapter-2-azalea", day: "2026-02-13", code: "SAZ" },
];
const bySet = new Map(reviewedProducts.flatMap((p) => (p.code ? [[p.code, p.day] as const] : [])));

// Override only the exact discrepancies confirmed in the reviewed feed.
// A later change to either source must appear in the live comparison.
const misdated = new Map([
  ["MPW", "2026-07-08T00:00:00.000Z"],
  ["AMA", "2026-09-25T00:00:00.000Z"],
]);
export function retailRelease(code: string, reported?: string) {
  if (reported && misdated.get(code) !== reported) return reported;
  const day = bySet.get(code);
  return day ? day + "T00:00:00.000Z" : undefined;
}

// Only these announced promotional printings share an upcoming debut.
// An older promo of an existing card must not remove it from tournament play.
const promoProduct = new Map([
  ["FAB524", "OBK"],
  ["FAB525", "OBK"],
  ["FAB526", "OBK"],
  ["FAB527", "OBK"],
  ["FAB529", "OBK"],
  ["FAB530", "OBK"],
  ["FAB531", "OBK"],
  ["FAB532", "OBK"],
  ["FAB560", "OBK"],
  ["GEM220", "OBK"],
  ["HER176", "OBK"],
  ["LGS470", "OBK"],
  ["FAB534", "SLV"],
  ["JDG093", "SFC"],
]);

type Sets = ReadonlyMap<string, FleshAndBloodSetDefinition>;
function releaseWindow(printings: readonly FleshAndBloodPrinting[], sets: Sets) {
  const available = printings.map((p) => {
    const code = promoProduct.get(p.collectorNumber) ?? p.setCode;
    const date = sets.get(code)?.releaseDate ?? retailRelease(code);
    // A missing date for a legacy printing is not evidence of an upcoming release.
    return {
      day: date?.slice(0, 10) ?? "",
      silverAge: FAB_SILVER_AGE_PRINT_RARITIES.includes(p.rarity),
    };
  });
  const first = (rows: typeof available) => rows.map((p) => p.day).sort()[0];
  return { debut: first(available), silverAge: first(available.filter((p) => p.silverAge)) };
}

// Preserve bans, retirement and copy limits. Registration also depends on
// the first qualifying printing (TRP 4.2, 7.4), regardless of the art chosen.
export function applyReleaseEligibility(
  flags: FleshAndBloodLegality,
  printings: readonly FleshAndBloodPrinting[],
  sets: Sets,
  asOf: string,
): FleshAndBloodLegality {
  if (!printings.length) return flags;
  const { debut, silverAge } = releaseWindow(printings, sets);
  if (debut && debut > asOf) {
    return {
      cc: { ...flags.cc, legal: false },
      ll: { ...flags.ll, legal: false },
      blitz: { ...flags.blitz, legal: false },
      commoner: { ...flags.commoner, legal: false },
      silverAge: { ...flags.silverAge, legal: false },
    };
  }
  if (silverAge === undefined || silverAge > asOf)
    return { ...flags, silverAge: { ...flags.silverAge, legal: false } };
  return flags;
}

export function pendingReleases(catalog: FleshAndBloodCatalog) {
  if (!catalog.provenance) throw new Error("Missing catalog provenance");
  const snapshotDay = catalog.provenance.fetchedAt.slice(0, 10);
  const undated = catalog.sets.filter((set) => !set.releaseDate).map((set) => set.id);
  const sets = new Map(catalog.sets.map((set) => [set.id, set]));
  const pending = [];
  for (const card of catalog.cards) {
    const { debut, silverAge } = releaseWindow(card.printings, sets);
    if (debut && debut > snapshotDay) {
      if (Object.values(card.legalities).some((flags) => flags.legal))
        throw new Error("Unreleased card has tournament eligibility: " + card.slug);
      pending.push({ slug: card.slug, day: debut, scope: "debut" });
    }
    if (
      card.printings.length &&
      card.legalities.silverAge.legal &&
      (silverAge === undefined || silverAge > snapshotDay)
    )
      throw new Error("No released Silver Age printing: " + card.slug);
    if (silverAge && silverAge > snapshotDay && silverAge !== debut)
      pending.push({ slug: card.slug, day: silverAge, scope: "silverAge" });
  }
  return { snapshotDay, checked: catalog.cards.length, undated, pending };
}
