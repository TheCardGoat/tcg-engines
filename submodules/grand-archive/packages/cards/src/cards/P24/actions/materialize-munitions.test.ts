import { describe } from "vitest";
import { proveClassBonusActivationDiscount } from "../../../testing/class-bonus-activation-discount.ts";
import { proveMaterialDeckSearch } from "../../../testing/material-deck-search.ts";
import { proveMaterializeFromDeck } from "../../../testing/materialize-from-deck.ts";
import { trainingSword } from "../../AMB/weapons/training-sword.ts";
import { steelSlug } from "../../MRC/items/steel-slug.ts";
import { platedBullet } from "../items/plated-bullet.ts";
import { prototypePistol } from "../weapons/prototype-pistol.ts";
import { materializeMunitions } from "./materialize-munitions.ts";

/** @covers xi74wa4x7e-a1 */
describe("Materialize Munitions — Class Bonus activation discount", () => {
  proveClassBonusActivationDiscount({ card: materializeMunitions, discount: 1 });
});

/** @covers xi74wa4x7e-a2 */
proveMaterializeFromDeck(materializeMunitions, {
  play: "activate",
  cost: 2,
  legal: [
    [steelSlug, 1],
    [platedBullet, 0],
  ],
  illegal: [prototypePistol, trainingSword],
});

describe("Materialize Munitions selects a Bullet", () => {
  proveMaterialDeckSearch(materializeMunitions, {
    reserve: 2,
    allowed: ["bullet", "paidBullet"],
    filtered: true,
  });
});
