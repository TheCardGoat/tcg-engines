import { it, expect } from "vitest";
import { passEffectsStack } from "./testing/decisions.ts";
import { cardScenario, resumeScenario } from "./testing/card-scenario.ts";
import { setupPantheonBoons, generate } from "./testing/review-boons.ts";
import { razielsStorm } from "./testing/review-set.ts";

it("Raziel's Storm resolves one copy against the only opposing champion", () => {
  const { p, q, activateFor, object, game } = cardScenario(razielsStorm, {
    life: 40,
    reserve: 5,
    zones: { hand: [razielsStorm] },
  });
  const foe = q.zone("field")[0]!;
  activateFor(razielsStorm, 4, { targets: { "target-1": [foe.objectId] } });
  expect(game.state.stack.map((i) => i.kind)).toEqual(["card-activation", "triggered-ability"]);
  passEffectsStack(game);
  expect(object(foe).damage).toBe(10);
  expect(p.zone("graveyard")).toHaveLength(1);
  expect(p.zone("memory")).toHaveLength(4);
  expect(game.state.stack).toHaveLength(0);
});

for (const four of [false, true]) {
  it(`Raziel's Storm makes independent seeded choices for ${four ? 3 : 2} opponents, stable after restore`, () => {
    const seen = new Set<string>();
    for (const randomSeed of [1, 2, 7, 23, 111]) {
      const { game, p, q, prepare, pay } = setupPantheonBoons({
        as: razielsStorm,
        four,
        randomSeed,
        extras: [razielsStorm],
        abilities: [
          generate(razielsStorm),
          {
            kind: "destroy",
            subject: {
              kind: "each",
              collection: { zones: ["field"], filter: { kind: "subtype", oneOf: ["BARRIER"] } },
            },
          },
        ],
      });
      prepare(2);
      prepare(3); // Isolate copy targeting from Pantheon Barrier redirection.
      const foe = q.zone("field")[0]!.objectId;
      p.activate(razielsStorm, { reservePayment: pay(4), targets: { "target-1": [foe] } });
      const saved = resumeScenario(game, p.id, q.id);
      const play = (g: typeof game) => {
        const ids = g.state.turnOrder;
        const before = g.state.random.cursor;
        for (const _ of ids) {
          const wait = g.waitState();
          if (wait.kind !== "opportunity") throw new Error(wait.kind);
          g.player(wait.playerId).pass();
        }
        expect(g.state.stack.map((i) => i.isCopy)).toEqual([
          false,
          ...ids.slice(1).map(() => true),
        ]);
        const targets = g.state.stack.map((i) => i.targets[0]!.targetIds[0]);
        expect(targets[0]).toBe(foe);
        const opponents = ids.slice(1).map((id) => g.player(id).zone("field")[0]!.objectId);
        for (const target of targets.slice(1)) {
          expect(opponents).toContain(target);
          seen.add(String(target));
        }
        expect(g.state.random.cursor).toBeGreaterThan(before);
        passEffectsStack(g);
        for (const id of opponents)
          expect(g.state.objects[id]!.damage).toBe(5 * targets.filter((i) => i === id).length);
        expect(g.player(p.id).zone("graveyard")).toHaveLength(1);
        return { targets, random: g.state.random };
      };
      expect(play(game)).toEqual(play(saved.game));
    }
    expect(seen.size).toBeGreaterThan(1);
  });
}
