import { allCards, setCodeMap } from "./generated.ts";
import { getSwuCanonicalForCardId } from "./identity.ts";

export type SwuConstructedFormat = "premier" | "eternal";
export type SwuCardLegality = "legal" | "unknown" | "rotated" | "token" | "suspended";

// CR 9.2.2, Event Guide 1.6 §§9.1.1–2 and the publisher's live
// set-rotation-and-card-legality lists, checked 2026-12-16. The dated
// notices and live lists supersede the guide's empty suspension lists.
const premier = new Set(["JTL", "LOF", "IBH", "SEC", "LAW", "ASH", "HMW", "IC27"]);
const legalSets = {
  premier,
  eternal: new Set([...premier, "SOR", "SHD", "TWI", "TS26"]),
};
const setsByCanonical = new Map<string, Set<string>>();
const tokens = new Set<string>();
for (const card of allCards) {
  if (card.types.includes("token")) {
    tokens.add(card.id);
    for (const p of card.printings) tokens.add(p.id);
    continue;
  }
  const sets = setsByCanonical.get(card.canonicalId) ?? new Set<string>();
  for (const p of card.printings) sets.add(p.setCode);
  setsByCanonical.set(card.canonicalId, sets);
}

function suspendedCards(keys: (keyof typeof setCodeMap)[]) {
  return new Set(
    keys.map((key) => {
      const canonical = getSwuCanonicalForCardId(setCodeMap[key]);
      if (!canonical) throw new Error("Missing suspended SWU card " + key);
      return canonical;
    }),
  );
}
const suspended = {
  premier: suspendedCards(["ASH_011", "ASH_052", "ASH_079", "ASH_248", "SEC_179"]),
  eternal: suspendedCards(["JTL_024"]),
};

/** Eligibility by runtime or printing ID. Reprints of the same card share eligibility. */
export function swuCardLegality(id: string, format: SwuConstructedFormat): SwuCardLegality {
  if (tokens.has(id)) return "token";
  const canonical = getSwuCanonicalForCardId(id);
  if (!canonical) return "unknown";
  if (suspended[format].has(canonical)) return "suspended";
  const sets = setsByCanonical.get(canonical);
  if (!sets) return "unknown";
  return [...sets].some((set) => legalSets[format].has(set)) ? "legal" : "rotated";
}
