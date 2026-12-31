import { expect, it } from "vite-plus/test";
import { getCard } from "@tcg/alpha-clash-cards";
import type {
  AcActionCard,
  AcClashCard,
  AcContenderCard,
  AcCardDefinition,
} from "@tcg/alpha-clash-types";
import { Spec } from "../../testing/index.ts";
import type { RuntimeCard } from "../../index.ts";

const chaos = getCard("ac-ac4-143");
const war = getCard("ac-ac2-098");
const resource: AcActionCard = {
  id: "chaos-resource",
  name: "Resource",
  cardType: "action",
  subtype: "basic",
  colors: ["red"],
  cost: { total: 0 },
  effects: [],
};
const hero: AcContenderCard = {
  id: "chaos-hero",
  name: "Other",
  cardType: "contender",
  colors: ["red"],
  health: 30,
  attack: 1,
  defense: 0,
};
const body: AcClashCard = {
  id: "chaos-body",
  name: "Body",
  cardType: "clash",
  colors: ["red"],
  cost: { total: 0 },
  attack: 1,
  defense: 5,
};
const seed: AcActionCard = {
  ...resource,
  id: "chaos-seed",
  effects: [
    {
      type: "createTokens",
      controller: "any",
      amount: 1,
      token: {
        name: "Seed Token",
        cardType: "clash",
        affiliation: "harbinger",
        colors: ["red"],
        attack: 1,
        defense: 5,
      },
    },
  ],
};
const remove: AcActionCard = {
  ...resource,
  id: "chaos-remove",
  subtype: "quick",
  counterTags: ["counter-play"],
  effects: [
    {
      type: "sendToOblivion",
      target: { type: "card", cardTypes: ["clash"], zones: ["clash"], chosen: true },
    },
  ],
};
const negate: AcActionCard = { ...remove, id: "chaos-negate", effects: [{ type: "negate" }] };
const shield: AcActionCard = {
  ...remove,
  id: "chaos-shield",
  effects: [
    {
      type: "preventNextDamage",
      target: { type: "contenderOrClash", controller: "any", chosen: true },
      amount: 2,
      damageType: "non-clash",
      duration: "endOfTurn",
    },
  ],
};
const watcher: AcClashCard = {
  ...body,
  id: "chaos-watcher",
  abilities: [
    {
      kind: "triggered",
      text: "Sent token",
      trigger: { event: "sentToOblivion" },
      observer: { tokenOnly: true },
      effects: [{ type: "gainHealth", controller: "friendly", amount: 1 }],
    },
    {
      kind: "triggered",
      text: "Defeated token",
      trigger: { event: "defeated" },
      observer: { tokenOnly: true },
      effects: [{ type: "gainHealth", controller: "friendly", amount: 5 }],
    },
  ],
};
function fixture(
  portalOpen = true,
  face: AcCardDefinition = hero,
  resources: readonly AcCardDefinition[] = [resource, resource, resource],
  token = true,
  host = body,
  watch = false,
) {
  const g = Spec.fromFixture({
    turnNumber: 3,
    portalOpen,
    definitions: [
      resource,
      hero,
      seed,
      body,
      host,
      remove,
      negate,
      shield,
      watcher,
      ...resources,
      face,
    ],
    playerOne: {
      contender: face,
      health: 20,
      hand: token ? [seed, chaos] : [chaos],
      resource: resources,
      clash: watch ? [body, watcher] : [body],
    },
    playerTwo: { contender: hero, health: 20, hand: [remove, negate, shield], clash: [host] },
  });
  if (token) g.playerOne.playAndResolve(seed);
  return g;
}
function tokens(g: Spec, player: "player-one" | "player-two") {
  return Object.values(g.state.cards).filter(
    (c) => c.controller === player && c.isToken && c.zone === "clash",
  );
}
function command(
  g: Spec,
  damage: RuntimeCard = g.playerTwo.contender(),
  token = tokens(g, "player-one")[0],
) {
  return {
    type: "playCard",
    playerId: "player-one",
    cardId: g.playerOne.at(chaos, "hand").instanceId,
    targetIds: [token.instanceId, damage.instanceId],
  } as const;
}
function settle(g: Spec) {
  while (g.state.responseWindow && !g.state.pendingChoices.length)
    g.asPlayer(g.state.responseWindow.openFor).passRound();
}
function play(g: Spec, target?: RuntimeCard) {
  g.run(command(g, target));
  settle(g);
}
it.each([false, true])(
  "sends the token, deals two damage, and respects Portal state: %s",
  (portal) => {
    const g = fixture(portal);
    const source = tokens(g, "player-one")[0];
    play(g);
    expect(g.playerTwo.health()).toBe(18);
    expect(g.state.cards[source.instanceId]).toBeUndefined();
    expect(g.state.retiredTokens[source.instanceId].isToken).toBe(true);
    expect(g.state.oblivionOrder["player-one"]).not.toContain(source.instanceId);
    expect(tokens(g, "player-one")).toHaveLength(portal ? 2 : 0);
    for (const token of tokens(g, "player-one")) {
      const definition = g.state.definitions[token.definitionId];
      expect(definition.name).toBe("War Minion");
      expect(definition.colors).toEqual(["red"]);
      if (definition.cardType !== "clash") throw new Error("Expected Clash token");
      expect(definition.affiliation).toBe("harbinger");
      expect(definition.attack).toBe(1);
      expect(definition.defense).toBe(1);
      expect(token.ready).toBe(true);
      expect(token.owner).toBe("player-one");
    }
  },
);
it("can deal damage to a friendly Contender", () => {
  const g = fixture();
  play(g, g.playerOne.contender());
  expect(g.playerOne.health()).toBe(18);
});
it.each(["player-one", "player-two"] as const)(
  "can deal non-clash damage to a %s Clash",
  (player) => {
    const g = fixture();
    const target = g.asPlayer(player).at(body, "clash");
    play(g, target);
    expect(target.phaseDamage).toBe(2);
    expect(target.clashDamage).toBe(0);
  },
);
it("defeats a Clash damaged beyond its defense", () => {
  const fragile = { ...body, id: "chaos-fragile", defense: 2 };
  const g = fixture(true, hero, undefined, true, fragile);
  play(g, g.playerTwo.at(fragile, "clash"));
  expect(g.playerTwo.at(fragile, "oblivion")).toBeDefined();
  expect(tokens(g, "player-one")).toHaveLength(2);
});
it("continues damage and creation after the first token leaves during a response", () => {
  const g = fixture();
  const source = tokens(g, "player-one")[0];
  g.run(command(g));
  g.playerTwo.respond(remove, source);
  settle(g);
  expect(g.playerTwo.health()).toBe(18);
  expect(tokens(g, "player-one")).toHaveLength(2);
});
it("continues token send and creation after the damage target leaves", () => {
  const g = fixture();
  g.run(command(g, g.playerTwo.at(body, "clash")));
  g.playerTwo.respond(remove, g.playerTwo.at(body, "clash"));
  settle(g);
  expect(tokens(g, "player-one")).toHaveLength(2);
  expect(g.playerTwo.at(body, "oblivion")).toBeDefined();
});
it("can declare the same friendly token for both instructions", () => {
  const g = fixture();
  const token = tokens(g, "player-one")[0];
  play(g, token);
  expect(tokens(g, "player-one")).toHaveLength(2);
  expect(g.playerTwo.health()).toBe(20);
});
it("sending its token triggers Send rather than Defeat", () => {
  const g = fixture(true, hero, undefined, true, body, true);
  play(g);
  expect(g.playerOne.health()).toBe(21);
});
it("negation prevents all three instructions", () => {
  const g = fixture();
  const source = tokens(g, "player-one")[0];
  g.run(command(g));
  g.playerTwo.respond(negate);
  settle(g);
  expect(g.state.cards[source.instanceId]).toBeDefined();
  expect(tokens(g, "player-one")).toHaveLength(1);
  expect(g.playerTwo.health()).toBe(20);
});
it("retains both targets in a saved response", () => {
  const g = fixture();
  g.run(command(g));
  const copy = Spec.fromState(structuredClone(g.state));
  settle(copy);
  expect(copy.playerTwo.health()).toBe(18);
  expect(tokens(copy, "player-one")).toHaveLength(2);
  expect(g.playerTwo.health()).toBe(20);
});
it("requires a friendly Clash token before payment", () => {
  const g = fixture(true, hero, undefined, false);
  const before = structuredClone(g.state);
  expect(g.fail(command(g, g.playerTwo.contender(), g.playerOne.at(body, "clash")))).toBeTruthy();
  expect(g.state).toEqual(before);
});
it("rejects an opposing token as the first target", () => {
  const g = fixture();
  const before = structuredClone(g.state);
  expect(g.fail(command(g, g.playerTwo.contender(), tokens(g, "player-two")[0]))).toBeTruthy();
  expect(g.state).toEqual(before);
});
it("requires both declared targets", () => {
  const g = fixture();
  const before = structuredClone(g.state);
  const cmd = command(g);
  expect(g.fail({ ...cmd, targetIds: [cmd.targetIds[0]] })).toBeTruthy();
  expect(g.state).toEqual(before);
});
it("rejects a damage target protected by Safeguard", () => {
  const safe: AcClashCard = { ...body, id: "chaos-safe", keywords: ["safeguard"] };
  const g = fixture(true, hero, undefined, true, safe);
  const before = structuredClone(g.state);
  expect(g.fail(command(g, g.playerTwo.at(safe, "clash")))).toBeTruthy();
  expect(g.state).toEqual(before);
});
it("the actual War, Legion Commander reduces total cost and a red pip", () => {
  const blue = { ...resource, id: "chaos-blue", colors: ["blue"] as const };
  const g = fixture(true, war, [resource, blue]);
  play(g);
  expect(g.playerTwo.health()).toBe(18);
});
it("does not discount another red Contender", () => {
  const g = fixture(true, hero, [resource, resource]);
  const before = structuredClone(g.state);
  expect(g.fail(command(g))).toBeTruthy();
  expect(g.state).toEqual(before);
});
it("the discounted cost still requires a red pip", () => {
  const blue = { ...resource, id: "chaos-all-blue", colors: ["blue"] as const };
  const g = fixture(true, war, [blue, blue]);
  const before = structuredClone(g.state);
  expect(g.fail(command(g))).toBeTruthy();
  expect(g.state).toEqual(before);
});
it("damage prevention does not prevent token send or Portal creation", () => {
  const g = fixture();
  g.run(command(g));
  g.playerTwo.respond(shield, g.playerTwo.contender());
  settle(g);
  expect(g.playerTwo.health()).toBe(20);
  expect(tokens(g, "player-one")).toHaveLength(2);
});
it("the second player sends their own token and creates their own War Minions", () => {
  const g = Spec.fromFixture({
    turnNumber: 4,
    activePlayer: "player-two",
    portalOpen: true,
    definitions: [hero, resource, seed],
    playerOne: { contender: hero, health: 20 },
    playerTwo: {
      contender: hero,
      health: 20,
      hand: [seed, chaos],
      resource: [resource, resource, resource],
    },
  });
  g.playerTwo.playAndResolve(seed);
  const source = tokens(g, "player-two")[0];
  g.run({
    type: "playCard",
    playerId: "player-two",
    cardId: g.playerTwo.at(chaos, "hand").instanceId,
    targetIds: [source.instanceId, g.playerOne.contender().instanceId],
  });
  settle(g);
  expect(g.playerOne.health()).toBe(18);
  expect(g.playerTwo.health()).toBe(20);
  expect(tokens(g, "player-two")).toHaveLength(2);
  expect(tokens(g, "player-one")).toHaveLength(1);
});
it("discounts the War character instead of maintaining an allowlist of Contender titles", () => {
  const otherWar: AcContenderCard = {
    ...hero,
    id: "chaos-other-war",
    name: "War, Another Title",
    characterName: "War",
  };
  const g = fixture(true, otherWar, [resource, resource]);
  play(g);
  expect(g.playerTwo.health()).toBe(18);
});
it("does not discount a Contender whose different character name merely contains War", () => {
  const other: AcContenderCard = {
    ...hero,
    id: "chaos-warrior",
    name: "Warrior, Another Title",
    characterName: "Warrior",
  };
  const g = fixture(true, other, [resource, resource]);
  const before = structuredClone(g.state);
  expect(g.fail(command(g))).toBeTruthy();
  expect(g.state).toEqual(before);
});
