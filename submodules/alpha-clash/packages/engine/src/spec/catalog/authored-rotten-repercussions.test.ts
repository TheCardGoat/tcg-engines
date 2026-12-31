import { expect, it } from "vite-plus/test";
import { getCard } from "@tcg/alpha-clash-cards";
import type {
  AcActionCard,
  AcClashCard,
  AcAccessoryCard,
  AcClashgroundCard,
  AcContenderCard,
  AcCardDefinition,
} from "@tcg/alpha-clash-types";
import { Spec } from "../../testing/index.ts";

const rotten = getCard("ac-ac4-058");
const resource: AcActionCard = {
  id: "rotten-resource",
  name: "Resource",
  cardType: "action",
  subtype: "basic",
  colors: ["green"],
  cost: { total: 0 },
  effects: [],
};
const body: AcClashCard = {
  id: "rotten-body",
  name: "Body",
  cardType: "clash",
  colors: ["green"],
  cost: { total: 0 },
  attack: 3,
  defense: 10,
  abilities: [
    {
      kind: "triggered",
      text: "Gain two",
      trigger: { event: "enterPlay" },
      effects: [{ type: "gainHealth", controller: "friendly", amount: 2 }],
    },
    {
      kind: "triggered",
      text: "Draw one",
      trigger: { event: "enterPlay" },
      effects: [{ type: "draw", controller: "friendly", amount: 1 }],
    },
  ],
};
const friendly: AcClashCard = { ...body, id: "rotten-friendly", name: "Friendly" };
const relic: AcAccessoryCard = {
  id: "rotten-relic",
  name: "Relic",
  cardType: "accessory",
  subtype: "relic",
  colors: ["green"],
  cost: { total: 0 },
  abilities: [
    {
      kind: "triggered",
      text: "Gain three",
      trigger: { event: "enterPlay" },
      effects: [{ type: "gainHealth", controller: "friendly", amount: 3 }],
    },
  ],
};
const ground: AcClashgroundCard = {
  id: "rotten-ground",
  name: "Ground",
  cardType: "clashground",
  colors: ["green"],
  cost: { total: 0 },
  abilities: [
    {
      kind: "triggered",
      text: "Gain four",
      trigger: { event: "enterPlay" },
      effects: [{ type: "gainHealth", controller: "friendly", amount: 4 }],
    },
  ],
};
const hero: AcContenderCard = {
  id: "rotten-hero",
  name: "Hero",
  cardType: "contender",
  colors: ["green"],
  health: 30,
  attack: 1,
  defense: 0,
};
const negate: AcActionCard = {
  ...resource,
  id: "rotten-negate",
  subtype: "quick",
  counterTags: ["counter-play"],
  effects: [{ type: "negate" }],
};
const suppress: AcActionCard = {
  ...negate,
  id: "rotten-suppress",
  effects: [
    {
      type: "suppressAbilities",
      target: { type: "card", cardTypes: ["clash"], zones: ["clash"], chosen: true },
    },
  ],
};
function fixture(
  cards: readonly AcClashCard[] = [body],
  accessories: readonly AcAccessoryCard[] = [],
  clashground: readonly AcClashgroundCard[] = [],
  resources: readonly AcCardDefinition[] = Array.from({ length: 5 }, () => resource),
) {
  return Spec.fromFixture({
    turnNumber: 3,
    definitions: [
      resource,
      body,
      friendly,
      hero,
      relic,
      ground,
      negate,
      suppress,
      ...cards,
      ...accessories,
      ...clashground,
      ...resources,
    ],
    playerOne: {
      contender: hero,
      health: 20,
      hand: [rotten],
      clash: [friendly],
      resource: resources,
    },
    playerTwo: {
      contender: hero,
      health: 20,
      hand: [negate, suppress],
      clash: cards,
      accessory: accessories,
      clashground,
    },
  });
}
function settle(g: Spec) {
  g.resolveTriggerOrder();
  while (g.state.responseWindow && !g.state.pendingChoices.length) {
    g.asPlayer(g.state.responseWindow.openFor).passRound();
    g.resolveTriggerOrder();
  }
  g.resolveTriggerOrder();
}
function play(g: Spec, player: "player-one" | "player-two" = "player-two") {
  g.run({
    type: "playCard",
    playerId: "player-one",
    cardId: g.playerOne.at(rotten, "hand").instanceId,
    targetId: player,
  });
  settle(g);
}
function select(g: Spec, text: string) {
  const c = g.state.pendingChoices[0];
  if (c?.kind !== "modal") throw new Error("Missing Enter effect choice");
  const option = c.options.find((o) =>
    text === "Done" ? o.label === "Done" : o.label.includes(text),
  );
  if (!option) throw new Error(`Missing ${text}`);
  g.run({ type: "resolveChoice", playerId: c.playerId, choiceId: c.id, optionId: option.id });
  settle(g);
}
it.each(["player-one", "player-two"] as const)(
  "can select effects controlled by the chosen %s",
  (player) => {
    const g = fixture();
    play(g, player);
    select(g, "Gain two");
    select(g, "Done");
    expect(g.playerOne.health()).toBe(22);
    expect(g.playerTwo.health()).toBe(20);
    expect(g.state.clashEnteredThisTurn).toEqual({ "player-one": 0, "player-two": 0 });
    expect(g.playerTwo.at(body, "clash").controller).toBe("player-two");
  },
);
it("may resolve no effects", () => {
  const g = fixture();
  play(g);
  select(g, "Done");
  expect(g.playerOne.health()).toBe(20);
  expect(g.playerOne.handCount()).toBe(0);
});
it("selects the whole batch before resolving any chosen effect", () => {
  const g = fixture();
  play(g);
  select(g, "Gain two");
  expect(g.playerOne.health()).toBe(20);
  select(g, "Draw one");
  expect(g.playerOne.health()).toBe(22);
  expect(g.playerOne.handCount()).toBe(1);
  expect(g.playerTwo.handCount()).toBe(2);
});
it("offers each Enter effect only once", () => {
  const g = fixture();
  play(g);
  select(g, "Gain two");
  const c = g.state.pendingChoices[0];
  if (c.kind !== "modal") throw new Error("Missing selection");
  expect(c.options.some((o) => o.label.includes("Gain two"))).toBe(false);
});
it("includes Enter effects on Accessories and Clashgrounds", () => {
  const g = fixture([], [relic], [ground]);
  play(g);
  select(g, "Gain four");
  select(g, "Gain three");
  expect(g.playerOne.health()).toBe(27);
  expect(g.playerTwo.health()).toBe(20);
  expect(g.playerTwo.at(relic, "accessory").controller).toBe("player-two");
  expect(g.playerTwo.at(ground, "clashground").controller).toBe("player-two");
});
it("preserves the selected resolution order", () => {
  const loss: AcClashCard = {
    ...body,
    id: "rotten-loss",
    name: "Loss",
    abilities: [
      {
        kind: "triggered",
        text: "Lose five",
        trigger: { event: "enterPlay" },
        effects: [{ type: "loseHealth", controller: "friendly", amount: 5 }],
      },
    ],
  };
  const gain: AcClashCard = {
    ...body,
    id: "rotten-gain",
    name: "Gain",
    abilities: [
      {
        kind: "triggered",
        text: "Gain thirty",
        trigger: { event: "enterPlay" },
        effects: [{ type: "gainHealth", controller: "friendly", amount: 30 }],
      },
    ],
  };
  const g = fixture([loss, gain]);
  play(g);
  select(g, "Gain thirty");
  select(g, "Lose five");
  expect(g.playerOne.health()).toBe(25);
});
it("a selected effect survives its source leaving during an earlier selected effect", () => {
  const kill: AcClashCard = {
    ...body,
    id: "rotten-kill",
    name: "Kill",
    abilities: [
      {
        kind: "triggered",
        text: "Send Body",
        trigger: { event: "enterPlay" },
        effects: [
          {
            type: "sendToOblivion",
            target: {
              type: "card",
              controller: "opponent",
              cardTypes: ["clash"],
              zones: ["clash"],
              exactNames: ["Body"],
            },
          },
        ],
      },
    ],
  };
  const g = fixture([body, kill]);
  play(g);
  select(g, "Send Body");
  select(g, "Draw one");
  select(g, "Done");
  expect(g.playerTwo.at(body, "oblivion")).toBeDefined();
  expect(g.playerOne.handCount()).toBe(1);
});
it("copies Awe Factor as an Enter effect under the caster's control", () => {
  const awe: AcClashCard = {
    ...body,
    id: "rotten-awe",
    name: "Awe",
    abilities: [],
    keywordValues: { "awe-factor": 2 },
  };
  const g = fixture([awe, body]);
  play(g);
  select(g, "Awe Factor 2");
  select(g, "Done");
  expect(g.playerTwo.atk(g.playerTwo.at(body, "clash"))).toBe(1);
  expect(g.playerTwo.atk(g.playerTwo.at(awe, "clash"))).toBe(3);
  expect(g.playerOne.atk(g.playerOne.at(friendly, "clash"))).toBe(3);
});
it("does not include a suppressed printed Enter effect", () => {
  const g = fixture();
  g.run({
    type: "playCard",
    playerId: "player-one",
    cardId: g.playerOne.at(rotten, "hand").instanceId,
    targetId: "player-two",
  });
  g.playerTwo.respond(suppress, g.playerTwo.at(body, "clash"));
  settle(g);
  expect(g.state.pendingChoices).toEqual([]);
  expect(g.playerOne.health()).toBe(20);
});
it("negation prevents selection and all Enter effects", () => {
  const g = fixture();
  g.run({
    type: "playCard",
    playerId: "player-one",
    cardId: g.playerOne.at(rotten, "hand").instanceId,
    targetId: "player-two",
  });
  g.playerTwo.respond(negate);
  settle(g);
  expect(g.state.pendingChoices).toEqual([]);
  expect(g.playerOne.health()).toBe(20);
});
it("retains a partially selected batch in a saved state", () => {
  const g = fixture();
  play(g);
  select(g, "Gain two");
  const copy = Spec.fromState(structuredClone(g.state));
  select(copy, "Done");
  expect(copy.playerOne.health()).toBe(22);
  expect(g.playerOne.health()).toBe(20);
});
it.each([undefined, "bad-player"])(
  "rejects a missing or illegal player before payment: %s",
  (targetId) => {
    const g = fixture();
    const before = structuredClone(g.state);
    expect(
      g.fail({
        type: "playCard",
        playerId: "player-one",
        cardId: g.playerOne.at(rotten, "hand").instanceId,
        targetId,
      }),
    ).toBeTruthy();
    expect(g.state).toEqual(before);
  },
);
it.each([
  { label: "five total resources", resources: [resource, resource, resource, resource] },
  {
    label: "two green pips",
    resources: [
      resource,
      ...Array.from({ length: 4 }, () => ({
        ...resource,
        id: "rotten-red",
        colors: ["red"] as const,
      })),
    ],
  },
])("requires $label", ({ resources }) => {
  const g = fixture(undefined, undefined, undefined, resources);
  const before = structuredClone(g.state);
  expect(
    g.fail({
      type: "playCard",
      playerId: "player-one",
      cardId: g.playerOne.at(rotten, "hand").instanceId,
      targetId: "player-two",
    }),
  ).toBeTruthy();
  expect(g.state).toEqual(before);
});
