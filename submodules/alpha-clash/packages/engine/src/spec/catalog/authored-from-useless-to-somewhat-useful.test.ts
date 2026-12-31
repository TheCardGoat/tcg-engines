import { expect, it } from "vite-plus/test";
import { getCard } from "@tcg/alpha-clash-cards";
import type {
  AcActionCard,
  AcAccessoryCard,
  AcClashCard,
  AcCardDefinition,
} from "@tcg/alpha-clash-types";
import { effectiveAttack, effectiveDefense, getDefinition } from "../../state.ts";
import { Spec } from "../../testing/index.ts";
const useful = getCard("ac-ac5-147");
const red: AcActionCard = {
  id: "useful-red",
  name: "Red",
  cardType: "action",
  subtype: "basic",
  colors: ["red"],
  cost: { total: 0 },
  effects: [],
};
const a: AcClashCard = {
  id: "useful-a",
  name: "A",
  cardType: "clash",
  affiliation: "alpha-hunter",
  colors: [],
  cost: { total: 1 },
  attack: 1,
  defense: 8,
};
const b: AcClashCard = { ...a, id: "useful-b", name: "B", cost: { total: 2 } };
const c: AcClashCard = { ...a, id: "useful-c", name: "C", cost: { total: 3 } };
const attacker: AcClashCard = { ...a, id: "useful-attacker", name: "Attacker", cost: { total: 0 } };
const relic: AcAccessoryCard = {
  id: "useful-relic",
  name: "Relic",
  cardType: "accessory",
  subtype: "relic",
  colors: [],
  cost: { total: 0 },
};
const badge: AcAccessoryCard = {
  ...relic,
  id: "useful-old-badge",
  name: "Badge",
  subtype: "weapon",
  attachCost: { red: 1 },
};
const negate: AcActionCard = {
  ...red,
  id: "useful-negate",
  subtype: "quick",
  counterTags: ["counter-play"],
  effects: [{ type: "negate" }],
};
const remove: AcActionCard = {
  ...red,
  id: "useful-remove",
  effects: [
    {
      type: "sendToOblivion",
      target: {
        type: "card",
        cardTypes: ["accessory"],
        tokenOnly: true,
        zones: ["accessory"],
        controller: "friendly",
      },
    },
  ],
};
function fixture(
  deck: readonly AcCardDefinition[] = [a, b, c, red, red],
  debt = 0,
  resources = 4,
  oldBadge?: AcAccessoryCard,
) {
  const g = Spec.fromFixture({
    turnNumber: 3,
    definitions: [
      red,
      a,
      b,
      c,
      attacker,
      relic,
      badge,
      negate,
      remove,
      ...deck,
      ...(oldBadge ? [oldBadge] : []),
    ],
    playerOne: { clash: [attacker], hand: [negate], deck: [red, red, red] },
    playerTwo: {
      hand: [useful, remove],
      deck,
      resource: Array.from({ length: resources }, () => red),
      oblivion: Array.from({ length: debt }, () => relic),
      accessory: oldBadge ? [oldBadge] : [],
    },
  });
  // Explicit decks send unused fixture padding to Oblivion. Keep only arranged debt.
  for (const card of Object.values(g.state.cards)) {
    if (
      card.controller === "player-two" &&
      card.zone === "oblivion" &&
      card.definitionId !== relic.id
    )
      card.zone = "banished";
  }
  g.state.oblivionOrder["player-two"] = g.state.oblivionOrder["player-two"].filter(
    (id) => g.state.cards[id].zone === "oblivion",
  );
  return g;
}
function settle(g: Spec) {
  g.resolveTriggerOrder();
  while (g.state.responseWindow && !g.state.pendingChoices.length) {
    g.asPlayer(g.state.responseWindow.openFor).passRound();
    g.resolveTriggerOrder();
  }
  g.resolveTriggerOrder();
}
function start(g: Spec) {
  g.playerOne.attack(attacker, g.playerTwo.contender());
  g.playerTwo.respond(useful);
  settle(g);
}
function reveal(g: Spec, yes = true) {
  const q = g.state.pendingChoices[0];
  g.run({
    type: "resolveChoice",
    playerId: q.playerId,
    choiceId: q.id,
    optionId: yes ? "yes" : "no",
  });
  settle(g);
}
function choose(g: Spec, label: string) {
  const q = g.state.pendingChoices[0];
  if (q.kind !== "modal") throw new Error("Expected selection");
  const o = q.options.find((o) => o.label === label);
  if (!o) throw new Error(`Missing ${label}`);
  g.run({ type: "resolveChoice", playerId: q.playerId, choiceId: q.id, optionId: o.id });
  settle(g);
}
function tokens(g: Spec) {
  return Object.values(g.state.cards).filter(
    (card) =>
      card.isToken &&
      !card.tokenLeftPlay &&
      getDefinition(g.state, card.instanceId).name === "Badge",
  );
}
function stats(g: Spec, card: AcClashCard) {
  const id = g.playerTwo.at(card, "clash").instanceId;
  return [effectiveAttack(g.state, id), effectiveDefense(g.state, id)];
}
function ready(g: Spec) {
  return Object.values(g.state.cards).filter(
    (card) => card.controller === "player-two" && card.zone === "resource" && card.ready,
  ).length;
}
it("uses the three-card reveal, optional red discount, and Counter - Attack", () => {
  expect(useful).toMatchObject({
    cardType: "action",
    subtype: "quick",
    cost: { total: 4, pips: { red: 3 } },
    counterTags: ["counter-attack"],
  });
  expect(useful.text).toContain("top three");
  expect(useful.text).toContain("combined initial resource cost");
});
it("reveals three, puts two different Alpha Hunters into play, creates two Badges, and buffs each +2/+2", () => {
  const g = fixture();
  start(g);
  expect(g.state.moveLog.filter((l) => l.type === "effect.reveal")).toHaveLength(0);
  reveal(g);
  choose(g, "A");
  choose(g, "B");
  expect(g.state.moveLog.filter((l) => l.type === "effect.reveal")).toHaveLength(3);
  expect(stats(g, a)).toEqual([3, 10]);
  expect(stats(g, b)).toEqual([3, 10]);
  expect(tokens(g)).toHaveLength(2);
  expect(g.playerTwo.at(useful, "banished")).toBeDefined();
  expect(g.state.deckOrder["player-two"].map((id) => g.state.cards[id].definitionId)).toEqual([
    c.id,
    red.id,
    red.id,
  ]);
  for (const token of tokens(g)) {
    expect(token).toMatchObject({ zone: "accessory", ready: true, controller: "player-two" });
    expect(token.attachedTo).toBeUndefined();
    expect(getDefinition(g.state, token.instanceId)).toMatchObject({
      colors: ["red"],
      subtype: "weapon",
      attachCost: { red: 1 },
    });
  }
});
it("declining reveal preserves the deck and still banishes the Action", () => {
  const g = fixture();
  const deck = [...g.state.deckOrder["player-two"]];
  start(g);
  reveal(g, false);
  expect(g.state.deckOrder["player-two"]).toEqual(deck);
  expect(tokens(g)).toHaveLength(0);
  expect(g.playerTwo.at(useful, "banished")).toBeDefined();
});
it("revealing then taking zero leaves the revealed cards in order and creates no Badge", () => {
  const g = fixture();
  const deck = [...g.state.deckOrder["player-two"]];
  start(g);
  reveal(g);
  choose(g, "Done");
  expect(g.state.deckOrder["player-two"]).toEqual(deck);
  expect(tokens(g)).toHaveLength(0);
  expect(g.playerTwo.at(useful, "banished")).toBeDefined();
});
it("one actual entry creates one Badge and a +1/+1 bonus", () => {
  const g = fixture();
  start(g);
  reveal(g);
  choose(g, "B");
  choose(g, "Done");
  expect(tokens(g)).toHaveLength(1);
  expect(stats(g, b)).toEqual([2, 9]);
  expect(g.playerTwo.at(a, "deck")).toBeDefined();
});
it("the bonus counts only newly created Badges", () => {
  const g = fixture(undefined, 0, 4, badge);
  start(g);
  reveal(g);
  choose(g, "A");
  choose(g, "B");
  expect(stats(g, a)).toEqual([3, 10]);
  expect(tokens(g)).toHaveLength(2);
  expect(g.playerTwo.at(badge, "accessory")).toBeDefined();
});
it("an Exclusive Badge that prevents creation yields no stat bonus", () => {
  const exclusive: AcAccessoryCard = { ...badge, keywords: ["exclusive"] };
  const g = fixture(undefined, 0, 4, exclusive);
  start(g);
  reveal(g);
  choose(g, "A");
  choose(g, "B");
  expect(tokens(g)).toHaveLength(0);
  expect(stats(g, a)).toEqual([1, 8]);
  expect(stats(g, b)).toEqual([1, 8]);
});
it.each([0, 1, 2, 3, 4])(
  "reduces only red requirements for %i friendly Oblivion Accessories",
  (debt) => {
    const paid = Math.max(1, 4 - debt);
    const g = fixture(undefined, debt);
    start(g);
    expect(ready(g)).toBe(4 - paid);
    reveal(g, false);
  },
);
it("can decline the cost discount", () => {
  const g = fixture(undefined, 3);
  g.playerOne.attack(attacker, g.playerTwo.contender());
  g.run({
    type: "respond",
    playerId: "player-two",
    cardId: g.playerTwo.at(useful, "hand").instanceId,
    declineSelfCostReduction: true,
  });
  expect(ready(g)).toBe(0);
  settle(g);
  reveal(g, false);
});
it("still requires its generic resource with many Oblivion Accessories", () => {
  const g = fixture(undefined, 4, 0);
  g.playerOne.attack(attacker, g.playerTwo.contender());
  expect(g.playerTwo.respondFail(useful)).toBeTruthy();
  expect(g.playerTwo.at(useful, "hand")).toBeDefined();
});
it("negation prevents reveal, entries, tokens, and final banishment", () => {
  const g = fixture();
  g.playerOne.attack(attacker, g.playerTwo.contender());
  g.playerTwo.respond(useful);
  g.playerOne.respond(negate);
  settle(g);
  expect(g.playerTwo.at(useful, "oblivion")).toBeDefined();
  expect(tokens(g)).toHaveLength(0);
  expect(g.state.moveLog.filter((l) => l.type === "effect.reveal")).toHaveLength(0);
});
it.each([{ deck: [] }, { deck: [a] }, { deck: [a, b] }])("handles a short deck", ({ deck }) => {
  const g = fixture(deck);
  start(g);
  reveal(g);
  expect(g.state.moveLog.filter((l) => l.type === "effect.reveal")).toHaveLength(deck.length);
  if (g.state.pendingChoices.length) choose(g, "Done");
  expect(g.playerTwo.at(useful, "banished")).toBeDefined();
});
it("preserves partial selection and its pending final banish through a save", () => {
  const g = fixture();
  start(g);
  reveal(g);
  choose(g, "A");
  const saved = Spec.fromState(structuredClone(g.state));
  choose(saved, "B");
  expect(tokens(saved)).toHaveLength(2);
  expect(stats(saved, a)).toEqual([3, 10]);
  expect(saved.playerTwo.at(useful, "banished")).toBeDefined();
});
it("simultaneous entries meet each other's Enter conditions", () => {
  const conditioned: AcClashCard = {
    ...a,
    abilities: [
      {
        kind: "triggered",
        text: "Enter with two friendly Clashes: gain a counter",
        trigger: { event: "enterPlay" },
        condition: {
          type: "cardCount",
          target: { type: "card", cardTypes: ["clash"], zones: ["clash"], controller: "friendly" },
          comparison: { operator: "gte", value: 2 },
        },
        effects: [
          { type: "addCounters", target: { type: "source" }, counter: "collection", amount: 1 },
        ],
      },
    ],
  };
  const g = fixture([conditioned, b, c]);
  start(g);
  reveal(g);
  choose(g, "A");
  choose(g, "B");
  expect(g.playerTwo.at(conditioned, "clash").counters.collection).toBe(1);
});
it("both newly entered observers see both simultaneous Clash entries", () => {
  const ability = {
    kind: "triggered",
    text: "A friendly Clash enters: gain a counter",
    trigger: { event: "enterPlay" },
    observer: { controller: "friendly", cardTypes: ["clash"] },
    effects: [
      { type: "addCounters", target: { type: "source" }, counter: "collection", amount: 1 },
    ],
  } as const;
  const first = { ...a, abilities: [ability] };
  const second = { ...b, abilities: [ability] };
  const g = fixture([first, second, c]);
  start(g);
  reveal(g);
  choose(g, "A");
  choose(g, "B");
  expect(g.playerTwo.at(first, "clash").counters.collection).toBe(2);
  expect(g.playerTwo.at(second, "clash").counters.collection).toBe(2);
});
it("excludes illegal entries, ineligible affiliations, and the fourth card", () => {
  const prohibited = { ...a, cannotPutIntoPlay: true };
  const other: AcClashCard = { ...b, affiliation: "harbinger" };
  const expensive = { ...c, cost: { total: 4 } };
  const g = fixture([prohibited, other, expensive, { ...a, id: "useful-fourth", name: "D" }]);
  start(g);
  reveal(g);
  expect(g.state.pendingChoices).toHaveLength(0);
  expect(tokens(g)).toHaveLength(0);
  expect(g.playerTwo.at(useful, "banished")).toBeDefined();
});
it("does not count selected cards as plays or open a Counter - Play window", () => {
  const g = fixture();
  start(g);
  reveal(g);
  choose(g, "A");
  choose(g, "B");
  expect(g.state.cardsPlayedThisTurn["player-two"].clash ?? 0).toBe(0);
  expect(g.state.clashEnteredThisTurn["player-two"]).toBe(2);
  expect(g.state.responseWindow?.kind).not.toBe("counter-play");
});
it("the bonus expires at turn end", () => {
  const g = fixture();
  start(g);
  reveal(g);
  choose(g, "A");
  choose(g, "B");
  g.clashToDamage();
  g.playerOne.endTurn();
  settle(g);
  g.playerTwo.turn("skip");
  expect(stats(g, a)).toEqual([1, 8]);
  g.playerTwo.play(remove);
  settle(g);
  expect(tokens(g)).toHaveLength(0);
  expect(stats(g, a)).toEqual([1, 8]);
});
it("keeps the fixed bonus after newly created Badges leave play", () => {
  const remover: AcClashCard = {
    ...a,
    abilities: [
      {
        kind: "triggered",
        text: "A friendly Accessory token enters: send it to Oblivion",
        trigger: { event: "enterPlay" },
        observer: { controller: "friendly", cardTypes: ["accessory"], tokenOnly: true },
        effects: [{ type: "sendToOblivion", target: { type: "eventCard" } }],
      },
    ],
  };
  const g = fixture([remover, b, c]);
  start(g);
  reveal(g);
  choose(g, "A");
  choose(g, "B");
  expect(tokens(g)).toHaveLength(0);
  expect(stats(g, remover)).toEqual([3, 10]);
  expect(stats(g, b)).toEqual([3, 10]);
});
