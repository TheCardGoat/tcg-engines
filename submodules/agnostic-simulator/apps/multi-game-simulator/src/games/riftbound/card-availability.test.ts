import { expect, it } from "vitest";
import { RiftboundTestEngine, runeBoard } from "@tcg/riftbound-engine";
import { cardAvailability } from "./card-availability";

it("marks payable hand cards using ready runes, and excludes expensive cards and opposing secrets", () => {
  const game = new RiftboundTestEngine({
    p1: {
      hand: ["ogn-136-298", "ogn-142-298"],
      champion: "ogs-007-024",
      board: runeBoard(2, ["body"]),
    },
    p2: { hand: ["ogn-136-298"] },
  });
  const before = game.state;
  const result = cardAvailability(before);
  expect(result.available).toContain(game.id("p1", "ogn-136-298", "hand"));
  expect(result.available).not.toContain(game.id("p1", "ogn-142-298", "hand"));
  expect(result.available).not.toContain(game.id("p1", "ogs-007-024", "champion"));
  expect(result.available).not.toContain(game.id("p2", "ogn-136-298", "hand"));
  expect(result.uncertain).toEqual([]);
  expect(game.state).toEqual(before);
});

it("removes a hand cue after native play spends the available rune payment", () => {
  const game = new RiftboundTestEngine({
    p1: { hand: ["ogn-136-298", "ogn-136-298"], board: runeBoard(2, ["body"]) },
  });
  const [first, second] = game.state.players.p1.hand;
  expect(cardAvailability(game.state).available).toEqual(expect.arrayContaining([first, second]));
  for (const rune of game.ids("p1", "ogn-126-298", "board")) game.playerOne.rune(rune, "energy");
  game.playerOne.play(first!);
  game.resolveChain();
  expect(cardAvailability(game.state).available).not.toContain(second);
});

it("requires the native Power domain as well as enough Energy", () => {
  for (const domain of ["body", "fury"] as const) {
    const game = new RiftboundTestEngine({
      p1: { hand: ["ogs-007-024"], board: runeBoard(7, [domain]) },
    });
    expect(cardAvailability(game.state).available.includes(game.state.players.p1.hand[0]!)).toBe(
      domain === "body",
    );
  }
});

it("marks a ready board unit that can move, but not an exhausted unit with no ability", () => {
  const game = new RiftboundTestEngine({
    p1: { board: [{ cardId: "ogn-219-298" }, { cardId: "ogn-219-298", ready: false }] },
  });
  const units = game.ids("p1", "ogn-219-298", "board");
  const result = cardAvailability(game.state);
  expect(result.available).toContain(units[0]);
  expect(result.available).not.toContain(units[1]);
});

it("marks a gear activation only while its native source and target conditions are valid", () => {
  const game = new RiftboundTestEngine({
    p1: { board: [{ cardId: "ogn-017-298" }] },
    p2: { board: [{ cardId: "ogn-219-298", location: "battlefield:0" }] },
  });
  const gear = game.id("p1", "ogn-017-298", "board");
  const target = game.id("p2", "ogn-219-298", "board");
  expect(cardAvailability(game.state).available).toContain(gear);
  game.playerOne.activate(gear, 0, { targets: [[target]] });
  game.resolveChain();
  expect(cardAvailability(game.state).available).not.toContain(gear);
});

it("does not show action cues in another player's decision or overstate a bounded search", () => {
  const game = new RiftboundTestEngine({
    p1: { hand: ["ogn-136-298"], board: runeBoard(2, ["body"]) },
  });
  const card = game.state.players.p1.hand[0]!;
  const limited = cardAvailability(game.state, 0);
  expect(limited.available).toEqual([]);
  expect(limited.uncertain).toContain(card);
  game.playerOne.endTurn();
  expect(cardAvailability(game.state)).toEqual({ available: [], uncertain: [] });
});
