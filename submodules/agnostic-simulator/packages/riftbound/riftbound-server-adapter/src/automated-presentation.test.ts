import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import { describe, expect, it } from "vitest";
import {
  applyAction,
  createTestGame,
  tournamentDecks,
  projectGame,
  RiftboundTestEngine,
} from "@tcg/riftbound-engine";
import { projectAutomatedPresentation } from "./automated-presentation";
import { riftboundAutomatedPresentationSchema } from "./automated-view-contract";

describe("viewer-safe automated presentation", () => {
  it("preserves public outcomes and event cursors without exposing concealed cards or sources", () => {
    const game = new RiftboundTestEngine({
      p1: { hand: ["ogn-136-298"], board: [{ cardId: "ogn-126-298" }] },
      p2: { hand: ["ogn-219-298"] },
    });
    const own = game.id("p1", "ogn-136-298", "hand");
    const hidden = game.id("p2", "ogn-219-298", "hand");
    const publicCard = game.id("p1", "ogn-126-298");
    const state = game.state;
    state.events = [
      { sequence: 1, type: "draw", player: "p1", card: own, cardId: "ogn-136-298" },
      { sequence: 2, type: "mightChanged", card: publicCard, source: hidden, amount: 2 },
      { sequence: 3, type: "draw", player: "p2", card: hidden, cardId: "ogn-219-298" },
    ];
    const view = riftboundAutomatedPresentationSchema.parse(
      projectAutomatedPresentation(state, projectGame(state, "p1")),
    );
    expect(view.lastEventSequence).toBe(3);
    expect(view.events).toEqual([
      { sequence: 1, type: "draw", player: "p1", card: own },
      { sequence: 2, type: "mightChanged", card: publicCard, amount: 2 },
      { sequence: 3, type: "draw", player: "p2" },
    ]);
    expect(JSON.stringify(view)).not.toContain(hidden);
    const spectator = projectAutomatedPresentation(state, projectGame(state));
    expect(spectator.events).toEqual([
      { sequence: 1, type: "draw", player: "p1" },
      view.events[1],
      view.events[2],
    ]);
  });

  it("projects a public pending source and clears it when the engine finishes", () => {
    const game = new RiftboundTestEngine({
      p1: { hand: ["ogn-134-298"], board: [{ cardId: "ogn-126-298" }, { cardId: "ogn-126-298" }] },
    });
    game.playerOne.energy(2);
    game.playerOne.play("ogn-134-298");
    const view = projectAutomatedPresentation(game.state, projectGame(game.state));
    expect(view.pending).toMatchObject({
      card: game.id("p1", "ogn-134-298"),
      controller: "p1",
      resolving: false,
    });
    expect(view.decisionOwner).toBe(game.state.priority);
    game.settle();
    expect(
      projectAutomatedPresentation(game.state, projectGame(game.state)).pending,
    ).toBeUndefined();
    const finished = game.state;
    finished.winner = "p1";
    expect(
      projectAutomatedPresentation(finished, projectGame(finished)).decisionOwner,
    ).toBeUndefined();
  });
});

it("projects only the public replacement count for both players and spectators", () => {
  const deck = tournamentDecks["gorica-akali"]!;
  const before = createTestGame({ players: [deck, deck], seed: 17, firstPlayer: "p1" });
  const returned = before.players.p1.hand.slice(0, 2);
  const result = applyAction(before, "p1", { type: "mulligan", cards: returned });
  expect(result.ok).toBe(true);
  for (const viewer of ["p1", "p2", undefined] as const) {
    const presentation = projectAutomatedPresentation(
      result.state,
      projectGame(result.state, viewer),
    );
    expect(presentation.events.filter((event) => event.type === "handReplaced")).toEqual([
      { sequence: expect.any(Number), type: "handReplaced", player: "p1", amount: 2 },
    ]);
    for (const id of returned) expect(JSON.stringify(presentation)).not.toContain(`"${id}"`);
  }
});

