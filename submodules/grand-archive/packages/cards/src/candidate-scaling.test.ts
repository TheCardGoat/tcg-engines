import { expect, it } from "vitest";
import { advanceToMain, answerDecision, passEffectsStack } from "./testing/decisions.ts";
import { damageScenario, dealSpellDamage, damageSpells } from "./testing/damage-scenario.ts";
import { cardScenario, copies, resumeScenario } from "./testing/card-scenario.ts";
import {
  condemnedTrinket,
  dielectricPrelate,
  diligentGarde,
  exiaElemental,
  aeneanGuidingBreeze,
  bitterUnion,
  blitzMage,
  chronowarp,
  cielAstralProjection,
  cpuBot,
  curiousProdigy,
  dewdropHares,
  giantTortoise,
  hydromanticClarity,
  limbusDistrictOutskirts,
  openingRefrain,
  scholarlyNettle,
  surgingAllegro,
  upliftingRogation,
  woodlandSquirrels,
} from "./testing/review-set.ts";

for (const matching of [true, false]) {
  for (const level of [2, 3]) {
    for (const choose of [true, false]) {
      it(`Aenean Guiding Breeze excludes only the chosen ally, class=${matching}, LV${level}, choose=${choose}`, () => {
        const { game, p, stat, q, activateFor } = cardScenario(aeneanGuidingBreeze, {
          matching,
          level,
          reserve: 2,
          zones: {
            field: [blitzMage, giantTortoise],
            hand: [aeneanGuidingBreeze],
          },
          opponent: { field: [blitzMage], "main-deck": copies(1) },
        });
        const mage = p.card(blitzMage),
          other = p.card(giantTortoise);
        activateFor(aeneanGuidingBreeze, 1, {
          targets: { "target-1": choose ? [mage.objectId] : [] },
        });
        passEffectsStack(game);
        const bonus = matching && level >= 3 ? 1 : 0;
        expect(stat(mage, "power")).toBe(3 + (choose ? 2 : bonus));
        expect(stat(other, "power")).toBe(1 + bonus);
        expect(stat(q.card(blitzMage), "power")).toBe(3);
        advanceToMain(game, q.id);
        expect(stat(mage, "power")).toBe(3);
        expect(stat(other, "power")).toBe(1);
      });
    }
  }

  it(`Scholarly Nettle excludes itself, opponents and allies without Floating Memory, class=${matching}`, () => {
    const { p, q, stat } = cardScenario(scholarlyNettle, {
      matching,
      zones: { field: [scholarlyNettle, dewdropHares, blitzMage] },
      opponent: { field: [dewdropHares] },
    });
    const body = (c: ReturnType<typeof p.card>) => [stat(c, "power"), stat(c, "life")];
    expect(body(p.card(scholarlyNettle))).toEqual([1, 2]);
    expect(body(p.card(blitzMage))).toEqual([3, 1]);
    expect(body(q.card(dewdropHares))).toEqual([1, 3]);
    expect(body(p.card(dewdropHares))).toEqual(matching ? [2, 4] : [1, 3]);
  });

  for (const count of [3, 4, 5]) {
    it(`Uplifting Rogation checks memory after payment and before its class draw, start=${count}, class=${matching}`, () => {
      const { game, p, activateFor } = cardScenario(upliftingRogation, {
        matching,
        reserve: 3,
        zones: {
          hand: [upliftingRogation],
          memory: copies(count),
          "main-deck": [blitzMage],
        },
      });
      activateFor(upliftingRogation, 2);
      passEffectsStack(game);
      expect(game.state.players[p.id]!.states.empower).toBe(count === 4 ? 4 : 1);
      expect(p.cards(blitzMage, { zone: "memory" })).toHaveLength(matching ? 1 : 0);
    });
  }
}
for (const chosen of [0, 1, 2]) {
  it(`Bitter Union draws once for each of ${chosen} controlled Elysian allies selected`, () => {
    const { game, p, q, activateFor } = cardScenario(bitterUnion, {
      reserve: 4,
      zones: {
        hand: [bitterUnion],
        field: [...copies(3, curiousProdigy), blitzMage],
        "main-deck": copies(4),
      },
      opponent: { field: [curiousProdigy] },
    });
    activateFor(bitterUnion, 3);
    passEffectsStack(game);
    const candidates = p.cards(curiousProdigy).map((c) => c.objectId);
    for (const invalid of [
      candidates,
      [candidates[0]!, candidates[0]!],
      [q.card(curiousProdigy).objectId],
      [p.card(blitzMage).objectId],
    ]) {
      const before = game.state;
      expect(() => answerDecision(game, "resolve-effect-choice", invalid)).toThrow();
      expect(game.state).toEqual(before);
    }
    answerDecision(game, "resolve-effect-choice", candidates.slice(0, chosen));
    passEffectsStack(game);
    expect(p.zone("memory")).toHaveLength(3 + chosen);
    expect(p.zone("main-deck")).toHaveLength(4 - chosen);
  });
}

it("Ciel uses new base stats when time is distorted, including after a snapshot", () => {
  const { game, p, stat, activateFor } = cardScenario(cielAstralProjection, {
    reserve: 5,
    zones: { hand: [chronowarp], field: [cielAstralProjection] },
  });
  const ciel = p.card(cielAstralProjection);
  expect([stat(ciel, "power"), stat(ciel, "life")]).toEqual([1, 4]);
  activateFor(chronowarp, 4);
  passEffectsStack(game);
  expect(game.state.gameStates["time-distorted"]).toBe(true);
  expect([stat(ciel, "power"), stat(ciel, "life")]).toEqual([7, 7]);
  expect(resumeScenario(game).stat(ciel, "life")).toBe(7);
});

