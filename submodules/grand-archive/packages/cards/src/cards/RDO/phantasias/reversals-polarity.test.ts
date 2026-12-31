import { expect, it } from "vitest";
import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import {
  createClassBonusTestChampion,
  enableAllTestElements,
  requireSingleFace,
} from "../../../testing/class-bonus-test-champion.ts";
import { answerDecision, passEffectsStack } from "../../../testing/decisions.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { voltaicSphere } from "../../FTC/actions/voltaic-sphere.ts";
import { frostbind } from "../../P26/actions/frostbind.ts";
import { reversalsPolarity } from "./reversals-polarity.ts";

/** @covers zVdqJRbsk1-a1 */
for (const actor of ["p1", "p2"])
  for (const cost of [0, 2, 4])
    for (const arcane of [false, true])
      for (const paid of [false, true])
        it(`${actor}, cost=${cost}, arcane=${arcane}, tax paid=${paid}`, () => {
          const champion = enableAllTestElements(
            createClassBonusTestChampion(reversalsPolarity, false, "activation-discount"),
          );
          // A cost/element variant isolates the original card's reserve cost from the tax.
          const id = `polarity-probe-${cost}-${arcane}`;
          const probe = {
            ...voltaicSphere,
            canonicalId: id,
            slug: id,
            layout: {
              kind: "single-faced" as const,
              face: {
                ...requireSingleFace(voltaicSphere),
                id: `${id}:face:default` as const,
                catalogId: id,
                cost: { kind: "reserve" as const, amount: cost },
                elements: [arcane ? ("ARCANE" as const) : ("FIRE" as const)] as const,
              },
            },
          };
          const owner = {
            champion,
            zones: {
              field: [reversalsPolarity],
              hand: [probe, ...Array.from({ length: cost + 2 }, () => woodlandSquirrels)],
            },
          };
          const foe = {
            champion,
            zones: { hand: [frostbind, woodlandSquirrels, woodlandSquirrels] },
          };
          const game = GrandArchiveTestEngine.startFixture({
            firstPlayer: actor === "p1" ? "playerOne" : "playerTwo",
            playerOne: { id: "p1", ...(actor === "p1" ? owner : foe) },
            playerTwo: { id: "p2", ...(actor === "p2" ? owner : foe) },
          });
          const p = game.player(actor),
            q = game.player(actor === "p1" ? "p2" : "p1");
          const pay = (player: typeof p, n: number) =>
            player
              .cards(woodlandSquirrels, { zone: "hand" })
              .slice(0, n)
              .map((c) => ({ kind: "card" as const, cardId: c.objectId }));
          p.activate(probe, {
            reservePayment: pay(p, cost),
            targets: { "target-1": [q.card(champion).objectId] },
          });
          const activation = game.state.stack.at(-1)!;
          const wait = game.waitState();
          if (wait.kind !== "opportunity") throw new Error(`Unexpected ${wait.kind}`);
          if (wait.playerId !== q.id) game.player(wait.playerId).pass();
          q.activate(frostbind, {
            reservePayment: pay(q, 2),
            targets: { "target-stack-item": [activation.id] },
          });
          passEffectsStack(game);
          answerDecision(
            game,
            "resolve-effect-payment",
            paid ? { reservePayment: pay(p, 2) } : false,
          );
          passEffectsStack(game);
          if (!paid && arcane) {
            expect(game.state.decision?.kind).toBe("announce-triggered-ability");
            const before = structuredClone(game.state);
            expect(() =>
              answerDecision(game, "announce-triggered-ability", {
                targets: { "target-1": [q.card(frostbind).objectId] },
              }),
            ).toThrow();
            expect(game.state).toEqual(before);
            answerDecision(game, "announce-triggered-ability", {
              targets: { "target-1": [q.card(champion).objectId] },
            });
            passEffectsStack(game);
          } else expect(game.state.decision).toBeNull();
          expect(game.markedDamage(q.card(champion).objectId)).toBe(paid ? 3 : arcane ? cost : 0);
        });
