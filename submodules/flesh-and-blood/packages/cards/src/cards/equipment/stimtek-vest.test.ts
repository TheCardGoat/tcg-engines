import { describe, it } from "vitest";
import {
  FabTestEngine,
  FAB_MANUAL_HARNESS,
  expectFabPlayer,
  expectFabCard,
} from "@tcg/flesh-and-blood-engine/testing";
import { stimtekVest } from "./stimtek-vest.ts";
import { uzuri } from "../heroes/uzuri.ts";
import { bravo } from "../heroes/bravo.ts";
import { arakni } from "../heroes/arakni.ts";
import { professionalRivalryBlue } from "../actions/professional-rivalry.ts";

describe("Stimtek Vest (MPA014) AAA", () => {
  it.each([
    [uzuri, "decline", false],
    [uzuri, "accept", true],
    [bravo, "accept", false],
  ] as const)(
    "only Uzuri may trade the vest for resources on completion",
    (hero, optionals, paid) => {
      const game = FabTestEngine.start(
        {
          hero,
          chest: [stimtekVest],
          hand: [professionalRivalryBlue],
          actionPoints: 1,
          resourcePoints: 0,
          deck: 6,
        },
        { hero: arakni, hand: [], life: 20, deck: 6 },
        FAB_MANUAL_HARNESS,
      );
      const attacker = game.as(hero);
      attacker.playAttack(professionalRivalryBlue);
      game.closeCombat({ optionals, ordering: "listed" });
      expectFabPlayer(attacker)
        .toHaveTokenCount("silver", 1)
        .toHaveResourceCount(paid ? 2 : 0);
      expectFabCard(attacker, stimtekVest).toBeIn(paid ? "graveyard" : "chest");
    },
  );
});
