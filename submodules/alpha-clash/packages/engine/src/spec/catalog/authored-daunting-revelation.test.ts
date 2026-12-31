import { expect, it } from "vite-plus/test";
import { getCard } from "@tcg/alpha-clash-cards";
import type {
  AcActionCard,
  AcClashCard,
  AcContenderCard,
  AcCardDefinition,
  AcAbility,
} from "@tcg/alpha-clash-types";
import { Spec } from "../../testing/index.ts";
const daunting = getCard("ac-ac3-028");
const hero: AcContenderCard = {
  id: "daunting-hero",
  name: "Hero",
  cardType: "contender",
  colors: [],
  health: 30,
  attack: 0,
  defense: 0,
};
const basic: AcActionCard = {
  id: "daunting-basic",
  name: "Basic",
  cardType: "action",
  subtype: "basic",
  colors: ["black"],
  cost: { total: 0 },
  effects: [],
};
const discarded: AcClashCard = {
  id: "daunting-discarded",
  name: "Discarded One",
  cardType: "clash",
  colors: [],
  affiliation: "discarded",
  cost: { total: 2 },
  attack: 2,
  defense: 20,
};
const second: AcClashCard = {
  ...discarded,
  id: "daunting-second",
  name: "Discarded Two",
  cost: { total: 3 },
};
const harbinger: AcClashCard = {
  ...discarded,
  id: "daunting-harbinger",
  name: "Harbinger",
  affiliation: "harbinger",
  cost: { total: 3 },
};
const expensive: AcClashCard = {
  ...discarded,
  id: "daunting-expensive",
  name: "Expensive",
  cost: { total: 4 },
};
const other: AcClashCard = {
  ...discarded,
  id: "daunting-other",
  name: "Other",
  affiliation: "alpha-hunter",
};
const fillers: AcActionCard[] = Array.from({ length: 4 }, (_, i) => ({
  ...basic,
  id: `daunting-filler-${i}`,
  name: `Filler ${i}`,
}));
const negate: AcActionCard = {
  ...basic,
  id: "daunting-negate",
  name: "Negate",
  subtype: "quick",
  counterTags: ["counter-play"],
  effects: [{ type: "negate" }],
};
const portal: AcActionCard = {
  ...negate,
  id: "daunting-portal",
  name: "Portal",
  effects: [{ type: "activatePortal" }],
};
function game(
  open = false,
  deck: readonly AcCardDefinition[] = [
    discarded,
    harbinger,
    second,
    fillers[0],
    fillers[1],
    fillers[2],
  ],
  resources = 4,
) {
  return Spec.fromFixture({
    turnNumber: 2,
    portalOpen: open,
    definitions: [
      hero,
      basic,
      discarded,
      second,
      harbinger,
      expensive,
      other,
      negate,
      portal,
      ...fillers,
      ...deck,
    ],
    playerOne: { contender: hero, hand: [basic, negate, portal], deck: [discarded, harbinger] },
    playerTwo: {
      contender: hero,
      health: 20,
      hand: [daunting],
      deck,
      resource: Array.from({ length: resources }, () => basic),
    },
  });
}
function settle(g: Spec) {
  while (g.state.responseWindow && !g.state.pendingChoices.length)
    g.asPlayer(g.state.responseWindow.openFor).passRound();
}
function start(g: Spec) {
  g.playerOne.play(basic);
  g.playerTwo.respond(daunting);
  settle(g);
}
function choose(g: Spec, label: string) {
  const c = g.state.pendingChoices[0];
  if (c?.kind !== "modal") throw new Error("Missing modal");
  const o = c.options.find((o) => o.label === label);
  if (!o) throw new Error(`Missing ${label}`);
  g.run({ type: "resolveChoice", playerId: c.playerId, choiceId: c.id, optionId: o.id });
}
function options(g: Spec) {
  const c = g.state.pendingChoices[0];
  if (c?.kind !== "modal") throw new Error("Missing modal");
  return c.options.map((o) => o.label);
}
function finishOrder(g: Spec) {
  while (g.state.pendingChoices.length) {
    const c = g.state.pendingChoices[0];
    if (c.kind !== "modal") throw new Error("Unexpected choice");
    g.run({
      type: "resolveChoice",
      playerId: c.playerId,
      choiceId: c.id,
      optionId: c.options[0].id,
    });
  }
  settle(g);
}
function deckIds(g: Spec) {
  return g.state.deckOrder["player-two"].map((id) => g.state.cards[id].definitionId);
}

