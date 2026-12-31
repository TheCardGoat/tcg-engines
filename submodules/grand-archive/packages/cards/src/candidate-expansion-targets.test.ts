import { it, expect } from "vitest";
import { grandArchiveObjectActiveKeywords } from "@tcg/grand-archive-engine/testing";
import { cardScenario, copies } from "./testing/card-scenario.ts";
import { passEffectsStack, advanceToMain } from "./testing/decisions.ts";
import {
  auxiliaryPower,
  powercell,
  hiemalDroid,
  machineReplicator,
  elysianTestSubject,
  collateralOverload,
  aeneanImmolation,
  trainingSword,
  caliburnOfSilencing,
  annealingFlame,
  auricPersecution,
  cremate,
  cpuBot,
  essenceAccumulator,
  woodlandSquirrels,
  machinistsWard,
  protocolRefactor,
  servitor,
} from "./testing/review-set.ts";

for (const [level, matching, price] of [
  [2, true, 4],
  [3, false, 4],
  [3, true, 2],
] as const) {
  it(`Immolation needs both level and class, level ${level}, matching ${matching}`, () => {
    const { q, p, game, activateFor, object, pay } = cardScenario(aeneanImmolation, {
      level,
      matching,
      reserve: 6,
      zones: { hand: [aeneanImmolation] },
      opponent: { field: [trainingSword, caliburnOfSilencing, cpuBot] },
    });
    const sword = q.card(trainingSword);
    for (const ref of [q.card(caliburnOfSilencing), q.card(cpuBot)])
      expect(() =>
        p.activate(aeneanImmolation, {
          targets: { "target-1": [ref.objectId] },
          reservePayment: pay(price),
        }),
      ).toThrow();
    activateFor(aeneanImmolation, price, { targets: { "target-1": [sword.objectId] } });
    passEffectsStack(game);
    expect(object(sword).zone).toBe("banishment");
  });
}

for (const choose of [true, false]) {
  it(`Annealing Flame can remove one durability or choose no weapon, choose=${choose}`, () => {
    const { q, game, object, activateFor } = cardScenario(annealingFlame, {
      reserve: 3,
      zones: { hand: [annealingFlame] },
      opponent: { field: [trainingSword] },
    });
    const sword = q.card(trainingSword);
    expect(object(sword).counters.durability).toBe(2);
    activateFor(annealingFlame, 2, { targets: { "target-1": choose ? [sword.objectId] : [] } });
    passEffectsStack(game);
    expect(object(sword).counters.durability).toBe(choose ? 1 : 2);
  });
}

it("Auric Persecution uses the destroyed object's last controller and cannot target a champion", () => {
  const { p, q, game, object, pay, activateFor } = cardScenario(auricPersecution, {
    reserve: 3,
    zones: { hand: [auricPersecution], "main-deck": copies(5) },
    opponent: { field: [woodlandSquirrels], "main-deck": copies(5) },
  });
  const enemy = q.card(woodlandSquirrels, { zone: "field" });
  expect(() =>
    p.activate(auricPersecution, {
      reservePayment: pay(2),
      targets: { "target-1": [q.zone("field")[0]!.objectId] },
    }),
  ).toThrow();
  activateFor(auricPersecution, 2, { targets: { "target-1": [enemy.objectId] } });
  passEffectsStack(game);
  expect(object(enemy).zone).toBe("graveyard");
  expect(q.zone("memory")).toHaveLength(1);
  expect(p.zone("memory")).toHaveLength(2);
});

it("Cremate requires an advanced element ally", () => {
  const { p, q, game, object, pay, activateFor } = cardScenario(cremate, {
    reserve: 4,
    zones: { hand: [cremate] },
    opponent: { field: [cpuBot, essenceAccumulator] },
  });
  const enemy = q.card(essenceAccumulator);
  expect(() =>
    p.activate(cremate, {
      reservePayment: pay(3),
      targets: { "target-1": [q.card(cpuBot).objectId] },
    }),
  ).toThrow();
  activateFor(cremate, 3, { targets: { "target-1": [enemy.objectId] } });
  passEffectsStack(game);
  expect(object(enemy).zone).toBe("graveyard");
});

for (const [matching, automaton] of [
  [false, true],
  [true, false],
  [true, true],
] as const) {
  it(`Machinist's Ward grants temporary omnishroud for the correct cost, matching=${matching} Automaton=${automaton}`, () => {
    const ally = automaton ? cpuBot : woodlandSquirrels;
    const { p, q, game, activateFor, object, pay } = cardScenario(machinistsWard, {
      matching,
      reserve: 8,
      zones: { hand: [machinistsWard, auricPersecution], field: [ally], "main-deck": copies(5) },
      opponent: { "main-deck": copies(5) },
    });
    const subject = p.card(ally, { zone: "field" });
    const has = () =>
      grandArchiveObjectActiveKeywords(game.program, game.state, object(subject)).some(
        (k) => k.name === "omnishroud",
      );
    const targets = { "target-1": [subject.objectId] };
    activateFor(machinistsWard, automaton && matching ? 2 : 4, { targets });
    passEffectsStack(game);
    expect(has()).toBe(true);
    expect(() => p.activate(auricPersecution, { targets, reservePayment: pay(2) })).toThrow();
    advanceToMain(game, q.id);
    expect(has()).toBe(false);
  });
}

