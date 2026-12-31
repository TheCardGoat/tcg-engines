import { expect, it } from "vite-plus/test";
import { getCard, clashCard, action } from "@tcg/alpha-clash-cards";
import { Spec } from "../testing/index.ts";

const moxie = getCard("ac-ac1-019");
const sacrifice = getCard("ac-ac4-108");
const body = clashCard({
  id: "curated-counter-body",
  name: "Incoming body",
  affiliation: "alpha",
  colors: [],
  cost: { total: 0 },
  attack: 1,
  defense: 8,
  abilities: [
    {
      kind: "triggered",
      text: "Enter: gain three health",
      trigger: { event: "enterPlay" },
      effects: [{ type: "gainHealth", controller: "friendly", amount: 3 }],
    },
    {
      kind: "triggered",
      text: "Defeat: gain four health",
      trigger: { event: "defeated" },
      effects: [{ type: "gainHealth", controller: "friendly", amount: 4 }],
    },
  ],
});

it("Controlling the Situation requires its incoming target before payment", () => {
  const controlling = getCard("ac-ac4-080");
  const g = Spec.fromFixture({
    definitions: [body],
    playerOne: { hand: [body] },
    playerTwo: {
      accessory: [{ card: controlling, faceDown: true, setOnTurn: 1 }],
      resource: [controlling],
    },
  });
  const incoming = g.playerOne.play(body);
  const before = structuredClone(g.state);
  expect(g.playerTwo.respondFail(controlling)).toContain("legal target");
  expect(g.state).toEqual(before);
  g.playerTwo.respond(controlling, incoming);
  settle(g);
  expect(g.zone(incoming)).toBe("clash");
  expect(g.ready(incoming)).toBe(false);
});

it("Controlling the Situation cancels its paragraph when the incoming target leaves Standby", () => {
  const controlling = getCard("ac-ac4-080");
  const bounce = action({
    id: "curated-counter-bounce",
    name: "Return incoming card",
    colors: [],
    cost: { total: 0 },
    subtype: "quick",
    counterTags: ["counter-trap"],
    effects: [
      {
        type: "returnToHand",
        target: {
          type: "card",
          zones: ["standby"],
          cardTypes: ["clash"],
          chosen: true,
        },
      },
    ],
  });
  const g = Spec.fromFixture({
    definitions: [body, bounce],
    playerOne: { hand: [body, bounce] },
    playerTwo: {
      clash: [body],
      accessory: [{ card: controlling, faceDown: true, setOnTurn: 1 }],
      resource: [controlling],
    },
  });
  const incoming = g.playerOne.play(body);
  g.playerTwo.respond(controlling, incoming);
  g.playerOne.respond(bounce, incoming);
  settle(g);
  expect(g.zone(incoming)).toBe("hand");
  expect(g.state.pendingChoices).toHaveLength(0);
  expect(g.playerTwo.ready(body)).toBe(true);
  expect(g.playerTwo.at(controlling, "oblivion").faceDown).toBe(false);
});

function settle(g: Spec) {
  for (let i = 0; i < 30 && g.state.responseWindow && !g.state.pendingChoices.length; i++)
    g.asPlayer(g.state.responseWindow.openFor).passRound();
}

function choose(g: Spec, optionId: string) {
  const choice = g.state.pendingChoices[0]!;
  expect(choice.kind).toBe("target");
  g.run({ type: "resolveChoice", playerId: choice.playerId, choiceId: choice.id, optionId });
}

it("Sharpshooter arms an entry replacement without negating the pending play", () => {
  const g = Spec.fromFixture({
    definitions: [body],
    playerOne: { hand: [body], health: 20 },
    playerTwo: {
      accessory: [{ card: moxie, faceDown: true, setOnTurn: 1 }],
      resource: [moxie],
    },
  });
  const incoming = g.playerOne.play(body);
  g.playerTwo.respond(moxie);
  g.playerOne.passRound();
  expect(g.zone(incoming)).toBe("standby");
  expect(
    g.state.standby.find((item) => item.cardId === incoming.instanceId)?.sendInsteadOfEntering,
  ).toBe(true);
  expect(g.state.sentToOblivionThisTurn["player-one"]).toBe(0);
  const copy = Spec.fromState(structuredClone(g.state));
  settle(copy);
  expect(copy.zone(incoming)).toBe("oblivion");
  expect(copy.playerOne.health()).toBe(20);
  expect(copy.state.sentToOblivionThisTurn["player-one"]).toBe(1);
  expect(copy.state.moveLog.some((entry) => entry.type === "effect.negate")).toBe(false);
});

