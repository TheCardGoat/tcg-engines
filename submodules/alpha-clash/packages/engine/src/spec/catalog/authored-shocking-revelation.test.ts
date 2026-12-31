import { expect, it } from "vite-plus/test";
import { getCard } from "@tcg/alpha-clash-cards";
import type { AcActionCard, AcClashCard, AcContenderCard } from "@tcg/alpha-clash-types";
import { projectState } from "../../projection.ts";
import { Spec } from "../../testing/index.ts";

const revelation = getCard("ac-ac4-115");
const blue: AcActionCard = {
  id: "shock-blue",
  name: "Blue",
  cardType: "action",
  subtype: "basic",
  colors: ["blue"],
  cost: { total: 0 },
  effects: [],
};
const secret: AcActionCard = { ...blue, id: "shock-secret", name: "Secret Card" };
const own: AcActionCard = { ...blue, id: "shock-own", name: "Own Card" };
const hero: AcContenderCard = {
  id: "shock-hero",
  name: "Hero",
  cardType: "contender",
  colors: ["blue"],
  health: 30,
  attack: 0,
  defense: 0,
};
const body: AcClashCard = {
  id: "shock-body",
  name: "Body",
  cardType: "clash",
  colors: ["blue"],
  cost: { total: 0 },
  attack: 2,
  defense: 5,
};
const negate: AcActionCard = {
  ...blue,
  id: "shock-negate",
  name: "Negate",
  subtype: "quick",
  counterTags: ["counter-play"],
  effects: [{ type: "negate" }],
};
function fixture(
  opts: {
    hand?: number;
    mine?: number;
    theirs?: number;
    resources?: number;
    portal?: boolean;
    ownHand?: boolean;
    responder?: boolean;
    shield?: boolean;
  } = {},
) {
  const foes = Array.from({ length: opts.theirs ?? 4 }, (_, i) => ({
    ...body,
    id: `shock-foe-${i}`,
    name: `Foe ${i}`,
  }));
  const shield: AcClashCard = {
    ...body,
    id: "shock-shield",
    name: "Shield",
    abilities: [
      {
        kind: "static",
        text: "Cannot send friendly Clash cards",
        moveGuard: {
          target: { type: "card", controller: "friendly", cardTypes: ["clash"], zones: ["clash"] },
          opponentsOnly: true,
          destinations: ["oblivion"],
        },
      },
    ],
  };
  return Spec.fromFixture({
    turnNumber: 3,
    portalOpen: opts.portal ?? false,
    definitions: [blue, secret, own, hero, body, negate, shield, ...foes],
    playerOne: {
      contender: hero,
      hand: [revelation, ...(opts.ownHand === false ? [] : [own])],
      clash: Array.from({ length: opts.mine ?? 2 }, () => body),
      resource: Array.from({ length: opts.resources ?? 6 }, () => blue),
      deck: [blue, own],
    },
    playerTwo: {
      contender: hero,
      hand: [
        ...Array.from({ length: opts.hand ?? 1 }, () => secret),
        ...(opts.responder ? [negate] : []),
      ],
      clash: [...foes, ...(opts.shield ? [shield] : [])],
      deck: [blue, own],
    },
  });
}
function settle(g: Spec) {
  g.resolveOblivionOrder();
  while (g.state.responseWindow && !g.state.pendingChoices.length) {
    g.asPlayer(g.state.responseWindow.openFor).passRound();
    g.resolveOblivionOrder();
  }
}
function start(g: Spec, playerId: "player-one" | "player-two" = "player-one") {
  const driver = g.asPlayer(playerId);
  g.run({
    type: "playCard",
    playerId,
    cardId: driver.at(revelation, "hand").instanceId,
    targetId: playerId === "player-one" ? "player-two" : "player-one",
  });
  settle(g);
}
function choose(g: Spec, label: string, expectedPlayer?: string) {
  const choice = g.state.pendingChoices[0];
  if (choice?.kind !== "modal") throw new Error("Missing choice");
  if (expectedPlayer) expect(choice.playerId).toBe(expectedPlayer);
  const option = choice.options.find((o) => o.label === label);
  if (!option) throw new Error(`Missing ${label}`);
  g.run({
    type: "resolveChoice",
    playerId: choice.playerId,
    choiceId: choice.id,
    optionId: option.id,
  });
  settle(g);
}
function sendTwo(g: Spec) {
  choose(g, "Foe 0", "player-two");
  choose(g, "Foe 1", "player-two");
}
function ready(g: Spec) {
  return g.playerOne.instances(blue).filter((c) => c.zone === "resource" && c.ready).length;
}
for (const [hand, spent] of [
  [0, 6],
  [4, 6],
  [5, 6],
  [6, 5],
  [7, 4],
  [8, 3],
  [12, 3],
] as const) {
  it(`hand of ${hand} pays ${spent} resources and caps the blue discount`, () => {
    const g = fixture({ hand, theirs: 0, mine: 0 });
    start(g);
    expect(ready(g)).toBe(6 - spent);
    if (hand) choose(g, "Done");
    expect(g.playerOne.at(revelation, "oblivion")).toBeDefined();
  });
}
it("privately inspects, optionally bottoms one card, then opponent chooses excess Clash cards", () => {
  const g = fixture();
  const rest = [...g.state.deckOrder["player-two"]];
  const selected = g.playerTwo.at(secret, "hand");
  start(g);
  expect(projectState(g.state, "player-two").pendingChoices).toEqual([]);
  expect(projectState(g.state, "spectator").pendingChoices).toEqual([]);
  const log = g.state.moveLog.find((e) => e.type === "effect.lookAtHand");
  expect(log).toMatchObject({ playerId: "player-one", public: false });
  expect(log?.message).toContain("Secret Card");
  expect(g.state.moveLog.some((e) => e.public && e.message.includes("Secret Card"))).toBe(false);
  choose(g, "Secret Card", "player-one");
  expect(g.state.deckOrder["player-two"]).toEqual([...rest, selected.instanceId]);
  expect(g.playerTwo.zone(selected)).toBe("deck");
  expect(g.state.pendingChoices[0]?.playerId).toBe("player-two");
  sendTwo(g);
  expect(g.state.cards[selected.instanceId].zone).toBe("deck");
  expect(
    Object.values(g.state.cards).filter((c) => c.controller === "player-two" && c.zone === "clash"),
  ).toHaveLength(2);
  expect(g.playerOne.at(revelation, "oblivion")).toBeDefined();
});
it("can decline the hand move and must still send the excess", () => {
  const g = fixture();
  start(g);
  choose(g, "Done");
  sendTwo(g);
  expect(g.playerTwo.at(secret, "hand")).toBeDefined();
});
it("equal Clash counts send nothing", () => {
  const g = fixture({ theirs: 2 });
  start(g);
  choose(g, "Done");
  expect(g.state.pendingChoices).toEqual([]);
  expect(
    Object.values(g.state.cards).filter((c) => c.controller === "player-two" && c.zone === "clash"),
  ).toHaveLength(2);
});
it("fewer opponent Clash cards send nothing under Appendix B", () => {
  const g = fixture({ theirs: 1, mine: 3 });
  start(g);
  choose(g, "Done");
  expect(g.state.pendingChoices).toEqual([]);
  expect(
    Object.values(g.state.cards).filter((c) => c.controller === "player-two" && c.zone === "clash"),
  ).toHaveLength(1);
});
it("zero friendly Clash cards require sending every opposing Clash", () => {
  const g = fixture({ mine: 0, theirs: 2 });
  start(g);
  choose(g, "Done");
  sendTwo(g);
  expect(
    Object.values(g.state.cards).filter((c) => c.controller === "player-two" && c.zone === "clash"),
  ).toEqual([]);
});
it("the mandatory removal choice cannot end early", () => {
  const g = fixture();
  start(g);
  choose(g, "Done");
  choose(g, "Foe 0");
  const choice = g.state.pendingChoices[0];
  expect(choice?.kind === "modal" && choice.options.some((o) => o.label === "Done")).toBe(false);
});
it("open Portal permits drawing one after the earlier instructions", () => {
  const g = fixture({ portal: true, theirs: 0, mine: 0 });
  start(g);
  choose(g, "Done");
  choose(g, "Draw one card");
  expect(g.state.deckOrder["player-one"]).toHaveLength(1);
  expect(g.playerOne.instances(blue).filter((c) => c.zone === "hand")).toHaveLength(1);
});
it("open Portal permits moving the chosen hand card into resources engaged", () => {
  const g = fixture({ portal: true, theirs: 0, mine: 0 });
  start(g);
  choose(g, "Done");
  choose(g, "Put a card into resources engaged");
  choose(g, "Own Card");
  expect(g.playerOne.at(own, "resource").ready).toBe(false);
  expect(g.state.deckOrder["player-one"]).toHaveLength(2);
});
it("open Portal permits declining both options", () => {
  const g = fixture({ portal: true, theirs: 0, mine: 0 });
  start(g);
  choose(g, "Done");
  choose(g, "Decline");
  expect(g.playerOne.at(own, "hand")).toBeDefined();
  expect(g.state.deckOrder["player-one"]).toHaveLength(2);
});
it("move protection prevents forced sending", () => {
  const g = fixture({ shield: true });
  start(g);
  choose(g, "Done");
  expect(g.state.pendingChoices).toEqual([]);
  expect(
    Object.values(g.state.cards).filter((c) => c.controller === "player-two" && c.zone === "clash"),
  ).toHaveLength(5);
});
it("negation stops every printed instruction", () => {
  const g = fixture({ responder: true, portal: true });
  g.run({
    type: "playCard",
    playerId: "player-one",
    cardId: g.playerOne.at(revelation, "hand").instanceId,
    targetId: "player-two",
  });
  g.playerTwo.respond(negate);
  settle(g);
  expect(g.state.pendingChoices).toEqual([]);
  expect(g.state.moveLog.some((e) => e.type === "effect.lookAtHand")).toBe(false);
});
it("saved hand selection resumes without repeating the private inspection", () => {
  const g = fixture();
  start(g);
  const copy = Spec.fromState(structuredClone(g.state));
  choose(copy, "Done");
  sendTwo(copy);
  expect(copy.state.moveLog.filter((e) => e.type === "effect.lookAtHand")).toHaveLength(1);
  expect(g.state.pendingChoices[0]?.playerId).toBe("player-one");
});
it("invalid player target fails before resource payment", () => {
  const g = fixture();
  const before = structuredClone(g.state);
  const error = g.fail({
    type: "playCard",
    playerId: "player-one",
    cardId: g.playerOne.at(revelation, "hand").instanceId,
    targetId: "player-one",
  });
  expect(error).toBeTruthy();
  expect(g.state).toEqual(before);
});
it("insufficient resources fail before inspection", () => {
  const g = fixture({ resources: 5 });
  const before = structuredClone(g.state);
  const error = g.fail({
    type: "playCard",
    playerId: "player-one",
    cardId: g.playerOne.at(revelation, "hand").instanceId,
    targetId: "player-two",
  });
  expect(error).toBeTruthy();
  expect(g.state).toEqual(before);
});

