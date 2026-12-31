import { expect, it } from "vitest";
import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import { createClassBonusTestChampion } from "../../../testing/class-bonus-test-champion.ts";
import { answerDecision, passEffectsStack } from "../../../testing/decisions.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { angelAttendant } from "../../RDO/allies/angel-attendant.ts";
import { whereFuturesStir } from "./where-futures-stir.ts";

/** @covers jmaPje9XgG-a1 @covers jmaPje9XgG-a2 */
for (const actor of ["p1", "p2"])
  for (const accept of [false, true])
    it(`${actor}: ${accept ? "resting" : "declining"} a zero-base-power ally controls training and draw`, () => {
      const champion = createClassBonusTestChampion(whereFuturesStir, false, "activation-discount");
      const deck = Array.from({ length: 25 }, () => woodlandSquirrels);
      const owner = {
        champion,
        zones: {
          field: [whereFuturesStir, angelAttendant, woodlandSquirrels],
          hand: Array.from({ length: 5 }, () => woodlandSquirrels),
          "main-deck": deck,
        },
      };
      const foe = { champion, zones: { field: [angelAttendant], "main-deck": deck } };
      const game = GrandArchiveTestEngine.startFixture({
        firstPlayer: actor === "p1" ? "playerOne" : "playerTwo",
        playerOne: { id: "p1", ...(actor === "p1" ? owner : foe) },
        playerTwo: { id: "p2", ...(actor === "p2" ? owner : foe) },
      });
      const p = game.player(actor),
        q = game.player(actor === "p1" ? "p2" : "p1");
      const source = p.card(whereFuturesStir),
        ally = p.card(angelAttendant);
      const count = () => game.state.objects[source.objectId]!.counters["named:training"] ?? 0;
      const pay = (n: number) =>
        p
          .cards(woodlandSquirrels, { zone: "hand" })
          .slice(0, n)
          .map((c) => ({ kind: "card" as const, cardId: c.objectId }));
      for (let turn = 0; turn < 3; turn++) {
        const before = structuredClone(game.state);
        expect(() =>
          p.activateAbility(source, "jmaPje9XgG-a2", { reservePayment: pay(2) }),
        ).toThrow();
        expect(game.state).toEqual(before);
        const previousTurn = game.state.turn.number;
        let offered = false,
          selected = false;
        for (let step = 0; step < 256; step++) {
          if (
            game.state.turn.playerId === actor &&
            game.state.turn.phase === "main" &&
            game.state.turn.number > previousTurn
          )
            break;
          if (game.state.decision?.kind === "resolve-optional-effect") {
            offered = true;
            answerDecision(game, "resolve-optional-effect", accept);
          } else if (game.state.decision?.kind === "resolve-effect-choice") {
            selected = true;
            const beforeChoice = structuredClone(game.state);
            for (const invalid of [
              q.card(angelAttendant),
              p.card(woodlandSquirrels, { zone: "field" }),
            ]) {
              expect(() =>
                answerDecision(game, "resolve-effect-choice", [invalid.objectId]),
              ).toThrow();
              expect(game.state).toEqual(beforeChoice);
            }
            answerDecision(game, "resolve-effect-choice", [ally.objectId]);
            expect(game.state.objects[ally.objectId]!.states.has("rested")).toBe(true);
          } else {
            const wait = game.waitState();
            if (wait.kind === "materialization-choice")
              game.player(wait.playerId).execute({ move: "skip-materialization" });
            else if (wait.kind === "opportunity") game.player(wait.playerId).pass();
            else throw new Error(`Unexpected ${wait.kind}`);
          }
        }
        expect(offered).toBe(true);
        expect(selected).toBe(accept);
        expect(count()).toBe(accept ? turn + 1 : 0);
      }
      if (!accept) return;
      const before = structuredClone(game.state);
      for (const n of [1, 3])
        expect(() =>
          p.activateAbility(source, "jmaPje9XgG-a2", { reservePayment: pay(n) }),
        ).toThrow();
      expect(game.state).toEqual(before);
      const top = p.zone("main-deck").slice(0, 2),
        hand = p.zone("hand"),
        opponentHand = q.zone("hand");
      p.activateAbility(source, "jmaPje9XgG-a2", { reservePayment: pay(2) });
      expect(game.state.objects[source.objectId]!.zone).toBe("graveyard");
      expect(p.zone("hand")).toHaveLength(hand.length - 2);
      passEffectsStack(game);
      expect(p.zone("hand")).toHaveLength(hand.length);
      expect(p.zone("hand").map((c) => c.objectId)).toEqual(
        expect.arrayContaining(top.map((c) => c.objectId)),
      );
      expect(q.zone("hand")).toEqual(opponentHand);
    });
