import { expect, it } from "vite-plus/test";
import { getCard } from "@tcg/alpha-clash-cards";
import type {
  AcActionCard,
  AcClashCard,
  AcContenderCard,
  AcClashgroundCard,
} from "@tcg/alpha-clash-types";
import { effectiveKeywords } from "../../index.ts";
import { Spec } from "../../testing/index.ts";
const magnate = getCard("ac-tp1-010"),
  breaking = getCard("ac-tp1-011");
const hero: AcContenderCard = {
  id: "promotion-hero",
  name: "Hero",
  cardType: "contender",
  colors: [],
  health: 30,
  attack: 0,
  defense: 0,
};
const green: AcActionCard = {
  id: "promotion-green",
  name: "Green",
  cardType: "action",
  subtype: "basic",
  colors: ["green"],
  cost: { total: 0 },
  effects: [],
};
const red: AcActionCard = { ...green, id: "promotion-red", name: "Red", colors: ["red"] };
const heir: AcClashCard = {
  id: "promotion-heir",
  name: "Magnate, Heir",
  cardType: "clash",
  colors: ["green"],
  cost: { total: 6 },
  attack: 1,
  defense: 10,
  abilities: [
    {
      kind: "triggered",
      text: "Enter: Draw one",
      trigger: { event: "enterPlay" },
      effects: [{ type: "draw", controller: "friendly", amount: 1 }],
    },
  ],
};
const high: AcClashCard = {
  ...heir,
  id: "promotion-high",
  name: "Magnate, High",
  cost: { total: 8 },
  abilities: [],
};
const tooHigh: AcClashCard = {
  ...heir,
  id: "promotion-too-high",
  name: "Magnate, Too High",
  cost: { total: 9 },
  abilities: [],
};
const other: AcClashCard = {
  ...heir,
  id: "promotion-other",
  name: "Other",
  cost: { total: 0 },
  abilities: [],
};
const cheap: AcClashCard = {
  ...heir,
  id: "promotion-cheap",
  name: "Magnate, Cheap",
  cost: { total: 4 },
  abilities: [],
};
const ground: AcClashgroundCard = {
  id: "promotion-ground",
  name: "Ground",
  cardType: "clashground",
  colors: [],
  cost: { total: 0 },
};
function fixture(
  source = magnate,
  ready = true,
  resources = [green, green, green, green],
  hand: readonly AcClashCard[] = [heir, high, tooHigh, other],
  opponentCount = 6,
  entryTurn = 2,
) {
  return Spec.fromFixture({
    turnNumber: 3,
    definitions: [hero, green, red, heir, high, tooHigh, other, cheap, ground],
    playerOne: {
      contender: hero,
      clash: [{ card: source, ready, enteredPlayOnTurn: entryTurn }],
      hand,
      resource: resources,
      deck: [green],
      oblivion: [cheap, heir, other],
    },
    playerTwo: {
      contender: hero,
      resource: Array.from({ length: opponentCount }, () => green),
      oblivion: [cheap],
      deck: [green],
    },
  });
}
function option(g: Spec, id: string) {
  const c = g.state.pendingChoices[0];
  if (!c) throw new Error("Missing promotion choice");
  g.run({ type: "resolveChoice", playerId: c.playerId, choiceId: c.id, optionId: id });
}
function select(g: Spec, name: string) {
  const c = g.state.pendingChoices[0];
  if (!c || c.kind !== "modal") throw new Error("Missing selection");
  const o = c.options.find((o) => o.label === name);
  if (!o) throw new Error(`Missing ${name}`);
  option(g, o.id);
}
function activate(g: Spec, source = magnate, costIndex = 0) {
  g.run({
    type: "activateAbility",
    playerId: "player-one",
    cardId: g.playerOne.at(source, "clash").instanceId,
    abilityIndex: source === magnate ? 1 : 2,
    costIndex,
    targetId: source === breaking ? "player-two" : undefined,
  });
}
it("Magnate engages as its activation cost, puts a cost-six successor into play, then sends itself to Oblivion", () => {
  const g = fixture();
  const source = g.playerOne.at(magnate, "clash");
  activate(g);
  expect(g.state.cards[source.instanceId]?.ready).toBe(false);
  expect(g.zone(source)).toBe("clash");
  const c = g.state.pendingChoices[0];
  if (!c || c.kind !== "modal") throw new Error("Missing successor options");
  expect(c.options.map((o) => o.label)).toEqual([heir.name]);
  select(g, heir.name);
  expect(g.zone(source)).toBe("oblivion");
  expect(g.playerOne.at(heir, "clash").ready).toBe(true);
  expect(g.playerOne.at(heir, "clash").enteredPlayOnTurn).toBe(3);
  expect(g.playerOne.handCount()).toBe(4); // three remaining cards plus the Enter draw
  expect(g.state.cardsPlayedThisTurn["player-one"].clash ?? 0).toBe(0);
});
it("Magnate may pay GGG while already engaged instead of engaging", () => {
  const g = fixture(magnate, false);
  activate(g, magnate, 1);
  select(g, heir.name);
  expect(g.playerOne.at(magnate, "oblivion")).toBeDefined();
  expect(
    Object.values(g.state.cards).filter(
      (c) => c.zone === "resource" && c.controller === "player-one" && c.ready,
    ),
  ).toHaveLength(1);
});
it.each([{ resources: [green, green, red] }, { resources: [green, green] }])(
  "rejects an unpayable GGG cost without mutation: $resources.length resources",
  ({ resources }) => {
    const g = fixture(magnate, false, [...resources]);
    const before = structuredClone(g.state);
    g.fail({
      type: "activateAbility",
      playerId: "player-one",
      cardId: g.playerOne.at(magnate, "clash").instanceId,
      abilityIndex: 1,
      costIndex: 1,
    });
    expect(g.state).toEqual(before);
  },
);
it("rejects engaging an already engaged source without paying resources", () => {
  const g = fixture(magnate, false);
  const before = structuredClone(g.state);
  g.playerOne.activateFail(magnate, 1);
  expect(g.state).toEqual(before);
});
it.each([-1, 2, 0.5])("rejects undeclared cost option %s without mutation", (costIndex) => {
  const g = fixture();
  const before = structuredClone(g.state);
  g.fail({
    type: "activateAbility",
    playerId: "player-one",
    cardId: g.playerOne.at(magnate, "clash").instanceId,
    abilityIndex: 1,
    costIndex,
  });
  expect(g.state).toEqual(before);
});
it.each([magnate, breaking])("%s cannot activate its replacement on its entry turn", (source) => {
  const g = fixture(source, true, undefined, undefined, 6, 3);
  const before = structuredClone(g.state);
  g.fail({
    type: "activateAbility",
    playerId: "player-one",
    cardId: g.playerOne.at(source, "clash").instanceId,
    abilityIndex: source === magnate ? 1 : 2,
    targetId: source === breaking ? "player-two" : undefined,
  });
  expect(g.state).toEqual(before);
});
it("replacement still sends Magnate to Oblivion with no eligible hand card", () => {
  const g = fixture(magnate, true, undefined, [high, tooHigh, other]);
  activate(g);
  expect(g.playerOne.at(magnate, "oblivion")).toBeDefined();
  expect(g.playerOne.handCount()).toBe(3);
});
it("replacement selection and paid resources survive saving", () => {
  const g = fixture(magnate, false);
  activate(g, magnate, 1);
  const saved = Spec.fromState(structuredClone(g.state));
  select(saved, heir.name);
  expect(saved.playerOne.at(magnate, "oblivion")).toBeDefined();
  expect(saved.playerOne.at(heir, "clash")).toBeDefined();
});
it("Breaking Through has an eight-cost ceiling and requires its opposing player target", () => {
  const g = fixture(breaking);
  activate(g, breaking);
  const c = g.state.pendingChoices[0];
  if (!c || c.kind !== "modal") throw new Error("Missing successors");
  expect(c.options.map((o) => o.label)).toEqual([heir.name, high.name]);
  select(g, high.name);
  expect(g.playerOne.at(high, "clash")).toBeDefined();
  expect(g.playerOne.at(breaking, "oblivion")).toBeDefined();
});
it.each([3, 4])(
  "Breaking Through cannot replace itself when its opponent has %i resources against four",
  (count) => {
    const g = fixture(breaking, true, undefined, undefined, count);
    const before = structuredClone(g.state);
    g.fail({
      type: "activateAbility",
      playerId: "player-one",
      cardId: g.playerOne.at(breaking, "clash").instanceId,
      abilityIndex: 2,
      targetId: "player-two",
    });
    expect(g.state).toEqual(before);
  },
);
it.each([undefined, "player-one"])(
  "Breaking Through rejects missing or friendly opponent declarations: %s",
  (targetId) => {
    const g = fixture(breaking);
    const before = structuredClone(g.state);
    g.fail({
      type: "activateAbility",
      playerId: "player-one",
      cardId: g.playerOne.at(breaking, "clash").instanceId,
      abilityIndex: 2,
      targetId,
    });
    expect(g.state).toEqual(before);
  },
);
it("Magnate's attack recovers one matching card at the resource-total ceiling", () => {
  const g = fixture();
  const selected = g.playerOne.at(cheap, "oblivion");
  g.playerOne.attack(magnate, g.playerTwo.contender());
  option(g, "yes");
  const c = g.state.pendingChoices[0];
  if (!c || c.kind !== "modal") throw new Error("Missing recovery");
  expect(c.options.map((o) => o.label)).toEqual([cheap.name]);
  select(g, cheap.name);
  expect(g.state.deckOrder["player-one"][0]).toBe(selected.instanceId);
  expect(g.zone(selected)).toBe("deck");
  expect(g.playerTwo.at(cheap, "oblivion")).toBeDefined();
});
it("Magnate may decline attack recovery", () => {
  const g = fixture();
  g.playerOne.attack(magnate, g.playerTwo.contender());
  option(g, "no");
  expect(g.playerOne.at(cheap, "oblivion")).toBeDefined();
});
it("Breaking Through recovers a chosen Magnate without a resource-cost ceiling after Contender damage", () => {
  const g = fixture(breaking);
  const selected = g.playerOne.at(heir, "oblivion");
  g.playerOne.attack(breaking, g.playerTwo.contender());
  g.clashToDamage();
  option(g, "yes");
  const c = g.state.pendingChoices[0];
  if (!c || c.kind !== "target") throw new Error("Missing target");
  expect(c.candidates).toContain(selected.instanceId);
  expect(c.candidates).not.toContain(g.playerTwo.at(cheap, "oblivion").instanceId);
  option(g, selected.instanceId);
  expect(g.state.deckOrder["player-one"][0]).toBe(selected.instanceId);
  expect(g.playerTwo.health()).toBe(25);
});
it("Breaking Through gains Breakthrough only while its controller controls a Clashground", () => {
  for (const owner of ["player-one", "player-two"] as const) {
    const g = Spec.fromFixture({
      turnNumber: 3,
      definitions: [hero, ground],
      playerOne: {
        contender: hero,
        clash: [breaking],
        clashground: owner === "player-one" ? [ground] : [],
      },
      playerTwo: { contender: hero, clashground: owner === "player-two" ? [ground] : [] },
    });
    expect(
      effectiveKeywords(g.state, g.playerOne.at(breaking, "clash").instanceId).includes(
        "breakthrough",
      ),
    ).toBe(owner === "player-one");
  }
});
it("paying GGG leaves a ready source ready until the replacement resolves", () => {
  const g = fixture();
  activate(g, magnate, 1);
  expect(g.playerOne.at(magnate, "clash").ready).toBe(true);
  expect(
    Object.values(g.state.cards).filter(
      (c) => c.zone === "resource" && c.controller === "player-one" && c.ready,
    ),
  ).toHaveLength(1);
  select(g, heir.name);
  expect(g.playerOne.at(magnate, "oblivion")).toBeDefined();
});
it("Magnate's recovery counts engaged resources", () => {
  const g = Spec.fromFixture({
    turnNumber: 3,
    definitions: [hero, green, cheap, heir],
    playerOne: {
      contender: hero,
      clash: [magnate],
      resource: Array.from({ length: 4 }, () => ({ card: green, ready: false })),
      oblivion: [cheap, heir],
      deck: [green],
    },
    playerTwo: { contender: hero, deck: [green] },
  });
  g.playerOne.attack(magnate, g.playerTwo.contender());
  option(g, "yes");
  select(g, cheap.name);
  expect(g.zone(g.playerOne.at(cheap, "deck"))).toBe("deck");
  expect(g.playerOne.at(heir, "oblivion")).toBeDefined();
});
it("Breaking Through can pay GGG at an opponent lead of only one resource", () => {
  const g = fixture(breaking, false, undefined, undefined, 5);
  activate(g, breaking, 1);
  select(g, high.name);
  expect(g.playerOne.at(high, "clash")).toBeDefined();
  expect(g.playerOne.at(breaking, "oblivion")).toBeDefined();
});
it("replacement activates only in its controller's Primary Phase", () => {
  const g = Spec.fromFixture({
    turnNumber: 3,
    phase: { name: "expansion", step: "resource" },
    definitions: [hero, green, heir],
    playerOne: {
      contender: hero,
      clash: [{ card: magnate, enteredPlayOnTurn: 2 }],
      hand: [heir],
      resource: [green, green, green],
      deck: [green],
    },
    playerTwo: { contender: hero, deck: [green] },
  });
  const before = structuredClone(g.state);
  g.playerOne.activateFail(magnate, 1);
  expect(g.state).toEqual(before);
});
it("the recovery ceiling follows resource removal through a public Action", () => {
  const lower: AcClashCard = {
    ...cheap,
    id: "promotion-lower",
    name: "Magnate, Lower",
    cost: { total: 3 },
  };
  const bounce: AcActionCard = {
    ...green,
    id: "promotion-bounce",
    name: "Bounce",
    effects: [
      {
        type: "returnToHand",
        target: { type: "card", controller: "friendly", zones: ["resource"], chosen: true },
      },
    ],
  };
  const g = Spec.fromFixture({
    turnNumber: 3,
    definitions: [hero, green, cheap, lower, bounce],
    playerOne: {
      contender: hero,
      clash: [magnate],
      hand: [bounce],
      resource: [green, green, green, green],
      oblivion: [cheap, lower],
      deck: [green],
    },
    playerTwo: { contender: hero, deck: [green] },
  });
  g.playerOne.play(bounce, g.playerOne.at(green, "resource"));
  for (let i = 0; i < 10 && g.state.responseWindow; i++)
    g.asPlayer(g.state.responseWindow.openFor).passRound();
  g.playerOne.attack(magnate, g.playerTwo.contender());
  option(g, "yes");
  const c = g.state.pendingChoices[0];
  if (!c || c.kind !== "modal") throw new Error("Missing recovery selection");
  expect(c.options.map((o) => o.label)).toEqual([lower.name]);
  select(g, lower.name);
  expect(g.playerOne.at(cheap, "oblivion")).toBeDefined();
  expect(g.playerOne.at(lower, "deck")).toBeDefined();
});
it("Breakthrough appears when a friendly Clashground enters and disappears when it leaves", () => {
  const remove: AcActionCard = {
    ...green,
    id: "promotion-ground-remove",
    name: "Remove Ground",
    effects: [
      {
        type: "sendToOblivion",
        target: { type: "card", cardTypes: ["clashground"], zones: ["clashground"], chosen: true },
      },
    ],
  };
  const g = Spec.fromFixture({
    turnNumber: 3,
    definitions: [hero, green, ground, remove],
    playerOne: { contender: hero, clash: [breaking], hand: [ground, remove], deck: [green] },
    playerTwo: { contender: hero, deck: [green] },
  });
  const id = g.playerOne.at(breaking, "clash").instanceId;
  expect(effectiveKeywords(g.state, id)).not.toContain("breakthrough");
  g.playerOne.play(ground);
  for (let i = 0; i < 10 && g.state.responseWindow; i++)
    g.asPlayer(g.state.responseWindow.openFor).passRound();
  expect(effectiveKeywords(g.state, id)).toContain("breakthrough");
  g.playerOne.play(remove, g.playerOne.at(ground, "clashground"));
  for (let i = 0; i < 10 && g.state.responseWindow; i++)
    g.asPlayer(g.state.responseWindow.openFor).passRound();
  expect(effectiveKeywords(g.state, id)).not.toContain("breakthrough");
});
