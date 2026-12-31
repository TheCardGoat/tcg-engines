import { describe, expect, it } from "vitest";

import {
  RiftboundTestEngine,
  applyAction,
  suggestedActions,
} from "../../../../engine/src/index.ts";

import {
  fields,
  runes,
  resources,
  settle,
  fund,
  play,
  hiddenPlay,
} from "../testing/quick-draw-hidden.ts";

describe("Edge of Night", () => {
  it("Edge of Night recalls to base but chooses and attaches at its original Hidden battlefield", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["sfd-139-221"],
          board: [
            ...resources(),
            { cardId: "ogn-219-298", location: "battlefield:0" },
            { cardId: "ogn-088-298" },
          ],
        },
      },
      fields,
    );
    const gear = hiddenPlay(game, "sfd-139-221"),
      unit = game.id("p1", "ogn-219-298", "board"),
      baseUnit = game.id("p1", "ogn-088-298");
    expect(game.state.cards[gear].location).toBe("p1:base");
    expect(game.state.prompt).toMatchObject({ type: "targets", candidates: [[unit]] });
    expect(game.attempt("p1", { type: "chooseTargets", targets: [[baseUnit]] })).toMatchObject({
      ok: false,
      state: game.state,
    });
    expect([...suggestedActions(game.state, "p1")]).toContainEqual(
      expect.objectContaining({ type: "chooseTargets", targets: [[unit]] }),
    );
    game.playerOne.chooseTargets([[unit]]);
    const action = { type: "pass" as const },
      before = game.state;
    const replay = applyAction(JSON.parse(JSON.stringify(before)), before.priority, action);
    game.pass();
    expect(replay.ok).toBe(true);
    expect(JSON.parse(JSON.stringify(replay.state))).toEqual(
      JSON.parse(JSON.stringify(game.state)),
    );
    settle(game);
    expect(game.state.cards[gear]).toMatchObject({
      location: "battlefield:0",
      attachedTo: { id: unit },
    });
    expect(game.state.events.filter((e) => e.type === "recalled" && e.card === gear)).toHaveLength(
      1,
    );
    expect(game.state.events.some((e) => e.type === "equipped")).toBe(false);
  });
  it("Edge of Night mistargets a unit that leaves its Hidden battlefield before resolution", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["sfd-139-221", "ogs-011-024"],
          board: [...resources(), { cardId: "ogn-219-298", location: "battlefield:0" }],
        },
      },
      fields,
    );
    const gear = hiddenPlay(game, "sfd-139-221"),
      unit = game.id("p1", "ogn-219-298", "board");
    game.playerOne.chooseTargets([[unit]]);
    fund(game, "ogs-011-024");
    game.playerOne.play(game.id("p1", "ogs-011-024"), { targets: [[unit]] });
    settle(game);
    expect(game.state.cards[unit].location).toBe("p1:base");
    expect(game.state.cards[gear].attachedTo).toBeUndefined();
    expect(game.state.cards[gear].location).toBe("p1:base");
  });
  it("Edge of Night played from hand has no automatic attachment without a Quick-Draw grant", () => {
    const game = new RiftboundTestEngine(
      { p1: { hand: ["sfd-139-221"], board: [...resources(), { cardId: "ogn-219-298" }] } },
      fields,
    );
    play(game, "sfd-139-221");
    settle(game);
    const gear = game.id("p1", "sfd-139-221"),
      unit = game.id("p1", "ogn-219-298", "board");
    expect(game.state.prompt).toBeUndefined();
    expect(game.state.cards[gear].attachedTo).toBeUndefined();
    game.power("p1", runes.chaos);
    game.playerOne.activate(gear, 0, { targets: [[unit]] });
    settle(game);
    expect(game.state.cards[gear].attachedTo?.id).toBe(unit);
  });
});
