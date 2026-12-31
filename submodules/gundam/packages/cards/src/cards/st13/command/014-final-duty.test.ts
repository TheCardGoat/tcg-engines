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
import { describeCommandLimits } from "../../../test-helpers/printed-play-test-helpers.ts";
import {
  expectPrivateLook,
  inspectionBase,
  inspectTopFirst,
} from "../../../test-helpers/deck-look-test-helpers.ts";
import { st13FinalDuty014 } from "./014-final-duty.ts";

/** @behavioral-proof complete */
describe("Final Duty (ST13-014)", () => {
  describeCommandLimits(st13FinalDuty014, 6, 2, "main");
  describe("【Main】Choose 1 of your Units. Destroy it. If you do, look at the top 4 cards of your deck. You may deploy 1 Unit card that is Lv.4 or lower among them. Return the remaining cards randomly to the bottom of your deck.", () => {
    function setup(protectedUnit = false, none = false) {
      const ally = createMockUnit({
        effects: [
          {
            type: "activated",
            activation: { timing: ["activate:main"] },
            directives: [
              {
                action: {
                  action: "preventDestroy",
                  target: { owner: "self", cardType: "unit" },
                  duration: "thisTurn",
                },
              },
            ],
            sourceText: "Protect this Unit.",
          },
        ],
      });
      const eligible = createMockUnit({
        level: 4,
        cost: 5,
        effects: [
          {
            type: "triggered",
            activation: { timing: ["deploy"] },
            directives: [{ action: { action: "draw", count: 1 } }],
            sourceText: "【Deploy】Draw 1.",
          },
        ],
      });
      const extra = createMockUnit({ level: 1 });
      const game = GundamTestEngine.create(
        {
          hand: [st13FinalDuty014],
          play: none ? [] : [ally],
          resourceArea: [...activeResources(2), ...restedResources(4)],
          baseSection: [inspectionBase()],
          deck: [
            extra,
            createMockUnit({ level: 5 }),
            createMockPilot({ level: 2 }),
            createMockCommand({ level: 1 }),
            eligible,
          ],
        },
        { play: [createMockUnit()], deck: 5 },
      );
      const p = game.asPlayer(PLAYER_ONE),
        op = game.asPlayer(PLAYER_TWO);
      if (protectedUnit) expectSuccess(p.activateAbility(ally, 0));
      const id = p.getCardsInZone("battleArea")[0]!;
      const deck = p.deckCount();
      function start() {
        expectSuccess(p.playCommand(st13FinalDuty014, { targets: [id] }));
        expect(p.getCardZone(ally)).toBe(`trash:${PLAYER_ONE}`);
        return expectPrivateLook(p, op, 4);
      }
      return { p, op, id, ally, deck, start, extra };
    }
    it("Q460-461 destroys first, deploys a level 4 Unit free, then triggers Deploy", () => {
      const { p, op, start, extra } = setup();
      const { prompt, select } = start();
      const choice = prompt.revealedCardIds[0]!;
      expect(prompt).toMatchObject({ tutorDestination: "battleArea", legalTutorCardIds: [choice] });
      expectSuccess(select(choice));
      expect(p.getCardsInZone("battleArea")).toEqual([choice]);
      expect(visibleNumbers(p, "hand")).toEqual([extra.cardNumber]);
      expect(new Set(inspectTopFirst(p, op))).toEqual(new Set(prompt.revealedCardIds.slice(1)));
      expect(p.getCardZone(st13FinalDuty014)).toBe(`trash:${PLAYER_ONE}`);
      expect(p.getCardsInZone("resourceArea").every((id) => p.isExhausted(id))).toBe(true);
      expectFailure(p.enterBattle(choice, "direct"), "CANNOT_ATTACK");
    });
    it("rejects a fifth card, a level 5 Unit, a Command and a Pilot but permits declining the deployment", () => {
      const { p, start } = setup();
      const check = start();
      check.rejectInvalid();
      for (const id of [...check.prompt.revealedCardIds.slice(1), "outside-look"])
        expectFailure(check.select(id), "INVALID_DECK_LOOK_TUTOR");
      check.randomBottom();
      expect(p.getCardsInZone("battleArea")).toEqual([]);
      expect(p.getCardZone(st13FinalDuty014)).toBe(`trash:${PLAYER_ONE}`);
    });
    it("requires a friendly Unit and withholds the look until that Unit is destroyed", () => {
      const { p, op, id } = setup();
      expectSuccess(p.playCommand(st13FinalDuty014));
      expect(p.getBoardView().pendingChoice).toMatchObject({
        kind: "targetSelection",
        legalTargetIds: [id],
      });
      expectFailure(
        p.resolveEffect({ targets: [op.getCardsInZone("battleArea")[0]!] }),
        "ILLEGAL_TARGET",
      );
      expectSuccess(p.resolveEffect({ targets: [id] }));
      expect(p.getCardZone(id)).toBe(`trash:${PLAYER_ONE}`);
      expectPrivateLook(p, op, 4).randomBottom();
    });
    it("cannot be played without a friendly Unit", () => {
      expectFailure(setup(false, true).p.playCommand(st13FinalDuty014), "NO_LEGAL_TARGETS");
    });
    it("5-20-1 skips the look if the Unit is not destroyed", () => {
      const { p, id, deck } = setup(true);
      expectSuccess(p.playCommand(st13FinalDuty014, { targets: [id] }));
      expect(p.getBoardView().pendingChoice).toBeUndefined();
      expect(p.deckCount()).toBe(deck);
      expect(p.getCardsInZone("battleArea")).toEqual([id]);
      expect(p.getCardZone(st13FinalDuty014)).toBe(`trash:${PLAYER_ONE}`);
    });
  });
});
