import { applyAction, combatDamagePlans } from "@tcg/riftbound-engine";
import { expect, it } from "vitest";
import {
  damagePriorityChoice,
  pickDamagePriority,
  reorderDamagePriority,
  type DamagePriorityChoice,
} from "./damage-priority-choice";
import { createShowdownFixture } from "./fixtures/showdown-fixtures";

it.each([
  {
    scene: "grouped",
    group: "Backline",
    damage: 3,
    pairs: [
      [3, 0],
      [2, 1],
    ],
  },
  {
    scene: "caitlyn-copies",
    group: "Backline",
    damage: 5,
    pairs: [
      [5, 0],
      [4, 1],
    ],
  },
  {
    scene: "tank-choice",
    group: "Tank",
    damage: 5,
    pairs: [
      [5, 0],
      [2, 3],
    ],
  },
  {
    scene: "chip",
    group: "Unit",
    damage: 1,
    pairs: [
      [1, 0],
      [1, 0],
    ],
  },
])(
  "selecting the first recipient represents every legal outcome in $scene",
  ({ scene, group, damage, pairs }) => {
    const state = createShowdownFixture(scene);
    const search = combatDamagePlans(state, "p1");
    const choice = damagePriorityChoice(state, "p1", search);
    expect(choice).toMatchObject({ group, damage });
    if (!choice) throw new Error("Expected two meaningful orders");
    const recipients = choice.unitIds;
    const suggested = search.plans[0]!.order;
    const orders = recipients.map((id) => {
      const order = reorderDamagePriority(suggested, recipients, [
        id,
        ...recipients.filter((other) => other !== id),
      ])!;
      expect(order.filter((target) => recipients.includes(target))[0]).toBe(id);
      return order;
    });
    const receipts = orders.map((order) => {
      const action = applyAction(state, "p1", { type: "assignDamage", order });
      if (!action.ok) throw new Error(action.error);
      return action.state.showdown!.assignments.p1!;
    });
    expect(
      receipts.map((amounts, index) => [
        amounts[recipients[index]!],
        amounts[recipients[1 - index]!],
      ]),
    ).toEqual(pairs);
    const [first, second] = orders;
    expect(first!.filter((id) => !recipients.includes(id))).toEqual(
      second!.filter((id) => !recipients.includes(id)),
    );
    for (const plan of search.plans) {
      if (plan.preview.status !== "ready") throw new Error("Expected an exact preview");
      const index = recipients.indexOf(plan.order.find((id) => recipients.includes(id))!);
      expect(
        Object.fromEntries(plan.preview.entries.map(({ id, damage }) => [id, damage])),
      ).toEqual(receipts[index]);
    }
  },
);

it.each(["crowded", "clear", "single", "prevention", "doubling", "death-choice", "replacement"])(
  "retains the damage editor or forced summary for %s",
  (scene) => {
    const state = createShowdownFixture(scene);
    expect(damagePriorityChoice(state, "p1", combatDamagePlans(state, "p1"))).toBeUndefined();
  },
);

it("requires a complete search for the player making the decision, with a single priority for each recipient", () => {
  const state = createShowdownFixture("grouped");
  expect(damagePriorityChoice(state, "p2", combatDamagePlans(state, "p1"))).toBeUndefined();
  expect(damagePriorityChoice(state, "p1", combatDamagePlans(state, "p1", 1))).toBeUndefined();
  const caitlyn = Object.values(state.cards).find((card) => card.cardId === "ogn-068-298")!;
  caitlyn.granted.tank = 1;
  expect(damagePriorityChoice(state, "p1", combatDamagePlans(state, "p1"))).toBeUndefined();
});

it("retains any order a damage trigger can observe", () => {
  const state = createShowdownFixture("grouped");
  if (state.prompt?.type !== "damage") throw new Error("Expected damage");
  state.cards[state.prompt.targets[0]!].grantedTriggers = [{ event: "damage", effects: [] }];
  const observed = combatDamagePlans(state, "p1");
  expect(observed.observesDamage).toBe(true);
  expect(damagePriorityChoice(state, "p1", observed)).toBeUndefined();
});

it("does not hide a third preview that depends on more than the first Backline unit", () => {
  const state = createShowdownFixture("grouped");
  const search = combatDamagePlans(state, "p1");
  const first = search.plans[0]!;
  const sameRecipients = search.plans.find(
    (plan) => plan !== first && plan.order.at(-1) === first.order.at(-1),
  );
  if (sameRecipients?.preview.status !== "ready") throw new Error("Expected another ready order");
  // Model an order-dependent effect changing the split despite the same first recipient.
  const pair = sameRecipients.preview.entries.slice(-2);
  pair[0]!.input -= 1;
  pair[0]!.damage -= 1;
  pair[1]!.input += 1;
  pair[1]!.damage += 1;
  expect(damagePriorityChoice(state, "p1", search)).toBeUndefined();
});

