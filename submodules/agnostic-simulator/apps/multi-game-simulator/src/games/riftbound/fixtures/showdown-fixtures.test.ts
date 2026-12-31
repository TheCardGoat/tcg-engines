import { expect, it } from "vitest";
import { applyAction, suggestedActions } from "@tcg/riftbound-engine";
import { createShowdownFixture, showdownFixtures } from "./showdown-fixtures";
import { riftboundDecider } from "../practice";

it.each(showdownFixtures)("reaches a deterministic executable $value fixture", ({ value }) => {
  const state = createShowdownFixture(value);
  expect(state).toEqual(createShowdownFixture(value));
  const player = riftboundDecider(state);
  const action = suggestedActions(state, player).next().value;
  expect(action).toBeDefined();
  expect(applyAction(state, player, action!).ok).toBe(true);
});

it("keeps Focus with the opponent while the viewer responds", () => {
  const state = createShowdownFixture("response");
  expect(state.showdown?.focus).toBe("p2");
  expect(state.priority).toBe("p1");
  expect(state.chain).toHaveLength(1);
});

it("separates assignment, waiting, and the settled result", () => {
  expect(createShowdownFixture("damage").prompt).toMatchObject({
    type: "damage",
    player: "p1",
    amount: 5,
  });
  expect(createShowdownFixture("damage-waiting").prompt).toMatchObject({
    type: "damage",
    player: "p2",
  });
  expect(createShowdownFixture("result").showdown).toBeUndefined();
  expect(createShowdownFixture("unopposed").showdown?.combat).toBe(false);
});

it("keeps seven cards in hand during the executable damage choice", () => {
  const state = createShowdownFixture("seven-hand");
  expect(state.players.p1.hand).toHaveLength(7);
  expect(state.prompt).toMatchObject({ type: "damage", player: "p1" });
});

it("opens the Rengar demo at the defender's reaction to the opponent's conquest", () => {
  const state = createShowdownFixture("rengar-mask");
  expect(state.showdown).toMatchObject({ attacker: "p2", defender: "p1" });
  expect(state.battlefields[0]).toMatchObject({ cardId: "ogn-298-298", controller: "p2" });
  expect(state.chain.map((item) => item.source.id)).toEqual(["battlefield:0"]);
  expect(state.priority).toBe("p1");
});

it("offers the Faefolk controller both replacements after the opponent's Smite", () => {
  const { prompt } = createShowdownFixture("smite-hourglass");
  expect(prompt).toMatchObject({ type: "deathReplacement", player: "p1" });
  if (prompt?.type !== "deathReplacement") throw new Error("Missing death replacement");
  expect(prompt.options.map((option) => option.kind).sort()).toEqual(["banish", "sacrificeSelf"]);
});
