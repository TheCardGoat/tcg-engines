import { describe, it, expect } from "vitest";
import {
  FabTestEngine,
  FAB_MANUAL_HARNESS,
  expectFabCard,
} from "@tcg/flesh-and-blood-engine/testing";
import {
  repeatReconnaissanceRed,
  repeatReconnaissanceYellow,
  repeatReconnaissanceBlue,
} from "./repeat-reconnaissance.ts";
import { bravo } from "../heroes/bravo.ts";
import { dash } from "../heroes/dash.ts";
import { uzuri } from "../heroes/uzuri.ts";
import { snatchRed } from "../actions/snatch.ts";
import { killConfirmedRed } from "../actions/kill-confirmed.ts";
import { nimblismBlue } from "../actions/nimblism.ts";

describe("Repeat Reconnaissance (MPA090) AAA", () => {
  describe.each([repeatReconnaissanceRed, repeatReconnaissanceYellow, repeatReconnaissanceBlue])(
    "%s",
    (card) => {
      it.each([
        [uzuri, 2, "accept", true],
        [uzuri, 1, "accept", false],
        [uzuri, 2, "decline", false],
        [bravo, 2, "accept", false],
      ] as const)(
        "checks hero %s and defender count %i before offering recovery, %s",
        (hero, count, optionals, recover) => {
          const game = FabTestEngine.start(
            {
              hero,
              hand: [card],
              graveyard: [snatchRed, killConfirmedRed],
              actionPoints: 1,
              deck: 6,
            },
            { hero: dash, hand: [nimblismBlue, nimblismBlue], life: 20, deck: 6 },
            FAB_MANUAL_HARNESS,
          );
          const Attacker = game.as(hero);
          const Dash = game.as(dash);
          Attacker.playAttack(card);
          if (count === 1) Dash.defendWith(nimblismBlue);
          else Dash.defendWith(nimblismBlue, nimblismBlue);
          game.closeCombat({ ordering: "listed", optionals, entityTargets: "maximum" });
          expectFabCard(Attacker, snatchRed).toBeIn("graveyard");
          if (recover) expect(Attacker.zone("deck")[0]).toBe(killConfirmedRed.canonicalId);
          else expectFabCard(Attacker, killConfirmedRed).toBeIn("graveyard");
        },
      );
    },
  );
});
