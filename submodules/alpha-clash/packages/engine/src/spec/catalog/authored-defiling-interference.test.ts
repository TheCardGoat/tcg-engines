import { expect, it } from "vite-plus/test";
import { getCard } from "@tcg/alpha-clash-cards";
import type {
  AcActionCard,
  AcClashCard,
  AcContenderCard,
  AcAccessoryCard,
  AcEffect,
} from "@tcg/alpha-clash-types";
import { Spec } from "../../testing/index.ts";
const trap = getCard("ac-ac3-045");
const hero: AcContenderCard = {
  id: "defiling-hero",
  name: "Hero",
  cardType: "contender",
  colors: [],
  health: 30,
  attack: 0,
  defense: 0,
};
const resource: AcActionCard = {
  id: "defiling-resource",
  name: "Resource",
  cardType: "action",
  subtype: "basic",
  colors: ["green", "white", "red"],
  cost: { total: 0 },
  effects: [],
};
const body: AcClashCard = {
  id: "defiling-body",
  name: "Body",
  cardType: "clash",
  colors: ["green"],
  cost: { total: 3 },
  attack: 5,
  defense: 10,
};
const cancel: AcActionCard = {
  ...resource,
  id: "defiling-cancel",
  name: "Cancel",
  subtype: "quick",
  counterTags: ["counter-trap", "counter-play"],
  effects: [{ type: "negate" }],
};
const bounce: AcActionCard = {
  ...cancel,
  id: "defiling-bounce",
  name: "Bounce",
  effects: [
    { type: "returnToHand", target: { type: "card", zones: ["standby", "clash"], chosen: true } },
  ],
};
const reset: AcActionCard = {
  ...cancel,
  id: "defiling-reset",
  name: "Reset",
  effects: [
    {
      type: "returnToHand",
      target: { type: "card", cardTypes: ["clash"], controller: "friendly", zones: ["clash"] },
    },
    {
      type: "tutor",
      controller: "friendly",
      target: { type: "card", cardTypes: ["clash"], zones: ["hand"] },
      destination: "clash",
      amount: 2,
    },
  ],
};
function game(card = body, count = 2, setOnTurn = 1, reply = cancel, response = trap) {
  return Spec.fromFixture({
    turnNumber: 3,
    definitions: [hero, resource, body, card, cancel, bounce, reset, reply, response],
    playerOne: {
      contender: hero,
      hand: [card, resource, cancel, bounce, reset],
      clash: [body],
      resource: [resource, resource, resource, resource],
      deck: [resource, resource],
    },
    playerTwo: {
      contender: hero,
      clash: [body],
      accessory: [{ card: response, faceDown: true, setOnTurn }],
      resource: Array.from({ length: count }, () => resource),
      hand: [body, cancel, bounce, reset],
      deck: [resource, resource],
    },
  });
}
function settle(g: Spec) {
  for (
    let n = 0;
    n < 40 &&
    g.state.responseWindow &&
    !g.state.pendingChoices.length &&
    g.state.phase.name !== "complete";
    n++
  )
    g.asPlayer(g.state.responseWindow.openFor).passRound();
}
function begin(g: Spec, card = body) {
  const incoming = g.playerOne.play(card);
  g.playerTwo.respond(trap);
  return incoming;
}
function land(g: Spec, id: string) {
  for (let n = 0; n < 12 && g.state.cards[id].zone === "standby" && g.state.responseWindow; n++)
    g.asPlayer(g.state.responseWindow.openFor).passRound();
  expect(g.state.cards[id].zone).toBe("clash");
}
it.each([0, 1, 3, 4])("reduces only the entering card's attack by its initial cost %i", (cost) => {
  const card: AcClashCard = { ...body, id: `defiling-cost-${cost}`, cost: { total: cost } };
  const g = game(card);
  const incoming = begin(g, card);
  settle(g);
  expect(g.playerOne.atk(incoming)).toBe(5 - cost);
  expect(g.playerOne.dfn(incoming)).toBe(10);
  expect(g.playerOne.atk(g.playerOne.at(body, "clash"))).toBe(5);
  expect(g.playerTwo.atk(g.playerTwo.at(body, "clash"))).toBe(5);
  expect(g.playerTwo.at(trap, "oblivion").zone).toBe("oblivion");
  expect(
    Object.values(g.state.cards).filter(
      (c) => c.controller === "player-two" && c.zone === "resource" && c.ready,
    ),
  ).toHaveLength(0);
});
it("uses initial cost instead of the discounted amount paid", () => {
  const card: AcClashCard = {
    ...body,
    id: "defiling-discount",
    selfCostReduction: { condition: { type: "portal", open: false }, amount: 2 },
  };
  const g = game(card);
  const incoming = begin(g, card);
  settle(g);
  expect(g.playerOne.atk(incoming)).toBe(2);
  expect(
    Object.values(g.state.cards).filter(
      (c) => c.controller === "player-one" && c.zone === "resource" && c.ready,
    ),
  ).toHaveLength(3);
});
it.each(["safeguard", "fortitude"] as const)(
  "respects %s for the non-targeting entering-card effect",
  (keyword) => {
    const card: AcClashCard = { ...body, id: `defiling-${keyword}`, keywords: [keyword] };
    const g = game(card);
    const incoming = begin(g, card);
    settle(g);
    expect(g.playerOne.atk(incoming)).toBe(keyword === "fortitude" ? 5 : 2);
  },
);
it.each([
  [1, 1],
  [2, 3],
])("rejects insufficient resources or same-turn activation (%i,%i)", (count, turn) => {
  const g = game(body, count, turn);
  g.playerOne.play(body);
  expect(g.playerTwo.respondFail(trap)).not.toBe("");
  expect(g.playerTwo.at(trap, "accessory").faceDown).toBe(true);
});
it("cannot answer an Action", () => {
  const g = game();
  g.playerOne.play(resource);
  expect(g.playerTwo.respondFail(trap)).not.toBe("");
});
it("cannot activate during an attack response", () => {
  const g = game();
  g.playerOne.attack(g.playerOne.at(body, "clash"), g.playerTwo.contender());
  expect(g.playerTwo.respondFail(trap)).not.toBe("");
});
it("negating the Trap cancels its delayed modifier", () => {
  const g = game();
  const incoming = begin(g);
  g.playerOne.respond(cancel);
  settle(g);
  expect(g.playerOne.atk(incoming)).toBe(5);
  expect(g.zone(incoming)).toBe("clash");
});
it("removing the answered play before the Trap resolves creates no delayed modifier", () => {
  const g = game();
  const incoming = begin(g);
  g.playerOne.respond(bounce, incoming);
  settle(g);
  expect(g.zone(incoming)).toBe("hand");
  expect(g.playerOne.atk(g.playerOne.at(body, "clash"))).toBe(5);
  expect(g.state.pendingTriggers).toHaveLength(0);
});
it("preserves the delayed effect through saved state", () => {
  const g = game();
  const incoming = begin(g);
  g.playerOne.passRound();
  const saved = Spec.fromState(structuredClone(g.state));
  settle(saved);
  expect(saved.playerOne.atk(saved.state.cards[incoming.instanceId])).toBe(2);
});
it("114.1d: resolves the delayed Enter trigger without a Counter-Play response", () => {
  const g = game();
  const incoming = begin(g);
  land(g, incoming.instanceId);
  expect(g.playerOne.atk(incoming)).toBe(2);
  expect(g.state.responseWindow).toBeNull();
  expect(g.playerOne.respondFail(cancel)).not.toBe("");
});
function pausingResponse(id = "ac-ac3-045"): AcAccessoryCard {
  const original = getCard(id);
  if (original.cardType !== "accessory" || original.subtype !== "trap")
    throw new Error("Expected Trap");
  return {
    ...original,
    id: `defiling-pause-${id}`,
    name: `Pause ${original.name}`,
    effects: original.effects.map(
      (effect): AcEffect =>
        effect.type === "onIncomingClashEnter"
          ? {
              ...effect,
              effects: [
                {
                  type: "optional",
                  prompt: "Return and re-enter the entering cards?",
                  effects: [
                    {
                      type: "returnToHand",
                      target: {
                        type: "card",
                        cardTypes: ["clash"],
                        controller: "opponent",
                        zones: ["clash"],
                      },
                    },
                    {
                      type: "tutor",
                      controller: "opponent",
                      target: { type: "card", cardTypes: ["clash"], zones: ["hand"] },
                      destination: "clash",
                      amount: 2,
                    },
                  ],
                },
                ...effect.effects,
              ],
            }
          : effect,
    ),
  };
}
function answerPause(g: Spec, optionId: string) {
  const choice = g.state.pendingChoices[0];
  if (!choice) throw new Error("Expected delayed choice");
  g.run({ type: "resolveChoice", playerId: choice.playerId, choiceId: choice.id, optionId });
  settle(g);
}
it("does not follow the entering object through removal and re-entry during its paused effect", () => {
  const response = pausingResponse();
  const g = game(body, 2, 1, cancel, response);
  const incoming = g.playerOne.play(body);
  g.playerTwo.respond(response);
  land(g, incoming.instanceId);
  answerPause(g, "yes");
  expect(g.zone(incoming)).toBe("clash");
  expect(g.playerOne.atk(incoming)).toBe(5);
});
it("expires the modifier at the end of the turn", () => {
  const g = game();
  const incoming = begin(g);
  settle(g);
  expect(g.playerOne.atk(incoming)).toBe(2);
  g.playerOne.endTurn();
  settle(g);
  expect(g.playerOne.atk(incoming)).toBe(5);
});

