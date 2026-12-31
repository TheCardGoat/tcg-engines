import { it, expect } from "vitest";
import { grandArchiveObjectActiveKeywords } from "@tcg/grand-archive-engine/testing";
import { cardScenario, copies, resumeScenario } from "./testing/card-scenario.ts";
import { passEffectsStack, advanceToMain, answerDecision } from "./testing/decisions.ts";
import {
  unwoundTimepiece,
  sixOfClubs,
  threeOfClubs,
  threeOfHearts,
  fiveOfClubs,
  fourOfClubs,
  trefleQueenOfClubs,
  yonderAetherseeker,
  recurringAethercharge,
  aerodrift,
  verteAceOfClubs,
  veltechSalesperson,
  aquatechShell,
  plasmatechPistol,
  auricPersecution,
  fireball,
} from "./testing/review-set.ts";

it("Unwound Timepiece progresses on the same item across turns, placing a time counter only after Glimpse 12", () => {
  const { p, game, object, pay } = cardScenario(unwoundTimepiece, {
    reserve: 6,
    zones: { field: [unwoundTimepiece], "main-deck": copies(20) },
    opponent: { "main-deck": copies(6) },
  });
  const item = p.card(unwoundTimepiece);
  for (const n of [3, 6, 9, 12]) {
    if (n > 3) advanceToMain(game, p.id, game.state.turn.number);
    p.activateAbility(item, `${unwoundTimepiece.canonicalId}-a1`, { reservePayment: pay(2) });
    passEffectsStack(game);
    const d = game.state.decision;
    if (d?.kind !== "resolve-glimpse") throw new Error("Missing Timepiece Glimpse");
    expect(d.cardIds).toHaveLength(n);
    expect(object(item).counters["named:time"] ?? 0).toBe(0);
    answerDecision(game, d.kind, { kind: "reorder", top: d.cardIds, bottom: [] });
    passEffectsStack(game);
    expect(object(item).counters["named:time"] ?? 0).toBe(Number(n === 12));
  }
});

for (const position of [6, 7]) {
  it(`Six of Clubs pays once per distinct Suited cost and searches at most six, hit at ${position}`, () => {
    const { p, game, pay } = cardScenario(sixOfClubs, {
      reserve: 8,
      zones: {
        field: [sixOfClubs, threeOfClubs, threeOfHearts, fiveOfClubs],
        "main-deck": [...copies(position - 1), fourOfClubs, ...copies(5)],
      },
    });
    const use = (n: number) =>
      p.activateAbility(sixOfClubs, `${sixOfClubs.canonicalId}-a2`, { reservePayment: pay(n) });
    expect(() => use(2)).toThrow();
    expect(() => use(4)).toThrow();
    use(3);
    passEffectsStack(game);
    expect(p.cards(fourOfClubs, { zone: "hand" })).toHaveLength(Number(position === 6));
    expect(() => use(3)).toThrow();
  });
}

it("Yonder Aetherseeker scavenges on becoming distant only once across turns", () => {
  const { p, game, object, pay } = cardScenario(yonderAetherseeker, {
    reserve: 5,
    zones: {
      field: [yonderAetherseeker],
      hand: [aerodrift, aerodrift],
      "main-deck": [
        ...copies(5),
        recurringAethercharge,
        ...copies(2),
        recurringAethercharge,
        ...copies(6),
      ],
    },
    opponent: { "main-deck": copies(6) },
  });
  const source = p.card(yonderAetherseeker);
  for (const hand of p.cards(aerodrift)) {
    if (p.cards(recurringAethercharge, { zone: "hand" }).length)
      advanceToMain(game, p.id, game.state.turn.number);
    expect(object(source).states.has("distant")).toBe(false);
    p.execute({
      move: "activate-card",
      cardId: hand.objectId,
      reservePayment: pay(2),
      targets: { "target-1": [source.objectId] },
    });
    passEffectsStack(game);
    expect(p.cards(recurringAethercharge, { zone: "hand" })).toHaveLength(1);
  }
});

for (const [field, ranged] of [
  [[fiveOfClubs], 3],
  [[sixOfClubs], 0],
  [[fiveOfClubs, fourOfClubs], 6],
  [[fiveOfClubs, fiveOfClubs, trefleQueenOfClubs], 12],
] as const) {
  it(`Verte counts its own cost and grants the exact ranged tier for one turn, ranged=${ranged}`, () => {
    const { p, q, game, object, activateFor } = cardScenario(verteAceOfClubs, {
      reserve: 2,
      zones: { field: [...field], hand: [verteAceOfClubs], "main-deck": copies(6) },
      opponent: { field: [threeOfClubs], "main-deck": copies(6) },
    });
    const card = p.card(verteAceOfClubs);
    const value = () => {
      const ranged = grandArchiveObjectActiveKeywords(game.program, game.state, object(card)).find(
        (k) => k.name === "ranged",
      );
      return ranged?.name === "ranged" ? ranged.value : 0;
    };
    activateFor(verteAceOfClubs, 1);
    passEffectsStack(game);
    expect(value()).toBe(ranged);
    advanceToMain(game, q.id);
    expect(value()).toBe(0);
  });
}

for (const [count, offset] of [
  [0, 2],
  [0, 3],
  [1, 4],
  [1, 5],
  [2, 6],
  [2, 7],
] as const) {
  it(`VelTech Salesperson expands scavenge by two per item revealed, revealed=${count} item=${offset}`, () => {
    const { game, p, activateFor } = cardScenario(veltechSalesperson, {
      reserve: 3,
      zones: {
        field: [veltechSalesperson],
        hand: [auricPersecution, aquatechShell, fireball],
        memory: [plasmatechPistol],
        "main-deck": [...copies(offset), aquatechShell, ...copies(6)],
      },
    });
    const source = p.card(veltechSalesperson);
    const hand = p.card(aquatechShell, { zone: "hand" }),
      memory = p.card(plasmatechPistol);
    activateFor(auricPersecution, 2, { targets: { "target-1": [source.objectId] } });
    passEffectsStack(game);
    const s = resumeScenario(game);
    expect(() =>
      answerDecision(s.game, "resolve-effect-choice", [p.card(fireball).objectId]),
    ).toThrow();
    answerDecision(
      s.game,
      "resolve-effect-choice",
      [hand.objectId, memory.objectId].slice(0, count),
    );
    passEffectsStack(s.game);
    expect(s.object(hand).zone).toBe("hand");
    expect(s.object(memory).zone).toBe("memory");
    expect(s.p.cards(aquatechShell, { zone: "hand" })).toHaveLength(
      offset === 2 + count * 2 ? 2 : 1,
    );
    expect(s.game.state.decision).toBeNull();
  });
}
