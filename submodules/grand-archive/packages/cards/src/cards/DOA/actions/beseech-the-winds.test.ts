import { describe, expect, it } from "vitest";
import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import {
  createClassBonusTestChampion,
  enableAllTestElements,
} from "../../../testing/class-bonus-test-champion.ts";
import { answerDecision, passEffectsStack } from "../../../testing/decisions.ts";
import { restoreImbuedEntry } from "../../../testing/imbued-entry.ts";
import { igniteFate } from "../../AMB/actions/ignite-fate.ts";
import { dragonsDawn } from "../../AMB/weapons/dragons-dawn.ts";
import { trainingSword } from "../../AMB/weapons/training-sword.ts";
import { inertSword } from "../../DTR/weapons/inert-sword.ts";
import { coronalOfRejuvenation } from "../../P24/items/coronal-of-rejuvenation.ts";
import { dusksoulStone } from "../../P24/items/dusksoul-stone.ts";
import { elysianOrphan } from "../../PRD/allies/elysian-orphan.ts";
import { venousCore } from "../../PRD/items/venous-core.ts";
import { vernalTalisman } from "../../RDO/items/vernal-talisman.ts";
import { woodlandSquirrels } from "../allies/woodland-squirrels.ts";
import { baubleOfMending } from "../items/bauble-of-mending.ts";
import { channelingStone } from "../items/channeling-stone.ts";
import { beseechTheWinds } from "./beseech-the-winds.ts";
import { favorableWinds } from "./favorable-winds.ts";
import { sparkAlight } from "./spark-alight.ts";

/** @covers 8qW1koLOK6-a1 */
describe("Beseech the Winds materializes from its controller's deck and still pays memory", () => {
  for (const paid of [false, true])
    it(`memory cost=${paid ? 1 : 0}`, () => {
      const champion = createClassBonusTestChampion(beseechTheWinds, false, "activation-discount"),
        game = GrandArchiveTestEngine.startFixture({
          playerOne: {
            champion,
            zones: {
              hand: [beseechTheWinds, woodlandSquirrels, woodlandSquirrels, woodlandSquirrels],
              "material-deck": [trainingSword, baubleOfMending],
              banishment: [trainingSword],
            },
          },
          playerTwo: { champion, zones: { "material-deck": [trainingSword] } },
        });
      const p = game.player("player-one"),
        q = game.player("player-two"),
        target = p.card(paid ? baubleOfMending : trainingSword, { zone: "material-deck" }),
        before = game.state;
      expect(() => p.materialize(target)).toThrow();
      expect(game.state).toEqual(before);
      expect(() =>
        p.activate(beseechTheWinds, {
          reservePayment: p
            .cards(woodlandSquirrels, { zone: "hand" })
            .slice(0, 2)
            .map((c) => ({ kind: "card", cardId: c.objectId })),
        }),
      ).toThrow();
      expect(game.state).toEqual(before);
      p.activate(beseechTheWinds, {
        reservePayment: p
          .cards(woodlandSquirrels, { zone: "hand" })
          .map((c) => ({ kind: "card", cardId: c.objectId })),
      });
      passEffectsStack(game);
      const choice = game.state;
      for (const bad of [
        q.card(trainingSword),
        p.card(trainingSword, { zone: "banishment" }),
        p.card(champion),
      ]) {
        expect(() => answerDecision(game, "resolve-effect-choice", [bad.objectId])).toThrow();
        expect(game.state).toEqual(choice);
      }
      answerDecision(game, "resolve-effect-choice", [target.objectId]);
      expect(game.state.objects[target.objectId]!.zone).toBe("material-deck");
      expect(p.zone("memory")).toHaveLength(3);
      expect(game.state.decision).toMatchObject({
        kind: "announce-effect-materialization",
        playerId: p.id,
        payCosts: true,
      });
      answerDecision(game, "announce-effect-materialization", {});
      expect(p.zone("memory")).toHaveLength(paid ? 2 : 3);
      expect(
        p.zone("banishment").filter((c) => c.definitionId === woodlandSquirrels.canonicalId),
      ).toHaveLength(paid ? 1 : 0);
      expect(game.state.objects[target.objectId]!.zone).toBe("effects-stack");
      passEffectsStack(game);
      expect(game.state.objects[target.objectId]!.zone).toBe("field");
      expect(q.card(trainingSword, { zone: "material-deck" })).toBeDefined();
      expect(p.card(beseechTheWinds, { zone: "graveyard" })).toBeDefined();
    });
});

