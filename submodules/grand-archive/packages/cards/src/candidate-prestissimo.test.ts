import { it, expect } from "vitest";
import { advanceToMain, passEffectsStack } from "./testing/decisions.ts";
import { cardScenario, copies, resumeScenario } from "./testing/card-scenario.ts";
import { entryConditionResponse } from "./testing/entry-condition-response.ts";
import {
  scherzoPrestissimo,
  spellbreakingClash,
  woodlandSquirrels,
  blitzMage,
} from "./testing/review-set.ts";

function ready(whose: "controller" | "opponent", arcane = true) {
  const banish = entryConditionResponse("banish-graveyard", {
    kind: "banish-object",
    subject: { kind: "each", collection: { zones: ["graveyard"], player: whose } },
  });
  const scenario = cardScenario(scherzoPrestissimo, {
    reserve: 3,
    zones: {
      hand: [scherzoPrestissimo, banish],
      graveyard: [arcane ? spellbreakingClash : woodlandSquirrels],
      "main-deck": copies(6),
    },
    opponent: {
      field: [woodlandSquirrels, blitzMage],
      graveyard: [spellbreakingClash],
      "main-deck": copies(6),
    },
  });
  scenario.p.activate(banish);
  passEffectsStack(scenario.game);
  return scenario;
}

for (const branch of ["foreign", "norm", "own"]) {
  it(`Scherzo Prestissimo uses only this turn's qualifying moves into your banishment, ${branch}`, () => {
    const { game, p, activateFor, pay } = ready(
      branch === "foreign" ? "opponent" : "controller",
      branch !== "norm",
    );
    const double = branch === "own";
    const before = game.state;
    const ids = ["mode-3"],
      twice = [...ids, ...ids];
    expect(() =>
      p.activate(scherzoPrestissimo, { modeIds: double ? ids : twice, reservePayment: pay(2) }),
    ).toThrow();
    expect(game.state).toEqual(before);
    activateFor(scherzoPrestissimo, 2, { modeIds: double ? twice : ids });
    passEffectsStack(game);
    expect(p.zone("memory")).toHaveLength(double ? 4 : 3);
    expect(p.zone("main-deck")).toHaveLength(double ? 4 : 5);
  });
}
for (const aim of ["both", "first", "last", "none"]) {
  it(`Repeated damage modes keep separate optional targets after save/load, ${aim}`, () => {
    const { p, q, game, activateFor, pay } = ready("controller");
    const a = q.card(woodlandSquirrels),
      b = q.card(blitzMage);
    const modeIds = ["mode-1", "mode-1"];
    const first = ["first", "both"].includes(aim),
      last = ["last", "both"].includes(aim);
    const before = game.state;
    expect(() =>
      p.activate(scherzoPrestissimo, {
        modeIds,
        reservePayment: pay(2),
        targets: { "target-1": [a.objectId], "mode-1:target-1": [a.objectId] },
      }),
    ).toThrow();
    expect(game.state).toEqual(before);
    const targets = {
      "target-1": first ? [a.objectId] : [],
      "mode-1:target-1": last ? [b.objectId] : [],
    };
    activateFor(scherzoPrestissimo, 2, { modeIds, targets });
    const s = resumeScenario(game);
    passEffectsStack(s.game);
    expect(s.object(a).zone).toBe(first ? "graveyard" : "field");
    expect(s.object(b).zone).toBe(last ? "graveyard" : "field");
    const damage = s.game.state.eventHistory.filter((e) => e.type === "damage-marked");
    expect(damage).toHaveLength(Number(first) + Number(last));
    expect(damage.every((e) => e.amount === 6)).toBe(true);
  });
}
it("Two instances of Empower resolve as separate player actions", () => {
  const { p, game, activateFor } = ready("controller");
  activateFor(scherzoPrestissimo, 2, { modeIds: ["mode-2", "mode-2"] });
  passEffectsStack(game);
  expect(game.state.players[p.id]!.states.empower).toBe(8);
  expect(
    game.state.eventHistory.filter(
      (e) => e.type === "keyword-action-performed" && e.action === "empower",
    ),
  ).toHaveLength(2);
});
it("A card still in banishment after a full turn cannot grant a second mode", () => {
  const { p, game, activateFor, pay } = ready("controller");
  advanceToMain(game, p.id, game.state.turn.number);
  expect(p.card(spellbreakingClash, { zone: "banishment" })).toBeDefined();
  expect(() =>
    p.activate(scherzoPrestissimo, { modeIds: ["mode-3", "mode-3"], reservePayment: pay(2) }),
  ).toThrow();
  activateFor(scherzoPrestissimo, 2, { modeIds: ["mode-2"] });
  passEffectsStack(game);
  expect(game.state.players[p.id]!.states.empower).toBe(4);
});
