import { it, expect } from "vitest";
import { passEffectsStack } from "./testing/decisions.ts";
import { cardScenario, copies } from "./testing/card-scenario.ts";
import { grantTestChampionLevel } from "./testing/class-bonus-test-champion.ts";
import {
  blitzMage,
  constructSlime,
  essenceCultivation,
  lorraineWanderingWarrior,
  neosEssence,
  spiritOfFire,
  threeOfHearts,
  valetJackOfHearts,
  woodlandSquirrels,
} from "./testing/review-set.ts";

for (const alternate of [true, false]) {
  it(`Valet pays the chosen price before entry, alternate=${alternate}`, () => {
    const { game, p, object, pay, activateFor } = cardScenario(valetJackOfHearts, {
      reserve: alternate ? 3 : 11,
      zones: { hand: [valetJackOfHearts, blitzMage, threeOfHearts], "main-deck": copies(30) },
    });
    const card = p.card(valetJackOfHearts),
      fire = p.card(blitzMage),
      heart = p.card(threeOfHearts);
    const options = { costOptionIndex: 1, costSelections: [[heart.objectId]] };
    for (const id of [
      card.objectId,
      fire.objectId,
      p.cards(woodlandSquirrels, { zone: "hand" })[0]!.objectId,
    ]) {
      const before = game.state;
      expect(() =>
        p.activate(card, { ...options, costSelections: [[id]], reservePayment: pay(2) }),
      ).toThrow();
      expect(game.state).toEqual(before);
    }
    const before = game.state;
    expect(() =>
      p.activate(card, {
        ...options,
        reservePayment: [...pay(1), { kind: "card", cardId: heart.objectId }],
      }),
    ).toThrow();
    expect(game.state).toEqual(before);
    if (alternate) {
      expect(
        p
          .legalCommands()
          .some(
            ({ command: c }) =>
              c.move === "activate-card" &&
              c.cardId === card.objectId &&
              c.costOptionIndex === 1 &&
              c.reservePayment?.length === 2,
          ),
      ).toBe(true);
    }
    activateFor(card, alternate ? 2 : 10, alternate ? options : {});
    expect(object(heart).zone).toBe(alternate ? "banishment" : "hand");
    passEffectsStack(game);
    expect(game.state.decision).toBeFalsy();
    expect(object(card).zone).toBe("field");
    expect(p.zone("memory")).toHaveLength(alternate ? 2 : 10);
  });
}
it("Valet deals the hit champion's printed level plus one, ignoring temporary increases", () => {
  const { game, p, q, object, stat } = cardScenario(valetJackOfHearts, {
    opponentChampion: spiritOfFire,
    opponentLineage: [grantTestChampionLevel(lorraineWanderingWarrior, 3)],
    zones: { field: [valetJackOfHearts] },
  });
  const hero = q.zone("field")[0]!;
  expect(stat(hero, "level")).toBe(4);
  p.declareAttack(valetJackOfHearts, hero);
  game.resolveCombatWithoutRetaliation();
  passEffectsStack(game);
  expect(object(hero).damage).toBe(4);
});

for (const enabled of [false, true]) {
  for (const banish of [false, true]) {
    it(`Essence Cultivation checks the Neos payment separately from reserve, enabled=${enabled}, banish=${banish}`, () => {
      const { game, p, object, pay, activateFor } = cardScenario(essenceCultivation, {
        champion: enabled ? undefined : spiritOfFire,
        definitions: [neosEssence],
        zones: { hand: [essenceCultivation, constructSlime, blitzMage], "main-deck": copies(24) },
        reserve: 3,
      });
      const spell = p.card(essenceCultivation),
        payment = p.card(constructSlime);
      const opts = enabled ? { payOptionalCost: true } : {};
      const before = game.state;
      const offered = p
        .legalCommands()
        .filter(({ command: c }) => c.move === "activate-card" && c.cardId === spell.objectId);
      expect(offered.length).toBeGreaterThan(0);
      for (const id of [spell.objectId, p.card(blitzMage).objectId]) {
        expect(() =>
          p.activate(spell, { ...opts, costSelections: [[id]], reservePayment: pay(2) }),
        ).toThrow();
        expect(game.state).toEqual(before);
      }
      const payments = { ...opts, costSelections: [[payment.objectId]] };
      expect(() =>
        p.activate(spell, {
          ...payments,
          reservePayment: [...pay(1), { kind: "card", cardId: payment.objectId }],
        }),
      ).toThrow();
      expect(game.state).toEqual(before);
      if (!enabled && !banish) {
        expect(() => p.activate(spell, { reservePayment: pay(2) })).toThrow();
        expect(game.state).toEqual(before);
        return;
      }
      activateFor(spell, 2, banish ? payments : {});
      expect(object(payment).zone).toBe(banish ? "banishment" : "hand");
      passEffectsStack(game);
      expect(p.cards(neosEssence, { zone: "field" })).toHaveLength(2);
    });
  }
}
