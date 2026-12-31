import { expect, it } from "vitest";
import {
  applyAction,
  planRunePayment,
  RiftboundTestEngine,
  runeBoard,
} from "@tcg/riftbound-engine";
import {
  actionAtDrop,
  automatedAdvanceAction,
  automatedBoardLocation,
  automatedCardActions,
} from "./automated-board-interactions";

it("routes a hand card to its native play location and retains native rune payment", () => {
  const game = new RiftboundTestEngine({
    p1: { hand: ["ogn-136-298"], board: runeBoard(2, ["body"]) },
  });
  const card = game.state.players.p1.hand[0]!;
  const options = automatedCardActions(game.state, card, { target: "zone:p1:base" });
  expect(options.actions).toHaveLength(1);
  const action = options.actions[0]!;
  expect(action.type).toBe("play");
  expect(actionAtDrop(game.state, action, "zone:p2:base")).toBe(false);
  const payment = action.type === "play" ? planRunePayment(game.state, "p1", action) : undefined;
  expect(payment?.status).toBe("ready");
  if (payment?.status !== "ready") throw new Error("Expected a native payment plan");
  for (const command of payment.actions) game.playerOne.act(command);
  expect(game.state.cards[card]?.zone).toBe("board");
  expect(game.state.cards[card]?.location).toBe("p1:base");
});

it("moves ready units only to native legal locations and rejects opponent card sources", () => {
  const game = new RiftboundTestEngine({
    p1: { board: [{ cardId: "ogn-219-298" }] },
    p2: { hand: ["ogn-136-298"] },
  });
  const unit = Object.values(game.state.cards).find(
    (card) => card.controller === "p1" && card.zone === "board",
  )!;
  const options = automatedCardActions(game.state, unit.id, { target: "zone:shared:play" });
  expect(
    options.actions.some(
      (action) => action.type === "move" && action.destination === game.state.battlefields[0]!.id,
    ),
  ).toBe(true);
  for (const action of options.actions) expect(applyAction(game.state, "p1", action).ok).toBe(true);
  expect(automatedCardActions(game.state, game.state.players.p2.hand[0]!).actions).toEqual([]);
  expect(automatedCardActions(game.state, unit.id, { target: "zone:p1:discard" }).actions).toEqual(
    [],
  );
  expect(automatedBoardLocation(game.state, "zone:shared:battlefieldTwo")).toBe(
    game.state.battlefields[1]!.id,
  );
  expect(automatedBoardLocation(game.state, "zone:shared:battlefieldThree")).toBeUndefined();
});

it("keeps later card actions reachable when a source has more choices than the first page", () => {
  const game = new RiftboundTestEngine({
    p1: {
      hand: ["ogn-136-298", "ogn-137-298"],
      board: [
        ...runeBoard(7, ["body"]),
        ...Array.from({ length: 3 }, () => ({ cardId: "ogn-219-298" })),
      ],
    },
  });
  for (const id of game.state.players.p1.hand)
    expect(automatedCardActions(game.state, id, { limit: 1 }).actions).toHaveLength(1);
  expect(automatedAdvanceAction(game.state)).toEqual({ type: "endTurn" });
  game.playerOne.act({ type: "endTurn" });
  expect(automatedAdvanceAction(game.state)).toBeUndefined();
});

it("filters ordered target choices before paging and preserves repeated identities", () => {
  const game = new RiftboundTestEngine({
    p1: { hand: ["ogn-029-298"], board: runeBoard(12, ["fury"]) },
    p2: { board: Array.from({ length: 8 }, () => ({ cardId: "ogn-088-298" })) },
  });
  const spell = game.id("p1", "ogn-029-298", "hand");
  const units = Object.values(game.state.cards).filter((card) => card.controller === "p2");
  const last = units.at(-1)!.id;
  const firstPage = automatedCardActions(game.state, spell, { limit: 40 });
  expect(firstPage.more).toBe(true);
  expect(
    firstPage.actions.some((action) => "targets" in action && action.targets?.[0]?.[0] === last),
  ).toBe(false);
  const narrowed = automatedCardActions(game.state, spell, {
    targetGroups: [[last], [last]],
    completeTargets: true,
  });
  expect(narrowed.more).toBe(false);
  expect(narrowed.actions).toHaveLength(1);
  expect(narrowed.actions[0]).toMatchObject({ targets: [[last], [last]] });
});
