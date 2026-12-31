import { describe } from "vitest";
import { proveMaterialDeckSearch } from "../../../testing/material-deck-search.ts";
import { proveMaterializeFromDeck } from "../../../testing/materialize-from-deck.ts";
import { trainingSword } from "../../AMB/weapons/training-sword.ts";
import { emeraldPistol } from "../../MRC/weapons/emerald-pistol.ts";
import { platedBullet } from "../../P24/items/plated-bullet.ts";
import { prototypePistol } from "../../P24/weapons/prototype-pistol.ts";
import { lorraineWanderingWarrior } from "./lorraine-wandering-warrior.ts";

/** @covers DpHDGaX2Pn-a1 */
proveMaterializeFromDeck(lorraineWanderingWarrior, {
  play: "materialize",
  cost: 1,
  legal: [
    [trainingSword, 0],
    [prototypePistol, 0],
  ],
  illegal: [platedBullet, emeraldPistol],
});

describe("Lorraine, Wandering Warrior materializes a zero-cost weapon on entry", () => {
  proveMaterialDeckSearch(lorraineWanderingWarrior, {
    memory: 1,
    allowed: ["gun", "sword"],
    filtered: true,
  });
});
