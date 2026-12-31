import { expect, it } from "vite-plus/test";
import { getCard } from "@tcg/alpha-clash-cards";
import type {
  AcActionCard,
  AcAccessoryCard,
  AcClashCard,
  AcContenderCard,
} from "@tcg/alpha-clash-types";
import { Spec } from "../../testing/index.ts";
const reality = getCard("ac-ac3-087");
const hero: AcContenderCard = {
  id: "augmented-hero",
  name: "Blue Rogue",
  cardType: "contender",
  colors: ["blue"],
  affiliation: "rogue",
  health: 30,
  attack: 1,
  defense: 0,
};
const body: AcClashCard = {
  id: "augmented-body",
  name: "Body",
  cardType: "clash",
  colors: [],
  cost: { total: 0 },
  attack: 6,
  defense: 8,
};
const other: AcClashCard = { ...body, id: "augmented-other", name: "Other", attack: 4, defense: 5 };
const resource: AcActionCard = {
  id: "augmented-resource",
  name: "Resource",
  cardType: "action",
  subtype: "basic",
  colors: ["blue"],
  cost: { total: 0 },
  effects: [],
};
const negate: AcActionCard = {
  ...resource,
  id: "augmented-negate",
  name: "Negate",
  subtype: "quick",
  counterTags: ["counter-play"],
  effects: [{ type: "negate" }],
};
const bounce: AcActionCard = {
  ...negate,
  id: "augmented-bounce",
  name: "Bounce",
  effects: [{ type: "returnToHand", target: { type: "card", zones: ["clash"], chosen: true } }],
};
const tokens: AcActionCard = {
  ...negate,
  id: "augmented-tokens",
  name: "Tokens",
  effects: [
    {
      type: "createTokens",
      amount: 2,
      token: {
        name: "Augmented Token",
        cardType: "clash",
        affiliation: "rogue",
        colors: [],
        attack: 3,
        defense: 3,
      },
    },
  ],
};
const weapon: AcAccessoryCard = {
  id: "augmented-weapon",
  name: "Weapon",
  cardType: "accessory",
  subtype: "weapon",
  colors: [],
  cost: { total: 0 },
  attachCost: {},
};
function game(
  selectedHero: AcContenderCard = hero,
  oneDeck = 8,
  twoDeck = 8,
  count = 3,
  opposingClash: readonly AcClashCard[] = [body, other],
) {
  const g = Spec.fromFixture({
    turnNumber: 3,
    definitions: [hero, selectedHero, body, other, resource, negate, bounce, tokens, weapon],
    playerOne: {
      contender: selectedHero,
      clash: [body, other],
      hand: [reality, reality, other],
      resource: Array.from({ length: count }, () => resource),
      deck: Array.from({ length: oneDeck }, () => resource),
      accessory: [weapon],
    },
    playerTwo: {
      contender: hero,
      clash: opposingClash,
      hand: [reality, negate, bounce, tokens],
      resource: [resource],
      deck: Array.from({ length: twoDeck }, () => resource),
    },
  });
  g.playerOne.attach(g.playerOne.at(weapon, "accessory"), g.playerOne.at(body, "clash"));
  g.playerOne.attack(g.playerOne.at(body, "clash"), g.playerTwo.contender());
  g.playerTwo.passRound();
  g.playerTwo.passRound();
  return g;
}
function start(
  g: Spec,
  modeIndex = 0,
  targetId: string | undefined = "player-one",
  playerId: "player-one" | "player-two" = "player-one",
) {
  g.run({
    type: "playCard",
    playerId,
    cardId: g.asPlayer(playerId).at(reality, "hand").instanceId,
    modeIndex,
    targetId,
  });
}
function fail(
  g: Spec,
  modeIndex: number | undefined = 0,
  targetId: string | undefined = "player-one",
  targetIds?: readonly string[],
) {
  return g.fail({
    type: "playCard",
    playerId: "player-one",
    cardId: g.playerOne.at(reality, "hand").instanceId,
    modeIndex,
    targetId,
    targetIds,
  });
}
function settle(g: Spec) {
  while (
    g.state.phase.name !== "complete" &&
    g.state.responseWindow &&
    !g.state.pendingChoices.length
  )
    g.asPlayer(g.state.responseWindow.openFor).passRound();
}
function finishClash(g: Spec) {
  g.clashToDamage();
  expect(g.state.clash).toBeNull();
}

