import { it, expect } from "vitest";
import {
  deriveGrandArchiveNumericProperty,
  evaluateGrandArchiveAmount,
  matchesGrandArchiveCardFilter,
} from "@tcg/grand-archive-engine/runtime";
import { answerDecision, passEffectsStack } from "./testing/decisions.ts";
import { cardScenario, copies, resumeScenario } from "./testing/card-scenario.ts";
import { entryConditionResponse, removeAllies } from "./testing/entry-condition-response.ts";
import {
  mistyTheJoker,
  threeOfClubs,
  twoOfClubs,
  woodlandSquirrels,
} from "./testing/review-set.ts";

for (const zone of ["hand", "memory", "decline"]) {
  it(`Misty requires positive X, changes base cost on entry and reuses X after death, ${zone}`, () => {
    const kill = removeAllies();
    const { p, game, object, pay, activateFor } = cardScenario(mistyTheJoker, {
      reserve: 3,
      zones: {
        hand: [mistyTheJoker, kill, threeOfClubs, twoOfClubs],
        memory: [twoOfClubs],
        "main-deck": copies(5),
      },
    });
    const card = p.card(mistyTheJoker);
    const context = () => ({
      program: game.program,
      state: game.state,
      controllerId: p.id,
      bindings: {},
      sourceId: card.objectId,
    });
    const cost = () => deriveGrandArchiveNumericProperty(object(card), "reserve-cost", context());
    const base = () =>
      evaluateGrandArchiveAmount(
        { kind: "property", subject: { kind: "source" }, property: "reserve-cost", basis: "base" },
        context(),
      );
    const filter = (operator: "eq" | "lte", right: number) =>
      matchesGrandArchiveCardFilter(
        object(card),
        {
          kind: "numeric",
          comparison: {
            left: {
              kind: "property",
              subject: { kind: "candidate" },
              property: "reserve-cost",
              basis: "base",
            },
            operator,
            right,
          },
        },
        context(),
      );
    expect(cost()).toBe(0);
    expect(filter("lte", 0)).toBe(true);
    expect(filter("eq", 0)).toBe(false);
    for (const x of [undefined, 0, -1]) {
      const before = game.state;
      expect(() =>
        p.activate(card, {
          ...(x === undefined ? {} : { variables: { X: x } }),
          reservePayment: pay(0),
        }),
      ).toThrow();
      expect(game.state).toEqual(before);
    }
    const offered = p
      .legalCommands()
      .map((c) => c.command)
      .filter((c) => c.move === "activate-card" && c.cardId === card.objectId);
    expect(offered.some((c) => c.move === "activate-card" && c.variables?.X === 2)).toBe(true);
    activateFor(card, 2, { variables: { X: 2 } });
    expect(cost()).toBe(2);
    expect(base()).toBe(2);
    p.pass();
    game.player("player-two").pass();
    expect(object(card).zone).toBe("field");
    expect(cost()).toBe(0);
    passEffectsStack(game);
    expect(cost()).toBe(2);
    expect(base()).toBe(2);
    expect(filter("eq", 2)).toBe(true);
    const s = resumeScenario(game);
    s.p.activate(kill);
    passEffectsStack(s.game);
    expect(s.object(card).zone).toBe("graveyard");
    const wrong = s.p.card(threeOfClubs);
    for (const c of [wrong, s.p.cards(woodlandSquirrels, { zone: "memory" })[0]!]) {
      expect(() => answerDecision(s.game, "resolve-effect-choice", [c.objectId])).toThrow();
    }
    const chosen = s.p.card(twoOfClubs, { zone: zone === "memory" ? "memory" : "hand" });
    answerDecision(s.game, "resolve-effect-choice", zone === "decline" ? [] : [chosen.objectId]);
    passEffectsStack(s.game);
    expect(s.object(chosen).zone).toBe(zone === "decline" ? "hand" : "field");
    expect(s.p.zone("main-deck")).toHaveLength(zone === "decline" ? 5 : 4);
    expect(s.p.zone("memory")).toHaveLength(zone === "hand" ? 4 : 3);
  });
}
it("Misty put directly onto the field without declaring X sets base cost zero", () => {
  const put = entryConditionResponse("put-ally", {
    kind: "move",
    subject: {
      kind: "each",
      collection: {
        zones: ["hand"],
        filter: { kind: "name", value: "Misty, the Joker" },
      },
    },
    destination: { zone: "field" },
  });
  const kill = removeAllies();
  const { p, game, object } = cardScenario(mistyTheJoker, {
    zones: { hand: [put, kill, mistyTheJoker, twoOfClubs], "main-deck": copies(4) },
  });
  const card = p.card(mistyTheJoker);
  p.activate(put);
  passEffectsStack(game);
  expect(object(card).zone).toBe("field");
  expect(
    deriveGrandArchiveNumericProperty(object(card), "reserve-cost", {
      program: game.program,
      state: game.state,
      controllerId: p.id,
      bindings: {},
    }),
  ).toBe(0);
  p.activate(kill);
  passEffectsStack(game);
  expect(game.state.decision).toBeFalsy();
  expect(p.card(twoOfClubs, { zone: "hand" })).toBeDefined();
});
