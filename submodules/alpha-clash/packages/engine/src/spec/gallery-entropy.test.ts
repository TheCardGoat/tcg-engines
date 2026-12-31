import { it, expect } from "vite-plus/test";
import { action, clashCard, accessory } from "@tcg/alpha-clash-cards";
import { stagedCardData } from "@tcg/alpha-clash-cards/review";
import { Spec } from "../testing/index.ts";
import { validateDeckForCatalog } from "../state.ts";
import { projectState } from "../projection.ts";
import { previewResourceCost } from "../commands.ts";
import { resourceColors } from "../resources.ts";
import {
  gallery,
  red,
  green,
  blue,
  white,
  black,
  triggers,
  roundTrip,
  spent,
} from "./nexus-helpers.ts";
const entropy = gallery("ac7-174");
const test = {
  cost: { total: 0 },
  colors: [],
  affiliation: "rogue",
  attack: 3,
  defense: 4,
} as const;
const body = clashCard({ ...test, id: "body", name: "Body" });
const price = clashCard({
  ...test,
  id: "price",
  name: "Price",
  colors: ["red"],
  cost: { total: 3, pips: { red: 1, green: 1 } },
});
const weapon = accessory({
  id: "blade",
  name: "Blade",
  subtype: "weapon",
  colors: [],
  cost: { total: 0 },
  attachCost: { white: 1, black: 1 },
  abilities: [],
});
const mill = action({
  id: "resource",
  name: "Deploy",
  cost: { total: 0 },
  colors: [],
  subtype: "basic",
  effects: [{ type: "putTopIntoResource", controller: "friendly", engaged: true, amount: 1 }],
});
const two = action({
  ...mill,
  id: "two",
  name: "Heal",
  effects: [{ type: "gainHealth", controller: "friendly", amount: 2 }],
});
const one = action({
  ...mill,
  id: "one",
  name: "One",
  effects: [{ type: "gainHealth", controller: "friendly", amount: 1 }],
});
const free = action({
  ...mill,
  id: "green",
  name: "Discount",
  effects: [
    {
      type: "nextCostReduction",
      controller: "friendly",
      cardTypes: ["clash"],
      amount: 1,
      color: "green",
    },
  ],
});
const definitions = [...stagedCardData, body, price, weapon, mill, two, one, free];
it("AC7-174 allows normal copies of colorless names and only one of every other name including reprints in the Sideboard", () => {
  const deck = Array.from({ length: 13 }, (_, i) =>
    clashCard({ ...test, id: "body" + i, name: "Body " + i }),
  );
  const coloredCopy = clashCard({ ...test, id: "copy", name: price.name, colors: ["blue"] });
  const lookup = (id: string) => {
    const card = [...deck, price, coloredCopy, entropy].find((x) => x.id === id);
    if (!card) throw Error(id);
    return card;
  };
  const command = {
    contenderId: entropy.id,
    deckIds: [...deck.flatMap((card) => Array.from({ length: 4 }, () => card.id)), price.id],
  };
  expect(validateDeckForCatalog(command, lookup)).toBeNull();
  expect(validateDeckForCatalog({ ...command, sideboardIds: [coloredCopy.id] }, lookup)).toContain(
    "Affinity",
  );
  expect(validateDeckForCatalog({ ...command, sideboardIds: [deck[0].id] }, lookup)).toContain(
    "4 copies",
  );
});
it("AC7-174 hides resources set from hand and from the deck even in public logs", () => {
  let g = Spec.fromFixture({
    definitions,
    phase: { name: "expansion", step: "resource" },
    playerOne: { contender: entropy, hand: [price, mill], deck: [blue, green] },
  });
  g.playerOne.deploy(price);
  g.playerOne.play(mill);
  triggers(g);
  g = roundTrip(g);
  for (const def of [price, blue]) {
    const card = g.playerOne.at(def, "resource");
    expect(card.faceDown).toBe(true);
    expect(card.ready).toBe(def === price);
    expect(resourceColors(g.state, card)).toEqual([]);
    for (const seat of ["player-one", "player-two", "spectator"] as const) {
      const view = projectState(g.state, seat).cards.find((c) => c.instanceId === card.instanceId);
      expect(view?.definitionId).toBe(seat === "player-one" ? def.id : null);
    }
    const log = g.state.moveLog
      .filter((entry) => entry.public)
      .map((entry) => entry.message)
      .join(" ");
    expect(log).not.toContain(def.name);
  }
});
it.each(["auto", "select", "discount", "no health", "too few"])(
  "AC7-174 converts only final specific costs with a matching quote (%s)",
  (mode) => {
    const count = mode === "too few" ? 2 : mode === "discount" ? 2 : 3;
    const health = mode === "no health" ? 1 : 40;
    const g = Spec.fromFixture({
      definitions,
      playerOne: {
        contender: entropy,
        health,
        hand: [price, free],
        resource: [blue, black, white].slice(0, count),
      },
    });
    const a = g.playerOne;
    if (mode === "discount") {
      a.play(free);
      triggers(g);
    }
    const command = {
      type: "playCard",
      playerId: "player-one",
      cardId: a.hand(price).instanceId,
    } as const;
    const expected = mode === "discount" ? 1 : 2;
    const preview = previewResourceCost(g.state, command);
    expect(preview?.healthLoss).toBe(expected);
    expect(preview?.pips).toBeUndefined();
    expect(preview?.total).toBe(expected + 1);
    expect(a.health()).toBe(health);
    expect(spent(g)).toHaveLength(0);
    if (mode === "no health" || mode === "too few") {
      expect(g.fail(command)).toBeTruthy();
      expect(spent(g)).toHaveLength(0);
      expect(a.health()).toBe(health);
      return;
    }
    if (mode === "select") {
      const payment = [white, black, blue].map((card) => ({
        cardId: a.at(card, "resource").instanceId,
        color: "colorless" as const,
      }));
      expect(
        g.fail({
          ...command,
          resourcePayment: [{ ...payment[0], color: "white" }, ...payment.slice(1)],
        }),
      ).toBeTruthy();
      expect(spent(g)).toHaveLength(0);
      expect(a.health()).toBe(health);
      g.run({ ...command, resourcePayment: payment });
    } else a.play(price);
    triggers(g);
    expect(a.zone(price)).toBe("clash");
    expect(a.health()).toBe(health - expected);
    expect(spent(g)).toHaveLength(expected + 1);
  },
);
it("AC7-174 applies to Weapon and activation costs and reduces each separate health gain by one", () => {
  const fragment = gallery("ac7-204");
  const g = Spec.fromFixture({
    definitions,
    playerOne: {
      contender: entropy,
      health: 31,
      clash: [body],
      accessory: [weapon, fragment],
      resource: [red, green, blue],
      hand: [one, two],
      deck: [blue, black],
    },
  });
  const a = g.playerOne;
  a.attach(weapon, body);
  triggers(g);
  expect(a.health()).toBe(29);
  a.activate(fragment, 0, body);
  triggers(g);
  expect(a.health()).toBe(28);
  a.play(one);
  triggers(g);
  expect(a.health()).toBe(28);
  a.play(two);
  triggers(g);
  expect(a.health()).toBe(29);
});
it.each([9, 10, 19, 20])(
  "AC7-174 gains one attack per full ten in its own Banish Zone (%i)",
  (amount) => {
    const g = Spec.fromFixture({
      definitions,
      playerOne: {
        contender: entropy,
        health: 25,
        banished: Array.from({ length: amount }, () => white),
      },
      playerTwo: { banished: Array.from({ length: 22 }, () => green) },
    });
    expect(g.playerOne.atk(g.playerOne.contender())).toBe(1 + Math.floor(amount / 10));
  },
);
it.each([25, 26])(
  "AC7-174 uses seeded randomness and moves exactly one card from the attacker before drawing (health %i)",
  (health) => {
    const g = Spec.fromFixture({
      definitions,
      playerOne: { hand: [red, green, white], clash: [body], deck: [blue, black] },
      playerTwo: { contender: entropy, health, hand: [white] },
    });
    g.playerOne.attack(body, g.playerTwo.contender());
    if (health === 26) {
      expect(g.playerTwo.activateFail(g.playerTwo.contender(), 2)).toBeTruthy();
      return;
    }
    const copy = roundTrip(g);
    for (const game of [g, copy]) {
      game.playerTwo.activate(game.playerTwo.contender(), 2);
      triggers(game);
      expect(game.playerOne.handCount()).toBe(3);
      expect(game.playerTwo.handCount()).toBe(1);
      expect(game.playerOne.at(blue, "hand")).toBeTruthy();
      const last = game.state.deckOrder["player-one"].at(-1);
      if (!last) throw Error("Expected bottom card");
      expect([red.id, white.id, green.id]).toContain(game.state.cards[last].definitionId);
    }
    expect(g.state.deckOrder).toEqual(copy.state.deckOrder);
  },
);
