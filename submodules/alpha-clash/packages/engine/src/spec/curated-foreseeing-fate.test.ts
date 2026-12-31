import { expect, it } from "vite-plus/test";
import { clashCard, getCard } from "@tcg/alpha-clash-cards";
import { effectiveAttack } from "../index.ts";
import { Spec } from "../testing/index.ts";
const fate = getCard("ac-ac1-061"),
  rare = getCard("ac-ac1-062");
const alpha = clashCard({
  id: "fate-alpha",
  name: "Alpha",
  affiliation: "alpha",
  colors: [],
  cost: { total: 0 },
  attack: 1,
  defense: 8,
});
const rogue = clashCard({
  id: "fate-rogue",
  name: "Rogue",
  affiliation: "rogue",
  colors: [],
  cost: { total: 0 },
  attack: 2,
  defense: 8,
});
function settle(g: Spec) {
  for (let i = 0; i < 40 && g.state.responseWindow && !g.state.pendingChoices.length; i++)
    g.asPlayer(g.state.responseWindow.openFor).passRound();
}
function choose(g: Spec, label: string) {
  const c = g.state.pendingChoices[0];
  if (c?.kind !== "modal") throw Error(`Expected modal, got ${c?.kind}`);
  const option = c.options.find((o) => o.label.includes(label));
  if (!option) throw Error(`Missing ${label}`);
  g.run({ type: "resolveChoice", playerId: c.playerId, choiceId: c.id, optionId: option.id });
  settle(g);
}
it.each([fate, rare])(
  "$id lets an engaged Foreseeing Fate choose the second card and bottom the first after JSON continuation",
  (card) => {
    const g = Spec.fromFixture({
      definitions: [alpha, rogue],
      playerOne: { clash: [{ card, ready: false }], deck: [alpha, rogue, alpha] },
    });
    const [first, second, last] = g.state.deckOrder["player-one"];
    g.playerOne.activate(card, 1);
    settle(g);
    const saved = Spec.fromState(JSON.parse(JSON.stringify(g.state)));
    choose(saved, rogue.name);
    choose(saved, "bottom of deck");
    expect(saved.state.cards[second].zone).toBe("hand");
    expect(saved.state.deckOrder["player-one"]).toEqual([last, first]);
    expect(saved.ready(saved.playerOne.at(card, "clash"))).toBe(false);
    const before = structuredClone(saved.state);
    expect(saved.playerOne.activateFail(card, 1)).toBeTruthy();
    expect(saved.state).toEqual(before);
  },
);
it.each([0, 1])("Foreseeing Fate resolves with only %i cards in the deck", (size) => {
  const g = Spec.fromFixture({
    definitions: [alpha],
    playerOne: { clash: [fate], deck: size ? [alpha] : [] },
  });
  g.playerOne.activate(fate, 1);
  settle(g);
  if (size) choose(g, alpha.name);
  expect(g.state.pendingChoices).toHaveLength(0);
  expect(g.state.deckOrder["player-one"]).toHaveLength(0);
  expect(g.playerOne.instances(alpha).filter((c) => c.zone === "hand")).toHaveLength(size);
  expect(g.playerOne.activateFail(fate, 1)).toBeTruthy();
});
it("Foreseeing Fate cannot decline taking a card after choosing to activate", () => {
  const g = Spec.fromFixture({
    definitions: [alpha, rogue],
    playerOne: { clash: [fate], deck: [alpha, rogue] },
  });
  g.playerOne.activate(fate, 1);
  settle(g);
  const c = g.state.pendingChoices[0];
  if (c?.kind !== "modal") throw Error("Expected card choice");
  expect(c.options.map((o) => o.label)).toEqual([alpha.name, rogue.name]);
});
it("Foreseeing Fate can activate again on its controller's next turn", () => {
  const g = Spec.fromFixture({
    definitions: [alpha, rogue],
    playerOne: { clash: [fate], deck: [alpha, rogue, alpha, rogue] },
    playerTwo: { deck: [alpha, rogue] },
  });
  g.playerOne.activate(fate, 1);
  choose(g, alpha.name);
  choose(g, "bottom of deck");
  g.playerOne.endTurn();
  settle(g);
  g.playerTwo.turn("skip");
  g.playerTwo.endTurn();
  settle(g);
  g.playerOne.turn("skip");
  g.playerOne.activate(fate, 1);
  expect(g.state.pendingChoices).toHaveLength(1);
});
it("Foreseeing Fate rejects activation on the opposing turn", () => {
  const g = Spec.fromFixture({
    definitions: [alpha],
    activePlayer: "player-two",
    playerOne: { clash: [fate], deck: [alpha] },
  });
  const before = structuredClone(g.state);
  expect(g.playerOne.activateFail(fate, 1)).toBeTruthy();
  expect(g.state).toEqual(before);
});
it("Foreseeing Fate rejects activation during before-damage priority", () => {
  const g = Spec.fromFixture({ definitions: [alpha], playerOne: { clash: [fate], deck: [alpha] } });
  g.playerOne.attack(fate, g.playerTwo.contender());
  g.playerTwo.passRound();
  g.playerTwo.passRound();
  g.playerOne.passRound();
  g.playerTwo.passRound();
  expect(g.state.clash?.step).toBe("beforeDamage");
  const before = structuredClone(g.state);
  expect(g.playerOne.activateFail(fate, 1)).toBeTruthy();
  expect(g.state).toEqual(before);
});
it.each(["Alpha", "Rogue"])(
  "Foreseeing Fate buffs only the chosen %s affiliation until turn end",
  (label) => {
    const g = Spec.fromFixture({
      definitions: [alpha, rogue],
      playerOne: {
        hand: [fate],
        resource: [fate, fate, fate, fate, fate, fate],
        clash: [alpha, rogue],
        deck: [alpha],
      },
      playerTwo: { clash: [alpha, rogue], deck: [alpha] },
    });
    g.playerOne.playAndResolve(fate);
    settle(g);
    choose(g, label);
    for (const card of [alpha, rogue]) {
      expect(effectiveAttack(g.state, g.playerOne.at(card, "clash").instanceId)).toBe(
        card.attack + (card.name === label ? 2 : 0),
      );
      expect(effectiveAttack(g.state, g.playerTwo.at(card, "clash").instanceId)).toBe(card.attack);
    }
    expect(effectiveAttack(g.state, g.playerOne.at(fate, "clash").instanceId)).toBe(
      label === "Rogue" ? 6 : 4,
    );
    g.playerOne.endTurn();
    settle(g);
    expect(effectiveAttack(g.state, g.playerOne.at(alpha, "clash").instanceId)).toBe(1);
    expect(effectiveAttack(g.state, g.playerOne.at(rogue, "clash").instanceId)).toBe(2);
  },
);
it("Foreseeing Fate rejects an Exclusive duplicate before paying", () => {
  const g = Spec.fromFixture({
    playerOne: { clash: [fate], hand: [fate], resource: [fate, fate, fate, fate, fate, fate] },
  });
  const before = structuredClone(g.state);
  expect(g.playerOne.playFail(g.playerOne.at(fate, "hand"))).toBeTruthy();
  expect(g.state).toEqual(before);
});
