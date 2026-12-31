import { describe, it } from "vitest";
import {
  expectFabCard,
  expectFabPlayer,
  FAB_MANUAL_HARNESS,
  FabTestEngine,
} from "@tcg/flesh-and-blood-engine/testing";
import { dash } from "../heroes/dash.ts";
import { kassai } from "../heroes/kassai.ts";
import { snatchRed } from "../actions/snatch.ts";
import { sinkBelowRed } from "../defense-reactions/sink-below.ts";
import { sigilOfSolaceRed } from "../instants/sigil-of-solace.ts";
import { lungingPressBlue } from "../attack-reactions/lunging-press.ts";
import { vambraceOfDetermination } from "../equipment/vambrace-of-determination.ts";
import { standTallYellow } from "./stand-tall.ts";

/**
 * Stand Tall (MPW037) — Warrior Block, 3{d}.
 *
 * Printed: "While this is defending, whenever the attacking hero plays or
 * activates a reaction this chain link, this gets +2{d}."
 */

describe("Stand Tall (MPW037) AAA", () => {
  for (const kind of ["play", "activate", "both"]) {
    it("adds two defense per attacking hero reaction and resets in the graveyard, " + kind, () => {
      const game = FabTestEngine.start(
        {
          hero: kassai,
          hand: [snatchRed, lungingPressBlue],
          arms: [vambraceOfDetermination],
          resourcePoints: 2,
          actionPoints: 1,
          deck: 6,
        },
        { hero: dash, hand: [standTallYellow], life: 20, deck: 6 },
        FAB_MANUAL_HARNESS,
      );
      const Kassai = game.as(kassai);
      const Dash = game.as(dash);
      Kassai.playAttack(snatchRed);
      Dash.defendWith(standTallYellow);
      game.toReaction();
      expectFabCard(Dash, standTallYellow).toHaveDefense(3);
      if (kind !== "activate") {
        Kassai.must.playReaction(lungingPressBlue);
        game.passBoth();
        game.passBoth();
        expectFabCard(Dash, standTallYellow).toHaveDefense(5);
      }
      if (kind !== "play") {
        Kassai.activate(vambraceOfDetermination);
        game.passBoth();
        game.passBoth();
        expectFabCard(Dash, standTallYellow).toHaveDefense(kind === "both" ? 7 : 5);
      }
      game.closeCombat({ optionals: "decline", ordering: "listed" });
      expectFabPlayer(Dash).toHaveLife(20);
      expectFabCard(Dash, standTallYellow).toBeIn("graveyard").toHaveDefense(3);
    });
  }

  it("ignores the attacker's instant and the defending hero's reaction", () => {
    const game = FabTestEngine.start(
      { hero: kassai, hand: [snatchRed, sigilOfSolaceRed], life: 15, actionPoints: 1, deck: 6 },
      { hero: dash, hand: [standTallYellow, sinkBelowRed], life: 20, deck: 6 },
      FAB_MANUAL_HARNESS,
    );
    const Kassai = game.as(kassai);
    const Dash = game.as(dash);
    Kassai.playAttack(snatchRed);
    Dash.defendWith(standTallYellow);
    game.toReaction();
    Kassai.play(sigilOfSolaceRed);
    game.passBoth();
    expectFabPlayer(Kassai).toHaveLife(18);
    expectFabCard(Dash, standTallYellow).toHaveDefense(3);
    game.toReaction("defender");
    Dash.must.playReaction(sinkBelowRed);
    game.passBoth();
    expectFabCard(Dash, standTallYellow).toHaveDefense(3);
    game.closeCombat({ optionals: "decline", ordering: "listed" });
    expectFabPlayer(Dash).toHaveLife(20);
  });

  it("timing: defends for its printed 3{d}", () => {
    const game = FabTestEngine.start(
      {
        hero: kassai,
        hand: [snatchRed],
        resourcePoints: 1,
        actionPoints: 1,
        deck: 6,
      },
      { hero: dash, hand: [standTallYellow], life: 20, deck: 6 },
      { ...FAB_MANUAL_HARNESS, firstPlayer: kassai },
    );
    const Kassai = game.as(kassai);
    const Dash = game.as(dash);

    Kassai.playAttack(snatchRed);
    game.advanceUntil({ stopAt: "defend", optionals: "decline" });
    Dash.defendWith(standTallYellow);
    game.closeCombat({ optionals: "decline", ordering: "listed" });

    // 4 power vs 3{d} — 1 damage.
    expectFabPlayer(Dash).toHaveLife(19);
    expectFabCard(Dash, standTallYellow).toBeIn("graveyard");
  });
});