it("only replaces the editable slots with a complete permutation of their native IDs", () => {
  const order = ["fixed-1", "a", "fixed-2", "b", "c", "fixed-3"];
  const ids = ["a", "b", "c"];
  expect(reorderDamagePriority(order, ids, ["c", "a", "b"])).toEqual([
    "fixed-1",
    "c",
    "fixed-2",
    "a",
    "b",
    "fixed-3",
  ]);
  for (const invalid of [
    ["a", "b"],
    ["a", "b", "b"],
    ["a", "b", "fixed-2"],
  ]) {
    expect(reorderDamagePriority(order, ids, invalid)).toBeUndefined();
  }
  expect(reorderDamagePriority(order, ["a", "a"], ["a", "a"])).toBeUndefined();
  expect(reorderDamagePriority(order, ["missing"], ["missing"])).toBeUndefined();
  expect(reorderDamagePriority([...order, "a"], ids, ids)).toBeUndefined();
});

it("assigns consecutive ranks, preserves provisional order and starts over after auto-filling the last rank", () => {
  const priority: DamagePriorityChoice = {
    kind: "order",
    group: "Backline",
    damage: 5,
    unitIds: ["a", "b", "c", "d"],
  };
  expect(pickDamagePriority(priority, undefined, "fixed")).toBeUndefined();
  const first = pickDamagePriority(priority, undefined, "c")!;
  expect(first).toEqual({
    order: ["c", "a", "b", "d"],
    progress: { assigned: ["c"], complete: false },
  });
  expect(pickDamagePriority(priority, first.progress, "c")).toBeUndefined();
  const second = pickDamagePriority(priority, first.progress, "b")!;
  expect(second).toEqual({
    order: ["c", "b", "a", "d"],
    progress: { assigned: ["c", "b"], complete: false },
  });
  expect(pickDamagePriority(priority, second.progress, "c")).toBeUndefined();
  const last = pickDamagePriority(priority, second.progress, "d")!;
  expect(last).toEqual({
    order: ["c", "b", "d", "a"],
    progress: { assigned: ["c", "b", "d", "a"], autoAssigned: "a", complete: true },
  });
  expect(pickDamagePriority(priority, last.progress, "a")).toEqual({
    order: ["a", "b", "c", "d"],
    progress: { assigned: ["a"], complete: false },
  });
  expect(
    pickDamagePriority(priority, { assigned: ["d", "c", "b", "a"], complete: true }, "c"),
  ).toEqual(first);
});

it("accepts one explicit tap for a first-only group, including its native suggested recipient", () => {
  const priority: DamagePriorityChoice = { group: "Unit", damage: 1, unitIds: ["a", "b", "c"] };
  const first = pickDamagePriority(priority, undefined, "a")!;
  expect(first).toEqual({ order: ["a", "b", "c"], progress: { assigned: ["a"], complete: true } });
  expect(pickDamagePriority(priority, first.progress, "b")).toEqual({
    order: ["b", "a", "c"],
    progress: { assigned: ["b"], complete: true },
  });
});

it("reaches every native three-unit order with only two taps and keeps the Tank slot fixed", () => {
  const state = createShowdownFixture("formation-tanks-units");
  const search = combatDamagePlans(state, "p1");
  const priority = damagePriorityChoice(state, "p1", search)!;
  expect(priority).toMatchObject({ kind: "order", damage: 5, group: "Unit" });
  const suggested = search.plans[0]!.order;
  for (const plan of search.plans) {
    const editableOrder = plan.order.filter((id) => priority.unitIds.includes(id));
    const pick1 = pickDamagePriority(priority, undefined, editableOrder[0]!)!;
    expect(pick1.progress.complete).toBe(false);
    const pick2 = pickDamagePriority(priority, pick1.progress, editableOrder[1]!)!;
    expect(pick2.progress).toEqual({
      assigned: editableOrder,
      autoAssigned: editableOrder[2],
      complete: true,
    });
    const order = reorderDamagePriority(suggested, priority.unitIds, pick2.order)!;
    expect(order).toEqual(plan.order);
    const result = applyAction(state, "p1", { type: "assignDamage", order });
    if (!result.ok || plan.preview.status !== "ready")
      throw new Error("Expected an accepted damage order");
    expect(result.state.showdown?.assignments.p1).toEqual(
      Object.fromEntries(plan.preview.entries.map(({ id, damage }) => [id, damage])),
    );
  }
});
