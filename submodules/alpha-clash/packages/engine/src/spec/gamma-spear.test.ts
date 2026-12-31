import { expect, it } from "vite-plus/test";
import { getCard } from "@tcg/alpha-clash-cards";
import type { AcActionCard, AcClashCard } from "@tcg/alpha-clash-types";
import { Spec, P1, P2, card } from "../testing/index.ts";

const spear = getCard("ac-ac1-041");
const magnate = getCard("ac-ac1-028");
const bounce: AcActionCard = {
  id: "spear-test-bounce",
  name: "Test bounce",
  cardType: "action",
  subtype: "quick",
  counterTags: ["counter-play"],
  colors: [],
  cost: { total: 0 },
  effects: [{ type: "returnToHand", target: { type: "card", zones: ["clash"], chosen: true } }],
};

it("an activated paragraph keeps its target across every instruction", () => {
  const body: AcClashCard = {
    id: "group-activation",
    name: "Group activation",
    cardType: "clash",
    colors: [],
    cost: { total: 0 },
    attack: 1,
    defense: 5,
    abilities: [
      {
        kind: "activated",
        text: "Buff target twice.",
        cost: { kind: "engage", target: { type: "source" } },
        effects: [
          {
            type: "effectGroup",
            effects: [
              {
                type: "modifyStats",
                target: { type: "card", zones: ["clash"], chosen: true },
                attack: 1,
                defense: 0,
                duration: "endOfTurn",
              },
              {
                type: "modifyStats",
                target: { type: "card", zones: ["clash"], chosen: true },
                attack: 0,
                defense: 2,
                duration: "endOfTurn",
              },
            ],
          },
        ],
      },
    ],
  };
  const g = Spec.fromFixture({ definitions: [body], playerOne: { clash: [body] } });
  g.playerOne.activate(body, 0, g.playerOne.at(body, "clash"));
  settle(g);
  expect(g.playerOne.atk(body)).toBe(2);
  expect(g.playerOne.dfn(body)).toBe(7);
});

function settle(g: Spec) {
  for (let i = 0; i < 30 && g.state.responseWindow && !g.state.pendingChoices.length; i++)
    g.run({ type: "pass", playerId: g.state.responseWindow.openFor });
}

function fixture(response = bounce, action = spear, deck = 2) {
  return Spec.fromFixture({
    definitions: [response, action],
    playerOne: {
      contender: getCard("ac-st-001"),
      hand: [action],
      resource: [getCard("ac-ac1-032")],
      clash: [magnate, card.gur],
      deck,
    },
    playerTwo: { hand: [response], clash: [magnate] },
  });
}

it.each(["non-Magnate", "opponent"])("Gamma Spear rejects a %s target before payment", (target) => {
  const g = fixture();
  const targetId =
    target === "opponent"
      ? g.playerTwo.at(magnate, "clash").instanceId
      : g.playerOne.at(card.gur, "clash").instanceId;
  expect(
    g.fail({
      type: "playCard",
      playerId: P1,
      cardId: g.playerOne.hand(spear).instanceId,
      targetId,
    }),
  ).toBeTruthy();
  expect(g.playerOne.zone(spear)).toBe("hand");
});

it("Gamma Spear requires its target before payment", () => {
  const g = fixture();
  const before = structuredClone(g.state);
  expect(
    g.fail({ type: "playCard", playerId: P1, cardId: g.playerOne.hand(spear).instanceId }),
  ).toBeTruthy();
  expect(g.state).toEqual(before);
});

it("declining Gamma Spear's draw from an empty deck does not lose the game", () => {
  const g = fixture(bounce, spear, 0);
  g.playerOne.play(spear, g.playerOne.at(magnate, "clash"));
  settle(g);
  const choice = g.state.pendingChoices[0]!;
  g.run({ type: "resolveChoice", playerId: P1, choiceId: choice.id, optionId: "no" });
  settle(g);
  expect(g.state.phase.name).not.toBe("complete");
  expect(g.playerOne.handCount()).toBe(0);
});

