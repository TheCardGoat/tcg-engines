import { it, expect } from "vitest";
import { advanceToMain, answerDecision, passEffectsStack } from "./testing/decisions.ts";
import { cardScenario, copies, resumeScenario } from "./testing/card-scenario.ts";
import { entryConditionResponse } from "./testing/entry-condition-response.ts";
import { setupPantheonBoons, generate } from "./testing/review-boons.ts";
import {
  bloodOffering,
  creepyPie,
  deliciousPastry,
  feedTheHungry,
  iceCreamSundae,
  twinsicle,
  voraciousTrainee,
  woodlandSquirrels,
} from "./testing/review-set.ts";

for (const n of [0, 1, 2]) {
  it(`Blood Offering only draws into memory if nobody sacrificed, allies=${n}`, () => {
    const { p, q, activateFor, game } = cardScenario(bloodOffering, {
      reserve: 2,
      zones: { hand: [bloodOffering], "main-deck": copies(4) },
      opponent: { field: [iceCreamSundae, ...copies(n)] },
    });
    activateFor(bloodOffering, 1);
    passEffectsStack(game);
    if (game.state.decision) {
      expect(game.state.decision.playerId).toBe(q.id);
      answerDecision(game, "resolve-effect-choice", [q.cards(woodlandSquirrels)[0]!.objectId]);
      passEffectsStack(game);
    }
    expect(q.cards(woodlandSquirrels, { zone: "graveyard" })).toHaveLength(n ? 1 : 0);
    expect(q.cards(iceCreamSundae, { zone: "field" })).toHaveLength(1);
    expect(p.zone("memory")).toHaveLength(n ? 1 : 2);
  });
}

it("Feed the Hungry chooses just one other player and gives the caster the status", () => {
  const { game, p, q, r, prepare, pay } = setupPantheonBoons({
    extras: [feedTheHungry, deliciousPastry],
    abilities: [generate(feedTheHungry)],
  });
  prepare(2);
  expect(() =>
    p.activate(feedTheHungry, { targets: { "target-player": [p.id] }, reservePayment: pay(3) }),
  ).toThrow();
  p.activate(feedTheHungry, { targets: { "target-player": [r.id] }, reservePayment: pay(3) });
  passEffectsStack(game);
  expect(game.state.players[p.id]!.states["crowds-favor"]).toBe(true);
  for (const player of [p, q, r]) {
    const pastries = player.cards(deliciousPastry, { zone: "field" });
    expect(pastries).toHaveLength(player === q ? 0 : 1);
    for (const card of pastries) expect(game.state.objects[card.objectId]!.isToken).toBe(true);
  }
});
it("Twinsicle makes two rested copies after leaving the field and retains both printed abilities", () => {
  const { game, p, q, object, pay } = cardScenario(twinsicle, {
    reserve: 5,
    zones: { field: [twinsicle], "main-deck": copies(5) },
    opponent: { "main-deck": copies(5) },
  });
  const original = p.card(twinsicle);
  expect(() => p.activateAbility(original, "uPXj1y5aas-a2", { reservePayment: pay(4) })).toThrow();
  p.activateAbility(original, "uPXj1y5aas-a3", { targets: { "target-player": [q.id] } });
  expect(object(original).zone).toBe("graveyard");
  passEffectsStack(game);
  const own = p.card(twinsicle, { zone: "field" }),
    gift = q.card(twinsicle, { zone: "field" });
  for (const token of [own, gift]) {
    expect(object(token).isToken).toBe(true);
    expect(object(token).states.has("rested")).toBe(true);
  }
  advanceToMain(game, p.id, game.state.turn.number);
  expect(object(own).states.has("rested")).toBe(true);
  expect(object(gift).states.has("rested")).toBe(true);
  p.activateAbility(own, "uPXj1y5aas-a2", { reservePayment: pay(4) });
  passEffectsStack(game);
  expect(p.cards(twinsicle, { zone: "field" })).toHaveLength(0);
  expect(q.cards(twinsicle, { zone: "field" })).toHaveLength(1);
  expect(p.zone("memory")).toHaveLength(5);
});

for (const n of [0, 1, 2, 3]) {
  it(`Voracious Trainee counts sacrifices made by the selected players only, n=${n}`, () => {
    const { game, p, q, r, prepare, pay } = setupPantheonBoons({
      as: voraciousTrainee,
      extras: [voraciousTrainee, deliciousPastry],
      abilities: [
        generate(voraciousTrainee),
        { kind: "summon", object: "Delicious Pastry", controller: "each-opponent", amount: 2 },
      ],
    });
    prepare(2);
    prepare(3);
    const chosen = [q, r, p].slice(0, n);
    p.activate(voraciousTrainee, { reservePayment: pay(2) });
    passEffectsStack(game);
    answerDecision(game, "announce-triggered-ability", {
      targets: { "target-player": chosen.map((player) => player.id) },
    });
    passEffectsStack(game);
    for (const chooser of [q, r].filter((player) => chosen.includes(player))) {
      expect(game.state.decision).toMatchObject({
        kind: "resolve-effect-choice",
        playerId: chooser.id,
      });
      answerDecision(game, "resolve-effect-choice", [
        chooser.cards(deliciousPastry, { zone: "field" })[1]!.objectId,
      ]);
      passEffectsStack(game);
    }
    for (const player of [q, r])
      expect(player.cards(deliciousPastry, { zone: "field" })).toHaveLength(
        chosen.includes(player) ? 1 : 2,
      );
    expect(game.state.objects[p.card(voraciousTrainee).objectId]!.counters.buff ?? 0).toBe(
      2 * Math.min(n, 2),
    );
  });
}

