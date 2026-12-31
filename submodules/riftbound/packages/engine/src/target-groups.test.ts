import { testRunes as runeIds, runeBoard } from "./test-fixtures.ts";
import { describe, expect, it } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import { RiftboundTestEngine, suggestedActions, projectGame } from "./index.ts";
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

describe("collective target requirements", () => {
  it("Fox-Fire requires the combined Might and shared battlefield at finalization", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["ogn-256-298"],
          board: [
            ...runeBoard(12),
            { cardId: "ogn-219-298", location: "battlefield:0" },
            { cardId: "ogn-271-298", location: "battlefield:0" },
            { cardId: "ogn-271-298", location: "battlefield:1" },
          ],
        },
      },
      fields,
    );
    const big = game.id("p1", "ogn-219-298", "board");
    const [first, second] = game.ids("p1", "ogn-271-298");
    fund(game, "ogn-256-298");
    const before = game.state;
    const action = { type: "play" as const, card: game.id("p1", "ogn-256-298") };
    game.playerOne.expectFailure({ ...action, targets: [[big, first]] });
    game.playerOne.expectFailure({ ...action, targets: [[first, second]] });
    game.playerOne.expectFailure({ ...action, targets: [[first, first]] });
    expect(game.state).toEqual(before);
    game.act("p1", { ...action, targets: [[big]] });
    game.settle({ triggerOrder: "listed" });
    expect(game.card(big).zone).toBe("trash");
    expect(game.card(first).zone).toBe("board");
  });

  it("Fox-Fire allows zero targets", () => {
    const game = new RiftboundTestEngine(
      { p1: { hand: ["ogn-256-298"], board: runeBoard(12) } },
      fields,
    );
    play(game, "ogn-256-298", [[]]);
    game.settle({ triggerOrder: "listed" });
    expect(game.playerOne.state.played).toBe(1);
    expect(game.state.prompt).toBeUndefined();
  });

  it("Fox-Fire kills all four legal one-Might targets together", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["ogn-256-298"],
          board: [
            ...runeBoard(12),
            ...Array.from({ length: 4 }, () => ({
              cardId: "ogn-271-298",
              location: "battlefield:0" as const,
            })),
          ],
        },
      },
      fields,
    );
    const victims = game.ids("p1", "ogn-271-298");
    play(game, "ogn-256-298", [victims]);
    game.settle({ triggerOrder: "listed" });
    expect(victims.every((id) => game.card(id).zone === "removed")).toBe(true);
    expect(game.state.events.filter((event) => event.type === "killed")).toHaveLength(4);
  });

  for (const keepBig of [true, false])
    it(`Fox-Fire accepts either inclusion-maximal subset after a reaction (keep big=${keepBig})`, () => {
      const game = new RiftboundTestEngine(
        {
          p1: {
            hand: ["ogn-256-298", "ogn-207-298"],
            board: [
              ...runeBoard(12),
              ...Array.from({ length: 5 }, () => ({
                cardId: "ogn-271-298",
                location: "battlefield:0" as const,
              })),
            ],
          },
        },
        fields,
      );
      const [big, a, b, c, unchosen] = game.ids("p1", "ogn-271-298");
      play(game, "ogn-256-298", [[big, a, b, c]]);
      play(game, "ogn-207-298", [[big]]);
      game.settle({ triggerOrder: "listed" });
      expect(game.state.prompt).toMatchObject({
        type: "targetSubset",
        player: "p1",
        targets: [[big, a, b, c]],
      });
      expect(game.card(big).zone).toBe("board");
      expect(game.playerOne.state.played).toBe(1); // The resolving Fox-Fire has not finished.
      const before = game.state;
      game.playerOne.expectFailure({ type: "chooseTargetSubset", targets: [[]] });
      game.playerOne.expectFailure({ type: "chooseTargetSubset", targets: [[a, b]] });
      game.playerOne.expectFailure({ type: "chooseTargetSubset", targets: [[a, b, unchosen]] });
      game.playerTwo.expectFailure({ type: "chooseTargetSubset", targets: [[big]] });
      game.playerOne.expectFailure({ type: "pass" });
      game.playerOne.expectFailure({
        type: "rune",
        card: game.id("p1", runeIds.fury, "board"),
        mode: "energy",
      });
      expect(game.state).toEqual(before);
      const choices = [...suggestedActions(game.state, "p1")].filter(
        (action) => action.type === "chooseTargetSubset",
      );
      expect(choices).toHaveLength(2);
      expect(projectGame(game.state, "p1").prompt).toMatchObject({
        type: "targetSubset",
        targets: [[big, a, b, c]],
      });
      game.playerOne.chooseTargetSubset([keepBig ? [big] : [a, b, c]]);
      expect(game.card(big).zone).toBe(keepBig ? "removed" : "board");
      expect([a, b, c].every((id) => game.card(id).zone === (keepBig ? "board" : "removed"))).toBe(
        true,
      );
      expect(game.card(unchosen).zone).toBe("board");
      expect(game.state.prompt).toBeUndefined();
      expect(game.playerOne.state.played).toBe(2);
    });

  it("a target that becomes individually illegal is removed before evaluating the remaining group", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["ogn-256-298", "ogn-104-298"],
          board: [
            ...runeBoard(12),
            { cardId: "ogn-096-298", location: "battlefield:0" },
            { cardId: "ogn-271-298", location: "battlefield:0" },
          ],
        },
      },
      fields,
    );
    const sentry = game.id("p1", "ogn-096-298", "board");
    const recruit = game.id("p1", "ogn-271-298");
    play(game, "ogn-256-298", [[sentry, recruit]]);
    play(game, "ogn-104-298", [[sentry]]);
    game.settle({ triggerOrder: "listed" });
    expect(game.card(sentry).zone).toBe("hand");
    expect(game.card(recruit).zone).toBe("removed");
    expect(game.state.prompt).toBeUndefined();
  });

  it("Facebreaker rejects friendly and enemy targets at different battlefields", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["ogn-220-298"],
          board: [...runeBoard(12), { cardId: "ogn-219-298", location: "battlefield:0" }],
        },
        p2: { board: [{ cardId: "ogn-219-298", location: "battlefield:1" }] },
      },
      fields,
    );
    fund(game, "ogn-220-298");
    game.playerOne.expectFailure({
      type: "play",
      card: game.id("p1", "ogn-220-298"),
      targets: [[game.id("p1", "ogn-219-298", "board")], [game.id("p2", "ogn-219-298")]],
    });
  });

  it("Facebreaker stuns both sides of a combat at the same battlefield", () => {
    const game = new RiftboundTestEngine(
      {
        p1: { hand: ["ogn-220-298"], board: [...runeBoard(12), { cardId: "ogn-219-298" }] },
        p2: { board: [{ cardId: "ogn-219-298", location: "battlefield:0" }] },
      },
      fields,
    );
    const ally = game.id("p1", "ogn-219-298", "board"),
      enemy = game.id("p2", "ogn-219-298");
    game.playerOne.move([ally], "battlefield:0");
    play(game, "ogn-220-298", [[ally], [enemy]]);
    game.settle({ triggerOrder: "listed" });
    expect(game.card(ally).stunned).toBe(true);
    expect(game.card(enemy).stunned).toBe(true);
  });

  it("Facebreaker still stuns the remaining legal target when the other is returned", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["ogn-220-298", "ogn-104-298"],
          board: [...runeBoard(12), { cardId: "ogn-219-298" }],
        },
        p2: { board: [{ cardId: "ogn-219-298", location: "battlefield:0" }] },
      },
      fields,
    );
    const ally = game.id("p1", "ogn-219-298", "board"),
      enemy = game.id("p2", "ogn-219-298");
    game.playerOne.move([ally], "battlefield:0");
    play(game, "ogn-220-298", [[ally], [enemy]]);
    play(game, "ogn-104-298", [[ally]]);
    game.settle({ triggerOrder: "listed" });
    expect(game.card(ally).zone).toBe("hand");
    expect(game.card(enemy).stunned).toBe(true);
    expect(game.state.prompt).toBeUndefined();
  });
  it("the only legal subset can be empty when the target grows beyond the entire Might budget", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["ogn-256-298", "ogn-207-298"],
          board: [...runeBoard(12), { cardId: "ogn-219-298", location: "battlefield:0" }],
        },
      },
      fields,
    );
    const victim = game.id("p1", "ogn-219-298", "board");
    play(game, "ogn-256-298", [[victim]]);
    play(game, "ogn-207-298", [[victim]]);
    game.settle({ triggerOrder: "listed" });
    expect(game.state.prompt?.type).toBe("targetSubset");
    game.playerOne.chooseTargetSubset([[]]);
    expect(game.card(victim).zone).toBe("board");
    expect(game.playerOne.state.played).toBe(2);
  });

  it("Deflect is paid for original targets even if resolution later excludes them", () => {
    const game = new RiftboundTestEngine(
      {
        p1: { hand: ["ogn-256-298", "ogn-207-298"], board: runeBoard(12) },
        p2: {
          board: [
            { cardId: "ogn-013-298", location: "battlefield:0" },
            { cardId: "ogn-271-298", location: "battlefield:0" },
          ],
        },
      },
      fields,
    );
    const poro = game.id("p2", "ogn-013-298"),
      recruit = game.id("p2", "ogn-271-298");
    fund(game, "ogn-256-298");
    const cast = {
      type: "play" as const,
      card: game.id("p1", "ogn-256-298"),
      targets: [[poro, recruit]],
    };
    game.playerOne.expectFailure(cast);
    game.playerOne.power(runeIds.fury);
    game.act("p1", cast);
    game.playerOne.power(runeIds.fury); // Deflect for the second spell also applies.
    play(game, "ogn-207-298", [[poro]]);
    game.settle({ triggerOrder: "listed" });
    game.playerOne.chooseTargetSubset([[recruit]]);
    expect(game.card(poro).zone).toBe("board");
    expect(game.card(recruit).zone).toBe("removed");
    expect(game.playerOne.state.power.fury ?? 0).toBe(0);
  });

  it("Hidden Fox-Fire keeps the additional location restriction and ignores its base cost", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["ogn-256-298"],
          board: [
            ...runeBoard(12),
            { cardId: "ogn-219-298", location: "battlefield:0" },
            { cardId: "ogn-271-298", location: "battlefield:1" },
          ],
        },
      },
      fields,
    );
    const fox = game.id("p1", "ogn-256-298"),
      local = game.id("p1", "ogn-219-298", "board"),
      remote = game.id("p1", "ogn-271-298");
    game.playerOne.power(runeIds.calm);
    game.playerOne.hide(fox, "battlefield:0");
    game.playerOne.endTurn();
    game.playerTwo.endTurn();
    game.settle({ triggerOrder: "listed" });
    game.playerOne.expectFailure({ type: "play", card: fox, targets: [[remote]] });
    expect(game.playerOne.state.energy).toBe(0);
    game.playerOne.play(fox, { targets: [[local]] });
    game.settle({ triggerOrder: "listed" });
    expect(game.card(local).zone).toBe("trash");
    expect(game.card(remote).zone).toBe("board");
  });
});
