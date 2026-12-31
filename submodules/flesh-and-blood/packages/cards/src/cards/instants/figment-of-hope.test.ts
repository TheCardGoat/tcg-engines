import { describe, it } from "vitest";
import {
  FabTestEngine,
  FAB_MANUAL_HARNESS,
  expectCombat,
  expectFabPlayer,
  expectFabCard,
} from "@tcg/flesh-and-blood-engine/testing";
import { figmentOfHopeYellow } from "./figment-of-hope.ts";
import { prismAwakenerOfSol } from "../heroes/prism-awakener-of-sol.ts";
import { dash } from "../heroes/dash.ts";
import { nimblismBlue } from "../actions/nimblism.ts";
import { loadFleshAndBloodStructuredCards } from "../../runtime-registry.ts";
describe("Figment of Hope", () => {
  it("awakes the physical SAT023 card and heals only after the flip", async () => {
    const id = figmentOfHopeYellow.canonicalId;
    const physical = (await loadFleshAndBloodStructuredCards([id])).get(id);
    if (!physical || physical.layout.kind !== "flip") throw new Error("Missing SAT023 pairing");
    const game = FabTestEngine.start(
      {
        hero: prismAwakenerOfSol,
        life: 12,
        arena: [physical],
        soul: [nimblismBlue],
        resourcePoints: 4,
        actionPoints: 1,
        deck: 6,
      },
      { hero: dash, hand: [], life: 20, deck: 6 },
      FAB_MANUAL_HARNESS,
    );
    const Prism = game.as(prismAwakenerOfSol);
    expectFabPlayer(Prism).toHaveLife(12);
    Prism.activate(prismAwakenerOfSol, { entityTargets: "maximum" });
    game.untilIdle();
    expectFabCard(Prism, nimblismBlue).toBeIn("banished");
    expectFabPlayer(Prism).toHaveLife(13);
    Prism.activateAttack(physical);
    expectCombat(game).toHaveAttackPower(4);
  });
});
