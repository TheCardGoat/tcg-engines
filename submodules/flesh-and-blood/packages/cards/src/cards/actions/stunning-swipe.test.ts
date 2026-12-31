import { describe, it } from "vitest";
import {
  FAB_MANUAL_HARNESS,
  FabTestEngine,
  expectFabCard,
  expectFabPlayer,
} from "@tcg/flesh-and-blood-engine/testing";
import { dash } from "../heroes/dash.ts";
import { bravo } from "../heroes/bravo.ts";
import { auroraEmissaryOfLightning } from "../heroes/aurora-emissary-of-lightning.ts";
import { rosettaThorn } from "../weapons/rosetta-thorn.ts";
import { zapRed } from "./zap.ts";
import { stunningSwipeYellow, stunningSwipeBlue, stunningSwipeRed } from "./stunning-swipe.ts";

describe("Stunning Swipe (OMN074–076)", () => {
  it.each([
    [stunningSwipeRed, 3],
    [stunningSwipeYellow, 2],
    [stunningSwipeBlue, 1],
  ] as const)(
    "can tap a Lightning hero even when another card dealt the first damage this turn (%#)",
    (card, power) => {
      const game = FabTestEngine.start(
        { hero: bravo, hand: [zapRed, card], actionPoints: 2, deck: 6 },
        { hero: auroraEmissaryOfLightning, hand: [], life: 20, deck: 6 },
        FAB_MANUAL_HARNESS,
      );
      const Bravo = game.as(bravo);
      const Aurora = game.as(auroraEmissaryOfLightning);
      Bravo.play(zapRed, { target: Aurora.id });
      game.untilIdle();
      expectFabCard(Aurora, auroraEmissaryOfLightning).toBeReady();
      Bravo.playAttack(card);
      game.closeCombat({ ordering: "listed", entityTargets: "minimum" });
      expectFabPlayer(Aurora).toHaveLife(17 - power);
      expectFabCard(Aurora, auroraEmissaryOfLightning).toBeTapped();
    },
  );

  it("may tap the Lightning hero's weapon instead of the hero", () => {
    const game = FabTestEngine.start(
      { hero: bravo, hand: [stunningSwipeRed], actionPoints: 1, deck: 6 },
      { hero: auroraEmissaryOfLightning, weapon1: [rosettaThorn], hand: [], life: 20, deck: 6 },
      FAB_MANUAL_HARNESS,
    );
    const Bravo = game.as(bravo);
    const Aurora = game.as(auroraEmissaryOfLightning);
    Bravo.playAttack(stunningSwipeRed);
    game.advanceToDecision(Bravo, "entity-target");
    Bravo.targetRequired(Aurora.ref(rosettaThorn));
    game.closeCombat({ ordering: "listed" });
    expectFabCard(Aurora, auroraEmissaryOfLightning).toBeReady();
    expectFabCard(Aurora, rosettaThorn).toBeTapped();
  });

  it("cannot tap a non-Lightning hero", () => {
    const game = FabTestEngine.start(
      {
        hero: bravo,
        hand: [stunningSwipeRed],
        resourcePoints: 1,
        actionPoints: 1,
        deck: 6,
      },
      { hero: dash, hand: [], deck: 6 },
      FAB_MANUAL_HARNESS,
    );
    const Bravo = game.as(bravo);
    const Dash = game.as(dash);

    Bravo.playAttack(stunningSwipeRed);
    Dash.defendWith();
    game.helpers.resolveUntilIdle({ ordering: "listed" });

    expectFabPlayer(Dash).toHaveLife(17); // 20 - 3
    expectFabCard(Dash, dash).toBeReady();
    expectFabCard(Bravo, stunningSwipeRed).toBeIn("graveyard");
  });
});
