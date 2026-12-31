import { describe, it } from "vitest";
import {
  FabTestEngine,
  FAB_MANUAL_HARNESS,
  expectFabPlayer,
  expectFabToken,
  fabToken,
} from "@tcg/flesh-and-blood-engine/testing";
import { curativeCeremonyRed } from "./curative-ceremony.ts";
import { bravo } from "../heroes/bravo.ts";
import { dash } from "../heroes/dash.ts";

describe("Curative Ceremony (FAB529) AAA", () => {
  it.each([
    [false, false],
    [false, true],
    [true, false],
    [true, true],
  ] as const)(
    "lets each eligible hero cure one disease, controller %s, opponent %s",
    (self, other) => {
      const game = FabTestEngine.start(
        {
          hero: bravo,
          hand: [curativeCeremonyRed],
          arena: self ? [fabToken("inertia"), fabToken("exertion")] : [],
          deck: 6,
          actionPoints: 1,
        },
        {
          hero: dash,
          hand: [],
          life: 20,
          deck: 6,
          arena: other ? [fabToken("frailty"), fabToken("bloodrot-pox")] : [],
        },
        FAB_MANUAL_HARNESS,
      );
      const Bravo = game.as(bravo);
      const Dash = game.as(dash);
      Bravo.exec({
        move: "begin-play",
        payload: { instanceId: Bravo.findCardInZone("hand", curativeCeremonyRed) },
      });
      if (self) Bravo.targetRequired(Bravo.cardIn("arena", fabToken("inertia")));
      if (other) Dash.targetRequired(Dash.cardIn("arena", fabToken("frailty")));
      const count = Number(self) + Number(other);
      const mode = curativeCeremonyRed.canonicalId + ":cure:";
      if (count === 1) Bravo.chooseOptions(mode + "power");
      if (count === 2) Bravo.chooseOptions(mode + "power", mode + "speed");
      game.closeCombat({ ordering: "listed" });
      expectFabToken(game, "inertia").toHaveCount(0);
      expectFabToken(game, "frailty").toHaveCount(0);
      expectFabToken(game, "exertion").toHaveCount(self ? 1 : 0);
      expectFabToken(game, "bloodrot-pox").toHaveCount(other ? 1 : 0);
      expectFabPlayer(Dash).toHaveLife(count ? 14 : 16);
      expectFabPlayer(Bravo).toHaveAP(count === 2 ? 1 : 0);
    },
  );
});
