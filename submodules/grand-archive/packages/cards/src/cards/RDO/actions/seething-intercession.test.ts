import { expect, it } from "vitest";
import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { createLineageTestChampion } from "../../../testing/champion-lineage.ts";
import { enableAllTestElements } from "../../../testing/class-bonus-test-champion.ts";
import { advanceToMain, passEffectsStack } from "../../../testing/decisions.ts";
import { entryConditionResponse } from "../../../testing/entry-condition-response.ts";
import { restoreImbuedEntry } from "../../../testing/imbued-entry.ts";
import { loneGunslinger } from "../../ALC/allies/lone-gunslinger.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { protectiveFractal } from "../../FTC/phantasias/protective-fractal.ts";
import { shatteringDischarge } from "../../HVN/actions/shattering-discharge.ts";
import { deliveryDroid } from "../../PRD/allies/delivery-droid.ts";
import { seethingIntercession } from "./seething-intercession.ts";

/** @covers 5Xfg69S1XX-a1 */
/** @covers 5Xfg69S1XX-a2 */
for (const jin of [true, false])
  for (const extra of [0, 1])
    for (const expire of [true, false])
      it(`pays two damage for each granted activation with the Jin influence discount, Jin=${jin}, extra=${extra}, expire=${expire}`, () => {
        const { game, p, object, pay } = cardScenario(seethingIntercession, {
          name: jin ? "Jin" : "Other",
          reserve: 4 + extra,
          zones: {
            hand: [seethingIntercession],
            banishment: [deliveryDroid],
            "main-deck": [...copies(3, deliveryDroid), ...copies(5)],
          },
          opponent: { "main-deck": copies(4) },
        });
        const hero = p.zone("field")[0]!,
          old = p.card(deliveryDroid, { zone: "banishment" }),
          top = p.zone("main-deck").slice(0, 3);
        p.activate(seethingIntercession, { reservePayment: pay(2) });
        passEffectsStack(game);
        expect(game.state.decision).toBeNull();
        for (const c of top) expect(object(c).zone).toBe("banishment");
        if (expire) advanceToMain(game, p.id, game.state.turn.number);
        const price = jin && !extra && !expire ? 0 : 1;
        expect(() => p.activate(old, { reservePayment: pay(price) })).toThrow();
        for (const [index, c] of top.entries()) {
          if (!expire && !extra && !jin && index === 2) break;
          const before = game.state;
          expect(() => p.activate(c, { reservePayment: pay(1 - price) })).toThrow();
          expect(game.state).toEqual(before);
          p.activate(c, { reservePayment: pay(price) });
          expect(object(hero).damage).toBe((index + 1) * 2);
          passEffectsStack(game);
          expect(object(c).zone).toBe("field");
        }
        expect(object(old).zone).toBe("banishment");
      });

it("banishes and grants permission to the only card of a short deck", () => {
  const { game, p, pay, object } = cardScenario(seethingIntercession, {
    reserve: 3,
    zones: { hand: [seethingIntercession], "main-deck": [deliveryDroid] },
  });
  const top = p.zone("main-deck")[0]!;
  p.activate(seethingIntercession, { reservePayment: pay(2) });
  passEffectsStack(game);
  expect(object(top).zone).toBe("banishment");
  p.activate(top, { reservePayment: pay(1) });
  passEffectsStack(game);
  expect(object(top).zone).toBe("field");
});

