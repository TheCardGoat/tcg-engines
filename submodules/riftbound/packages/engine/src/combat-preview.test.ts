import { expect, it } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import {
  RiftboundTestEngine,
  previewCombatDamage,
  combatDamagePlans,
  suggestedCombatDamageOrder,
  runeBoard,
  testRunes,
} from "./index.ts";

const guard = "ogn-219-298",
  rookie = "ogn-136-298";
function combat(
  options: {
    marked?: boolean;
    restricted?: boolean;
    prevention?: boolean;
    doubling?: boolean;
    observer?: boolean;
    deathProtection?: boolean;
    mordeAtBase?: boolean;
    defenderBuff?: number;
  } = {},
) {
  const game = new RiftboundTestEngine(
    {
      p1: {
        hand: ["ven-126-166", "unl-013-219", "ogn-254-298"],
        board: [{ cardId: guard }, { cardId: "ven-t04" }, ...runeBoard(4, ["order", "fury"])],
      },
      p2: {
        board: [
          ...(options.mordeAtBase ? [{ cardId: "rad-020-167" }] : []),
          ...(options.deathProtection ? [{ cardId: "ogn-077-298" }] : []),
          { cardId: options.restricted ? "ogn-087-298" : rookie, location: "battlefield:0" },
          {
            cardId: guard,
            location: "battlefield:0",
            damage: options.marked ? 3 : 0,
            buff: options.defenderBuff ?? 0,
          },
          ...(options.restricted
            ? [{ cardId: "ogn-068-298", location: "battlefield:0" as const }]
            : []),
        ],
      },
    },
    ["ogn-280-298", "ogn-297-298"],
  );
  for (const spell of [
    ...(options.prevention ? ["ven-126-166"] : []),
    ...(options.doubling ? ["unl-013-219"] : []),
    ...(options.observer ? ["ogn-254-298"] : []),
  ]) {
    const cost = getGameplayCard(spell).cost;
    game.playerOne.energy(cost.energy);
    if (cost.power) game.playerOne.power(testRunes[cost.domains[0]!], cost.power);
    game.playerOne.play(spell, { targets: [[game.id("p2", guard)]] });
    game.resolveChain();
  }
  game.playerOne.move([game.id("p1", guard), game.id("p1", "ven-t04")], "battlefield:0");
  game.settle({ showdown: true, triggerOrder: "listed" });
  return game;
}

it("previews both players without mutation and agrees with committed simultaneous damage", () => {
  const game = combat();
  const before = structuredClone(game.state);
  const order = suggestedCombatDamageOrder(game.state, "p1");
  const first = previewCombatDamage(game.state, "p1", order);
  expect(game.state).toEqual(before);
  expect(first).toMatchObject({
    status: "ready",
    remaining: 0,
    entries: [
      { id: game.id("p2", guard), input: 4, damage: 4, lethal: true },
      { id: game.id("p2", rookie), input: 1, damage: 1, lethal: false },
    ],
  });
  game.playerOne.assignDamage(order);
  expect(game.state.cards[order[0]!]!.damage).toBe(0);
  const defenderOrder = suggestedCombatDamageOrder(game.state, "p2");
  const second = previewCombatDamage(game.state, "p2", defenderOrder);
  expect(second.status).toBe("ready");
  game.playerTwo.assignDamage(defenderOrder);
  if (first.status !== "ready" || second.status !== "ready")
    throw new Error("Expected damage previews");
  for (const entry of [...first.entries, ...second.entries]) {
    expect(game.state.events).toContainEqual(
      expect.objectContaining({ type: "combatDamage", card: entry.id, amount: entry.damage }),
    );
  }
});

it("defaults to defeating the strongest killable unit, even in a bounded search", () => {
  const game = combat();
  for (const limit of [1, 256]) {
    const plan = combatDamagePlans(game.state, "p1", limit).plans[0]!;
    expect(plan.preview).toMatchObject({
      status: "ready",
      entries: [
        { id: game.id("p2", guard), damage: 4, defeat: "yes" },
        { id: game.id("p2", rookie), damage: 1, defeat: "no" },
      ],
    });
  }
});

it("does not waste the default on a stronger unit that cannot be defeated", () => {
  const game = combat({ defenderBuff: 6 });
  expect(
    previewCombatDamage(game.state, "p1", suggestedCombatDamageOrder(game.state, "p1")),
  ).toMatchObject({
    status: "ready",
    entries: [
      { id: game.id("p2", rookie), damage: 2, defeat: "yes" },
      { id: game.id("p2", guard), damage: 3, defeat: "no" },
    ],
  });
});

