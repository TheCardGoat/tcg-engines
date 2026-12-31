import { expect, it } from "vite-plus/test";
import type { AcActionCard, AcClashCard, AcContenderCard } from "@tcg/alpha-clash-types";
import { Spec } from "../testing/index.ts";
const hero: AcContenderCard = {
  id: "target-declaration-hero",
  name: "Hero",
  cardType: "contender",
  colors: [],
  health: 40,
  attack: 0,
  defense: 0,
};
const body: AcClashCard = {
  id: "target-declaration-body",
  name: "Body",
  cardType: "clash",
  colors: [],
  cost: { total: 0 },
  attack: 1,
  defense: 9,
};
const enter: AcClashCard = {
  ...body,
  id: "target-declaration-enter",
  name: "Enter",
  abilities: [
    {
      kind: "triggered",
      text: "Buff target opposing Clash then gain health",
      trigger: { event: "enterPlay" },
      effects: [
        {
          type: "modifyStats",
          target: {
            type: "card",
            controller: "opponent",
            zones: ["clash"],
            cardTypes: ["clash"],
            chosen: true,
          },
          attack: 3,
          defense: 0,
          duration: "endOfTurn",
        },
        { type: "gainHealth", controller: "friendly", amount: 2 },
      ],
    },
  ],
};
function fixture(targets = 1) {
  return Spec.fromFixture({
    definitions: [hero, body, enter],
    playerOne: { contender: hero, health: 20, hand: [enter] },
    playerTwo: { contender: hero, clash: Array.from({ length: targets }, () => body) },
  });
}
function settle(g: Spec) {
  while (g.state.responseWindow && !g.state.pendingChoices.length)
    g.asPlayer(g.state.responseWindow.openFor).passRound();
}
function target(g: Spec, id: string) {
  const c = g.state.pendingChoices[0];
  if (c?.kind !== "target" || !c.triggerTarget) throw new Error("Expected declaration");
  g.run({ type: "resolveChoice", playerId: c.playerId, choiceId: c.id, optionId: id });
}

it("an omitted first target stays omitted while a later required declaration is restored", () => {
  const source: AcClashCard = {
    ...body,
    id: "optional-target-source",
    name: "Optional first target",
    abilities: [
      {
        kind: "triggered",
        text: "May buff a friendly card, then buff an opposing card",
        trigger: { event: "enterPlay" },
        effects: [
          {
            type: "modifyStats",
            attack: 2,
            defense: 0,
            duration: "endOfTurn",
            target: {
              type: "declared",
              index: 0,
              optional: true,
              selector: {
                type: "card",
                controller: "friendly",
                zones: ["clash"],
                cardTypes: ["clash"],
              },
            },
          },
          {
            type: "modifyStats",
            attack: 0,
            defense: 2,
            duration: "endOfTurn",
            target: {
              type: "declared",
              index: 1,
              selector: {
                type: "card",
                controller: "opponent",
                zones: ["clash"],
                cardTypes: ["clash"],
              },
            },
          },
        ],
      },
    ],
  };
  const g = Spec.fromFixture({
    definitions: [source, body],
    playerOne: { hand: [source] },
    playerTwo: { clash: [body] },
  });
  g.playerOne.play(source);
  settle(g);
  const first = g.state.pendingChoices[0]!;
  g.run({ type: "resolveChoice", playerId: first.playerId, choiceId: first.id });
  expect(g.state.pendingChoices[0]).toMatchObject({ triggerTarget: { slot: 1 } });
  const restored = Spec.fromState(JSON.parse(JSON.stringify(g.state)));
  target(restored, restored.playerTwo.at(body, "clash").instanceId);
  expect(restored.playerOne.atk(source)).toBe(1);
  expect(restored.playerTwo.dfn(body)).toBe(11);
  expect(restored.state.pendingChoices).toHaveLength(0);
});

