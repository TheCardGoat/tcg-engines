import { expect, it } from "vite-plus/test";
import { getCard } from "@tcg/alpha-clash-cards";
import type { AcActionCard, AcClashCard } from "@tcg/alpha-clash-types";
import { Spec } from "../testing/index.ts";
const avenger = getCard("ac-ac1-029");
const body: AcClashCard = {
  id: "another-body",
  name: "Other",
  cardType: "clash",
  colors: [],
  cost: { total: 0 },
  attack: 1,
  defense: 8,
};
const resource: AcActionCard = {
  id: "another-resource",
  name: "Green",
  cardType: "action",
  subtype: "basic",
  colors: ["green"],
  cost: { total: 0 },
  effects: [],
};
function fixture(other = true, duplicate = false) {
  return Spec.fromFixture({
    definitions: [body, resource],
    playerOne: {
      hand: [avenger],
      clash: other ? [duplicate ? avenger : body] : [],
      resource: [resource, resource],
    },
    playerTwo: { clash: [body] },
  });
}
function settle(g: Spec) {
  while (g.state.responseWindow && !g.state.pendingChoices.length)
    g.asPlayer(g.state.responseWindow.openFor).pass();
}
function choose(g: Spec, id: string) {
  const c = g.state.pendingChoices[0];
  if (!c) throw new Error("Expected choice");
  g.run({ type: "resolveChoice", playerId: c.playerId, choiceId: c.id, optionId: id });
}
it("The Avenging Guy cannot choose itself as another friendly Clash", () => {
  const g = fixture();
  const source = g.playerOne.play(avenger);
  settle(g);
  const c = g.state.pendingChoices[0];
  if (c.kind !== "target") throw new Error("Expected target");
  expect(c.candidates).toEqual([g.playerOne.at(body, "clash").instanceId]);
  const before = structuredClone(g.state);
  expect(
    g.fail({
      type: "resolveChoice",
      playerId: c.playerId,
      choiceId: c.id,
      optionId: source.instanceId,
    }),
  ).toBeTruthy();
  expect(g.state).toEqual(before);
  choose(g, g.playerOne.at(body, "clash").instanceId);
  expect(g.playerOne.atk(body)).toBe(3);
  expect(g.playerOne.dfn(body)).toBe(9);
  expect(g.playerOne.atk(source)).toBe(0);
});
it("a sole Avenging Guy enters but its illegal Enter effect is removed", () => {
  const g = fixture(false);
  g.playerOne.play(avenger);
  settle(g);
  expect(g.playerOne.zone(avenger)).toBe("clash");
  expect(g.playerOne.atk(avenger)).toBe(0);
  expect(g.state.pendingChoices).toHaveLength(0);
  expect(g.state.moveLog.some((entry) => entry.type === "trigger.illegal")).toBe(true);
});
it("another copy of the same card is eligible", () => {
  const g = fixture(true, true);
  const existing = g.playerOne.at(avenger, "clash");
  const entering = g.playerOne.play(avenger);
  settle(g);
  choose(g, existing.instanceId);
  expect(g.playerOne.atk(existing)).toBe(2);
  expect(g.playerOne.atk(entering)).toBe(0);
});
it("saved another-target declarations retain the exclusion", () => {
  const g = fixture();
  const source = g.playerOne.play(avenger);
  settle(g);
  const saved = Spec.fromState(structuredClone(g.state));
  const c = saved.state.pendingChoices[0];
  const before = structuredClone(saved.state);
  expect(
    saved.fail({
      type: "resolveChoice",
      playerId: c.playerId,
      choiceId: c.id,
      optionId: source.instanceId,
    }),
  ).toBeTruthy();
  expect(saved.state).toEqual(before);
  choose(saved, saved.playerOne.at(body, "clash").instanceId);
  expect(saved.playerOne.atk(body)).toBe(3);
  expect(g.playerOne.atk(body)).toBe(1);
});
const activator: AcClashCard = {
  ...body,
  id: "another-activated",
  abilities: [
    {
      kind: "activated",
      text: "Ready another friendly Clash",
      effects: [
        {
          type: "ready",
          target: {
            type: "card",
            controller: "friendly",
            cardTypes: ["clash"],
            chosen: true,
            excludeSelf: true,
          },
        },
      ],
    },
  ],
};
it("an activated another-target effect rejects self before creating Standby", () => {
  const g = Spec.fromFixture({
    definitions: [activator, body],
    playerOne: { clash: [activator, { card: body, ready: false }] },
  });
  const before = structuredClone(g.state);
  expect(g.playerOne.activateFail(activator, 0, activator)).toBeTruthy();
  expect(g.state).toEqual(before);
  g.playerOne.activate(activator, 0, body);
  settle(g);
  expect(g.playerOne.at(body, "clash").ready).toBe(true);
});
it("broadcast other-card modifiers continue to exclude their source", () => {
  const aura: AcClashCard = {
    ...body,
    id: "another-aura",
    abilities: [
      {
        kind: "static",
        text: "Other friendly Clash cards get +2/+0",
        statMod: {
          target: { type: "card", controller: "friendly", cardTypes: ["clash"], excludeSelf: true },
          attack: 2,
        },
      },
    ],
  };
  const g = Spec.fromFixture({ definitions: [aura, body], playerOne: { clash: [aura, body] } });
  expect(g.playerOne.atk(aura)).toBe(1);
  expect(g.playerOne.atk(body)).toBe(3);
});
it("a re-entered source is a new object eligible for its original queued trigger", () => {
  const probe: AcClashCard = {
    ...body,
    id: "another-reenter",
    name: "Reenter",
    abilities: [
      {
        kind: "triggered",
        text: "Buff another friendly Clash",
        trigger: { event: "enterPlay" },
        effects: [
          {
            type: "modifyStats",
            target: {
              type: "card",
              controller: "friendly",
              cardTypes: ["clash"],
              chosen: true,
              excludeSelf: true,
            },
            attack: 2,
            defense: 0,
            duration: "endOfTurn",
          },
        ],
      },
    ],
  };
  const enter = {
    type: "tutor",
    controller: "friendly",
    target: { type: "card", controller: "friendly", names: ["Reenter"], zones: ["hand"] },
    destination: "clash",
    amount: 1,
  } as const;
  const cycle: AcActionCard = {
    ...resource,
    id: "another-cycle",
    colors: [],
    effects: [
      enter,
      {
        type: "returnToHand",
        target: { type: "card", controller: "friendly", names: ["Reenter"], zones: ["clash"] },
      },
      enter,
    ],
  };
  const g = Spec.fromFixture({ definitions: [cycle, probe], playerOne: { hand: [cycle, probe] } });
  g.playerOne.playAndResolve(cycle);
  if (g.state.pendingChoices[0]?.kind === "modal") g.resolveTriggerOrder();
  const c = g.state.pendingChoices[0];
  if (c?.kind !== "target") throw new Error("Expected original trigger target");
  const current = g.playerOne.at(probe, "clash");
  expect(c.candidates).toEqual([current.instanceId]);
  choose(g, current.instanceId);
  expect(g.playerOne.atk(current)).toBe(3);
  expect(g.state.pendingChoices).toHaveLength(0);
  expect(g.state.moveLog.some((entry) => entry.type === "trigger.illegal")).toBe(true);
});
