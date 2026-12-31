import { it, expect } from "vitest";
import { answerDecision, passEffectsStack } from "./testing/decisions.ts";
import { cardScenario, resumeScenario } from "./testing/card-scenario.ts";
import { entryConditionResponse } from "./testing/entry-condition-response.ts";
import { sinisterDivulgence } from "./testing/review-set.ts";

for (const n of [0, 1, 2, 3, 7, 8, 9, 13]) {
  it(`Sinister Divulgence removes half, rounded up to at most four, starting at ${n}`, () => {
    const subject = { kind: "champion", player: "opponent" } as const;
    const seed = entryConditionResponse("counter-choice", {
      kind: "sequence",
      effects: [
        { kind: "deal-damage", recipient: subject, source: { kind: "source" }, amount: 5 },
        { kind: "add-counter", counter: "buff", subject, amount: n },
      ],
    });
    const { p, q, activateFor, object, game } = cardScenario(sinisterDivulgence, {
      life: 40,
      reserve: 3,
      zones: { hand: [sinisterDivulgence, seed] },
    });
    const foe = q.zone("field")[0]!;
    p.activate(seed);
    passEffectsStack(game);
    activateFor(sinisterDivulgence, 2, { targets: { champion: [foe.objectId] } });
    passEffectsStack(game);
    expect(game.state.decision).toBeFalsy();
    expect(object(foe).damage).toBe(5);
    expect(object(foe).counters.buff ?? 0).toBe(n - Math.min(4, Math.ceil(n / 2)));
  });
}
for (const chosen of ["named:spark", "buff"]) {
  it(`Offers counter types currently on the opponent and preserves all other counters, choice=${chosen}`, () => {
    const subject = { kind: "champion", player: "opponent" } as const;
    const seed = entryConditionResponse("counter-options", {
      kind: "sequence",
      effects: [
        { kind: "add-counter", counter: "buff", subject, amount: 6 },
        { kind: "add-counter", counter: { named: "spark" }, subject, amount: 9 },
        { kind: "deal-damage", recipient: subject, source: { kind: "source" }, amount: 2 },
      ],
    });
    const { p, q, pay, activateFor, game } = cardScenario(sinisterDivulgence, {
      life: 40,
      reserve: 3,
      zones: { hand: [sinisterDivulgence, seed] },
    });
    const own = p.zone("field")[0]!,
      foe = q.zone("field")[0]!;
    expect(() =>
      p.activate(sinisterDivulgence, {
        targets: { champion: [own.objectId] },
        reservePayment: pay(2),
      }),
    ).toThrow();
    activateFor(sinisterDivulgence, 2, { targets: { champion: [foe.objectId] } });
    p.activate(seed);
    passEffectsStack(game);
    const s = resumeScenario(game);
    expect(s.game.state.decision).toMatchObject({
      kind: "resolve-effect-choice",
      playerId: p.id,
      selection: {
        candidates: { kind: "option", options: expect.arrayContaining(["named:spark", "buff"]) },
      },
    });
    const before = s.game.state;
    for (const answer of [[], ["damage"], ["level"], ["buff", "named:spark"]]) {
      expect(() => answerDecision(s.game, "resolve-effect-choice", answer)).toThrow();
      expect(s.game.state).toEqual(before);
    }
    answerDecision(s.game, "resolve-effect-choice", [chosen]);
    passEffectsStack(s.game);
    expect(s.object(foe).counters.buff).toBe(chosen === "buff" ? 3 : 6);
    expect(s.object(foe).counters["named:spark"]).toBe(chosen === "named:spark" ? 5 : 9);
    expect(s.object(foe).damage).toBe(2);
  });
}
