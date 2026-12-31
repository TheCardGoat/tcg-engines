import { expect, it } from "vite-plus/test";
import { getCard, clashCard, action, accessory } from "@tcg/alpha-clash-cards";
import { stagedCardData } from "@tcg/alpha-clash-cards/review";
import { Spec } from "../testing/index.ts";
import { keywordValue, effectiveKeywords } from "../state.ts";
import {
  gallery,
  red,
  blue,
  black,
  green,
  tokens,
  select,
  resolve,
  triggers,
  settle,
  roundTrip,
} from "./nexus-helpers.ts";

const waiter = gallery("ac5-119"),
  cherry = gallery("ac5-125"),
  iron = gallery("ac5-126"),
  steel = gallery("ac5-127"),
  dream = gallery("ac5-130"),
  inconvenienced = gallery("ac5-131"),
  backup = gallery("ac5-136"),
  opportunity = gallery("ac5-137");
const sticks = getCard("ac-ac5-143"),
  edwards = getCard("ac-ac1-008");
const ground = clashCard({
  id: "ground",
  name: "Challenger",
  attack: 3,
  defense: 10,
  colors: [],
  cost: { total: 3 },
  affiliation: "alpha",
});
const sky = clashCard({
  ...ground,
  affiliation: "alpha",
  id: "sky",
  name: "Sky",
  keywords: ["flight"],
});
const small = accessory({
  id: "small",
  name: "Dagger",
  colors: [],
  subtype: "weapon",
  cost: { total: 1 },
  attachCost: { red: 1 },
  abilities: [],
});
const slay = action({
  id: "slay",
  name: "Slay",
  colors: [],
  subtype: "basic",
  cost: { total: 0 },
  effects: [
    {
      type: "defeat",
      target: { type: "card", zones: ["clash"], cardTypes: ["clash"], chosen: true },
    },
  ],
});
const definitions = [...stagedCardData, ground, sky, small, slay];
const resources = [red, red, red, red];
it.each([
  ["Weapon", small, 0],
  ["Clash", green, 1],
] as const)(
  "AC5-119 obstructs for an engaged ally, draws the revealed %s and reduces damage after defense",
  (_type, top, loss) => {
    const g = Spec.fromFixture({
      definitions,
      playerOne: { clash: [ground] },
      playerTwo: {
        contender: waiter,
        health: 20,
        clash: [{ card: backup, ready: false }],
        deck: [top, black],
      },
    });
    const { playerOne: a, playerTwo: b } = g;
    expect(a.attackFail(ground, b.contender())).toMatch(/target|attack/i);
    a.attack(ground, backup);
    triggers(g);
    b.obstruct([b.contender()]);
    triggers(g);
    expect(b.zone(top)).toBe("hand");
    g.clashToDamage();
    triggers(g);
    expect(b.health()).toBe(20 - loss);
    expect(b.zone(backup)).toBe("clash");
  },
);
it("AC5-119 respects Flight, cannot intercept an attack on himself, and allows attacking Paul when no ally is engaged", () => {
  for (const fly of [false, true]) {
    const g = Spec.fromFixture({
      definitions,
      playerOne: { clash: [fly ? sky : ground] },
      playerTwo: { contender: waiter, health: 20, clash: [{ card: backup, ready: !fly }] },
    });
    const { playerOne: a, playerTwo: b } = g;
    a.attack(fly ? sky : ground, fly ? backup : b.contender());
    triggers(g);
    expect(b.obstructFail([b.contender()])).toMatch(fly ? /flight/i : /itself/i);
  }
});
it.each([12, 13])(
  "AC5-119 attaches without resources at the 12 health threshold (%i)",
  (health) => {
    const g = Spec.fromFixture({
      definitions,
      playerOne: { contender: waiter, health, accessory: [small], clash: [ground, backup] },
    });
    const a = g.playerOne;
    if (health > 12) {
      expect(a.activateFail(a.contender(), 3)).toBeTruthy();
      return;
    }
    a.activate(a.contender(), 3);
    triggers(g);
    if (g.state.pendingChoices.length) select(g, backup.name);
    expect(a.ready(a.contender())).toBe(false);
    expect(a.at(small, "clash").attachedTo).toBe(a.at(backup, "clash").instanceId);
  },
);
it.each([true, false])(
  "AC5-125 may discard a three-cost card for three damage, then draw only for a Defeat target (%s)",
  (ability) => {
    let g = Spec.fromFixture({
      definitions,
      playerOne: { hand: [cherry, ground], resource: resources, deck: [blue, green] },
      playerTwo: { clash: [ability ? backup : steel] },
    });
    const victim = ability ? backup : steel;
    g.playerOne.play(cherry, victim);
    triggers(g);
    resolve(g, "yes");
    if (g.state.pendingChoices[0]?.kind === "target")
      resolve(g, g.playerTwo.at(victim, "clash").instanceId);
    if (g.state.pendingChoices[0]?.kind === "modal") select(g, ground.name);
    g = roundTrip(g);
    if (ability) {
      expect(g.state.pendingChoices[0]?.playerId).toBe("player-one");
      resolve(g, "yes");
      triggers(g);
      expect(g.state.pendingChoices[0]?.playerId).toBe("player-two");
      resolve(g, "no");
    }
    triggers(g);
    expect(g.playerOne.at(ground, "oblivion")).toBeTruthy();
    expect(g.playerTwo.zone(victim)).toBe("oblivion");
    expect(g.playerOne.zone(blue)).toBe(ability ? "hand" : "deck");
  },
);
it("AC5-126 creates a Badge with Edwards, then attaches free with Webber", () => {
  const g = Spec.fromFixture({
    definitions,
    playerOne: { hand: [iron], clash: [edwards, backup], resource: [red, red] },
  });
  g.playerOne.play(iron);
  triggers(g);
  resolve(g, "yes");
  const [badge] = tokens(g, "Badge");
  expect(badge.zone).toBe("accessory");
  g.playerOne.endTurn();
  triggers(g);
  g.playerTwo.pass();
  g.playerTwo.endTurn();
  triggers(g);
  g.playerOne.pass();
  g.playerOne.attack(iron, g.playerTwo.contender());
  triggers(g);
  select(g, "Badge to ");
  expect(g.state.cards[badge.instanceId]?.attachedTo).toBe(
    g.playerOne.at(iron, "clash").instanceId,
  );
  expect(g.playerOne.dfn(iron)).toBe(2);
});
it("AC5-127 can send a Weapon when attacking and draws once", () => {
  const g = Spec.fromFixture({
    definitions,
    playerOne: { clash: [steel], accessory: [small], deck: [blue, black] },
  });
  g.playerOne.attack(steel, g.playerTwo.contender());
  triggers(g);
  resolve(g, "yes");
  triggers(g);
  expect(g.playerOne.zone(small)).toBe("oblivion");
  expect(g.playerOne.zone(blue)).toBe("hand");
});
it("AC5-130 sends an attached weapon to grant Recover 1 to both sides' Alpha Hunters", () => {
  const g = Spec.fromFixture({
    definitions,
    playerOne: { clash: [dream, ground], accessory: [small], resource: [red] },
    playerTwo: { clash: [backup] },
  });
  const a = g.playerOne;
  expect(a.activateFail(dream)).toBeTruthy();
  a.attach(small, dream);
  triggers(g);
  a.activate(dream, 0, undefined, undefined, undefined, [small]);
  triggers(g);
  const ids = [a.at(dream, "clash"), g.playerTwo.at(backup, "clash"), a.at(ground, "clash")].map(
    (x) => x.instanceId,
  );
  const check = () => ids.map((id) => keywordValue(g.state, id, "recover"));
  expect(a.zone(small)).toBe("oblivion");
  expect(check()).toEqual([1, 1, 0]);
  a.endTurn();
  triggers(g);
  expect(check()).toEqual([0, 0, 0]);
});
it("AC5-131 charges a discard to play, finds Mozzarella Sticks and gains three when intercepting Flight", () => {
  const g = Spec.fromFixture({
    definitions,
    playerOne: { hand: [inconvenienced, small], resource: resources, deck: [sticks, blue, green] },
    playerTwo: { clash: [sky] },
  });
  const a = g.playerOne;
  expect(a.playFail(inconvenienced)).toMatch(/discard/i);
  g.run({
    type: "playCard",
    playerId: "player-one",
    cardId: a.hand(inconvenienced).instanceId,
    discardCostIds: [a.hand(small).instanceId],
  });
  triggers(g);
  if (g.state.pendingChoices.length) select(g, sticks.name);
  expect(a.zone(small)).toBe("oblivion");
  expect(a.zone(sticks)).toBe("accessory");
  a.endTurn();
  triggers(g);
  g.playerTwo.pass();
  g.playerTwo.attack(sky, a.contender());
  triggers(g);
  a.obstruct([inconvenienced]);
  triggers(g);
  expect(a.atk(inconvenienced)).toBe(5);
});
it("AC5-136 reveals three and takes a qualifying Hunter before ordering the rest", () => {
  const g = Spec.fromFixture({
    definitions,
    playerOne: { hand: [slay], clash: [backup], deck: [opportunity, dream, ground, green] },
  });
  g.playerOne.play(slay, backup);
  triggers(g);
  resolve(g, "yes");
  if (g.state.pendingChoices[0]?.kind === "modal") select(g, dream.name);
  select(g, ground.name);
  if (g.state.pendingChoices.length) select(g, opportunity.name);
  expect(g.playerOne.zone(dream)).toBe("hand");
  expect(g.state.deckOrder["player-one"].map((id) => g.state.cards[id].definitionId)).toEqual([
    green.id,
    ground.id,
    opportunity.id,
  ]);
});
it("AC5-137 can recover an inexpensive Accessory from Oblivion when it damages a Contender", () => {
  const g = Spec.fromFixture({
    definitions,
    playerOne: { health: 12, clash: [opportunity], oblivion: [small, sticks] },
  });
  g.playerOne.attack(opportunity, g.playerTwo.contender());
  g.clashToDamage();
  triggers(g);
  select(g, small.name);
  expect(g.playerOne.zone(small)).toBe("accessory");
  expect(g.playerOne.zone(sticks)).toBe("oblivion");
});

