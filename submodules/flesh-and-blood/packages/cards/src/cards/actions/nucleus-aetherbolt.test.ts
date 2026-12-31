import { describe, it } from "vitest";
import {
  FAB_MANUAL_HARNESS,
  FabTestEngine,
  expectFabCard,
  expectFabPlayer,
} from "@tcg/flesh-and-blood-engine/testing";
import { oscilio } from "../heroes/oscilio.ts";
import { aetherAshwing } from "../tokens/aether-ashwing.ts";
import { dash } from "../heroes/dash.ts";
import { nucleusAetherboltRed } from "./nucleus-aetherbolt.ts";

describe("Nucleus Aetherbolt (OMN135) AAA", () => {
  for (const [firstTarget, resources, life] of [
    ["ally", 0, 19],
    ["hero", 0, 17],
    ["hero", 1, 18], // The Ashwing can still provide Arcane Barrier for the first packet.
  ] as const) {
    it(`declares both targets before damage (${firstTarget} first, ${resources} resources)`, () => {
      const game = FabTestEngine.start(
        { hero: oscilio, hand: [nucleusAetherboltRed], actionPoints: 1, deck: 6 },
        {
          hero: dash,
          hand: [],
          resourcePoints: resources,
          arena: [aetherAshwing],
          life: 20,
          deck: 6,
        },
        FAB_MANUAL_HARNESS,
      );
      const Oscilio = game.as(oscilio);
      const Dash = game.as(dash);
      const ally = Dash.ref(aetherAshwing);
      game.playInstance(Oscilio.id, Oscilio.ref(nucleusAetherboltRed).instanceId, {}, "explicit");
      Oscilio.targetRequired(firstTarget === "ally" ? ally : Dash);
      Oscilio.targetRequired(firstTarget === "ally" ? Dash : ally);
      expectFabPlayer(Dash).toHaveLife(20).toHaveTokenCount("aether-ashwing", 1);

      game.untilIdle({ optionals: "accept", entityTargets: "throw" });
      expectFabPlayer(Dash)
        .toHaveLife(life)
        .toHaveResourceCount(0)
        .toHaveTokenCount("aether-ashwing", 0);
      expectFabCard(Oscilio, oscilio).toBeTapped();
    });
  }

  it("happy: deals 3 arcane to the opposing hero", () => {
    const game = FabTestEngine.start(
      { hero: oscilio, hand: [nucleusAetherboltRed], actionPoints: 1, deck: 6 },
      { hero: dash, life: 20, deck: 6, hand: [] },
      FAB_MANUAL_HARNESS,
    );
    const Oscilio = game.as(oscilio);
    const Dash = game.as(dash);

    Oscilio.play(nucleusAetherboltRed, { target: Dash.id });
    game.helpers.resolveUntilIdle({ optionalBoolean: false });

    expectFabPlayer(Dash).toHaveLife(17);
    expectFabCard(Oscilio, nucleusAetherboltRed).toBeIn("graveyard");
  });

  it("boundary: declining the optional tap deals only the printed 3 arcane", () => {
    const game = FabTestEngine.start(
      { hero: oscilio, hand: [nucleusAetherboltRed], actionPoints: 1, deck: 6 },
      { hero: dash, life: 20, deck: 6, hand: [] },
      FAB_MANUAL_HARNESS,
    );
    const Oscilio = game.as(oscilio);
    const Dash = game.as(dash);

    Oscilio.play(nucleusAetherboltRed, { target: Dash.id });
    game.helpers.resolveUntilIdle({ optionalBoolean: false });

    expectFabPlayer(Dash).toHaveLife(17);
    expectFabCard(Oscilio, oscilio).toBeReady();
  });

  it("timing: accepting the tap makes the hero deal 1 more arcane", () => {
    const game = FabTestEngine.start(
      { hero: oscilio, hand: [nucleusAetherboltRed], actionPoints: 1, deck: 6 },
      { hero: dash, life: 20, deck: 6, hand: [] },
      FAB_MANUAL_HARNESS,
    );
    const Oscilio = game.as(oscilio);
    const Dash = game.as(dash);

    Oscilio.play(nucleusAetherboltRed, { target: Dash.id });
    game.helpers.resolveUntilIdle({
      optionalBoolean: true,
      entityTargetCanonicalId: dash.canonicalId,
    });

    expectFabPlayer(Dash).toHaveLife(16);
    expectFabCard(Oscilio, oscilio).toBeTapped();
  });
});