it.each([false, true])(
  "Daunting selects both affiliations and enters ready only with Portal open=%s",
  (open) => {
    const g = game(open);
    start(g);
    expect(g.state.moveLog.filter((e) => e.type === "effect.reveal")).toHaveLength(5);
    choose(g, `Harbinger: ${harbinger.name}`);
    expect(g.playerTwo.at(harbinger, "deck")).toBeDefined();
    expect(options(g)).not.toContain(`Harbinger: ${harbinger.name}`);
    choose(g, `Discarded: ${second.name}`);
    for (const card of [harbinger, second])
      expect(g.playerTwo.at(card, "clash")).toMatchObject({
        ready: open,
        faceDown: false,
        enteredPlayOnTurn: g.state.turnNumber,
      });
    choose(g, `${fillers[1].name}: bottom of deck`);
    choose(g, `${discarded.name}: bottom of deck`);
    choose(g, `${fillers[0].name}: bottom of deck`);
    settle(g);
    expect(deckIds(g)).toEqual([fillers[2].id, fillers[1].id, discarded.id, fillers[0].id]);
    expect(g.state.moveLog.filter((e) => e.type === "effect.reveal")).toHaveLength(5);
    expect(g.state.moveLog.filter((e) => e.type === "effect.put")).toHaveLength(2);
    expect(g.state.deckOrder["player-one"].map((id) => g.state.cards[id].definitionId)).toEqual([
      discarded.id,
      harbinger.id,
    ]);
  },
);
it("Each affiliation pick is independent and at most one card from each may be chosen", () => {
  const g = game();
  start(g);
  choose(g, `Discarded: ${discarded.name}`);
  expect(options(g)).toEqual([`Harbinger: ${harbinger.name}`, "Take no Harbinger card"]);
  choose(g, "Take no Harbinger card");
  finishOrder(g);
  expect(g.playerTwo.at(discarded, "clash")).toBeDefined();
  expect(g.playerTwo.at(second, "deck")).toBeDefined();
  expect(g.playerTwo.at(harbinger, "deck")).toBeDefined();
});
it("Declining the Discarded pick still permits taking the Harbinger", () => {
  const g = game();
  start(g);
  choose(g, "Take no Discarded card");
  choose(g, `Harbinger: ${harbinger.name}`);
  finishOrder(g);
  expect(g.playerTwo.at(harbinger, "clash")).toBeDefined();
  expect(g.playerTwo.at(discarded, "deck")).toBeDefined();
  expect(g.playerTwo.at(second, "deck")).toBeDefined();
});
it("Declining both picks moves the whole revealed window to the ordered bottom", () => {
  const g = game();
  start(g);
  choose(g, "Take no Harbinger card");
  choose(g, "Take no Discarded card");
  for (const card of [fillers[1], second, harbinger, fillers[0], discarded])
    choose(g, `${card.name}: bottom of deck`);
  settle(g);
  expect(deckIds(g)).toEqual([
    fillers[2].id,
    fillers[1].id,
    second.id,
    harbinger.id,
    fillers[0].id,
    discarded.id,
  ]);
  expect(
    Object.values(g.state.cards).filter((c) => c.zone === "clash" && c.controller === "player-two"),
  ).toHaveLength(0);
});
it("Expensive, other-affiliation and below-window Clash cards are excluded", () => {
  const g = game(false, [expensive, other, fillers[0], fillers[1], fillers[2], discarded]);
  start(g);
  expect(options(g).every((label) => label.endsWith("bottom of deck"))).toBe(true);
  finishOrder(g);
  expect(deckIds(g)[0]).toBe(discarded.id);
  expect(g.state.moveLog.filter((e) => e.type === "effect.put")).toHaveLength(0);
});
it("A qualifying card that cannot be put into play is not offered", () => {
  const blocked: AcClashCard = { ...discarded, cannotPutIntoPlay: true };
  const g = game(false, [blocked, harbinger, fillers[0]]);
  start(g);
  expect(options(g)).toEqual([`Harbinger: ${harbinger.name}`, "Take no Harbinger card"]);
  choose(g, `Harbinger: ${harbinger.name}`);
  finishOrder(g);
  expect(g.playerTwo.at(discarded, "deck")).toBeDefined();
  expect(g.playerTwo.at(harbinger, "clash")).toBeDefined();
});
it.each([0, 1, 2])(
  "A deck with %i cards reveals only what remains and does not cause a draw loss",
  (count) => {
    const g = game(false, [discarded, harbinger].slice(0, count));
    start(g);
    if (count) choose(g, "Take no Discarded card");
    if (count === 2) choose(g, "Take no Harbinger card");
    finishOrder(g);
    expect(g.state.moveLog.filter((e) => e.type === "effect.reveal")).toHaveLength(count);
    expect(g.state.phase.name).not.toBe("complete");
    expect(deckIds(g)).toHaveLength(count);
  },
);
it("Both selected cards are in play before either Enter observer is collected", () => {
  const ability: AcAbility = {
    kind: "triggered",
    text: "When any friendly Clash enters, gain one health.",
    trigger: { event: "enterPlay" },
    observer: { controller: "friendly", cardTypes: ["clash"] },
    effects: [{ type: "gainHealth", controller: "friendly", amount: 1 }],
  };
  const d: AcClashCard = { ...discarded, abilities: [ability] };
  const h: AcClashCard = { ...harbinger, abilities: [ability] };
  const g = game(true, [d, h, ...fillers]);
  start(g);
  choose(g, `Discarded: ${discarded.name}`);
  choose(g, `Harbinger: ${harbinger.name}`);
  finishOrder(g);
  expect(g.playerTwo.health()).toBe(24);
});
it.each(["exclude-self", "opponent", "wrong-zone"])(
  "Enter observers preserve their %s filter for simultaneous entry",
  (mode) => {
    const ability: AcAbility = {
      kind: "triggered",
      text: "Observe entry and gain one health.",
      trigger: { event: "enterPlay", fromZone: mode === "wrong-zone" ? "hand" : "deck" },
      observer: {
        controller: mode === "opponent" ? "opponent" : "friendly",
        cardTypes: ["clash"],
        excludeSelf: mode === "exclude-self",
      },
      effects: [{ type: "gainHealth", controller: "friendly", amount: 1 }],
    };
    const d: AcClashCard = { ...discarded, abilities: [ability] };
    const h: AcClashCard = { ...harbinger, abilities: [ability] };
    const g = game(true, [d, h, ...fillers]);
    start(g);
    choose(g, `Discarded: ${discarded.name}`);
    choose(g, `Harbinger: ${harbinger.name}`);
    finishOrder(g);
    expect(g.playerTwo.health()).toBe(mode === "exclude-self" ? 22 : 20);
  },
);
it("Enter triggers resolve only after the selected cards and bottom ordering are complete", () => {
  const d: AcClashCard = {
    ...discarded,
    abilities: [
      {
        kind: "triggered",
        text: "Enter: draw one.",
        trigger: { event: "enterPlay" },
        effects: [{ type: "draw", controller: "friendly", amount: 1 }],
      },
    ],
  };
  const g = game(false, [d, harbinger, fillers[0], fillers[1], fillers[2], fillers[3]]);
  start(g);
  choose(g, `Discarded: ${discarded.name}`);
  choose(g, `Harbinger: ${harbinger.name}`);
  expect(g.playerTwo.handCount()).toBe(0);
  finishOrder(g);
  expect(g.playerTwo.at(fillers[3], "hand")).toBeDefined();
  expect(g.playerTwo.handCount()).toBe(1);
});
it("A saved intermediate group pick and ordered remainder retain both picks and ownership", () => {
  const g = game(true);
  start(g);
  choose(g, `Discarded: ${second.name}`);
  const copy = Spec.fromState(structuredClone(g.state));
  choose(copy, `Harbinger: ${harbinger.name}`);
  const ordered = Spec.fromState(structuredClone(copy.state));
  finishOrder(ordered);
  expect(ordered.playerTwo.at(second, "clash").ready).toBe(true);
  expect(ordered.playerTwo.at(harbinger, "clash").ready).toBe(true);
  expect(g.playerTwo.at(second, "deck")).toBeDefined();
  expect(g.playerTwo.at(harbinger, "deck")).toBeDefined();
});
it("Wrong-player and invalid group answers reject without moving or revealing again", () => {
  const g = game();
  start(g);
  const c = g.state.pendingChoices[0];
  if (c.kind !== "modal") throw new Error("Missing group choice");
  const before = structuredClone(g.state);
  g.fail({
    type: "resolveChoice",
    playerId: "player-one",
    choiceId: c.id,
    optionId: c.options[0].id,
  });
  expect(g.state).toEqual(before);
  g.fail({
    type: "resolveChoice",
    playerId: "player-two",
    choiceId: c.id,
    optionId: "unrevealed-card",
  });
  expect(g.state).toEqual(before);
});
it.each([false, true])(
  "A later response changes the Portal before Daunting resolves from open=%s",
  (open) => {
    const g = game(open);
    g.playerOne.play(basic);
    g.playerTwo.respond(daunting);
    g.playerOne.respond(portal);
    settle(g);
    choose(g, `Discarded: ${discarded.name}`);
    choose(g, `Harbinger: ${harbinger.name}`);
    finishOrder(g);
    expect(g.playerTwo.at(discarded, "clash").ready).toBe(!open);
    expect(g.playerTwo.at(harbinger, "clash").ready).toBe(!open);
  },
);
it("Negating Daunting Revelation leaves its deck and Clash Zone unchanged", () => {
  const g = game();
  const deck = [...g.state.deckOrder["player-two"]];
  g.playerOne.play(basic);
  g.playerTwo.respond(daunting);
  g.playerOne.respond(negate);
  settle(g);
  expect(g.state.deckOrder["player-two"]).toEqual(deck);
  expect(g.state.moveLog.filter((e) => e.type === "effect.reveal")).toHaveLength(0);
  expect(g.state.pendingChoices).toHaveLength(0);
});
it.each(["cost", "no window"])("Daunting rejects %s without mutation", (invalid) => {
  const g = game(false, undefined, invalid === "cost" ? 3 : 4);
  if (invalid === "cost") g.playerOne.play(basic);
  const before = structuredClone(g.state);
  g.playerTwo.respondFail(daunting);
  expect(g.state).toEqual(before);
});
