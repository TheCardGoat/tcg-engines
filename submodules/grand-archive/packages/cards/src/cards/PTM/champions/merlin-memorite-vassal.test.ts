import { sheenScenario } from "../../../testing/fractured-memories-fixture.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { answerDecision, passEffectsStack, advanceToPhase } from "../../../testing/decisions.ts";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { memoriteBlade } from "../tokens/memorite-blade.ts";
import { fracturedMemories } from "../../P25/masteries/fractured-memories.ts";
import { merlinMemoriteVassal } from "./merlin-memorite-vassal.ts";
import { it, expect } from "vitest";

/** @covers 6R8XmWoKLn-a1 */
for (const payCost of [true, false])
  it(`gains Fractured Memories before the optional two-reserve token, paid=${payCost}`, () => {
    const { game, p, object, pay } = cardScenario(merlinMemoriteVassal, {
      phase: "materialize",
      name: "Merlin",
      reserve: 3,
      definitions: [fracturedMemories, memoriteBlade],
      zones: { memory: copies(1), "material-deck": [merlinMemoriteVassal] },
    });
    p.materialize(merlinMemoriteVassal);
    expect(game.state.players[p.id]!.mastery).toBeUndefined();
    passEffectsStack(game);
    expect(game.state.players[p.id]!.mastery?.name).toBe("Fractured Memories");
    expect(p.cards(memoriteBlade)).toHaveLength(0);
    answerDecision(game, "resolve-optional-effect", payCost);
    if (payCost) {
      const before = game.state;
      for (const n of [1, 3])
        expect(() =>
          answerDecision(game, "resolve-effect-payment", { reservePayment: pay(n) }),
        ).toThrow();
      expect(game.state).toEqual(before);
      answerDecision(game, "resolve-effect-payment", { reservePayment: pay(2) });
    }
    passEffectsStack(game);
    expect(game.state.decision).toBeNull();
    expect(p.zone("memory")).toHaveLength(payCost ? 2 : 0);
    expect(p.cards(memoriteBlade, { zone: "field" })).toHaveLength(payCost ? 1 : 0);
    if (payCost)
      expect(object(p.card(memoriteBlade))).toMatchObject({
        isToken: true,
        controllerId: p.id,
        counters: { durability: 2 },
      });
  });

/** @covers 6R8XmWoKLn-a2 */
for (const n of [2, 3, 5, 6, 7])
  it(`the recollecting opponent chooses a friendly unit per complete group of three, recollected=${n}`, () => {
    const { p, q, game, object, hero, foe } = sheenScenario(0, {
      opponent: { memory: copies(n), field: [giantTortoise] },
    });
    const ally = q.card(giantTortoise);
    advanceToPhase(game, q.id, "recollection");
    for (let i = 0; i < 8 && q.zone("memory").length; i++) {
      const wait = game.waitState();
      if (wait.kind !== "opportunity") throw new Error("Missing recollection opportunity");
      game.player(wait.playerId).pass();
    }
    passEffectsStack(game);
    for (const target of [ally, foe].slice(0, Math.floor(n / 3))) {
      expect(game.state.decision).toMatchObject({ kind: "resolve-effect-choice", playerId: q.id });
      expect(() => answerDecision(game, "resolve-effect-choice", [hero.objectId])).toThrow();
      answerDecision(game, "resolve-effect-choice", [target.objectId]);
      passEffectsStack(game);
    }
    expect(game.state.decision).toBeNull();
    expect(object(ally).counters["named:sheen"] ?? 0).toBe(n >= 3 ? 1 : 0);
    expect(object(foe).counters["named:sheen"] ?? 0).toBe(n >= 6 ? 1 : 0);
    expect(object(hero).counters["named:sheen"] ?? 0).toBe(0);
    expect(q.zone("memory")).toHaveLength(0);
    expect(game.state.players[p.id]!.mastery?.name).toBe("Fractured Memories");
  });
