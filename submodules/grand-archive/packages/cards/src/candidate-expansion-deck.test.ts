import { it, expect } from "vitest";
import { grandArchiveObjectActiveKeywords } from "@tcg/grand-archive-engine/testing";
import { cardScenario, copies, resumeScenario } from "./testing/card-scenario.ts";
import { passEffectsStack, advanceToMain, answerDecision } from "./testing/decisions.ts";
import {
  cryonicQuadroid,
  firstMistake,
  abidingFigures,
  fireball,
  plasmatechPistol,
  galvanicNecklace,
  cpuBot,
  preemptiveWard,
} from "./testing/review-set.ts";

for (const accept of [false, true]) {
  it(`Cryonic Quadroid privately shows only the top card during the decision, discard=${accept}`, () => {
    const { p, q, game, activateFor } = cardScenario(cryonicQuadroid, {
      reserve: 4,
      zones: { hand: [cryonicQuadroid], "main-deck": [fireball, cpuBot, ...copies(5)] },
    });
    const top = p.zone("main-deck")[0]!;
    expect(JSON.stringify(game.view(p.id))).not.toContain(fireball.canonicalId);
    activateFor(cryonicQuadroid, 3);
    passEffectsStack(game);
    const saved = resumeScenario(game);
    expect(JSON.stringify(saved.game.view(p.id))).toContain(fireball.canonicalId);
    expect(JSON.stringify(saved.game.view(q.id))).not.toContain(fireball.canonicalId);
    expect(JSON.stringify(saved.game.view(p.id))).not.toContain(cpuBot.canonicalId);
    answerDecision(saved.game, "resolve-optional-effect", accept);
    passEffectsStack(saved.game);
    expect(saved.object(top).zone).toBe(accept ? "graveyard" : "main-deck");
    expect(JSON.stringify(saved.game.view(p.id)).includes(fireball.canonicalId)).toBe(accept);
    expect(JSON.stringify(saved.game.view(q.id)).includes(fireball.canonicalId)).toBe(accept);
  });

  it(`First Mistake draws only after moving a card from hand to the bottom, return=${accept}`, () => {
    const { p, game, object, activateFor } = cardScenario(firstMistake, {
      reserve: 4,
      zones: { hand: [firstMistake, cpuBot], "main-deck": [fireball, ...copies(6)] },
    });
    const top = p.zone("main-deck")[0]!,
      bot = p.card(cpuBot);
    activateFor(firstMistake, 2);
    passEffectsStack(game);
    answerDecision(game, "resolve-optional-effect", accept);
    passEffectsStack(game);
    if (accept) {
      expect(() => answerDecision(game, "resolve-effect-choice", [top.objectId])).toThrow();
      answerDecision(game, "resolve-effect-choice", [bot.objectId]);
      passEffectsStack(game);
      expect(p.zone("main-deck").at(-1)?.objectId).toBe(bot.objectId);
    }
    expect(object(top).zone).toBe(accept ? "hand" : "main-deck");
    expect(object(bot).zone).toBe(accept ? "main-deck" : "hand");
    expect(p.zone("main-deck")).toHaveLength(7);
  });
}

it("Abiding Figures deals its damage before privately revealing exactly six cards to reorder", () => {
  const { p, q, game, object, activateFor } = cardScenario(abidingFigures, {
    life: 25,
    reserve: 3,
    zones: { hand: [abidingFigures], "main-deck": [fireball, ...copies(5), cpuBot] },
  });
  const deck = p.zone("main-deck").map((c) => c.objectId);
  activateFor(abidingFigures, 2);
  passEffectsStack(game);
  expect(object(p.zone("field")[0]!).damage).toBe(2);
  expect(game.state.decision).toMatchObject({
    kind: "resolve-glimpse",
    playerId: p.id,
    cardIds: deck.slice(0, 6),
  });
  for (const branch of [game, resumeScenario(game).game]) {
    expect(JSON.stringify(branch.view(p.id))).toContain(fireball.canonicalId);
    expect(JSON.stringify(branch.view(p.id))).not.toContain(cpuBot.canonicalId);
    expect(JSON.stringify(branch.view(q.id))).not.toContain(fireball.canonicalId);
  }
  answerDecision(game, "resolve-glimpse", {
    kind: "reorder",
    top: deck.slice(1, 6),
    bottom: [deck[0]],
  });
  passEffectsStack(game);
  expect(p.zone("main-deck").map((c) => c.objectId)).toEqual([...deck.slice(1), deck[0]]);
  expect(JSON.stringify(game.view(p.id))).not.toContain(fireball.canonicalId);
});

it("Preemptive Ward banishes itself while spellshroud remains across the opponent's turn", () => {
  const { p, q, game, object, activateFor } = cardScenario(preemptiveWard, {
    reserve: 4,
    zones: { hand: [preemptiveWard], "main-deck": copies(6) },
    opponent: { "main-deck": copies(6) },
  });
  const hero = p.zone("field")[0]!;
  const protectedHero = () =>
    grandArchiveObjectActiveKeywords(game.program, game.state, object(hero)).some(
      (k) => k.name === "spellshroud",
    );
  activateFor(preemptiveWard, 3);
  passEffectsStack(game);
  expect(p.card(preemptiveWard, { zone: "banishment" })).toBeDefined();
  expect(protectedHero()).toBe(true);
  advanceToMain(game, q.id);
  expect(protectedHero()).toBe(true);
  advanceToMain(game, p.id);
  expect(protectedHero()).toBe(false);
});

it("Plasmatech Pistol grants ranged to its own host and draws into memory", () => {
  const { p, q, game, object, activateFor } = cardScenario(plasmatechPistol, {
    reserve: 3,
    zones: { hand: [plasmatechPistol], field: [cpuBot], "main-deck": copies(3) },
    opponent: { field: [cpuBot] },
  });
  const host = p.card(cpuBot);
  activateFor(plasmatechPistol, 2, { targets: { "intrinsic-link-target": [host.objectId] } });
  passEffectsStack(game);
  const ranged = (ref: typeof host) =>
    grandArchiveObjectActiveKeywords(game.program, game.state, object(ref)).find(
      (k) => k.name === "ranged",
    );
  expect(ranged(host)).toMatchObject({ value: 1 });
  expect(ranged(q.card(cpuBot))).toBeUndefined();
  expect(p.zone("memory")).toHaveLength(3);
});

for (const [reserve, matching] of [
  [6, false],
  [6, true],
  [7, true],
] as const) {
  it(`Galvanic Necklace enters with two static counters, influence=${reserve}, matching=${matching}`, () => {
    const { p, game, object, activateFor } = cardScenario(galvanicNecklace, {
      reserve,
      matching,
      zones: { hand: [galvanicNecklace], "main-deck": copies(4) },
    });
    const host = p.zone("field")[0]!;
    activateFor(galvanicNecklace, 2, { targets: { "intrinsic-link-target": [host.objectId] } });
    passEffectsStack(game);
    expect(object(p.card(galvanicNecklace)).counters.static).toBe(2);
    expect(p.zone("hand")).toHaveLength(reserve - 2 + Number(matching && reserve <= 6));
  });
}
