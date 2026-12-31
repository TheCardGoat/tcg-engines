import { describe } from "vitest";
import { proveMaterialDeckSearch } from "../../../testing/material-deck-search.ts";
import { proveMaterializeFromDeck } from "../../../testing/materialize-from-deck.ts";
import { trainingSword } from "../../AMB/weapons/training-sword.ts";
import { steelSlug } from "../../MRC/items/steel-slug.ts";
import { emeraldPistol } from "../../MRC/weapons/emerald-pistol.ts";
import { platedBullet } from "../../P24/items/plated-bullet.ts";
import { anotherBeginning } from "./another-beginning.ts";

/** @covers Akf4kIBApN-a1 */
proveMaterializeFromDeck(anotherBeginning, {
  play: "activate",
  cost: 3,
  legal: [
    [trainingSword, 0],
    [platedBullet, 0],
  ],
  illegal: [steelSlug, emeraldPistol],
});

describe("Another Beginning selects only zero-cost regalia", () => {
  proveMaterialDeckSearch(anotherBeginning, {
    reserve: 3,
    allowed: ["bullet", "gun", "sword"],
    filtered: true,
  });
});
