import { advanceToMain, passEffectsStack } from "../../../testing/decisions.ts";
import { grandArchiveObjectActiveKeywords } from "@tcg/grand-archive-engine/testing";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { describe, it, expect } from "vitest";
import { luccaGatewayManager } from "./lucca-gateway-manager.ts";
import { proveClassBonusVigor } from "../../../testing/class-bonus-vigor.ts";

/** @covers 5JH6j7QVuG-a1 */
describe("lucca-gateway-manager — Class Bonus Vigor", () =>
  proveClassBonusVigor(luccaGatewayManager));

/** @covers 5JH6j7QVuG-a2 */
it("advances on each rest, keeps the two third-stage abilities and has no fourth mode", () => {
  const { game, p, object } = cardScenario(luccaGatewayManager, {
    matching: false,
    zones: { field: [luccaGatewayManager], "main-deck": copies(6) },
    opponent: { "main-deck": copies(6) },
  });
  const ally = p.card(luccaGatewayManager);
  const keywords = () =>
    grandArchiveObjectActiveKeywords(game.program, game.state, object(ally)).map((k) => k.name);
  for (const n of [1, 2, 3]) {
    if (n > 1) advanceToMain(game, p.id, game.state.turn.number);
    p.activateAbility(ally, "5JH6j7QVuG-a2");
    expect(object(ally).states.has("rested")).toBe(true);
    expect(object(ally).cascadeCounts["5JH6j7QVuG-a2"]).toBe(n);
    expect(game.state.stack.at(-1)?.selectedModeIds).toEqual([`cascade-${n}`]);
    expect(() => p.activateAbility(ally, "5JH6j7QVuG-a2")).toThrow();
    passEffectsStack(game);
    expect(object(ally).counters.bulwark).toBe(1);
    expect(object(ally).counters.buff ?? 0).toBe(n - 1);
    for (const keyword of ["spellshroud", "taunt"] as const)
      expect(keywords().includes(keyword)).toBe(n === 3);
  }
  advanceToMain(game, p.id, game.state.turn.number);
  expect(keywords()).toEqual(expect.arrayContaining(["spellshroud", "taunt"]));
  const before = game.state;
  expect(() => p.activateAbility(ally, "5JH6j7QVuG-a2")).toThrow(/no legal cascade mode/i);
  expect(game.state).toEqual(before);
  expect(object(ally).states.has("rested")).toBe(false);
  expect(object(ally).cascadeCounts["5JH6j7QVuG-a2"]).toBe(3);
  expect(
    game
      .legalCommands(p.id)
      .some(({ command: c }) => c.move === "activate-ability" && c.abilityId === "5JH6j7QVuG-a2"),
  ).toBe(false);
});