function transfer(to: "opponent" | "controller") {
  return entryConditionResponse("transfer-" + to, {
    kind: "change-control",
    controller: to,
    subject: {
      kind: "each",
      collection: { zones: ["field"], filter: { kind: "subtype", oneOf: ["FOOD"] } },
    },
  });
}
const favor = (to: "opponent" | "controller") =>
  entryConditionResponse("favor-" + to, {
    kind: "set-player-state",
    player: to,
    state: { named: "Crowd's Favor" },
    value: true,
  });

it("Creepy Pie punishes a change of controller once and rejects later gains before the status can transfer", () => {
  const { game, p, q, object, activateFor } = cardScenario(creepyPie, {
    zones: {
      hand: [
        creepyPie,
        transfer("controller"),
        transfer("opponent"),
        favor("controller"),
        ...copies(2, favor("opponent")),
      ],
      "main-deck": copies(6),
    },
    opponent: { "main-deck": copies(6) },
    reserve: 3,
  });
  activateFor(creepyPie, 2);
  passEffectsStack(game);
  expect(p.zone("main-deck")).toHaveLength(5);
  const pie = p.card(creepyPie);
  p.activate(transfer("controller"));
  passEffectsStack(game);
  expect(object(pie).zone).toBe("field");
  p.activate(p.cards(favor("opponent"), { zone: "hand" })[0]!);
  passEffectsStack(game);
  expect(game.state.players[q.id]!.states["crowds-favor"]).toBe(true);
  p.activate(transfer("opponent"));
  passEffectsStack(game);
  expect(object(pie).zone).toBe("graveyard");
  expect(game.state.players[q.id]!.states["crowds-favor"]).toBe(false);
  p.activate(favor("controller"));
  passEffectsStack(game);
  const saved = resumeScenario(game);
  advanceToMain(saved.game, p.id, game.state.turn.number);
  saved.p.activate(favor("opponent"));
  passEffectsStack(saved.game);
  expect(saved.game.state.players[p.id]!.states["crowds-favor"]).toBe(true);
  expect(saved.game.state.players[q.id]!.states["crowds-favor"]).toBe(false);
});

for (const giveAway of [false, true]) {
  it(`Ice Cream Sundae checks ownership at the controller's end phase, transferred=${giveAway}`, () => {
    const { game, p, q, object } = cardScenario(iceCreamSundae, {
      zones: { field: [iceCreamSundae], hand: [transfer("opponent")], "main-deck": copies(6) },
      opponent: { hand: copies(4), "main-deck": copies(6) },
    });
    const sundae = p.card(iceCreamSundae);
    if (giveAway) {
      p.activate(transfer("opponent"));
      passEffectsStack(game);
    }
    advanceToMain(game, q.id);
    expect(object(sundae).zone).toBe("field");
    if (giveAway) {
      for (let i = 0; i < 64 && !game.state.decision; i++) {
        const w = game.waitState();
        if (w.kind !== "opportunity") throw new Error(w.kind);
        game.player(w.playerId).pass();
      }
      expect(object(sundae).zone).toBe("graveyard");
      expect(game.state.decision).toMatchObject({ kind: "resolve-effect-choice", playerId: q.id });
      const ids = q
        .zone("hand")
        .slice(-3)
        .map((c) => c.objectId);
      answerDecision(game, "resolve-effect-choice", ids);
      passEffectsStack(game);
      expect(q.zone("memory").map((c) => c.objectId)).toEqual(expect.arrayContaining(ids));
    } else expect(p.zone("memory")).toHaveLength(0);
  });
}
it("Blood Offering counts one opponent's sacrifice even if a different opponent had no ally", () => {
  const { game, p, q, r, prepare, pay, champion } = setupPantheonBoons({
    as: bloodOffering,
    extras: [bloodOffering],
    abilities: [
      generate(bloodOffering),
      {
        kind: "generate",
        card: woodlandSquirrels.canonicalId,
        player: "controller",
        destination: { zone: "field" },
      },
    ],
  });
  prepare(2);
  p.pass();
  q.activateAbility(champion, "boon-0-a3");
  passEffectsStack(game);
  expect(q.cards(woodlandSquirrels, { zone: "field" })).toHaveLength(1);
  expect(r.cards(woodlandSquirrels, { zone: "field" })).toHaveLength(0);
  p.activate(bloodOffering, { reservePayment: pay(1) });
  passEffectsStack(game);
  if (game.state.decision) {
    expect(game.state.decision.playerId).toBe(q.id);
    answerDecision(game, "resolve-effect-choice", [
      q.card(woodlandSquirrels, { zone: "field" }).objectId,
    ]);
    passEffectsStack(game);
  }
  expect(p.zone("memory")).toHaveLength(1);
  expect(q.cards(woodlandSquirrels, { zone: "graveyard" })).toHaveLength(1);
});
