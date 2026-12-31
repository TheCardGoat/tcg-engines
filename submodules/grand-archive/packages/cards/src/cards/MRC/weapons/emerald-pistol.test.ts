import { describe } from "vitest";
import { proveMaterialDeckSearch } from "../../../testing/material-deck-search.ts";
import { proveMaterializeFromDeck } from "../../../testing/materialize-from-deck.ts";
import { trainingSword } from "../../AMB/weapons/training-sword.ts";
import { platedBullet } from "../../P24/items/plated-bullet.ts";
import { steelSlug } from "../items/steel-slug.ts";
import { emeraldPistol } from "./emerald-pistol.ts";

/** @covers rptjej4mcn-a1 */
proveMaterializeFromDeck(emeraldPistol, {
  play: "materialize",
  cost: 1,
  legal: [[platedBullet, 0]],
  illegal: [steelSlug, trainingSword],
  classBonus: true,
});

describe("Emerald Pistol grants a zero-cost Bullet on entry to a Ranger", () => {
  proveMaterialDeckSearch(emeraldPistol, {
    memory: 1,
    allowed: ["bullet"],
    filtered: true,
    classBonus: true,
  });
});