it("Limbus District Outskirts reduces both sides' Automaton allies only", () => {
  const { p, q, stat } = cardScenario(limbusDistrictOutskirts, {
    zones: { field: [limbusDistrictOutskirts, blitzMage, cpuBot] },
    opponent: { field: [blitzMage, cpuBot] },
  });
  for (const player of [p, q]) {
    expect(stat(player.card(cpuBot), "power")).toBe(0);
    expect(stat(player.card(blitzMage), "power")).toBe(3);
  }
});

for (const count of [0, 1, 3, 4, 6]) {
  it(`Hydromantic Clarity ignores non-water cards and caps Empower at four (${count})`, () => {
    const { game, p, activateFor } = cardScenario(hydromanticClarity, {
      reserve: 3,
      zones: {
        hand: [hydromanticClarity],
        graveyard: [...copies(count, giantTortoise), blitzMage],
      },
      opponent: { graveyard: [giantTortoise] },
    });
    activateFor(hydromanticClarity, 2);
    passEffectsStack(game);
    expect(game.state.players[p.id]!.states.empower ?? 0).toBe(Math.min(count, 4));
  });
}
for (const melody of [true, false]) {
  it(`Surging Allegro banishes itself between empowerment steps, melody=${melody}`, () => {
    const { game, p, activateFor } = cardScenario(surgingAllegro, {
      reserve: 4,
      zones: { hand: [surgingAllegro, openingRefrain], "main-deck": [woodlandSquirrels] },
    });
    if (melody) {
      activateFor(openingRefrain, 2);
      passEffectsStack(game);
    }
    activateFor(surgingAllegro, 1);
    passEffectsStack(game);
    expect(p.cards(surgingAllegro, { zone: "banishment" })).toHaveLength(1);
    expect(game.state.players[p.id]!.states.empower).toBe(melody ? 6 : 3);
    expect(
      game.state.eventHistory.filter(
        (e) => e.type === "keyword-action-performed" && e.action === "empower",
      ),
    ).toHaveLength(melody ? 2 : 1);
  });
}

for (const matching of [true, false]) {
  for (const count of [0, 2, 4, 5]) {
    it(`Dielectric Prelate damages only opposing allies when it dies, class=${matching}, arcane=${count}`, () => {
      const s = cardScenario(dielectricPrelate, {
        matching,
        reserve: 3,
        zones: {
          field: [dielectricPrelate, giantTortoise],
          banishment: [...copies(count, surgingAllegro), blitzMage],
          hand: damageSpells(2, 1),
        },
        opponent: { field: copies(2, giantTortoise), banishment: [surgingAllegro] },
      });
      const { p, q, object } = s;
      const prelate = p.card(dielectricPrelate);
      dealSpellDamage(s, prelate, 2);
      expect(object(q.cards(giantTortoise)[0]!).temporaryDamage).toBe(0);
      dealSpellDamage(s, prelate, 1);
      expect(object(prelate).zone).toBe("graveyard");
      expect(object(p.card(giantTortoise)).temporaryDamage).toBe(0);
      expect(object(q.zone("field")[0]!).damage).toBe(0);
      for (const ally of q.cards(giantTortoise))
        expect(object(ally).temporaryDamage).toBe(matching ? Math.min(count, 4) : 0);
    });
  }
}
for (const name of ["Ciel", "Other"]) {
  it(`Diligent Garde counts only cheap omens, champion=${name}`, () => {
    const { game, p, stat, pay } = cardScenario(diligentGarde, {
      name,
      reserve: 9,
      zones: {
        field: [diligentGarde, ...copies(3, condemnedTrinket)],
        graveyard: [surgingAllegro, giantTortoise, woodlandSquirrels],
        banishment: [surgingAllegro],
      },
    });
    const garde = p.card(diligentGarde);
    expect(stat(garde, "power")).toBe(1);
    for (const [card, total] of [
      [surgingAllegro, 1],
      [giantTortoise, 1],
      [woodlandSquirrels, 2],
    ] as const) {
      const target = p.card(card, { zone: "graveyard" });
      p.activateAbility(p.cards(condemnedTrinket, { zone: "field" })[0]!, "21oy1nd4nw-a1", {
        reservePayment: pay(3),
      });
      passEffectsStack(game);
      if (game.state.decision) answerDecision(game, "resolve-effect-choice", [target.objectId]);
      passEffectsStack(game);
      expect(game.state.objects[target.objectId]!.counters.omen).toBe(1);
      expect(stat(garde, "power")).toBe(name === "Ciel" ? 1 + total : 1);
    }
  });
}
for (const damage of [0, 3, 4, 7, 8, 39, 40, 44]) {
  it(`Exia Elemental prices full groups of four and can take power from its own entry spell at ${damage} damage`, () => {
    const { game, p, object, stat, activateFor, q } = damageScenario(exiaElemental, damage, {
      reserve: 11,
      zones: { hand: [exiaElemental] },
      opponent: { "main-deck": copies(1) },
    });
    const hero = p.zone("field")[0]!,
      ally = p.card(exiaElemental);
    activateFor(ally, Math.max(0, 10 - Math.floor(damage / 4)));
    passEffectsStack(game);
    answerDecision(game, "announce-triggered-ability", {
      targets: { "target-1": [hero.objectId] },
    });
    passEffectsStack(game);
    expect(object(hero).damage).toBe(damage + 4);
    expect(stat(ally, "power")).toBe(4);
    advanceToMain(game, q.id);
    expect(stat(ally, "power")).toBe(0);
  });
}
