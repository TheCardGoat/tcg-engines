import { expect, it } from "vite-plus/test";
import { getCard } from "@tcg/alpha-clash-cards";
import type {
  AcActionCard,
  AcAccessoryCard,
  AcClashCard,
  AcContenderCard,
} from "@tcg/alpha-clash-types";
import { Spec } from "../../testing/index.ts";
const slip = getCard("ac-ac5-116");
const blue: AcActionCard = {
  id: "slip-blue",
  name: "Blue",
  cardType: "action",
  subtype: "basic",
  colors: ["blue"],
  cost: { total: 0 },
  effects: [],
};
const red: AcActionCard = { ...blue, id: "slip-red", name: "Red", colors: ["red"] };
const green: AcActionCard = { ...blue, id: "slip-green", name: "Green", colors: ["green"] };
const hero: AcContenderCard = {
  id: "slip-hero",
  name: "Hero",
  cardType: "contender",
  colors: [],
  health: 30,
  attack: 0,
  defense: 0,
};
const attacker: AcClashCard = {
  id: "slip-attacker",
  name: "Attacker",
  cardType: "clash",
  colors: [],
  cost: { total: 0 },
  attack: 1,
  defense: 8,
};
const spare: AcClashCard = { ...attacker, id: "slip-spare", name: "Spare" };
const host: AcClashCard = {
  ...attacker,
  id: "slip-host",
  name: "Host",
  cost: { total: 2 },
  colors: ["blue"],
  affiliation: "discarded",
  keywords: ["ambush"],
  counterTags: ["counter-attack"],
  ambushCost: { default: { total: 0 } },
};
const weapon: AcAccessoryCard = {
  id: "slip-weapon",
  name: "Weapon",
  cardType: "accessory",
  subtype: "weapon",
  colors: [],
  cost: { total: 0 },
  attachCost: {},
};
const chosen = { type: "card", cardTypes: ["clash"], zones: ["clash"], chosen: true } as const;
const bounce: AcActionCard = {
  ...blue,
  id: "slip-bounce",
  name: "Bounce",
  subtype: "quick",
  counterTags: ["counter-play"],
  effects: [{ type: "returnToHand", target: chosen }],
};
const reenter: AcActionCard = {
  ...bounce,
  id: "slip-reenter",
  name: "Reenter",
  effects: [
    { type: "returnToHand", target: chosen },
    {
      type: "tutor",
      controller: "any",
      target: { type: "card", cardTypes: ["clash"], zones: ["hand"], exactNames: ["Host"] },
      destination: "clash",
    },
  ],
};
const steal: AcActionCard = {
  ...bounce,
  id: "slip-steal",
  name: "Steal",
  effects: [{ type: "takeControl", target: chosen }],
};
const negate: AcActionCard = {
  ...bounce,
  id: "slip-negate",
  name: "Negate",
  effects: [{ type: "negate" }],
};
const suppress: AcActionCard = {
  ...bounce,
  id: "slip-suppress",
  name: "Suppress",
  effects: [{ type: "suppressAbilities", target: chosen }],
};
const guard: AcAccessoryCard = {
  id: "slip-guard",
  name: "Guard",
  cardType: "accessory",
  subtype: "relic",
  colors: [],
  cost: { total: 0 },
  abilities: [
    {
      kind: "static",
      text: "Clashes can't move to the Accessory Zone.",
      moveGuard: {
        target: { type: "card", cardTypes: ["clash"], zones: ["clash"] },
        destinations: ["accessory"],
      },
    },
  ],
};
const watcher: AcAccessoryCard = {
  ...guard,
  id: "slip-watcher",
  name: "Watcher",
  abilities: [
    {
      kind: "triggered",
      text: "When you set a card, draw.",
      trigger: { event: "cardSet" },
      effects: [{ type: "draw", controller: "friendly", amount: 1 }],
    },
  ],
};
function fixture(
  actual = host,
  ready = true,
  protectedMove = false,
  activePlayer: "player-one" | "player-two" = "player-one",
) {
  return Spec.fromFixture({
    turnNumber: activePlayer === "player-one" ? 3 : 2,
    activePlayer,
    definitions: [
      blue,
      red,
      green,
      hero,
      attacker,
      spare,
      actual,
      weapon,
      bounce,
      reenter,
      steal,
      negate,
      suppress,
      guard,
      watcher,
    ],
    playerOne: {
      contender: hero,
      clash: [attacker, spare],
      hand: [blue, bounce, reenter, steal, negate, suppress],
      deck: [blue, blue],
    },
    playerTwo: {
      contender: hero,
      clash: [{ card: actual, ready }],
      hand: [slip],
      accessory: [weapon, watcher, ...(protectedMove ? [guard] : [])],
      resource: [blue, { card: red, ready: false }, { card: green, ready: false }],
      deck: [blue, blue],
    },
  });
}
function settle(g: Spec) {
  while (g.state.responseWindow && !g.state.pendingChoices.length)
    g.asPlayer(g.state.responseWindow.openFor).passRound();
}
function start(g: Spec, target = host, attackHost = false) {
  g.playerOne.attack(
    attacker,
    attackHost ? g.playerTwo.at(target, "clash") : g.playerTwo.contender(),
  );
  g.playerTwo.respond(slip, g.playerTwo.at(target, "clash"));
  settle(g);
}
function answer(g: Spec, yes = true) {
  const c = g.state.pendingChoices[0];
  if (c.kind !== "option") throw new Error("Expected optional move");
  g.run({
    type: "resolveChoice",
    playerId: c.playerId,
    choiceId: c.id,
    optionId: yes ? "yes" : "no",
  });
  settle(g);
}
function choose(g: Spec, label: string) {
  const c = g.state.pendingChoices[0];
  if (c.kind !== "modal") throw new Error("Expected resource selection");
  const option = c.options.find((o) => o.label === label);
  if (!option) throw new Error(`Missing ${label}`);
  g.run({ type: "resolveChoice", playerId: c.playerId, choiceId: c.id, optionId: option.id });
  settle(g);
}
function ready(g: Spec) {
  return Object.values(g.state.cards).filter(
    (c) => c.controller === "player-two" && c.zone === "resource" && c.ready,
  ).length;
}
it("uses the printed one-blue Quick Counter - Attack", () => {
  expect(slip).toMatchObject({
    cardType: "action",
    subtype: "quick",
    cost: { total: 1, pips: { blue: 1 } },
    counterTags: ["counter-attack"],
  });
  expect(slip.text).toContain("initial resource cost of two or less");
});
it("moves the chosen Clash face down and readies two selected resources", () => {
  const g = fixture();
  start(g);
  expect(g.state.pendingChoices[0].kind).toBe("option");
  expect(ready(g)).toBe(0);
  answer(g);
  expect(g.playerTwo.at(host, "accessory")).toMatchObject({
    faceDown: true,
    ready: true,
    setOnTurn: 3,
  });
  choose(g, "Red");
  choose(g, "Green");
  expect(g.playerTwo.at(red, "resource").ready).toBe(true);
  expect(g.playerTwo.at(green, "resource").ready).toBe(true);
  expect(g.playerTwo.at(blue, "resource").ready).toBe(false);
  expect(g.playerTwo.at(slip, "oblivion")).toBeDefined();
  expect(g.state.moveLog.some((e) => e.type === "effect.putClashFaceDown")).toBe(true);
});
it("declines the move without readying resources or leaving permission", () => {
  const g = fixture();
  start(g);
  answer(g, false);
  expect(g.playerTwo.at(host, "clash")).toBeDefined();
  expect(g.state.pendingChoices).toHaveLength(0);
  expect(ready(g)).toBe(0);
  expect(g.playerTwo.at(slip, "oblivion")).toBeDefined();
});
it.each([0, 1, 2])("can ready %s resources, including the blue spent on this Action", (count) => {
  const g = fixture();
  start(g);
  answer(g);
  if (count >= 1) choose(g, "Blue");
  if (count === 2) choose(g, "Red");
  else choose(g, "Done");
  expect(ready(g)).toBe(count);
});
it("preserves an engaged permanent's status, counters, and object identity", () => {
  const g = fixture(host, false);
  const c = g.playerTwo.at(host, "clash");
  c.counters.bounty = 2;
  const version = c.objectVersion ?? 0;
  start(g);
  answer(g);
  choose(g, "Done");
  expect(g.playerTwo.at(host, "accessory")).toMatchObject({
    ready: false,
    counters: { bounty: 2 },
  });
  expect(g.playerTwo.at(host, "accessory").objectVersion ?? 0).toBe(version);
});
it("does not trigger setting or draw from the deck", () => {
  const g = fixture();
  start(g);
  answer(g);
  choose(g, "Done");
  expect(g.state.deckOrder["player-two"]).toHaveLength(2);
});
it("returns attached Weapons to their owner's Accessory Zone", () => {
  const g = fixture(host, true, false, "player-two");
  g.playerTwo.attach(weapon, host);
  g.playerTwo.endTurn();
  g.playerOne.turn("skip");
  start(g);
  answer(g);
  choose(g, "Done");
  expect(g.playerTwo.at(weapon, "accessory").attachedTo).toBeUndefined();
  expect(g.playerTwo.at(host, "accessory").faceDown).toBe(true);
});
it.each(["missing", "wrong-affiliation", "no-ambush", "too-costly", "opponent"])(
  "rejects %s before paying",
  (problem) => {
    const actual: AcClashCard =
      problem === "wrong-affiliation"
        ? { ...host, affiliation: "alpha" }
        : problem === "no-ambush"
          ? { ...host, keywords: [] }
          : problem === "too-costly"
            ? { ...host, cost: { total: 3 } }
            : host;
    const g = fixture(actual);
    g.playerOne.attack(attacker, g.playerTwo.contender());
    const before = structuredClone(g.state);
    g.fail({
      type: "respond",
      playerId: "player-two",
      cardId: g.playerTwo.at(slip, "hand").instanceId,
      targetId:
        problem === "missing"
          ? undefined
          : problem === "opponent"
            ? g.playerOne.at(attacker, "clash").instanceId
            : g.playerTwo.at(actual, "clash").instanceId,
    });
    expect(g.state).toEqual(before);
  },
);
it("rejects Counter - Play without mutation", () => {
  const g = fixture();
  g.playerOne.play(blue);
  const before = structuredClone(g.state);
  g.fail({
    type: "respond",
    playerId: "player-two",
    cardId: g.playerTwo.at(slip, "hand").instanceId,
    targetId: g.playerTwo.at(host, "clash").instanceId,
  });
  expect(g.state).toEqual(before);
});
it.each(["gone", "new-object", "stolen", "negated", "suppressed"] as const)(
  "does not move or ready resources after %s",
  (change) => {
    const g = fixture();
    g.playerOne.attack(attacker, g.playerTwo.contender());
    g.playerTwo.respond(slip, g.playerTwo.at(host, "clash"));
    g.playerOne.respond(
      { gone: bounce, "new-object": reenter, stolen: steal, negated: negate, suppressed: suppress }[
        change
      ],
      g.playerTwo.at(host, "clash"),
    );
    settle(g);
    if (g.state.pendingChoices.length) answer(g);
    expect(ready(g)).toBe(0);
    expect(g.state.pendingChoices).toHaveLength(0);
    expect(g.playerTwo.at(slip, "oblivion")).toBeDefined();
  },
);
it("does not offer readiness when the movement is forbidden", () => {
  const g = fixture(host, true, true);
  start(g);
  answer(g);
  expect(g.playerTwo.at(host, "clash")).toBeDefined();
  expect(ready(g)).toBe(0);
  expect(g.state.pendingChoices).toHaveLength(0);
});
it("rejects wrong actors and resource choices outside the declared maximum", () => {
  const g = fixture();
  start(g);
  const c = g.state.pendingChoices[0];
  const before = structuredClone(g.state);
  g.fail({ type: "resolveChoice", playerId: "player-one", choiceId: c.id, optionId: "yes" });
  expect(g.state).toEqual(before);
  answer(g);
  choose(g, "Red");
  const next = g.state.pendingChoices[0];
  const middle = structuredClone(g.state);
  g.fail({ type: "resolveChoice", playerId: "player-two", choiceId: next.id, optionId: "unknown" });
  expect(g.state).toEqual(middle);
  choose(g, "Green");
  expect(g.state.pendingChoices).toHaveLength(0);
});
it.each(["optional", "selection", "one-selected"] as const)(
  "preserves the saved %s state",
  (step) => {
    const g = fixture();
    start(g);
    if (step !== "optional") answer(g);
    if (step === "one-selected") choose(g, "Red");
    const saved = Spec.fromState(structuredClone(g.state));
    if (step === "optional") answer(saved);
    if (step !== "one-selected") choose(saved, "Red");
    choose(saved, "Green");
    expect(ready(saved)).toBe(2);
    expect(saved.playerTwo.at(host, "accessory").faceDown).toBe(true);
    expect(saved.playerTwo.at(slip, "oblivion")).toBeDefined();
  },
);
it("removes the attacked Clash before damage while its readiness choice completes", () => {
  const g = fixture(host, false);
  start(g, host, true);
  answer(g);
  choose(g, "Red");
  choose(g, "Green");
  expect(g.playerTwo.at(host, "accessory").faceDown).toBe(true);
  expect(g.state.clash).toBeNull();
  expect(g.playerTwo.health()).toBe(30);
});
it("cannot activate the returned Ambush card on the same turn", () => {
  const g = fixture();
  start(g);
  answer(g);
  choose(g, "Done");
  const c = g.playerTwo.at(host, "accessory");
  g.clashToDamage();
  g.playerOne.attack(spare, g.playerTwo.contender());
  const before = structuredClone(g.state);
  g.fail({ type: "respond", playerId: "player-two", cardId: c.instanceId });
  expect(g.state).toEqual(before);
});