it("works for player two and makes player one choose their own removals", () => {
  const foe = { ...body, id: "shock-reversed-foe", name: "Reversed Foe" };
  const g = Spec.fromFixture({
    turnNumber: 3,
    activePlayer: "player-two",
    definitions: [hero, blue, secret, body, foe],
    playerOne: { contender: hero, hand: [secret], clash: [foe, foe], deck: [blue, blue] },
    playerTwo: {
      contender: hero,
      hand: [revelation],
      clash: [body],
      resource: Array.from({ length: 6 }, () => blue),
      deck: [blue, blue],
    },
  });
  start(g, "player-two");
  choose(g, "Done", "player-two");
  choose(g, "Reversed Foe", "player-one");
  expect(
    Object.values(g.state.cards).filter((c) => c.controller === "player-one" && c.zone === "clash"),
  ).toHaveLength(1);
  expect(g.playerTwo.at(revelation, "oblivion")).toBeDefined();
});
it("empty hand excludes the Portal resource option", () => {
  const g = fixture({ portal: true, ownHand: false, theirs: 0, mine: 0 });
  start(g);
  choose(g, "Done");
  const choice = g.state.pendingChoices[0];
  expect(choice?.kind === "modal" && choice.options.map((o) => o.label)).toEqual([
    "Draw one card",
    "Decline",
  ]);
  choose(g, "Decline");
});
it("Bound conflict excludes the Portal resource option", () => {
  const bound = { ...body, keywords: ["bound"] as const };
  const g = Spec.fromFixture({
    turnNumber: 3,
    portalOpen: true,
    definitions: [blue, bound, hero],
    playerOne: {
      contender: hero,
      hand: [revelation, bound],
      resource: [bound, ...Array.from({ length: 6 }, () => blue)],
      deck: [blue, blue],
    },
    playerTwo: { contender: hero, deck: [blue, blue] },
  });
  start(g);
  const choice = g.state.pendingChoices[0];
  expect(choice?.kind === "modal" && choice.options.map((o) => o.label)).toEqual([
    "Draw one card",
    "Decline",
  ]);
  choose(g, "Decline");
  expect(g.playerOne.at(bound, "hand")).toBeDefined();
});
it("Clash counts are read after earlier response effects resolve", () => {
  const clear: AcActionCard = {
    ...negate,
    id: "shock-clear",
    name: "Clear",
    effects: [
      {
        type: "sendToOblivion",
        target: { type: "card", controller: "opponent", cardTypes: ["clash"], zones: ["clash"] },
      },
    ],
  };
  const foe = { ...body, id: "shock-clear-foe", name: "Clear Foe" };
  const g = Spec.fromFixture({
    turnNumber: 3,
    definitions: [blue, hero, body, foe, clear],
    playerOne: {
      contender: hero,
      hand: [revelation],
      clash: [body],
      resource: Array.from({ length: 6 }, () => blue),
      deck: [blue, blue],
    },
    playerTwo: { contender: hero, hand: [clear], clash: [foe], deck: [blue, blue] },
  });
  g.run({
    type: "playCard",
    playerId: "player-one",
    cardId: g.playerOne.at(revelation, "hand").instanceId,
    targetId: "player-two",
  });
  g.playerTwo.respond(clear);
  settle(g);
  choose(g, "Clear Foe", "player-two");
  expect(g.playerOne.at(body, "oblivion")).toBeDefined();
  expect(g.playerTwo.at(foe, "oblivion")).toBeDefined();
});
it("sending Clash cards does not fire their Defeat effect", () => {
  const foe: AcClashCard = {
    ...body,
    id: "shock-defeat-foe",
    name: "Defeat Foe",
    abilities: [
      {
        kind: "triggered",
        text: "Defeat gain ten",
        trigger: { event: "defeated" },
        effects: [{ type: "gainHealth", controller: "friendly", amount: 10 }],
      },
    ],
  };
  const g = Spec.fromFixture({
    turnNumber: 3,
    definitions: [blue, hero, foe],
    playerOne: {
      contender: hero,
      hand: [revelation],
      resource: Array.from({ length: 6 }, () => blue),
      deck: [blue, blue],
    },
    playerTwo: { contender: hero, health: 10, clash: [foe], deck: [blue, blue] },
  });
  start(g);
  choose(g, "Defeat Foe");
  expect(g.playerTwo.health()).toBe(10);
  expect(g.playerTwo.at(foe, "oblivion")).toBeDefined();
});
