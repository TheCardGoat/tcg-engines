import { expect, it } from "vitest";
import { grandArchiveObjectActiveKeywords } from "@tcg/grand-archive-engine/testing";
import { advanceToMain, passEffectsStack } from "./testing/decisions.ts";
import { cardScenario, copies, resumeScenario } from "./testing/card-scenario.ts";
import { entryConditionResponse } from "./testing/entry-condition-response.ts";
import { damageSpells, dealSpellDamage } from "./testing/damage-scenario.ts";
import {
  aeneanFrostbite,
  aeneanSplinteringRime,
  biancaOpulentPortress,
  blitzMage,
  debridedEmanation,
  deflectProjectiles,
  filmtechS,
  giantTortoise,
  mechanizedShowdown,
  radiatingAssault,
  soundBarrier,
  spellshieldDouble,
  stingProwler,
  stratusDeflector,
  urgentEvacuation,
  woodlandSquirrels,
} from "./testing/review-set.ts";

function hit(n: number) {
  return entryConditionResponse("damage-" + n, {
    kind: "deal-damage",
    source: { kind: "source" },
    recipient: { kind: "champion", player: "controller" },
    amount: n,
  });
}
for (const matching of [true, false]) {
  for (const level of [2, 3]) {
    it(`Frostbite amplifies the next Spell on the same unit only, matching=${matching} level=${level}`, () => {
      const s = cardScenario(aeneanFrostbite, {
        matching,
        level,
        reserve: 6,
        zones: { hand: [aeneanFrostbite, hit(1), ...damageSpells(1, 1, 1)] },
      });
      const { p, q, game, activateFor, object } = s;
      const hero = p.zone("field")[0]!,
        foe = q.zone("field")[0]!;
      activateFor(aeneanFrostbite, 2, { targets: { "target-1": [hero.objectId] } });
      passEffectsStack(game);
      expect(object(hero).states.has("rested")).toBe(true);
      p.activate(hit(1));
      passEffectsStack(game);
      expect(object(hero).damage).toBe(1);
      dealSpellDamage(s, foe, 1);
      expect(object(foe).damage).toBe(1);
      dealSpellDamage(s, hero, 1);
      const bonus = matching && level === 3 ? 3 : 0;
      expect(object(hero).damage).toBe(2 + bonus);
      dealSpellDamage(s, hero, 1);
      expect(object(hero).damage).toBe(3 + bonus);
    });
  }
}
it("Bianca halves Spell damage to other controlled objects and rounds prevention up", () => {
  const s = cardScenario(biancaOpulentPortress, {
    reserve: 6,
    zones: { field: [biancaOpulentPortress], hand: [...damageSpells(1, 2, 1, 1), hit(2)] },
  });
  const { p, q, game, object } = s;
  const hero = p.zone("field")[0]!,
    foe = q.zone("field")[0]!,
    bianca = p.card(biancaOpulentPortress);
  dealSpellDamage(s, hero, 1);
  expect(object(hero).damage).toBe(0);
  dealSpellDamage(s, hero, 2);
  expect(object(hero).damage).toBe(1);
  p.activate(hit(2));
  passEffectsStack(game);
  expect(object(hero).damage).toBe(3);
  dealSpellDamage(s, foe, 1);
  dealSpellDamage(s, bianca, 1);
  expect(object(foe).damage).toBe(1);
  expect(object(bianca).temporaryDamage).toBe(1);
});

it("Spellshield Double counts packets and survives a save between packets", () => {
  const s = cardScenario(spellshieldDouble, {
    reserve: 4,
    zones: { hand: [spellshieldDouble, hit(1), hit(2), hit(3), ...damageSpells(1)] },
  });
  const { p, q, game, activateFor, object } = s;
  const hero = p.zone("field")[0]!,
    foe = q.zone("field")[0]!;
  activateFor(spellshieldDouble, 2);
  passEffectsStack(game);
  dealSpellDamage(s, foe, 1);
  expect(object(foe).damage).toBe(1);
  p.activate(hit(1));
  passEffectsStack(game);
  expect(object(hero).damage).toBe(0);
  const resumed = resumeScenario(game);
  for (const n of [2, 3]) {
    resumed.p.activate(hit(n));
    passEffectsStack(resumed.game);
    expect(resumed.object(hero).damage).toBe(n === 2 ? 0 : 3);
  }
});