it("keeps the permission only for cards that never left banishment", () => {
  const remove = entryConditionResponse("banish-ally", {
    kind: "move",
    subject: {
      kind: "each",
      collection: {
        zones: ["field"],
        player: "controller",
        filter: { kind: "type", oneOf: ["ALLY"] },
      },
    },
    from: "field",
    destination: { zone: "banishment" },
  });
  const { game, p, object, pay } = cardScenario(seethingIntercession, {
    reserve: 6,
    zones: { hand: [seethingIntercession, remove], "main-deck": copies(3, deliveryDroid) },
  });
  const [first, second, third] = p.zone("main-deck");
  p.activate(seethingIntercession, { reservePayment: pay(2) });
  passEffectsStack(game);
  p.activate(first!, { reservePayment: pay(1) });
  passEffectsStack(game);
  p.activate(remove);
  passEffectsStack(game);
  expect(object(first!).zone).toBe("banishment");
  const before = game.state;
  expect(() => p.activate(first!, { reservePayment: pay(1) })).toThrow();
  expect(game.state).toEqual(before);
  for (const remaining of [second!, third!]) {
    p.activate(remaining, { reservePayment: pay(1) });
    passEffectsStack(game);
  }
  expect(object(p.zone("field")[0]!).damage).toBe(6);
});

const charge = entryConditionResponse("prepare-discharge", {
  kind: "add-counter",
  counter: { named: "charge" },
  amount: 1,
  subject: {
    kind: "each",
    collection: {
      zones: ["banishment"],
      player: "controller",
      filter: { kind: "type", oneOf: ["ACTION"] },
    },
  },
});

for (const [lineage, influence] of [
  ["Jin", 4],
  ["Jin", 5],
  ["Other", 4],
] as const)
  for (const expire of lineage === "Jin" && influence === 4 ? [true, false] : [false]) {
    it(`${lineage}, influence=${influence}, expire=${expire}: pays damage for each of the three exact cards and tracks the first three activations from banishment`, () => {
      const champion = enableAllTestElements(
        createLineageTestChampion(seethingIntercession, lineage),
      );
      const deck = Array.from({ length: 5 }, () => loneGunslinger);
      let game = GrandArchiveTestEngine.startFixture({
        playerOne: {
          champion,
          zones: {
            hand: [
              charge,
              seethingIntercession,
              ...Array.from({ length: influence }, () => woodlandSquirrels),
            ],
            banishment: [loneGunslinger, shatteringDischarge],
            "main-deck": deck,
          },
        },
        playerTwo: { champion, zones: { "main-deck": deck } },
      });
      let p = game.player("player-one");
      const q = game.player("player-two");
      const hero = p.card(champion),
        outsider = p.card(loneGunslinger, { zone: "banishment" }),
        draw = p.zone("main-deck");
      const costs = (n: number) =>
        p
          .cards(woodlandSquirrels, { zone: "hand" })
          .slice(0, n)
          .map((c) => ({ kind: "card" as const, cardId: c.objectId }));
      p.activate(charge);
      passEffectsStack(game);
      p.activate(seethingIntercession, { reservePayment: costs(2) });
      expect(p.zone("hand").length + p.zone("memory").length).toBe(influence);
      expect(p.zone("main-deck")).toEqual(draw);
      passEffectsStack(game);
      expect(game.state.decision).toBeNull();
      expect(p.zone("main-deck")).toEqual(draw.slice(3));
      expect(p.zone("banishment").slice(-3)).toEqual(draw.slice(0, 3));
      expect(game.markedDamage(hero.objectId)).toBe(0);
      game = restoreImbuedEntry(game);
      p = game.player("player-one");
      if (expire) advanceToMain(game, p.id, game.state.turn.number);
      expect(
        game.state.objects[p.card(shatteringDischarge).objectId]!.counters["named:charge"],
      ).toBe(1);
      const reduced = lineage === "Jin" && influence <= 4 && !expire;
      const cost = reduced ? 0 : 1;
      const use = (n: number) =>
        p.activate(p.card(shatteringDischarge), {
          targets: { "target-1": [q.card(champion).objectId] },
          reservePayment: costs(n),
        });
      const before = game.state;
      expect(() => use(1 - cost)).toThrow();
      expect(game.state).toEqual(before);
      use(cost);
      passEffectsStack(game);
      expect(game.markedDamage(hero.objectId)).toBe(0);
      expect(game.markedDamage(q.card(champion).objectId)).toBe(2);
      for (const [index, ally] of [draw[2]!, draw[0]!, draw[1]!].entries()) {
        const due = index < 2 ? cost : 1;
        if (p.zone("hand").length < due) advanceToMain(game, p.id, game.state.turn.number);
        const pending = game.state;
        expect(() => p.activate(outsider, { reservePayment: costs(due) })).toThrow();
        expect(() => p.activate(ally, { reservePayment: costs(1 - due) })).toThrow();
        expect(game.state).toEqual(pending);
        p.activate(ally, { reservePayment: costs(due) });
        expect(game.markedDamage(hero.objectId)).toBe(2 * (index + 1));
        expect(game.state.objects[ally.objectId]!.zone).toBe("effects-stack");
        passEffectsStack(game);
        expect(game.state.objects[ally.objectId]!.zone).toBe("field");
      }
      expect(p.zone("banishment")).toContainEqual(outsider);
    });
  }

