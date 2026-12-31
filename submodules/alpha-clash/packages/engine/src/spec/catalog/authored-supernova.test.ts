import { expect, it } from "vite-plus/test";
import { getCard } from "@tcg/alpha-clash-cards";
import type {
  AcActionCard,
  AcAccessoryCard,
  AcClashCard,
  AcClashgroundCard,
  AcContenderCard,
} from "@tcg/alpha-clash-types";
import { Spec } from "../../testing/index.ts";
const supernova = getCard("ac-ac3-135");
if (supernova.cardType !== "action") throw new Error("Supernova must be an Action");
const hero: AcContenderCard = {
  id: "nova-hero",
  name: "Hero",
  cardType: "contender",
  colors: [],
  health: 30,
  attack: 0,
  defense: 0,
};
const body: AcClashCard = {
  id: "nova-body",
  name: "Body",
  cardType: "clash",
  colors: [],
  cost: { total: 0 },
  attack: 1,
  defense: 10,
};
const flare: AcClashCard = { ...body, id: "nova-flare", name: "Flare, A" };
const otherFlare: AcClashCard = { ...flare, id: "nova-other-flare", name: "Flare, B" };
const relic: Extract<AcAccessoryCard, { subtype: "relic" }> = {
  id: "nova-relic",
  name: "Relic",
  cardType: "accessory",
  subtype: "relic",
  colors: [],
  cost: { total: 0 },
};
const weapon: Extract<AcAccessoryCard, { subtype: "weapon" }> = {
  ...relic,
  id: "nova-weapon",
  name: "Weapon",
  subtype: "weapon",
  attachCost: {},
};
const ground: AcClashgroundCard = {
  id: "nova-ground",
  name: "Ground",
  cardType: "clashground",
  colors: [],
  cost: { total: 0 },
};
const nextGround: AcClashgroundCard = { ...ground, id: "nova-next-ground", name: "Next Ground" };
const factory: AcActionCard = {
  id: "nova-factory",
  name: "Factory",
  cardType: "action",
  subtype: "basic",
  colors: ["red"],
  cost: { total: 0 },
  effects: [
    {
      type: "createTokens",
      amount: 7,
      token: { name: "Nova", cardType: "accessory", colors: ["red"] },
    },
  ],
};
const cancel: AcActionCard = {
  ...factory,
  id: "nova-cancel",
  name: "Cancel",
  subtype: "quick",
  counterTags: ["counter-play"],
  effects: [{ type: "negate" }],
};
const sendWatcher: AcClashCard = {
  ...body,
  id: "nova-watcher",
  name: "Watcher",
  abilities: [
    {
      kind: "triggered",
      text: "Send gain one",
      trigger: { event: "sentToOblivion" },
      observer: { tokenOnly: true, nameIncludes: "Nova" },
      effects: [{ type: "gainHealth", controller: "friendly", amount: 1 }],
    },
  ],
};
function settle(g: Spec) {
  g.resolveOblivionOrder();
  g.resolveTriggerOrder();
  for (
    let i = 0;
    i < 32 &&
    g.state.responseWindow &&
    !g.state.pendingChoices.length &&
    g.state.phase.name !== "complete";
    i++
  ) {
    g.asPlayer(g.state.responseWindow.openFor).passRound();
    g.resolveOblivionOrder();
    g.resolveTriggerOrder();
  }
  g.resolveTriggerOrder();
}
function game(resources = 7, flares = 0, tokens = 7, tokenName = "Nova", deckCards = 3) {
  const creator: AcActionCard = {
    ...factory,
    id: `nova-create-${tokens}-${tokenName}`,
    effects: [
      {
        type: "createTokens",
        amount: tokens,
        token: { name: tokenName, cardType: "accessory", colors: ["red"] },
      },
    ],
  };
  const g = Spec.fromFixture({
    turnNumber: 3,
    definitions: [
      hero,
      body,
      flare,
      otherFlare,
      relic,
      weapon,
      ground,
      nextGround,
      factory,
      creator,
      cancel,
      sendWatcher,
    ],
    playerOne: {
      contender: hero,
      health: 20,
      hand: [creator, supernova, nextGround],
      resource: Array.from({ length: resources }, () => factory),
      clash: [
        body,
        sendWatcher,
        ...(flares > 0 ? [flare] : []),
        ...(flares > 1 ? [otherFlare] : []),
      ],
      accessory: [relic, weapon],
      clashground: [ground],
      deck: Array.from({ length: deckCards }, () => factory),
    },
    playerTwo: {
      contender: hero,
      clash: [body],
      accessory: [relic],
      hand: [cancel, nextGround],
      deck: [factory, factory],
    },
  });
  g.playerOne.play(creator);
  settle(g);
  return g;
}
function tokenIds(g: Spec) {
  return Object.values(g.state.cards)
    .filter((c) => c.isToken && c.controller === "player-one")
    .map((c) => c.instanceId);
}
function proposal(
  g: Spec,
  modes: number[],
  ids = tokenIds(g),
  target = g.playerTwo.contender().instanceId,
) {
  return {
    type: "playCard",
    playerId: "player-one",
    cardId: g.playerOne.at(supernova, "hand").instanceId,
    modeIndices: modes,
    sendCostCardIds: ids,
    targetId: modes.includes(0) ? target : undefined,
  } as const;
}
for (const modes of [
  [0, 1],
  [0, 2],
  [0, 3],
  [1, 2],
  [1, 3],
  [2, 3],
])
  it(`Supernova pays seven tokens, draws two, and resolves modes ${modes}`, () => {
    const g = game();
    const ids = tokenIds(g);
    const hand = g.playerOne.handCount();
    const deck = g.state.deckOrder["player-one"].length;
    g.run(proposal(g, modes));
    g.resolveTriggerOrder();
    expect(ids.every((id) => !g.state.cards[id])).toBe(true);
    expect(g.state.sentToOblivionThisTurn["player-one"]).toBe(7);
    settle(g);
    expect(g.playerOne.handCount()).toBe(hand + 1);
    expect(g.state.deckOrder["player-one"]).toHaveLength(deck - 2);
    expect(g.playerTwo.health()).toBe(modes.includes(0) ? 23 : 30);
    expect(Object.values(g.state.cards).filter((c) => c.zone === "clash")).toHaveLength(
      modes.includes(1) ? 0 : 3,
    );
    expect(Object.values(g.state.cards).filter((c) => c.zone === "accessory")).toHaveLength(
      modes.includes(2) ? 0 : 3,
    );
    expect(g.playerOne.at(ground, modes.includes(3) ? "oblivion" : "clashground").zone).toBe(
      modes.includes(3) ? "oblivion" : "clashground",
    );
    expect(g.state.clashgroundPlaysForbidden).toBe(modes.includes(3));
    expect(g.playerOne.at(supernova, "oblivion").zone).toBe("oblivion");
  });