it.each(["player-one", "player-two"] as const)(
  "mode zero modifies every current Clash and draws for target %s",
  (target) => {
    const g = game();
    const selected = g.asPlayer(target);
    const opposite = g.asPlayer(target === "player-one" ? "player-two" : "player-one");
    const hand = selected.handCount();
    start(g, 0, target);
    settle(g);
    expect(selected.dfn(selected.at(body, "clash"))).toBe(10);
    expect(selected.dfn(selected.at(other, "clash"))).toBe(7);
    expect(selected.atk(selected.at(body, "clash"))).toBe(6);
    expect(opposite.dfn(opposite.at(body, "clash"))).toBe(8);
    expect(selected.handCount()).toBe(hand + (target === "player-one" ? 1 : 2));
    expect(g.playerOne.at(weapon, "clash").temporaryMods).toHaveLength(0);
    expect(selected.dfn(selected.contender())).toBe(0);
  },
);
it.each(["player-one", "player-two"] as const)(
  "mode one modifies every current Clash and diminishes for target %s",
  (target) => {
    const g = game();
    const selected = g.asPlayer(target);
    const deck = [...g.state.deckOrder[target]];
    const hand = selected.handCount();
    start(g, 1, target);
    settle(g);
    expect(selected.atk(selected.at(body, "clash"))).toBe(4);
    expect(selected.atk(selected.at(other, "clash"))).toBe(2);
    expect(selected.dfn(selected.at(body, "clash"))).toBe(8);
    expect(selected.atk(selected.contender())).toBe(1);
    expect(g.state.deckOrder[target]).toEqual(deck.slice(2));
    expect(g.zone(g.state.cards[deck[0]]!)).toBe("oblivion");
    expect(g.zone(g.state.cards[deck[1]]!)).toBe("oblivion");
    expect(selected.handCount()).toBe(hand - (target === "player-one" ? 1 : 0));
  },
);
it.each([
  { ...hero, id: "augmented-red", colors: ["red"] as const },
  { ...hero, id: "augmented-harbinger", affiliation: "harbinger" as const },
  { ...hero, id: "augmented-none", affiliation: undefined },
])("rejects a Contender that fails the blue Rogue errata: $id", (contender) => {
  const g = game(contender);
  expect(fail(g)).not.toBe("");
  expect(g.playerOne.at(resource, "resource").ready).toBe(true);
});
it("accepts a multicolor blue Rogue", () => {
  const g = game({ ...hero, id: "augmented-multi", colors: ["blue", "red"] });
  start(g);
  settle(g);
  expect(g.playerOne.dfn(g.playerOne.at(body, "clash"))).toBe(10);
});
it.each([undefined, -1, 2])("requires a legal declared mode %s", (mode) => {
  const g = game();
  expect(
    g.fail({
      type: "playCard",
      playerId: "player-one",
      cardId: g.playerOne.at(reality, "hand").instanceId,
      targetId: "player-one",
      modeIndex: mode,
    }),
  ).not.toBe("");
  expect(g.playerOne.at(resource, "resource").ready).toBe(true);
});
it.each([undefined, "invalid"])("requires a legal player target %s", (targetId) => {
  const g = game();
  expect(
    g.fail({
      type: "playCard",
      playerId: "player-one",
      cardId: g.playerOne.at(reality, "hand").instanceId,
      targetId,
      modeIndex: 0,
    }),
  ).not.toBe("");
});
it("rejects a Contender card ID and extra targets before payment", () => {
  const g = game();
  expect(fail(g, 0, g.playerOne.contender().instanceId)).not.toBe("");
  expect(fail(g, 0, "player-one", ["player-two"])).not.toBe("");
  expect(g.playerOne.at(resource, "resource").ready).toBe(true);
});
it("fails before changing stats when the blue resource cannot be paid", () => {
  const g = game(hero, 8, 8, 0);
  expect(fail(g)).not.toBe("");
  expect(g.playerOne.dfn(g.playerOne.at(body, "clash"))).toBe(8);
});
it.each([0, 1])("negation prevents both instructions for mode %i", (mode) => {
  const g = game();
  const deck = [...g.state.deckOrder["player-one"]];
  start(g, mode);
  g.playerTwo.respond(negate);
  settle(g);
  expect(g.playerOne.dfn(g.playerOne.at(body, "clash"))).toBe(8);
  expect(g.playerOne.atk(g.playerOne.at(body, "clash"))).toBe(6);
  expect(g.state.deckOrder["player-one"]).toEqual(deck);
});
it("a card removed before resolution gets no bonus, while the player still draws", () => {
  const g = game();
  const ref = g.playerOne.at(other, "clash");
  const hand = g.playerOne.handCount();
  start(g);
  g.playerTwo.respond(bounce, ref);
  settle(g);
  expect(g.zone(ref)).toBe("hand");
  expect(ref.temporaryMods).toHaveLength(0);
  expect(g.playerOne.handCount()).toBe(hand + 2);
});
it("tokens that enter in response are present for the stat effect", () => {
  const g = game();
  start(g, 0, "player-two");
  g.playerTwo.respond(tokens);
  settle(g);
  const created = Object.values(g.state.cards).filter((c) => c.isToken);
  expect(created).toHaveLength(2);
  for (const c of created) expect(g.playerTwo.dfn(c)).toBe(5);
});
it("a later entry gets no bonus, and the existing bonus lasts through the Clash until turn end", () => {
  const g = game();
  start(g);
  settle(g);
  const ref = g.playerOne.at(other, "clash");
  finishClash(g);
  expect(g.playerOne.dfn(ref)).toBe(7);
  const entered = g.playerOne.playAndResolve(g.playerOne.at(other, "hand"));
  expect(g.playerOne.dfn(entered)).toBe(5);
  g.playerOne.endTurn();
  g.playerTwo.turn("skip");
  expect(g.playerOne.dfn(ref)).toBe(5);
});
it.each([0, 1])("saved Standby retains mode %i and the opponent player target", (mode) => {
  const g = game();
  start(g, mode, "player-two");
  const copy = Spec.fromState(structuredClone(g.state));
  settle(copy);
  expect(
    mode === 0
      ? copy.playerTwo.dfn(copy.playerTwo.at(body, "clash"))
      : copy.playerTwo.atk(copy.playerTwo.at(body, "clash")),
  ).toBe(mode === 0 ? 10 : 4);
  expect(copy.state.deckOrder["player-two"]).toHaveLength(6);
});
it.each(["player-one", "player-two"] as const)(
  "failed draws cause the targeted player %s to lose",
  (target) => {
    const g = game(hero, target === "player-one" ? 0 : 8, target === "player-two" ? 0 : 8);
    start(g, 0, target);
    settle(g);
    expect(g.state.phase).toMatchObject({
      name: "complete",
      winner: target === "player-one" ? "player-two" : "player-one",
    });
  },
);
it.each([0, 1])("diminish with %i cards remaining does not lose the match", (remaining) => {
  const g = game(hero, remaining);
  start(g, 1);
  settle(g);
  expect(g.state.deckOrder["player-one"]).toHaveLength(0);
  expect(g.state.phase.name).not.toBe("complete");
});
function secondClash(g: Spec) {
  finishClash(g);
  g.playerOne.attack(g.playerOne.at(other, "clash"), g.playerTwo.contender());
  g.playerTwo.passRound();
  g.playerTwo.passRound();
}
it.each([false, true])(
  "cannot target the same player in a later Clash this turn (first negated=%s)",
  (negated) => {
    const g = game();
    start(g);
    if (negated) g.playerTwo.respond(negate);
    settle(g);
    secondClash(g);
    expect(fail(g, 1, "player-one")).toContain("already received a Clash Buff");
    expect(
      Object.values(g.state.cards).filter(
        (c) => c.controller === "player-one" && c.zone === "resource" && c.ready,
      ),
    ).toHaveLength(2);
  },
);
it("can target the other player in a later Clash this turn", () => {
  const g = game();
  start(g);
  settle(g);
  secondClash(g);
  start(g, 1, "player-two");
  settle(g);
  expect(g.playerTwo.atk(g.playerTwo.at(body, "clash"))).toBe(4);
  expect(g.state.deckOrder["player-two"]).toHaveLength(6);
});
it("the defending player can use the selected mode on the attacking player's cards", () => {
  const g = game();
  g.playerOne.pass();
  start(g, 1, "player-one", "player-two");
  settle(g);
  expect(g.playerOne.atk(g.playerOne.at(body, "clash"))).toBe(4);
  expect(g.playerTwo.atk(g.playerTwo.at(body, "clash"))).toBe(6);
  expect(g.state.deckOrder["player-one"]).toHaveLength(6);
});
it("both players share the per-turn player target restriction", () => {
  const g = game();
  start(g);
  settle(g);
  expect(g.state.clash?.step).toBe("defenderBuff");
  const card = g.playerTwo.at(reality, "hand");
  expect(
    g.fail({
      type: "playCard",
      playerId: "player-two",
      cardId: card.instanceId,
      targetId: "player-one",
      modeIndex: 1,
    }),
  ).toContain("already received a Clash Buff");
  expect(g.playerTwo.at(resource, "resource").ready).toBe(true);
  start(g, 1, "player-two", "player-two");
  settle(g);
  expect(g.state.deckOrder["player-two"]).toHaveLength(6);
});
it("a player target becomes available again on a later turn", () => {
  const g = game();
  start(g);
  settle(g);
  finishClash(g);
  g.playerOne.endTurn();
  g.playerTwo.turn("skip");
  g.playerTwo.endTurn();
  g.playerOne.turn("skip");
  g.playerOne.attack(g.playerOne.at(body, "clash"), g.playerTwo.contender());
  g.playerTwo.passRound();
  g.playerTwo.passRound();
  start(g, 1, "player-one");
  settle(g);
  expect(g.state.deckOrder["player-one"]).toHaveLength(3);
});

it.each([0, 1])(
  "mode %i still performs its player instruction when that player's Clash Zone is empty",
  (mode) => {
    const g = game(hero, 8, 8, 3, []);
    const hand = g.playerTwo.handCount();
    start(g, mode, "player-two");
    settle(g);
    expect(g.state.deckOrder["player-two"]).toHaveLength(6);
    expect(g.playerTwo.handCount()).toBe(hand + (mode === 0 ? 2 : 0));
    expect(g.state.phase.name).not.toBe("complete");
  },
);
