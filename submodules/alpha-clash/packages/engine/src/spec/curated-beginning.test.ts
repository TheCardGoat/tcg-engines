import { expect, it } from "vite-plus/test";
import {
  accessory,
  action,
  clashCard,
  clashground,
  contender,
  getCard,
} from "@tcg/alpha-clash-cards";
import { effectiveKeywords, previewResourceCost } from "../index.ts";
import { Spec } from "../testing/index.ts";
const beginning = getCard("ac-ac7-171");
const red = getCard("ac-ac2-112");
const body = clashCard({
  id: "beginning-body",
  name: "Body",
  affiliation: "alpha",
  colors: [],
  cost: { total: 0 },
  attack: 1,
  defense: 8,
});
const weapon = accessory({
  id: "beginning-weapon",
  name: "Weapon",
  subtype: "weapon",
  colors: [],
  cost: { total: 0 },
  attachCost: {},
});
function settle(g: Spec) {
  for (let i = 0; i < 40 && g.state.responseWindow && !g.state.pendingChoices.length; i++)
    g.asPlayer(g.state.responseWindow.openFor).passRound();
}
function answer(g: Spec, optionId?: string) {
  const c = g.state.pendingChoices[0];
  if (!c) throw new Error("Expected choice");
  g.run({ type: "resolveChoice", playerId: c.playerId, choiceId: c.id, optionId });
}
function setup() {
  return Spec.fromFixture({
    activePlayer: "player-two",
    definitions: [body, weapon],
    playerOne: {
      health: 20,
      clashground: [beginning],
      clash: [body],
      accessory: [weapon],
      deck: [red, red],
    },
    playerTwo: { clash: [body], accessory: [weapon], deck: [red, red] },
  });
}
it("Beginning declares its optional Clash and Accessory targets before resolving (603.3d)", () => {
  const g = setup();
  g.playerTwo.endTurn();
  settle(g);
  expect(g.state.pendingChoices[0]).toMatchObject({
    kind: "target",
    optional: true,
    triggerTarget: { slot: 0 },
    playerId: "player-one",
  });
  const clash = g.playerTwo.at(body, "clash").instanceId;
  const gear = g.playerOne.at(weapon, "accessory").instanceId;
  answer(g, clash);
  expect(g.state.cards[clash].zone).toBe("clash");
  expect(g.state.pendingChoices[0]).toMatchObject({
    kind: "target",
    optional: true,
    triggerTarget: { slot: 1 },
  });
  answer(g, gear);
  settle(g);
  expect(g.state.cards[clash].zone).toBe("oblivion");
  expect(g.state.cards[gear].zone).toBe("oblivion");
  expect(g.playerOne.health()).toBe(20);
});
it.each(["neither", "clash", "accessory", "both"])(
  "Beginning allows %s targets and checks the number actually sent",
  (which) => {
    const g = setup();
    const clash = g.playerTwo.at(body, "clash").instanceId;
    const gear = g.playerOne.at(weapon, "accessory").instanceId;
    g.playerTwo.endTurn();
    settle(g);
    answer(g, which === "clash" || which === "both" ? clash : undefined);
    const saved = Spec.fromState(JSON.parse(JSON.stringify(g.state)));
    answer(saved, which === "accessory" || which === "both" ? gear : undefined);
    settle(saved);
    expect(saved.state.cards[clash].zone).toBe(
      which === "clash" || which === "both" ? "oblivion" : "clash",
    );
    expect(saved.state.cards[gear].zone).toBe(
      which === "accessory" || which === "both" ? "oblivion" : "accessory",
    );
    expect(saved.playerOne.health()).toBe(which === "both" ? 20 : 18);
  },
);
it("Beginning rejects a Clash in its Accessory slot without changing the first declaration", () => {
  const g = setup();
  g.playerTwo.endTurn();
  settle(g);
  const clash = g.playerTwo.at(body, "clash").instanceId;
  answer(g, clash);
  const c = g.state.pendingChoices[0];
  const before = structuredClone(g.state);
  expect(
    g.fail({ type: "resolveChoice", playerId: c.playerId, choiceId: c.id, optionId: clash }),
  ).toContain("legal candidate");
  expect(g.state).toEqual(before);
  answer(g);
  expect(g.state.cards[clash].zone).toBe("oblivion");
  expect(g.playerOne.health()).toBe(18);
});
it.each(["protected", "banished"])(
  "a %s Clash does not satisfy Beginning's two-card send",
  (kind) => {
    const guarded = clashCard({
      ...body,
      affiliation: "alpha",
      id: "beginning-guarded",
      abilities:
        kind === "protected"
          ? [
              {
                kind: "static",
                text: "Cannot send",
                moveGuard: { target: { type: "self" }, destinations: ["oblivion"] },
              },
            ]
          : [
              {
                kind: "static",
                text: "Banish when leaving",
                banishOnLeave: { target: { type: "self" } },
              },
            ],
    });
    const g = Spec.fromFixture({
      activePlayer: "player-two",
      definitions: [guarded, weapon],
      playerOne: { health: 20, clashground: [beginning], accessory: [weapon], deck: [red] },
      playerTwo: { clash: [guarded] },
    });
    const clash = g.playerTwo.at(guarded, "clash").instanceId;
    const gear = g.playerOne.at(weapon, "accessory").instanceId;
    g.playerTwo.endTurn();
    settle(g);
    answer(g, clash);
    answer(g, gear);
    settle(g);
    expect(g.state.cards[clash].zone).toBe(kind === "protected" ? "clash" : "banished");
    expect(g.state.cards[gear].zone).toBe("oblivion");
    expect(g.playerOne.health()).toBe(18);
  },
);
it.each([0, 3, 10])("Beginning reduces only red pips for %i friendly War Minions", (amount) => {
  const maker = action({
    id: "beginning-maker",
    name: "Mixed tokens",
    colors: [],
    cost: { total: 0 },
    subtype: "basic",
    effects: [
      {
        type: "createTokens",
        amount,
        token: { name: "War Minion", cardType: "clash", attack: 1, defense: 1 },
      },
      {
        type: "createTokens",
        amount: 3,
        controller: "opponent",
        token: { name: "War Minion", cardType: "clash", attack: 1, defense: 1 },
      },
      {
        type: "createTokens",
        amount: 3,
        token: { name: "Eternal Dragon", cardType: "clash", attack: 2, defense: 2 },
      },
    ],
  });
  const discount = Math.min(amount, 7);
  const g = Spec.fromFixture({
    definitions: [maker],
    playerOne: {
      hand: [maker, beginning],
      resource: Array.from({ length: 9 - discount }, () => red),
    },
  });
  g.playerOne.play(maker);
  settle(g);
  const command = {
    type: "playCard" as const,
    playerId: "player-one" as const,
    cardId: g.playerOne.hand(beginning).instanceId,
  };
  const quote = previewResourceCost(g.state, command);
  expect(quote?.total).toBe(9 - discount);
  expect(quote?.pips?.red ?? 0).toBe(7 - discount);
  g.run(command);
  settle(g);
  expect(g.playerOne.at(beginning, "clashground").zone).toBe("clashground");
  expect(g.playerOne.instances(red).every((c) => !c.ready)).toBe(true);
});
it("Beginning's global stats end when it leaves, but its opponent-only lock lasts until its controller's next turn", () => {
  const other = clashground({
    id: "beginning-other",
    name: "Other ground",
    colors: [],
    cost: { total: 0 },
  });
  const hero = contender({
    id: "beginning-hero",
    name: "Hero",
    affiliation: "alpha",
    colors: [],
    health: 30,
    attack: 2,
    defense: 2,
  });
  const g = Spec.fromFixture({
    definitions: [other, hero],
    playerOne: {
      contender: hero,
      hand: [beginning, other],
      resource: Array.from({ length: 9 }, () => red),
      deck: [red, red, red],
    },
    playerTwo: { contender: hero, hand: [other], deck: [red, red, red] },
  });
  g.playerOne.play(beginning);
  settle(g);
  for (const p of [g.playerOne, g.playerTwo]) {
    expect(p.atk(p.contender())).toBe(3);
    expect(p.dfn(p.contender())).toBe(1);
  }
  g.playerOne.play(other);
  settle(g);
  expect(g.playerOne.zone(beginning)).toBe("oblivion");
  for (const p of [g.playerOne, g.playerTwo]) {
    expect(p.atk(p.contender())).toBe(2);
    expect(p.dfn(p.contender())).toBe(2);
  }
  g.playerOne.endTurn();
  settle(g);
  if (g.state.phase.name === "expansion") g.playerTwo.pass();
  const before = structuredClone(g.state);
  expect(g.playerTwo.playFail(other)).toContain("prevents you from playing Clashgrounds");
  expect(g.state).toEqual(before);
  g.playerTwo.endTurn();
  settle(g);
  if (g.state.phase.name === "expansion") g.playerOne.pass();
  g.playerOne.endTurn();
  settle(g);
  if (g.state.phase.name === "expansion") g.playerTwo.pass();
  g.playerTwo.play(other);
  settle(g);
  expect(g.playerTwo.at(other, "clashground").zone).toBe("clashground");
});
it("Beginning's controller chooses and loses health on the opponent's turn too", () => {
  const g = Spec.fromFixture({
    definitions: [body],
    playerOne: { clashground: [beginning], health: 20, clash: [body], deck: [red] },
    playerTwo: { health: 24, deck: [red] },
  });
  g.playerOne.endTurn();
  settle(g);
  expect(g.state.pendingChoices[0]).toMatchObject({ playerId: "player-one", kind: "target" });
  answer(g);
  settle(g);
  expect(g.playerOne.health()).toBe(18);
  expect(g.playerTwo.health()).toBe(24);
});
it("Beginning excludes an opponent's Safeguard but can target its controller's Safeguard card", () => {
  const protectedBody = clashCard({
    ...body,
    affiliation: "alpha",
    id: "beginning-safeguard",
    keywords: ["safeguard"],
  });
  const g = Spec.fromFixture({
    activePlayer: "player-two",
    definitions: [protectedBody],
    playerOne: { clashground: [beginning], clash: [protectedBody], deck: [red] },
    playerTwo: { clash: [protectedBody] },
  });
  g.playerTwo.endTurn();
  settle(g);
  expect(g.state.pendingChoices[0]).toMatchObject({
    kind: "target",
    candidates: [g.playerOne.at(protectedBody, "clash").instanceId],
  });
});
it("Cataclysmic Surge explicitly lets the active opponent choose their own penalty", () => {
  const surge = getCard("ac-ac7-200");
  const g = Spec.fromFixture({
    playerOne: { health: 20, clashground: [surge], deck: [red] },
    playerTwo: { health: 25, hand: [red], deck: [red] },
  });
  g.playerOne.endTurn();
  settle(g);
  const c = g.state.pendingChoices[0];
  expect(c).toMatchObject({ kind: "modal", playerId: "player-two" });
  if (c?.kind !== "modal") throw new Error("Expected penalty choice");
  const option = c.options.find((o) => o.label === "Lose one health");
  if (!option) throw new Error("Missing health choice");
  answer(g, option.id);
  settle(g);
  expect(g.playerOne.health()).toBe(20);
  expect(g.playerTwo.health()).toBe(24);
});
it("Edge of Dominion explicitly lets the active opponent choose their own Clash", () => {
  const edge = getCard("ac-ac7-074");
  const g = Spec.fromFixture({
    definitions: [body],
    playerOne: { clashground: [edge], clash: [body], deck: [red] },
    playerTwo: { clash: [body], deck: [red] },
  });
  const id = g.playerTwo.at(body, "clash").instanceId;
  g.playerOne.endTurn();
  settle(g);
  expect(g.state.pendingChoices[0]).toMatchObject({
    kind: "target",
    playerId: "player-two",
    candidates: [id],
  });
  answer(g, id);
  expect(effectiveKeywords(g.state, id)).toContain("daunting");
  expect(effectiveKeywords(g.state, g.playerOne.at(body, "clash").instanceId)).not.toContain(
    "daunting",
  );
});
it("Beginning cancels its paragraph when an earlier trigger removes both declared targets", () => {
  const remover = clashCard({
    ...body,
    affiliation: "alpha",
    id: "beginning-remover",
    name: "Remover",
    abilities: [
      {
        kind: "triggered",
        text: "Return the candidates",
        trigger: { event: "startOfTurn" },
        effects: [
          {
            type: "returnToHand",
            target: { type: "card", zones: ["clash", "accessory"], excludeSelf: true },
          },
        ],
      },
    ],
  });
  const g = Spec.fromFixture({
    activePlayer: "player-two",
    definitions: [remover, body, weapon],
    playerOne: {
      health: 20,
      clashground: [beginning],
      clash: [remover],
      accessory: [weapon],
      deck: [red],
    },
    playerTwo: { clash: [body] },
  });
  const clash = g.playerTwo.at(body, "clash").instanceId;
  const gear = g.playerOne.at(weapon, "accessory").instanceId;
  g.playerTwo.endTurn();
  settle(g);
  const c = g.state.pendingChoices[0];
  if (c?.kind !== "modal" || !c.triggerOrder) throw new Error("Expected ordering");
  const first = c.options.find((o) => o.label.includes("Return the candidates"));
  if (!first) throw new Error("Missing remover");
  answer(g, first.id);
  answer(g, clash);
  answer(g, gear);
  settle(g);
  expect(g.state.cards[clash].zone).toBe("hand");
  expect(g.state.cards[gear].zone).toBe("hand");
  expect(g.playerOne.health()).toBe(20);
});
it("Beginning sends a friendly pair simultaneously and preserves its count through owner ordering", () => {
  const g = setup();
  const clash = g.playerOne.at(body, "clash").instanceId;
  const gear = g.playerOne.at(weapon, "accessory").instanceId;
  g.playerTwo.endTurn();
  settle(g);
  answer(g, clash);
  answer(g, gear);
  expect(g.state.cards[clash].zone).toBe("oblivion");
  expect(g.state.cards[gear].zone).toBe("oblivion");
  expect(g.state.pendingChoices[0]).toMatchObject({
    kind: "ordering",
    purpose: "oblivion",
    playerId: "player-one",
  });
  const saved = Spec.fromState(JSON.parse(JSON.stringify(g.state)));
  saved.resolveOblivionOrder();
  settle(saved);
  expect(saved.playerOne.health()).toBe(20);
  expect(saved.state.pendingChoices).toHaveLength(0);
});
