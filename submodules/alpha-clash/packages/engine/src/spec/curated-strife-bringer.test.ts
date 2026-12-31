import { red } from "./nexus-helpers.ts";
import { expect, it } from "vite-plus/test";
import { action, clashCard, getCard } from "@tcg/alpha-clash-cards";
import { effectiveKeywords } from "../index.ts";
import { Spec } from "../testing/index.ts";

const war = getCard("ac-ac2-112");
const resource = getCard("ac-ac1-019");
const impostor = clashCard({
  id: "strife-impostor",
  name: "War Minion",
  affiliation: "harbinger",
  colors: ["red"],
  cost: { total: 0 },
  attack: 1,
  defense: 1,
});
const maker = action({
  id: "strife-maker",
  name: "Make tokens",
  colors: [],
  cost: { total: 0 },
  subtype: "basic",
  effects: [
    {
      type: "createTokens",
      controller: "friendly",
      amount: 3,
      token: {
        name: "War Minion",
        cardType: "clash",
        colors: ["red"],
        affiliation: "harbinger",
        attack: 1,
        defense: 1,
      },
    },
    {
      type: "createTokens",
      controller: "opponent",
      amount: 1,
      token: {
        name: "War Minion",
        cardType: "clash",
        colors: ["red"],
        affiliation: "harbinger",
        attack: 1,
        defense: 1,
      },
    },
  ],
});
const engage = action({
  id: "strife-engage",
  name: "Engage token",
  colors: [],
  cost: { total: 0 },
  subtype: "basic",
  effects: [{ type: "engage", target: { type: "card", zones: ["clash"], chosen: true } }],
});
function settle(g: Spec) {
  for (let i = 0; i < 40 && g.state.responseWindow && !g.state.pendingChoices.length; i++)
    g.asPlayer(g.state.responseWindow.openFor).passRound();
}
function answer(g: Spec, optionId: string) {
  const c = g.state.pendingChoices[0];
  if (!c) throw new Error("Expected choice");
  const resolved =
    c.kind === "modal"
      ? (c.options.find(
          (o) =>
            o.label === (optionId === "done" ? "Done" : optionId) ||
            o.effects.some((e) => e.type === "selectCards" && e.selected?.at(-1) === optionId),
        )?.id ?? optionId)
      : optionId;
  g.run({ type: "resolveChoice", playerId: c.playerId, choiceId: c.id, optionId: resolved });
}
function setup(open = true) {
  const g = Spec.fromFixture({
    turnNumber: 3,
    portalOpen: open,
    definitions: [maker, impostor, engage],
    playerOne: { clash: [war, impostor], hand: [maker, engage], deck: [resource, resource] },
    playerTwo: { deck: [resource, resource] },
  });
  g.playerOne.play(maker);
  settle(g);
  return g;
}
function tokens(g: Spec) {
  return Object.values(g.state.cards).filter(
    (c) => c.isToken && c.controller === "player-one" && c.zone === "clash",
  );
}
function attack(g: Spec) {
  g.playerOne.attack(war, g.playerTwo.contender());
  settle(g);
}

