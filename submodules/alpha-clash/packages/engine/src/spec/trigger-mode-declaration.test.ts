import { expect, it } from "vite-plus/test";
import type { AcClashCard, AcContenderCard, AcEffect } from "@tcg/alpha-clash-types";
import { Spec } from "../testing/index.ts";
const hero: AcContenderCard = {
  id: "trigger-mode-hero",
  name: "Hero",
  cardType: "contender",
  colors: [],
  health: 40,
  attack: 0,
  defense: 0,
};
const body: AcClashCard = {
  id: "trigger-mode-body",
  name: "Body",
  cardType: "clash",
  colors: [],
  cost: { total: 0 },
  attack: 1,
  defense: 8,
};
const heal: AcEffect = { type: "gainHealth", controller: "friendly", amount: 3 };
const buff: AcEffect = {
  type: "modifyStats",
  target: {
    type: "card",
    controller: "opponent",
    zones: ["clash"],
    cardTypes: ["clash"],
    chosen: true,
  },
  attack: 2,
  defense: 0,
  duration: "endOfTurn",
};
const modal: AcClashCard = {
  ...body,
  id: "trigger-mode-modal",
  name: "Modal",
  abilities: [
    {
      kind: "triggered",
      text: "Choose one: heal or buff target",
      trigger: { event: "enterPlay" },
      effects: [
        {
          type: "chooseOne",
          options: [
            { label: "Heal", effects: [heal] },
            { label: "Buff", effects: [buff] },
          ],
        },
      ],
    },
  ],
};
function fixture(card = modal, opponent = true) {
  return Spec.fromFixture({
    definitions: [hero, body, card],
    playerOne: { contender: hero, health: 20, hand: [card] },
    playerTwo: { contender: hero, clash: opponent ? [body] : [] },
  });
}
function settle(g: Spec) {
  while (g.state.responseWindow && !g.state.pendingChoices.length)
    g.asPlayer(g.state.responseWindow.openFor).passRound();
}
function choose(g: Spec, id: string) {
  const c = g.state.pendingChoices[0];
  if (!c) throw new Error("Expected choice");
  g.run({ type: "resolveChoice", playerId: c.playerId, choiceId: c.id, optionId: id });
}
it("a triggered mode is declared before its selected target and either effect resolves", () => {
  const g = fixture();
  g.playerOne.play(modal);
  settle(g);
  const mode = g.state.pendingChoices[0];
  if (mode.kind !== "modal") throw new Error("Expected mode");
  expect(mode.triggerMode).toBeDefined();
  expect(g.playerOne.health()).toBe(20);
  choose(g, "1");
  const c = g.state.pendingChoices[0];
  if (c.kind !== "target") throw new Error("Expected target");
  expect(c.triggerTarget).toBeDefined();
  expect(g.playerTwo.atk(body)).toBe(1);
  choose(g, g.playerTwo.at(body, "clash").instanceId);
  expect(g.playerTwo.atk(body)).toBe(3);
  expect(g.playerOne.health()).toBe(20);
});
it("choosing an untargeted mode never declares the unused mode's target", () => {
  const g = fixture();
  g.playerOne.play(modal);
  settle(g);
  choose(g, "0");
  expect(g.playerOne.health()).toBe(23);
  expect(g.playerTwo.atk(body)).toBe(1);
  expect(g.state.pendingChoices).toHaveLength(0);
});
it("an illegal mode is absent and cannot be selected; legal option IDs stay stable", () => {
  const g = fixture(modal, false);
  g.playerOne.play(modal);
  settle(g);
  const mode = g.state.pendingChoices[0];
  if (mode.kind !== "modal") throw new Error("Expected mode");
  expect(mode.options.map((o) => o.id)).toEqual(["0"]);
  const before = structuredClone(g.state);
  expect(
    g.fail({ type: "resolveChoice", playerId: mode.playerId, choiceId: mode.id, optionId: "1" }),
  ).toBeTruthy();
  expect(g.state).toEqual(before);
  choose(g, "0");
  expect(g.playerOne.health()).toBe(23);
});
it("having no legal mode removes the whole trigger without executing its earlier instructions", () => {
  const none: AcClashCard = {
    ...modal,
    id: "trigger-mode-none",
    abilities: [
      {
        kind: "triggered",
        text: "Heal then choose one of two targeted buffs",
        trigger: { event: "enterPlay" },
        effects: [
          heal,
          {
            type: "chooseOne",
            options: [
              { label: "First", effects: [buff] },
              { label: "Second", effects: [buff] },
            ],
          },
        ],
      },
    ],
  };
  const g = fixture(none, false);
  g.playerOne.play(none);
  settle(g);
  expect(g.playerOne.health()).toBe(20);
  expect(g.state.pendingChoices).toHaveLength(0);
  expect(g.state.pendingTriggers).toHaveLength(0);
  expect(g.state.placedTriggerCount).toBe(0);
  expect(
    g.state.moveLog.some((e) => e.type === "trigger.illegal" && e.message.includes("mode")),
  ).toBe(true);
});
it("saved mode choices reject a wrong player and resume target declaration without affecting the original", () => {
  const g = fixture();
  g.playerOne.play(modal);
  settle(g);
  const c = g.state.pendingChoices[0];
  const before = structuredClone(g.state);
  expect(
    g.fail({ type: "resolveChoice", playerId: "player-two", choiceId: c.id, optionId: "1" }),
  ).toBeTruthy();
  expect(g.state).toEqual(before);
  const saved = Spec.fromState(structuredClone(g.state));
  choose(saved, "1");
  const target = Spec.fromState(structuredClone(saved.state));
  choose(target, target.playerTwo.at(body, "clash").instanceId);
  expect(target.playerTwo.atk(body)).toBe(3);
  expect(saved.playerTwo.atk(body)).toBe(1);
  expect(g.state.pendingChoices[0].kind).toBe("modal");
});
it("an optional trigger declares its mode first and can decline when it resolves", () => {
  const optional: AcClashCard = {
    ...modal,
    id: "trigger-mode-optional",
    abilities: modal.abilities?.map((a) => (a.kind === "triggered" ? { ...a, optional: true } : a)),
  };
  const g = fixture(optional);
  g.playerOne.play(optional);
  settle(g);
  expect(g.state.pendingChoices[0].kind).toBe("modal");
  choose(g, "0");
  expect(g.playerOne.health()).toBe(20);
  expect(g.state.pendingChoices[0].kind).toBe("option");
  choose(g, "no");
  expect(g.playerOne.health()).toBe(20);
  expect(g.state.pendingChoices).toHaveLength(0);
});
it("mode declaration happens before instructions that precede the mode in the same effect", () => {
  const prefix: AcClashCard = {
    ...modal,
    id: "trigger-mode-prefix",
    abilities: modal.abilities?.map((a) =>
      a.kind === "triggered" ? { ...a, effects: [heal, ...a.effects] } : a,
    ),
  };
  const g = fixture(prefix);
  g.playerOne.play(prefix);
  settle(g);
  expect(g.playerOne.health()).toBe(20);
  choose(g, "1");
  expect(g.playerOne.health()).toBe(20);
  choose(g, g.playerTwo.at(body, "clash").instanceId);
  expect(g.playerOne.health()).toBe(23);
  expect(g.playerTwo.atk(body)).toBe(3);
});

it("a mode requiring a protected move is excluded without renumbering the legal mode", () => {
  const guarded: AcClashCard = {
    ...modal,
    id: "trigger-mode-guarded",
    name: "Guarded modal",
    abilities: [
      {
        kind: "static",
        text: "Cannot be sent to Oblivion",
        moveGuard: { target: { type: "source" }, destinations: ["oblivion"] },
      },
      {
        kind: "triggered",
        text: "Choose one: send or heal",
        trigger: { event: "enterPlay" },
        effects: [
          {
            type: "chooseOne",
            options: [
              {
                label: "Send",
                moveRequirement: { target: { type: "source" }, destination: "oblivion" },
                effects: [{ type: "sendToOblivion", target: { type: "source" } }],
              },
              { label: "Heal", effects: [heal] },
            ],
          },
        ],
      },
    ],
  };
  const g = fixture(guarded);
  g.playerOne.play(guarded);
  settle(g);
  const c = g.state.pendingChoices[0];
  if (c.kind !== "modal") throw new Error("Expected mode");
  expect(c.options.map((o) => o.id)).toEqual(["1"]);
  choose(g, "1");
  expect(g.playerOne.health()).toBe(23);
  expect(g.playerOne.zone(guarded)).toBe("clash");
});
