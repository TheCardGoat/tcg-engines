import { describe, it, expect } from "vite-plus/test";
import {
  GundamTestEngine,
  getLogsOfType,
  PLAYER_ONE,
  PLAYER_TWO,
  activeResources,
  restedResources,
  createMockUnit,
  createMockBase,
  createMockCommand,
  createMockPilot,
  expectSuccess,
  expectFailure,
} from "@tcg/gundam-engine";
import {
  describePlayLimits,
  describePilotBurst,
} from "../../../test-helpers/printed-play-test-helpers.ts";
import {
  expectPrivateLook,
  inspectionBase,
  inspectTopFirst,
} from "../../../test-helpers/deck-look-test-helpers.ts";
import { describePilotAlias } from "../../../test-helpers/printed-play-test-helpers.ts";
import { st12PleTwelve012 } from "./012-ple-twelve.ts";

/** @behavioral-proof complete */
describe("Ple-Twelve (ST12-012)", () => {
  describePlayLimits(st12PleTwelve012, 4, 1);
  describePilotBurst(st12PleTwelve012);
  describePilotAlias(st12PleTwelve012, "Marida Cruz");
  describe("【When Linked】Look at the top 2 cards of your deck and return 1 to the top. Place the remaining card into your trash. If there is a player with 3 or less Shields, add the card to your hand instead of returning it to your deck.", () => {
    function setup(own: number, enemy: number, linked = true) {
      const host = createMockUnit({ linkCondition: linked ? "[Marida Cruz]" : "[Not this Pilot]" });
      function fields(count: number) {
        return {
          shieldArea: Array.from({ length: count }, () => createMockUnit()),
          baseSection: [inspectionBase()],
        };
      }
      const game = GundamTestEngine.create(
        {
          play: [host],
          hand: [st12PleTwelve012],
          resourceArea: [...activeResources(1), ...restedResources(3)],
          deck: [createMockUnit(), createMockBase(), createMockPilot(), createMockCommand()],
          ...fields(own),
        },
        { ...fields(enemy), deck: 4 },
      );
      const p = game.asPlayer(PLAYER_ONE),
        op = game.asPlayer(PLAYER_TWO);
      const before = p.deckCount();
      expectSuccess(p.assignPilot(st12PleTwelve012, host));
      return { game, p, op, before };
    }
    it("does not look on an ordinary pairing", () => {
      const { p, before } = setup(2, 2, false);
      expect(p.getBoardView().pendingChoice).toBeUndefined();
      expect(p.deckCount()).toBe(before);
      expect(p.getCardsInZone("trash")).toHaveLength(0);
    });
    it("with four Shields each, keeps exactly one on top and trashes the other", () => {
      const { p, op } = setup(4, 4);
      const { prompt, index, size } = expectPrivateLook(p, op, 2);
      const [first, second] = prompt.revealedCardIds;
      expect(prompt.legalTutorCardIds).toEqual([]);
      expectFailure(
        p.resolveEffect({ deckLookAnswers: { [index]: { toTop: [first!, second!] } } }),
        "INVALID_DECK_LOOK_ROUTING",
      );
      expectSuccess(
        p.resolveEffect({ deckLookAnswers: { [index]: { toTop: [second!], toTrash: [first!] } } }),
      );
      expect(p.deckCount()).toBe(size - 1);
      expect(inspectTopFirst(p, op)[0]).toBe(second);
      expect(p.getCardsInZone("trash")).toEqual([first]);
      expect(p.getHand()).toEqual([]);
      expect(JSON.stringify(op.getView())).not.toContain(second);
    });
    it.each([
      [3, 4, 0],
      [4, 3, 1],
      [0, 0, 1],
    ])(
      "Q444–445 includes either player, excludes Bases (%i and %i Shields) and takes card %i without revealing it",
      (own, enemy, i) => {
        const { game, p, op } = setup(own, enemy);
        const { prompt, index, size } = expectPrivateLook(p, op, 2);
        const ids = prompt.revealedCardIds;
        expect(prompt.legalTutorCardIds).toEqual(ids);
        expectFailure(
          p.resolveEffect({ deckLookAnswers: { [index]: { toTrash: ids } } }),
          "INVALID_DECK_LOOK_TUTOR",
        );
        expectFailure(
          p.resolveEffect({
            deckLookAnswers: { [index]: { tutorCardId: ids[i]!, toTop: [ids[1 - i]!] } },
          }),
          "INVALID_DECK_LOOK_ROUTING",
        );
        expectSuccess(
          p.resolveEffect({
            deckLookAnswers: { [index]: { tutorCardId: ids[i]!, toTrash: [ids[1 - i]!] } },
          }),
        );
        expect(p.deckCount()).toBe(size - 2);
        expect(p.getCardsInZone("trash")).toEqual([ids[1 - i]]);
        expect(p.getHand()).toEqual([ids[i]]);
        expect(getLogsOfType(game, "gundam.effect.cardTutored", PLAYER_TWO)).toHaveLength(0);
        expect(getLogsOfType(game, "gundam.effect.cardTutored", PLAYER_ONE)).toHaveLength(1);
        expect(JSON.stringify(op.getView())).not.toContain(ids[i]);
      },
    );
  });
});
