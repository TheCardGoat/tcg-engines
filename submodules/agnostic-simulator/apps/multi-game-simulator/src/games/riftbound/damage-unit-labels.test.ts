import { expect, it } from "vitest";
import { createShowdownFixture } from "./fixtures/showdown-fixtures";
import { damageUnitLabels } from "./damage-unit-labels";

it("identifies the buffed and equipped copies regardless of their damage order", () => {
  const state = createShowdownFixture("caitlyn-copies");
  const twins = Object.values(state.cards).filter(
    (card) => card.cardId === "ogn-068-298" && card.zone === "board",
  );
  const ids = twins.map((card) => card.id);
  const labels = damageUnitLabels(state, ids);
  expect(labels).toEqual(damageUnitLabels(state, ids.toReversed()));
  for (const card of twins) {
    const modifier = card.buff ? "+1 buff" : "Long Sword";
    expect(labels.get(card.id)).toBe(`Caitlyn, Patrolling (${modifier})`);
  }
});

it("keeps indistinguishable copies' numbers stable when their order changes", () => {
  const state = createShowdownFixture("chip");
  if (state.prompt?.type !== "damage") throw new Error("Expected a damage assignment");
  const [a, b] = state.prompt.targets;
  state.cards[b!].cardId = state.cards[a!].cardId;
  const labels = damageUnitLabels(state, [a!, b!]);
  expect(labels).toEqual(damageUnitLabels(state, [b!, a!]));
  expect([...labels.values()].map((label) => label.match(/Copy \d+/)?.[0])).toEqual([
    "Copy 1",
    "Copy 2",
  ]);
});
