import { cardScenario } from "../../../testing/card-scenario.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { stormSlime } from "./storm-slime.ts";
import { simpleSlime } from "../../RDO/allies/simple-slime.ts";
import { describe, it, expect } from "vitest";
import { proveKeywordGroup } from "../../../testing/keyword-group.ts";
import { lustrousSlime } from "./lustrous-slime.ts";
import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import {
  restoreGrandArchiveMatchSnapshot,
  serializeGrandArchiveMatchSnapshot,
} from "@tcg/grand-archive-engine/simulator";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { umbilicalRitual } from "../../PRD/actions/umbilical-ritual.ts";
import { reclaim } from "../../DOA/actions/reclaim.ts";
import { redSlime } from "../../FTC/allies/red-slime.ts";
import {
  createClassBonusTestChampion,
  enableAllTestElements,
  grantTestChampionLevel,
} from "../../../testing/class-bonus-test-champion.ts";
import { entryConditionResponse } from "../../../testing/entry-condition-response.ts";
import { answerDecision, passEffectsStack } from "../../../testing/decisions.ts";

/** @covers ejvddohjdu-a1 */
describe("Lustrous Slime — printed keywords", () => {
  proveKeywordGroup({
    card: lustrousSlime,
    keywords: [
      {
        name: "pride",
        value: 5,
      },
      {
        name: "taunt",
      },
    ],
  });
});

/** @covers ejvddohjdu-a3 */
describe("Lustrous Slime — death recovery uses departed counters", () => {
  for (const actor of ["p1", "p2"])
    for (const buffs of [0, 1, 3])
      for (const damage of [0, 1, 5])
        for (const bounce of [false, true])
          it(`${actor}: buffs=${buffs}, damage=${damage}, bounce=${bounce}`, () => {
            const other = actor === "p1" ? "p2" : "p1";
            const champion = grantTestChampionLevel(
              enableAllTestElements(
                createClassBonusTestChampion(lustrousSlime, false, "activation-discount"),
              ),
              5,
            );
            const injury = entryConditionResponse(`slime-injury-${damage}`, {
              kind: "sequence",
              effects: [
                {
                  kind: "deal-damage",
                  source: { kind: "source" },
                  recipient: { kind: "champion", player: "controller" },
                  amount: damage,
                },
                {
                  kind: "deal-damage",
                  source: { kind: "source" },
                  recipient: { kind: "champion", player: "opponent" },
                  amount: damage,
                },
              ],
            });
            let game = GrandArchiveTestEngine.startFixture({
              playerOne: {
                id: actor,
                champion,
                zones: {
                  hand: [
                    lustrousSlime,
                    injury,
                    umbilicalRitual,
                    reclaim,
                    woodlandSquirrels,
                    woodlandSquirrels,
                    woodlandSquirrels,
                    woodlandSquirrels,
                  ],
                  memory: Array.from({ length: buffs }, () => redSlime),
                },
              },
              playerTwo: { id: other, champion },
            });
            let p = game.player(actor);
            const source = p.card(lustrousSlime).objectId,
              hero = p.card(champion).objectId,
              foe = game.player(other).card(champion).objectId;
            const pay = () =>
              p
                .cards(woodlandSquirrels, { zone: "hand" })
                .slice(0, 2)
                .map((ref) => ({ kind: "card" as const, cardId: ref.objectId }));
            p.activate(injury);
            passEffectsStack(game);
            p.activate(lustrousSlime, { reservePayment: pay() });
            passEffectsStack(game);
            if (game.state.decision) {
              answerDecision(
                game,
                "resolve-effect-choice",
                p.cards(redSlime, { zone: "memory" }).map((ref) => ref.objectId),
              );
              passEffectsStack(game);
            }
            expect(game.state.objects[source]!.counters.buff ?? 0).toBe(buffs);
            if (bounce)
              p.activate(reclaim, { reservePayment: pay(), targets: { "target-1": [source] } });
            else p.activate(umbilicalRitual, { costSelections: [[source]] });
            if (!bounce) {
              expect(game.state.objects[source]!.zone).toBe("graveyard");
              expect(game.state.objects[source]!.counters.buff ?? 0).toBe(0);
              expect(game.state.objects[hero]!.damage).toBe(damage);
              expect(game.state.stack.at(-1)).toMatchObject({
                kind: "triggered-ability",
                ability: { id: "ejvddohjdu-a3" },
              });
            }
            game = GrandArchiveTestEngine.fromState(
              game.program,
              restoreGrandArchiveMatchSnapshot(
                game.program,
                JSON.parse(JSON.stringify(serializeGrandArchiveMatchSnapshot(game.state))),
              ),
            );
            p = game.player(actor);
            if (!bounce) {
              for (let i = 0; i < 2; i++) {
                const wait = game.waitState();
                if (wait.kind !== "opportunity") throw new Error(`Unexpected ${wait.kind}`);
                game.player(wait.playerId).pass();
              }
              expect(game.state.objects[hero]!.damage).toBe(Math.max(0, damage - buffs));
              expect(game.state.stack).toHaveLength(1); // Ritual's own recovery has not resolved.
            } else passEffectsStack(game);
            expect(game.state.objects[source]!.zone).toBe(bounce ? "hand" : "graveyard");
            if (bounce) expect(game.state.objects[hero]!.damage).toBe(damage);
            expect(game.state.objects[foe]!.damage).toBe(damage);
          });
});

/** @covers ejvddohjdu-a2 */
for (const count of [0, 1, 3])
  it(`accepts a subset of memory Slimes including reserve payments, count=${count}`, () => {
    const { game, p, q, stat, object } = cardScenario(lustrousSlime, {
      zones: {
        hand: [lustrousSlime, simpleSlime, stormSlime, giantTortoise],
        memory: [simpleSlime, stormSlime],
      },
      opponent: { memory: [simpleSlime] },
    });
    const source = p.card(lustrousSlime),
      payment = p.card(simpleSlime, { zone: "hand" }),
      other = p.card(giantTortoise),
      hand = p.card(stormSlime, { zone: "hand" });
    p.activate(lustrousSlime, {
      reservePayment: [payment, other].map((c) => ({ kind: "card" as const, cardId: c.objectId })),
    });
    passEffectsStack(game);
    const slimes = [
      payment,
      ...p.cards(stormSlime, { zone: "memory" }),
      ...p.cards(simpleSlime, { zone: "memory" }).filter((c) => c.objectId !== payment.objectId),
    ];
    const choose = (ids: typeof slimes) =>
      answerDecision(
        game,
        "resolve-effect-choice",
        ids.map((c) => c.objectId),
      );
    const original = p.zone("memory");
    for (const bad of [[other], [source], [hand], [q.card(simpleSlime)], [payment, payment]])
      expect(() => choose(bad)).toThrow();
    const chosen = slimes.slice(0, count);
    choose(chosen);
    passEffectsStack(game);
    expect(p.zone("memory")).toEqual(original);
    expect(
      game.state.eventHistory
        .flatMap((e) => (e.type === "card-revealed" && e.from === "memory" ? [e.objectId] : []))
        .sort(),
    ).toEqual(chosen.map((c) => c.objectId).sort());
    expect(object(source).counters.buff ?? 0).toBe(count);
    expect(stat(source, "power")).toBe(1 + count);
    expect(stat(source, "life")).toBe(5 + count);
  });
