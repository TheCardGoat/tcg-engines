import { expect, it } from "vite-plus/test";
import { getCard } from "@tcg/alpha-clash-cards";
import type {
  AcAccessoryCard,
  AcActionCard,
  AcClashCard,
  AcContenderCard,
} from "@tcg/alpha-clash-types";
import { hasKeyword } from "../../index.ts";
import { Spec } from "../../testing/index.ts";
const dragon = getCard("ac-ac4-040");
const hero: AcContenderCard = {
  id: "dragon-hero",
  name: "Hero",
  cardType: "contender",
  colors: [],
  health: 30,
  attack: 0,
  defense: 0,
};
const weapon: AcAccessoryCard = {
  id: "dragon-weapon",
  name: "Contender Weapon",
  cardType: "accessory",
  subtype: "contender-weapon",
  colors: [],
  cost: { total: 0 },
  attachCost: {},
};
const payment: AcAccessoryCard = { ...weapon, id: "dragon-payment", name: "Payment" };
const second: AcAccessoryCard = { ...weapon, id: "dragon-second", name: "Second Payment" };
const normal: AcAccessoryCard = {
  ...weapon,
  id: "dragon-normal",
  name: "Normal Weapon",
  subtype: "weapon",
};
const resource: AcActionCard = {
  id: "dragon-resource",
  name: "Resource",
  cardType: "action",
  subtype: "basic",
  colors: [],
  cost: { total: 0 },
  effects: [],
};
const deckCards: AcActionCard[] = Array.from({ length: 6 }, (_, n) => ({
  ...resource,
  id: `dragon-card-${n}`,
  name: `Card ${n}`,
}));
function game(
  deck = [deckCards[0], deckCards[1], weapon, normal, deckCards[2], deckCards[3]],
  hand = [payment],
  oblivion = [weapon],
) {
  return Spec.fromFixture({
    definitions: [hero, weapon, payment, second, normal, resource, ...deckCards],
    playerOne: { contender: hero, clash: [dragon], deck, hand, oblivion },
    playerTwo: { contender: hero, oblivion: [weapon] },
  });
}
function settle(g: Spec) {
  while (g.state.responseWindow && !g.state.pendingChoices.length)
    g.asPlayer(g.state.responseWindow.openFor).passRound();
}
function answer(g: Spec, optionId: string) {
  const c = g.state.pendingChoices[0];
  if (!c) throw new Error("Missing choice");
  g.run({ type: "resolveChoice", playerId: c.playerId, choiceId: c.id, optionId });
  settle(g);
}
function choose(g: Spec, label: string) {
  const c = g.state.pendingChoices[0];
  if (!c || c.kind !== "modal") throw new Error("Missing modal choice");
  const option = c.options.find((o) => o.label === label);
  if (!option) throw new Error(`Missing option ${label}`);
  answer(g, option.id);
}
function finishOrder(g: Spec) {
  while (g.state.pendingChoices[0]?.kind === "modal") {
    const c = g.state.pendingChoices[0];
    if (c.kind !== "modal") break;
    answer(g, c.options[0].id);
  }
}
function start(g: Spec) {
  g.playerOne.attack(dragon, g.playerTwo.contender());
  settle(g);
}
function hit(g: Spec) {
  start(g);
  if (g.state.pendingChoices.length) {
    choose(g, "Take no card");
    finishOrder(g);
  }
  g.clashToDamage();
  settle(g);
}
it("Dragonforce has Flight and looks at only the top five cards", () => {
  const g = game([...deckCards.slice(0, 5), weapon]);
  start(g);
  const c = g.state.pendingChoices[0];
  expect(hasKeyword(g.state, g.playerOne.at(dragon, "clash").instanceId, "flight")).toBe(true);
  if (!c || c.kind !== "modal") throw new Error("Missing choice");
  expect(c.options.some((o) => o.label === weapon.name)).toBe(false);
  finishOrder(g);
  expect(g.playerOne.handCount()).toBe(1);
  expect(g.state.deckOrder["player-one"][0]).toBe(g.playerOne.at(weapon, "deck").instanceId);
  expect(g.state.moveLog.filter((e) => e.type === "effect.reveal")).toHaveLength(0);
});
it("Dragonforce takes a Contender Weapon, reveals only that card, and orders the rest on the bottom", () => {
  const g = game();
  start(g);
  choose(g, weapon.name);
  for (const card of [deckCards[2], normal, deckCards[0], deckCards[1]])
    choose(g, `${card.name}: bottom of deck`);
  expect(g.playerOne.handCount()).toBe(2);
  expect(g.state.deckOrder["player-one"].map((id) => g.state.cards[id].definitionId)).toEqual([
    deckCards[3].id,
    deckCards[2].id,
    normal.id,
    deckCards[0].id,
    deckCards[1].id,
  ]);
  const logs = g.state.moveLog.filter((e) => e.type === "effect.reveal");
  expect(logs).toHaveLength(1);
  expect(logs[0].public).toBe(true);
  expect(logs[0].message).toContain(weapon.name);
});
it("Dragonforce permits declining the take and orders all five looked-at cards", () => {
  const g = game();
  start(g);
  choose(g, "Take no card");
  for (const card of [weapon, normal, deckCards[2], deckCards[1], deckCards[0]])
    choose(g, `${card.name}: bottom of deck`);
  expect(g.playerOne.handCount()).toBe(1);
  expect(g.state.deckOrder["player-one"][0]).toBe(g.playerOne.at(deckCards[3], "deck").instanceId);
  expect(g.state.moveLog.filter((e) => e.type === "effect.reveal")).toHaveLength(0);
});
it("Normal Weapons are not eligible for Dragonforce's top-five pick", () => {
  const g = game();
  start(g);
  const c = g.state.pendingChoices[0];
  if (!c || c.kind !== "modal") throw new Error("Missing choice");
  expect(c.options.some((o) => o.label === normal.name)).toBe(false);
});
it("Dragonforce looks at as many cards as a short deck contains", () => {
  const g = game([weapon, deckCards[0]]);
  start(g);
  choose(g, weapon.name);
  choose(g, `${deckCards[0].name}: bottom of deck`);
  expect(g.state.deckOrder["player-one"]).toHaveLength(1);
  expect(g.playerOne.handCount()).toBe(2);
});
it("An empty deck offers no top-five choice and does not cause a draw loss", () => {
  const g = game([]);
  start(g);
  expect(g.state.pendingChoices).toHaveLength(0);
  expect(g.state.phase.name).not.toBe("complete");
});
it("The picked-card and remainder-order choices survive saved-state copies", () => {
  const g = game();
  start(g);
  choose(g, weapon.name);
  const copy = Spec.fromState(structuredClone(g.state));
  finishOrder(g);
  finishOrder(copy);
  expect(copy.state).toEqual(g.state);
});
it("Clash damage to a Contender permits a selected Contender Weapon discard and return", () => {
  const g = game([]);
  hit(g);
  answer(g, "yes");
  const target = g.playerOne.at(weapon, "oblivion");
  answer(g, target.instanceId);
  expect(g.zone(target)).toBe("hand");
  expect(g.playerOne.zone(payment)).toBe("oblivion");
  expect(g.state.discardedThisTurn["player-one"]).toBe(1);
});
it("Declining Dragonforce's damage trigger pays no discard", () => {
  const g = game([]);
  hit(g);
  answer(g, "no");
  expect(g.playerOne.zone(payment)).toBe("hand");
  expect(g.playerOne.zone(weapon)).toBe("oblivion");
});
it("The return target is chosen before payment and cannot be the newly discarded card", () => {
  const g = game([], [payment, second]);
  hit(g);
  answer(g, "yes");
  const c = g.state.pendingChoices[0];
  if (!c || c.kind !== "target") throw new Error("Missing target choice");
  expect(c.candidates).not.toContain(g.playerOne.at(payment, "hand").instanceId);
  const target = g.playerOne.at(weapon, "oblivion");
  answer(g, target.instanceId);
  const discardChoice = g.state.pendingChoices[0];
  if (!discardChoice || discardChoice.kind !== "target") throw new Error("Missing discard choice");
  expect(discardChoice.discard).toBeTruthy();
  answer(g, g.playerOne.at(second, "hand").instanceId);
  expect(g.zone(target)).toBe("hand");
  expect(g.playerOne.zone(second)).toBe("oblivion");
  expect(g.playerOne.zone(payment)).toBe("hand");
});
it("A required discard choice rejects normal Weapons and the wrong player without changes", () => {
  const g = game([], [payment, second, normal]);
  hit(g);
  answer(g, "yes");
  answer(g, g.playerOne.at(weapon, "oblivion").instanceId);
  const c = g.state.pendingChoices[0];
  if (!c) throw new Error("Missing discard choice");
  const before = structuredClone(g.state);
  expect(
    g.fail({
      type: "resolveChoice",
      playerId: c.playerId,
      choiceId: c.id,
      optionId: g.playerOne.at(normal, "hand").instanceId,
    }),
  ).toBeTruthy();
  expect(g.state).toEqual(before);
  expect(
    g.fail({
      type: "resolveChoice",
      playerId: "player-two",
      choiceId: c.id,
      optionId: g.playerOne.at(payment, "hand").instanceId,
    }),
  ).toBeTruthy();
  expect(g.state).toEqual(before);
});
it("Without a Contender Weapon in hand, Dragonforce does not return the chosen card", () => {
  const g = game([], [normal]);
  hit(g);
  answer(g, "yes");
  answer(g, g.playerOne.at(weapon, "oblivion").instanceId);
  expect(g.playerOne.zone(weapon)).toBe("oblivion");
  expect(g.playerOne.zone(normal)).toBe("hand");
  expect(g.state.discardedThisTurn["player-one"]).toBe(0);
});
it("Without an Oblivion target, Dragonforce cannot discard a Weapon and return it to itself", () => {
  const g = game([], [payment], []);
  hit(g);
  answer(g, "yes");
  expect(g.state.pendingChoices).toHaveLength(0);
  expect(g.playerOne.zone(payment)).toBe("hand");
});
it("An opposing Oblivion Weapon is not a legal return target", () => {
  const g = game([]);
  hit(g);
  answer(g, "yes");
  const c = g.state.pendingChoices[0];
  if (!c || c.kind !== "target") throw new Error("Missing target choice");
  expect(c.candidates).not.toContain(g.playerTwo.at(weapon, "oblivion").instanceId);
});
it("A copied discard choice preserves the original return target and subtype filter", () => {
  const g = game([], [payment, second, normal]);
  hit(g);
  answer(g, "yes");
  answer(g, g.playerOne.at(weapon, "oblivion").instanceId);
  const copy = Spec.fromState(structuredClone(g.state));
  for (const current of [g, copy]) answer(current, current.playerOne.at(second, "hand").instanceId);
  expect(copy.state).toEqual(g.state);
});
it("Fully absorbed Contender damage does not enable Dragonforce's discard-and-return trigger", () => {
  const defender: AcContenderCard = { ...hero, id: "dragon-defender", defense: 4 };
  const g = Spec.fromFixture({
    definitions: [hero, defender, weapon, payment],
    playerOne: { contender: hero, clash: [dragon], deck: [], hand: [payment], oblivion: [weapon] },
    playerTwo: { contender: defender },
  });
  hit(g);
  expect(g.state.pendingChoices).toHaveLength(0);
  expect(g.playerOne.zone(payment)).toBe("hand");
});
it("Dealing clash damage to a Clash does not enable the Contender-only trigger", () => {
  const victim: AcClashCard = {
    id: "dragon-victim",
    name: "Victim",
    cardType: "clash",
    colors: [],
    cost: { total: 0 },
    attack: 0,
    defense: 6,
  };
  const g = Spec.fromFixture({
    definitions: [hero, victim, weapon, payment],
    playerOne: { contender: hero, clash: [dragon], deck: [], hand: [payment], oblivion: [weapon] },
    playerTwo: { contender: hero, clash: [{ card: victim, ready: false }] },
  });
  g.playerOne.attack(dragon, g.playerTwo.at(victim, "clash"));
  settle(g);
  g.clashToDamage();
  expect(g.state.pendingChoices).toHaveLength(0);
  expect(g.playerOne.zone(payment)).toBe("hand");
});

it("The random discard path also enforces the Contender Weapon subtype filter", () => {
  const action: AcActionCard = {
    ...resource,
    id: "dragon-random-discard",
    effects: [
      {
        type: "discard",
        controller: "friendly",
        amount: 1,
        random: true,
        cardTypes: ["accessory"],
        subtypes: ["contender-weapon"],
      },
    ],
  };
  const g = Spec.fromFixture({
    definitions: [action, payment, normal],
    playerOne: { hand: [action, payment, normal] },
  });
  g.playerOne.playAndResolve(action);
  expect(g.playerOne.zone(payment)).toBe("oblivion");
  expect(g.playerOne.zone(normal)).toBe("hand");
  expect(g.state.discardedThisTurn["player-one"]).toBe(1);
});
