import { it, expect } from "vite-plus/test";
import { getCard, action, clashCard, accessory } from "@tcg/alpha-clash-cards";
import { Spec } from "../testing/index.ts";
import {
  red,
  black,
  blue,
  white,
  roundTrip,
  resolve,
  spent,
  triggers,
  settle,
} from "./nexus-helpers.ts";
const hammer = getCard("ac-ac5-149"),
  rogue = clashCard({
    id: "rogue",
    name: "Rogue",
    colors: [],
    affiliation: "rogue",
    attack: 3,
    defense: 6,
    cost: { total: 1 },
  }),
  guard = clashCard({ ...rogue, id: "guard", name: "Guard", affiliation: "alpha" }),
  doomed = clashCard({ ...guard, affiliation: "alpha", id: "doomed", name: "Doomed" }),
  high = action({
    id: "high",
    name: "High",
    colors: ["blue"],
    cost: { total: 5, pips: { blue: 1 } },
    subtype: "basic",
    effects: [{ type: "draw", controller: "friendly", amount: 1 }],
  }),
  variable = action({ ...high, id: "variable", name: "Variable", cost: { total: 0, x: true } }),
  tax = accessory({
    id: "tax",
    name: "Tax",
    colors: [],
    subtype: "relic",
    cost: { total: 0 },
    abilities: [
      {
        kind: "static",
        text: "Actions cost one more",
        playCostIncrease: {
          target: { type: "card", controller: "opponent", cardTypes: ["action"] },
          amount: 1,
        },
      },
    ],
  }),
  mill = action({
    ...high,
    id: "mill",
    name: "Mill",
    cost: { total: 0 },
    effects: [{ type: "diminish", amount: 1, controller: "friendly" }],
  }),
  breakIt = action({
    ...mill,
    id: "break",
    name: "Break",
    effects: [
      {
        type: "sendToOblivion",
        target: { type: "card", controller: "friendly", zones: ["accessory"], chosen: true },
      },
    ],
  }),
  discard = action({
    ...mill,
    id: "discard",
    name: "Discard",
    effects: [{ type: "discard", amount: 1, controller: "friendly" }],
  });