it("rejects the player's own Clash play without paying resources", () => {
  const g = game(body, 4);
  g.playerOne.endTurn();
  settle(g);
  g.playerTwo.pass();
  g.playerTwo.play(body);
  g.playerOne.pass();
  expect(g.playerTwo.respondFail(trap)).not.toBe("");
  expect(g.playerTwo.at(trap, "accessory").faceDown).toBe(true);
});
it("preserves a paused delayed trigger through saved state", () => {
  const response = pausingResponse();
  const g = game(body, 2, 1, cancel, response);
  const incoming = g.playerOne.play(body);
  g.playerTwo.respond(response);
  land(g, incoming.instanceId);
  const saved = Spec.fromState(structuredClone(g.state));
  answerPause(saved, "no");
  expect(saved.playerOne.atk(saved.state.cards[incoming.instanceId])).toBe(2);
});

it.each(["ac-ac1-064", "ac-ac1-110"])(
  "%s applies to a Safeguard entering card without a target declaration",
  (id) => {
    const response = getCard(id);
    const card: AcClashCard = {
      ...body,
      id: `defiling-shared-${id}`,
      cost: { total: 2 },
      keywords: ["safeguard"],
    };
    const g = game(card, 2, 1, cancel, response);
    const incoming = g.playerOne.play(card);
    g.playerTwo.respond(response);
    settle(g);
    expect(g.playerOne.atk(incoming)).toBe(id === "ac-ac1-064" ? 4 : 5);
    expect(g.playerOne.dfn(incoming)).toBe(id === "ac-ac1-064" ? 9 : 8);
  },
);
it.each(["ac-ac1-064", "ac-ac1-110"])(
  "%s stops its Enter effect when the object leaves and returns",
  (id) => {
    const response = pausingResponse(id);
    const card: AcClashCard = { ...body, id: `defiling-reset-${id}`, cost: { total: 2 } };
    const g = game(card, 2, 1, cancel, response);
    const incoming = g.playerOne.play(card);
    g.playerTwo.respond(response);
    land(g, incoming.instanceId);
    answerPause(g, "yes");
    expect(g.zone(incoming)).toBe("clash");
    expect(g.playerOne.atk(incoming)).toBe(5);
    expect(g.playerOne.dfn(incoming)).toBe(10);
  },
);
it("does not attach a delayed effect to a lower play after the answered object leaves Standby", () => {
  if (trap.cardType !== "accessory" || trap.subtype !== "trap") throw new Error("Expected Trap");
  const probe = { ...trap, id: "defiling-probe", name: "Probe", responseCondition: undefined };
  const quick: AcActionCard = { ...cancel, id: "defiling-quick", name: "Quick", effects: [] };
  const g = Spec.fromFixture({
    turnNumber: 3,
    definitions: [hero, body, resource, probe, quick, bounce],
    playerOne: {
      contender: hero,
      hand: [body],
      resource: [resource, resource, resource, resource, resource],
      accessory: [{ card: probe, faceDown: true, setOnTurn: 1 }],
      deck: [resource],
    },
    playerTwo: { contender: hero, hand: [quick, bounce], deck: [resource] },
  });
  const incoming = g.playerOne.play(body);
  const answered = g.playerTwo.at(quick, "hand");
  g.playerTwo.respond(quick);
  g.playerOne.respond(probe);
  g.playerTwo.respond(bounce, answered);
  settle(g);
  expect(g.zone(answered)).toBe("hand");
  expect(g.zone(incoming)).toBe("clash");
  expect(g.playerOne.atk(incoming)).toBe(5);
});