it("does not reactivate a card that left and returned to banishment while its companions remain", () => {
  const champion = enableAllTestElements(createLineageTestChampion(seethingIntercession, "Other"));
  const game = GrandArchiveTestEngine.startFixture({
    playerOne: {
      champion,
      preserveMainDeckOrder: true,
      zones: {
        hand: [seethingIntercession, ...Array.from({ length: 5 }, () => woodlandSquirrels)],
        "main-deck": [shatteringDischarge, loneGunslinger, loneGunslinger, woodlandSquirrels],
      },
    },
    playerTwo: { champion },
  });
  const p = game.player("player-one"),
    opp = game.player("player-two");
  const source = p.zone("main-deck")[0]!;
  const pay = (n: number) =>
    p
      .cards(woodlandSquirrels, { zone: "hand" })
      .slice(0, n)
      .map((c) => ({ kind: "card" as const, cardId: c.objectId }));
  p.activate(seethingIntercession, { reservePayment: pay(2) });
  passEffectsStack(game);
  expect(game.state.decision).toBeNull();
  const cast = () =>
    p.activate(source, {
      targets: { "target-1": [opp.card(champion).objectId] },
      reservePayment: pay(1),
    });
  cast();
  passEffectsStack(game);
  expect(game.markedDamage(p.card(champion).objectId)).toBe(2);
  expect(p.zone("banishment")).toContainEqual(source);
  const pending = game.state;
  expect(() => cast()).toThrow();
  expect(game.state).toEqual(pending);
  p.activate(p.cards(loneGunslinger, { zone: "banishment" })[0]!, { reservePayment: pay(1) });
  expect(game.markedDamage(p.card(champion).objectId)).toBe(4);
});

for (const size of [0, 1, 2, 3]) {
  it(`automatically banishes the available top cards with ${size} remaining and charges through a shield`, () => {
    const champion = createLineageTestChampion(seethingIntercession, "Other");
    const deck = Array.from({ length: size }, () => woodlandSquirrels);
    const game = GrandArchiveTestEngine.startFixture({
      playerOne: {
        champion,
        zones: {
          field: [protectiveFractal],
          hand: [seethingIntercession, woodlandSquirrels, woodlandSquirrels],
          "main-deck": deck,
        },
      },
      playerTwo: { champion },
    });
    const p = game.player("player-one"),
      hero = p.card(champion);
    const cards = p.zone("main-deck");
    p.activateAbility(protectiveFractal, "1lw9n0wpbh-a2", {
      targets: { "target-1": [hero.objectId] },
    });
    passEffectsStack(game);
    p.activate(seethingIntercession, {
      reservePayment: p
        .cards(woodlandSquirrels, { zone: "hand" })
        .map((c) => ({ kind: "card", cardId: c.objectId })),
    });
    passEffectsStack(game);
    expect(game.state.decision).toBeNull();
    expect(p.zone("main-deck")).toHaveLength(0);
    expect(p.zone("banishment")).toEqual(cards);
    for (const [index, c] of cards.entries()) {
      p.activate(c);
      expect(game.markedDamage(hero.objectId)).toBe(2 * (index + 1));
      passEffectsStack(game);
      expect(game.state.objects[c.objectId]!.zone).toBe("field");
    }
    expect(p.zone("banishment")).toHaveLength(0);
  });
}
