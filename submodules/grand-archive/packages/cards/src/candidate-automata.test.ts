import { it, expect } from "vitest";
import { advanceToMain, answerDecision, passEffectsStack } from "./testing/decisions.ts";
import { cardScenario, copies, resumeScenario } from "./testing/card-scenario.ts";
import { entryConditionResponse } from "./testing/entry-condition-response.ts";
import {
  constructSlime,
  deployTheFuture,
  electechSlime,
  filmtechS,
  flametechManual,
  maundyVeltechChief,
  requestRefund,
  simpleBot,
  trainingSword,
  veltechPresidentialCard,
  woodlandSquirrels,
} from "./testing/review-set.ts";

for (const deploy of [false, true]) {
  it(`Simple Bot draws only when it enters with its ability, Deploy the Future=${deploy}`, () => {
    const { p, game, object, activateFor } = cardScenario(deployTheFuture, {
      name: "Beatrice",
      reserve: 3,
      zones: { hand: [deployTheFuture, simpleBot], "main-deck": copies(3) },
    });
    const bot = p.card(simpleBot);
    if (deploy) {
      activateFor(deployTheFuture, 2);
      passEffectsStack(game);
      expect(() =>
        answerDecision(game, "resolve-effect-choice", [p.zone("hand").at(-1)!.objectId]),
      ).toThrow();
      answerDecision(game, "resolve-effect-choice", [bot.objectId]);
    } else activateFor(simpleBot, 2);
    passEffectsStack(game);
    expect(game.state.decision).toBeFalsy();
    expect(object(bot).zone).toBe("field");
    expect(p.zone("memory")).toHaveLength(deploy ? 2 : 3);
    expect(p.zone("main-deck")).toHaveLength(deploy ? 3 : 2);
  });
}
it("Deploy the Future has no choice for the wrong champion", () => {
  const { p, game, activateFor } = cardScenario(deployTheFuture, {
    name: "Lorraine",
    reserve: 3,
    zones: { hand: [deployTheFuture, simpleBot], "main-deck": copies(3) },
  });
  activateFor(deployTheFuture, 2);
  passEffectsStack(game);
  expect(game.state.decision).toBeFalsy();
  expect(p.card(simpleBot, { zone: "hand" })).toBeDefined();
});

for (const item of [constructSlime, filmtechS, woodlandSquirrels, requestRefund]) {
  for (const accept of [false, true]) {
    it(`ElecTech Slime draws, grants Ally Link, and links only eligible cards, ${item.slug} accept=${accept}`, () => {
      const remove = entryConditionResponse("remove-host", {
        kind: "destroy",
        subject: {
          kind: "each",
          collection: { zones: ["field"], filter: { kind: "name", value: "ElecTech Slime" } },
        },
      });
      const { p, game } = cardScenario(electechSlime, {
        zones: {
          hand: [electechSlime, ...copies(3, item), remove],
          "main-deck": copies(4),
        },
      });
      const host = p.card(electechSlime);
      const cards = p.cards(item, { zone: "hand" });
      p.activate(host, {
        reservePayment: cards.map((c) => ({ kind: "card", cardId: c.objectId })),
      });
      passEffectsStack(game);
      answerDecision(game, "resolve-optional-effect", accept);
      passEffectsStack(game);
      const s = resumeScenario(game);
      expect(s.p.zone("main-deck")).toHaveLength(accept ? 3 : 4);
      expect(s.p.zone("memory")).toHaveLength(accept ? 2 : 3);
      if (!accept) return;
      const moved = cards.find((c) => s.object(c).zone !== "memory")!;
      if (item === woodlandSquirrels || item === requestRefund) {
        expect(s.object(moved).zone).toBe("banishment");
      } else {
        expect(s.object(moved)).toMatchObject({ zone: "field", hostId: host.objectId });
        s.p.activate(remove);
        passEffectsStack(s.game);
        expect(s.object(host).zone).toBe("graveyard");
        expect(s.object(moved).zone).toBe("graveyard");
      }
    });
  }
}
for (const state of ["prior", "accept", "decline"]) {
  it(`Maundy rests only for its optional materialization with no prior VelTech, ${state}`, () => {
    const { p, game, object, activateFor } = cardScenario(maundyVeltechChief, {
      phase: "materialize",
      reserve: 5,
      zones: {
        hand: [maundyVeltechChief],
        "material-deck": [trainingSword, flametechManual, veltechPresidentialCard],
        "main-deck": copies(4),
      },
    });
    if (state === "prior") {
      p.materialize(flametechManual);
      passEffectsStack(game);
    }
    advanceToMain(game, p.id);
    const chief = p.card(maundyVeltechChief),
      regalia = p.card(veltechPresidentialCard);
    activateFor(chief, 3);
    passEffectsStack(game);
    if (state !== "prior") {
      answerDecision(game, "resolve-optional-effect", state === "accept");
      passEffectsStack(game);
    }
    if (state === "accept") {
      expect(() =>
        answerDecision(game, "resolve-effect-choice", [p.card(trainingSword).objectId]),
      ).toThrow();
      answerDecision(game, "resolve-effect-choice", [regalia.objectId]);
      answerDecision(game, "announce-effect-materialization", {});
      passEffectsStack(game);
    }
    expect(game.state.decision).toBeFalsy();
    expect(object(chief).states.has("rested")).toBe(state === "accept");
    expect(object(regalia).zone).toBe(state === "accept" ? "field" : "material-deck");
  });
}
