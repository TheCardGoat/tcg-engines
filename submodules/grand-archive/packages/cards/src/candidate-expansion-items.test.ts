import { expect, it } from "vitest";
import { grandArchiveObjectActiveKeywords } from "@tcg/grand-archive-engine/testing";
import { cardScenario, copies } from "./testing/card-scenario.ts";
import { answerDecision, passEffectsStack } from "./testing/decisions.ts";
import {
  cafeHost,
  orphanageCaretaker,
  deliciousPastry,
  elysianTestSubject,
  essenceAccumulator,
  essenceHarvester,
  neosEssence,
  woodlandSquirrels,
  cpuBot,
  powercell,
  surveillanceModule,
  pocketIncinerator,
  sapientialCodex,
} from "./testing/review-set.ts";

for (const [card, token, price] of [
  [cafeHost, deliciousPastry, 2],
  [orphanageCaretaker, elysianTestSubject, 3],
  [essenceAccumulator, neosEssence, 2],
] as const) {
  it(`${card.slug} summons exactly one ${token.slug} on entry`, () => {
    const { p, q, activateFor, game, object } = cardScenario(card, {
      reserve: price + 1,
      zones: { hand: [card] },
      definitions: [token],
    });
    activateFor(card, price);
    expect(p.cards(token, { zone: "field" })).toHaveLength(0);
    passEffectsStack(game);
    expect(p.cards(token, { zone: "field" })).toHaveLength(1);
    expect(q.cards(token, { zone: "field" })).toHaveLength(0);
    expect(object(p.card(token)).controllerId).toBe(p.id);
  });
}

it("discards one Essence Harvester to pay for another with the resulting Neos Essence", () => {
  const { p, game, object, pay } = cardScenario(essenceHarvester, {
    reserve: 6,
    zones: { hand: [essenceHarvester, essenceHarvester], field: [cpuBot] },
    definitions: [neosEssence],
  });
  const first = p.cards(essenceHarvester)[0]!;
  const play = (id: typeof first.objectId) =>
    p.activate(essenceHarvester, { reservePayment: pay(3), costSelections: [[id]] });
  p.execute({
    move: "activate-ability",
    sourceId: first.objectId,
    abilityId: `${essenceHarvester.canonicalId}-a3`,
    reservePayment: pay(2),
  });
  expect(object(first).zone).toBe("graveyard");
  passEffectsStack(game);
  expect(() => play(p.card(cpuBot).objectId)).toThrow();
  play(p.card(neosEssence).objectId);
  expect(p.cards(neosEssence, { zone: "field" })).toHaveLength(0);
  passEffectsStack(game);
  expect(p.cards(essenceHarvester, { zone: "field" })).toHaveLength(1);
  expect(p.zone("memory")).toHaveLength(5);
});

it("Surveillance Module stops granting true sight when banished, before the Powercell enters rested", () => {
  const { p, q, game, object, pay } = cardScenario(surveillanceModule, {
    reserve: 3,
    zones: { field: [surveillanceModule, cpuBot, woodlandSquirrels] },
    opponent: { field: [cpuBot] },
    definitions: [powercell],
  });
  const sight = () =>
    [p.card(cpuBot), p.card(woodlandSquirrels, { zone: "field" }), q.card(cpuBot)].map((ref) =>
      grandArchiveObjectActiveKeywords(game.program, game.state, object(ref)).some(
        (k) => k.name === "true-sight",
      ),
    );
  expect(sight()).toEqual([true, false, false]);
  p.activateAbility(surveillanceModule, `${surveillanceModule.canonicalId}-a2`, {
    reservePayment: pay(2),
  });
  expect(p.card(surveillanceModule, { zone: "banishment" })).toBeDefined();
  expect(sight()).toEqual([false, false, false]);
  expect(p.cards(powercell)).toHaveLength(0);
  passEffectsStack(game);
  expect(object(p.card(powercell, { zone: "field" })).states.has("rested")).toBe(true);
});

it("Pocket Incinerator draws first, so the new card can be discarded", () => {
  const { p, game, object } = cardScenario(pocketIncinerator, {
    reserve: 1,
    zones: { field: [pocketIncinerator], "main-deck": [cafeHost, ...copies(2)] },
  });
  const drawn = p.zone("main-deck")[0]!;
  p.activateAbility(pocketIncinerator, `${pocketIncinerator.canonicalId}-a1`);
  passEffectsStack(game);
  expect(object(drawn).zone).toBe("hand");
  answerDecision(game, "resolve-effect-choice", [drawn.objectId]);
  passEffectsStack(game);
  expect(object(drawn).zone).toBe("graveyard");
  expect(p.card(pocketIncinerator, { zone: "banishment" })).toBeDefined();
});

it("Sapiential Codex spends three reserve and moves an extra card directly to memory", () => {
  const { p, game, object, pay } = cardScenario(sapientialCodex, {
    reserve: 4,
    zones: { field: [sapientialCodex], "main-deck": [cafeHost, ...copies(2)] },
  });
  const drawn = p.zone("main-deck")[0]!;
  const use = (n: number) =>
    p.activateAbility(sapientialCodex, `${sapientialCodex.canonicalId}-a2`, {
      reservePayment: pay(n),
    });
  expect(() => use(2)).toThrow();
  use(3);
  expect(p.card(sapientialCodex, { zone: "banishment" })).toBeDefined();
  expect(p.zone("memory")).toHaveLength(3);
  passEffectsStack(game);
  expect(p.zone("memory")).toHaveLength(4);
  expect(object(drawn).zone).toBe("memory");
});
