import { expect, it } from "vite-plus/test";
import { getCard } from "@tcg/alpha-clash-cards";
import type { AcActionCard, AcClashCard, AcCardDefinition } from "@tcg/alpha-clash-types";
import { Spec } from "../../testing/index.ts";
const service = getCard("ac-ac5-146");
const red: AcActionCard = {
  id: "service-red",
  name: "Red",
  cardType: "action",
  subtype: "basic",
  colors: ["red"],
  cost: { total: 0 },
  effects: [],
};
const friendly: AcActionCard = {
  ...red,
  id: "service-friendly",
  name: "Resource One",
  colors: ["green"],
};
const opposing: AcActionCard = {
  ...red,
  id: "service-opposing",
  name: "Resource Two",
  colors: ["blue"],
};
const topOne: AcActionCard = { ...red, id: "service-top-one", name: "Top One", colors: ["white"] };
const topTwo: AcActionCard = { ...red, id: "service-top-two", name: "Top Two", colors: ["black"] };
const chosen = { type: "card", zones: ["resource"], chosen: true } as const;
const bounce: AcActionCard = {
  ...red,
  id: "service-bounce",
  subtype: "quick",
  counterTags: ["counter-play"],
  effects: [{ type: "returnToHand", target: chosen }],
};
const steal: AcActionCard = {
  ...bounce,
  id: "service-steal",
  effects: [{ type: "takeControl", target: chosen }],
};
const remove: AcActionCard = {
  ...bounce,
  id: "service-remove",
  effects: [{ type: "sendToOblivion", target: chosen }],
};
const negate: AcActionCard = { ...bounce, id: "service-negate", effects: [{ type: "negate" }] };
const reenter: AcActionCard = {
  ...bounce,
  id: "service-reenter",
  effects: [
    { type: "returnToHand", target: chosen },
    {
      type: "tutor",
      controller: "opponent",
      target: {
        type: "card",
        zones: ["hand"],
        exactNames: ["Resource One"],
        controller: "opponent",
      },
      destination: "resource",
    },
  ],
};
const guard: AcClashCard = {
  id: "service-guard",
  name: "Guard",
  cardType: "clash",
  colors: [],
  cost: { total: 0 },
  attack: 1,
  defense: 8,
  abilities: [
    {
      kind: "static",
      text: "Your resources can't be put into the deck by effects.",
      moveGuard: {
        target: { type: "card", zones: ["resource"], controller: "friendly" },
        destinations: ["deck"],
      },
    },
  ],
};
function fixture(
  firstGuard = false,
  secondGuard = false,
  empty = false,
  ready = true,
  replacementOne: AcCardDefinition = topOne,
) {
  return Spec.fromFixture({
    turnNumber: 3,
    definitions: [
      red,
      friendly,
      opposing,
      replacementOne,
      topTwo,
      bounce,
      steal,
      remove,
      negate,
      reenter,
      guard,
    ],
    playerOne: {
      hand: [service],
      resource: [red, red, { card: friendly, ready }],
      deck: empty ? [] : [replacementOne, red],
      clash: firstGuard ? [guard] : [],
    },
    playerTwo: {
      hand: [bounce, steal, remove, negate, reenter],
      resource: [{ card: opposing, ready }],
      deck: empty ? [] : [topTwo, red],
      clash: secondGuard ? [guard] : [],
    },
  });
}
function settle(g: Spec) {
  while (g.state.responseWindow && !g.state.pendingChoices.length)
    g.asPlayer(g.state.responseWindow.openFor).passRound();
}
function play(g: Spec) {
  g.playerOne.play(service, g.playerOne.at(friendly, "resource"), undefined, [
    g.playerTwo.at(opposing, "resource"),
  ]);
}
it("uses the printed text: both replacements enter engaged", () => {
  expect(service).toMatchObject({
    cardType: "action",
    subtype: "basic",
    cost: { total: 2, pips: { red: 1 } },
  });
  expect(service.text).toContain(
    "each player puts the top card of their deck into their Resource Zone engaged",
  );
  expect(service.text).not.toContain("ready");
});
it.each([true, false])(
  "moves ready=%s resources to their owners' deck bottoms and replaces both engaged",
  (ready) => {
    const g = fixture(false, false, false, ready);
    const one = g.playerOne.at(friendly, "resource");
    const two = g.playerTwo.at(opposing, "resource");
    play(g);
    settle(g);
    expect(g.state.deckOrder["player-one"].at(-1)).toBe(one.instanceId);
    expect(g.state.deckOrder["player-two"].at(-1)).toBe(two.instanceId);
    expect(g.playerOne.at(topOne, "resource")).toMatchObject({
      ready: false,
      controller: "player-one",
      faceDown: false,
    });
    expect(g.playerTwo.at(topTwo, "resource")).toMatchObject({
      ready: false,
      controller: "player-two",
      faceDown: false,
    });
    expect(g.playerOne.at(service, "oblivion")).toBeDefined();
    expect(g.state.moveLog.filter((l) => l.type === "effect.putTopIntoResource")).toHaveLength(2);
  },
);
it("can choose a resource that pays this Action's cost", () => {
  const g = fixture();
  const paid = g.playerOne.at(red, "resource");
  g.playerOne.play(service, paid, undefined, [g.playerTwo.at(opposing, "resource")]);
  expect(g.state.cards[paid.instanceId].ready).toBe(false);
  settle(g);
  expect(g.state.deckOrder["player-one"].at(-1)).toBe(paid.instanceId);
});
it.each([
  { first: true, second: false },
  { first: false, second: true },
  { first: true, second: true },
])("requires both successful deck moves: $first / $second", ({ first, second }) => {
  const g = fixture(first, second);
  const before = structuredClone(g.state.deckOrder);
  play(g);
  settle(g);
  expect(g.playerOne.at(topOne, "deck")).toBeDefined();
  expect(g.playerTwo.at(topTwo, "deck")).toBeDefined();
  expect(g.state.deckOrder["player-one"]).toHaveLength(
    before["player-one"].length + (first ? 0 : 1),
  );
  expect(g.state.deckOrder["player-two"]).toHaveLength(
    before["player-two"].length + (second ? 0 : 1),
  );
});
it.each([bounce, remove, reenter])(
  "rechecks a friendly resource changed by $id in response",
  (response) => {
    const g = fixture();
    const first = g.playerOne.at(friendly, "resource");
    play(g);
    g.playerTwo.respond(response, first);
    settle(g);
    expect(g.playerOne.at(topOne, "deck")).toBeDefined();
    expect(g.playerTwo.at(topTwo, "deck")).toBeDefined();
    expect(g.playerTwo.at(opposing, "deck")).toBeDefined();
  },
);
it("an unchanged opposing controller remains eligible", () => {
  const g = fixture();
  play(g);
  g.playerTwo.respond(steal, g.playerTwo.at(opposing, "resource"));
  settle(g);
  // Taking control of an already controlled resource leaves its controller unchanged.
  expect(g.playerOne.at(topOne, "resource")).toBeDefined();
  expect(g.playerTwo.at(topTwo, "resource")).toBeDefined();
});
it("negation prevents all movement", () => {
  const g = fixture();
  play(g);
  g.playerTwo.respond(negate);
  settle(g);
  expect(g.playerOne.at(friendly, "resource")).toBeDefined();
  expect(g.playerTwo.at(opposing, "resource")).toBeDefined();
  expect(g.playerOne.at(topOne, "deck")).toBeDefined();
});
it("empty decks receive the returned resource and put it straight back engaged", () => {
  const g = fixture(false, false, true);
  play(g);
  settle(g);
  expect(g.state.deckOrder["player-one"]).toHaveLength(0);
  expect(g.state.deckOrder["player-two"]).toHaveLength(0);
  expect(g.playerOne.at(friendly, "resource").ready).toBe(false);
  expect(g.playerTwo.at(opposing, "resource").ready).toBe(false);
});
it("preserves target declarations across a save", () => {
  const g = fixture();
  play(g);
  const saved = Spec.fromState(structuredClone(g.state));
  settle(saved);
  expect(saved.playerOne.at(topOne, "resource").ready).toBe(false);
  expect(saved.playerTwo.at(topTwo, "resource").ready).toBe(false);
});
it.each(["missing", "same", "reversed", "hand"] as const)("rejects %s before payment", (kind) => {
  const g = fixture();
  const a = g.playerOne.at(friendly, "resource");
  const b = g.playerTwo.at(opposing, "resource");
  expect(
    g.playerOne.playFail(
      service,
      kind === "reversed" ? b : kind === "hand" ? g.playerOne.at(service, "hand") : a,
      undefined,
      kind === "missing" ? [] : [kind === "same" || kind === "reversed" ? a : b],
    ),
  ).toBeTruthy();
  expect(g.playerOne.instances(red).filter((c) => c.zone === "resource" && c.ready)).toHaveLength(
    2,
  );
});
function order(g: Spec, name: string) {
  const c = g.state.pendingChoices[0];
  if (c.kind !== "modal") throw new Error("Expected deck order");
  const o = c.options.find((o) => o.label.startsWith(`${name}:`));
  if (!o) throw new Error("Missing order card");
  g.run({ type: "resolveChoice", playerId: c.playerId, choiceId: c.id, optionId: o.id });
  settle(g);
}
it.each(["player-one", "player-two"] as const)(
  "%s chooses both resources' order in their own deck, before replacement",
  (owner) => {
    const initial = fixture(false, false, true);
    const state = structuredClone(initial.state);
    for (const c of Object.values(state.cards))
      if (c.definitionId === friendly.id || c.definitionId === opposing.id)
        state.cards[c.instanceId] = { ...c, owner };
    const g = Spec.fromState(state);
    play(g);
    settle(g);
    expect(g.state.pendingChoices[0].playerId).toBe(owner);
    expect(g.state.deckOrder[owner]).toHaveLength(2);
    expect(g.state.moveLog.filter((l) => l.type === "effect.putTopIntoResource")).toHaveLength(0);
    const c = g.state.pendingChoices[0];
    expect(
      g.fail({
        type: "resolveChoice",
        playerId: owner === "player-one" ? "player-two" : "player-one",
        choiceId: c.id,
        optionId: "0",
      }),
    ).toBeTruthy();
    const saved = Spec.fromState(structuredClone(g.state));
    order(saved, "Resource Two");
    order(saved, "Resource One");
    const resource = Object.values(saved.state.cards).find((c) => c.definitionId === opposing.id)!;
    expect(resource).toMatchObject({ zone: "resource", controller: owner, ready: false });
    expect(saved.state.cards[saved.state.deckOrder[owner][0]].definitionId).toBe(friendly.id);
    expect(
      saved.state.deckOrder[owner === "player-one" ? "player-two" : "player-one"],
    ).toHaveLength(0);
  },
);
it("handles a replacement card that cannot enter Resource without undoing the bottom moves", () => {
  const rivaled: AcClashCard = {
    id: "service-rivaled",
    name: "Rivaled",
    cardType: "clash",
    colors: [],
    cost: { total: 0 },
    attack: 1,
    defense: 8,
    keywords: ["rivaled"],
  };
  const g = fixture(false, false, false, true, rivaled);
  play(g);
  settle(g);
  expect(g.playerOne.at(friendly, "deck")).toBeDefined();
  expect(g.playerTwo.at(opposing, "deck")).toBeDefined();
  expect(g.playerOne.at(rivaled, "oblivion")).toBeDefined();
  expect(g.playerTwo.at(topTwo, "resource").ready).toBe(false);
});