it("uses effective buffed might when choosing the stronger defeat", () => {
  const game = combat({ defenderBuff: 1 });
  expect(suggestedCombatDamageOrder(game.state, "p1")[0]).toBe(game.id("p2", guard));
  expect(combatDamagePlans(game.state, "p1").plans[0]!.preview).toMatchObject({
    status: "ready",
    entries: [
      { damage: 5, defeat: "yes" },
      { damage: 0, defeat: "no" },
    ],
  });
});

it("uses existing damage when suggesting minimum lethal first", () => {
  const game = combat({ marked: true });
  const order = suggestedCombatDamageOrder(game.state, "p1");
  expect(order[0]).toBe(game.id("p2", guard));
  expect(previewCombatDamage(game.state, "p1", order)).toMatchObject({
    status: "ready",
    entries: [
      { input: 1, lethal: true },
      { input: 4, lethal: true },
    ],
  });
});

it("keeps Tank first and Backline last, and rejects an illegal reorder", () => {
  const game = combat({ restricted: true, marked: true });
  const order = suggestedCombatDamageOrder(game.state, "p1");
  expect(order).toEqual([
    game.id("p2", "ogn-087-298"),
    game.id("p2", guard),
    game.id("p2", "ogn-068-298"),
  ]);
  expect(previewCombatDamage(game.state, "p1", order).status).toBe("ready");
  expect(previewCombatDamage(game.state, "p1", [...order].reverse()).status).toBe("invalid");
});

it("accounts for finite prevention without consuming it during preview", () => {
  const game = combat({ prevention: true });
  const target = game.id("p2", guard),
    other = game.id("p2", rookie);
  const before = structuredClone(game.state);
  expect(previewCombatDamage(game.state, "p1", [target, other])).toMatchObject({
    status: "ready",
    entries: [
      { id: target, input: 5, damage: 0, lethal: false },
      { id: other, input: 0, damage: 0, lethal: false },
    ],
  });
  expect(suggestedCombatDamageOrder(game.state, "p1")).toEqual([other, target]);
  expect(game.state).toEqual(before);
  game.playerOne.assignDamage([target, other]);
  expect(game.state.showdown?.assignments.p1).toEqual({ [target]: 0, [other]: 0 });
});

it("reports the replacement controller and affected unit instead of guessing their choice", () => {
  const game = combat({ prevention: true, doubling: true });
  const order = [game.id("p2", guard), game.id("p2", rookie)];
  const before = structuredClone(game.state);
  expect(previewCombatDamage(game.state, "p1", order)).toEqual({
    status: "choice",
    player: "p2",
    unit: order[0],
  });
  suggestedCombatDamageOrder(game.state, "p1");
  expect(game.state).toEqual(before);
  game.playerOne.assignDamage(order);
  expect(game.state.prompt).toMatchObject({ type: "damageReplacement", player: "p2" });
});

it("does not treat Mordekaiser's own recall as a replacement for an ally's defeat", () => {
  const game = combat({ mordeAtBase: true });
  const target = game.id("p2", guard);
  const plan = combatDamagePlans(game.state, "p1").plans[0]!;
  expect(plan.preview).toMatchObject({
    status: "ready",
    entries: [
      { id: target, damage: 4, defeat: "yes" },
      { damage: 1, defeat: "no" },
    ],
  });
  game.playerOne.assignDamage(plan.order);
  game.playerTwo.assignDamage(suggestedCombatDamageOrder(game.state, "p2"));
  expect(game.state.cards[target]!.zone).toBe("trash");
});

it("never auto-selects an unresolved damage replacement order", () => {
  const game = combat({ prevention: true, doubling: true });
  const before = structuredClone(game.state);
  const choices = combatDamagePlans(game.state, "p1");
  expect(choices.automatic).toBe(false);
  expect(choices.plans.some((plan) => plan.preview.status === "choice")).toBe(true);
  expect(game.state).toEqual(before);
});

it("marks lethal damage as uncertain when the defender can replace a death", () => {
  const game = combat({ deathProtection: true });
  const preview = previewCombatDamage(
    game.state,
    "p1",
    suggestedCombatDamageOrder(game.state, "p1"),
  );
  expect(preview).toMatchObject({
    status: "ready",
    entries: [
      { lethal: true, defeat: "uncertain" },
      { lethal: false, defeat: "no" },
    ],
  });
});

it("keeps an all-lethal assignment explicit when damage triggers can observe its order", () => {
  const game = combat({ marked: true, observer: true });
  expect(game.state.delayedTriggers?.some((trigger) => trigger.event === "damage")).toBe(true);
  const choices = combatDamagePlans(game.state, "p1");
  expect(
    choices.plans.every(
      (plan) =>
        plan.preview.status === "ready" && plan.preview.entries.every((entry) => entry.lethal),
    ),
  ).toBe(true);
  expect(choices.automatic).toBe(false);
});
