import { describe, expect, it } from "vitest";
import { RiftboundTestEngine, keyword, suggestedActions, applyAction } from "./index.ts";
import type { PlayerFixture } from "./index.ts";
const kennen = "ven-113-166",
  brittle = "ven-003-166",
  wallop = "ogn-146-298",
  unit = "ogn-088-298",
  gear = "unl-138-219",
  fury = "ogn-007-298",
  chaos = "ogn-166-298";
function setup(p1: PlayerFixture = {}, p2: PlayerFixture = {}) {
  return new RiftboundTestEngine(
    {
      p1: {
        ...p1,
        board: [
          ...Array.from({ length: 10 }, () => ({ cardId: fury })),
          ...Array.from({ length: 5 }, () => ({ cardId: chaos })),
          { cardId: kennen },
          { cardId: gear },
          { cardId: unit, ready: false },
          ...(p1.board ?? []),
        ],
      },
      p2,
    },
    ["ogn-278-298", "ogn-297-298"],
  );
}

function grant(game: RiftboundTestEngine, target: string) {
  game.playerOne.move([game.id("p1", kennen, "board")], "battlefield:0");
  game.settle({ triggerOrder: "listed", showdown: true });
  expect(game.state.prompt?.type).toBe("targets");
  game.playerOne.chooseTargets([[target]]);
  game.settle({ triggerOrder: "listed", showdown: true });
}
describe("Kennen and granted Flow", () => {
  it("Burns the top two cards on play", () => {
    const game = setup({ hand: [kennen], deck: [brittle, wallop, unit] });
    game.playerOne.energy(3);
    game.playerOne.power(chaos);
    game.playerOne.play(game.id("p1", kennen, "hand"));
    game.settle({ triggerOrder: "listed" });
    expect(game.playerOne.state.trash.map((id) => game.card(id).cardId)).toEqual([brittle, wallop]);
    expect(game.playerOne.state.deck).toHaveLength(1);
  });
  it("grants a previously unplayable spell Flow equal to its printed cost", () => {
    const game = setup({ trash: [wallop] }),
      target = game.id("p1", wallop, "trash");
    grant(game, target);
    expect(keyword(game.state, game.card(target), "flow")).toBe(1);
    game.playerOne.energy(2);
    game.playerOne.play(target, { targets: [[game.id("p1", unit, "board")]] });
    game.settle({ triggerOrder: "listed" });
    expect(game.card(target).zone).toBe("banished");
    expect(game.card(target).grantedFlow ?? []).toHaveLength(0);
  });
  it.each([0, 1])("chooses printed or granted Flow cost %i", (trashOption) => {
    const game = setup({ trash: [brittle] }),
      target = game.id("p1", brittle, "trash");
    grant(game, target);
    expect(keyword(game.state, game.card(target), "flow")).toBe(2);
    game.playerOne.energy(trashOption === 0 ? 4 : 2);
    game.playerOne.power(fury);
    game.playerOne.play(target, { trashOption, targets: [[game.id("p1", gear, "board")]] });
    game.settle({ triggerOrder: "listed" });
    expect(game.playerOne.state.energy).toBe(0);
    expect(game.card(target).zone).toBe("banished");
  });
  it("does not silently substitute a cheaper granted cost for the default printed cost", () => {
    const game = setup({ trash: [brittle] }),
      target = game.id("p1", brittle, "trash");
    grant(game, target);
    game.playerOne.energy(2);
    game.playerOne.power(fury);
    game.playerOne.expectFailure({
      type: "play",
      card: target,
      targets: [[game.id("p1", gear, "board")]],
    });
  });
  it.each([-1, 2, 0.5])("rejects invalid Flow option %i", (trashOption) => {
    const game = setup({ trash: [brittle] }),
      target = game.id("p1", brittle, "trash");
    grant(game, target);
    game.playerOne.energy(4);
    game.playerOne.power(fury);
    game.playerOne.expectFailure({
      type: "play",
      card: target,
      trashOption,
      targets: [[game.id("p1", gear, "board")]],
    });
  });
  it("expires a grant in trash at turn end without removing printed Flow", () => {
    const game = setup({ trash: [brittle] }),
      target = game.id("p1", brittle, "trash");
    grant(game, target);
    game.playerOne.endTurn();
    game.settle({ triggerOrder: "listed", showdown: true });
    expect(game.card(target).grantedFlow ?? []).toHaveLength(0);
    expect(keyword(game.state, game.card(target), "flow")).toBe(1);
  });
  it("expires the only permission on a spell without printed Flow", () => {
    const game = setup({ trash: [wallop] }),
      target = game.id("p1", wallop, "trash");
    grant(game, target);
    game.playerOne.endTurn();
    game.settle({ triggerOrder: "listed", showdown: true });
    game.playerTwo.endTurn();
    game.settle({ triggerOrder: "listed", showdown: true });
    game.playerOne.energy(2);
    expect(keyword(game.state, game.card(target), "flow")).toBe(0);
    game.playerOne.expectFailure({
      type: "play",
      card: target,
      targets: [[game.id("p1", unit, "board")]],
    });
  });
  it("rejects another player's trash and a unit in its own trash", () => {
    const game = setup({ trash: [unit, wallop] }, { trash: [brittle] });
    game.playerOne.move([game.id("p1", kennen, "board")], "battlefield:0");
    game.settle({ triggerOrder: "listed", showdown: true });
    for (const target of [game.id("p1", unit, "trash"), game.id("p2", brittle, "trash")])
      game.playerOne.expectFailure({ type: "chooseTargets", targets: [[target]] });
  });
  it("suggests both cost options and serializes the cheaper selection", () => {
    const game = setup({ trash: [brittle] }),
      target = game.id("p1", brittle, "trash");
    grant(game, target);
    game.playerOne.energy(4);
    game.playerOne.power(fury);
    const actions = [...suggestedActions(game.state, "p1")]
      .filter((a) => a.type === "play")
      .filter((a) => a.card === target);
    expect(new Set(actions.map((a) => a.trashOption))).toEqual(new Set([0, 1]));
    const action = actions.find((a) => a.trashOption === 1)!;
    expect(applyAction(JSON.parse(JSON.stringify(game.state)), "p1", action).ok).toBe(true);
  });
});
