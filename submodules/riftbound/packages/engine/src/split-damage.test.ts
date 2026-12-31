import { testRunes as runeIds, runeBoard } from "./test-fixtures.ts";
import { describe, expect, it } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import {
  RiftboundTestEngine,
  projectGame,
  applyAction,
  suggestedActions,
  keyword,
} from "./index.ts";
import type { PlayerId } from "./index.ts";
const fields = ["ogn-280-298", "ogn-297-298"];
function fund(game: RiftboundTestEngine, id: string, player: PlayerId = "p1") {
  const cost = getGameplayCard(id).cost;
  game.asPlayer(player).energy(cost.energy);
  if (cost.power) game.asPlayer(player).power(runeIds[cost.domains[0]], cost.power);
}
function play(
  game: RiftboundTestEngine,
  id: string,
  targets: string[][] = [],
  player: PlayerId = "p1",
) {
  fund(game, id, player);
  game.asPlayer(player).play(game.id(player, id, "hand"), { targets });
}

describe("split damage", () => {
  function attacking(
    enemies = ["ogn-088-298", "ogn-088-298"],
    hand: string[] = [],
    bonus = false,
    field = fields[0],
  ) {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["ogn-104-298"],
          board: [
            ...runeBoard(12),
            { cardId: "ogn-041-298" },
            ...(bonus ? [{ cardId: "ogs-001-024" }] : []),
          ],
        },
        p2: {
          hand,
          board: [
            ...runeBoard(12),
            ...enemies.map((cardId) => ({ cardId, location: "battlefield:0" as const })),
          ],
        },
      },
      [field, fields[1]],
    );
    const bear = game.id("p1", "ogn-041-298");
    const targets = Object.values(game.state.cards)
      .filter((c) => c.controller === "p2" && c.location === "battlefield:0")
      .map((c) => c.id);
    game.playerOne.move([bear], "battlefield:0");
    expect(game.state.prompt).toMatchObject({ type: "targets", player: "p1" });
    return { game, bear, targets };
  }
  function choose(game: RiftboundTestEngine, targets: string[]) {
    game.playerOne.chooseTargets([targets]);
  }
  it("chooses targets before reactions and allocates only on resolution", () => {
    const { game, bear, targets } = attacking();
    expect(keyword(game.state, game.card(bear), "deflect")).toBe(2);
    choose(game, targets);
    expect(game.state.prompt).toBeUndefined();
    expect(game.state.chain).toHaveLength(1);
    expect(game.card(targets[0]).damage).toBe(0);
    game.settle({ triggerOrder: "listed" });
    expect(game.state.prompt).toMatchObject({ type: "splitDamage", amount: 5, targets });
    game.playerOne.assignSplitDamage({ [targets[0]]: 2, [targets[1]]: 3 });
    expect(targets.map((id) => game.card(id).damage)).toEqual([2, 3]);
    const hits = game.state.events.filter((event) => event.type === "damage");
    expect(hits).toHaveLength(2);
    expect(hits[0]!.damageBatch).toBeGreaterThan(0);
    expect(hits[1]!.damageBatch).toBe(hits[0]!.damageBatch);
  });
  it.each([false, true])("limits target count to the current split budget (bonus: %s)", (bonus) => {
    const { game, targets } = attacking(Array(7).fill("ogn-088-298"), [], bonus);
    const budget = bonus ? 6 : 5;
    const before = game.state;
    game.playerOne.expectFailure({
      type: "chooseTargets",
      targets: [targets.slice(0, budget + 1)],
    });
    expect(game.state).toEqual(before);
    const selected = targets.slice(0, budget);
    expect(
      game.playerOne.hasSuggestedAction(
        (action) =>
          action.type === "chooseTargets" &&
          JSON.stringify(action.targets) === JSON.stringify([selected]),
      ),
    ).toBe(true);
    choose(game, selected);
    game.settle({ triggerOrder: "listed" });
    expect(game.state.prompt).toMatchObject({ type: "splitDamage", amount: budget });
    game.playerOne.assignSplitDamage(Object.fromEntries(selected.map((id) => [id, 1])));
    expect(selected.map((id) => game.card(id).damage)).toEqual(Array(budget).fill(1));
  });
  it("losing a bonus after targets are chosen allocates the reduced pool to as many targets as possible", () => {
    const { game, targets } = attacking(Array(6).fill("ogn-088-298"), [], true);
    choose(game, targets);
    if (game.state.priority !== "p1") game.pass();
    play(game, "ogn-104-298", [[game.id("p1", "ogs-001-024")]]);
    game.settle({ triggerOrder: "listed" });
    expect(game.state.prompt).toMatchObject({ type: "splitDamage", amount: 5, targets });
    const saved = JSON.parse(JSON.stringify(game.state));
    const choices = [...suggestedActions(saved, "p1")];
    expect(choices).toHaveLength(6);
    game.playerOne.expectFailure({ type: "assignSplitDamage", allocations: { [targets[0]]: 5 } });
    const spared = new Set<string>();
    for (const action of choices) {
      game.playerTwo.expectFailure(action);
      const result = applyAction(saved, "p1", action);
      expect(result.ok).toBe(true);
      const undamaged = targets.filter((id) => result.state.cards[id].damage === 0);
      expect(undamaged).toHaveLength(1);
      spared.add(undamaged[0]);
      for (const id of targets.filter((target) => target !== undamaged[0])) {
        expect(result.state.cards[id].damage).toBe(1);
      }
    }
    expect(spared).toEqual(new Set(targets));
  });
  it("Void Gate and Annie each increase the pool once and permit seven targets", () => {
    const { game, targets } = attacking(Array(7).fill("ogn-088-298"), [], true, "ogn-296-298");
    choose(game, targets);
    game.settle({ triggerOrder: "listed" });
    expect(game.state.prompt).toMatchObject({ type: "splitDamage", amount: 7 });
    game.playerOne.assignSplitDamage(Object.fromEntries(targets.map((id) => [id, 1])));
    expect(targets.map((id) => game.card(id).damage)).toEqual(Array(7).fill(1));
  });
  it("permits zero targets without an allocation prompt", () => {
    const { game, targets } = attacking();
    choose(game, []);
    game.settle({ triggerOrder: "listed" });
    expect(game.state.prompt).toBeUndefined();
    expect(targets.map((id) => game.card(id).damage)).toEqual([0, 0]);
  });
  it("rejects malformed allocations and interruptions atomically", () => {
    const { game, targets } = attacking();
    choose(game, targets);
    game.settle({ triggerOrder: "listed" });
    const before = game.state;
    for (const allocations of [
      { [targets[0]]: 5 },
      { [targets[0]]: 0, [targets[1]]: 5 },
      { [targets[0]]: 2.5, [targets[1]]: 2.5 },
      { [targets[0]]: -1, [targets[1]]: 6 },
      { [targets[0]]: 2, [targets[1]]: 2 },
      { [targets[0]]: 2, [targets[1]]: 3, alien: 0 },
    ]) {
      game.playerOne.expectFailure({ type: "assignSplitDamage", allocations });
      expect(game.state).toEqual(before);
    }
    game.playerTwo.expectFailure({
      type: "assignSplitDamage",
      allocations: { [targets[0]]: 2, [targets[1]]: 3 },
    });
    game.playerOne.expectFailure({ type: "pass" });
    expect(game.state).toEqual(before);
  });
  it("adds the damage bonus once to the split pool", () => {
    const { game, targets } = attacking(undefined, [], true);
    choose(game, targets);
    game.settle({ triggerOrder: "listed" });
    game.playerOne.assignSplitDamage({ [targets[0]]: 2, [targets[1]]: 4 });
    expect(targets.map((id) => game.card(id).damage)).toEqual([2, 4]);
  });
  it.each([false, true])("rechecks targets after a return reaction (all gone: %s)", (allGone) => {
    const { game, targets } = attacking(
      allGone ? ["ogn-219-298"] : ["ogn-219-298", "ogn-088-298"],
      ["ogn-104-298"],
    );
    choose(game, targets);
    if (game.state.priority !== "p2") game.pass();
    play(game, "ogn-104-298", [[targets[0]]], "p2");
    game.settle({ triggerOrder: "listed" });
    expect(game.card(targets[0]).zone).toBe("hand");
    if (allGone) expect(game.state.prompt).toBeUndefined();
    else {
      expect(game.state.prompt).toMatchObject({
        type: "splitDamage",
        targets: [targets[1]],
        amount: 5,
      });
      game.playerOne.assignSplitDamage({ [targets[1]]: 5 });
      expect(game.card(targets[1]).damage).toBe(5);
    }
  });
  it("pays Deflect for every target at finalization", () => {
    const { game, targets } = attacking(["ogn-041-298", "ogn-041-298"]);
    game.playerOne.expectFailure({ type: "chooseTargets", targets: [targets] });
    game.playerOne.power(runeIds.fury, 4);
    choose(game, targets);
    expect(game.playerOne.state.power.fury).toBe(0);
    game.settle({ triggerOrder: "listed" });
    expect(game.state.prompt).toMatchObject({ type: "splitDamage", targets });
  });
  it("prevention consumes the allocation without damage events", () => {
    const { game, targets } = attacking(undefined, ["ogn-145-298"], true);
    choose(game, targets);
    if (game.state.priority !== "p2") game.pass();
    play(game, "ogn-145-298", [], "p2");
    game.settle({ triggerOrder: "listed" });
    game.playerOne.assignSplitDamage({ [targets[0]]: 2, [targets[1]]: 4 });
    expect(targets.map((id) => game.card(id).damage)).toEqual([0, 0]);
    expect(game.state.events.filter((e) => e.type === "damage")).toEqual([]);
  });
  it("deals every damage instance before cleaning up lethal units", () => {
    const { game, targets } = attacking(["ogn-010-298", "ogn-010-298"]);
    choose(game, targets);
    game.settle({ triggerOrder: "listed" });
    game.playerOne.assignSplitDamage({ [targets[0]]: 2, [targets[1]]: 3 });
    expect(targets.map((id) => game.card(id).zone)).toEqual(["trash", "trash"]);
    const damage = game.state.events.filter(
      (e) => e.type === "damage" && targets.includes(e.card ?? ""),
    );
    const deaths = game.state.events.filter(
      (e) => e.type === "killed" && targets.includes(e.card ?? ""),
    );
    expect(damage.map((e) => e.amount)).toEqual([2, 3]);
    expect(deaths).toHaveLength(2);
    expect(Math.max(...damage.map((e) => e.sequence))).toBeLessThan(
      Math.min(...deaths.map((e) => e.sequence)),
    );
  });
  it("enumerates legal allocations and resumes exactly after serialization", () => {
    const { game, targets } = attacking();
    choose(game, targets);
    game.settle({ triggerOrder: "listed" });
    const saved = JSON.parse(JSON.stringify(game.state));
    expect(projectGame(saved, "p1").prompt).toMatchObject({
      type: "splitDamage",
      targets,
      amount: 5,
    });
    const choices = [...suggestedActions(saved, "p1")];
    expect(choices).toHaveLength(4);
    for (const action of choices) expect(applyAction(saved, "p1", action).ok).toBe(true);
    const result = applyAction(saved, "p1", choices[0]);
    game.act("p1", choices[0]);
    expect(result.state).toEqual(game.state);
  });
});
