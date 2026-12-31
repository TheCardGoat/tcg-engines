import { aeneanWard } from "../../PRD/actions/aenean-ward.ts";
import { copies } from "../../../testing/card-scenario.ts";
import { damageScenario } from "../../../testing/damage-scenario.ts";
import { expect, it } from "vitest";
import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import {
  createClassBonusTestChampion,
  enableAllTestElements,
} from "../../../testing/class-bonus-test-champion.ts";
import { answerDecision, passEffectsStack, advanceToPhase } from "../../../testing/decisions.ts";
import { restoreImbuedEntry } from "../../../testing/imbued-entry.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { scaleOfSouls } from "./scale-of-souls.ts";
import { advanceToRecollection } from "../../../testing/aging-potion.ts";
import { sparkAlight } from "../../DOA/actions/spark-alight.ts";

/** @covers 0z2snsdwmx-a2 */
for (const actor of ["p1", "p2"])
  for (const initialMemory of [0, 2])
    for (const returnPayment of initialMemory ? [false, true] : [true])
      it(`${actor}: return a ${returnPayment ? "paid" : "existing"} memory card`, () => {
        const champion = enableAllTestElements(
          createClassBonusTestChampion(scaleOfSouls, false, "activation-discount"),
        );
        const owner = {
          champion,
          zones: {
            field: [scaleOfSouls],
            hand: [woodlandSquirrels, woodlandSquirrels, giantTortoise],
            memory: Array.from({ length: initialMemory }, () => giantTortoise),
          },
        };
        const foe = { champion, zones: { memory: [woodlandSquirrels] } };
        let game = GrandArchiveTestEngine.startFixture({
          firstPlayer: actor === "p1" ? "playerOne" : "playerTwo",
          playerOne: { id: "p1", ...(actor === "p1" ? owner : foe) },
          playerTwo: { id: "p2", ...(actor === "p2" ? owner : foe) },
        });
        let p = game.player(actor),
          q = game.player(actor === "p1" ? "p2" : "p1");
        const source = p.card(scaleOfSouls),
          paid = p.cards(woodlandSquirrels, { zone: "hand" }),
          existing = p.cards(giantTortoise, { zone: "memory" }),
          pay = paid.map((c) => ({ kind: "card" as const, cardId: c.objectId }));
        const before = structuredClone(game.state);
        expect(() =>
          p.activateAbility(source, "0z2snsdwmx-a2", { reservePayment: pay.slice(0, 1) }),
        ).toThrow();
        expect(game.state).toEqual(before);
        p.activateAbility(source, "0z2snsdwmx-a2", { reservePayment: pay });
        expect(game.state.objects[source.objectId]!.states.has("rested")).toBe(true);
        expect(p.zone("memory")).toHaveLength(initialMemory + 2);
        game = restoreImbuedEntry(game);
        p = game.player(actor);
        q = game.player(q.id);
        passEffectsStack(game);
        expect(game.state.decision?.kind).toBe("resolve-effect-choice");
        game = restoreImbuedEntry(game);
        p = game.player(actor);
        q = game.player(q.id);
        const choosing = structuredClone(game.state);
        for (const ids of [
          [],
          [q.card(woodlandSquirrels, { zone: "memory" }).objectId],
          [p.card(giantTortoise, { zone: "hand" }).objectId],
          [paid[0]!.objectId, paid[1]!.objectId],
        ]) {
          expect(() => answerDecision(game, "resolve-effect-choice", ids)).toThrow();
          expect(game.state).toEqual(choosing);
        }
        const chosen = (returnPayment ? paid[0] : existing[0])!;
        answerDecision(game, "resolve-effect-choice", [chosen.objectId]);
        passEffectsStack(game);
        expect(game.state.objects[chosen.objectId]!.zone).toBe("hand");
        expect(p.zone("memory")).toHaveLength(initialMemory + 1);
        expect(q.zone("memory")).toHaveLength(1);
      });

/** @covers 0z2snsdwmx-a1 */
for (const actor of ["p1", "p2"])
  for (const bonus of [false, true])
    for (const handSize of [1, 2, 3])
      it(`${actor}: Class Bonus=${bonus}, hand=${handSize} and memory=2 at recollection`, () => {
        const champion = enableAllTestElements(
          createClassBonusTestChampion(scaleOfSouls, bonus, "activation-discount"),
        );
        const deck = Array.from({ length: 8 }, () => woodlandSquirrels);
        const owner = {
          champion,
          zones: {
            field: [scaleOfSouls],
            hand: [sparkAlight, ...Array.from({ length: handSize + 2 }, () => woodlandSquirrels)],
            "main-deck": deck,
          },
        };
        const foe = { champion, zones: { "main-deck": deck } };
        const game = GrandArchiveTestEngine.startFixture({
          firstPlayer: actor === "p1" ? "playerOne" : "playerTwo",
          playerOne: { id: "p1", ...(actor === "p1" ? owner : foe) },
          playerTwo: { id: "p2", ...(actor === "p2" ? owner : foe) },
        });
        const p = game.player(actor),
          hero = p.card(champion);
        p.activate(sparkAlight, {
          reservePayment: p
            .cards(woodlandSquirrels, { zone: "hand" })
            .slice(0, 2)
            .map((c) => ({ kind: "card", cardId: c.objectId })),
          targets: { "target-1": [hero.objectId] },
        });
        passEffectsStack(game);
        expect(game.markedDamage(hero.objectId)).toBe(2);
        advanceToRecollection(game, actor);
        expect(p.zone("hand")).toHaveLength(handSize);
        expect(p.zone("memory")).toHaveLength(2);
        expect(
          game.state.stack.some(
            (item) => item.kind === "triggered-ability" && item.ability.id === "0z2snsdwmx-a1",
          ),
        ).toBe(bonus && handSize === 2);
        passEffectsStack(game);
        expect(game.markedDamage(hero.objectId)).toBe(bonus && handSize === 2 ? 0 : 2);
      });

// The two Balance rulings of 19 January 2024 require checks at both times.
it("loses Balance when the controller spends a card in response to the recovery", () => {
  const { game, p, object, pay } = damageScenario(scaleOfSouls, 3, {
    reserve: 1,
    zones: { field: [scaleOfSouls], hand: [aeneanWard], memory: copies(2), "main-deck": copies(6) },
    opponent: { "main-deck": copies(5) },
  });
  const hero = p.zone("field")[0]!;
  advanceToPhase(game, p.id, "recollection");
  expect(p.zone("hand")).toHaveLength(2);
  expect(p.zone("memory")).toHaveLength(2);
  expect(game.state.stack.at(-1)).toMatchObject({
    kind: "triggered-ability",
    ability: { id: "0z2snsdwmx-a1" },
  });
  p.activate(aeneanWard, { targets: { "target-1": [hero.objectId] }, reservePayment: pay(1) });
  expect(p.zone("hand")).toHaveLength(0);
  expect(p.zone("memory")).toHaveLength(3);
  passEffectsStack(game);
  expect(object(hero).damage).toBe(3);
});