it("a trigger mode remains legal when its only target is optional and unavailable", () => {
  const source: AcClashCard = {
    ...body,
    id: "optional-mode-source",
    name: "Optional target mode",
    abilities: [
      {
        kind: "triggered",
        text: "Choose an optional target mode",
        trigger: { event: "enterPlay" },
        effects: [
          {
            type: "chooseOne",
            options: [
              {
                label: "Optional buff and health",
                effects: [
                  {
                    type: "modifyStats",
                    attack: 2,
                    defense: 0,
                    duration: "endOfTurn",
                    target: {
                      type: "declared",
                      index: 0,
                      optional: true,
                      selector: {
                        type: "card",
                        controller: "opponent",
                        zones: ["clash"],
                        cardTypes: ["clash"],
                      },
                    },
                  },
                  { type: "gainHealth", controller: "friendly", amount: 2 },
                ],
              },
            ],
          },
        ],
      },
    ],
  };
  const g = Spec.fromFixture({
    definitions: [source, hero],
    playerOne: { contender: hero, health: 20, hand: [source] },
  });
  g.playerOne.play(source);
  settle(g);
  const choice = g.state.pendingChoices[0]!;
  expect(choice.kind).toBe("modal");
  g.run({ type: "resolveChoice", playerId: choice.playerId, choiceId: choice.id, optionId: "0" });
  expect(g.playerOne.health()).toBe(22);
  expect(g.state.pendingChoices).toHaveLength(0);
});
it("Enter is played without an early target and declares it after entering", () => {
  const g = fixture(2);
  const source = g.playerOne.play(enter);
  expect(source.zone).toBe("standby");
  expect(g.state.pendingChoices).toHaveLength(0);
  settle(g);
  expect(g.state.cards[source.instanceId].zone).toBe("clash");
  expect(g.playerOne.health()).toBe(20);
  const chosen = g.playerTwo.instances(body).filter((card) => card.zone === "clash")[1];
  target(g, chosen.instanceId);
  expect(g.playerTwo.atk(chosen)).toBe(4);
  expect(g.playerOne.health()).toBe(22);
});
it("a permanent can enter without any legal Enter target; its entire trigger is removed", () => {
  const g = fixture(0);
  const source = g.playerOne.play(enter);
  settle(g);
  expect(g.state.cards[source.instanceId].zone).toBe("clash");
  expect(g.playerOne.health()).toBe(20);
  expect(g.state.pendingChoices).toHaveLength(0);
  expect(g.state.pendingTriggers).toHaveLength(0);
  expect(g.state.placedTriggerCount).toBe(0);
  expect(g.state.moveLog.some((e) => e.type === "trigger.illegal")).toBe(true);
});
it("a saved target declaration resolves once and rejects invalid or wrong-player input", () => {
  const g = fixture();
  g.playerOne.play(enter);
  settle(g);
  const c = g.state.pendingChoices[0];
  if (c.kind !== "target") throw new Error("Expected target");
  const before = structuredClone(g.state);
  g.fail({
    type: "resolveChoice",
    playerId: "player-two",
    choiceId: c.id,
    optionId: c.candidates[0],
  });
  g.fail({ type: "resolveChoice", playerId: "player-one", choiceId: c.id, optionId: "invalid" });
  expect(g.state).toEqual(before);
  const saved = Spec.fromState(structuredClone(g.state));
  target(saved, c.candidates[0]);
  expect(saved.playerOne.health()).toBe(22);
  expect(g.playerOne.health()).toBe(20);
});
it("all simultaneous raw targets are declared before any trigger resolves", () => {
  const buff: AcClashCard = {
    ...enter,
    id: "target-declaration-buff",
    name: "Buff",
    abilities: enter.abilities?.map((a) =>
      a.kind === "triggered"
        ? { ...a, trigger: { event: "dealtNonClashDamage" }, effects: a.effects.slice(0, 1) }
        : a,
    ),
  };
  const remove: AcClashCard = {
    ...body,
    id: "target-declaration-remove",
    name: "Remove",
    abilities: [
      {
        kind: "triggered",
        text: "Remove opposing Clashes",
        trigger: { event: "dealtNonClashDamage" },
        effects: [
          {
            type: "returnToHand",
            target: {
              type: "card",
              controller: "opponent",
              zones: ["clash"],
              cardTypes: ["clash"],
            },
          },
        ],
      },
    ],
  };
  const action: AcActionCard = {
    id: "target-declaration-action",
    name: "Damage",
    cardType: "action",
    subtype: "basic",
    colors: [],
    cost: { total: 0 },
    effects: [
      {
        type: "dealDamage",
        target: { type: "card", controller: "friendly", zones: ["clash"], cardTypes: ["clash"] },
        amount: 1,
        damageType: "non-clash",
      },
    ],
  };
  const g = Spec.fromFixture({
    definitions: [hero, body, buff, remove, action],
    playerOne: { contender: hero, clash: [buff, remove], hand: [action] },
    playerTwo: { contender: hero, clash: [body] },
  });
  const victim = g.playerTwo.at(body, "clash");
  g.playerOne.play(action);
  settle(g);
  const order = g.state.pendingChoices[0];
  if (order.kind !== "modal") throw new Error("Expected order");
  const option = order.options.find((o) => o.label.startsWith("Remove"));
  if (!option) throw new Error("Missing remove");
  g.run({ type: "resolveChoice", playerId: "player-one", choiceId: order.id, optionId: option.id });
  expect(g.state.cards[victim.instanceId].zone).toBe("clash");
  target(g, victim.instanceId);
  expect(g.state.cards[victim.instanceId].zone).toBe("hand");
  expect(g.state.cards[victim.instanceId].temporaryMods).toHaveLength(0);
});

