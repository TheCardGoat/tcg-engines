import { it, expect } from "vitest";
import { passEffectsStack, advanceToMain, answerDecision } from "./testing/decisions.ts";
import { cardScenario, copies, resumeScenario } from "./testing/card-scenario.ts";
import { entryConditionResponse } from "./testing/entry-condition-response.ts";
import { damageScenario } from "./testing/damage-scenario.ts";
import {
  aeneanScorchingComet,
  blitzMage,
  enhancingBubble,
  fiveOfClubs,
  giantTortoise,
  heatedRavager,
  idyllQuarter,
  multistrokeFlash,
  nippingKicker,
  pericardiumFractal,
  trefoilTower,
  woodlandSquirrels,
} from "./testing/review-set.ts";

for (const matching of [true, false]) {
  for (const choose of [true, false]) {
    it(`Enhancing Bubble rejects Human targets and gives a second buff only on banishment, matching=${matching}, choose=${choose}`, () => {
      const { p, game, object, activateFor, pay } = cardScenario(enhancingBubble, {
        reserve: 4,
        matching,
        zones: {
          field: [giantTortoise, heatedRavager],
          hand: [enhancingBubble],
          graveyard: [nippingKicker, blitzMage],
          "main-deck": copies(5),
        },
      });
      const cost = matching ? 2 : 3;
      expect(() =>
        p.activate(enhancingBubble, {
          targets: { "target-1": [p.card(heatedRavager).objectId] },
          reservePayment: pay(cost),
        }),
      ).toThrow();
      const animal = p.card(giantTortoise);
      activateFor(enhancingBubble, cost, { targets: { "target-1": [animal.objectId] } });
      passEffectsStack(game);
      expect(object(animal).counters.buff).toBe(1);
      expect(() =>
        answerDecision(game, "resolve-effect-choice", [p.card(blitzMage).objectId]),
      ).toThrow();
      answerDecision(game, "resolve-effect-choice", choose ? [p.card(nippingKicker).objectId] : []);
      passEffectsStack(game);
      expect(object(animal).counters.buff).toBe(choose ? 2 : 1);
      expect(p.cards(nippingKicker, { zone: "banishment" })).toHaveLength(choose ? 1 : 0);
      expect(p.zone("memory")).toHaveLength(cost + (choose ? 1 : 0));
    });
  }
}

// Index ruling, 2026-12-18. Combat 4.1 keeps a defending player for the
// entire phase, even when the defending object loses its combat role.
for (const leaves of [true, false]) {
  it(`Heated Ravager uses the defending player after the ally ${leaves ? "leaves" : "changes sides"}`, () => {
    const subject = {
      kind: "each",
      collection: {
        zones: ["field"],
        player: "opponent",
        filter: { kind: "type", oneOf: ["ALLY"] },
      },
    } as const;
    const respond = entryConditionResponse(
      "lose-defender-" + leaves,
      leaves
        ? { kind: "destroy", subject }
        : { kind: "change-control", controller: "controller", subject },
    );
    const { p, q, game } = cardScenario(heatedRavager, {
      zones: { field: [heatedRavager], hand: [respond], "main-deck": copies(3) },
      opponent: { field: [giantTortoise], "main-deck": copies(3) },
    });
    const defender = q.card(giantTortoise);
    p.declareAttack(heatedRavager, defender);
    p.activate(respond);
    passEffectsStack(game);
    expect(game.state.decision?.kind).toBe("resolve-effect-choice");
    const restored = resumeScenario(game);
    expect(restored.object(defender).states.has("defending")).toBe(false);
    expect(restored.game.state.combat?.defendingPlayerIds).toEqual([q.id]);
    expect(() => answerDecision(restored.game, "resolve-effect-choice", [p.id])).toThrow();
    expect(() => answerDecision(restored.game, "resolve-effect-choice", [])).toThrow();
    answerDecision(restored.game, "resolve-effect-choice", [q.id]);
    passEffectsStack(restored.game);
    expect(restored.q.zone("memory")).toHaveLength(1);
    expect(restored.p.zone("memory")).toHaveLength(0);
    restored.game.resolveCombatWithoutRetaliation();
    expect(restored.object(defender).temporaryDamage).toBe(0);
  });
}

