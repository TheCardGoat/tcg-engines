import { expect, it } from "vitest";
import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import {
  createClassBonusTestChampion,
  enableAllTestElements,
  grantTestChampionLevel,
} from "../../../testing/class-bonus-test-champion.ts";
import { answerDecision, passEffectsStack } from "../../../testing/decisions.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { overlordMkIii } from "../../EVP/allies/overlord-mk-iii.ts";
import { siroccoOperative } from "../../P24/allies/sirocco-operative.ts";
import { frostbittenEtui } from "./frostbitten-etui.ts";

/** @covers bdhjszsj2z-a1 */
for (const actor of ["p1", "p2"])
  for (const level of [1, 2])
    for (const paid of [false, true])
      it(`${actor}, level ${level}: opponent ${paid ? "pays" : "declines"} to save both enter triggers`, () => {
        const champion = enableAllTestElements(
          grantTestChampionLevel(
            createClassBonusTestChampion(siroccoOperative, true, "activation-discount"),
            level,
          ),
        );
        const defender = {
          champion,
          zones: {
            field: [frostbittenEtui],
            "main-deck": Array.from({ length: 8 }, () => woodlandSquirrels),
          },
        };
        const entrant = {
          champion,
          zones: {
            field: [overlordMkIii],
            hand: [siroccoOperative, ...Array.from({ length: 7 }, () => woodlandSquirrels)],
            "main-deck": Array.from({ length: 8 }, () => woodlandSquirrels),
          },
        };
        const game = GrandArchiveTestEngine.startFixture({
          firstPlayer: actor === "p1" ? "playerTwo" : "playerOne",
          playerOne: { id: "p1", ...(actor === "p1" ? defender : entrant) },
          playerTwo: { id: "p2", ...(actor === "p2" ? defender : entrant) },
        });
        const p = game.player(actor),
          q = game.player(actor === "p1" ? "p2" : "p1"),
          card = q.card(siroccoOperative);
        const pay = (n: number) =>
          q
            .cards(woodlandSquirrels, { zone: "hand" })
            .slice(0, n)
            .map((c) => ({ kind: "card" as const, cardId: c.objectId }));
        q.activate(card, { reservePayment: pay(3) });
        for (let i = 0; i < 12 && game.state.objects[card.objectId]!.zone !== "field"; i++) {
          const wait = game.waitState();
          if (wait.kind !== "opportunity") throw new Error(`Unexpected ${wait.kind}`);
          game.player(wait.playerId).pass();
        }
        if (game.state.decision?.kind === "order-triggered-abilities")
          answerDecision(game, "order-triggered-abilities", game.state.decision.pendingTriggerIds);
        expect(
          game.state.stack.filter(
            (item) => item.kind === "triggered-ability" && item.sourceId === card.objectId,
          ),
        ).toHaveLength(2);
        const wait = game.waitState();
        if (wait.kind !== "opportunity") throw new Error(`Unexpected ${wait.kind}`);
        if (wait.playerId !== actor) game.player(wait.playerId).pass();
        const source = p.card(frostbittenEtui);
        const before = structuredClone(game.state);
        expect(() =>
          p.activateAbility(source, "bdhjszsj2z-a1", {
            targets: { "target-ally": [p.card(champion).objectId] },
          }),
        ).toThrow();
        expect(game.state).toEqual(before);
        if (level < 2) {
          expect(() =>
            p.activateAbility(source, "bdhjszsj2z-a1", {
              targets: { "target-ally": [card.objectId] },
            }),
          ).toThrow();
          expect(game.state).toEqual(before);
          return;
        }
        p.activateAbility(source, "bdhjszsj2z-a1", {
          targets: { "target-ally": [card.objectId] },
        });
        expect(game.state.objects[p.card(frostbittenEtui).objectId]!.zone).toBe("banishment");
        passEffectsStack(game);
        expect(game.state.decision?.kind).toBe("resolve-effect-payment");
        const paymentPending = structuredClone(game.state);
        for (const n of [2, 4]) {
          expect(() =>
            answerDecision(game, "resolve-effect-payment", { reservePayment: pay(n) }),
          ).toThrow();
          expect(game.state).toEqual(paymentPending);
        }
        answerDecision(game, "resolve-effect-payment", paid ? { reservePayment: pay(3) } : false);
        passEffectsStack(game);
        expect(q.zone("memory")).toHaveLength(3 + (paid ? 4 : 0));
        expect(game.state.objects[q.card(champion).objectId]!.counters.preparation ?? 0).toBe(
          paid ? 1 : 0,
        );
      });