it("carries declared public targets without leaking a concealed target reference", () => {
  const game = new RiftboundTestEngine({
    p1: { hand: ["ogn-134-298"], board: [{ cardId: "ogn-126-298" }, { cardId: "ogn-126-298" }] },
    p2: { hand: ["ogn-219-298"], board: [{ cardId: "ogn-088-298", location: "battlefield:0" }] },
  });
  game.playerOne.energy(2).play("ogn-134-298");
  const state = game.state;
  const visible = game.id("p2", "ogn-088-298", "board");
  const hidden = game.id("p2", "ogn-219-298", "hand");
  // Arrange the projection boundary, not a rules-valid Mobilize target selection.
  state.chain.at(-1)!.targets = [
    [
      { id: visible, version: state.cards[visible]!.version },
      { id: hidden, version: state.cards[hidden]!.version },
      { id: "battlefield:0", version: 0 },
    ],
  ];
  expect(projectAutomatedPresentation(state, projectGame(state, "p1")).pending?.targets).toEqual([
    visible,
    "battlefield:0",
  ]);
});

it.each(["deck", "runeDeck"] as const)(
  "projects only the public pile for an accepted %s shuffle",
  (deck) => {
    const game = new RiftboundTestEngine({
      p1: {
        deck: ["ogn-219-298", "ogn-136-298"],
        runeDeck: ["ogn-126-298", "ogn-007-298"],
      },
    });
    const result = applyAction(game.state, "p1", {
      type: "manualCorrection",
      command: { kind: "shuffle", player: "p1", zone: deck },
    });
    expect(result.ok).toBe(true);
    for (const viewer of ["p1", "p2", undefined] as const) {
      const presentation = riftboundAutomatedPresentationSchema.parse(
        projectAutomatedPresentation(result.state, projectGame(result.state, viewer)),
      );
      expect(presentation.events.filter((event) => event.type === "shuffled")).toEqual([
        { sequence: game.state.events.length + 1, type: "shuffled", player: "p1", deck },
      ]);
      for (const id of result.state.players.p1[deck])
        expect(JSON.stringify(presentation)).not.toContain(id);
    }
  },
);

it("preserves public move destinations through the hosted schema for both seats and spectators", () => {
  const game = new RiftboundTestEngine({ p1: { board: [{ cardId: "ogn-136-298" }] } });
  const unit = game.id("p1", "ogn-136-298");
  game.act("p1", { type: "move", cards: [unit], destination: "battlefield:0" });
  for (const viewer of ["p1", "p2", undefined] as const) {
    const projected = riftboundAutomatedPresentationSchema.parse(
      projectAutomatedPresentation(game.state, projectGame(game.state, viewer)),
    );
    expect(projected.events.filter((event) => event.type === "moved")).toMatchObject([
      { card: unit, location: "battlefield:0" },
    ]);
  }
});

it("does not forward concealed movement or unavailable or unrelated event locations", () => {
  const game = new RiftboundTestEngine({
    p1: { board: [{ cardId: "ogn-136-298" }] },
    p2: { hand: ["ogn-219-298"] },
  });
  const unit = game.id("p1", "ogn-136-298");
  const hidden = game.id("p2", "ogn-219-298", "hand");
  const state = game.state;
  state.events = [
    { sequence: 1, type: "moved", card: hidden, location: "battlefield:0" },
    { sequence: 2, type: "moved", card: unit, location: "battlefield:2" },
    {
      sequence: 3,
      type: "damage",
      card: unit,
      location: "battlefield:0",
      amount: 1,
      damageBatch: 3,
    },
    { sequence: 4, type: "recalled", card: unit, location: "p1:base" },
  ];
  const projected = riftboundAutomatedPresentationSchema.parse(
    projectAutomatedPresentation(state, projectGame(state, "p1")),
  );
  expect(projected.events).toEqual([
    { sequence: 2, type: "moved", card: unit },
    { sequence: 3, type: "damage", card: unit, amount: 1, damageBatch: 3 },
    { sequence: 4, type: "recalled", card: unit, location: "p1:base" },
  ]);
  expect(projected.lastEventSequence).toBe(4);
});

it("forwards arrival values only for public plays", () => {
  const game = new RiftboundTestEngine({
    p1: { board: [{ cardId: "ogn-136-298" }] },
    p2: { hand: ["ogn-219-298"] },
  });
  const unit = game.id("p1", "ogn-136-298");
  const hidden = game.id("p2", "ogn-219-298", "hand");
  const state = game.state;
  const arrival = { damage: 0, buff: 0, ready: false, stunned: false, empowered: 0, might: 2 };
  state.events = [
    { sequence: 1, type: "played", card: unit, location: "p1:base", arrival },
    { sequence: 2, type: "played", card: hidden, arrival },
    { sequence: 3, type: "damage", card: unit, amount: 1, arrival },
  ];
  const projected = riftboundAutomatedPresentationSchema.parse(
    projectAutomatedPresentation(state, projectGame(state, "p1")),
  );
  expect(projected.events).toMatchObject([
    { sequence: 1, arrival, location: "p1:base" },
    { sequence: 3 },
  ]);
  expect(projected.events[1]!.arrival).toBeUndefined();
});

