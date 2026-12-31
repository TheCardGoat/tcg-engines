import type { AcPrintedCard } from "@tcg/alpha-clash-types";

/** Read from the publisher-linked printed card gallery. Each record names
 * its verified face. These cards are absent from the TCGCSV product feed.
 */
export const supplementalPrintedCards: readonly AcPrintedCard[] = [
  {
    id: "ac-cp-004",
    name: "Master Zephyrion, Holding the Line",
    cardType: "clash",
    colors: ["white"],
    rarity: "promo",
    cost: { total: 3, pips: { white: 1 } },
    attack: 2,
    defense: 4,
    characterName: "Master Zephyrion",
    planet: "Evelon",
    affiliation: "rogue",
    text: "While it's not your turn, this gets +1/+1.\nAt the start of each opponent's turn, ready this card.",
    sourceUrl: "https://multi-deckplanet.us-southeast-1.linodeobjects.com/alpha_clash/CP-004.webp",
  },
  {
    id: "ac-ac8-181",
    name: "Endless Cycle",
    cardType: "action",
    subtype: "basic",
    colors: [],
    rarity: "uncommon",
    cost: { total: 2 },
    text: "[Progenitor symbol]/[Rogue symbol]\nYou may only play one [Endless Cycle] per turn.\nManifest: Diminish four cards.\nShuffle four target cards from among Oblivions into their owner's decks.",
    sourceUrl: "https://multi-deckplanet.us-southeast-1.linodeobjects.com/alpha_clash/AC8-181.webp",
  },
  {
    id: "ac-pg-003",
    name: "Marcus, Ghost of the Gambit",
    cardType: "clash",
    colors: [],
    rarity: "promo",
    cost: { total: 1 },
    attack: 0,
    defense: 1,
    characterName: "Marcus",
    planet: "Unknown",
    counterTags: ["counter-play"],
    text: "Exclusive, Interception, Safeguard\nCounter - Play: You may send this card and another Clash card you control to Oblivion. If you do, negate an Action card being played.\nTrigger - Challenge: Clashgrounds cost one less resource of any color for the rest of the turn.",
    sourceUrl: "https://multi-deckplanet.us-southeast-1.linodeobjects.com/alpha_clash/PG-003.webp",
  },
];