it("Stratus Deflector banishes itself for repeated one-point prevention on one unit", () => {
  const s = cardScenario(stratusDeflector, {
    reserve: 5,
    zones: { field: [stratusDeflector], hand: damageSpells(1, 2, 2) },
  });
  const { p, q, game, object } = s;
  const item = p.card(stratusDeflector),
    hero = p.zone("field")[0]!,
    foe = q.zone("field")[0]!;
  p.activateAbility(item, "bF6ZlKj0Hn-a1", { targets: { "target-1": [hero.objectId] } });
  expect(object(item).zone).toBe("banishment");
  passEffectsStack(game);
  dealSpellDamage(s, hero, 1);
  expect(object(hero).damage).toBe(0);
  dealSpellDamage(s, hero, 2);
  dealSpellDamage(s, foe, 2);
  expect(object(hero).damage).toBe(1);
  expect(object(foe).damage).toBe(2);
});

for (const opposing of [true, false]) {
  it(`Sound Barrier protects its target all turn and grants Favor for an opposing champion=${opposing}`, () => {
    const s = cardScenario(soundBarrier, {
      reserve: 8,
      zones: { hand: [soundBarrier, hit(1), ...damageSpells(2, 2, 1)] },
    });
    const { p, q, game, object, activateFor } = s;
    const hero = (opposing ? q : p).zone("field")[0]!,
      other = (opposing ? p : q).zone("field")[0]!;
    activateFor(soundBarrier, 2, { targets: { "target-1": [hero.objectId] } });
    passEffectsStack(game);
    expect(game.state.players[p.id]!.states["crowds-favor"] === true).toBe(opposing);
    dealSpellDamage(s, hero, 2);
    dealSpellDamage(s, hero, 2);
    if (opposing) {
      p.activate(hit(1));
      passEffectsStack(game);
    } else dealSpellDamage(s, other, 1);
    expect(object(hero).damage).toBe(0);
    expect(object(other).damage).toBe(1);
  });
}

for (const matching of [true, false]) {
  for (const amount of [1, 4, 7]) {
    it(`Debrided Emanation reflects capped damage to the linked champion despite prevention, class=${matching}, packet=${amount}`, () => {
      const { p, q, game, object, activateFor } = cardScenario(debridedEmanation, {
        reserve: 14,
        matching,
        zones: { hand: [debridedEmanation, hit(amount)], field: [stratusDeflector] },
      });
      const hero = p.zone("field")[0]!,
        foe = q.zone("field")[0]!;
      activateFor(debridedEmanation, 8, { targets: { "intrinsic-link-target": [foe.objectId] } });
      passEffectsStack(game);
      p.activateAbility(stratusDeflector, "bF6ZlKj0Hn-a1", {
        targets: { "target-1": [foe.objectId] },
      });
      passEffectsStack(game);
      p.activate(hit(amount));
      passEffectsStack(game);
      expect(object(hero).damage).toBe(amount);
      expect(object(foe).damage).toBe(matching ? Math.min(amount, 4) : 0);
    });
  }
}