it("can activate the returned Ambush card on a later turn", () => {
  const g = fixture();
  start(g);
  answer(g);
  choose(g, "Done");
  g.clashToDamage();
  g.playerOne.endTurn();
  g.playerTwo.turn("skip");
  g.playerTwo.endTurn();
  g.playerOne.turn("skip");
  g.playerOne.attack(attacker, g.playerTwo.contender());
  g.playerTwo.respond(g.playerTwo.at(host, "accessory"));
  settle(g);
  expect(g.playerTwo.at(host, "clash")).toMatchObject({ faceDown: false, ready: true });
});
it("keeps a stolen Clash in its controller's Accessory Zone", () => {
  const g = fixture();
  const state = structuredClone(g.state);
  const target = g.playerTwo.at(host, "clash");
  state.cards[target.instanceId] = { ...state.cards[target.instanceId], owner: "player-one" };
  const saved = Spec.fromState(state);
  start(saved);
  answer(saved);
  choose(saved, "Done");
  expect(saved.playerTwo.at(host, "accessory")).toMatchObject({
    owner: "player-one",
    controller: "player-two",
    faceDown: true,
  });
});
it("rejects an unaffordable response before changing the target", () => {
  const g = fixture();
  g.playerOne.attack(attacker, g.playerTwo.contender());
  const state = structuredClone(g.state);
  state.cards[g.playerTwo.at(blue, "resource").instanceId].ready = false;
  const saved = Spec.fromState(state);
  const before = structuredClone(saved.state);
  saved.fail({
    type: "respond",
    playerId: "player-two",
    cardId: saved.playerTwo.at(slip, "hand").instanceId,
    targetId: saved.playerTwo.at(host, "clash").instanceId,
  });
  expect(saved.state).toEqual(before);
});
it.each([0, 1, 2])("accepts an eligible Clash with initial cost %s", (cost) => {
  const actual: AcClashCard = { ...host, cost: { total: cost } };
  const g = fixture(actual);
  start(g, actual);
  answer(g);
  choose(g, "Done");
  expect(g.playerTwo.at(actual, "accessory").faceDown).toBe(true);
});
