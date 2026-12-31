import type { AcCardDefinition } from "@tcg/alpha-clash-types";

export { constructedName } from "@tcg/alpha-clash-types";

type Restrictions = NonNullable<AcCardDefinition["deckRestrictions"]>;
interface ConstructedPolicy {
  readonly banned: ReadonlySet<string>;
  readonly limits: ReadonlyMap<string, number>;
  readonly restrictions: ReadonlyMap<string, Restrictions>;
}

// CR 8.0, Appendix B. https://www.alphaclashtcg.com/play/ban-errata
const standard: ConstructedPolicy = {
  banned: new Set([
    "Energy Explosion",
    "Incoming Support",
    "Morale Boost",
    "Power Overflowing",
    "Streaks Inbound",
  ]),
  limits: new Map(),
  restrictions: new Map(),
};

// https://www.alphaclashtcg.com/news/seasons-are-coming
const seasonOne: ConstructedPolicy = {
  banned: new Set([
    ...[...standard.banned].filter((name) => name !== "Incoming Support"),
    "Zhao Li, Reconnaissance Agent",
    "Morac, the Devourer",
  ]),
  limits: new Map([
    ["Denver", 1],
    ["The Absence, Shadow Incarnate", 1],
    ["Pestilence, the Infectious", 2],
  ]),
  restrictions: new Map<string, Restrictions>([
    ["Lord Krung, Ruthless Warlord", [{ affiliations: ["discarded"] }]],
  ]),
};

/** Official events use their first calendar day, including multi-day events.
 * Undated practice and existing replays use the reviewed CR 8.0 baseline. */
export function constructedPolicy(eventStartDate?: string): ConstructedPolicy | string {
  if (eventStartDate === undefined) return standard;
  const firstDay = new Date(eventStartDate + "T00:00:00Z");
  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(eventStartDate) ||
    !Number.isFinite(firstDay.getTime()) ||
    firstDay.toISOString().slice(0, 10) !== eventStartDate
  ) {
    return "Invalid event start date. Use YYYY-MM-DD.";
  }
  if (eventStartDate >= "2026-09-21" && eventStartDate < "2027-01-01") return standard;
  if (eventStartDate >= "2027-01-01" && eventStartDate <= "2027-03-31") return seasonOne;
  return "No reviewed Alpha Clash list for this event start date.";
}
