import { expect, it } from "vitest";
import { advanceToMain, passEffectsStack } from "./testing/decisions.ts";
import { cardScenario, copies } from "./testing/card-scenario.ts";
import { entryConditionResponse } from "./testing/entry-condition-response.ts";
import {
  blitzMage,
  blisteringInsight,
  countercurrentRaider,
  fireball,
  ghastfireTormentor,
  giantTortoise,
  inVitroNostalgia,
  limbusDistrictOutskirts,
  openingRefrain,
  pallidArsonist,
  phantasmagoria,
  poitierAfterlifesConductor,
  woodlandSquirrels,
} from "./testing/review-set.ts";

const ephemeral = { activationMethod: "ephemerate" } as const;
for (const card of [countercurrentRaider, poitierAfterlifesConductor]) {
  for (const haunt of [0, 2, 3, 7, 9]) {
    for (const graveyard of [true, false]) {
      it(`${card.slug} in ${graveyard ? "graveyard" : "hand"} with ${haunt} haunt counters`, () => {
        const setup = entryConditionResponse("haunt", {
          kind: "sequence",
          effects: [
            { kind: "gain-mastery", player: "controller", mastery: "Phantasmagoria" },
            {
              kind: "add-counter",
              subject: { kind: "mastery", player: "controller", name: "Phantasmagoria" },
              counter: { named: "haunt" },
              amount: haunt,
            },
          ],
        });
        const isRaider = card === countercurrentRaider;
        const amount = graveyard && !isRaider ? 10 - Math.min(7, haunt) : 3;
        const { game, p, stat, pay, object, activateFor } = cardScenario(card, {
          reserve: amount + 1,
          definitions: [phantasmagoria],
          zones: {
            hand: [setup, ...(graveyard ? [] : [card])],
            graveyard: graveyard ? [card] : [],
          },
        });
        const ref = p.card(card);
        if (haunt) {
          p.activate(setup);
          passEffectsStack(game);
          expect(game.state.players[p.id]!.mastery?.counters["named:haunt"]).toBe(haunt);
        }
        const blocked = isRaider && graveyard && haunt < 3;
        const canPlay = p
          .legalCommands()
          .some(
            ({ command: c }) =>
              c.move === "activate-card" &&
              c.cardId === ref.objectId &&
              (!graveyard || c.activationMethod === "ephemerate"),
          );
        expect(canPlay).toBe(!blocked);
        if (blocked) {
          const before = game.state;
          expect(() => p.activate(ref, { ...ephemeral, reservePayment: pay(3) })).toThrow();
          expect(game.state).toEqual(before);
          return;
        }
        activateFor(ref, amount, graveyard ? ephemeral : {});
        passEffectsStack(game);
        expect(object(ref).states.has("ephemeral")).toBe(graveyard);
        const delta = graveyard ? haunt : 0;
        expect([stat(ref, "power"), stat(ref, "life")]).toEqual(
          isRaider ? (graveyard ? [4, 1] : [1, 4]) : [2 + delta, 3 + delta],
        );
      });
    }
  }
}

for (const graveyard of [false, true]) {
  it(`Pallid Arsonist needs a second Specter only for Ephemerate, graveyard=${graveyard}`, () => {
    const { game, p, q, object, activateFor, pay } = cardScenario(pallidArsonist, {
      reserve: 4,
      zones: {
        hand: graveyard ? [] : [pallidArsonist],
        graveyard: [...(graveyard ? [pallidArsonist] : []), blitzMage, countercurrentRaider],
      },
      opponent: { graveyard: [countercurrentRaider], field: [limbusDistrictOutskirts] },
    });
    const card = p.card(pallidArsonist),
      specter = p.card(countercurrentRaider),
      domain = q.card(limbusDistrictOutskirts);
    if (graveyard) {
      for (const invalid of [
        [],
        [card.objectId],
        [p.card(blitzMage).objectId],
        [q.card(countercurrentRaider).objectId],
      ]) {
        const before = game.state;
        expect(() =>
          p.activate(card, { ...ephemeral, reservePayment: pay(3), costSelections: [invalid] }),
        ).toThrow();
        expect(game.state).toEqual(before);
      }
    }
    const offered = p
      .legalCommands()
      .some(({ command: c }) => c.move === "activate-card" && c.cardId === card.objectId);
    activateFor(card, 3, graveyard ? { ...ephemeral, costSelections: [[specter.objectId]] } : {});
    expect(object(specter).zone).toBe(graveyard ? "banishment" : "graveyard");
    passEffectsStack(game);
    expect(object(card).states.has("ephemeral")).toBe(graveyard);
    expect(object(domain).counters.durability).toBe(4);
    expect(offered).toBe(true);
  });
}

