import { describe } from "vitest";
import { proveMaterialDeckSearch } from "../../../testing/material-deck-search.ts";
import { proveMaterializeFromDeck } from "../../../testing/materialize-from-deck.ts";
import { proveRestFatestoneTransform } from "../../../testing/rest-fatestone-transform.ts";
import { trainingSword } from "../../AMB/weapons/training-sword.ts";
import { steelSlug } from "../../MRC/items/steel-slug.ts";
import { beseechedFatestone } from "./beseeched-fatestone.ts";

/** @covers x7t0vki9gy-a2 */
describe("Beseeched Fatestone transform cost", () =>
  proveRestFatestoneTransform(beseechedFatestone, "x7t0vki9gy-a2", 6, true));

/** @covers x7t0vki9gy-a1 */
proveMaterializeFromDeck(beseechedFatestone, {
  play: "activate",
  cost: 6,
  legal: [
    [trainingSword, 0],
    [steelSlug, 1],
  ],
  illegal: [],
  mandatory: true,
});

describe("Beseeched Fatestone requires a materialization on entry", () => {
  proveMaterialDeckSearch(beseechedFatestone, {
    reserve: 6,
    allowed: ["champion", "bullet", "paidBullet", "gun", "sword", "paidSword"],
    filtered: false,
    onEnter: true,
  });
});
