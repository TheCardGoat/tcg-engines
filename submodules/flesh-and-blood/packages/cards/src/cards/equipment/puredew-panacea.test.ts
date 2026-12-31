import { describe, it } from "vitest";
import {
  FabTestEngine,
  FAB_MANUAL_HARNESS,
  expectFabPlayer,
  expectFabCard,
  fabToken,
} from "@tcg/flesh-and-blood-engine/testing";
import { puredewPanacea } from "./puredew-panacea.ts";
import { arakni } from "../heroes/arakni.ts";
import { dash } from "../heroes/dash.ts";

describe("Puredew Panacea (MPA132) AAA", () => {
  it.each([true, false])("heals only when curing a disease, infected = %s", (infected) => {
    const game = FabTestEngine.start(
      {
        hero: arakni,
        life: 14,
        hand: [],
        weapon2: [puredewPanacea],
        arena: [fabToken(infected ? "inertia" : "might")],
        actionPoints: 1,
        deck: 6,
      },
      { hero: dash, hand: [], deck: 6 },
      FAB_MANUAL_HARNESS,
    );
    const Arakni = game.as(arakni);
    Arakni.activate(puredewPanacea);
    game.untilIdle();
    expectFabPlayer(Arakni)
      .toHaveLife(infected ? 15 : 14)
      .toHaveAP(1)
      .toHaveTokenCount("inertia", 0)
      .toHaveTokenCount("might", infected ? 0 : 1);
    expectFabCard(Arakni, puredewPanacea).toBeIn("graveyard");
  });
});
