import { it, expect } from "vitest";
import { passEffectsStack, advanceToMain, answerDecision } from "./testing/decisions.ts";
import { cardScenario, copies } from "./testing/card-scenario.ts";
import { entryConditionResponse } from "./testing/entry-condition-response.ts";
import {
  coruscation,
  fracturedMemories,
  cpuBot,
  trialWayfinder,
  radiantOriginOfMage,
  blightheartedSojourn,
} from "./testing/review-set.ts";

it("Coruscation stores X for its entry trigger and recollection adds one sheen to every marked object without targeting", () => {
  const sheen = entryConditionResponse("other-sheen", {
    kind: "add-counter",
    subject: { kind: "champion", player: "controller" },
    counter: { named: "sheen" },
    amount: 1,
  });
  const { p, q, game, object, activateFor } = cardScenario(coruscation, {
    reserve: 5,
    zones: { field: [cpuBot], hand: [sheen, coruscation], "main-deck": copies(5) },
    opponent: { field: [cpuBot], "main-deck": copies(5) },
  });
  const own = p.zone("field")[0]!,
    other = p.card(cpuBot),
    opponent = q.card(cpuBot);
  const counters = () =>
    [own, other, opponent].map((ref) => object(ref).counters["named:sheen"] ?? 0);
  p.activate(sheen);
  passEffectsStack(game);
  activateFor(coruscation, 3, { variables: { X: 3 } });
  passEffectsStack(game);
  answerDecision(game, "announce-triggered-ability", {
    targets: { "target-1": [opponent.objectId] },
  });
  passEffectsStack(game);
  expect(counters()).toEqual([1, 0, 3]);
  advanceToMain(game, q.id);
  expect(counters()).toEqual([1, 0, 3]);
  advanceToMain(game, p.id);
  expect(counters()).toEqual([2, 0, 4]);
});

for (const merlin of [true, false]) {
  it(`only Merlin can discard Coruscation for two mastery counters and a draw, Merlin=${merlin}`, () => {
    const setup = entryConditionResponse("mastery", {
      kind: "gain-mastery",
      player: "controller",
      mastery: "Fractured Memories",
    });
    const { p, game, object, pay } = cardScenario(coruscation, {
      name: merlin ? "Merlin" : "Diana",
      reserve: 3,
      definitions: [fracturedMemories],
      zones: { hand: [setup, coruscation], "main-deck": copies(5) },
    });
    const card = p.card(coruscation);
    p.activate(setup);
    passEffectsStack(game);
    const use = () =>
      p.activateAbility(card, `${coruscation.canonicalId}-a3`, { reservePayment: pay(2) });
    if (merlin) use();
    else expect(use).toThrow();
    passEffectsStack(game);
    expect(game.state.players[p.id]!.mastery?.counters["named:sheen"] ?? 0).toBe(merlin ? 2 : 0);
    expect(p.zone("memory")).toHaveLength(merlin ? 3 : 0);
    expect(object(card).zone).toBe(merlin ? "graveyard" : "hand");
  });
}

for (const variant of ["wrong-name", "match", "none"]) {
  it(`Wayfinder may activate with a Trial and only trains a controlled namesake of the discarded card, ${variant}`, () => {
    const { p, q, game, object, pay } = cardScenario(trialWayfinder, {
      reserve: 4,
      zones: {
        "material-deck": [trialWayfinder],
        field:
          variant === "none"
            ? []
            : variant === "match"
              ? [blightheartedSojourn, radiantOriginOfMage]
              : [blightheartedSojourn],
        hand: [radiantOriginOfMage, cpuBot],
        "main-deck": copies(5),
      },
      opponent: { field: [radiantOriginOfMage] },
    });
    const source = p.card(trialWayfinder),
      discard = p.card(radiantOriginOfMage, { zone: "hand" });
    const use = (n: number) =>
      p.execute({ move: "activate-card", cardId: source.objectId, reservePayment: pay(n) });
    expect(() => use(2)).toThrow();
    if (variant === "none") {
      expect(() => use(3)).toThrow();
      return;
    }
    use(3);
    passEffectsStack(game);
    expect(object(source).zone).toBe("field");
    const train = (ref: typeof source) =>
      p.activateAbility(source, `${trialWayfinder.canonicalId}-a2`, {
        costSelections: [[ref.objectId]],
      });
    expect(() => train(p.card(cpuBot))).toThrow();
    train(discard);
    passEffectsStack(game);
    expect(object(source).states.has("rested")).toBe(true);
    expect(object(discard).zone).toBe("graveyard");
    const other = p.card(blightheartedSojourn),
      enemy = q.card(radiantOriginOfMage);
    if (variant === "match") {
      const match = p.card(radiantOriginOfMage, { zone: "field" });
      if (game.state.decision?.kind === "resolve-effect-choice") {
        expect(() => answerDecision(game, "resolve-effect-choice", [other.objectId])).toThrow();
        expect(() => answerDecision(game, "resolve-effect-choice", [enemy.objectId])).toThrow();
        answerDecision(game, "resolve-effect-choice", [match.objectId]);
        passEffectsStack(game);
      }
      expect(object(match).counters["named:training"]).toBe(1);
    }
    expect(game.state.decision).toBeNull();
    for (const ref of [other, enemy]) expect(object(ref).counters["named:training"] ?? 0).toBe(0);
    expect(p.zone("main-deck")).toHaveLength(variant === "match" ? 4 : 5);
  });
}
