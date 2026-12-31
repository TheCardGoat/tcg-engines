import { expect, it } from "vite-plus/test";
import { getCard, hawk, titan, action } from "@tcg/alpha-clash-cards";
import { stagedCardData } from "@tcg/alpha-clash-cards/review";
import { Spec } from "../testing/index.ts";
import { keywordValue, effectiveKeywords } from "../index.ts";
import {
  roundTrip,
  staged,
  white,
  blue,
  black,
  red,
  settle,
  triggers,
  select,
  resolve,
} from "./nexus-helpers.ts";

const returning = staged(8),
  tuned = staged(9),
  ancient = staged(72),
  herald = staged(84),
  unyielding = staged(85),
  purge = staged(102),
  repair = staged(164),
  order = staged(179);
const ally = staged(42),
  cheap = staged(112),
  soldier = staged(77),
  heavy = staged(190),
  ground = getCard("ac-ac7-143"),
  other = getCard("ac-ac1-001");
const insight = getCard("ac-ac7-165"),
  smash = getCard("ac-ac6-005"),
  ingenious = getCard("ac-ac7-153"),
  survey = getCard("ac-ac7-154");
const setup = { name: "Diminish", cost: { total: 0 }, colors: [], subtype: "basic" } as const;
const one = action({
  ...setup,
  id: "one",
  effects: [{ type: "diminish", controller: "friendly", amount: 1 }],
});
const two = action({
  ...setup,
  id: "two",
  effects: [{ type: "diminish", controller: "friendly", amount: 2 }],
});
const them = action({
  ...setup,
  id: "them",
  effects: [{ type: "diminish", controller: "opponent", amount: 2 }],
});
const shield = action({
  ...setup,
  id: "shield",
  effects: [
    {
      type: "grantProtection",
      target: { type: "card", zones: ["clash"], controller: "opponent" },
      damageType: "any",
      duration: "endOfTurn",
    },
  ],
});
const spawn = action({
  ...setup,
  id: "spawn",
  effects: [
    {
      type: "createTokens",
      token: {
        name: "Goods",
        cardType: "accessory",
        subtype: "relic",
        cost: { total: 1 },
        colors: [],
      },
      controller: "friendly",
      amount: 1,
    },
    {
      type: "createTokens",
      token: { name: "Drones", cardType: "clash", attack: 1, defense: 1, colors: [] },
      controller: "opponent",
      amount: 1,
    },
  ],
});
const definitions = [...stagedCardData, one, two, them, shield, spawn];
it.each(["yes", "no"])(
  "704.30e Discover follows a real resolution, survives reload and respects each duration (%s)",
  (answer) => {
    let g = Spec.fromFixture({
      definitions,
      playerOne: {
        deck: [cheap, smash, smash, black, white],
        clash: [tuned, ingenious, survey],
        accessory: [insight],
        hand: [one, one, one],
      },
    });
    const atk = () => [tuned, ingenious, survey].map((c) => g.playerOne.atk(c));
    const [a, b, c] = atk();
    g.playerOne.play(one);
    triggers(g);
    expect(atk()).toEqual([a, b, c]);
    g.playerOne.play(one);
    triggers(g);
    expect(g.state.pendingChoices[0]?.kind).toBe("option");
    expect(atk()).toEqual([a, b, c]);
    g = roundTrip(g);
    resolve(g, answer);
    triggers(g);
    expect(atk()).toEqual([a + 2, b + 1, c + 2]);
    expect(g.state.nextReduction["player-one"]).toMatchObject([{ color: "red", amount: 1 }]);
    g.playerOne.play(one);
    triggers(g);
    resolve(g, "no");
    triggers(g);
    expect(atk()).toEqual([a + 2, b + 2, c + 4]);
    g.playerOne.attack(ingenious, g.playerTwo.contender());
    g.clashToDamage();
    triggers(g);
    expect(atk()[0]).toBe(a);
    g.playerTwo.turn();
    expect(atk()).toEqual([a, b, c + 4]);
    expect(g.state.nextReduction["player-one"]).toEqual([]);
    g.playerOne.turn();
    expect(atk()).toEqual([a, b, c]);
  },
);
it("704.30d each Discover can see the rest of the batch and the turn history", () => {
  const g = Spec.fromFixture({
    definitions,
    playerOne: { hand: [one, two], deck: [cheap, returning, ally, red], oblivion: [heavy] },
  });
  g.playerOne.play(one);
  triggers(g);
  g.playerOne.play(two);
  settle(g);
  g.resolveOblivionOrder();
  const prompt = g.state.pendingChoices[0];
  if (prompt?.kind !== "target") throw Error("Expected Discover target");
  const id = g.playerOne.at(ally, "oblivion").instanceId;
  expect(prompt.candidates).toContain(id);
  expect(prompt.candidates).not.toContain(g.playerOne.at(heavy, "oblivion").instanceId);
  resolve(g, id);
  triggers(g);
  expect(g.playerOne.zone(ally)).toBe("hand");
});
it("A Discover with no legal target does not resolve or use the turn's first Discover", () => {
  const g = Spec.fromFixture({
    definitions,
    playerOne: { hand: [one, one], clash: [tuned], deck: [returning, smash, white] },
  });
  const a = g.playerOne.atk(tuned);
  g.playerOne.play(one);
  triggers(g);
  expect(g.playerOne.atk(tuned)).toBe(a);
  g.playerOne.play(one);
  triggers(g);
  resolve(g, "yes");
  triggers(g);
  expect(g.playerOne.atk(tuned)).toBe(a + 2);
});
it.each([true, false])(
  "Iron Piston offers either deck, draws only on a Clash reveal (%s)",
  (reveal) => {
    const g = Spec.fromFixture({
      definitions,
      playerOne: { hand: [one], deck: [tuned, white] },
      playerTwo: { deck: [reveal ? ally : smash, black] },
    });
    const original = g.state.deckOrder["player-two"].slice();
    g.playerOne.play(one);
    triggers(g);
    select(g, "Opponent");
    triggers(g);
    expect(g.state.deckOrder["player-two"]).toEqual(original);
    expect(g.playerOne.zone(white)).toBe(reveal ? "hand" : "deck");
    expect(g.state.discoversResolvedThisTurn?.["player-one"]).toBe(1);
  },
);
it("164 grants Restore 2 for the rest of this turn, the opponent's and its controller's next turn", () => {
  const g = Spec.fromFixture({
    definitions,
    playerOne: { hand: [one], clash: [hawk], deck: [repair, white, red] },
  });
  const id = g.playerOne.at(hawk, "clash").instanceId;
  const amount = () => keywordValue(g.state, id, "restore");
  g.playerOne.play(one);
  triggers(g);
  expect(amount()).toBe(2);
  g.playerTwo.turn();
  expect(amount()).toBe(2);
  g.playerOne.turn();
  expect(amount()).toBe(2);
  g.playerTwo.turn();
  expect(amount()).toBe(0);
});
it.each([true, false])(
  "72 only draws for the first opposing Clash diminished this turn under Conquer (%s)",
  (conquer) => {
    const g = Spec.fromFixture({
      definitions,
      playerOne: {
        contender: ancient,
        health: 15,
        hand: [them, them],
        clashground: conquer ? [ground] : [],
      },
      playerTwo: { deck: [red, ally, cheap, hawk, blue] },
    });
    for (let n = 0; n < 2; n++) {
      g.playerOne.play(them);
      triggers(g);
    }
    expect(g.state.deckOrder["player-one"]).toHaveLength(conquer ? 7 : 8);
  },
);
it("72 Conquer buffs the attack and its Challenge only buffs allies with Siege", () => {
  const g = Spec.fromFixture({
    definitions,
    playerOne: { contender: ancient, clashground: [ground], clash: [soldier, ally] },
    playerTwo: { contender: titan },
  });
  const a = g.playerOne.atk(soldier),
    b = g.playerOne.atk(ally);
  g.playerOne.attack(g.playerOne.contender(), g.playerTwo.contender());
  triggers(g);
  expect(effectiveKeywords(g.state, g.playerOne.contender().instanceId)).toContain("flight");
  expect(g.playerOne.atk(g.playerOne.contender())).toBe(2);
  g.clashToDamage();
  triggers(g);
  expect(g.playerOne.atk(soldier)).toBe(a + 1);
  expect(g.playerOne.atk(ally)).toBe(b);
  expect(effectiveKeywords(g.state, g.playerOne.contender().instanceId)).not.toContain("flight");
});
it("84 declares a player and a Clash separately, pierces prevention, counts only colored pips", () => {
  const g = Spec.fromFixture({
    definitions,
    playerOne: { hand: [herald, shield], resource: Array(7).fill(white) },
    playerTwo: { clash: [ally] },
  });
  g.playerOne.play(shield);
  triggers(g);
  g.playerOne.play(herald);
  settle(g);
  resolve(g, g.playerTwo.at(ally, "clash").instanceId);
  resolve(g, "player-two");
  triggers(g);
  expect(g.playerTwo.zone(ally)).toBe("oblivion");
  expect(g.state.deckOrder["player-two"]).toHaveLength(6);
  expect(g.state.deckOrder["player-one"]).toHaveLength(8);
});
it("85 tops the opposing Clashground and recovers only once in a batch with two Clashgrounds", () => {
  const g = Spec.fromFixture({
    definitions,
    playerOne: {
      hand: [unyielding, them],
      clashground: [ground],
      resource: [white, white, white, white],
      oblivion: [other, other],
    },
    playerTwo: { clashground: [other], deck: [ground, black] },
  });
  g.playerOne.play(unyielding);
  triggers(g);
  expect(g.state.deckOrder["player-two"][0]).toBe(g.playerTwo.at(other, "deck").instanceId);
  expect(keywordValue(g.state, g.playerOne.at(unyielding, "clash").instanceId, "siege")).toBe(2);
  g.playerOne.play(them);
  triggers(g);
  expect(g.playerOne.instances(other).filter((c) => c.zone === "hand")).toHaveLength(1);
  expect(g.playerTwo.zone(ground)).toBe("oblivion");
});
it("102 removes all tokens and uses that count even when the target's deck is shorter", () => {
  const g = Spec.fromFixture({
    definitions,
    playerOne: { hand: [purge, spawn], resource: [white, white, white], oblivion: [ally, cheap] },
    playerTwo: { deck: [black] },
  });
  g.playerOne.play(spawn);
  triggers(g);
  g.run({
    type: "playCard",
    cardId: g.playerOne.hand(purge).instanceId,
    playerId: "player-one",
    targetId: "player-two",
  });
  settle(g);
  select(g, ally.name);
  select(g, cheap.name);
  triggers(g);
  expect(g.playerOne.zone(ally)).toBe("banished");
  expect(g.playerOne.zone(cheap)).toBe("banished");
  expect(g.playerTwo.zone(black)).toBe("oblivion");
  expect(Object.values(g.state.cards).filter((c) => c.isToken && !c.tokenLeftPlay)).toHaveLength(0);
});
it("179 replaces one resource deployment and may use the just diminished card", () => {
  const g = Spec.fromFixture({
    definitions,
    phase: { name: "expansion", step: "resource" },
    playerOne: { accessory: [order], deck: [cheap, ally], oblivion: [repair], hand: [blue] },
  });
  g.playerOne.activate(order);
  settle(g);
  select(g, cheap.name);
  triggers(g);
  expect(g.playerOne.zone(cheap)).toBe("resource");
  expect(g.playerOne.ready(cheap)).toBe(true);
  expect(g.state.phase.name).toBe("primary");
  expect(g.playerOne.activateFail(order)).toBeTruthy();
});

