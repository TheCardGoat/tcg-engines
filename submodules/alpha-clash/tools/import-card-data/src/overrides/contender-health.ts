import type { ContenderHealthOverrides } from "@tcg/alpha-clash-types";

/**
 * Curated printed Health values for Contenders (TCGplayer product data does
 * not carry Contender Health).
 *
 * Keys are canonical collector numbers in lowercase (`ac1-047`), matching
 * `splitCollectorNumber().key`. Values are the printed Health. Contenders
 * without an entry are emitted as `{ kind: "contender-missing-health" }` gap
 * records — they are never guessed.
 *
 * To extend: copy the printed Health from the physical card / official card
 * gallery and add `"<collector-number-lowercase>": <health>` below, then
 * re-run `pnpm run import` in this package.
 */
export const contenderHealthOverrides: ContenderHealthOverrides = {
  // Verified two-sided Shadowlight faces, AC4-002.webp and AC4-060.webp.
  "ac4-002": 25,
  "ac4-060": 25,
  // Card faces linked by the publisher's official DeckPlanet card gallery.
  // https://multi-deckplanet.us-southeast-1.linodeobjects.com/alpha_clash/VTD1-001.webp
  "vtd1-001-p-black": 25,
  // https://multi-deckplanet.us-southeast-1.linodeobjects.com/alpha_clash/AC7-001.webp
  "ac7-001": 25,
  // Magnate, Awakened — printed Health 30 (read from the official card:
  // TCGplayer product 535079, ST-001; same card in The Awakening,
  // The Awakening Kickstarter, and Year of the Dragon printings).
  "st-001": 30,
  "ks-st-001": 30,
  "db1-037": 30,
  // Torque, the Diabolical — printed Health 30 (read from the official card:
  // TCGplayer product 535040, AC1-096; same card in The Awakening Kickstarter
  // and Year of the Dragon printings).
  "ac1-096": 30,
  "ks-ac1-096": 30,
  "db1-145": 30,
  // War, Legion Commander — printed Health 30 (read from the official card:
  // TCGplayer product 535428, AC2-098; same card in Equilibrium and Year of
  // the Dragon printings).
  "ac2-098": 30,
  "ac4-118": 30,
  "db1-146": 30,
};

/**
 * Verified Health for exact English names. Matching reprints share a card's
 * characteristics (201.3); collector-specific corrections take precedence.
 * Do not infer Health for other names or art qualifiers from these entries.
 */
export const contenderHealthByName: Readonly<Record<string, number>> = {
  // Publisher-linked printed faces: AC7-072.webp and AC4-001.webp.
  "Valen Solariel, Healer of Eldralore": 20,
  "Kilimanjaro, Power Erupting": 25,
  // Printed face: https://tcgplayer-cdn.tcgplayer.com/product/534982_in_1000x1000.jpg
  "Clarity, Ageless Defender": 30,
  // Printed face: https://tcgplayer-cdn.tcgplayer.com/product/535011_in_1000x1000.jpg
  "Mean-Streak, Ready to Brawl": 30,
  // Printed face: https://tcgplayer-cdn.tcgplayer.com/product/535331_in_1000x1000.jpg
  "Death, Chaos Bringer": 30,
};