for (const permits of [false, true]) {
  for (const matching of [false, true]) {
    it(`Heated Ravager checks the defending player's draw, permitted=${permits}, matching=${matching}`, () => {
      const block = entryConditionResponse("no-defender-draw", {
        kind: "rule-modification",
        mode: "forbid",
        action: "draw",
        subject: { kind: "player", player: "opponent" },
        duration: { kind: "this-turn" },
      });
      const { p, q, game, object } = cardScenario(heatedRavager, {
        matching,
        zones: { field: [heatedRavager], hand: [block] },
        opponent: { "main-deck": copies(5) },
      });
      if (!permits) {
        p.activate(block);
        passEffectsStack(game);
      }
      const hero = q.zone("field")[0]!;
      p.declareAttack(heatedRavager, hero);
      if (matching) {
        passEffectsStack(game);
        answerDecision(game, "resolve-effect-choice", [q.id]);
      }
      game.resolveCombatWithoutRetaliation();
      const bonus = matching && permits;
      expect(q.zone("memory")).toHaveLength(bonus ? 1 : 0);
      expect(object(hero).damage).toBe(bonus ? 5 : 2);
      expect(p.zone("memory")).toHaveLength(0);
    });
  }
}

for (const matching of [false, true]) {
  for (const defenders of [1, 2, 3]) {
    it(`Multistroke Flash counts actual defenders in combat, matching=${matching}, defenders=${defenders}`, () => {
      const { p, q, game, object, stat, activateFor } = cardScenario(multistrokeFlash, {
        matching,
        reserve: 4,
        zones: { hand: [multistrokeFlash] },
        opponent: { field: copies(2, giantTortoise) },
      });
      const hero = p.zone("field")[0]!,
        attack = p.card(multistrokeFlash),
        foes = q.zone("field");
      activateFor(attack, 3, { attackAttackerId: hero.objectId });
      passEffectsStack(game);
      expect(stat(attack, "power")).toBe(3);
      answerDecision(game, "declare-resolved-attack", {
        attackerId: hero.objectId,
        targetIds: foes.slice(0, defenders).map((card) => card.objectId),
      });
      const damage = matching && defenders === 1 ? 6 : 3;
      expect(stat(attack, "power")).toBe(damage);
      game.resolveCombatWithoutRetaliation();
      expect(object(foes[0]!).damage).toBe(damage);
      expect(foes.slice(1).map((card) => object(card).temporaryDamage)).toEqual([
        defenders > 1 ? 3 : 0,
        defenders > 2 ? 3 : 0,
      ]);
    });
  }
}

