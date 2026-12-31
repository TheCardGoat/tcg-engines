import { describe } from "vitest";
import { proveClassBonusActivationDiscount } from "../../../testing/class-bonus-activation-discount.ts";
import { proveMaterialDeckSearch } from "../../../testing/material-deck-search.ts";
import { proveMaterializeFromDeck } from "../../../testing/materialize-from-deck.ts";
import { trainingSword } from "../../AMB/weapons/training-sword.ts";
import { steelSlug } from "../../MRC/items/steel-slug.ts";
import { prototypePistol } from "../../P24/weapons/prototype-pistol.ts";
import { gunsmithsArsenal } from "./gunsmiths-arsenal.ts";

/** @covers e6mAjsbItw-a1 */
describe("Gunsmith's Arsenal — Class Bonus activation discount", () => {
  proveClassBonusActivationDiscount({ card: gunsmithsArsenal, discount: 2 });
});

/** @covers e6mAjsbItw-a2 */
proveMaterializeFromDeck(gunsmithsArsenal, {
  play: "activate",
  cost: 2,
  legal: [
    [steelSlug, 1],
    [prototypePistol, 0],
  ],
  illegal: [trainingSword],
});

describe("Gunsmith's Arsenal selects a Bullet or Gun", () => {
  proveMaterialDeckSearch(gunsmithsArsenal, {
    reserve: 2,
    allowed: ["bullet", "paidBullet", "gun"],
    filtered: true,
  });
});