for (const rested of [true, false]) {
  for (const choose of [true, false]) {
    it(`Urgent Evacuation returns the chosen ally and checks rest at resolution, discount=${rested} ally=${choose}`, () => {
      const { game, p, object, activateFor } = cardScenario(urgentEvacuation, {
        reserve: 3,
        zones: {
          field: [blitzMage],
          hand: [urgentEvacuation, hit(1), hit(2)],
        },
      });
      const hero = p.zone("field")[0]!,
        mage = p.card(blitzMage),
        source = p.card(urgentEvacuation);
      const targets = { "target-1": choose ? [mage.objectId] : [] };
      if (rested) {
        const command = p
          .legalCommands()
          .map((c) => c.command)
          .find(
            (c) =>
              c.move === "activate-card" &&
              c.cardId === source.objectId &&
              c.paymentContributions?.length,
          );
        if (!command || command.move !== "activate-card")
          throw new Error("Missing rest contribution");
        p.activate(source, { targets, paymentContributions: command.paymentContributions });
      } else activateFor(source, 2, { targets });
      expect(object(hero).states.has("rested")).toBe(rested);
      passEffectsStack(game);
      expect(object(mage).zone).toBe(choose ? "memory" : "field");
      for (const amount of [1, 2]) {
        p.activate(hit(amount));
        passEffectsStack(game);
      }
      expect(object(hero).damage).toBe(rested ? 1 : 3);
    });
  }
}
for (const prepared of [true, false]) {
  const prepare = entryConditionResponse("prepare", {
    kind: "add-counter",
    counter: "preparation",
    amount: 3,
    subject: { kind: "champion", player: "controller" },
  });
  it(`Radiating Assault uses base level with Prepare=${prepared}`, () => {
    const { game, p, q, object, activateFor, stat } = cardScenario(radiatingAssault, {
      reserve: 4,
      level: 3,
      zones: { hand: [radiatingAssault, prepare] },
    });
    const hero = p.zone("field")[0]!,
      foe = q.zone("field")[0]!;
    expect(stat(foe, "level")).toBe(3);
    p.activate(prepare);
    passEffectsStack(game);
    activateFor(radiatingAssault, 2, {
      ...(prepared ? { prepareAbilityIndexes: [0] } : {}),
      targets: { "target-1": [foe.objectId] },
    });
    passEffectsStack(game);
    expect(object(hero).counters.preparation ?? 0).toBe(prepared ? 0 : 3);
    // The scenario adds a level modifier to a level-zero Spirit.
    expect(object(foe).damage).toBe(prepared ? 3 : 2);
  });
}
it("Mechanized Showdown wakes a non-Human and prohibits only attacks on champions", () => {
  const { p, q, game, object, activateFor, pay } = cardScenario(mechanizedShowdown, {
    reserve: 3,
    zones: {
      field: [giantTortoise, blitzMage],
      hand: [mechanizedShowdown],
    },
    opponent: { field: [blitzMage] },
  });
  const ally = p.card(giantTortoise),
    foe = q.zone("field")[0]!;
  p.declareAttack(ally, foe);
  game.resolveCombatWithoutRetaliation();
  expect(object(ally).states.has("rested")).toBe(true);
  expect(() =>
    p.activate(mechanizedShowdown, {
      reservePayment: pay(2),
      targets: { "target-1": [p.card(blitzMage).objectId] },
    }),
  ).toThrow();
  activateFor(mechanizedShowdown, 2, { targets: { "target-1": [ally.objectId] } });
  passEffectsStack(game);
  expect(object(ally).states.has("rested")).toBe(false);
  const before = game.state;
  expect(() => p.declareAttack(ally, foe)).toThrow();
  expect(game.state).toEqual(before);
  p.declareAttack(ally, q.card(blitzMage));
  game.resolveCombatWithoutRetaliation();
  expect(q.cards(blitzMage, { zone: "graveyard" })).toHaveLength(1);
});

it("FilmTech S removes stealth and blocks a new grant only until end of turn", () => {
  const grant = entryConditionResponse("stealth", {
    kind: "continuous",
    subjects: {
      kind: "each",
      collection: { zones: ["field"], filter: { kind: "type", oneOf: ["ALLY"] } },
    },
    layer: { layer: "D", modifies: "ability" },
    change: { kind: "grant-keyword", keyword: { name: "stealth" } },
    affectedSet: "locked",
    duration: { kind: "this-turn" },
  });
  const { p, q, game, object } = cardScenario(filmtechS, {
    zones: { field: [filmtechS, blitzMage], hand: [grant] },
    opponent: { field: [stingProwler], "main-deck": copies(1) },
  });
  const foe = q.card(stingProwler),
    item = p.card(filmtechS);
  const has = (ref: typeof foe) =>
    grandArchiveObjectActiveKeywords(game.program, game.state, object(ref)).some(
      (k) => k.name === "stealth",
    );
  expect(has(foe)).toBe(true);
  p.activateAbility(item, "qCz3qp0VOw-a1", { targets: { "target-1": [foe.objectId] } });
  passEffectsStack(game);
  expect(object(item).states.has("rested")).toBe(true);
  expect(has(foe)).toBe(false);
  p.activate(grant);
  passEffectsStack(game);
  expect(has(foe)).toBe(false);
  expect(has(p.card(blitzMage))).toBe(true);
  advanceToMain(game, q.id);
  expect(has(foe)).toBe(true);
  expect(has(p.card(blitzMage))).toBe(false);
});