for (const alreadyDistant of [false, true]) {
  it(`Trefoil Tower charges durability for a new Distant state only, already=${alreadyDistant}`, () => {
    const distant = entryConditionResponse("distant", {
      kind: "set-object-state",
      state: "distant",
      value: true,
      subject: {
        kind: "each",
        collection: { zones: ["field"], filter: { kind: "type", oneOf: ["ALLY"] } },
      },
    });
    const { p, game, object } = cardScenario(trefoilTower, {
      zones: { field: [fiveOfClubs, trefoilTower, blitzMage], hand: [distant] },
    });
    const tower = p.card(trefoilTower),
      ally = p.card(fiveOfClubs);
    if (alreadyDistant) {
      p.activate(distant);
      passEffectsStack(game);
    }
    const before = game.state;
    expect(() =>
      p.activateAbility(tower, "RXCLnj5wME-a2", {
        targets: { "target-1": [p.card(blitzMage).objectId] },
      }),
    ).toThrow();
    expect(game.state).toEqual(before);
    p.activateAbility(tower, "RXCLnj5wME-a2", { targets: { "target-1": [ally.objectId] } });
    passEffectsStack(game);
    expect(object(ally).states.has("distant")).toBe(true);
    expect(object(tower).counters.durability).toBe(alreadyDistant ? 6 : 4);
  });
}
for (const buffed of [true, false]) {
  it(`Five of Clubs has double its buffs as ranged damage, buffed=${buffed}`, () => {
    const { p, q, game, object, pay } = cardScenario(trefoilTower, {
      reserve: 5,
      zones: { field: [fiveOfClubs, trefoilTower] },
    });
    const hero = q.zone("field")[0]!,
      ally = p.card(fiveOfClubs);
    if (buffed) {
      p.activateAbility(ally, "KYG9ABDXGR-a2", { reservePayment: pay(3) });
      passEffectsStack(game);
      expect(object(ally).counters.buff).toBe(2);
      expect(() => p.activateAbility(ally, "KYG9ABDXGR-a2", { reservePayment: pay(2) })).toThrow();
    }
    p.activateAbility(trefoilTower, "RXCLnj5wME-a2", { targets: { "target-1": [ally.objectId] } });
    passEffectsStack(game);
    p.declareAttack(ally, hero);
    game.resolveCombatWithoutRetaliation();
    expect(object(hero).damage).toBe(buffed ? 7 : 1);
  });
}

it("Idyll Quarter retains its trigger on a miss and loses only that trigger after finding a domain", () => {
  const { p, q, game } = cardScenario(idyllQuarter, {
    zones: {
      field: [idyllQuarter],
      "main-deck": [...copies(4), trefoilTower, ...copies(3), trefoilTower, ...copies(4)],
    },
    opponent: { "main-deck": copies(6) },
  });
  const count = () =>
    game.state.eventHistory.filter(
      (e) => e.type === "keyword-action-performed" && e.action === "scavenge",
    ).length;
  advanceToMain(game, q.id);
  expect(count()).toBe(1);
  expect(p.cards(trefoilTower, { zone: "hand" })).toHaveLength(0);
  advanceToMain(game, q.id, game.state.turn.number);
  expect(count()).toBe(2);
  expect(p.cards(trefoilTower, { zone: "hand" })).toHaveLength(1);
  advanceToMain(game, q.id, game.state.turn.number);
  expect(count()).toBe(2);
  expect(p.cards(trefoilTower, { zone: "main-deck" })).toHaveLength(1);
});

for (const damage of [14, 15, 16]) {
  for (const matching of [true, false]) {
    it(`Pericardium Fractal takes exactly one branch at ${damage} damage, matching=${matching}`, () => {
      const { p, q, game, activateFor, object } = damageScenario(pericardiumFractal, damage, {
        matching,
        reserve: 8,
        zones: {
          hand: [pericardiumFractal, ...copies(2, aeneanScorchingComet)],
          "main-deck": [blitzMage, aeneanScorchingComet, ...copies(5)],
        },
      });
      const hero = p.zone("field")[0]!,
        foe = q.zone("field")[0]!;
      activateFor(pericardiumFractal, 3);
      passEffectsStack(game);
      expect(object(hero).damage).toBe(matching && damage === 16 ? 9 : damage);
      expect(p.cards(aeneanScorchingComet, { zone: "hand" })).toHaveLength(
        matching && damage === 14 ? 3 : 2,
      );
      const bonus = matching && damage === 15;
      expect(game.state.players[p.id]!.states.empower ?? 0).toBe(bonus ? 7 : 0);
      const targets = { "target-1": [foe.objectId] };
      activateFor(p.cards(aeneanScorchingComet, { zone: "hand" })[0]!, bonus ? 0 : 2, { targets });
      passEffectsStack(game);
      expect(object(foe).damage).toBe(bonus ? 6 : 2);
      expect(game.state.players[p.id]!.states.empower ?? 0).toBe(0);
      activateFor(p.cards(aeneanScorchingComet, { zone: "hand" })[0]!, 2, { targets });
      passEffectsStack(game);
      expect(object(foe).damage).toBe(bonus ? 8 : 4);
    });
  }
}