it("retains an engine-confirmed public return after its opponent-owned card becomes concealed", () => {
  const runes = [
    "ogn-007-298",
    "ogn-042-298",
    "ogn-089-298",
    "ogn-126-298",
    "ogn-166-298",
    "ogn-214-298",
  ];
  const spell = "ogn-172-298";
  const game = new RiftboundTestEngine(
    {
      p1: {
        hand: [spell],
        board: runes.flatMap((cardId) => Array.from({ length: 6 }, () => ({ cardId }))),
      },
      p2: { board: [{ cardId: "ogn-088-298", location: "battlefield:0" }] },
    },
    ["ogn-278-298", "ogn-278-298"],
  );
  const unit = game.id("p2", "ogn-088-298");
  const cost = getGameplayCard(spell).cost;
  game.playerOne.energy(cost.energy);
  if (cost.power)
    game.playerOne.power(
      runes.find((id) => getGameplayCard(id).domains.includes(cost.domains[0]))!,
      cost.power,
    );
  game.playerOne.play(spell, { targets: [[unit]] });
  game.resolveChain();
  expect(game.state.cards[unit]!.zone).toBe("hand");
  expect(
    game.state.events.find((event) => event.type === "returned" && event.card === unit)
      ?.publicDeparture,
  ).toBe(true);
  const view = projectGame(game.state, "p1");
  expect(view.cards.some((card) => card.id === unit)).toBe(false);
  const projected = riftboundAutomatedPresentationSchema.parse(
    projectAutomatedPresentation(game.state, view),
  );
  expect(projected.events.filter((event) => event.type === "returned")).toMatchObject([
    { card: unit, player: "p2" },
  ]);
  expect(projected.events.find((event) => event.type === "returned")).not.toHaveProperty("cardId");
});

it("does not infer public departure for a concealed return without engine authorization", () => {
  const game = new RiftboundTestEngine({ p2: { hand: ["ogn-219-298"] } });
  const hidden = game.id("p2", "ogn-219-298", "hand");
  const state = game.state;
  state.events = [
    { sequence: 1, type: "returned", card: hidden, player: "p2", publicDeparture: false },
  ];
  expect(projectAutomatedPresentation(state, projectGame(state, "p1")).events).toEqual([]);
});

it("retains explicit public reveals without exposing other cards in the final concealed hand", () => {
  const game = new RiftboundTestEngine({ p2: { hand: ["ogn-219-298", "ogn-088-298"] } });
  const [revealed, privateCard] = [
    game.id("p2", "ogn-219-298", "hand"),
    game.id("p2", "ogn-088-298", "hand"),
  ];
  const state = game.state;
  state.events = [
    { sequence: 1, type: "revealed", card: revealed, cardId: "ogn-219-298", player: "p2" },
    { sequence: 2, type: "draw", card: privateCard, cardId: "ogn-088-298", player: "p2" },
    { sequence: 3, type: "lookedAtDeck", card: privateCard, cardId: "ogn-088-298", player: "p2" },
    { sequence: 4, type: "draw", card: revealed, cardId: "ogn-219-298", player: "p2" },
    { sequence: 5, type: "inspectionRecycle", player: "p2", amount: 3, inspectionDrawSequence: 4 },
  ];
  for (const viewer of ["p1", undefined] as const) {
    const gameView = projectGame(state, viewer);
    const projected = riftboundAutomatedPresentationSchema.parse(
      projectAutomatedPresentation(state, gameView),
    );
    expect(projected.events).toEqual([
      { sequence: 1, type: "revealed", card: revealed, cardId: "ogn-219-298", player: "p2" },
      { sequence: 2, type: "draw", player: "p2" },
      { sequence: 4, type: "draw", card: revealed, cardId: "ogn-219-298", player: "p2" },
      {
        sequence: 5,
        type: "inspectionRecycle",
        player: "p2",
        amount: 3,
        inspectionDrawSequence: 4,
      },
    ]);
    expect(JSON.stringify(projected)).not.toContain("ogn-088-298");
    expect(gameView.players.p2.hand).toBeUndefined();
  }
});