it.each([true, false])(
  "177 pays Manifest, stops only attacker damage and recovers only if that attacker falls this clash (%s)",
  (falls) => {
    const chaos = staged(177);
    const g = Spec.fromFixture({
      definitions,
      playerOne: { clash: [ally], hand: [shield] },
      playerTwo: {
        hand: [chaos],
        clashground: [ground],
        deck: [red, black, blue],
        clash: [{ card: heavy, ready: false }],
      },
    });
    const before = g.playerTwo.health();
    g.playerOne.attack(ally, falls ? g.playerTwo.at(heavy, "clash") : g.playerTwo.contender());
    const cmd = {
      type: "respond",
      playerId: "player-two",
      cardId: g.playerTwo.hand(chaos).instanceId,
      manifest: true,
      manifestCardIds: [g.playerTwo.at(ground, "clashground").instanceId],
    } as const;
    expect(g.fail({ ...cmd, targetId: g.playerTwo.at(heavy, "clash").instanceId })).toBeTruthy();
    g.run({ ...cmd, targetId: g.playerOne.at(ally, "clash").instanceId });
    settle(g);
    g.clashToDamage();
    triggers(g);
    expect(g.playerTwo.zone(ground)).toBe("oblivion");
    expect(g.playerTwo.health()).toBe(before);
    expect(g.playerOne.zone(ally)).toBe(falls ? "oblivion" : "clash");
    expect(g.state.deckOrder["player-two"]).toHaveLength(falls ? 1 : 3);
    expect(g.playerTwo.handCount()).toBe(falls ? 1 : 0);
    if (falls) {
      const cards = [red, black].map((c) => g.playerTwo.zone(c));
      expect(cards.sort()).toEqual(["hand", "oblivion"]);
    } else expect(g.state.delayedDefeatTriggers).toHaveLength(0);
  },
);
