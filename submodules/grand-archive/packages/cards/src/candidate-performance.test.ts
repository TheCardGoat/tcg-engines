import { expect, it } from "vitest";
import {
  advanceToMain,
  advanceToPhase,
  answerDecision,
  passEffectsStack,
} from "./testing/decisions.ts";
import { cardScenario, copies } from "./testing/card-scenario.ts";
import { damageScenario } from "./testing/damage-scenario.ts";
import { createClassBonusTestChampion } from "./testing/class-bonus-test-champion.ts";
import {
  avatarOfHarmonia,
  blitzMage,
  charonLimbusOperator,
  charredReminder,
  cpuBot,
  discorpAdministratorCard,
  elysianVectorManifestor,
  empoweringVortex,
  enjoiningMelody,
  enthusiasticConcertgoers,
  giantTortoise,
  glitteringPenlight,
  harmoniousFractal,
  liberoShredder,
  openingRefrain,
  surgingAllegro,
  twirlingPerformer,
  unfetteredOptimism,
  vaporwaveAnointer,
  wavelengthProjector,
  woodlandSquirrels,
} from "./testing/review-set.ts";

for (const name of ["Casella", "Other"]) {
  it(`Enthusiastic Concertgoers makes two copies only from its original, lineage=${name}`, () => {
    const card = enthusiasticConcertgoers;
    const { game, p, activateFor, object } = cardScenario(card, {
      reserve: 4,
      name,
      zones: { hand: [card] },
    });
    const original = p.card(card);
    activateFor(card, 3);
    passEffectsStack(game);
    const copies = p.cards(card, { zone: "field" }).filter((c) => c.objectId !== original.objectId);
    expect(copies).toHaveLength(name === "Casella" ? 2 : 0);
    for (const copy of copies) expect(object(copy).isToken).toBe(true);
    expect(game.state.stack).toHaveLength(0);
  });
}
it("Avatar of Harmonia discounts three matching activations from either zone and grants temporary memory access", () => {
  const { p, q, game, object, pay, activateFor } = cardScenario(avatarOfHarmonia, {
    reserve: 14,
    zones: {
      hand: [avatarOfHarmonia, blitzMage, openingRefrain],
      memory: [...copies(4, openingRefrain), giantTortoise],
      "main-deck": copies(6),
    },
    opponent: { "main-deck": copies(1) },
  });
  const avatar = p.card(avatarOfHarmonia);
  const fromMemory = () => p.cards(openingRefrain, { zone: "memory" })[0]!;
  expect(() => p.activate(fromMemory(), { reservePayment: pay(2) })).toThrow();
  activateFor(avatar, 6);
  passEffectsStack(game);
  expect(() => p.activate(giantTortoise, { reservePayment: pay(4) })).toThrow();
  activateFor(blitzMage, 3);
  passEffectsStack(game);
  for (const [i, cost] of [0, 0, 0, 2].entries()) {
    const song = i === 1 ? p.card(openingRefrain, { zone: "hand" }) : fromMemory();
    const before = game.state;
    expect(() => p.activate(song, { reservePayment: pay(cost === 0 ? 2 : 0) })).toThrow();
    expect(game.state).toEqual(before);
    p.activate(song, { reservePayment: pay(cost) });
    passEffectsStack(game);
    expect(object(avatar).counters.buff).toBe(i + 1);
    expect(object(p.card(blitzMage)).counters.buff).toBe(i + 1);
  }
  advanceToMain(game, q.id);
  q.pass();
  expect(() => p.activate(fromMemory(), { reservePayment: pay(2) })).toThrow();
});

