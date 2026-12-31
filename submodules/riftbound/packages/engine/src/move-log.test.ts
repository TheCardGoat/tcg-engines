import { describe, expect, it } from "vitest";
import { RiftboundTestEngine, applyAction, projectGame } from "./index.ts";
import type { PlayerFixture } from "./index.ts";

const rookie = "ogn-136-298", // Pit Rookie: playing it asks for a friendly buff target
  bird = "ogn-216-298", // Soaring Scout
  blade = "ogn-213-298", // Hidden Blade: hideable spell
  order = "ogn-214-298",
  calm = "ogn-042-298";
function setup(p1: PlayerFixture = {}) {
  return new RiftboundTestEngine(
    {
      p1: {
        hand: [rookie, blade],
        ...p1,
        board: [
          ...Array.from({ length: 8 }, () => ({ cardId: order })),
          ...Array.from({ length: 8 }, () => ({ cardId: calm })),
          ...(p1.board ?? []),
        ],
      },
      p2: {
        board: [
          ...Array.from({ length: 8 }, () => ({ cardId: order })),
          ...Array.from({ length: 8 }, () => ({ cardId: calm })),
        ],
      },
    },
    ["ogn-294-298", "ogn-297-298"],
  );
}
function logOf(game: RiftboundTestEngine, action: string) {
  return game.state.moveLog.filter((entry) => entry.action === action);
}

describe("move log", () => {
  it("logs a unit play once with the actual Energy spent visible to both seats", () => {
    const game = setup({ board: [{ cardId: bird, location: "battlefield:0" }] });
    game.playerOne.energy(4);
    game.playerOne.play(game.id("p1", rookie, "hand"), { location: "battlefield:0" });
    if (game.state.prompt?.type === "targets")
      game.playerOne.chooseTargets([[game.id("p1", bird, "board")]]);
    const entry = logOf(game, "play").at(-1)!;
    expect(entry).toBeDefined();
    expect(entry.player).toBe("p1");
    expect(entry.turn).toBe(game.state.turn);
    expect(entry.private.text).toBe("Played Pit Rookie at Trifarian War Camp. Spent 2 energy");
    expect(entry.private.cardIds).toContain(game.id("p1", rookie));
    expect(entry.public.text).toBe("Played Pit Rookie at Trifarian War Camp. Spent 2 energy");
  });

  it("keeps a hidden play anonymous in the spectator variant", () => {
    const game = setup({ board: [{ cardId: bird, location: "battlefield:0" }] });
    game.playerOne.power(order, 1);
    game.playerOne.hide(game.id("p1", blade, "hand"), "battlefield:0");
    const entry = logOf(game, "hide").at(-1)!;
    expect(entry.private.text).toBe("Hid Hidden Blade at Trifarian War Camp. Spent 1 order power");
    expect(entry.private.cardIds).toContain(game.id("p1", blade));
    expect(entry.public.text).toBe("Hid a card at Trifarian War Camp. Spent 1 order power");
    expect(entry.public.cardIds).toBeUndefined();
  });

  it("hides recycled rune identities from spectators", () => {
    const game = setup();
    game.playerOne.power(calm, 1);
    const entry = logOf(game, "rune").at(-1)!;
    expect(entry.private.text).toBe("Channeled Calm Rune (+1 power)");
    expect(entry.public.text).toBe("Channeled a rune (+1 power)");
    expect(entry.public.cardIds).toBeUndefined();
  });

  it("logs the target decision of a played-card trigger as its own entry", () => {
    const game = setup({ board: [{ cardId: bird, location: "battlefield:0" }] });
    game.playerOne.energy(4);
    game.playerOne.play(game.id("p1", rookie, "hand"), { location: "battlefield:0" });
    expect(game.state.prompt?.type).toBe("targets");
    expect(logOf(game, "play")).toHaveLength(1);
    const target = game.id("p1", bird, "board");
    game.playerOne.chooseTargets([[target]]);
    expect(logOf(game, "play")).toHaveLength(1);
    const chosen = logOf(game, "chooseTargets");
    expect(chosen).toHaveLength(1);
    expect(chosen[0].player).toBe("p1");
    expect(chosen[0].private.text).toBe("Chose targets: Soaring Scout");
    expect(chosen[0].private.cardIds).toEqual([target]);
    expect(chosen[0].public.text).toBe("Chose targets: Soaring Scout");
  });

  it("does not log rejected actions", () => {
    const game = setup({ board: [{ cardId: bird }] });
    const before = game.state.moveLog.length;
    const result = applyAction(game.state, "p1", {
      type: "play",
      card: game.id("p1", rookie, "hand"),
      location: "battlefield:0",
    });
    expect(result.ok).toBe(false);
    expect(game.state.moveLog).toHaveLength(before);
  });

  it("logs moves and ending the turn", () => {
    const game = setup({ board: [{ cardId: bird }] });
    game.playerOne.move([game.id("p1", bird, "board")], "battlefield:0");
    const moved = logOf(game, "move").at(-1)!;
    expect(moved.private.text).toBe("Moved Soaring Scout to Trifarian War Camp");
    expect(moved.public.text).toBe(moved.private.text);
    expect(moved.public.cardIds).toEqual([game.id("p1", bird)]);
    game.pass();
    game.pass();
    const before = game.state.moveLog.length;
    game.act("p1", { type: "endTurn" });
    const ended = game.state.moveLog.at(-1)!;
    expect(ended.action).toBe("endTurn");
    expect(ended.player).toBe("p1");
    expect(ended.turn).toBe(1);
    expect(ended.public.text).toBe("Ended their turn (turn 1)");
    expect(game.state.moveLog).toHaveLength(before + 1);
  });

  it("projects private variants only to the acting player", () => {
    const game = setup();
    game.playerOne.power(calm, 1); // recycled rune: private name, public anonymous
    game.act("p1", { type: "endTurn" });
    game.playerTwo.energy(1);
    const p1View = projectGame(game.state, "p1");
    const p2View = projectGame(game.state, "p2");
    const spectator = projectGame(game.state);
    for (const view of [p1View, p2View, spectator])
      expect(view.moveLog.every((entry) => typeof entry.public.text === "string")).toBe(true);
    expect(p1View.moveLog.every((entry) => entry.player !== "p1" || !!entry.private)).toBe(true);
    expect(p1View.moveLog.every((entry) => entry.player !== "p2" || !entry.private)).toBe(true);
    expect(p2View.moveLog.every((entry) => entry.player !== "p2" || !!entry.private)).toBe(true);
    expect(p2View.moveLog.every((entry) => entry.player !== "p1" || !entry.private)).toBe(true);
    expect(spectator.moveLog.every((entry) => !entry.private)).toBe(true);
    const p1Rune = p1View.moveLog.find(
      (entry) => entry.player === "p1" && entry.action === "rune",
    )!;
    expect(p1Rune.private?.text).toBe("Channeled Calm Rune (+1 power)");
    const p1RuneForP2 = p2View.moveLog.find(
      (entry) => entry.player === "p1" && entry.action === "rune",
    )!;
    expect(p1RuneForP2.private).toBeUndefined();
    expect(p1RuneForP2.public.text).toBe("Channeled a rune (+1 power)");
  });

  it("numbers entries sequentially", () => {
    const game = setup();
    game.playerOne.energy(2);
    game.playerOne.energy(1);
    expect(game.state.moveLog.map((entry) => entry.sequence)).toEqual([1, 2, 3]);
  });
});
