import { expect, it } from "vitest";
import { advanceToMain, advanceToPhase, passEffectsStack } from "./testing/decisions.ts";
import { cardScenario, copies } from "./testing/card-scenario.ts";
import { lineageTestChampion } from "./testing/champion-lineage.ts";
import {
  blisteringHaze,
  embercryptBurn,
  potionOfHealing,
  woodlandSquirrels,
  blitzMage,
  breezyConsonance,
  openingRefrain,
  lightningsPremonition,
  spiritOfFire,
  ripplingSongwarden,
} from "./testing/review-set.ts";

for (const matching of [true, false]) {
  it(`Blistering Haze blocks only the opponent for one turn, class=${matching}`, () => {
    const { game, p, q, object, activateFor, pay } = cardScenario(blisteringHaze, {
      matching,
      reserve: 5,
      zones: {
        hand: [embercryptBurn, blisteringHaze],
        field: [potionOfHealing],
        graveyard: [woodlandSquirrels],
      },
      opponent: { field: [potionOfHealing, potionOfHealing], "main-deck": copies(2) },
    });
    const hero = p.zone("field")[0]!,
      foe = q.zone("field")[0]!;
    activateFor(embercryptBurn, 2, {
      targets: { "target-card": [p.zone("graveyard")[0]!.objectId] },
    });
    passEffectsStack(game);
    expect(object(foe).damage).toBe(2);
    expect(() =>
      p.activate(blisteringHaze, { reservePayment: pay(1), targets: { "target-player": [p.id] } }),
    ).toThrow();
    activateFor(blisteringHaze, 1, { targets: { "target-player": [q.id] } });
    passEffectsStack(game);
    expect(game.state.players[p.id]!.states.empower ?? 0).toBe(matching ? 2 : 0);
    p.pass();
    q.activateAbility(q.cards(potionOfHealing, { zone: "field" })[0]!, "qtb31x97n2-a2");
    passEffectsStack(game);
    expect(object(foe).damage).toBe(2);
    p.activateAbility(potionOfHealing, "qtb31x97n2-a2");
    passEffectsStack(game);
    expect(object(hero).damage).toBe(0);
    advanceToMain(game, q.id);
    q.activateAbility(q.card(potionOfHealing, { zone: "field" }), "qtb31x97n2-a2");
    passEffectsStack(game);
    expect(object(foe).damage).toBe(0);
  });

  for (const melody of [true, false]) {
    it(`Breezy Consonance wakes the same Human with class=${matching}, melody=${melody}`, () => {
      const { game, p, q, object, activateFor } = cardScenario(breezyConsonance, {
        matching,
        reserve: 6,
        zones: {
          field: [blitzMage],
          hand: [breezyConsonance, openingRefrain],
          "main-deck": copies(3),
        },
      });
      const mage = p.card(blitzMage),
        foe = q.zone("field")[0]!;
      p.declareAttack(mage, foe);
      game.resolveCombatWithoutRetaliation();
      expect(object(mage).states.has("rested")).toBe(true);
      if (melody) {
        activateFor(openingRefrain, 2);
        passEffectsStack(game);
      }
      activateFor(breezyConsonance, 2, { targets: { "target-1": [mage.objectId] } });
      passEffectsStack(game);
      expect(object(mage).states.has("rested")).toBe(!(melody && matching));
      expect(object(foe).damage).toBe(3);
      if (melody && matching) {
        p.declareAttack(mage, foe);
        game.resolveCombatWithoutRetaliation();
        expect(object(foe).damage).toBe(8);
      }
    });
  }
}

for (const native of [true, false]) {
  it(`Lightning's Premonition draws into memory, is banished and charges for a waiver, native=${native}`, () => {
    const { game, p, activateFor } = cardScenario(lightningsPremonition, {
      champion: native ? undefined : spiritOfFire,
      reserve: 5,
      zones: {
        hand: [lightningsPremonition],
        "main-deck": [blitzMage],
      },
    });
    const amount = native ? 2 : 4;
    activateFor(lightningsPremonition, amount);
    passEffectsStack(game);
    expect(p.cards(lightningsPremonition, { zone: "banishment" })).toHaveLength(1);
    expect(p.zone("memory")).toHaveLength(amount + 1);
    expect(p.cards(blitzMage, { zone: "memory" })).toHaveLength(1);
  });
}

for (const hit of [openingRefrain, breezyConsonance]) {
  for (const gap of [0, 7, 8]) {
    it(`Rippling Songwarden scavenges only once for ${hit.slug} after ${gap} misses`, () => {
      const one = lineageTestChampion("Melody", 1),
        two = lineageTestChampion("Melody", 2);
      const { game, p, q, pay } = cardScenario(ripplingSongwarden, {
        champion: lineageTestChampion("Melody", 0),
        phase: "materialize",
        zones: {
          field: [ripplingSongwarden],
          "material-deck": [one, two],
          memory: copies(1),
          hand: [openingRefrain, ...copies(3)],
          "main-deck": [...copies(gap), hit, ...copies(3), hit, ...copies(10)],
        },
        opponent: { "main-deck": copies(4) },
      });
      p.materialize(one);
      passEffectsStack(game);
      expect(p.cards(hit, { zone: "hand" })).toHaveLength(
        (hit === openingRefrain ? 1 : 0) + (gap < 8 ? 1 : 0),
      );
      expect(p.zone("main-deck")).toHaveLength(15 + gap - (gap < 8 ? 1 : 0));
      advanceToMain(game, p.id);
      // Put two cards in memory before the next materialization.
      p.activate(p.cards(openingRefrain, { zone: "hand" })[0]!, { reservePayment: pay(2) });
      passEffectsStack(game);
      advanceToMain(game, q.id);
      advanceToPhase(game, p.id, "materialize");
      const size = p.zone("main-deck").length;
      p.materialize(two);
      passEffectsStack(game);
      expect(p.zone("main-deck")).toHaveLength(size);
      expect(
        game.state.eventHistory.filter(
          (e) => e.type === "keyword-action-performed" && e.action === "scavenge",
        ),
      ).toHaveLength(1);
    });
  }
}