it("Sacrificial Strength chooses its non-targeted send only when it resolves", () => {
  const g = Spec.fromFixture({
    definitions: [body],
    playerOne: { hand: [body] },
    playerTwo: {
      clash: [body, body],
      accessory: [{ card: sacrifice, faceDown: true, setOnTurn: 1 }],
      resource: [
        { card: moxie, ready: false },
        { card: moxie, ready: false },
      ],
    },
  });
  const allies = g.playerTwo.instances(body);
  g.playerOne.play(body);
  g.playerTwo.respond(sacrifice);
  expect(g.state.pendingChoices).toHaveLength(0);
  expect(allies.every((card) => g.zone(card) === "clash")).toBe(true);
  settle(g);
  choose(g, allies[1].instanceId);
  expect(g.zone(allies[0])).toBe("clash");
  expect(g.zone(allies[1])).toBe("oblivion");
  for (const resource of g.playerTwo.instances(moxie).filter((card) => card.zone === "resource"))
    choose(g, resource.instanceId);
  expect(
    g.playerTwo
      .instances(moxie)
      .filter((card) => card.zone === "resource")
      .every((card) => card.ready),
  ).toBe(true);
});

it.each([1, 2])(
  "Sacrificial Strength readies %i available resources with no friendly Clash",
  (count) => {
    const g = Spec.fromFixture({
      definitions: [body],
      playerOne: { hand: [body] },
      playerTwo: {
        accessory: [{ card: sacrifice, faceDown: true, setOnTurn: 1 }],
        resource: Array.from({ length: count }, () => ({ card: moxie, ready: false })),
      },
    });
    g.playerOne.play(body);
    g.playerTwo.respond(sacrifice);
    settle(g);
    for (const resource of g.playerTwo.instances(moxie).filter((card) => card.zone === "resource"))
      choose(g, resource.instanceId);
    expect(
      g.playerTwo
        .instances(moxie)
        .filter((card) => card.zone === "resource")
        .every((card) => card.ready),
    ).toBe(true);
    expect(g.state.pendingChoices).toHaveLength(0);
    expect(g.playerTwo.zone(sacrifice)).toBe("oblivion");
  },
);

it.each([true, false])(
  "Sacrificial Strength excludes unsendable cards and still readies resources; sendable ally=%s",
  (hasAlly) => {
    const guarded = clashCard({
      ...body,
      affiliation: "alpha",
      id: "sacrifice-guarded",
      name: "Unsendable Clash",
      abilities: [
        {
          kind: "static",
          text: "Cannot be sent to Oblivion",
          moveGuard: { target: { type: "self" }, destinations: ["oblivion"] },
        },
      ],
    });
    const g = Spec.fromFixture({
      definitions: [body, guarded],
      playerOne: { hand: [body] },
      playerTwo: {
        clash: hasAlly ? [guarded, body] : [guarded],
        accessory: [{ card: sacrifice, faceDown: true, setOnTurn: 1 }],
        resource: [{ card: moxie, ready: false }],
      },
    });
    g.playerOne.play(body);
    g.playerTwo.respond(sacrifice);
    settle(g);
    const resource = g.playerTwo.at(moxie, "resource");
    const candidate = hasAlly ? g.playerTwo.at(body, "clash").instanceId : resource.instanceId;
    expect(g.state.pendingChoices[0]).toMatchObject({ kind: "target", candidates: [candidate] });
    choose(g, candidate);
    if (hasAlly) {
      expect(g.playerTwo.zone(body)).toBe("oblivion");
      choose(g, resource.instanceId);
    }
    expect(g.playerTwo.zone(guarded)).toBe("clash");
    expect(g.ready(resource)).toBe(true);
  },
);
