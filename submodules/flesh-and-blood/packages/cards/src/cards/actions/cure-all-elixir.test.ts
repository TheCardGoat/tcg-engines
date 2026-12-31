import { describe, it } from "vitest";
import {
  FabTestEngine,
  FAB_MANUAL_HARNESS,
  expectFabPlayer,
  expectCombat,
  fabToken,
} from "@tcg/flesh-and-blood-engine/testing";
import { cureAllElixir } from "./cure-all-elixir.ts";
import { arakni } from "../heroes/arakni.ts";
import { dash } from "../heroes/dash.ts";
import { snatchRed } from "../actions/snatch.ts";

describe("Cure-All Elixir (OBK256) AAA", () => {
  it.each(["accept", "decline"] as const)(
    "pumps the next attack independent of the cure choice %s",
    (optionals) => {
      const game = FabTestEngine.start(
        {
          hero: arakni,
          life: 14,
          hand: [cureAllElixir, snatchRed],
          arena: [fabToken("inertia")],
          resourcePoints: 1,
          actionPoints: 1,
          deck: 6,
        },
        { hero: dash, hand: [], deck: 6 },
        FAB_MANUAL_HARNESS,
      );
      const Arakni = game.as(arakni);
      Arakni.play(cureAllElixir);
      game.untilIdle({ optionals });
      expectFabPlayer(Arakni)
        .toHaveLife(optionals === "accept" ? 15 : 14)
        .toHaveAP(1)
        .toHaveTokenCount("inertia", optionals === "accept" ? 0 : 1);
      Arakni.playAttack(snatchRed);
      expectCombat(game).toHaveAttackPower(7);
    },
  );
});
