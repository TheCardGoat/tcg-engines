import { expectEstablishedBlock } from "../../../test-helpers/keyword-behavior-test-helpers.ts";
import { describe, it, expect } from "vite-plus/test";
import {
  GundamTestEngine,
  PLAYER_ONE,
  PLAYER_TWO,
  activeResources,
  createMockUnit,
  createMockPilot,
  expectSuccess,
  expectFailure,
} from "@tcg/gundam-engine";
import { describePlayLimits } from "../../../test-helpers/printed-play-test-helpers.ts";
import { passTurnThroughPublicMoves } from "../../../test-helpers/legal-gameplay-test-helpers.ts";
import { gd06WaldfeldSGaiaGundam015 } from "./015-waldfeld-s-gaia-gundam.ts";

/** @behavioral-proof complete */
describe("Waldfeld's Gaia Gundam (GD06-015)", () => {
  describePlayLimits(gd06WaldfeldSGaiaGundam015, 5, 3);

  // The qualifying Pilot must be paired with this Unit. There is no separate target.
  describe("【During Pair･(Orb) Pilot】This Unit gains<Blocker>.", () => {
    function defense(mode: "paired" | "link" | "wrongTrait" | "other" | "none") {
      const pilot = createMockPilot({
        name: mode === "link" ? "Andrew Waldfeld" : "Unlinked",
        traits: mode === "wrongTrait" ? ["zaft"] : ["orb"],
      });
      const attacker = createMockUnit({ ap: 1, hp: 6 }),
        other = createMockUnit({ hp: 6 });
      const game = GundamTestEngine.create(
        {
          hand: [gd06WaldfeldSGaiaGundam015, pilot],
          play: [other],
          resourceArea: activeResources(5),
          deck: 6,
        },
        { play: [attacker], deck: 6 },
      );
      const p = game.asPlayer(PLAYER_ONE),
        op = game.asPlayer(PLAYER_TWO);
      expectSuccess(p.deployUnit(gd06WaldfeldSGaiaGundam015));
      expect(p.getCardZone(gd06WaldfeldSGaiaGundam015)).toBe(`battleArea:${PLAYER_ONE}`);
      if (mode !== "none") {
        const host = mode === "other" ? other : gd06WaldfeldSGaiaGundam015;
        const id = p.getHand()[0]!;
        expectSuccess(p.assignPilot(pilot, host));
        expect(p.getPilotId(host)).toBe(id);
      }
      passTurnThroughPublicMoves(game, PLAYER_ONE);
      expectSuccess(op.enterBattle(attacker, "direct"));
      return p;
    }
    it("can block with an Orb Pilot whose name is not a Link", () => {
      const p = defense("paired");
      expectSuccess(p.declareBlock(gd06WaldfeldSGaiaGundam015));
      expect(p.isExhausted(gd06WaldfeldSGaiaGundam015)).toBe(true);
    });
    it("can block with a matching linked Orb Pilot", () =>
      expectSuccess(defense("link").declareBlock(gd06WaldfeldSGaiaGundam015)));
    it("cannot block with a Pilot outside Orb", () =>
      expectFailure(
        defense("wrongTrait").declareBlock(gd06WaldfeldSGaiaGundam015),
        "CANNOT_BLOCK_DIRECT",
      ));
    it("ignores an Orb Pilot paired with a different Unit", () =>
      expectFailure(
        defense("other").declareBlock(gd06WaldfeldSGaiaGundam015),
        "CANNOT_BLOCK_DIRECT",
      ));
    it("cannot block with only its own Orb trait", () =>
      expectFailure(
        defense("none").declareBlock(gd06WaldfeldSGaiaGundam015),
        "CANNOT_BLOCK_DIRECT",
      ));
    it("keeps the block after losing the required condition", () =>
      expectEstablishedBlock(gd06WaldfeldSGaiaGundam015, { pilot: "orb" }));
  });
});