it("the enclosing play's target does not predeclare the new Enter target", () => {
  const g = fixture(2);
  const first = g.playerTwo.at(body, "clash");
  const second = g.playerTwo.instances(body).filter((card) => card.zone === "clash")[1];
  g.playerOne.play(enter, first);
  settle(g);
  target(g, second.instanceId);
  expect(g.playerTwo.atk(first)).toBe(1);
  expect(g.playerTwo.atk(second)).toBe(4);
});
it("a self-target becomes legal only after its source enters play", () => {
  const self: AcClashCard = {
    ...enter,
    id: "target-declaration-self",
    name: "Self target",
    abilities: [
      {
        kind: "triggered",
        text: "Buff target friendly Clash",
        trigger: { event: "enterPlay" },
        effects: [
          {
            type: "modifyStats",
            target: {
              type: "card",
              controller: "friendly",
              zones: ["clash"],
              cardTypes: ["clash"],
              chosen: true,
            },
            attack: 3,
            defense: 0,
            duration: "endOfTurn",
          },
        ],
      },
    ],
  };
  const g = Spec.fromFixture({
    definitions: [hero, self],
    playerOne: { contender: hero, hand: [self] },
    playerTwo: { contender: hero },
  });
  const source = g.playerOne.play(self);
  settle(g);
  target(g, source.instanceId);
  expect(g.playerOne.atk(source)).toBe(4);
});
it("untargeted Counter removal does not create a false target declaration", () => {
  const remove: AcClashCard = {
    ...body,
    id: "target-declaration-untargeted",
    name: "Untargeted removal",
    abilities: [
      {
        kind: "triggered",
        text: "Remove a Toxic Counter from each selected card",
        trigger: { event: "enterPlay" },
        effects: [
          { type: "removeCounters", target: { type: "selected" }, counter: "toxic", amount: 1 },
        ],
      },
    ],
  };
  const g = Spec.fromFixture({
    definitions: [hero, remove],
    playerOne: { contender: hero, hand: [remove] },
    playerTwo: { contender: hero },
  });
  g.playerOne.play(remove);
  settle(g);
  expect(g.state.pendingChoices).toHaveLength(0);
  expect(g.state.pendingTriggers).toHaveLength(0);
});

it("an optional two-slot trigger declares both targets before asking to resolve", () => {
  const two: AcClashCard = {
    ...body,
    id: "target-declaration-two",
    name: "Two targets",
    abilities: [
      {
        kind: "triggered",
        optional: true,
        text: "You may buff two targets",
        trigger: { event: "enterPlay" },
        effects: [
          {
            type: "modifyStats",
            target: {
              type: "declared",
              index: 0,
              selector: {
                type: "card",
                controller: "friendly",
                zones: ["clash"],
                cardTypes: ["clash"],
              },
            },
            attack: 2,
            defense: 0,
            duration: "endOfTurn",
          },
          {
            type: "modifyStats",
            target: {
              type: "declared",
              index: 1,
              selector: {
                type: "card",
                controller: "opponent",
                zones: ["clash"],
                cardTypes: ["clash"],
              },
            },
            attack: 0,
            defense: 2,
            duration: "endOfTurn",
          },
        ],
      },
    ],
  };
  const g = Spec.fromFixture({
    definitions: [hero, body, two],
    playerOne: { contender: hero, clash: [body], hand: [two] },
    playerTwo: { contender: hero, clash: [body] },
  });
  const friendly = g.playerOne.at(body, "clash"),
    opposing = g.playerTwo.at(body, "clash");
  g.playerOne.play(two);
  settle(g);
  target(g, friendly.instanceId);
  expect(g.playerOne.atk(friendly)).toBe(1);
  target(g, opposing.instanceId);
  const choice = g.state.pendingChoices[0];
  expect(choice.kind).toBe("option");
  expect(g.playerTwo.dfn(opposing)).toBe(9);
  const saved = Spec.fromState(structuredClone(g.state));
  saved.run({
    type: "resolveChoice",
    playerId: choice.playerId,
    choiceId: choice.id,
    optionId: "yes",
  });
  expect(saved.playerOne.atk(friendly)).toBe(3);
  expect(saved.playerTwo.dfn(opposing)).toBe(11);
  expect(g.playerOne.atk(friendly)).toBe(1);
});
