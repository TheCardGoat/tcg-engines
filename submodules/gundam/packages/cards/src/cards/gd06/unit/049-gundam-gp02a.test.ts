import { describe, it, expect } from "vite-plus/test";
import {
  GundamTestEngine,
  PLAYER_ONE,
  PLAYER_TWO,
  createMockUnit,
  createMockBase,
  createMockPilot,
  expectSuccess,
  expectFailure,
} from "@tcg/gundam-engine";
import { describePlayLimits } from "../../../test-helpers/printed-play-test-helpers.ts";
import { expectPrivateLook } from "../../../test-helpers/deck-look-test-helpers.ts";
import { gd06GundamGp02a049 } from "./049-gundam-gp02a.ts";

/** @behavioral-proof complete */
describe("Gundam GP02A (GD06-049)", () => {
  describePlayLimits(gd06GundamGp02a049, 5, 4);
  describe("【When Paired】If there are 10 or more (Zeon) Unit cards in your trash, destroy every enemy player's Base.", () => {
    function setup(count = 10, withBase = true) {
      const opposing = createMockBase({ hp: 9 }),
        own = createMockBase({ hp: 5 });
      const pilot = createMockPilot({ level: 0, cost: 0 });
      const game = GundamTestEngine.create(
        {
          play: [gd06GundamGp02a049],
          hand: [pilot],
          baseSection: [own],
          deck: 4,
          trash: [
            ...Array.from({ length: count }, () => createMockUnit({ traits: ["zeon"] })),
            createMockPilot({ traits: ["zeon"] }),
            createMockUnit({ traits: ["other"] }),
          ],
        },
        {
          baseSection: withBase ? [opposing] : [],
          shieldArea: [createMockUnit()],
          deck: 5,
          trash: [createMockUnit({ traits: ["zeon"] })],
        },
      );
      const p = game.asPlayer(PLAYER_ONE),
        op = game.asPlayer(PLAYER_TWO);
      const shields = op.shieldCount();
      expectSuccess(p.assignPilot(pilot, gd06GundamGp02a049));
      expect(p.getBoardView().pendingChoice).toBeUndefined();
      expect(p.getCardZone(own)).toBe(`baseSection:${PLAYER_ONE}`);
      expect(op.shieldCount()).toBe(shields);
      return { p, op, opposing };
    }
    it.each([10, 11])(
      "destroys the enemy Base with %i Zeon Unit cards in its controller's trash",
      (count) => {
        const { op, opposing } = setup(count);
        expect(op.getCardZone(opposing)).toBe(`trash:${PLAYER_TWO}`);
        expect(op.getDamage(opposing)).toBe(0);
      },
    );
    it("counts neither other traits nor Pilots nor enemy cards at the threshold", () => {
      const { op, opposing } = setup(9);
      expect(op.getCardZone(opposing)).toBe(`baseSection:${PLAYER_TWO}`);
    });
    it("does not destroy a Shield if the opponent has no Base", () => {
      expect(setup(10, false).op.getCardsInZone("trash")).toHaveLength(1);
    });
  });
  describe("【Destroyed】Look at the top 3 cards of your deck. You may reveal 1 (Delaz Fleet) Unit card among them and add it to your hand. Place the remaining cards into your trash.", () => {
    function destroyed() {
      const enemy = createMockUnit({ ap: 3, hp: 7 });
      const match = () => createMockUnit({ traits: ["delaz fleet"] });
      const game = GundamTestEngine.create(
        { play: [enemy], deck: 4 },
        {
          play: [{ card: gd06GundamGp02a049, exhausted: true }],
          deck: [
            match(),
            createMockUnit({ traits: ["zeon"] }),
            createMockPilot({ traits: ["delaz fleet"] }),
            match(),
          ],
        },
      );
      const p = game.asPlayer(PLAYER_TWO),
        op = game.asPlayer(PLAYER_ONE);
      const source = p.getCardsInZone("battleArea")[0]!;
      expectSuccess(op.enterBattle(enemy, source));
      expectSuccess(p.passBlock());
      expectSuccess(p.passBattleAction());
      expectSuccess(op.passBattleAction());
      expect(p.getCardZone(gd06GundamGp02a049)).toBe(`trash:${PLAYER_TWO}`);
      return { p, source, ...expectPrivateLook(p, op, 3) };
    }
    it.each([true, false])(
      "Q515 looks at all three, optionally takes one, trashes every other card (take %s)",
      (take) => {
        const { p, source, prompt, index } = destroyed();
        expect(prompt).toMatchObject({
          returnMode: "trash",
          legalTutorCardIds: [prompt.revealedCardIds[0]],
        });
        const id = prompt.revealedCardIds[0]!;
        const toTrash = prompt.revealedCardIds.filter((c) => !take || c !== id);
        expectSuccess(
          p.resolveEffect({
            deckLookAnswers: { [index]: { ...(take ? { tutorCardId: id } : {}), toTrash } },
          }),
        );
        expect(p.deckCount()).toBe(1);
        expect(p.getHand()).toEqual(take ? [id] : []);
        expect(p.getCardsInZone("trash")).toEqual([source, ...toTrash]);
      },
    );
    it("requires the look, rejects invalid choices and forbids keeping a remainder on top", () => {
      const { p, prompt, index, rejectInvalid, select } = destroyed();
      const ids = prompt.revealedCardIds;
      rejectInvalid();
      for (const id of ids.slice(1)) expectFailure(select(id), "INVALID_DECK_LOOK_TUTOR");
      expectFailure(select(ids[0]), "INCOMPLETE_DECK_LOOK_ROUTING");
      expectFailure(
        p.resolveEffect({
          deckLookAnswers: { [index]: { toTop: [ids[2]!], toTrash: ids.slice(0, 2) } },
        }),
        "INVALID_DECK_LOOK_ROUTING",
      );
      expectSuccess(p.resolveEffect({ deckLookAnswers: { [index]: { toTrash: [...ids] } } }));
      expect(p.deckCount()).toBe(1);
    });
  });
});
