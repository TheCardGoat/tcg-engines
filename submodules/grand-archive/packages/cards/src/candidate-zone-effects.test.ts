import { it, expect } from "vitest";
import { advanceToMain, answerDecision, passEffectsStack } from "./testing/decisions.ts";
import { cardScenario, copies, resumeScenario } from "./testing/card-scenario.ts";
import { entryConditionResponse } from "./testing/entry-condition-response.ts";
import {
  blitzMage,
  cpuBot,
  fiveOfClubs,
  fracturedMemories,
  giantTortoise,
  protocolBlitz,
  protocolCloud,
  protocolVigor,
  renderTurbid,
  silenceTheSoul,
  sonicBoomThundersEcho,
  stokeTheFlames,
  threeOfHearts,
  woodlandSquirrels,
} from "./testing/review-set.ts";

for (const controlled of [true, false]) {
  it(`Protocol Blitz snapshots links and only schedules a controlled ally for sacrifice, controlled=${controlled}`, () => {
    const { game, p, q, object, stat, activateFor } = cardScenario(protocolBlitz, {
      reserve: 5,
      zones: {
        field: controlled ? [cpuBot] : [],
        hand: [protocolCloud, protocolBlitz, protocolVigor],
        "main-deck": copies(6),
      },
      opponent: { field: controlled ? [] : [cpuBot], "main-deck": copies(6) },
    });
    const host = (controlled ? p : q).card(cpuBot),
      targets = { "intrinsic-link-target": [host.objectId] };
    activateFor(protocolCloud, 2, { targets });
    passEffectsStack(game);
    activateFor(protocolBlitz, 1, { targets });
    passEffectsStack(game);
    expect(stat(host, "power")).toBe(3);
    activateFor(protocolVigor, 0, { targets });
    passEffectsStack(game);
    expect(stat(host, "power")).toBe(3);
    expect(object(host).zone).toBe("field");
    const saved = resumeScenario(game);
    advanceToMain(saved.game, q.id, -1, true);
    expect(saved.object(host).zone).toBe(controlled ? "graveyard" : "field");
    if (!controlled) expect(saved.stat(host, "power")).toBe(1);
  });
}

for (const variant of ["cheap", "expensive", "empty"]) {
  it(`Render Turbid lets the opponent choose the card and caps sheen at three, ${variant}`, () => {
    const grant = entryConditionResponse("fracture", {
      kind: "gain-mastery",
      player: "controller",
      mastery: "Fractured Memories",
    });
    const { game, p, q, activateFor, object } = cardScenario(renderTurbid, {
      reserve: 3,
      name: "Merlin",
      definitions: [fracturedMemories],
      zones: { hand: [grant, renderTurbid] },
      opponent: { memory: variant === "empty" ? [] : [fiveOfClubs, cpuBot] },
    });
    p.activate(grant);
    passEffectsStack(game);
    activateFor(renderTurbid, 1, { targets: { "target-opponent": [q.id] } });
    passEffectsStack(game);
    if (variant !== "empty") {
      const selected = q.card(variant === "cheap" ? cpuBot : fiveOfClubs);
      expect(game.state.decision).toMatchObject({ kind: "resolve-effect-choice", playerId: q.id });
      answerDecision(game, "resolve-effect-choice", [selected.objectId]);
      passEffectsStack(game);
      expect(object(selected).zone).toBe("banishment");
    }
    expect(game.state.players[p.id]!.mastery?.counters["named:sheen"] ?? 0).toBe(
      variant === "empty" ? 0 : variant === "cheap" ? 2 : 3,
    );
  });
  it(`Sonic Boom banishes itself, resolves a random banish and caps Empower at four, ${variant}`, () => {
    const { game, p, q, pay, object } = cardScenario(sonicBoomThundersEcho, {
      reserve: 4,
      name: "Casella",
      zones: { field: [sonicBoomThundersEcho] },
      opponent: {
        memory: variant === "empty" ? [] : copies(2, variant === "cheap" ? cpuBot : fiveOfClubs),
      },
    });
    const item = p.card(sonicBoomThundersEcho);
    const targets = { "target-opponent": [q.id] };
    const before = game.state;
    expect(() =>
      p.activateAbility(item, "3toyIDa7j5-a1", { reservePayment: pay(2), targets }),
    ).toThrow();
    expect(game.state).toEqual(before);
    p.activateAbility(item, "3toyIDa7j5-a1", { reservePayment: pay(3), targets });
    expect(object(item).zone).toBe("banishment");
    passEffectsStack(game);
    expect(game.state.decision).toBeFalsy();
    expect(q.zone("banishment")).toHaveLength(variant === "empty" ? 0 : 1);
    expect(game.state.players[p.id]!.states.empower ?? 0).toBe(
      variant === "empty" ? 0 : variant === "cheap" ? 2 : 4,
    );
  });
}

