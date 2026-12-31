import { describe, expect, it } from "vitest";
import {
  FAB_MANUAL_HARNESS,
  FabTestEngine,
  expectFabCard,
  expectFabPlayer,
} from "@tcg/flesh-and-blood-engine/testing";
import { dash } from "../heroes/dash.ts";
import { zyggyStarlight } from "../heroes/zyggy-starlight.ts";
import { maleficIncantationRed } from "./malefic-incantation.ts";
import { regurgitatingSlogRed } from "./regurgitating-slog.ts";
import { nimblismBlue } from "./nimblism.ts";
import { miragingMetamorphRed } from "./miraging-metamorph.ts";
import { spearsOfSurrealityRed } from "./spears-of-surreality.ts";

describe("Miraging Metamorph (EVR139) AAA", () => {
  it.each([miragingMetamorphRed])(
    "ignores another attack being destroyed on the same chain ($slug)",
    (card) => {
      const game = FabTestEngine.start(
        {
          hero: zyggyStarlight,
          hand: [card, spearsOfSurrealityRed],
          arena: [maleficIncantationRed],
          resourcePoints: 5,
          actionPoints: 2,
          deck: 6,
        },
        { hero: dash, hand: [regurgitatingSlogRed], life: 20, deck: 6 },
        FAB_MANUAL_HARNESS,
      );
      const actor = game.as(zyggyStarlight);
      actor.playAttack(card);
      game.advanceCombatTo("resolution");
      actor.playAttack(spearsOfSurrealityRed);
      game.as(dash).defendWith(regurgitatingSlogRed);
      game.untilIdle({ optionals: "accept", entityTargets: "minimum", ordering: "listed" });
      expectFabCard(actor, spearsOfSurrealityRed).toBeIn("graveyard");
      expect(
        actor.zone("arena").filter((id) => id === maleficIncantationRed.canonicalId),
      ).toHaveLength(1);
    },
  );

  it("happy: phantasm destroy creates a token copy of an aura you control", () => {
    const game = FabTestEngine.start(
      {
        hero: zyggyStarlight,
        hand: [miragingMetamorphRed],
        arena: [maleficIncantationRed],
        resourcePoints: 1,
        actionPoints: 1,
        deck: 6,
      },
      { hero: dash, life: 20, hand: [regurgitatingSlogRed], deck: 6 },
      FAB_MANUAL_HARNESS,
    );
    const Zyggy = game.as(zyggyStarlight);
    const Dash = game.as(dash);

    Zyggy.attackWith(miragingMetamorphRed);
    expect(game.combat()?.activeLink?.keywords).toContain("phantasm");
    game.advanceCombatTo("defend");
    Dash.defendWith(regurgitatingSlogRed);
    game.helpers.resolveUntilIdle({ entityTargets: "minimum" });

    expectFabCard(Zyggy, miragingMetamorphRed).toBeIn("graveyard");
    expect(game.combat()).toBeNull();
    expectFabPlayer(Dash).toHaveLife(20);
    expect(
      Zyggy.zone("arena").filter((id) => id === maleficIncantationRed.canonicalId).length,
    ).toBeGreaterThan(1);
  });

  it("boundary: a low-power defender does not destroy this and no copy is created", () => {
    const game = FabTestEngine.start(
      {
        hero: zyggyStarlight,
        hand: [miragingMetamorphRed],
        arena: [maleficIncantationRed],
        resourcePoints: 1,
        actionPoints: 1,
        deck: 6,
      },
      { hero: dash, life: 20, hand: [nimblismBlue], deck: 6 },
      FAB_MANUAL_HARNESS,
    );
    const Zyggy = game.as(zyggyStarlight);
    const Dash = game.as(dash);

    Zyggy.attackWith(miragingMetamorphRed);
    game.advanceCombatTo("defend");
    Dash.defendWith(nimblismBlue);
    game.helpers.resolveRestOfCombat();

    expectFabCard(Zyggy, miragingMetamorphRed).toBeIn("graveyard");
    expectFabPlayer(Dash).toHaveLife(15);
    expect(
      Zyggy.zone("arena").filter((id) => id === maleficIncantationRed.canonicalId),
    ).toHaveLength(1);
  });
});