it.each([0, 1, 2, 3])("War can engage exactly %i selected tokens for its attack bonus", (n) => {
  const g = setup();
  const ids = tokens(g).map((c) => c.instanceId);
  const base = g.playerOne.atk(war);
  attack(g);
  answer(g, "yes");
  for (const id of ids.slice(0, n)) answer(g, id);
  if (g.state.pendingChoices.length) answer(g, "done");
  expect(tokens(g).filter((c) => !c.ready)).toHaveLength(n);
  expect(g.playerOne.atk(war)).toBe(base + n);
  expect(
    effectiveKeywords(g.state, g.playerOne.at(war, "clash").instanceId).includes("breakthrough"),
  ).toBe(true);
  expect(g.playerOne.at(impostor, "clash").ready).toBe(true);
  expect(
    Object.values(g.state.cards)
      .filter((c) => c.isToken && c.controller === "player-two")
      .every((c) => c.ready),
  ).toBe(true);
});
it("War offers only ready friendly Clash tokens and preserves an unfinished selection in JSON", () => {
  const g = setup();
  const ids = tokens(g).map((c) => c.instanceId);
  g.playerOne.play(engage, g.state.cards[ids[0]]);
  settle(g);
  attack(g);
  answer(g, "yes");
  const c = g.state.pendingChoices[0];
  expect(c?.kind).toBe("modal");
  if (c?.kind !== "modal") throw new Error("Expected token selection");
  expect(
    c.options.flatMap((o) =>
      o.effects.flatMap((e) => (e.type === "selectCards" ? (e.selected ?? []) : [])),
    ),
  ).toEqual(ids.slice(1));
  answer(g, ids[1]);
  const saved = Spec.fromState(JSON.parse(JSON.stringify(g.state)));
  answer(saved, "done");
  expect(tokens(saved).filter((c) => !c.ready)).toHaveLength(2);
  expect(saved.playerOne.atk(war)).toBe(g.playerOne.atk(war) + 1);
});
it("War does not offer the attack ability while the Portal is closed", () => {
  const g = setup(false);
  attack(g);
  expect(g.state.pendingChoices).toHaveLength(0);
  expect(tokens(g).every((c) => c.ready)).toBe(true);
});
it.each(["yes", "no"])(
  "War's single Enter effect toggles optionally then creates tokens (%s)",
  (choice) => {
    const g = Spec.fromFixture({
      playerOne: { hand: [war], resource: [resource, resource, red, red] },
    });
    g.playerOne.play(war);
    settle(g);
    expect(g.state.pendingChoices[0]?.kind).toBe("option");
    expect(tokens(g)).toHaveLength(0);
    answer(g, choice);
    settle(g);
    expect(g.state.portalOpen).toBe(choice === "yes");
    expect(tokens(g)).toHaveLength(2);
  },
);
it("War's attack bonus survives Clash cleanup and expires at turn end", () => {
  const g = setup();
  const base = g.playerOne.atk(war);
  attack(g);
  answer(g, "yes");
  answer(g, tokens(g)[0].instanceId);
  answer(g, "done");
  g.clashToDamage();
  settle(g);
  expect(g.playerOne.atk(war)).toBe(base + 1);
  g.playerOne.endTurn();
  settle(g);
  expect(g.playerOne.atk(war)).toBe(base);
  expect(effectiveKeywords(g.state, g.playerOne.at(war, "clash").instanceId)).not.toContain(
    "breakthrough",
  );
});
it("War rechecks its Portal condition after an earlier attack trigger closes it", () => {
  const closer = clashCard({
    id: "strife-closer",
    name: "Portal closer",
    affiliation: "alpha",
    colors: [],
    cost: { total: 0 },
    attack: 1,
    defense: 8,
    abilities: [
      {
        kind: "triggered",
        text: "Close the Portal",
        trigger: { event: "attackDeclared" },
        observer: { controller: "friendly", nameIncludes: "War, Strife" },
        effects: [{ type: "activatePortal" }],
      },
    ],
  });
  const g = Spec.fromFixture({
    portalOpen: true,
    definitions: [closer, maker],
    playerOne: { clash: [war, closer], hand: [maker] },
  });
  g.playerOne.play(maker);
  settle(g);
  attack(g);
  const c = g.state.pendingChoices[0];
  if (c?.kind !== "modal" || !c.triggerOrder) throw new Error("Expected trigger order");
  const o = c.options.find((o) => o.label.includes("Close the Portal"));
  if (!o) throw new Error("Missing closer");
  answer(g, o.id);
  settle(g);
  expect(g.state.portalOpen).toBe(false);
  expect(g.state.pendingChoices).toHaveLength(0);
  expect(tokens(g).every((c) => c.ready)).toBe(true);
});

it("War may decline without engaging tokens or gaining Breakthrough", () => {
  const g = setup();
  const base = g.playerOne.atk(war);
  attack(g);
  answer(g, "no");
  expect(tokens(g).every((c) => c.ready)).toBe(true);
  expect(g.playerOne.atk(war)).toBe(base);
  expect(effectiveKeywords(g.state, g.playerOne.at(war, "clash").instanceId)).not.toContain(
    "breakthrough",
  );
});
it("War may accept with no tokens because any number includes zero (107.1c)", () => {
  const g = Spec.fromFixture({ portalOpen: true, playerOne: { clash: [war] } });
  const base = g.playerOne.atk(war);
  attack(g);
  answer(g, "yes");
  expect(g.state.pendingChoices).toHaveLength(0);
  expect(g.playerOne.atk(war)).toBe(base);
  expect(effectiveKeywords(g.state, g.playerOne.at(war, "clash").instanceId)).toContain(
    "breakthrough",
  );
});
