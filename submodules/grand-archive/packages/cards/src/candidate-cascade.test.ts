import { it, expect } from "vitest";
import { advanceToMain, answerDecision, passEffectsStack } from "./testing/decisions.ts";
import { cardScenario, copies, resumeScenario } from "./testing/card-scenario.ts";
import {
  contrapassoSequence,
  evilClawCalcabrina,
  geryonParadoxSynthesis,
  neosEssence,
  simpleBot,
  woodlandSquirrels,
  blitzMage,
} from "./testing/review-set.ts";

for (const branch of ["summon", "decline", "seven", "eight"]) {
  it(`Calcabrina creates a targeted trigger only after the actual sacrifice, ${branch}`, () => {
    const { game, p, q, activateFor } = cardScenario(evilClawCalcabrina, {
      name: "Beatrice",
      reserve: 3,
      definitions: [neosEssence],
      zones: { hand: [evilClawCalcabrina], field: [neosEssence] },
      opponent: {
        field: [neosEssence],
        hand: copies(branch === "eight" ? 5 : 4),
        memory: copies(3),
      },
    });
    const own = p.card(neosEssence),
      foe = q.card(neosEssence);
    activateFor(evilClawCalcabrina, 2);
    passEffectsStack(game);
    answerDecision(game, "announce-triggered-ability", {
      modeIds: [branch === "summon" ? "mode-1" : "mode-2"],
    });
    passEffectsStack(game);
    if (branch !== "summon") {
      expect(() => answerDecision(game, "resolve-effect-choice", [foe.objectId])).toThrow();
      answerDecision(game, "resolve-effect-choice", branch === "decline" ? [] : [own.objectId]);
      passEffectsStack(game);
      if (branch !== "decline") {
        expect(p.cards(neosEssence, { zone: "field" })).toHaveLength(0);
        answerDecision(game, "announce-triggered-ability", {
          targets: { "target-opponent": [q.id] },
        });
        passEffectsStack(game);
      }
    }
    expect(game.state.decision).toBeFalsy();
    expect(p.cards(neosEssence, { zone: "field" })).toHaveLength(
      branch === "summon" ? 2 : branch === "decline" ? 1 : 0,
    );
    expect(q.zone("banishment")).toHaveLength(branch === "eight" ? 2 : 0);
    expect(q.zone("memory")).toHaveLength(branch === "eight" ? 1 : 3);
  });
}

for (const accept of [true, false]) {
  it(`Geryon summons twice, offers an Essence, and permanently animates the target, sacrifice=${accept}`, () => {
    const card = geryonParadoxSynthesis,
      id = "YA9dJPu2vn-a1";
    const { game, p, stat } = cardScenario(card, {
      definitions: [neosEssence],
      zones: { field: [card], "main-deck": copies(15) },
      opponent: { "main-deck": copies(15) },
    });
    p.activateAbility(card, id);
    passEffectsStack(game);
    const tokens = p.cards(neosEssence, { zone: "field" });
    expect(tokens).toHaveLength(2);
    advanceToMain(game, p.id, game.state.turn.number);
    const before = p.zone("hand").length;
    p.activateAbility(card, id);
    passEffectsStack(game);
    answerDecision(game, "resolve-effect-choice", accept ? [tokens[0]!.objectId] : []);
    passEffectsStack(game);
    expect(p.zone("hand").length).toBe(before + (accept ? 2 : 0));
    expect(p.cards(neosEssence, { zone: "field" })).toHaveLength(accept ? 1 : 2);
    advanceToMain(game, p.id, game.state.turn.number);
    const target = tokens[1]!;
    expect(() =>
      p.activateAbility(card, id, { targets: { "target-essence": [p.card(card).objectId] } }),
    ).toThrow();
    p.activateAbility(card, id, { targets: { "target-essence": [target.objectId] } });
    passEffectsStack(game);
    expect(stat(target, "power")).toBe(9);
    expect(stat(target, "life")).toBe(9);
    const s = resumeScenario(game);
    advanceToMain(s.game, s.q.id);
    expect(s.stat(target, "life")).toBe(9);
    expect(s.stat(target, "power")).toBe(9);
  });
}

it("Contrapasso advances once per controlled Program or Automaton, then affects both boards at 100", () => {
  const { p, q, game, object } = cardScenario(contrapassoSequence, {
    name: "Beatrice",
    zones: {
      field: [contrapassoSequence, ...copies(9, simpleBot), blitzMage],
      "main-deck": copies(18),
    },
    opponent: { field: [simpleBot, blitzMage], "main-deck": copies(18) },
  });
  const subject = p.card(contrapassoSequence),
    friend = p.card(blitzMage),
    foe = q.card(blitzMage);
  for (let turn = 1; turn <= 10; turn++) {
    advanceToMain(game, p.id, game.state.turn.number, true);
    const progress = game.state.eventHistory.filter(
      (e) => e.type === "cascade-advanced" && e.objectId === subject.objectId,
    );
    expect(progress).toHaveLength(10 * turn);
    if (turn < 10) {
      expect(object(subject).zone).toBe("field");
      expect(object(foe).zone).toBe("field");
    }
  }
  expect(object(subject).zone).toBe("graveyard");
  expect(object(friend).zone).toBe("graveyard");
  expect(object(foe).zone).toBe("graveyard");
  expect(p.cards(simpleBot, { zone: "field" })).toHaveLength(9);
  expect(q.cards(simpleBot, { zone: "field" })).toHaveLength(1);
  const s = resumeScenario(game);
  const fresh = s.p.cards(woodlandSquirrels, { zone: "hand" })[0]!;
  s.p.activate(fresh);
  passEffectsStack(s.game);
  expect(s.object(fresh).zone).toBe("graveyard");
  expect(
    s.game.state.eventHistory.some(
      (e) =>
        e.type === "object-moved" &&
        e.objectId === fresh.objectId &&
        e.to === "field" &&
        e.initialCounters?.debuff === 2,
    ),
  ).toBe(true);
});