const definitions = [high, variable, rogue, guard, doomed, tax, mill, breakIt, discard];
function prepare(taxed = false) {
  const g = Spec.fromFixture({
    definitions,
    playerOne: {
      health: 20,
      hand: [high, high, variable],
      accessory: [hammer],
      resource: [blue, red, red, red, black],
      clash: [rogue, guard, doomed],
      deck: [red, black, blue],
    },
    playerTwo: { health: 25, accessory: taxed ? [tax] : [] },
  });
  const a = g.playerOne,
    weaponId = a.at(hammer, "accessory").instanceId,
    sendForAttachId = a.at(doomed, "clash").instanceId,
    targetId = a.at(rogue, "clash").instanceId;
  return {
    g,
    attach: {
      type: "attachWeapon" as const,
      playerId: "player-one" as const,
      weaponId,
      sendForAttachId,
      targetId,
    },
  };
}
function connect(taxed = false) {
  const { g, attach } = prepare(taxed),
    a = g.playerOne;
  g.run(attach);
  triggers(g);
  expect(a.at(doomed, "oblivion")).toBeTruthy();
  expect(a.atk(rogue)).toBe(3);
  a.attack(rogue, g.playerTwo.contender());
  triggers(g);
  expect(a.atk(rogue)).toBe(5);
  expect(a.dfn(rogue)).toBe(8);
  expect(g.state.nextReduction["player-one"]).toHaveLength(0);
  g.clashToDamage();
  triggers(g);
  expect(g.playerTwo.health()).toBe(21);
  expect(g.state.nextReduction["player-one"]).toHaveLength(1);
  return roundTrip(g);
}
it.each(["player-one", "player-two"] as const)(
  "AC5-149 declares %s on Enter, even without a Rogue",
  (seat) => {
    const g = Spec.fromFixture({
      definitions,
      playerOne: { health: 19, hand: [hammer], resource: [white, white, white, red, black] },
      playerTwo: { health: 18 },
    });
    g.playerOne.play(hammer);
    settle(g);
    const p = g.state.pendingChoices[0];
    if (p?.kind !== "target") throw Error("Missing Enter target");
    expect(p.candidates).toContain(g.asPlayer(seat).contender().instanceId);
    resolve(g, g.asPlayer(seat).contender().instanceId);
    triggers(g);
    expect([g.playerOne.health(), g.playerTwo.health()]).toEqual(
      seat === "player-one" ? [23, 18] : [19, 22],
    );
  },
);
it("requires a different controlled Clash, limits the host to Rogues and collects the price once per turn", () => {
  const { g, attach } = prepare(),
    guardId = g.playerOne.at(guard, "clash").instanceId;
  for (const bad of [
    { targetId: guardId },
    { sendForAttachId: undefined },
    { sendForAttachId: attach.targetId },
  ])
    expect(g.fail({ ...attach, ...bad })).toBeTruthy();
  g.run(attach);
  triggers(g);
  expect(g.state.cards[attach.weaponId].attachedTo).toBe(attach.targetId);
  const detach = {
    type: "detachWeapon" as const,
    playerId: attach.playerId,
    weaponId: attach.weaponId,
    sendForAttachId: guardId,
  };
  expect(g.fail(detach)).toContain("cost");
  g.playerOne.endTurn();
  triggers(g);
  g.playerTwo.pass();
  triggers(g);
  g.playerTwo.endTurn();
  triggers(g);
  g.playerOne.pass();
  triggers(g);
  g.run(detach);
  triggers(g);
  expect(g.state.cards[guardId].zone).toBe("oblivion");
});
it.each([false, true])("the next Action can cost zero before increases (taxed=%s)", (taxed) => {
  const g = connect(taxed);
  const a = g.playerOne;
  a.play(high);
  triggers(g);
  expect(spent(g)).toHaveLength(taxed ? 1 : 0);
  expect(g.state.nextReduction["player-one"]).toHaveLength(0);
  expect(a.at(rogue, "clash").ready).toBe(false);
  a.endTurn();
  triggers(g);
  expect(a.at(rogue, "clash").ready).toBe(true);
});
it("the player may decline the alternative, still consuming the offer on that play", () => {
  const g = connect();
  const a = g.playerOne;
  g.run({
    type: "playCard",
    playerId: "player-one",
    cardId: a.hand(high).instanceId,
    declineZeroCost: true,
  });
  triggers(g);
  expect(spent(g)).toHaveLength(5);
  expect(g.state.nextReduction["player-one"]).toEqual([]);
  expect(
    g.fail({
      type: "playCard",
      playerId: "player-one",
      cardId: a.hand(high).instanceId,
      declineZeroCost: true,
    }),
  ).toContain("decline");
});
it("107.3b limits X when applying an alternative price; the failed attempt preserves the offer", () => {
  const g = connect();
  const cmd = {
    type: "playCard" as const,
    playerId: "player-one" as const,
    cardId: g.playerOne.hand(variable).instanceId,
  };
  expect(g.fail({ ...cmd, xValue: 2 })).toContain("X");
  g.run({ ...cmd, xValue: 0 });
  triggers(g);
  expect(spent(g)).toEqual([]);
  expect(g.state.nextReduction["player-one"]).toEqual([]);
});
it("unused price expires at end of turn and the host readies", () => {
  const g = connect();
  g.playerOne.endTurn();
  triggers(g);
  expect(g.state.nextReduction["player-one"]).toHaveLength(0);
  expect(g.playerOne.at(rogue, "clash").ready).toBe(true);
});
it.each(["hand", "deck", "accessory"] as const)(
  "shuffles back on entering Oblivion from %s",
  (from) => {
    const spell = from === "deck" ? mill : from === "accessory" ? breakIt : discard;
    const g = Spec.fromFixture({
        definitions,
        playerOne: {
          hand: from === "hand" ? [spell, hammer] : [spell],
          accessory: from === "accessory" ? [hammer] : [],
          deck: from === "deck" ? [hammer, red] : [red],
        },
      }),
      a = g.playerOne;
    const id = a.at(hammer, from).instanceId;
    a.play(spell, from === "accessory" ? hammer : undefined);
    triggers(g);
    if (g.state.pendingChoices[0]) resolve(g, id);
    triggers(g);
    expect(g.state.deckOrder["player-one"]).toContain(id);
    expect(g.state.cards[id].zone).toBe("deck");
    expect(g.state.deckOrder["player-one"]).toHaveLength(2);
  },
);

it("AC7-145 Enrage 3 grants three attack per non-Clash point for this turn (704.6)", () => {
  const dragon = getCard("ac-ac7-145"),
    spark = action({
      ...mill,
      id: "spark",
      name: "Spark",
      effects: [
        {
          type: "dealDamage",
          amount: 2,
          damageType: "non-clash",
          target: { type: "card", zones: ["clash"], chosen: true },
        },
      ],
    });
  const g = Spec.fromFixture({
      definitions: [spark],
      playerOne: { clash: [dragon], hand: [spark] },
    }),
    a = g.playerOne;
  expect(a.atk(dragon)).toBe(5);
  a.play(spark, dragon);
  triggers(g);
  expect(a.atk(dragon)).toBe(11);
  expect(a.dfn(dragon)).toBe(5);
  a.endTurn();
  triggers(g);
  expect(a.atk(dragon)).toBe(5);
});
