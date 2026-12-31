import { describe, expect, it } from "vitest";

import { applyAction, suggestedActions, might } from "../../../../engine/src/index.ts";
import type { Location } from "../../../../engine/src/index.ts";
import {
  caress,
  unit,
  hidden,
  draw,
  fae,
  setup,
  settle,
  fund,
  cast,
  hide,
  openReactionWindow,
  nextTurn,
} from "../testing/agony-last-caress.ts";

describe("Last Caress", () => {
  it.each(["battlefield:0", "battlefield:1", "p1:base"] as const)(
    "permits the next unit at %s and puts its Buff on the chain",
    (location) => {
      const g = setup(
        { hand: [caress, unit, unit] },
        { board: [{ cardId: unit, location: "battlefield:1" }] },
      );
      cast(g);
      const [first, second] = g.ids("p1", unit, "hand");
      fund(g, unit);
      const action = { type: "play" as const, card: first, location };
      expect([...suggestedActions(g.state, "p1")]).toContainEqual(expect.objectContaining(action));
      expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p1", action).ok).toBe(true);
      g.act("p1", action);
      expect(g.state.cards[first]).toMatchObject({ zone: "board", location, buff: 0 });
      expect(g.state.players.p1.nextUnitPlays).toBeUndefined();
      settle(g);
      expect(g.state.cards[first].buff).toBe(1);
      if (location === "p1:base") {
        fund(g, unit);
        const before = g.state;
        g.playerOne.expectFailure({ type: "play", card: second, location: "battlefield:0" });
        expect(g.state).toEqual(before);
      }
    },
  );
  it("redirects a facedown unit off-turn, using its destination for Hidden play-effect targets", () => {
    const g = setup(
      { hand: [caress, fae, unit], board: [{ cardId: unit, location: "battlefield:0" }] },
      { hand: [draw], board: [{ cardId: unit, location: "battlefield:1" }] },
    );
    const card = g.id("p1", fae, "hand"),
      local = g.id("p2", unit, "board"),
      distant = g.id("p1", unit, "board");
    hide(g, card);
    nextTurn(g);
    openReactionWindow(g);
    fund(g, caress);
    g.playerOne.play(g.id("p1", caress, "hand"));
    g.pass();
    g.pass();
    if (g.state.priority !== "p1") g.pass();
    // Location permission does not grant Reaction to an ordinary unit in hand.
    fund(g, unit);
    g.playerOne.expectFailure({
      type: "play",
      card: g.id("p1", unit, "hand"),
      location: "battlefield:1",
    });
    const action = { type: "play" as const, card, location: "battlefield:1" as const };
    expect([...suggestedActions(g.state, "p1")]).toContainEqual(expect.objectContaining(action));
    g.act("p1", action);
    settle(g);
    expect(g.state.prompt).toMatchObject({ type: "targets" });
    g.playerOne.expectFailure({ type: "chooseTargets", targets: [[distant]] });
    g.playerOne.chooseTargets([[local]]);
    settle(g);
    expect(g.state.cards[card]).toMatchObject({ location: "battlefield:1", buff: 1 });
    expect(might(g.state, g.state.cards[local])).toBe(2);
    expect(might(g.state, g.state.cards[distant])).toBe(4);
  });
  it("keeps a newly hidden unit's turn restriction and forbids a facedown unit entering base", () => {
    const g = setup({
      hand: [caress, caress, hidden],
      board: [{ cardId: unit, location: "battlefield:0" }],
    });
    const card = g.id("p1", hidden, "hand");
    hide(g, card);
    cast(g);
    const before = g.state;
    for (const location of ["battlefield:0", "battlefield:1", "p1:base"] as Location[])
      g.playerOne.expectFailure({ type: "play", card, location });
    expect(g.state).toEqual(before);
    nextTurn(g);
    nextTurn(g);
    cast(g);
    expect(g.state.players.p1.nextUnitPlays).toHaveLength(1);
    g.playerOne.expectFailure({ type: "play", card, location: "p1:base" });
  });
  it.each(["rockfall", "warden"])(
    "preserves the %s prohibition without consuming its benefit",
    (restriction) => {
      const g = setup(
        { hand: [caress, unit] },
        restriction === "warden"
          ? { board: [{ cardId: "ogn-070-298", location: "battlefield:1" }] }
          : {},
        [restriction === "rockfall" ? "sfd-216-221" : "ogn-278-298", "ogn-278-298"],
      );
      cast(g);
      fund(g, unit);
      const card = g.id("p1", unit, "hand"),
        before = g.state;
      g.playerOne.expectFailure({ type: "play", card, location: "battlefield:0" });
      expect(g.state).toEqual(before);
      g.playerOne.play(card);
      settle(g);
      expect(g.state.cards[card].buff).toBe(1);
    },
  );
  it("multiple Caresses apply to the same unit, and Buff still gives only one buff", () => {
    const g = setup({ hand: [caress, caress, unit] });
    cast(g);
    cast(g);
    expect(g.state.players.p1.nextUnitPlays).toHaveLength(2);
    const card = g.id("p1", unit, "hand");
    fund(g, unit);
    g.playerOne.play(card);
    settle(g);
    expect(g.state.cards[card].buff).toBe(1);
    expect(g.state.players.p1.nextUnitPlays).toBeUndefined();
  });
  it("ignores intervening spells and gear, then expires unused at the end of the turn", () => {
    const g = setup({ hand: [caress, draw, "rad-123-167", unit] });
    cast(g);
    cast(g, draw);
    cast(g, "rad-123-167");
    expect(g.state.players.p1.nextUnitPlays).toHaveLength(1);
    nextTurn(g);
    expect(g.state.players.p1.nextUnitPlays).toBeUndefined();
    nextTurn(g);
    fund(g, unit);
    g.playerOne.expectFailure({
      type: "play",
      card: g.id("p1", unit, "hand"),
      location: "battlefield:0",
    });
  });
  it("keeps an effect's mandatory play location while applying the next-unit Buff", () => {
    const help = "sfd-111-221";
    const g = setup({
      hand: [caress, help, unit],
      board: [{ cardId: unit, location: "battlefield:0" }],
    });
    cast(g);
    cast(g, help);
    const card = g.id("p1", unit, "hand");
    expect(g.state.prompt?.type).toBe("selectCards");
    g.playerOne.chooseCards([card]);
    settle(g);
    expect(g.state.prompt?.type).toBe("finalizePlay");
    g.energy("p1", 1);
    const before = g.state;
    for (const location of ["p1:base", "battlefield:1"] as const)
      g.playerOne.expectFailure({ type: "play", card, location });
    expect(g.state).toEqual(before);
    const action = { type: "play" as const, card, location: "battlefield:0" as const };
    expect([...suggestedActions(g.state, "p1")]).toContainEqual(expect.objectContaining(action));
    g.act("p1", action);
    settle(g);
    expect(g.state.cards[card]).toMatchObject({
      zone: "board",
      location: "battlefield:0",
      buff: 1,
    });
    expect(g.state.players.p1.nextUnitPlays).toBeUndefined();
  });
  it("does not buff a returned incarnation or a later replay of that unit", () => {
    const g = setup({ hand: [caress, unit, "ogn-104-298"] });
    cast(g);
    const card = g.id("p1", unit, "hand");
    fund(g, unit);
    g.playerOne.play(card);
    expect(g.state.cards[card].buff).toBe(0);
    fund(g, "ogn-104-298");
    g.playerOne.play(g.id("p1", "ogn-104-298", "hand"), { targets: [[card]] });
    settle(g);
    expect(g.state.cards[card]).toMatchObject({ zone: "hand", buff: 0 });
    fund(g, unit);
    g.playerOne.play(card);
    settle(g);
    expect(g.state.cards[card]).toMatchObject({ zone: "board", buff: 0 });
  });
  it("applies to only the first of two independently placed unit tokens", () => {
    const g = setup({ hand: [caress, "rad-152-167"] });
    cast(g);
    fund(g, "rad-152-167");
    g.playerOne.play(g.id("p1", "rad-152-167", "hand"), { modes: [1, 2], targets: [[]] });
    settle(g);
    expect(g.state.prompt).toMatchObject({
      type: "token",
      locations: ["p1:base", "battlefield:0", "battlefield:1"],
    });
    g.playerOne.chooseLocation("battlefield:0");
    settle(g);
    expect(g.state.prompt).toMatchObject({
      type: "token",
      locations: ["p1:base"],
    });
    g.playerOne.chooseLocation("p1:base");
    settle(g);
    const tokens = g.ids("p1", "ven-t04", "board");
    expect(tokens.map((id) => g.state.cards[id].buff).sort()).toEqual([0, 1]);
    expect(g.state.players.p1.nextUnitPlays).toBeUndefined();
  });
});
