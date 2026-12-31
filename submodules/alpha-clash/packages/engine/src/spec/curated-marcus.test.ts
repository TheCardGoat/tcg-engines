import { expect, it } from "vite-plus/test";
import { action, clashCard, getCard } from "@tcg/alpha-clash-cards";
import { Spec } from "../testing/index.ts";

const marcus = getCard("ac-pg-003");
const ally = clashCard({
  id: "marcus-ally",
  name: "Ally",
  affiliation: "alpha",
  colors: [],
  cost: { total: 0 },
  attack: 1,
  defense: 8,
});
const second = clashCard({
  ...ally,
  affiliation: "alpha",
  id: "marcus-second",
  name: "Second ally",
});
const incoming = action({
  id: "marcus-incoming",
  name: "Incoming Action",
  colors: [],
  cost: { total: 0 },
  subtype: "basic",
  effects: [{ type: "gainHealth", controller: "friendly", amount: 5 }],
});
const removeMarcus = action({
  id: "marcus-remove",
  name: "Return Marcus",
  colors: [],
  cost: { total: 0 },
  subtype: "quick",
  counterTags: ["counter-play"],
  effects: [
    {
      type: "returnToHand",
      target: { type: "card", controller: "opponent", zones: ["clash"], nameIncludes: "Marcus" },
    },
  ],
});
const guarded = clashCard({
  ...ally,
  affiliation: "alpha",
  id: "marcus-guarded",
  name: "Protected ally",
  abilities: [
    {
      kind: "static",
      text: "This cannot be sent to Oblivion",
      moveGuard: { target: { type: "self" }, destinations: ["oblivion"] },
    },
  ],
});
const sourceGuard = clashCard({
  ...ally,
  affiliation: "alpha",
  id: "marcus-source-guard",
  name: "Marcus protector",
  abilities: [
    {
      kind: "static",
      text: "Marcus cannot be sent to Oblivion",
      moveGuard: {
        target: { type: "card", controller: "friendly", nameIncludes: "Marcus, Ghost" },
        destinations: ["oblivion"],
      },
    },
  ],
});
function setup(clash = [marcus, ally, second]) {
  return Spec.fromFixture({
    definitions: [ally, second, incoming, removeMarcus, guarded, sourceGuard],
    playerOne: { hand: [incoming, removeMarcus], health: 20 },
    playerTwo: { clash },
  });
}
function settle(g: Spec) {
  for (let i = 0; i < 40 && g.state.responseWindow && !g.state.pendingChoices.length; i++)
    g.asPlayer(g.state.responseWindow.openFor).passRound();
}
function choose(g: Spec, label: string) {
  const choice = g.state.pendingChoices[0];
  if (choice?.kind !== "modal")
    throw new Error(`Expected an optional card choice, got ${choice?.kind}`);
  const option = choice.options.find((entry) => entry.label === label);
  if (!option) throw new Error(`Missing choice ${label}`);
  g.run({
    type: "resolveChoice",
    playerId: choice.playerId,
    choiceId: choice.id,
    optionId: option.id,
  });
}
function counter(g: Spec) {
  g.playerOne.play(incoming);
  g.playerTwo.activate(marcus, 0);
  settle(g);
}

it("Marcus sends itself and the selected ally simultaneously and negates only after the owner orders arrivals", () => {
  const g = setup();
  counter(g);
  choose(g, second.name);
  const ids = [
    g.playerTwo.at(marcus, "oblivion").instanceId,
    g.playerTwo.at(second, "oblivion").instanceId,
  ];
  expect(g.playerTwo.zone(ally)).toBe("clash");
  const choice = g.state.pendingChoices[0]!;
  expect(choice).toMatchObject({ kind: "ordering", purpose: "oblivion", playerId: "player-two" });
  g.run({ type: "resolveChoice", playerId: choice.playerId, choiceId: choice.id, orderedIds: ids });
  settle(g);
  expect(g.state.oblivionOrder["player-two"].slice(0, 2)).toEqual(ids);
  expect(g.state.players["player-one"].health).toBe(20);
  expect(g.playerOne.zone(incoming)).toBe("oblivion");
  expect(g.state.moveLog.some((entry) => entry.type === "effect.negate")).toBe(true);
});

it("Marcus may decline sending after activating the Counter-Play", () => {
  const g = setup();
  counter(g);
  choose(g, "Do not send");
  settle(g);
  expect(g.playerTwo.zone(marcus)).toBe("clash");
  expect(g.playerTwo.zone(ally)).toBe("clash");
  expect(g.state.players["player-one"].health).toBe(25);
});

it("Marcus can activate without another Clash, but cannot choose an impossible send", () => {
  const g = setup([marcus]);
  counter(g);
  expect(g.state.pendingChoices).toHaveLength(0);
  expect(g.playerTwo.zone(marcus)).toBe("clash");
  expect(g.state.players["player-one"].health).toBe(25);
});