it("Blistering Insight charges unpreventable damage before drawing and cannot leak that cost on rejection", () => {
  const { game, p, object, activateFor } = cardScenario(blisteringInsight, {
    reserve: 5,
    zones: { hand: [blisteringInsight], "main-deck": [blitzMage, giantTortoise] },
  });
  const hero = p.zone("field")[0]!;
  activateFor(blisteringInsight, 4);
  expect(object(hero).damage).toBe(4);
  expect(p.zone("main-deck")).toHaveLength(2);
  passEffectsStack(game);
  expect(p.zone("main-deck")).toHaveLength(0);
  expect(p.zone("hand")).toHaveLength(3);
});

for (const graveyard of [true, false]) {
  for (const empty of [true, false]) {
    it(`In Vitro Nostalgia leaves the top alone, shuffles only the graveyard and banishes itself, graveyard=${graveyard} empty=${empty}`, () => {
      const orders = new Set<string>();
      for (let randomSeed = 1; randomSeed <= 6; randomSeed++) {
        const pile = empty ? [] : [blitzMage, giantTortoise, openingRefrain];
        const { game, p, q, object, activateFor } = cardScenario(inVitroNostalgia, {
          reserve: 7,
          randomSeed,
          zones: {
            hand: graveyard ? [] : [inVitroNostalgia],
            graveyard: [...pile, ...(graveyard ? [inVitroNostalgia] : [])],
            "main-deck": [fireball, woodlandSquirrels],
          },
          opponent: { graveyard: [blitzMage] },
        });
        const action = p.card(inVitroNostalgia);
        const top = p.zone("main-deck").map((c) => c.objectId);
        const bottom = pile.map((c) => p.card(c).objectId).sort();
        activateFor(action, graveyard ? 6 : 2, graveyard ? ephemeral : {});
        passEffectsStack(game);
        expect(object(action).zone).toBe("banishment");
        expect(p.zone("graveyard")).toHaveLength(0);
        const deck = p.zone("main-deck").map((c) => c.objectId);
        expect(deck.slice(0, 2)).toEqual(top);
        expect(deck.slice(2).sort()).toEqual(bottom);
        expect(q.zone("graveyard")).toHaveLength(1);
        orders.add(deck.slice(2).join("/"));
      }
      if (!empty) expect(orders.size).toBeGreaterThan(1);
    });
  }
}
for (const opposing of [true, false]) {
  it(`Ghastfire Tormentor sacrifices itself to grant a temporary fire Spell activation, opposing=${opposing}`, () => {
    const { game, p, q, object, activateFor } = cardScenario(ghastfireTormentor, {
      matching: false,
      reserve: 5,
      zones: {
        field: [ghastfireTormentor],
        graveyard: [fireball, openingRefrain, blitzMage],
      },
      opponent: { graveyard: [fireball], "main-deck": copies(1), hand: copies(4) },
    });
    const tormentor = p.card(ghastfireTormentor),
      actor = opposing ? q : p;
    const spell = actor.card(fireball);
    const target = p.zone("field")[0]!;
    const canPlay = () =>
      actor
        .legalCommands()
        .some(({ command: c }) => c.move === "activate-card" && c.cardId === spell.objectId);
    if (!opposing) expect(canPlay()).toBe(false);
    const sacrifice = (id: typeof spell.objectId) =>
      p.activateAbility(tormentor, "Tv733Lcbxz-a3", { targets: { "target-spell": [id] } });
    for (const invalid of [p.card(openingRefrain), p.card(blitzMage)]) {
      const before = game.state;
      expect(() => sacrifice(invalid.objectId)).toThrow();
      expect(game.state).toEqual(before);
    }
    sacrifice(spell.objectId);
    expect(object(tormentor).zone).toBe("graveyard");
    passEffectsStack(game);
    if (opposing) {
      advanceToMain(game, q.id);
      expect(canPlay()).toBe(false);
      return;
    }
    expect(canPlay()).toBe(true);
    activateFor(spell, 4, { ...ephemeral, targets: { "target-1": [target.objectId] } });
    passEffectsStack(game);
    expect(object(target).damage).toBe(1);
    expect(object(spell).zone).toBe("banishment");
  });
}
