import { describe, expect, it } from "vitest";
import { RiftboundTestEngine, applyAction, suggestedActions, projectGame } from "./index.ts";
import type { PlayerFixture } from "./index.ts";
const rune = "ogn-126-298",
  calm = "ogn-042-298",
  unit = "ogn-219-298",
  sona = "ogn-073-298",
  child = "ogs-017-024",
  peak = "ogn-289-298";
type Kind = "sona" | "child" | "peak";
function setup(kind: Kind, p1: PlayerFixture = {}, p2: PlayerFixture = {}) {
  const resources = () => [
    ...Array.from({ length: 5 }, () => ({ cardId: rune, ready: false })),
    ...Array.from({ length: 4 }, () => ({ cardId: calm })),
  ];
  const game = new RiftboundTestEngine(
    {
      p1: {
        ...(kind === "child" ? { legend: child } : {}),
        ...p1,
        board: [
          ...resources(),
          {
            cardId: kind === "sona" ? sona : unit,
            location: kind === "sona" ? "battlefield:0" : "p1:base",
          },
          ...(p1.board ?? []),
        ],
      },
      p2: { ...p2, board: [...resources(), ...(p2.board ?? [])] },
    },
    [kind === "peak" ? peak : "ogn-278-298", "ogn-297-298"],
  );
  if (kind === "peak") {
    game.playerOne.move([game.id("p1", unit)], "battlefield:0");
    game.pass();
    game.pass();
    game.settle({ triggerOrder: "listed" });
  }
  return game;
}

const readied = (game: RiftboundTestEngine) =>
  game.state.events.filter((e) => e.type === "readied" && e.player === "p1").map((e) => e.card);
for (const kind of ["sona", "child", "peak"] as const)
  describe(`${kind}: rune targets at finalization`, () => {
    const max = kind === "sona" ? 4 : 2;
    for (const count of [0, 1, max])
      it(`allows ${count} distinct rune targets before responses`, () => {
        const game = setup(kind),
          selected = game.ids("p1", rune, "board").slice(0, count);
        game.playerOne.endTurn();
        expect(game.state.prompt?.type).toBe("targets");
        game.playerOne.chooseTargets([selected]);
        expect(game.state.chain.at(-1)?.targets[0].map((ref) => ref.id)).toEqual(selected);
        expect(selected.every((id) => !game.card(id).ready)).toBe(true);
        game.settle({ triggerOrder: "listed" });
        expect(readied(game)).toEqual(selected);
        expect(game.state.turnPlayer).toBe("p2");
      });
    it("rejects too many, repeated, and non-rune targets without committing state", () => {
      const game = setup(kind),
        ids = game.ids("p1", rune, "board"),
        nonRune = game.id("p1", kind === "sona" ? sona : unit);
      game.playerOne.endTurn();
      const before = game.state;
      for (const targets of [ids.slice(0, max + 1), [ids[0], ids[0]], [nonRune]])
        game.playerOne.expectFailure({ type: "chooseTargets", targets: [targets] });
      expect(game.state).toEqual(before);
    });
    it("does not retarget a rune recycled in response", () => {
      const game = setup(kind),
        [first, second, other] = game.ids("p1", rune, "board");
      game.playerOne.endTurn();
      game.playerOne.chooseTargets([[first, second]]);
      game.playerOne.rune(first, "power");
      game.settle({ triggerOrder: "listed" });
      expect(game.card(first)).toMatchObject({ zone: "runeDeck", ready: false });
      expect(game.card(second).ready).toBe(true);
      expect(game.card(other).ready).toBe(false);
      expect(readied(game)).toEqual([second]);
    });
    it("can target an already ready rune and ready it after it exhausts in response", () => {
      const game = setup(kind),
        selected = game.ids("p1", calm, "board")[0];
      game.playerOne.endTurn();
      game.playerOne.chooseTargets([[selected]]);
      game.playerOne.rune(selected, "energy");
      game.settle({ triggerOrder: "listed" });
      expect(readied(game)).toEqual([selected]);
    });
    it("serializes targets and suggestions without reopening selection on resolution", () => {
      const game = setup(kind),
        selected = game.ids("p1", rune, "board").slice(0, 2);
      game.playerOne.endTurn();
      const action = { type: "chooseTargets" as const, targets: [selected] };
      expect([...suggestedActions(game.state, "p1")]).toContainEqual(
        expect.objectContaining(action),
      );
      const result = applyAction(JSON.parse(JSON.stringify(game.state)), "p1", action);
      game.act("p1", action);
      expect(result.ok).toBe(true);
      if (result.ok)
        expect(JSON.parse(JSON.stringify(result.state))).toEqual(
          JSON.parse(JSON.stringify(game.state)),
        );
      expect(
        projectGame(game.state, "p2")
          .chain.at(-1)
          ?.targets[0].map((ref) => ref.id),
      ).toEqual(selected);
      game.settle({ triggerOrder: "listed" });
      expect(game.state.prompt).toBeUndefined();
    });
  });
for (const kind of ["child", "peak"] as const)
  it(`${kind} can ready an opponent's runes`, () => {
    const game = setup(kind),
      selected = game.ids("p2", rune, "board").slice(0, 2);
    game.playerOne.endTurn();
    game.playerOne.chooseTargets([selected]);
    game.pass();
    game.playerTwo.rune(selected[0], "power");
    game.settle({ triggerOrder: "listed" });
    expect(readied(game)).toEqual([selected[1]]);
  });
it("Sona rejects enemy runes and requires being at a battlefield when her turn ends", () => {
  const game = setup("sona");
  game.playerOne.endTurn();
  game.playerOne.expectFailure({ type: "chooseTargets", targets: [[game.id("p2", rune)]] });
  const atBase = new RiftboundTestEngine({
    p1: { board: [{ cardId: sona }, { cardId: rune, ready: false }] },
  });
  atBase.playerOne.endTurn();
  expect(atBase.state.prompt).toBeUndefined();
  expect(readied(atBase)).toEqual([]);
});
it("Sona does not ready a newly channeled rune instead of her original targets", () => {
  const game = setup("sona", { hand: ["ogn-104-298"], runeDeck: [rune] }),
    selected = game.ids("p1", rune, "board").slice(0, 2),
    source = game.id("p1", sona);
  game.playerOne.energy(1);
  game.playerOne.endTurn();
  game.playerOne.chooseTargets([selected]);
  game.playerOne.play(game.id("p1", "ogn-104-298", "hand"), { targets: [[source]] });
  game.settle({ triggerOrder: "listed" });
  expect(readied(game)).toEqual(selected);
  expect(
    game
      .ids("p1", rune, "board")
      .filter((id) => !selected.includes(id))
      .every((id) => !game.card(id).ready),
  ).toBe(true);
});
it("empty boards still allow a zero-target trigger to finalize", () => {
  const game = new RiftboundTestEngine({ p1: { legend: child } });
  game.playerOne.endTurn();
  expect(game.state.prompt?.type).toBe("targets");
  game.playerOne.chooseTargets([[]]);
  game.settle({ triggerOrder: "listed" });
  expect(game.state.turnPlayer).toBe("p2");
});