it("the Automaton with Protocol Refactor still triggers as it dies and the Program loses its link", () => {
  const { p, game, object, activateFor } = cardScenario(protocolRefactor, {
    reserve: 6,
    zones: { field: [cpuBot], hand: [protocolRefactor, auricPersecution], "main-deck": copies(5) },
    definitions: [servitor],
  });
  const host = p.card(cpuBot),
    program = p.card(protocolRefactor);
  activateFor(protocolRefactor, 3, { targets: { "intrinsic-link-target": [host.objectId] } });
  passEffectsStack(game);
  expect(object(program).hostId).toBe(host.objectId);
  activateFor(auricPersecution, 2, { targets: { "target-1": [host.objectId] } });
  passEffectsStack(game);
  expect(object(host).zone).toBe("graveyard");
  expect(object(program).zone).toBe("graveyard");
  expect(p.cards(servitor, { zone: "field" })).toHaveLength(2);
});

it("Machine Replicator copies only an inexpensive Automaton token the player controls", () => {
  const { p, q, game, object, pay } = cardScenario(machineReplicator, {
    reserve: 2,
    zones: { field: [machineReplicator, cpuBot, servitor, elysianTestSubject] },
    opponent: { field: [servitor] },
  });
  const use = (ref: ReturnType<typeof p.card>) =>
    p.activateAbility(machineReplicator, `${machineReplicator.canonicalId}-a1`, {
      targets: { "copied-object": [ref.objectId] },
      reservePayment: pay(1),
    });
  for (const ref of [q.card(servitor), p.card(cpuBot), p.card(elysianTestSubject)])
    expect(() => use(ref)).toThrow();
  use(p.card(servitor));
  passEffectsStack(game);
  expect(object(p.card(machineReplicator)).states.has("rested")).toBe(true);
  expect(p.cards(servitor, { zone: "field" })).toHaveLength(2);
  expect(q.cards(servitor, { zone: "field" })).toHaveLength(1);
});

for (const asToken of [true, false]) {
  it(`Auxiliary Power can sacrifice a Powercell or a second Automaton, Powercell=${asToken}`, () => {
    const { p, game, object, activateFor, pay } = cardScenario(auxiliaryPower, {
      reserve: 3,
      level: 1,
      zones: { hand: [auxiliaryPower], field: [cpuBot, woodlandSquirrels, powercell, hiemalDroid] },
    });
    const host = p.card(cpuBot),
      ordinary = p.card(woodlandSquirrels, { zone: "field" }),
      offered = p.card(asToken ? powercell : hiemalDroid);
    const targets = { "target-1": [host.objectId] };
    expect(() =>
      p.activate(auxiliaryPower, {
        reservePayment: pay(2),
        targets,
        costSelections: [[ordinary.objectId]],
      }),
    ).toThrow();
    expect(() =>
      p.activate(auxiliaryPower, {
        reservePayment: pay(2),
        targets: { "target-1": [ordinary.objectId] },
        costSelections: [[offered.objectId]],
      }),
    ).toThrow();
    activateFor(auxiliaryPower, 2, { targets, costSelections: [[offered.objectId]] });
    expect(p.zone("field").map((c) => c.objectId)).not.toContain(offered.objectId);
    passEffectsStack(game);
    expect(object(host).counters.buff).toBe(2);
    expect(object(ordinary).counters.buff ?? 0).toBe(0);
  });
}

for (const bonus of [true, false]) {
  it(`only Beatrice may substitute an Automaton for all three reserve on Collateral Overload, bonus=${bonus}`, () => {
    const { p, q, game, object, activateFor } = cardScenario(collateralOverload, {
      name: bonus ? "Beatrice" : "Lorraine",
      life: 25,
      reserve: 4,
      zones: { hand: [collateralOverload], field: [cpuBot] },
    });
    const bot = p.card(cpuBot),
      source = p.card(collateralOverload),
      target = q.zone("field")[0]!;
    const targets = { "target-1": [target.objectId] };
    const command = p
      .legalCommands()
      .map((c) => c.command)
      .find(
        (c) =>
          c.move === "activate-card" &&
          c.cardId === source.objectId &&
          c.paymentContributions?.length,
      );
    if (bonus) {
      if (!command || command.move !== "activate-card")
        throw new Error("Missing Automaton payment");
      p.activate(source, { targets, paymentContributions: command.paymentContributions });
      expect(object(bot).zone).toBe("graveyard");
      expect(p.zone("memory")).toHaveLength(0);
    } else {
      expect(command).toBeUndefined();
      activateFor(collateralOverload, 3, { targets });
      expect(object(bot).zone).toBe("field");
    }
    passEffectsStack(game);
    expect(object(target).damage).toBe(3);
  });
}
