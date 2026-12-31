import { expect, it } from "vite-plus/test";
import { getCard } from "@tcg/alpha-clash-cards";
import type {
  AcActionCard,
  AcAccessoryCard,
  AcClashCard,
  AcContenderCard,
  AcCardDefinition,
} from "@tcg/alpha-clash-types";
import { Spec } from "../../testing/index.ts";
const heat = getCard("ac-ac4-023");
const hero: AcContenderCard = {
  id: "purging-hero",
  name: "Hero",
  cardType: "contender",
  colors: [],
  health: 30,
  attack: 0,
  defense: 0,
};
const body: AcClashCard = {
  id: "purging-body",
  name: "Clash",
  cardType: "clash",
  colors: [],
  cost: { total: 0 },
  attack: 1,
  defense: 20,
};
const action: AcActionCard = {
  id: "purging-action",
  name: "Action",
  cardType: "action",
  subtype: "basic",
  colors: ["black"],
  cost: { total: 0 },
  effects: [],
};
const relic: AcAccessoryCard = {
  id: "purging-relic",
  name: "Relic",
  cardType: "accessory",
  subtype: "relic",
  colors: [],
  cost: { total: 0 },
};
const negate: AcActionCard = {
  ...action,
  id: "purging-negate",
  name: "Negate",
  subtype: "quick",
  counterTags: ["counter-trap"],
  effects: [{ type: "negate" }],
};
const draw: AcActionCard = {
  ...negate,
  id: "purging-draw",
  name: "Draw",
  effects: [{ type: "draw", controller: "friendly", amount: 1 }],
};
const guard: AcClashCard = {
  ...body,
  id: "purging-guard",
  abilities: [
    {
      kind: "static",
      text: "Hand cards cannot be targeted by opponents",
      targetGuard: {
        opponentsOnly: true,
        target: { type: "card", controller: "friendly", zones: ["hand"] },
      },
    },
  ],
};
function game(
  one: readonly AcCardDefinition[] = [action, relic, body, negate, draw],
  two: readonly AcCardDefinition[] = [action, relic, body],
  resourceCount = 1,
  setOnTurn = 1,
  active: "player-one" | "player-two" = "player-one",
  paid = action,
) {
  return Spec.fromFixture({
    activePlayer: active,
    turnNumber: 3,
    definitions: [hero, body, action, relic, negate, draw, guard, paid, ...one, ...two],
    playerOne: {
      contender: hero,
      clash: [body, guard],
      hand: one,
      resource: [action],
      deck: [relic],
    },
    playerTwo: {
      contender: hero,
      health: 20,
      clash: [body],
      hand: two,
      resource: Array.from({ length: resourceCount }, () => action),
      accessory: [{ card: heat, faceDown: true, setOnTurn }],
      deck: [relic],
    },
  });
}
function attack(g: Spec) {
  const active = g.asPlayer(g.state.activePlayer);
  const other = g.asPlayer(g.state.activePlayer === "player-one" ? "player-two" : "player-one");
  active.attack(active.at(body, "clash"), other.contender());
}
function activate(
  g: Spec,
  paid: AcCardDefinition = action,
  targetId: string | undefined = "player-one",
  ids?: readonly string[],
) {
  g.run({
    type: "respond",
    playerId: "player-two",
    cardId: g.playerTwo.at(heat, "accessory").instanceId,
    targetId,
    discardCostIds: ids ?? [g.playerTwo.at(paid, "hand").instanceId],
  });
}
function settle(g: Spec) {
  while (
    g.state.responseWindow &&
    !g.state.pendingChoices.length &&
    g.state.phase.name !== "complete"
  )
    g.asPlayer(g.state.responseWindow.openFor).passRound();
}
function choose(g: Spec, name: string, playerId: "player-one" | "player-two" = "player-two") {
  const choice = g.state.pendingChoices[0];
  if (!choice || choice.kind !== "modal") throw new Error("Expected hand-card choice");
  const option = choice.options.find((o) => o.label === name);
  if (!option) throw new Error(`Missing ${name}`);
  g.run({ type: "resolveChoice", playerId, choiceId: choice.id, optionId: option.id });
  settle(g);
}
function failure(g: Spec, targetId: string | undefined, ids: readonly string[]) {
  return g.fail({
    type: "respond",
    playerId: "player-two",
    cardId: g.playerTwo.at(heat, "accessory").instanceId,
    targetId,
    discardCostIds: ids,
  });
}
it("pays the discard before Standby and lets the controller choose the opponent's revealed non-Clash", () => {
  const g = game();
  attack(g);
  const paid = g.playerTwo.at(action, "hand");
  const selected = g.playerOne.at(relic, "hand");
  const start = g.state.moveLog.length;
  activate(g);
  expect(g.zone(paid)).toBe("oblivion");
  expect(g.state.discardedThisTurn["player-two"]).toBe(1);
  expect(g.state.pendingChoices).toHaveLength(0);
  expect(g.state.moveLog.slice(start).some((e) => e.type === "effect.reveal")).toBe(false);
  settle(g);
  const choice = g.state.pendingChoices[0];
  expect(choice?.playerId).toBe("player-two");
  if (choice?.kind !== "modal") throw new Error("Expected choice");
  expect(choice.options.map((o) => o.label)).toEqual(["Action", "Relic", "Negate", "Draw"]);
  choose(g, "Relic");
  expect(g.zone(selected)).toBe("oblivion");
  expect(g.state.discardedThisTurn["player-one"]).toBe(1);
  expect(g.playerOne.at(body, "hand").zone).toBe("hand");
  expect(g.playerTwo.at(heat, "oblivion").zone).toBe("oblivion");
});
it("reveals all hand cards, including Clash cards, only after resolution starts", () => {
  const g = game();
  attack(g);
  const start = g.state.moveLog.length;
  activate(g);
  settle(g);
  const logs = g.state.moveLog.slice(start);
  expect(logs.filter((e) => e.type === "effect.reveal")).toHaveLength(5);
  expect(logs.filter((e) => e.type === "effect.reveal").every((e) => e.public)).toBe(true);
  expect(logs.find((e) => e.type === "effect.revealHand")?.playerId).toBe("player-one");
});
it("negation does not refund the discarded activation cost", () => {
  const g = game();
  attack(g);
  const paid = g.playerTwo.at(action, "hand");
  activate(g);
  g.playerOne.respond(negate);
  settle(g);
  expect(g.zone(paid)).toBe("oblivion");
  expect(g.state.discardedThisTurn["player-two"]).toBe(1);
  expect(g.state.discardedThisTurn["player-one"]).toBe(0);
  expect(g.state.pendingChoices).toHaveLength(0);
  expect(g.state.moveLog.some((e) => e.type === "effect.revealHand")).toBe(false);
});
it.each([undefined, "player-two", "invalid"])(
  "rejects an invalid player target %s before payment",
  (target) => {
    const g = game();
    attack(g);
    const paid = g.playerTwo.at(action, "hand");
    expect(failure(g, target, [paid.instanceId])).not.toBe("");
    expect(g.zone(paid)).toBe("hand");
    expect(g.playerTwo.at(action, "resource").ready).toBe(true);
  },
);
it("rejects a Contender card ID in place of a player ID", () => {
  const g = game();
  attack(g);
  expect(
    failure(g, g.playerOne.contender().instanceId, [g.playerTwo.at(action, "hand").instanceId]),
  ).not.toBe("");
});
it.each(["missing", "clash", "opponent", "resource", "duplicate", "two"])(
  "rejects invalid activation discard %s without resource payment",
  (mode) => {
    const g = game();
    attack(g);
    const own = g.playerTwo.at(action, "hand").instanceId;
    const ids =
      mode === "missing"
        ? []
        : mode === "clash"
          ? [g.playerTwo.at(body, "hand").instanceId]
          : mode === "opponent"
            ? [g.playerOne.at(action, "hand").instanceId]
            : mode === "resource"
              ? [g.playerTwo.at(action, "resource").instanceId]
              : mode === "duplicate"
                ? [own, own]
                : [own, g.playerTwo.at(relic, "hand").instanceId];
    expect(failure(g, "player-one", ids)).not.toBe("");
    expect(g.playerTwo.at(action, "resource").ready).toBe(true);
    expect(g.state.discardedThisTurn["player-two"]).toBe(0);
    expect(g.playerTwo.at(heat, "accessory").faceDown).toBe(true);
  },
);
it.each([
  [0, 1],
  [1, 3],
])("rejects unavailable resources or a new Trap before discarding (%i,%i)", (count, turn) => {
  const g = game(undefined, undefined, count, turn);
  attack(g);
  expect(failure(g, "player-one", [g.playerTwo.at(action, "hand").instanceId])).not.toBe("");
  expect(g.playerTwo.at(action, "hand").zone).toBe("hand");
});
it("can pay with an Accessory", () => {
  const g = game();
  attack(g);
  const paid = g.playerTwo.at(relic, "hand");
  activate(g, relic);
  expect(g.zone(paid)).toBe("oblivion");
  settle(g);
  choose(g, "Action");
});
it.each([{ hand: [] }, { hand: [body] }])(
  "an opponent with no eligible non-Clash has no discard choice",
  ({ hand }) => {
    const g = game(hand);
    attack(g);
    activate(g);
    settle(g);
    expect(g.state.pendingChoices).toHaveLength(0);
    expect(g.state.discardedThisTurn["player-one"]).toBe(0);
    expect(g.playerTwo.at(heat, "oblivion").zone).toBe("oblivion");
  },
);
it("the untargeted hand choice ignores protection from targeting", () => {
  const g = game([relic, body]);
  attack(g);
  activate(g);
  settle(g);
  choose(g, "Relic");
  expect(g.playerOne.at(relic, "oblivion").zone).toBe("oblivion");
});
it("uses the current hand after an opponent draws in response", () => {
  const g = game([draw, body]);
  attack(g);
  activate(g);
  g.playerOne.respond(draw);
  settle(g);
  choose(g, "Relic");
  expect(g.playerOne.at(relic, "oblivion").zone).toBe("oblivion");
});
it("preserves the original player target and choice through saved state", () => {
  const g = game();
  attack(g);
  activate(g);
  settle(g);
  const copy = Spec.fromState(structuredClone(g.state));
  choose(copy, "Action");
  expect(copy.state.discardedThisTurn).toEqual({ "player-one": 1, "player-two": 1 });
});
it("only the Trap controller may answer the hand choice", () => {
  const g = game();
  attack(g);
  activate(g);
  settle(g);
  const c = g.state.pendingChoices[0];
  if (!c || c.kind !== "modal") throw new Error("Expected choice");
  expect(
    g.fail({
      type: "resolveChoice",
      playerId: "player-one",
      choiceId: c.id,
      optionId: c.options[0].id,
    }),
  ).not.toBe("");
  expect(g.state.discardedThisTurn["player-one"]).toBe(0);
});
it("the activation discard triggers its own discard ability even if Purging Heat is negated", () => {
  const paid: AcActionCard = {
    ...action,
    id: "purging-trigger-payment",
    abilities: [
      {
        kind: "triggered",
        text: "When discarded gain two health",
        trigger: { event: "cardDiscarded" },
        effects: [{ type: "gainHealth", controller: "friendly", amount: 2 }],
      },
    ],
  };
  const g = game(undefined, [paid], 1, 1, "player-one", paid);
  attack(g);
  activate(g, paid);
  // Discard triggers are queued above the paid Trap activation. Resolve them
  // before negating the Trap itself, as the public response sequence requires.
  while (
    g.state.standby.at(-1)?.cardId !== g.playerTwo.at(heat, "accessory").instanceId &&
    g.state.responseWindow
  )
    g.asPlayer(g.state.responseWindow.openFor).passRound();
  g.playerOne.respond(negate);
  settle(g);
  expect(g.playerTwo.health()).toBe(22);
  expect(g.playerTwo.at(paid, "oblivion").zone).toBe("oblivion");
  expect(g.state.moveLog.some((e) => e.type === "effect.revealHand")).toBe(false);
});
it("a response that discards the opponent's whole hand leaves no reveal or discard candidates", () => {
  const dump: AcActionCard = {
    ...negate,
    id: "purging-dump",
    name: "Dump",
    effects: [{ type: "discardHand", controller: "friendly" }],
  };
  const g = game([dump, action, relic, body]);
  attack(g);
  activate(g);
  g.playerOne.respond(dump);
  settle(g);
  expect(g.state.pendingChoices).toHaveLength(0);
  expect(g.playerOne.handCount()).toBe(0);
  expect(g.state.discardedThisTurn["player-one"]).toBe(3);
  expect(g.state.moveLog.find((e) => e.type === "effect.revealHand")?.message).toContain("0 cards");
});
it("a save made after payment does not discard the payment a second time", () => {
  const g = game();
  attack(g);
  activate(g);
  const copy = Spec.fromState(structuredClone(g.state));
  settle(copy);
  choose(copy, "Relic");
  expect(copy.state.discardedThisTurn).toEqual({ "player-one": 1, "player-two": 1 });
});
it("rejects an invalid hand choice without discarding any opposing card", () => {
  const g = game();
  attack(g);
  activate(g);
  settle(g);
  const choice = g.state.pendingChoices[0];
  if (!choice || choice.kind !== "modal") throw new Error("Expected hand choice");
  expect(
    g.fail({
      type: "resolveChoice",
      playerId: "player-two",
      choiceId: choice.id,
      optionId: "invalid",
    }),
  ).not.toBe("");
  expect(g.state.discardedThisTurn["player-one"]).toBe(0);
});
it("the other defending player declares the opposite player target and makes the choice", () => {
  const g = Spec.fromFixture({
    activePlayer: "player-two",
    turnNumber: 4,
    definitions: [hero, body, action, relic],
    playerOne: {
      contender: hero,
      hand: [action],
      resource: [action],
      accessory: [{ card: heat, faceDown: true, setOnTurn: 1 }],
    },
    playerTwo: { contender: hero, clash: [body], hand: [relic, body] },
  });
  g.playerTwo.attack(g.playerTwo.at(body, "clash"), g.playerOne.contender());
  g.run({
    type: "respond",
    playerId: "player-one",
    cardId: g.playerOne.at(heat, "accessory").instanceId,
    targetId: "player-two",
    discardCostIds: [g.playerOne.at(action, "hand").instanceId],
  });
  settle(g);
  expect(g.state.pendingChoices[0]?.playerId).toBe("player-one");
  choose(g, "Relic", "player-one");
  expect(g.playerTwo.at(relic, "oblivion").zone).toBe("oblivion");
  expect(g.state.discardedThisTurn).toEqual({ "player-one": 1, "player-two": 1 });
});
