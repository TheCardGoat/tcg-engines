import { expect, it } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import { RiftboundTestEngine } from "@tcg/riftbound-engine";
import { MANUAL_TOKEN_DEFINITIONS } from "@tcg/riftbound-tabletop";
import { projectRiftboundPractice } from "./practice-projection";

it("projects a Sand Soldier with its token marker and native stats for both viewers", () => {
  const game = new RiftboundTestEngine({
    p1: { board: [{ cardId: "token:sand-soldier" }] },
  });
  const token = game.playerOne.card("token:sand-soldier", "board");
  for (const viewer of ["p1", "p2"] as const) {
    const board = projectRiftboundPractice(game.state, viewer);
    const definition = board.cardDefinitions[token.cardId]!;
    expect(definition.name).toBe("Sand Soldier");
    expect(definition.might).toBe(getGameplayCard(token.cardId).might);
    expect(definition.imageUrl).toBe(
      MANUAL_TOKEN_DEFINITIONS["manual-token-sand-soldier"]!.imageUrl,
    );
    expect(board.cards[token.id]?.face).toBe("up");
  }
});

it("reveals hidden cards at victory while preserving their display identity", () => {
  const game = new RiftboundTestEngine({
    p1: {
      hand: ["ogn-083-298"],
      board: [{ cardId: "ogn-089-298" }, { cardId: "ogn-049-298", location: "battlefield:0" }],
    },
  });
  game.playerOne.power("ogn-089-298", 1).hide("ogn-083-298", "battlefield:0");
  const before = game.state;
  game.playerTwo.concede();
  expect(game.state.winner).toBe("p1");
  for (const viewer of ["p1", "p2"] as const) {
    const oldBoard = projectRiftboundPractice(before, viewer);
    const oldCard = Object.values(oldBoard.cards).find((card) => card.hiddenAt)!;
    expect(oldCard.face).toBe("down");
    if (viewer === "p2") expect(oldCard.cardId).toBe("");
    const board = projectRiftboundPractice(game.state, viewer);
    expect(board.cards[oldCard.id]).toMatchObject({
      face: "up",
      cardId: "ogn-083-298",
      hiddenAt: oldCard.hiddenAt,
    });
  }
});

it("keys native and hosted zone order by current location for controlled cards", async () => {
  const { projectAutomatedBoardData } =
    await import("@tcg/riftbound-server-adapter/automated-presentation");
  const { riftboundAutomatedViewerSchema } =
    await import("@tcg/riftbound-server-adapter/automated-view-contract");
  const { projectRiftboundHosted } = await import("./hosted-projection");
  const fixture = await import("./fixtures/hosted-automated.json");
  const game = new RiftboundTestEngine({ p1: { board: [{ cardId: "ogn-088-298" }] } });
  const id = game.id("p1", "ogn-088-298");
  // Projection fixture: ownership is retained while the unit occupies the other seat's base.
  const state = structuredClone(game.state);
  state.cards[id]!.controller = "p2";
  state.cards[id]!.location = "p2:base";
  for (const viewer of ["p1", "p2"] as const) {
    const snapshot = riftboundAutomatedViewerSchema.parse({
      ...fixture.default.view,
      ...projectAutomatedBoardData(state, viewer),
    });
    for (const board of [
      projectRiftboundPractice(state, viewer),
      projectRiftboundHosted(snapshot, viewer),
    ]) {
      expect(board.cards[id]).toMatchObject({ ownerId: "p1", locationId: "p2", zone: "base" });
      expect(board.zoneOrder["p2:base"]).toContain(id);
      expect(board.zoneOrder["p1:base"] ?? []).not.toContain(id);
    }
  }
});

