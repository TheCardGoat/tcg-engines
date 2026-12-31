import { describe, it } from "vitest";
import {
  FabTestEngine,
  FAB_MANUAL_HARNESS,
  expectFabPlayer,
  expectFabCard,
} from "@tcg/flesh-and-blood-engine/testing";
import {
  eideticEndpointRed,
  eideticEndpointYellow,
  eideticEndpointBlue,
} from "./eidetic-endpoint.ts";
import { vyle } from "../heroes/vyle.ts";
import { dash } from "../heroes/dash.ts";
import { snatchRed } from "../actions/snatch.ts";
import { deathDealer } from "../weapons/death-dealer.ts";

describe("Eidetic Endpoint (OBK015) AAA", () => {
  describe.each([
    [eideticEndpointRed, 4],
    [eideticEndpointYellow, 3],
    [eideticEndpointBlue, 2],
  ] as const)("%s", (card, power) => {
    it("turns the other arsenal face up when loaded face up", () => {
      const game = FabTestEngine.start(
        {
          hero: vyle,
          hand: [],
          weapon1: [deathDealer],
          resourcePoints: 3,
          actionPoints: 1,
          deck: 6,
          deckTop: [card],
        },
        {
          hero: dash,
          hand: [],
          arsenal: [{ card: snatchRed, state: { faceDown: true } }],
          deck: 6,
          life: 20,
        },
        FAB_MANUAL_HARNESS,
      );
      const Vyle = game.as(vyle);
      const Dash = game.as(dash);
      Vyle.activate(vyle);
      game.untilIdle({ ordering: "listed" });
      expectFabCard(Dash, snatchRed).toBeFaceUp();
      Vyle.playAttack(card, { from: "arsenal" });
      game.closeCombat();
      expectFabPlayer(Vyle).toHaveAP(1);
      expectFabPlayer(Dash).toHaveLife(20 - power - 1);
    });
    it("putting it face down at end of turn leaves the other arsenal hidden", () => {
      const game = FabTestEngine.start(
        { hero: vyle, hand: [card], deck: 6, intellect: 0 },
        {
          hero: dash,
          hand: [],
          arsenal: [{ card: snatchRed, state: { faceDown: true } }],
          deck: 6,
          intellect: 0,
        },
        FAB_MANUAL_HARNESS,
      );
      const Vyle = game.as(vyle);
      const Dash = game.as(dash);
      Vyle.endTurn({ arsenalInstanceId: Vyle.cardIn("hand", card).instanceId });
      game.untilIdle();
      expectFabCard(Dash, snatchRed).toBeFaceDown();
    });
  });
});