for (const both of [true, false]) {
  it(`Stoke the Flames refills the two zones in order and banishes only fire cards at end, discard=${both}`, () => {
    const { game, p, q, object, activateFor } = cardScenario(stokeTheFlames, {
      reserve: 3,
      zones: {
        hand: [stokeTheFlames, threeOfHearts],
        memory: [blitzMage],
        graveyard: [giantTortoise, blitzMage],
        "main-deck": [cpuBot, protocolBlitz, ...copies(5)],
      },
      opponent: { "main-deck": copies(5) },
    });
    const hand = p.card(threeOfHearts),
      memory = p.card(blitzMage, { zone: "memory" }),
      prior = p.card(blitzMage, { zone: "graveyard" });
    activateFor(stokeTheFlames, 2);
    passEffectsStack(game);
    expect(() =>
      answerDecision(game, "resolve-effect-choice", [
        p.cards(woodlandSquirrels, { zone: "hand" })[0]!.objectId,
      ]),
    ).toThrow();
    answerDecision(game, "resolve-effect-choice", both ? [hand.objectId, memory.objectId] : []);
    passEffectsStack(game);
    expect(p.cards(cpuBot, { zone: "memory" })).toHaveLength(both ? 1 : 0);
    expect(p.cards(protocolBlitz, { zone: "hand" })).toHaveLength(both ? 1 : 0);
    expect(object(prior).zone).toBe("graveyard");
    advanceToMain(game, q.id);
    for (const card of [prior, p.card(stokeTheFlames)])
      expect(object(card).zone).toBe("banishment");
    expect(object(p.card(giantTortoise)).zone).toBe("graveyard");
    expect(object(hand).zone).toBe(both ? "banishment" : "hand");
    expect(object(memory).zone).toBe(both ? "banishment" : "memory");
  });
}

it("Silence the Soul removes all omens from the chosen card and blocks only omens until the turn ends", () => {
  const add = entryConditionResponse("omens", {
    kind: "add-counter",
    counter: "omen",
    amount: 2,
    subject: { kind: "each", collection: { zones: ["banishment"] } },
  });
  const other = entryConditionResponse("other-counter", {
    kind: "add-counter",
    counter: { named: "probe" },
    amount: 1,
    subject: { kind: "each", collection: { zones: ["banishment"] } },
  });
  const { p, q, game, object, activateFor } = cardScenario(silenceTheSoul, {
    reserve: 3,
    zones: {
      hand: [...copies(3, add), other, silenceTheSoul],
      banishment: [blitzMage],
      "main-deck": copies(5),
    },
    opponent: { banishment: [cpuBot], "main-deck": copies(5) },
  });
  const mine = p.card(blitzMage),
    foe = q.card(cpuBot);
  const mark = () => {
    p.activate(p.cards(add, { zone: "hand" })[0]!);
    passEffectsStack(game);
  };
  mark();
  expect(object(foe).counters.omen).toBe(2);
  activateFor(silenceTheSoul, 2);
  passEffectsStack(game);
  answerDecision(game, "resolve-effect-choice", [foe.objectId]);
  passEffectsStack(game);
  mark();
  expect(object(foe).counters.omen ?? 0).toBe(0);
  expect(object(mine).counters.omen).toBe(2);
  p.activate(other);
  passEffectsStack(game);
  expect(object(foe).counters["named:probe"]).toBe(1);
  advanceToMain(game, p.id, game.state.turn.number);
  mark();
  expect(object(foe).counters.omen).toBe(2);
  expect(object(mine).counters.omen).toBe(4);
});