for (const modes of [[], [0], [0, 0], [0, 4], [0, 1, 2]])
  it(`rejects illegal mode declaration ${modes} before any cost`, () => {
    const g = game();
    const ids = tokenIds(g);
    expect(g.fail(proposal(g, modes))).toContain("modes");
    expect(tokenIds(g)).toEqual(ids);
    expect(
      Object.values(g.state.cards).filter((c) => c.zone === "resource" && c.ready),
    ).toHaveLength(7);
    expect(g.playerOne.at(supernova, "hand").zone).toBe("hand");
  });
for (const count of [6, 8])
  it(`rejects ${count} Nova tokens as the cost`, () => {
    const g = game(7, 0, count);
    expect(g.fail(proposal(g, [1, 2]))).toContain("additional play cost");
    expect(tokenIds(g)).toHaveLength(count);
    expect(g.playerOne.health()).toBe(20);
  });
it("rejects duplicate cost cards", () => {
  const g = game();
  const ids = tokenIds(g);
  ids[6] = ids[0];
  expect(g.fail(proposal(g, [1, 2], ids))).toContain("additional play cost");
  expect(tokenIds(g)).toHaveLength(7);
});
it("rejects a different token name containing Nova", () => {
  const g = game(7, 0, 7, "Other Nova");
  expect(g.fail(proposal(g, [1, 2]))).toContain("additional play cost");
  expect(tokenIds(g)).toHaveLength(7);
});
it("insufficient resources do not spend the tokens", () => {
  const g = game(6);
  expect(g.fail(proposal(g, [1, 2]))).toContain("resources");
  expect(tokenIds(g)).toHaveLength(7);
  expect(g.playerOne.health()).toBe(20);
});
it("the damage mode requires a legal Contender target before cost", () => {
  const g = game();
  expect(
    g.fail(proposal(g, [0, 1], tokenIds(g), g.playerTwo.at(body, "clash").instanceId)),
  ).toContain("target");
  expect(tokenIds(g)).toHaveLength(7);
});
it("two friendly Flare Clash cards reduce the red and total resource cost by one", () => {
  const g = game(6, 2);
  g.run(proposal(g, [1, 2]));
  g.resolveTriggerOrder();
  settle(g);
  expect(g.playerOne.at(supernova, "oblivion").zone).toBe("oblivion");
  expect(
    Object.values(g.state.cards).filter((c) => c.zone === "resource" && !c.ready),
  ).toHaveLength(6);
});
it("one friendly Flare does not grant the discount", () => {
  const g = game(6, 1);
  expect(g.fail(proposal(g, [1, 2]))).toContain("resources");
  expect(tokenIds(g)).toHaveLength(7);
});
it("negation retains the paid token cost and cancels draw and both modes", () => {
  const g = game();
  const deck = g.state.deckOrder["player-one"].length;
  g.run(proposal(g, [0, 3]));
  g.resolveTriggerOrder();
  g.playerTwo.respond(cancel);
  settle(g);
  expect(tokenIds(g)).toHaveLength(0);
  expect(g.state.deckOrder["player-one"]).toHaveLength(deck);
  expect(g.playerTwo.health()).toBe(30);
  expect(g.state.clashgroundPlaysForbidden).toBe(false);
});
it("saved Standby retains both selected modes and the damage target", () => {
  const g = game();
  g.run(proposal(g, [0, 3]));
  g.resolveTriggerOrder();
  const saved = Spec.fromState(structuredClone(g.state));
  settle(saved);
  expect(saved.playerTwo.health()).toBe(23);
  expect(saved.state.clashgroundPlaysForbidden).toBe(true);
});
it("the global Clashground play ban persists for both players and through saved state", () => {
  const g = game();
  g.run(proposal(g, [2, 3]));
  g.resolveTriggerOrder();
  settle(g);
  expect(g.playerOne.playFail(nextGround)).toContain("cannot play Clashgrounds");
  g.playerOne.endTurn();
  g.playerTwo.passRound();
  g.resolveTriggerOrder();
  const saved = Spec.fromState(structuredClone(g.state));
  expect(saved.playerTwo.playFail(nextGround)).toContain("cannot play Clashgrounds");
});
it("Quick Actions retain multiple modes and enforce their additional send cost in saved responses", () => {
  const quick: AcActionCard = {
    ...supernova,
    id: "nova-multi-quick",
    name: "Multi Quick",
    subtype: "quick",
    counterTags: ["counter-play"],
    cost: { total: 0 },
    additionalSend: { ...supernova.additionalSend!, amount: 1 },
  };
  const trigger: AcActionCard = { ...factory, id: "nova-trigger", effects: [] };
  const g = Spec.fromFixture({
    turnNumber: 3,
    definitions: [hero, factory, quick, trigger],
    playerOne: { contender: hero, hand: [factory, quick], deck: [factory, factory, factory] },
    playerTwo: { contender: hero, hand: [trigger], deck: [factory, factory] },
  });
  g.playerOne.play(factory);
  settle(g);
  g.playerOne.endTurn();
  g.playerTwo.passRound();
  g.resolveTriggerOrder();
  g.playerTwo.play(trigger);
  const command = {
    type: "respond",
    playerId: "player-one",
    cardId: g.playerOne.at(quick, "hand").instanceId,
    modeIndices: [0, 3],
    targetId: g.playerTwo.contender().instanceId,
  } as const;
  expect(g.fail(command)).toContain("additional play cost");
  expect(tokenIds(g)).toHaveLength(7);
  g.run({ ...command, sendCostCardIds: tokenIds(g).slice(0, 1) });
  const saved = Spec.fromState(structuredClone(g.state));
  settle(saved);
  expect(tokenIds(saved)).toHaveLength(6);
  expect(saved.playerTwo.health()).toBe(23);
  expect(saved.state.clashgroundPlaysForbidden).toBe(true);
  expect(saved.state.deckOrder["player-one"]).toHaveLength(1);
});
it("Clash Buff plays validate and retain multiple modes and additional send costs", () => {
  const buff: AcActionCard = {
    ...supernova,
    id: "nova-multi-buff",
    name: "Multi Buff",
    subtype: "clash-buff",
    counterTags: undefined,
    cost: { total: 0 },
    additionalSend: { ...supernova.additionalSend!, amount: 1 },
    effects: [{ type: "gainHealth", controller: "friendly", amount: 1 }],
    modes: [
      {
        label: "Power",
        effects: [
          {
            type: "modifyStats",
            target: { type: "card", controller: "friendly", zones: ["clash"], chosen: true },
            attack: 1,
            duration: "endOfClash",
          },
        ],
      },
      { label: "Draw", effects: [{ type: "draw", controller: "friendly", amount: 1 }] },
    ],
  };
  const g = Spec.fromFixture({
    turnNumber: 3,
    definitions: [hero, body, factory, buff],
    playerOne: {
      contender: hero,
      health: 20,
      clash: [body],
      hand: [factory, buff],
      deck: [factory, factory],
    },
    playerTwo: { contender: hero },
  });
  g.playerOne.play(factory);
  settle(g);
  const card = g.playerOne.at(body, "clash");
  g.playerOne.attack(card, g.playerTwo.contender());
  g.playerTwo.passRound();
  g.resolveTriggerOrder();
  g.playerTwo.passRound();
  g.resolveTriggerOrder();
  const command = {
    type: "playCard",
    playerId: "player-one",
    cardId: g.playerOne.at(buff, "hand").instanceId,
    modeIndices: [0, 1],
    targetId: card.instanceId,
  } as const;
  expect(g.fail(command)).toContain("additional play cost");
  expect(tokenIds(g)).toHaveLength(7);
  g.run({ ...command, sendCostCardIds: tokenIds(g).slice(0, 1) });
  settle(g);
  expect(tokenIds(g)).toHaveLength(6);
  expect(g.playerOne.atk(card)).toBe(2);
  expect(g.playerOne.health()).toBe(21);
  expect(g.state.deckOrder["player-one"]).toHaveLength(1);
});
it("a failed second draw ends the game before either chosen mode resolves", () => {
  const g = game(7, 0, 7, "Nova", 1);
  g.run(proposal(g, [0, 3]));
  g.resolveTriggerOrder();
  settle(g);
  expect(g.state.phase).toMatchObject({ name: "complete", winner: "player-two", reason: "decked" });
  expect(g.playerTwo.health()).toBe(30);
  expect(g.state.clashgroundPlaysForbidden).toBe(false);
  expect(g.playerOne.at(ground, "clashground").zone).toBe("clashground");
});
it("non-token cards cannot replace a Nova token in the cost", () => {
  const g = game();
  const ids = tokenIds(g);
  ids[6] = g.playerOne.at(relic, "accessory").instanceId;
  expect(g.fail(proposal(g, [1, 2], ids))).toContain("additional play cost");
  expect(tokenIds(g)).toHaveLength(7);
});
it("an opposing Nova token cannot pay the cost", () => {
  const foreign: AcActionCard = {
    ...factory,
    id: "nova-foreign-factory",
    effects: [
      {
        type: "createTokens",
        amount: 1,
        controller: "opponent",
        token: { name: "Nova", cardType: "accessory" },
      },
    ],
  };
  const g = Spec.fromFixture({
    turnNumber: 3,
    definitions: [hero, factory, foreign],
    playerOne: {
      contender: hero,
      hand: [factory, foreign, supernova],
      resource: Array.from({ length: 7 }, () => factory),
      deck: [factory, factory, factory],
    },
    playerTwo: { contender: hero },
  });
  g.playerOne.play(factory);
  settle(g);
  g.playerOne.play(foreign);
  settle(g);
  const ids = tokenIds(g);
  const opposing = Object.values(g.state.cards).find(
    (c) => c.isToken && c.controller === "player-two",
  );
  if (!opposing) throw new Error("Opposing token missing");
  ids[6] = opposing.instanceId;
  expect(g.fail(proposal(g, [1, 2], ids))).toContain("additional play cost");
  expect(Object.values(g.state.cards).filter((c) => c.isToken)).toHaveLength(8);
  expect(Object.values(g.state.cards).filter((c) => c.zone === "resource" && c.ready)).toHaveLength(
    7,
  );
});
it("selected modes use printed order and send an attached Weapon after its host leaves", () => {
  const g = game();
  const w = g.playerOne.at(weapon, "accessory");
  g.playerOne.attach(w, g.playerOne.at(body, "clash"));
  g.run(proposal(g, [2, 1]));
  g.resolveTriggerOrder();
  settle(g);
  expect(g.zone(w)).toBe("oblivion");
  expect(w.attachedTo).toBeUndefined();
  const records = g.state.moveLog.filter((e) => e.type === "effect.sendToOblivion");
  expect(records.findIndex((e) => e.message.includes("Body"))).toBeLessThan(
    records.findIndex((e) => e.message.includes("Weapon")),
  );
});