it("Marcus leaving before resolution cannot consume an ally or negate the Action", () => {
  const g = setup();
  g.playerOne.play(incoming);
  g.playerTwo.activate(marcus, 0);
  g.playerOne.respond(removeMarcus);
  settle(g);
  expect(g.playerTwo.zone(marcus)).toBe("hand");
  expect(g.playerTwo.zone(ally)).toBe("clash");
  expect(g.state.pendingChoices).toHaveLength(0);
  expect(g.state.players["player-one"].health).toBe(25);
});

it.each(["source", "partner"])(
  "Marcus cannot choose an impossible pair when the %s is protected from sending",
  (protectedCard) => {
    const g = setup(protectedCard === "source" ? [marcus, sourceGuard] : [marcus, guarded]);
    counter(g);
    expect(g.state.pendingChoices).toHaveLength(0);
    expect(g.playerTwo.zone(marcus)).toBe("clash");
    expect(g.playerTwo.zone(protectedCard === "source" ? sourceGuard : guarded)).toBe("clash");
    expect(g.state.players["player-one"].health).toBe(25);
  },
);

it("Marcus only offers sendable friendly partners", () => {
  const g = setup([marcus, guarded, ally]);
  counter(g);
  const choice = g.state.pendingChoices[0]!;
  if (choice.kind !== "modal") throw new Error("Expected partner choice");
  expect(choice.options.map((option) => option.label)).toEqual([ally.name, "Do not send"]);
});

it("Marcus's pending selection and simultaneous order survive JSON persistence", () => {
  const original = setup();
  counter(original);
  const selected = Spec.fromState(JSON.parse(JSON.stringify(original.state)));
  choose(selected, ally.name);
  const restored = Spec.fromState(JSON.parse(JSON.stringify(selected.state)));
  restored.resolveOblivionOrder();
  settle(restored);
  expect(restored.playerTwo.zone(marcus)).toBe("oblivion");
  expect(restored.playerTwo.zone(ally)).toBe("oblivion");
  expect(restored.state.players["player-one"].health).toBe(20);
  expect(original.playerTwo.zone(marcus)).toBe("clash");
});

it("Marcus cannot counter a Clash card being played", () => {
  const g = Spec.fromFixture({
    definitions: [ally, second],
    playerOne: { hand: [ally] },
    playerTwo: { clash: [marcus, second] },
  });
  g.playerOne.play(ally);
  const before = structuredClone(g.state);
  expect(g.playerTwo.activateFail(marcus, 0)).toBeTruthy();
  expect(g.state).toEqual(before);
});

it("Marcus returning as a new object before resolution cannot consume an ally", () => {
  const reset = action({
    id: "marcus-reset",
    name: "Return and replay Marcus",
    colors: [],
    cost: { total: 0 },
    subtype: "quick",
    counterTags: ["counter-play"],
    effects: [
      {
        type: "returnToHand",
        target: { type: "card", controller: "opponent", zones: ["clash"], nameIncludes: "Marcus" },
      },
      {
        type: "tutor",
        controller: "opponent",
        target: { type: "card", controller: "any", zones: ["hand"], nameIncludes: "Marcus" },
        destination: "clash",
      },
    ],
  });
  const g = Spec.fromFixture({
    definitions: [ally, incoming, reset],
    playerOne: { hand: [incoming, reset], health: 20 },
    playerTwo: { clash: [marcus, ally] },
  });
  const original = g.playerTwo.at(marcus, "clash");
  const version = original.objectVersion ?? 0;
  g.playerOne.play(incoming);
  g.playerTwo.activate(marcus, 0);
  g.playerOne.respond(reset);
  settle(g);
  expect(g.playerTwo.at(marcus, "clash").objectVersion).toBeGreaterThan(version);
  expect(g.playerTwo.zone(ally)).toBe("clash");
  expect(g.state.pendingChoices).toHaveLength(0);
  expect(g.state.players["player-one"].health).toBe(25);
});

it("Marcus does not negate when a replacement banishes one of the two selected cards", () => {
  const partner = clashCard({
    ...ally,
    affiliation: "alpha",
    id: "marcus-banish-partner",
    name: "Banished partner",
    abilities: [
      {
        kind: "static",
        text: "Banish this when it leaves play",
        banishOnLeave: { target: { type: "self" } },
      },
    ],
  });
  const g = Spec.fromFixture({
    definitions: [incoming, partner],
    playerOne: { hand: [incoming], health: 20 },
    playerTwo: { clash: [marcus, partner] },
  });
  counter(g);
  choose(g, partner.name);
  settle(g);
  expect(g.playerTwo.zone(marcus)).toBe("oblivion");
  expect(g.playerTwo.zone(partner)).toBe("banished");
  // 609.6: the replaced send never happened, so only Marcus was sent.
  expect(g.state.players["player-one"].health).toBe(25);
});