describe("Beseech the Winds checks additional costs before a mandatory search", () => {
  for (const actor of ["p1", "p2"]) {
    for (const alternative of [false, true]) {
      it(`${actor}: no legal payment for the extra cost, alternative=${alternative}`, () => {
        const champion = enableAllTestElements(
          createClassBonusTestChampion(beseechTheWinds, false, "activation-discount"),
        );
        const unavailable = [
          inertSword,
          dragonsDawn,
          venousCore,
          dusksoulStone,
          coronalOfRejuvenation,
          vernalTalisman,
        ];
        const other = actor === "p1" ? "p2" : "p1";
        const owner = {
          id: actor,
          champion,
          zones: {
            hand: [
              beseechTheWinds,
              woodlandSquirrels,
              woodlandSquirrels,
              woodlandSquirrels,
              woodlandSquirrels,
            ],
            "material-deck": [...unavailable, ...(alternative ? [trainingSword] : [])],
            graveyard: [woodlandSquirrels, sparkAlight, sparkAlight],
            field: [woodlandSquirrels],
          },
        };
        // The two allies are in different graveyards. Neither the opposing ally
        // on the field nor the opposing Fire card can pay the controller's cost.
        const opponent = {
          id: other,
          champion,
          zones: { field: [elysianOrphan], graveyard: [woodlandSquirrels, sparkAlight] },
        };
        const game = GrandArchiveTestEngine.startFixture({
          firstPlayer: actor === "p1" ? "playerOne" : "playerTwo",
          playerOne: actor === "p1" ? owner : opponent,
          playerTwo: actor === "p1" ? opponent : owner,
        });
        const player = game.player(actor);
        player.activate(beseechTheWinds, {
          reservePayment: player
            .zone("hand")
            .filter((c) => c.definitionId === woodlandSquirrels.canonicalId)
            .slice(0, 3)
            .map((c) => ({ kind: "card", cardId: c.objectId })),
        });
        passEffectsStack(game);
        const restored = restoreImbuedEntry(game),
          p = restored.player(actor);
        if (alternative) {
          const before = restored.state;
          for (const card of unavailable) {
            expect(
              () => answerDecision(restored, "resolve-effect-choice", [p.card(card).objectId]),
              card.slug,
            ).toThrow();
            expect(restored.state).toEqual(before);
          }
          expect(() => answerDecision(restored, "resolve-effect-choice", [])).toThrow();
          answerDecision(restored, "resolve-effect-choice", [p.card(trainingSword).objectId]);
          answerDecision(restored, "announce-effect-materialization", {});
          passEffectsStack(restored);
          expect(p.card(trainingSword, { zone: "field" })).toBeDefined();
        }
        expect(restored.state.decision).toBeNull();
        expect(restored.state.stack).toHaveLength(0);
        expect(p.zone("material-deck")).toHaveLength(unavailable.length);
        expect(p.zone("memory")).toHaveLength(3);
        expect(p.zone("hand")).toHaveLength(1);
        expect(p.zone("banishment")).toHaveLength(0);
        expect(p.card(beseechTheWinds, { zone: "graveyard" })).toBeDefined();
      });
    }
  }

  for (const card of [inertSword, dragonsDawn, venousCore, dusksoulStone]) {
    it(`keeps ${card.slug} when the additional cost can be paid`, () => {
      const champion = enableAllTestElements(
        createClassBonusTestChampion(beseechTheWinds, false, "activation-discount"),
      );
      const game = GrandArchiveTestEngine.startFixture({
        playerOne: {
          champion,
          zones: {
            hand: [beseechTheWinds, ...Array.from({ length: 5 }, () => woodlandSquirrels)],
            "material-deck": [card, trainingSword],
            field: [elysianOrphan],
            graveyard: [sparkAlight, sparkAlight, sparkAlight],
          },
        },
        playerTwo: { champion, zones: { graveyard: [woodlandSquirrels, woodlandSquirrels] } },
      });
      const p = game.player("player-one"),
        q = game.player("player-two");
      const target = p.card(card);
      p.activate(beseechTheWinds, {
        reservePayment: p
          .cards(woodlandSquirrels)
          .slice(0, 3)
          .map((c) => ({ kind: "card", cardId: c.objectId })),
      });
      passEffectsStack(game);
      answerDecision(game, "resolve-effect-choice", [target.objectId]);
      const before = game.state;
      expect(() => answerDecision(game, "announce-effect-materialization", false)).toThrow();
      expect(() => answerDecision(game, "announce-effect-materialization", {})).toThrow();
      expect(game.state).toEqual(before);
      const payment =
        card === inertSword
          ? { reservePayment: p.zone("hand").map((c) => ({ kind: "card", cardId: c.objectId })) }
          : {
              costSelections: [
                (card === dragonsDawn
                  ? p.cards(sparkAlight)
                  : card === venousCore
                    ? p.cards(elysianOrphan)
                    : q.cards(woodlandSquirrels)
                ).map((c) => c.objectId),
              ],
            };
      answerDecision(game, "announce-effect-materialization", payment);
      passEffectsStack(game);
      expect(game.state.objects[target.objectId]?.zone).toBe("field");
      expect(p.card(trainingSword, { zone: "material-deck" })).toBeDefined();
      expect(p.zone("memory")).toHaveLength(
        card === inertSword ? 5 : card === dusksoulStone ? 3 : 2,
      );
      if (card === venousCore) expect(p.card(elysianOrphan, { zone: "graveyard" })).toBeDefined();
      if (card === dragonsDawn)
        expect(p.cards(sparkAlight, { zone: "banishment" })).toHaveLength(3);
      if (card === dusksoulStone) expect(q.zone("banishment")).toHaveLength(2);
      expect(game.state.decision).toBeNull();
    });
  }

  for (const spare of [false, true]) {
    it(`cannot spend Ignite Fate on Floating Memory and Dragon's Dawn together, spare=${spare}`, () => {
      const champion = enableAllTestElements(
        createClassBonusTestChampion(beseechTheWinds, false, "activation-discount"),
      );
      const game = GrandArchiveTestEngine.startFixture({
        playerOne: {
          champion,
          zones: {
            hand: [beseechTheWinds],
            field: [channelingStone, channelingStone],
            "material-deck": [dragonsDawn, trainingSword],
            graveyard: [igniteFate, sparkAlight, sparkAlight, ...(spare ? [favorableWinds] : [])],
          },
        },
        playerTwo: { champion },
      });
      const p = game.player("player-one");
      for (const stone of p.cards(channelingStone)) {
        p.activateAbility(stone, "EBWWwvSxr3-a1");
        passEffectsStack(game);
      }
      p.activate(beseechTheWinds);
      passEffectsStack(game);
      expect(p.zone("memory")).toHaveLength(0);
      const dawn = p.card(dragonsDawn),
        sword = p.card(trainingSword);
      const choice = game.state;
      if (spare) {
        answerDecision(game, "resolve-effect-choice", [dawn.objectId]);
        const costSelections = [
          [p.card(igniteFate), ...p.cards(sparkAlight)].map((c) => c.objectId),
        ];
        const before = game.state;
        expect(() =>
          answerDecision(game, "announce-effect-materialization", {
            floatingMemoryCardIds: [p.card(igniteFate).objectId],
            costSelections,
          }),
        ).toThrow();
        expect(game.state).toEqual(before);
        const exact = { floatingMemoryCardIds: [p.card(favorableWinds).objectId], costSelections };
        const choices = p.legalCommands();
        const match = choices.find(
          ({ command }) =>
            command.move === "answer-decision" &&
            typeof command.answer === "object" &&
            command.answer !== null &&
            "floatingMemoryCardIds" in command.answer,
        );
        expect(match?.command).toMatchObject({ move: "answer-decision", answer: exact });
        expect(game.state).toEqual(before);
        if (!match) throw new Error("Missing disjoint Fire and Floating Memory payment");
        p.execute(match.command);
      } else {
        expect(() => answerDecision(game, "resolve-effect-choice", [dawn.objectId])).toThrow();
        expect(game.state).toEqual(choice);
        answerDecision(game, "resolve-effect-choice", [sword.objectId]);
        answerDecision(game, "announce-effect-materialization", {});
      }
      passEffectsStack(game);
      expect(game.state.objects[dawn.objectId]?.zone).toBe(spare ? "field" : "material-deck");
      expect(game.state.objects[sword.objectId]?.zone).toBe(spare ? "material-deck" : "field");
      expect(p.card(igniteFate, { zone: spare ? "banishment" : "graveyard" })).toBeDefined();
    });
  }
});
