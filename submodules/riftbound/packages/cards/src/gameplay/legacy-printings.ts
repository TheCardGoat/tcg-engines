import type { Domain, RiftboundCardDefinition } from "@tcg/riftbound-types";

// Printed evidence for comparison with the English gallery. These numbers
// are not upstream IDs. The released catalog is maintained separately.
type Preview = Pick<
  RiftboundCardDefinition,
  "name" | "subtitle" | "energy" | "power" | "might" | "tags"
> & {
  numbers: readonly [string, ...string[]];
  cardType:
    | "champion unit"
    | "unit"
    | "gear unit"
    | "spell"
    | "signature spell"
    | "legend"
    | "gear"
    | "token gear"
    | "basic rune";
  domains: readonly Domain[];
  source: string;
  check: string;
};

const reveal = "https://x.com/playriftbound/status/2132230710819983479";
const slide = (n: number) => reveal + "/photo/" + n;

function rune(number: string, domain: Domain): Preview {
  return {
    numbers: [number],
    name: domain[0].toUpperCase() + domain.slice(1) + " Rune",
    cardType: "basic rune",
    domains: [domain],
    tags: [],
    source: slide(9),
    check: "Confirm the alternate printing against the existing basic rune.",
  };
}

export const legacyPreviews: readonly Preview[] = [
  {
    numbers: ["029"],
    name: "Tryndamere",
    subtitle: "Wrathful",
    cardType: "champion unit",
    domains: ["fury"],
    tags: ["Tryndamere", "Freljord"],
    energy: 7,
    power: 1,
    might: 8,
    source: slide(10),
    check: "Test Ganking, damage survival at a battlefield and the third ability play each turn.",
  },
  {
    numbers: ["041"],
    name: "Scaled Snapper",
    cardType: "unit",
    domains: ["calm"],
    tags: ["Ionia"],
    energy: 5,
    power: 1,
    might: 4,
    source:
      "https://cmsassets.rgpub.io/sanity/images/dsfx7636/news_live/4fbf5ca6f772a5c3086b0f9dd8f266a066048e2e-1039x489.jpg",
    check: "Check the optional enter trigger with friendly gear, enemy gear and no target.",
  },
  {
    numbers: ["056"],
    name: "Backwoods Ascetic",
    cardType: "unit",
    domains: ["calm"],
    tags: ["Ionia"],
    energy: 4,
    power: 1,
    might: 3,
    source: slide(4),
    check: "Check recovery from the controller's trash for Chaos, Order and off-domain cards.",
  },
  {
    numbers: ["095"],
    name: "Piltovan Demolisher",
    cardType: "gear unit",
    domains: ["mind"],
    tags: ["Piltover"],
    energy: 13,
    power: 0,
    might: 13,
    source: slide(12),
    check:
      "Verify both types, battlefield placement, counters from friendly gear deaths, Deflect 3 and movement restrictions.",
  },
  {
    numbers: ["135"],
    name: "Journey to the Freljord",
    cardType: "spell",
    domains: ["body"],
    tags: [],
    energy: 2,
    power: 1,
    source: slide(7),
    check:
      "Confirm the collection zone, domain limits, Mighty threshold and reveal before adding to hand.",
  },
  {
    numbers: ["171"],
    name: "Conflicted Conscript",
    cardType: "unit",
    domains: ["order"],
    tags: ["Noxus"],
    energy: 3,
    power: 0,
    might: 2,
    source: slide(3),
    check: "Test both enter choices and the location of the Ionian token.",
  },
  {
    numbers: ["205", "252"],
    name: "Mad Chemist",
    cardType: "legend",
    domains: ["fury", "mind"],
    tags: ["Singed"],
    source: slide(13),
    check:
      "Compare both printings. Check end-of-turn timing, friendly token deaths and friendly unit targeting.",
  },
  {
    numbers: ["214"],
    name: "Upgrade!!!",
    cardType: "signature spell",
    domains: ["calm", "mind"],
    tags: ["Heimerdinger"],
    energy: 6,
    power: 1,
    source: slide(5),
    check:
      "Check the two ready Scrap tokens before gear selection, temporary unit types and expiry.",
  },
  {
    numbers: ["223"],
    name: "Light of Demacia",
    cardType: "legend",
    domains: ["mind", "order"],
    tags: ["Lux"],
    source: slide(11),
    check:
      "Check United at showdown start for the controller or an ally and Repeat costs for both spells and abilities.",
  },
  {
    numbers: ["239"],
    name: "Wanderer’s Seal",
    cardType: "gear",
    domains: [],
    tags: [],
    energy: 1,
    power: 1,
    source: slide(2),
    check: "Confirm the generic Power cost and the Reaction that adds universal Power.",
  },
  {
    numbers: ["T06", "T07"],
    name: "Scrap",
    cardType: "token gear",
    domains: [],
    tags: [],
    source: slide(6),
    check: "Check the exhaust and self-kill costs. Scrap adds Energy, unlike Gold.",
  },
  rune("R01a", "fury"),
  rune("R02a", "calm"),
  rune("R03a", "mind"),
  rune("R04a", "body"),
  rune("R05a", "chaos"),
  rune("R06a", "order"),
];