it("shows both printed payment costs only to the hand owner", async () => {
  const { projectAutomatedBoardData } =
    await import("@tcg/riftbound-server-adapter/automated-presentation");
  const { riftboundAutomatedViewerSchema } =
    await import("@tcg/riftbound-server-adapter/automated-view-contract");
  const { projectRiftboundHosted } = await import("./hosted-projection");
  const fixture = await import("./fixtures/hosted-automated.json");
  const card = "rad-134-167";
  const game = new RiftboundTestEngine({ p1: { hand: [card] } });
  for (const viewer of ["p1", "p2"] as const) {
    const snapshot = riftboundAutomatedViewerSchema.parse({
      ...fixture.default.view,
      ...projectAutomatedBoardData(game.state, viewer),
    });
    for (const board of [
      projectRiftboundPractice(game.state, viewer),
      projectRiftboundHosted(snapshot, viewer),
    ]) {
      if (viewer === "p1")
        expect(board.cardDefinitions[card]).toMatchObject({ energy: 7, power: 1 });
      else expect(board.cardDefinitions[card]).toBeUndefined();
    }
  }
});

it("only rotates exhausted cards while they are on the board, in native and hosted views", async () => {
  const { projectAutomatedBoardData } =
    await import("@tcg/riftbound-server-adapter/automated-presentation");
  const { riftboundAutomatedViewerSchema } =
    await import("@tcg/riftbound-server-adapter/automated-view-contract");
  const { projectRiftboundHosted } = await import("./hosted-projection");
  const fixture = await import("./fixtures/hosted-automated.json");
  const game = new RiftboundTestEngine({
    p1: { board: [{ cardId: "ogn-219-298", ready: false }] },
  });
  const id = game.id("p1", "ogn-219-298");
  for (const zone of ["board", "trash", "hand"] as const) {
    const state = structuredClone(game.state);
    state.cards[id]!.zone = zone;
    if (zone !== "board") state.players.p1[zone].push(id);
    for (const viewer of ["p1", "p2"] as const) {
      // The opponent cannot identify an individual card in a hidden hand.
      if (zone === "hand" && viewer === "p2") continue;
      const snapshot = riftboundAutomatedViewerSchema.parse({
        ...fixture.default.view,
        ...projectAutomatedBoardData(state, viewer),
      });
      for (const board of [
        projectRiftboundPractice(state, viewer),
        projectRiftboundHosted(snapshot, viewer),
      ]) {
        expect(board.cards[id]?.rotation).toBe(zone === "board" ? 90 : 0);
      }
    }
  }
});

it("carries the actor's concealed play through the snapshot and gives rivals and spectators only the public entry", async () => {
  const { projectAutomatedBoardData } =
    await import("@tcg/riftbound-server-adapter/automated-presentation");
  const { riftboundAutomatedViewerSchema } =
    await import("@tcg/riftbound-server-adapter/automated-view-contract");
  const { projectRiftboundHosted } = await import("./hosted-projection");
  const fixture = await import("./fixtures/hosted-automated.json");
  const game = new RiftboundTestEngine({
    p1: {
      hand: ["ogn-083-298"],
      board: [{ cardId: "ogn-089-298" }, { cardId: "ogn-049-298", location: "battlefield:0" }],
    },
  });
  const id = game.id("p1", "ogn-083-298", "hand");
  game.playerOne.power("ogn-089-298", 1).hide(id, "battlefield:0");
  for (const viewer of ["p1", "p2", undefined] as const) {
    const wire = projectAutomatedBoardData(game.state, viewer);
    const snapshot = riftboundAutomatedViewerSchema.parse({ ...fixture.default.view, ...wire });
    const entry = projectRiftboundHosted(snapshot, viewer).moveLog!.find(
      (row) => row.action === "hide",
    )!;
    expect(entry.audience).toBe(viewer === "p1" ? "actor" : "public");
    if (viewer === "p1") {
      expect(entry.cardIds).toEqual([id]);
    } else {
      expect(entry.text).toMatch(/^Hid a card at /);
      expect(entry.cardIds).toBeUndefined();
      expect(wire.game.moveLog.find((row) => row.action === "hide")?.private).toBeUndefined();
      expect(JSON.stringify(wire.game.events)).not.toContain(JSON.stringify(id));
    }
  }
});
