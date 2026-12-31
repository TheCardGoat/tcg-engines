import { visibleNumbers } from "../../../test-helpers/visible-zone-test-helpers.ts";
import { describe, it, expect } from "vite-plus/test";
import {
  GundamTestEngine,
  PLAYER_ONE,
  PLAYER_TWO,
  activeResources,
  restedResources,
  createMockUnit,
  createMockCommand,
  createMockPilot,
  expectSuccess,
  expectFailure,
} from "@tcg/gundam-engine";
import { describePlayLimits } from "../../../test-helpers/printed-play-test-helpers.ts";
import {
  expectPrivateLook,
  inspectionBase,
  inspectTopFirst,
} from "../../../test-helpers/deck-look-test-helpers.ts";
import { expectHighManeuverAbility } from "../../../test-helpers/keyword-behavior-test-helpers.ts";
import { gd06GundamBael034 } from "./034-gundam-bael.ts";

/** @behavioral-proof complete */
describe("Gundam Bael (GD06-034)", () => {
  describePlayLimits(gd06GundamBael034, 7, 6);
  describe("<High-Maneuver>", () => {
    it("prevents a block", () => expectHighManeuverAbility(gd06GundamBael034));
  });
  describe("【Deploy】If there are 4 or more (Gjallarhorn) cards in your trash, look at the top 4 cards of your deck. You may deploy 1 (Gjallarhorn)/(Tekkadan) Unit card that is Lv.6 or lower among them. Return the remaining cards randomly to the bottom of your deck.", () => {
    function setup(count = 4) {
      const extra = createMockUnit({ traits: ["gjallarhorn"], level: 1 });
      const matching = (trait: string) =>
        createMockUnit({
          level: 6,
          cost: 8,
          traits: [trait],
          effects: [
            {
              type: "triggered",
              activation: { timing: ["deploy"] },
              directives: [{ action: { action: "draw", count: 1 } }],
              sourceText: "【Deploy】Draw 1.",
            },
          ],
        });
      const game = GundamTestEngine.create(
        {
          hand: [gd06GundamBael034],
          resourceArea: [...activeResources(6), ...restedResources(1)],
          trash: [
            ...Array.from({ length: count }, () => createMockCommand({ traits: ["gjallarhorn"] })),
            createMockUnit(),
          ],
          baseSection: [inspectionBase()],
          deck: [
            extra,
            createMockPilot({ traits: ["tekkadan"] }),
            createMockUnit({ level: 7, traits: ["gjallarhorn"] }),
            matching("tekkadan"),
            matching("gjallarhorn"),
          ],
        },
        { deck: 5 },
      );
      const p = game.asPlayer(PLAYER_ONE),
        op = game.asPlayer(PLAYER_TWO);
      const deck = p.deckCount();
      expectSuccess(p.deployUnit(gd06GundamBael034));
      return { p, op, deck, extra };
    }
    it.each([0, 1])(
      "Q505-506 deploys either trait for free and triggers Deploy, choice %i",
      (i) => {
        const { p, op, extra } = setup();
        const { prompt, index } = expectPrivateLook(p, op, 4);
        expect(prompt.tutorDestination).toBe("battleArea");
        expect(prompt.legalTutorCardIds).toEqual(prompt.revealedCardIds.slice(0, 2));
        const id = prompt.legalTutorCardIds[i]!;
        expectSuccess(p.resolveEffect({ deckLookAnswers: { [index]: { tutorCardId: id } } }));
        expect(p.getCardsInZone("battleArea")).toHaveLength(2);
        expect(p.getVisibleCard(id)).toMatchObject({ exhausted: false });
        expect(visibleNumbers(p, "hand")).toEqual([extra.cardNumber]);
        expect(new Set(inspectTopFirst(p, op))).toEqual(
          new Set(prompt.revealedCardIds.filter((x) => x !== id)),
        );
        expectFailure(p.enterBattle(id, "direct"), "CANNOT_ATTACK");
        expect(p.getCardsInZone("resourceArea").every((r) => p.isExhausted(r))).toBe(true);
      },
    );
    it("Q507 requires the look and permits declining the deployment", () => {
      const { p, op } = setup(5);
      const check = expectPrivateLook(p, op, 4);
      check.rejectInvalid();
      check.randomBottom();
      expect(p.getCardsInZone("battleArea")).toHaveLength(1);
      expect(p.getHand()).toHaveLength(0);
    });
    it("rejects a matching Pilot, a level 7 Unit and the eligible fifth card outside the look", () => {
      const { p, op } = setup();
      const check = expectPrivateLook(p, op, 4);
      for (const id of [...check.prompt.revealedCardIds.slice(2), "outside-look"])
        expectFailure(check.select(id), "INVALID_DECK_LOOK_TUTOR");
      check.randomBottom();
    });
    it("does not look with only three Gjallarhorn cards among four cards in trash", () => {
      const { p, deck } = setup(3);
      expect(p.getBoardView().pendingChoice).toBeUndefined();
      expect(p.deckCount()).toBe(deck);
    });
  });
});
