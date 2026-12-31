import { expect, it } from "vite-plus/test";
import { action, clashCard, getCard } from "@tcg/alpha-clash-cards";
import { Spec } from "../testing/index.ts";

const binoculars = getCard("ac-ac1-016");
const cheap = getCard("ac-ac1-055");
const expensive = getCard("ac-ac2-121");
const nonPermanent = getCard("ac-ac2-006");
const black = getCard("ac-ac1-019");
const body = clashCard({
  id: "binoculars-host",
  name: "Host",
  affiliation: "alpha",
  colors: [],
  cost: { total: 0 },
  attack: 1,
  defense: 8,
});
function fixture(ready = true, attach = true, deckCards = [cheap, expensive, nonPermanent, black]) {
  const g = Spec.fromFixture({
    definitions: [body],
    playerOne: {
      clash: [body],
      accessory: [{ card: binoculars, ready }],
      resource: [black],
      deck: deckCards,
    },
  });
  if (attach) g.playerOne.attach(binoculars, body);
  const deck = [...g.state.deckOrder["player-one"]];
  g.playerOne.attack(body, g.playerTwo.contender());
  return { g, deck };
}
function answer(g: Spec, optionId: string) {
  const choice = g.state.pendingChoices[0]!;
  g.run({ type: "resolveChoice", playerId: choice.playerId, choiceId: choice.id, optionId });
}
function pick(g: Spec, label: string) {
  const choice = g.state.pendingChoices[0]!;
  if (choice.kind !== "modal") throw new Error("Expected card selection");
  const option = choice.options.find((option) => option.label === label)!;
  answer(g, option.id);
}
function bottom(g: Spec, ids: string[]) {
  const choice = g.state.pendingChoices[0]!;
  g.run({
    type: "resolveChoice",
    playerId: choice.playerId,
    choiceId: choice.id,
    deckOrder: { top: [], bottom: ids },
  });
}

it("Webber's Binoculars reveals only the selected cheap permanent and orders the remainder", () => {
  const { g, deck } = fixture();
  expect(g.state.pendingChoices[0]?.kind).toBe("option");
  answer(g, "yes");
  expect(g.playerOne.at(binoculars, "clash").ready).toBe(false);
  const choice = g.state.pendingChoices[0]!;
  if (choice.kind !== "modal") throw new Error("Expected card selection");
  expect(choice.options.map((option) => option.label)).toEqual([cheap.name, "Take no card"]);
  pick(g, cheap.name);
  expect(g.playerOne.zone(cheap)).toBe("hand");
  expect(g.state.moveLog.filter((entry) => entry.type === "effect.reveal")).toEqual([
    expect.objectContaining({ public: true, message: `${cheap.name} is revealed.` }),
  ]);
  bottom(g, [deck[2]!, deck[1]!]);
  expect(g.state.deckOrder["player-one"]).toEqual([deck[3], deck[2], deck[1]]);
  expect(g.state.pendingChoices).toHaveLength(0);
});

it("Webber's Binoculars may take no card and order all three without revealing them", () => {
  const { g, deck } = fixture();
  answer(g, "yes");
  pick(g, "Take no card");
  bottom(g, [deck[2]!, deck[0]!, deck[1]!]);
  expect(g.state.deckOrder["player-one"]).toEqual([deck[3], deck[2], deck[0], deck[1]]);
  expect(g.state.moveLog.some((entry) => entry.type === "effect.reveal")).toBe(false);
  expect(g.playerOne.handCount()).toBe(0);
});

it("Webber's Binoculars may decline engaging without looking or moving cards", () => {
  const { g, deck } = fixture();
  answer(g, "no");
  expect(g.playerOne.at(binoculars, "clash").ready).toBe(true);
  expect(g.state.deckOrder["player-one"]).toEqual(deck);
  expect(g.state.pendingChoices).toHaveLength(0);
});

it("an already engaged Binoculars cannot offer an impossible engagement payment (605.2b)", () => {
  const { g, deck } = fixture(false);
  expect(g.state.pendingChoices).toHaveLength(0);
  expect(g.state.deckOrder["player-one"]).toEqual(deck);
});

it("unattached Binoculars does not trigger from an unrelated Clash attack", () => {
  const { g } = fixture(true, false);
  expect(g.state.pendingChoices).toHaveLength(0);
  expect(g.playerOne.at(binoculars, "accessory").ready).toBe(true);
});

it("Webber's Binoculars can reveal and take a cheap Accessory", () => {
  const { g, deck } = fixture(true, true, [black, expensive, nonPermanent, cheap]);
  answer(g, "yes");
  pick(g, black.name);
  expect(g.state.cards[deck[0]!].zone).toBe("hand");
  expect(
    g.state.moveLog.filter((entry) => entry.type === "effect.reveal").map((entry) => entry.message),
  ).toEqual([`${black.name} is revealed.`]);
  bottom(g, [deck[2]!, deck[1]!]);
  expect(g.state.deckOrder["player-one"]).toEqual([deck[3], deck[2], deck[1]]);
});

it("Webber's Binoculars orders a short ineligible window without revealing or taking a card", () => {
  const { g, deck } = fixture(true, true, [expensive, nonPermanent]);
  answer(g, "yes");
  bottom(g, [deck[1]!, deck[0]!]);
  expect(g.state.deckOrder["player-one"]).toEqual([deck[1], deck[0]]);
  expect(g.playerOne.handCount()).toBe(0);
  expect(g.state.moveLog.some((entry) => entry.type === "effect.reveal")).toBe(false);
});

it("optional engagement payments in action effects also omit an impossible choice", () => {
  const payment = action({
    id: "binoculars-optional-engage",
    name: "Optional engage fixture",
    colors: [],
    cost: { total: 0 },
    subtype: "basic",
    effects: [
      {
        type: "optional",
        prompt: "Engage to draw?",
        cost: {
          kind: "engage",
          target: { type: "card", controller: "friendly", zones: ["clash"], limit: 1 },
        },
        effects: [{ type: "draw", controller: "friendly", amount: 1 }],
      },
    ],
  });
  const g = Spec.fromFixture({
    definitions: [body, payment],
    playerOne: { hand: [payment], clash: [{ card: body, ready: false }], deck: [cheap] },
  });
  g.playerOne.play(payment);
  for (let i = 0; i < 10 && g.state.responseWindow && !g.state.pendingChoices.length; i++)
    g.asPlayer(g.state.responseWindow.openFor).passRound();
  expect(g.state.pendingChoices).toHaveLength(0);
  expect(g.state.deckOrder["player-one"]).toHaveLength(1);
});
