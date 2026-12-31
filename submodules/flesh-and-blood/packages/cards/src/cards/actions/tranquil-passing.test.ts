import { describe, it } from "vitest";
import {
  expectFabCard,
  FAB_MANUAL_HARNESS,
  FabTestEngine,
} from "@tcg/flesh-and-blood-engine/testing";
import { woundingBlowRed } from "./wounding-blow.ts";
import { prism } from "../heroes/prism.ts";
import { blessingOfSpiritsRed } from "./blessing-of-spirits.ts";
import { hauntingSpecterRed } from "./haunting-specter.ts";
import { threeVisitsRed } from "../instants/three-visits.ts";
import { dash } from "../heroes/dash.ts";
import { hypothermiaBlue } from "./hypothermia.ts";
import {
  tranquilPassingRed,
  tranquilPassingYellow,
  tranquilPassingBlue,
} from "./tranquil-passing.ts";

// CR 8.3.20. Ward destroys the source before combat damage. The tracked
// opposing aura then returns under its original controller.
describe("Tranquil Passing (DYN221–223) AAA", () => {
  it.each([
    { card: tranquilPassingRed, aura: threeVisitsRed, legal: true },
    { card: tranquilPassingYellow, aura: threeVisitsRed, legal: false },
    { card: tranquilPassingYellow, aura: hauntingSpecterRed, legal: true },
    { card: tranquilPassingBlue, aura: hauntingSpecterRed, legal: false },
    { card: tranquilPassingBlue, aura: blessingOfSpiritsRed, legal: true },
  ])("$card.slug tests the printed cost of opposing $aura.slug", ({ card, aura, legal }) => {
    const game = FabTestEngine.start(
      { hero: prism, hand: [card], resourcePoints: 1, actionPoints: 1, deck: 6 },
      { hero: dash, hand: [], arena: [aura], life: 20, deck: 6 },
      FAB_MANUAL_HARNESS,
    );
    const Prism = game.as(prism);
    Prism.play(card);
    game.helpers.resolveUntilIdle({
      optionalBoolean: true,
      entityTargetCanonicalId: aura.canonicalId,
      ordering: "listed",
    });
    expectFabCard(Prism, card).toBeIn("arena");
    if (legal) expectFabCard(game.as(dash), aura).toBeBanished();
    else expectFabCard(game.as(dash), aura).toBeIn("arena");
  });

  it("boundary: declining the optional leaves the aura seated", () => {
    const game = FabTestEngine.start(
      { hero: prism, hand: [tranquilPassingRed], resourcePoints: 2, actionPoints: 1, deck: 6 },
      { hero: dash, hand: [], arena: [hypothermiaBlue], life: 20, deck: 6 },
      FAB_MANUAL_HARNESS,
    );
    const Prism = game.as(prism);

    Prism.play(tranquilPassingRed);
    game.helpers.resolveUntilIdle({ optionalBoolean: false, ordering: "listed" });

    expectFabCard(game.as(dash), hypothermiaBlue).toBeIn("arena");
    expectFabCard(Prism, tranquilPassingRed).toBeIn("arena");
  });

  it.each([tranquilPassingRed, tranquilPassingYellow, tranquilPassingBlue])(
    "$slug returns the aura when Ward destroys the source",
    (card) => {
      const game = FabTestEngine.start(
        { hero: prism, hand: [card], life: 20, resourcePoints: 1, actionPoints: 1, deck: 6 },
        { hero: dash, hand: [woundingBlowRed], arena: [hypothermiaBlue], life: 20, deck: 6 },
        FAB_MANUAL_HARNESS,
      );
      const Prism = game.as(prism);
      const Dash = game.as(dash);
      Prism.play(card);
      game.helpers.resolveUntilIdle({
        optionalBoolean: true,
        entityTargetCanonicalId: hypothermiaBlue.canonicalId,
      });
      expectFabCard(Dash, hypothermiaBlue).toBeBanished();
      Prism.endTurn();
      game.untilIdle();
      Dash.playAttack(woundingBlowRed);
      Prism.defendWith();
      game.closeCombat({ optionals: "accept", ordering: "listed" });
      game.untilIdle({ optionals: "accept", ordering: "listed" });
      expectFabCard(Prism, card).toBeIn("graveyard");
      expectFabCard(Dash, hypothermiaBlue).toBeIn("arena");
    },
  );
});