const servant = gallery("ac5-132"),
  war = gallery("ac5-134"),
  avarice = gallery("ac5-p01");
const spawn = action({
  ...slay,
  id: "spawn",
  name: "Spawn",
  effects: [
    {
      type: "createTokens",
      token: {
        name: "War Minion",
        colors: ["red"],
        cardType: "clash",
        attack: 1,
        defense: 1,
        affiliation: "harbinger",
      },
      amount: 2,
      controller: "opponent",
    },
    {
      type: "createTokens",
      token: {
        name: "Badge",
        colors: ["red"],
        cardType: "accessory",
        subtype: "weapon",
        attachCost: { red: 1 },
        abilities: [],
      },
      amount: 2,
      controller: "opponent",
    },
  ],
});
const exchange = action({
  ...slay,
  id: "exchange",
  name: "Transfer",
  effects: [
    {
      type: "takeControl",
      recipient: "opponent",
      target: { type: "card", zones: ["accessory"], chosen: true },
      duration: "endOfTurn",
    },
  ],
});
const permanent = action({
  ...exchange,
  id: "permanent",
  name: "Permanent",
  effects: [
    {
      type: "takeControl",
      recipient: "opponent",
      target: { type: "card", zones: ["accessory"], chosen: true },
    },
  ],
});
const fixtures = [...definitions, spawn, exchange, permanent];
it("AC5-132 picks only an existing counter for each permanent, then copies one of each token on the declared side", () => {
  let g = Spec.fromFixture({
    definitions: fixtures,
    playerOne: {
      hand: [spawn, servant],
      resource: [red, red],
      clash: [{ card: steel, counters: { bounty: 1, brutal: 2 } }],
    },
    playerTwo: { clash: [{ card: ground, counters: { bounty: 3 } }] },
  });
  g.playerOne.play(spawn);
  triggers(g);
  expect(tokens(g, "War Minion", "player-two")).toHaveLength(2);
  expect(tokens(g, "Badge", "player-two")).toHaveLength(2);
  g.playerOne.play(servant);
  settle(g);
  const choice = g.state.pendingChoices[0];
  if (choice?.kind !== "target") throw Error("Expected token owner choice");
  expect(choice.candidates).toContain("player-two");
  resolve(g, "player-two");
  triggers(g);
  g = roundTrip(g);
  select(g, "brutal");
  triggers(g);
  expect(g.playerOne.at(steel, "clash").counters).toEqual({ bounty: 1, brutal: 3 });
  expect(g.playerTwo.at(ground, "clash").counters).toEqual({ bounty: 4 });
  expect(tokens(g, "War Minion")).toHaveLength(1);
  expect(tokens(g, "Badge")).toHaveLength(1);
});
it.each([true, false])(
  "AC5-132 shuffles into the deck only when another Paul is sent (%s)",
  (pay) => {
    const g = Spec.fromFixture({
      definitions,
      playerOne: { clash: [servant, dream], hand: [slay], deck: [blue, green] },
    });
    g.playerOne.play(slay, servant);
    triggers(g);
    select(g, pay ? dream.name : "Done");
    triggers(g);
    expect(g.playerOne.zone(dream)).toBe(pay ? "oblivion" : "clash");
    expect(g.playerOne.zone(servant)).toBe(pay ? "deck" : "oblivion");
    expect(g.state.deckOrder["player-one"].length).toBe(pay ? 3 : 2);
  },
);
it.each([true, false])(
  "AC5-134 gives opposing War Minions the defeat ability and deals second damage only if lethal (%s)",
  (lethal) => {
    let g = Spec.fromFixture({
      definitions: fixtures,
      playerOne: { hand: [slay, spawn], clash: [war, ground, opportunity] },
    });
    g.playerOne.play(spawn);
    triggers(g);
    const [minion] = tokens(g, "War Minion", "player-two");
    g.playerOne.play(slay, minion);
    settle(g);
    const choose = (id: string) => {
      expect(g.state.pendingChoices[0]?.playerId).toBe("player-two");
      resolve(g, id);
    };
    choose(g.playerOne.at(lethal ? opportunity : ground, "clash").instanceId);
    if (lethal) {
      g = roundTrip(g);
      settle(g);
      choose(g.playerOne.at(ground, "clash").instanceId);
    }
    triggers(g);
    expect(g.playerOne.zone(opportunity)).toBe(lethal ? "oblivion" : "clash");
    expect(g.playerOne.dfn(ground)).toBe(9);
  },
);
it.each(["plain", "later", "permanent", "paid"])(
  "AC5-P01 tracks ownership separately from the transfer (%s)",
  (mode) => {
    let g = Spec.fromFixture({
      definitions: fixtures,
      playerOne: {
        hand: [avarice, slay, exchange, permanent],
        clash: [ground],
        resource: [green, green, green, green, green, green],
      },
      playerTwo: { accessory: [small] },
    });
    const id = g.playerTwo.at(small, "accessory").instanceId;
    g.playerOne.play(avarice, small);
    triggers(g);
    expect(g.state.cards[id]).toMatchObject({
      controller: "player-one",
      owner: "player-two",
      zone: "accessory",
    });
    g = roundTrip(g);
    const a = g.playerOne;
    if (mode === "paid") {
      expect(a.activateFail(avarice, 1, ground)).toBeTruthy();
      a.activate(avarice, 1, ground, undefined, undefined, [small]);
      triggers(g);
      expect(g.state.cards[id]).toMatchObject({
        controller: "player-two",
        owner: "player-two",
        zone: "oblivion",
      });
      expect(a.atk(ground)).toBe(5);
      expect(effectiveKeywords(g.state, a.at(ground, "clash").instanceId)).toContain(
        "breakthrough",
      );
    } else if (mode !== "plain") {
      a.play(mode === "permanent" ? permanent : exchange, small);
      triggers(g);
      expect(g.state.cards[id].controller).toBe("player-two");
    }
    a.play(slay, avarice);
    triggers(g);
    expect(g.state.cards[id].controller).toBe("player-two");
    a.endTurn();
    triggers(g);
    expect(g.state.cards[id].controller).toBe("player-two");
    expect(g.state.cards[id].controlUntilLeave).toBeUndefined();
    expect(a.atk(ground)).toBe(3);
  },
);
it("AC5-P01 has no control trigger when Accessory counts are tied", () => {
  const g = Spec.fromFixture({
    definitions: fixtures,
    playerOne: { hand: [avarice], accessory: [sticks], resource: [green, green, green, green] },
    playerTwo: { accessory: [small] },
  });
  g.playerOne.play(avarice);
  triggers(g);
  expect(g.playerTwo.zone(small)).toBe("accessory");
});
