import { expect, it } from "vitest";
import { RiftboundTestEngine, might, zoneMightPreviews } from "./index.ts";

it("does not mutate state and agrees with combat after the group moves", () => {
  const game = new RiftboundTestEngine(
    {
      p1: { board: [{ cardId: "ogn-219-298", buff: 1 }] },
      p2: { board: [{ cardId: "ogn-136-298", location: "battlefield:0" }] },
    },
    ["ogn-280-298", "ogn-294-298"],
  );
  const before = game.state;
  const preview = zoneMightPreviews(before).find(
    (p) => p.player === "p1" && p.location === "p1:base",
  )!;
  expect(game.state).toEqual(before);
  const unit = game.id("p1", "ogn-219-298");
  expect(preview.current).toBe(game.might(unit));
  game.playerOne.move([unit], "battlefield:0");
  expect(game.state.showdown?.combat).toBe(true);
  expect(preview.destinations[0]!.attack).toBe(might(game.state, game.state.cards[unit]!));
  const fighting = zoneMightPreviews(game.state).find(
    (p) => p.player === "p1" && p.location === "battlefield:0",
  )!;
  expect(fighting.current).toBe(preview.destinations[0]!.attack);
});

it("applies Assault, Shield, buffs, reductions and destination bonuses through combat queries", () => {
  const game = new RiftboundTestEngine(
    {
      p1: {
        hand: ["ogn-093-298"],
        board: [
          { cardId: "rad-088-167", buff: 1 },
          ...Array.from({ length: 3 }, () => ({ cardId: "ogn-089-298" })),
        ],
      },
      p2: { board: [{ cardId: "ogn-136-298", location: "battlefield:0" }] },
    },
    ["ogn-280-298", "ogn-294-298"],
  );
  game.playerOne
    .energy(2)
    .power("ogn-089-298")
    .play("ogn-093-298", { targets: [[game.id("p1", "rad-088-167")]] });
  game.resolveChain();
  const state = game.state;
  const before = structuredClone(state);
  const preview = zoneMightPreviews(state).find((p) => p.player === "p1")!;
  expect(state).toEqual(before);
  expect(preview.current).toBe(1);
  expect(preview.destinations).toEqual([
    { location: "battlefield:0", attack: 3, defense: 3 },
    { location: "battlefield:1", attack: 4, defense: 4 },
  ]);
  game.playerOne.move([game.id("p1", "rad-088-167")], "battlefield:0");
  expect(game.playerOne.might("rad-088-167")).toBe(3);
});

it("clamps each unit before summing", () => {
  const game = new RiftboundTestEngine({
    p1: { board: [{ cardId: "ogn-219-298" }, { cardId: "rad-088-167" }] },
  });
  const state = game.state;
  state.cards[game.id("p1", "ogn-219-298")]!.modifiers = [{ amount: -9 }];
  const preview = zoneMightPreviews(state).find((p) => p.player === "p1")!;
  expect(preview.current).toBe(2);
  expect(preview.units).toBe(2);
});