it("DisCorp Administrator Card counts subsequent DisCorp activations, skipping unrelated cards", () => {
  const { game, p, object, activateFor } = cardScenario(discorpAdministratorCard, {
    reserve: 10,
    zones: {
      field: [discorpAdministratorCard],
      hand: [...copies(3, cpuBot), blitzMage],
    },
  });
  const item = p.card(discorpAdministratorCard);
  p.activateAbility(item, "EhHfB258wV-a1");
  expect(object(item).zone).toBe("banishment");
  passEffectsStack(game);
  activateFor(blitzMage, 3);
  passEffectsStack(game);
  for (const price of [1, 1, 2]) {
    activateFor(p.cards(cpuBot, { zone: "hand" })[0]!, price);
    passEffectsStack(game);
  }
});
for (const music of [undefined, openingRefrain, surgingAllegro]) {
  it(`Performance and projector prices use a prior activation of ${music?.slug ?? "neither"}`, () => {
    const { game, p, object, pay, activateFor } = cardScenario(wavelengthProjector, {
      reserve: 11,
      zones: {
        field: [twirlingPerformer, wavelengthProjector],
        hand: music ? [music] : [],
        "main-deck": copies(2),
      },
    });
    if (music) {
      activateFor(music, music === openingRefrain ? 2 : 1);
      passEffectsStack(game);
    }
    const baseline = game.state.players[p.id]!.states.empower ?? 0;
    if (typeof baseline !== "number") throw new Error("Non-numeric Empower amount");
    for (const [card, id, price] of [
      [twirlingPerformer, "Ttol9EPJyO-a3", music ? 1 : 4],
      [wavelengthProjector, "AtrNxM785Q-a2", music ? 0 : 2],
    ] as const) {
      const before = game.state;
      expect(() =>
        p.activateAbility(card, id, { reservePayment: pay(price ? price - 1 : 1) }),
      ).toThrow();
      expect(game.state).toEqual(before);
      p.activateAbility(card, id, { reservePayment: pay(price) });
      passEffectsStack(game);
    }
    expect(object(p.card(twirlingPerformer)).zone).toBe("hand");
    expect(object(p.card(wavelengthProjector)).states.has("rested")).toBe(true);
    expect(game.state.players[p.id]!.states.empower).toBe(baseline + 1);
  });
}
for (const suppress of [true, false]) {
  it(`Empowering Vortex keeps its target in the suppression mode, suppress=${suppress}`, () => {
    const { game, p, q, object, activateFor } = cardScenario(empoweringVortex, {
      reserve: 3,
      zones: {
        hand: [empoweringVortex],
      },
      opponent: { field: [blitzMage], "main-deck": copies(1) },
    });
    const target = q.card(blitzMage);
    activateFor(
      empoweringVortex,
      2,
      suppress
        ? { modeIds: ["mode-1"], targets: { "target-1": [target.objectId] } }
        : { modeIds: ["mode-2"] },
    );
    passEffectsStack(game);
    expect(object(target).zone).toBe(suppress ? "banishment" : "field");
    expect(game.state.players[p.id]!.states.empower ?? 0).toBe(suppress ? 0 : 3);
    advanceToMain(game, q.id);
    expect(object(target).zone).toBe("field");
  });
}

