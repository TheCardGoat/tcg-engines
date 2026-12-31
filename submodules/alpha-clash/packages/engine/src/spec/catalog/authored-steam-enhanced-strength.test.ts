import { expect, it } from "vite-plus/test";
import { getCard } from "@tcg/alpha-clash-cards";
import type { AcActionCard, AcClashCard } from "@tcg/alpha-clash-types";
import { Spec } from "../../testing/index.ts";
import { effectiveAttack, effectiveDefense } from "../../state.ts";
const steam = getCard("ac-ac6-039");
const black: AcActionCard = {
  id: "steam-black",
  name: "Black",
  cardType: "action",
  subtype: "basic",
  colors: ["black"],
  cost: { total: 0 },
  effects: [],
};
const discover: AcActionCard = {
  ...black,
  id: "steam-discover",
  name: "Discover",
  text: "Discover: You may put this card into your hand.",
  abilities: [
    {
      kind: "triggered",
      text: "Discover: Return?",
      trigger: { event: "diminished" },
      effects: [
        {
          type: "optional",
          prompt: "Return?",
          effects: [{ type: "returnToHand", target: { type: "source" } }],
        },
      ],
    },
  ],
};
const attacker: AcClashCard = {
  id: "steam-attacker",
  name: "Attacker",
  cardType: "clash",
  colors: [],
  cost: { total: 0 },
  attack: 1,
  defense: 8,
};
const negate: AcActionCard = {
  ...black,
  id: "steam-negate",
  subtype: "quick",
  counterTags: ["counter-play"],
  effects: [{ type: "negate" }],
};
function fixture(deck: AcActionCard[] = [black, black, black], resourceCount = 2) {
  return Spec.fromFixture({
    turnNumber: 3,
    definitions: [black, discover, attacker, negate, ...deck],
    playerOne: { clash: [attacker], hand: [negate], deck: [black, black] },
    playerTwo: {
      hand: [steam],
      resource: Array.from({ length: resourceCount }, () => black),
      deck,
    },
  });
}
function settle(g: Spec) {
  while (
    g.state.responseWindow &&
    !g.state.pendingChoices.length &&
    g.state.phase.name !== "complete"
  )
    g.asPlayer(g.state.responseWindow.openFor).passRound();
}
function start(g: Spec) {
  g.playerOne.attack(g.playerOne.at(attacker, "clash"), g.playerTwo.contender());
}
function respond(g: Spec) {
  g.playerTwo.respond(steam);
  settle(g);
}
function answer(g: Spec, value: string) {
  const c = g.state.pendingChoices[0];
  g.run({ type: "resolveChoice", playerId: c.playerId, choiceId: c.id, optionId: value });
  settle(g);
}
function stats(g: Spec) {
  const id = g.playerTwo.contender().instanceId;
  return [effectiveAttack(g.state, id), effectiveDefense(g.state, id)];
}
it("matches printed two-black Quick Counter-Attack", () => {
  expect(steam).toMatchObject({
    cardType: "action",
    subtype: "quick",
    cost: { total: 2, pips: { black: 2 } },
    counterTags: ["counter-attack"],
  });
  expect(steam.text).toContain("+2/+1 instead");
});
it.each([0, 1, 2, 3])("chooses %s diminishes and uses the fixed normal bonus", (count) => {
  const g = fixture();
  const base = stats(g);
  start(g);
  respond(g);
  expect(g.state.pendingChoices[0]).toMatchObject({ kind: "count", max: 3 });
  answer(g, String(count));
  expect(g.state.deckOrder["player-two"]).toHaveLength(3 - count);
  expect(stats(g)).toEqual([base[0] + (count ? 1 : 0), base[1]]);
});
it.each([0, 1, 2])("Discover at top-three position %s replaces the bonus", (position) => {
  const deck = [black, black, black];
  deck[position] = discover;
  const g = fixture(deck);
  const base = stats(g);
  start(g);
  respond(g);
  answer(g, "3");
  expect(stats(g)).toEqual([base[0] + 2, base[1] + 1]);
  expect(g.state.pendingChoices[0].kind).toBe("option");
  answer(g, "no");
  expect(stats(g)).toEqual([base[0] + 2, base[1] + 1]);
});
it("returning a diminished Discover card does not remove the fixed bonus", () => {
  const g = fixture([discover]);
  const base = stats(g);
  start(g);
  respond(g);
  answer(g, "1");
  answer(g, "yes");
  expect(g.playerTwo.at(discover, "hand")).toBeDefined();
  expect(stats(g)).toEqual([base[0] + 2, base[1] + 1]);
});
it("Discover outside the selected top window gives no enhanced bonus", () => {
  const g = fixture([black, black, black, discover]);
  const base = stats(g);
  start(g);
  respond(g);
  answer(g, "3");
  expect(stats(g)).toEqual([base[0] + 1, base[1]]);
  expect(g.state.pendingChoices).toHaveLength(0);
});
it("an empty deck gives no bonus and diminishing does not count as drawing", () => {
  const g = fixture([]);
  const base = stats(g);
  start(g);
  respond(g);
  answer(g, "3");
  expect(stats(g)).toEqual(base);
  expect(g.state.phase.name).not.toBe("complete");
});
it("a short deck diminishes available cards and still gives its normal bonus", () => {
  const g = fixture([black]);
  const base = stats(g);
  start(g);
  respond(g);
  answer(g, "3");
  expect(g.state.deckOrder["player-two"]).toHaveLength(0);
  expect(stats(g)).toEqual([base[0] + 1, base[1]]);
});
it("a printed Discover still counts when its behavior is unparsed", () => {
  const raw: AcActionCard = {
    ...black,
    id: "steam-raw",
    text: "Discover: Draw a card.",
    abilities: [{ kind: "unparsed", text: "Discover: Draw a card." }],
  };
  const g = fixture([raw]);
  const base = stats(g);
  start(g);
  respond(g);
  answer(g, "1");
  expect(stats(g)).toEqual([base[0] + 2, base[1] + 1]);
});
it("negation prevents the choice, diminishing, and bonus", () => {
  const g = fixture();
  const base = stats(g);
  start(g);
  g.playerTwo.respond(steam);
  g.playerOne.respond(negate);
  settle(g);
  expect(g.state.pendingChoices).toHaveLength(0);
  expect(g.state.deckOrder["player-two"]).toHaveLength(3);
  expect(stats(g)).toEqual(base);
});
it("saved count choice retains resolution", () => {
  const g = fixture();
  const base = stats(g);
  start(g);
  respond(g);
  const saved = Spec.fromState(structuredClone(g.state));
  answer(saved, "2");
  expect(saved.state.deckOrder["player-two"]).toHaveLength(1);
  expect(stats(saved)).toEqual([base[0] + 1, base[1]]);
});
it("rejects invalid count and wrong actor without mutation", () => {
  const g = fixture();
  start(g);
  respond(g);
  const c = g.state.pendingChoices[0];
  const before = structuredClone(g.state);
  for (const value of ["-1", "4", "1.5"]) {
    g.fail({ type: "resolveChoice", playerId: c.playerId, choiceId: c.id, optionId: value });
    expect(g.state).toEqual(before);
  }
  g.fail({ type: "resolveChoice", playerId: "player-one", choiceId: c.id, optionId: "1" });
  expect(g.state).toEqual(before);
});
it("both bonuses expire at turn end", () => {
  const g = fixture([discover]);
  const base = stats(g);
  start(g);
  respond(g);
  answer(g, "1");
  answer(g, "no");
  g.clashToDamage();
  settle(g);
  g.playerOne.endTurn();
  settle(g);
  expect(stats(g)).toEqual(base);
});
it("insufficient resources reject the response before choice", () => {
  const g = fixture([black], 1);
  start(g);
  const before = structuredClone(g.state);
  g.playerTwo.respondFail(steam);
  expect(g.state).toEqual(before);
});
