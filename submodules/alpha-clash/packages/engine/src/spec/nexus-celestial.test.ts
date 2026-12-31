import { expect, it } from "vite-plus/test";
import { hawk, action, clashCard } from "@tcg/alpha-clash-cards";
import { stagedCardData } from "@tcg/alpha-clash-cards/review";
import { Spec } from "../testing/index.ts";
import {
  staged,
  red,
  blue,
  white,
  resolve,
  roundTrip,
  triggers,
  select,
  tokens,
} from "./nexus-helpers.ts";
const cherry = staged(153),
  gift = staged(199),
  dragon = staged(151),
  queen = staged(152),
  large = staged(150),
  price = staged(156);
const attacker = clashCard({
  id: "attacker",
  name: "Attacker",
  cost: { total: 1 },
  colors: [],
  attack: 3,
  defense: 8,
  affiliation: "alpha",
});
const small = clashCard({
  ...attacker,
  id: "small",
  name: "Small",
  attack: 1,
  defense: 2,
  affiliation: "alpha",
});
const spawn = action({
  id: "spawn",
  name: "Spawn",
  subtype: "basic",
  colors: [],
  cost: { total: 0 },
  effects: [
    {
      type: "createTokens",
      token: { name: "Ally", cardType: "clash", attack: 2, defense: 3, colors: [] },
      amount: 1,
    },
    {
      type: "createTokens",
      token: {
        name: "Tool",
        cardType: "accessory",
        subtype: "weapon",
        attachCost: { white: 1 },
        colors: ["white"],
      },
      amount: 1,
    },
  ],
});
const definitions = [...stagedCardData, spawn, attacker, small];
it.each(["decline", "survive", "copy", "stop"])(
  "153 uses specific cost, allows declining and only copies on a defeat (%s)",
  (mode) => {
    const victim = mode === "survive" ? attacker : small;
    let g = Spec.fromFixture({
      definitions,
      playerOne: { clash: [cherry], hand: [spawn, price, red], resource: [white] },
      playerTwo: { clash: [victim] },
    });
    g.playerOne.play(spawn);
    triggers(g);
    const tool = tokens(g, "Tool")[0];
    g.playerOne.attach(tool, cherry);
    triggers(g);
    g.playerOne.attack(cherry, g.playerTwo.contender());
    g.clashToDamage();
    triggers(g);
    const p = g.state.pendingChoices[0];
    if (p?.kind !== "option") throw Error("Expected optional discard " + p?.kind);
    resolve(g, mode === "decline" ? "no" : "yes");
    if (mode !== "decline") {
      resolve(g, g.playerOne.hand(price).instanceId);
      triggers(g);
    }
    if (mode === "copy" || mode === "stop") {
      g = roundTrip(g);
      select(g, "Tool");
      select(g, mode === "copy" ? "Ally" : "Done");
      triggers(g);
      expect(g.playerTwo.zone(small)).toBe("oblivion");
      expect(tokens(g, "Tool")).toHaveLength(2);
      expect(tokens(g, "Tool").filter((c) => c.zone === "accessory" && !c.attachedTo)).toHaveLength(
        1,
      );
    } else {
      expect(g.playerTwo.zone(victim)).toBe("clash");
      expect(tokens(g, "Tool")).toHaveLength(1);
      if (mode === "survive")
        expect(
          g.state.moveLog
            .filter((m) => m.type === "effect.damage")
            .map((m) => m.message)
            .join(" "),
        ).toMatch(/Attacker takes 2/);
    }
    expect(tokens(g, "Ally")).toHaveLength(mode === "copy" ? 2 : 1);
    expect(g.playerOne.handCount()).toBe(mode === "decline" ? 2 : 1);
  },
);
it.each([0, 1, 2, 3])(
  "199 remembers X=%i through ordering, draw, optional Wrath and target selection",
  (count) => {
    let g = Spec.fromFixture({
      definitions,
      playerOne: { clash: [attacker, small, hawk] },
      playerTwo: {
        hand: [dragon, queen, large, white],
        resource: [red],
        accessory: [{ card: gift, faceDown: true, setOnTurn: 1 }],
        deck: [large, red, blue, white],
      },
    });
    const a = g.playerOne,
      b = g.playerTwo;
    const cards = [dragon, queen, large].slice(0, count);
    const ids = cards.map((card) => b.hand(card).instanceId);
    a.attack(attacker, b.contender());
    b.respond(gift);
    triggers(g);
    for (const card of cards) select(g, card.name);
    if (count < 3) select(g, "Done");
    if (count > 1) {
      g = roundTrip(g);
      for (const card of [...cards].reverse()) select(g, card.name);
    }
    if (count) {
      expect(g.state.drawnThisTurn["player-two"]).toBe(count);
      expect(g.state.deckOrder["player-two"].slice(-count)).toEqual([...ids].reverse());
      g = roundTrip(g);
      select(g, large.name);
      select(g, attacker.name);
      if (count > 1) select(g, "Done");
      triggers(g);
    }
    expect(g.playerOne.dfn(attacker)).toBe(8 - count);
    expect(g.playerOne.dfn(small)).toBe(2);
    expect(g.playerTwo.handCount()).toBe(count ? 3 : 4);
    expect(g.playerTwo.zone(gift)).toBe("oblivion");
  },
);