for (const choose of [true, false]) {
  it(`Enjoining Melody permits a cheap ally and still empowers when declined, accept=${choose}`, () => {
    const { game, p, object, pay, activateFor } = cardScenario(enjoiningMelody, {
      reserve: 6,
      zones: {
        hand: [enjoiningMelody, blitzMage, giantTortoise, openingRefrain],
        memory: [cpuBot],
      },
    });
    const mage = p.card(blitzMage);
    activateFor(enjoiningMelody, 1);
    passEffectsStack(game);
    for (const bad of [giantTortoise, openingRefrain, cpuBot]) {
      expect(() => answerDecision(game, "resolve-effect-choice", [p.card(bad).objectId])).toThrow();
    }
    answerDecision(game, "resolve-effect-choice", choose ? [mage.objectId] : []);
    if (choose) {
      expect(() =>
        answerDecision(game, "announce-effect-activation", { reservePayment: pay(3) }),
      ).toThrow();
      answerDecision(game, "announce-effect-activation", {});
    }
    passEffectsStack(game);
    expect(object(mage).zone).toBe(choose ? "field" : "hand");
    expect(p.zone("memory")).toHaveLength(2);
    expect(game.state.players[p.id]!.states.empower).toBe(3);
  });
  for (const zone of ["memory", "hand"] as const) {
    it(`Unfettered Optimism waives the element only in ${zone}, choose=${choose}`, () => {
      const card = elysianVectorManifestor;
      const { game, p, object, activateFor, pay } = damageScenario(unfetteredOptimism, 3, {
        champion: createClassBonusTestChampion(unfetteredOptimism, true, "activation-discount"),
        reserve: 7,
        zones: {
          hand: [unfetteredOptimism, blitzMage, ...(zone === "hand" ? [card] : [])],
          memory: zone === "memory" ? [card] : [],
        },
      });
      const ally = p.card(card),
        hero = p.zone("field")[0]!;
      if (zone === "hand") expect(() => p.activate(ally, { reservePayment: pay(3) })).toThrow();
      activateFor(unfetteredOptimism, 2);
      passEffectsStack(game);
      expect(object(hero).damage).toBe(2);
      expect(() =>
        answerDecision(game, "resolve-effect-choice", [p.card(blitzMage).objectId]),
      ).toThrow();
      answerDecision(game, "resolve-effect-choice", choose ? [ally.objectId] : []);
      if (choose) {
        expect(() => answerDecision(game, "announce-effect-activation", {})).toThrow();
        answerDecision(game, "announce-effect-activation", { reservePayment: pay(3) });
      }
      passEffectsStack(game);
      expect(object(ally).zone).toBe(choose ? "field" : zone);
      expect(p.cards(woodlandSquirrels, { zone: "memory" })).toHaveLength(choose ? 5 : 2);
    });
  }
}
it("Glittering Penlight follows its linked ally for three distinct cascade steps", () => {
  const { game, p, object, stat, pay } = cardScenario(glitteringPenlight, {
    reserve: 7,
    phase: "materialize",
    zones: {
      "material-deck": [glitteringPenlight],
      field: [blitzMage, giantTortoise],
      hand: copies(3, openingRefrain),
      "main-deck": copies(7),
    },
  });
  const ally = p.card(blitzMage),
    item = p.card(glitteringPenlight);
  p.materialize(item, { targets: { "intrinsic-link-target": [ally.objectId] } });
  passEffectsStack(game);
  advanceToMain(game, p.id);
  for (let n = 1; n <= 3; n++) {
    const memory = p.zone("memory").length;
    p.activate(p.cards(openingRefrain, { zone: "hand" })[0]!, { reservePayment: pay(2) });
    passEffectsStack(game);
    expect(stat(ally, "power")).toBe(n === 1 ? 4 : 5);
    expect(object(ally).counters.buff ?? 0).toBe(n === 1 ? 0 : 1);
    expect(stat(p.card(giantTortoise), "power")).toBe(1);
    expect(p.zone("memory").length - memory).toBe(n === 3 ? 4 : 3);
    expect(object(item).zone).toBe(n === 3 ? "banishment" : "field");
  }
});
for (const level of [0, 1]) {
  it(`Libero Shredder retriggers On Enter only after rest, level=${level}`, () => {
    const { game, p, q, object, activateFor } = cardScenario(liberoShredder, {
      level,
      reserve: 6,
      zones: {
        field: [liberoShredder],
        hand: [surgingAllegro, openingRefrain],
        "main-deck": copies(2),
      },
      opponent: { field: [charredReminder] },
    });
    const ally = p.card(liberoShredder),
      target = q.card(charredReminder);
    activateFor(surgingAllegro, 1);
    passEffectsStack(game);
    if (level) {
      answerDecision(game, "resolve-optional-effect", true);
      passEffectsStack(game);
      expect(object(ally).states.has("rested")).toBe(true);
      answerDecision(game, "announce-triggered-ability", {
        targets: { "target-1": [target.objectId] },
      });
      passEffectsStack(game);
    }
    expect(object(target).zone).toBe(level ? "graveyard" : "field");
    activateFor(openingRefrain, 2);
    passEffectsStack(game);
    expect(game.state.decision).toBeNull();
    expect(p.zone("main-deck")).toHaveLength(1);
  });
}
it("Vaporwave Anointer offers a separate mill on activation and at the beginning of its own end phase", () => {
  const { game, p, q, activateFor } = cardScenario(vaporwaveAnointer, {
    reserve: 4,
    zones: {
      field: [vaporwaveAnointer],
      hand: [openingRefrain],
      "main-deck": [giantTortoise, blitzMage, woodlandSquirrels],
    },
    opponent: { "main-deck": copies(2) },
  });
  activateFor(openingRefrain, 2);
  passEffectsStack(game);
  answerDecision(game, "resolve-optional-effect", true);
  passEffectsStack(game);
  expect(p.card(giantTortoise, { zone: "graveyard" })).toBeDefined();
  expect(p.card(blitzMage, { zone: "memory" })).toBeDefined();
  advanceToPhase(game, p.id, "end");
  passEffectsStack(game);
  answerDecision(game, "resolve-optional-effect", false);
  passEffectsStack(game);
  advanceToMain(game, q.id);
  expect(p.zone("main-deck")).toHaveLength(1);
});

it("Charon advances its own On Enter cascade for each Fractal that enters", () => {
  const { game, p, activateFor } = cardScenario(charonLimbusOperator, {
    reserve: 5,
    zones: {
      field: [charonLimbusOperator],
      hand: copies(2, harmoniousFractal),
      "main-deck": [blitzMage, harmoniousFractal, woodlandSquirrels],
    },
  });
  for (const [i, fractal] of p.cards(harmoniousFractal, { zone: "hand" }).entries()) {
    activateFor(fractal, 2);
    passEffectsStack(game);
    const order = game.state.decision;
    if (order?.kind === "order-triggered-abilities") {
      answerDecision(game, "order-triggered-abilities", order.pendingTriggerIds);
      passEffectsStack(game);
    }
    if (i === 0) {
      const choice = game.state.decision;
      if (choice?.kind !== "resolve-glimpse") throw new Error("Missing first cascade Glimpse");
      expect(choice.cardIds).toHaveLength(2);
      answerDecision(game, "resolve-glimpse", { kind: "reorder", top: choice.cardIds, bottom: [] });
      passEffectsStack(game);
    } else {
      expect(p.cards(harmoniousFractal, { zone: "hand" })).toHaveLength(1);
      expect(p.zone("main-deck")).toHaveLength(2);
    }
  }
});
