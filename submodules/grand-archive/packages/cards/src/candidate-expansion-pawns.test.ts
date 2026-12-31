import { it, expect } from "vitest";
import { advanceToMain, answerDecision, passEffectsStack } from "./testing/decisions.ts";
import { cardScenario, copies } from "./testing/card-scenario.ts";
import { entryConditionResponse } from "./testing/entry-condition-response.ts";
import { escortThePawns, goldenPawn, weissPawn, queenPiece, cpuBot } from "./testing/review-set.ts";

function finishHit(s: ReturnType<typeof cardScenario>, accept?: boolean) {
  const { game } = s;
  for (let n = 0; n < 64; n++) {
    const d = game.state.decision;
    if (d?.kind === "resolve-optional-effect") {
      if (accept === undefined) throw new Error("Unexpected sacrifice offer");
      answerDecision(game, d.kind, accept);
      accept = undefined;
    } else if (d?.kind === "choose-retaliators") answerDecision(game, d.kind, []);
    else if (!game.state.combat && game.state.stack.length === 0 && !d) break;
    else {
      const wait = game.waitState();
      if (wait.kind !== "opportunity") throw new Error(`Unexpected combat wait: ${d?.kind}`);
      game.player(wait.playerId).pass();
    }
  }
  expect(accept).toBeUndefined();
  expect(game.state.stack).toHaveLength(0);
  expect(game.state.combat).toBeNull();
}

for (const accept of [false, true]) {
  it(`Escort the Pawns grants +1 power and optional Champion Hit to two controlled Pawns, sacrifice=${accept}`, () => {
    const s = cardScenario(escortThePawns, {
      life: 30,
      reserve: 3,
      definitions: [queenPiece],
      zones: {
        hand: [escortThePawns],
        field: [weissPawn, goldenPawn, cpuBot, queenPiece],
        "main-deck": copies(6),
      },
      opponent: { memory: copies(2), "main-deck": copies(6), field: [goldenPawn] },
    });
    const { p, q, activateFor, object, stat, pay, game } = s;
    const pawn = p.card(weissPawn),
      gold = p.card(goldenPawn),
      foe = q.zone("field")[0]!;
    for (const invalid of [p.card(cpuBot), p.card(queenPiece), q.card(goldenPawn), pawn]) {
      expect(() =>
        p.activate(escortThePawns, {
          targets: { "target-1": [pawn.objectId, invalid.objectId] },
          reservePayment: pay(2),
        }),
      ).toThrow();
    }
    activateFor(escortThePawns, 2, { targets: { "target-1": [pawn.objectId, gold.objectId] } });
    passEffectsStack(game);
    expect(stat(pawn, "power")).toBe(1);
    expect(stat(gold, "power")).toBe(1);
    p.declareAttack(pawn, foe);
    finishHit(s, accept);
    expect(object(foe).damage).toBe(1);
    expect(object(pawn).zone).toBe(accept ? "graveyard" : "field");
    expect(q.zone("memory")).toHaveLength(accept ? 1 : 2);
    expect(q.zone("banishment")).toHaveLength(Number(accept));
    expect(stat(gold, "life")).toBe(accept ? 3 : 1);
    advanceToMain(game, q.id);
    expect(stat(gold, "power")).toBe(0);
    expect(stat(gold, "life")).toBe(1);
  });
}

for (const [alice, power, accept] of [
  [false, 7, false],
  [true, 6, false],
  [true, 7, false],
  [true, 7, true],
] as const) {
  it(`Weiss Pawn needs Alice and at least seven damage to promote, Alice=${alice} power=${power} accept=${accept}`, () => {
    const boost = entryConditionResponse("pawn-buff", {
      kind: "add-counter",
      counter: "buff",
      amount: power,
      subject: {
        kind: "each",
        collection: { zones: ["field"], filter: { kind: "name", value: "Weiss Pawn" } },
      },
    });
    const s = cardScenario(weissPawn, {
      name: alice ? "Alice" : "Lorraine",
      life: 30,
      definitions: [queenPiece],
      zones: { hand: [boost], field: [weissPawn, goldenPawn, cpuBot], "main-deck": copies(6) },
      opponent: { "main-deck": copies(6) },
    });
    const { p, q, object, stat, game } = s;
    const pawn = p.card(weissPawn),
      gold = p.card(goldenPawn),
      foe = q.zone("field")[0]!;
    p.activate(boost);
    passEffectsStack(game);
    p.declareAttack(pawn, foe);
    finishHit(s, alice && power >= 7 ? accept : undefined);
    expect(object(foe).damage).toBe(power);
    expect(object(pawn).zone).toBe(accept ? "graveyard" : "field");
    expect(p.cards(queenPiece, { zone: "field" })).toHaveLength(Number(accept));
    expect(stat(gold, "life")).toBe(accept ? 3 : 1);
    expect(stat(p.card(cpuBot), "life")).toBe(3);
  });
}