for (const choose of [false, true]) {
  for (const [level, price] of [
    [4, 10],
    [5, 6],
    [9, 2],
  ] as const) {
    it(`Aenean Splintering Rime destroys only selected rested objects before resting the other side, choose=${choose}, LV${level}`, () => {
      const rest = entryConditionResponse("rest", {
        kind: "rest",
        subject: {
          kind: "each",
          collection: {
            zones: ["field"],
            filter: { kind: "not", filter: { kind: "type", oneOf: ["ALLY"] } },
          },
        },
      });
      const { game, p, q, object, activateFor, pay } = cardScenario(aeneanSplinteringRime, {
        level,
        reserve: price + 1,
        zones: {
          field: [blitzMage, filmtechS],
          hand: [rest, aeneanSplinteringRime],
        },
        opponent: { field: [blitzMage, filmtechS] },
      });
      const ally = q.card(blitzMage),
        foe = q.zone("field")[0]!,
        items = [p.card(filmtechS), q.card(filmtechS)];
      p.activate(rest);
      passEffectsStack(game);
      for (const invalid of [ally, foe]) {
        const before = game.state;
        expect(() =>
          p.activate(aeneanSplinteringRime, {
            reservePayment: pay(price),
            targets: { "target-1": [invalid.objectId] },
          }),
        ).toThrow();
        expect(game.state).toEqual(before);
      }
      activateFor(aeneanSplinteringRime, price, {
        targets: { "target-1": choose ? items.map((c) => c.objectId) : [] },
      });
      passEffectsStack(game);
      for (const item of items) expect(object(item).zone).toBe(choose ? "graveyard" : "field");
      expect(object(ally).states.has("rested")).toBe(true);
      expect(object(p.card(blitzMage)).states.has("rested")).toBe(false);
    });
  }
}
for (const opposing of [true, false]) {
  it(`Deflect Projectiles tracks a four-point pool only against distant sources, opposing=${opposing}`, () => {
    const source = { kind: "champion", player: opposing ? "opponent" : "controller" } as const;
    const distant = entryConditionResponse("distant", {
      kind: "set-object-state",
      subject: source,
      state: "distant",
      value: true,
    });
    const volley = entryConditionResponse("volley", {
      kind: "deal-damage",
      source,
      recipient: { kind: "champion", player: "controller" },
      amount: 3,
    });
    const { game, p, object, activateFor } = cardScenario(deflectProjectiles, {
      reserve: 2,
      zones: {
        hand: [distant, volley, volley, hit(1), deflectProjectiles],
        "main-deck": [woodlandSquirrels],
      },
    });
    const hero = p.zone("field")[0]!;
    p.activate(distant);
    passEffectsStack(game);
    activateFor(deflectProjectiles, 1, { targets: { "target-1": [hero.objectId] } });
    passEffectsStack(game);
    expect(p.zone("memory")).toHaveLength(opposing ? 2 : 1);
    p.activate(hit(1));
    passEffectsStack(game);
    expect(object(hero).damage).toBe(1);
    for (const [i, card] of p.cards(volley, { zone: "hand" }).entries()) {
      p.activate(card);
      passEffectsStack(game);
      expect(object(hero).damage).toBe(i === 0 ? 1 : 3);
    }
  });
}
