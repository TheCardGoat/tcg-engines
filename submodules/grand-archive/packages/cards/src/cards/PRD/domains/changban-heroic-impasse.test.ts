import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { beltedTune } from "../actions/belted-tune.ts";
import { treacleDrownedMouse } from "../../PTM/allies/treacle-drowned-mouse.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import {
  GrandArchiveTestEngine,
  grandArchiveObjectActiveKeywords,
} from "@tcg/grand-archive-engine/testing";
import { describe, expect, it } from "vitest";
import { changbanHeroicImpasse } from "./changban-heroic-impasse.ts";
import { huntWeissKing } from "../../PTM/allies/hunt-weiss-king.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import {
  createClassBonusTestChampion,
  enableAllTestElements,
} from "../../../testing/class-bonus-test-champion.ts";
import { answerDecision, passEffectsStack, advanceToPhase } from "../../../testing/decisions.ts";

/** @covers kmuuqzfvg8-a1 */
describe("Changban — unique ally resolution choice", () => {
  for (const own of [false, true])
    for (const matching of [false, true]) {
      it(`own unique=${own}, class=${matching}`, () => {
        const champion = enableAllTestElements(
          createClassBonusTestChampion(changbanHeroicImpasse, matching, "activation-discount"),
        );
        const game = GrandArchiveTestEngine.startFixture({
          playerOne: {
            champion,
            zones: {
              hand: [changbanHeroicImpasse, ...Array.from({ length: 3 }, () => woodlandSquirrels)],
              field: [woodlandSquirrels, ...(own ? [huntWeissKing] : [])],
            },
          },
          playerTwo: { champion, zones: { field: [huntWeissKing] } },
        });
        const p = game.player("player-one"),
          q = game.player("player-two");
        p.activate(changbanHeroicImpasse, {
          reservePayment: p
            .cards(woodlandSquirrels, { zone: "hand" })
            .map((c) => ({ kind: "card", cardId: c.objectId })),
        });
        passEffectsStack(game);
        if (own) {
          const before = game.state;
          for (const ids of [
            [],
            [p.card(woodlandSquirrels, { zone: "field" }).objectId],
            [q.card(huntWeissKing).objectId],
            [p.card(champion).objectId],
          ]) {
            expect(() => answerDecision(game, "resolve-effect-choice", ids)).toThrow();
            expect(game.state).toEqual(before);
          }
          answerDecision(game, "resolve-effect-choice", [p.card(huntWeissKing).objectId]);
          passEffectsStack(game);
          expect(game.state.objects[p.card(huntWeissKing).objectId]!.counters.buff).toBe(1);
        }
        expect(game.state.objects[q.card(huntWeissKing).objectId]!.counters.buff ?? 0).toBe(0);
        expect(game.state.decision).toBeNull();
      });
    }
});

/** @covers kmuuqzfvg8-a2 */
/** @covers kmuuqzfvg8-a3 */
for (const unique of [true, false])
  it(`grants Ambush only to friendly buffed allies and sacrifices itself unless a friendly unique remains, unique=${unique}`, () => {
    const { p, q, game, object, pay } = cardScenario(changbanHeroicImpasse, {
      reserve: 4,
      zones: {
        field: [changbanHeroicImpasse, giantTortoise, ...(unique ? [treacleDrownedMouse] : [])],
        hand: [beltedTune, beltedTune],
        "main-deck": copies(3),
      },
      opponent: { field: [giantTortoise, treacleDrownedMouse], "main-deck": copies(3) },
    });
    const source = p.card(changbanHeroicImpasse),
      own = p.card(giantTortoise),
      other = q.card(giantTortoise);
    const ambush = (ref: typeof own) =>
      grandArchiveObjectActiveKeywords(game.program, game.state, object(ref)).some(
        (k) => k.name === "ambush",
      );
    expect(ambush(own)).toBe(false);
    for (const target of [own, other]) {
      p.activate(p.cards(beltedTune, { zone: "hand" })[0]!, {
        reservePayment: pay(2),
        targets: { "target-1": [target.objectId] },
      });
      passEffectsStack(game);
      expect(object(target).counters.buff).toBe(1);
    }
    expect(ambush(own)).toBe(true);
    expect(ambush(other)).toBe(false);
    advanceToPhase(game, p.id, "recollection", game.state.turn.number);
    passEffectsStack(game);
    expect(object(source).zone).toBe(unique ? "field" : "graveyard");
    expect(ambush(own)).toBe(unique);
  });
