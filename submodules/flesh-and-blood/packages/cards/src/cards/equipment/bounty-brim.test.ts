import { describe, it } from "vitest";
import {
  FabTestEngine,
  FAB_MANUAL_HARNESS,
  expectFabPlayer,
  expectFabCard,
} from "@tcg/flesh-and-blood-engine/testing";
import { bountyBrim } from "./bounty-brim.ts";
import { arakni } from "../heroes/arakni.ts";
import { uzuri } from "../heroes/uzuri.ts";
import { dash } from "../heroes/dash.ts";
import { eradicateYellow } from "../actions/eradicate.ts";
import { wageGoldYellow } from "../actions/wage-gold.ts";

describe("Bounty Brim (MPA013) AAA", () => {
  it("adds a Silver every time Arakni completes the same contract", () => {
    const game = FabTestEngine.start(
      {
        hero: arakni,
        head: [bountyBrim],
        hand: [eradicateYellow],
        resourcePoints: 1,
        actionPoints: 1,
        deck: 6,
      },
      { hero: dash, hand: [], deck: [wageGoldYellow, wageGoldYellow], life: 20 },
      FAB_MANUAL_HARNESS,
    );
    const Arakni = game.as(arakni);
    Arakni.activate(bountyBrim);
    game.untilIdle();
    expectFabPlayer(Arakni).toHaveAP(1);
    Arakni.playAttack(eradicateYellow, { optionals: "decline" });
    game.closeCombat({ optionals: "decline", ordering: "listed" });
    expectFabCard(Arakni, bountyBrim).toBeIn("graveyard");
    expectFabPlayer(Arakni).toHaveTokenCount("silver", 4);
  });
  it("cannot be activated by another Assassin", () => {
    const game = FabTestEngine.start(
      { hero: uzuri, head: [bountyBrim], hand: [], actionPoints: 1, deck: 6 },
      { hero: dash, hand: [], deck: 6 },
      FAB_MANUAL_HARNESS,
    );
    const Uzuri = game.as(uzuri);
    Uzuri.expectActivationRejected(bountyBrim);
    expectFabCard(Uzuri, bountyBrim).toBeIn("head");
  });
});