it.each(["reentry", "control"])("Gamma Spear cancels the paragraph after target %s", (change) => {
  const response: AcActionCard = {
    ...bounce,
    effects:
      change === "reentry"
        ? [
            ...bounce.effects,
            {
              type: "tutor",
              controller: "opponent",
              target: { type: "card", zones: ["hand"], names: [magnate.name] },
              destination: "clash",
            },
          ]
        : [{ type: "takeControl", target: { type: "card", zones: ["clash"], chosen: true } }],
  };
  const g = fixture(response);
  const target = g.playerOne.at(magnate, "clash");
  const before = g.playerOne.atk(target);
  g.playerOne.play(spear, target);
  g.playerTwo.respond(response, target);
  settle(g);
  expect(g.state.cards[target.instanceId]?.zone).toBe("clash");
  expect(g.playerOne.atk(target)).toBe(before);
  expect(g.playerOne.handCount()).toBe(0);
  expect(g.state.pendingChoices).toHaveLength(0);
  expect(g.playerOne.zone(spear)).toBe("oblivion");
});

it("a separate paragraph still resolves after a targeted paragraph fizzles", () => {
  const action: AcActionCard = {
    ...bounce,
    id: "two-paragraphs",
    name: "Two paragraphs",
    subtype: "basic",
    counterTags: [],
    effects: [
      {
        type: "effectGroup",
        effects: [
          {
            type: "modifyStats",
            target: { type: "card", zones: ["clash"], chosen: true },
            attack: 1,
            defense: 0,
            duration: "endOfTurn",
          },
          { type: "draw", controller: "friendly", amount: 1 },
        ],
      },
      { type: "effectGroup", effects: [{ type: "draw", controller: "friendly", amount: 1 }] },
    ],
  };
  const g = fixture(bounce, action);
  const target = g.playerOne.at(magnate, "clash");
  g.playerOne.play(action, target);
  g.playerTwo.respond(bounce, target);
  settle(g);
  // The bounced target plus the independent paragraph's draw. No draw from the first paragraph.
  expect(g.playerOne.handCount()).toBe(2);
  expect(g.playerOne.zone(action)).toBe("oblivion");
});

it.each(["clash", "contender"])(
  "Gamma Spear buffs a friendly Magnate %s and lets its controller decline the draw",
  (zone) => {
    const g = fixture();
    const target = zone === "clash" ? g.playerOne.at(magnate, "clash") : g.playerOne.contender();
    const before = g.playerOne.atk(target);
    g.run({
      type: "playCard",
      playerId: P1,
      cardId: g.playerOne.hand(spear).instanceId,
      targetId: target.instanceId,
    });
    settle(g);
    expect(g.playerOne.atk(target)).toBe(before + 1);
    expect(g.playerOne.handCount()).toBe(0);
    expect(g.state.pendingChoices).toHaveLength(1);
    const choice = g.state.pendingChoices[0]!;
    expect(choice.playerId).toBe(P1);
    g.run({ type: "resolveChoice", playerId: P1, choiceId: choice.id, optionId: "no" });
    settle(g);
    expect(g.playerOne.handCount()).toBe(0);
    expect(g.playerOne.zone(spear)).toBe("oblivion");
  },
);

it("Gamma Spear's optional draw resumes after saving and restoring a pending choice", () => {
  const g = fixture();
  g.run({
    type: "playCard",
    playerId: P1,
    cardId: g.playerOne.hand(spear).instanceId,
    targetId: g.playerOne.at(magnate, "clash").instanceId,
  });
  settle(g);
  expect(g.state.pendingChoices).toHaveLength(1);
  const restored = Spec.fromState(structuredClone(g.state));
  const choice = restored.state.pendingChoices[0]!;
  restored.run({ type: "resolveChoice", playerId: P1, choiceId: choice.id, optionId: "yes" });
  settle(restored);
  expect(restored.playerOne.handCount()).toBe(1);
  expect(restored.playerOne.zone(spear)).toBe("oblivion");
  expect(restored.state.pendingChoices).toHaveLength(0);
});

it("Gamma Spear does not draw or offer a draw when its sole target leaves play in response (605.2h)", () => {
  const g = fixture();
  const targetId = g.playerOne.at(magnate, "clash").instanceId;
  g.run({ type: "playCard", playerId: P1, cardId: g.playerOne.hand(spear).instanceId, targetId });
  g.run({ type: "respond", playerId: P2, cardId: g.playerTwo.hand(bounce).instanceId, targetId });
  settle(g);
  expect(g.playerOne.zone(magnate)).toBe("hand");
  expect(g.playerOne.handCount()).toBe(1);
  expect(g.state.pendingChoices).toHaveLength(0);
  expect(g.playerOne.zone(spear)).toBe("oblivion");
});
