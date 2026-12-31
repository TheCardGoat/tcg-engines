import { describe, expect, it } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import {
  RiftboundTestEngine,
  applyAction,
  deckIssues,
  might,
  projectGame,
  suggestedActions,
} from "./index.ts";
import type { Location, PlayerFixture } from "./index.ts";
const baron = "unl-147-219",
  pit = "unl-t01",
  circle = "rad-163-167",
  riven = "rad-149-167";
const unit = "ogn-219-298",
  chaos = "ogn-166-298",
  order = "ogn-214-298";
const control = { cardId: unit, location: "battlefield:0" as const };
function setup(p1: PlayerFixture = {}, p2: PlayerFixture = {}, fields = [circle, "ogn-297-298"]) {
  const resources = () =>
    ["ogn-126-298", chaos, order, "ogn-089-298", "ogn-042-298"].flatMap((cardId) =>
      Array.from({ length: 15 }, () => ({ cardId })),
    );
  return new RiftboundTestEngine(
    {
      p1: { hand: [baron], ...p1, board: [...resources(), ...(p1.board ?? [])] },
      p2: { ...p2, board: [...resources(), ...(p2.board ?? [])] },
    },
    fields,
  );
}
function settle(game: RiftboundTestEngine) {
  for (let i = 0; i < 100; i++) {
    const s = game.state;
    if (s.winner) return;
    if (s.prompt?.type === "orderTriggers")
      game.act(s.prompt.player, { type: "orderTriggers", ids: s.prompt.ids });
    else if (s.prompt || (!s.chain.length && !s.showdown)) return;
    else game.pass();
  }
  throw new Error("Unsettled showdown");
}
function summon(game: RiftboundTestEngine, location: Location = "p1:base", energy = 10) {
  game.energy("p1", energy);
  game.power("p1", chaos, 3);
  game.act("p1", { type: "play", card: game.id("p1", baron, "hand"), location });
}
function pitLocation(game: RiftboundTestEngine): Location {
  const field = game.state.battlefields.find((field) => field.cardId === pit);
  if (!field) throw new Error("Missing Baron Pit");
  return field.id;
}
// Radiance FAQ 8–9 and Core 369.3: choose/pay at the original location, then replace entry.
// https://playriftbound.com/en-us/news/organizedplay/radiance-rules-faq-and-clarifications/
// Warden exception: https://playriftbound.com/en-us/news/rules-and-releases/vendetta-rules-faq-and-clarifications/
describe("Baron Nashor's battlefield entry replacement", () => {
  it("keeps Hunters' Circle's paid discount and Riven's ready entry when creating Baron Pit", () => {
    const game = setup({ legend: riven, board: [control] });
    summon(game, "battlefield:0", 9);
    const id = game.id("p1", baron),
      location = pitLocation(game);
    expect(game.state.players.p1.energy).toBe(0);
    expect(game.state.battlefields).toHaveLength(3);
    expect(game.state.players.p1.unitOrGearFinalizationLocations).toEqual(["battlefield:0"]);
    expect(game.state.cards[id]).toMatchObject({ zone: "board", location, ready: true });
    expect(
      game.state.events.filter((event) => event.type === "played" && event.card === id),
    ).toEqual([expect.objectContaining({ location })]);
    expect(game.state.showdown).toMatchObject({ location, combat: false });
    settle(game);
    expect(game.state.battlefields.find((field) => field.id === location)?.controller).toBe("p1");
    expect(game.state.players.p1.points).toBe(1);
    const snapshot = game.state;
    const view = projectGame(snapshot);
    expect(view.battlefields).toHaveLength(3);
    expect(view.players.p1.unitOrGearFinalizationLocations).toEqual(["battlefield:0"]);
    view.players.p1.unitOrGearFinalizationLocations.push("battlefield:1");
    expect(snapshot.players.p1.unitOrGearFinalizationLocations).toEqual(["battlefield:0"]);
  });
  it("creates the Pit before reporting Baron's single play at its replaced destination", () => {
    const game = setup();
    const baronId = game.id("p1", baron, "hand");
    const firstEvent = game.state.events.length;
    summon(game);
    const location = pitLocation(game);
    const entryEvents = game.state.events
      .slice(firstEvent)
      .filter(
        (event) =>
          (event.type === "battlefieldCreated" && event.source === baronId) ||
          (event.type === "played" && event.card === baronId),
      );
    expect(entryEvents).toEqual([
      expect.objectContaining({ type: "battlefieldCreated", cardId: pit, location }),
      expect.objectContaining({ type: "played", card: baronId, location }),
    ]);
    expect(game.card(baronId)).toMatchObject({ zone: "board", location });
  });
  it("gets the Circle discount without Riven but enters the new Pit exhausted", () => {
    const game = setup({ board: [control] });
    summon(game, "battlefield:0", 9);
    expect(game.state.cards[game.id("p1", baron)]).toMatchObject({
      location: pitLocation(game),
      ready: false,
    });
    expect(game.state.players.p1.energy).toBe(0);
  });
  it("does not gain Riven readiness or the Circle discount when the chosen location is base", () => {
    const game = setup({ legend: riven, board: [control] });
    summon(game);
    expect(game.state.cards[game.id("p1", baron)]).toMatchObject({
      location: pitLocation(game),
      ready: false,
    });
    expect(game.state.players.p1.energy).toBe(0);
  });
  it("an existing Pit prevents duplicate creation and redirection from the chosen location", () => {
    const game = setup({ legend: riven, board: [control] }, {}, [circle, pit]);
    summon(game, "battlefield:0", 9);
    expect(game.state.battlefields).toHaveLength(2);
    expect(game.state.cards[game.id("p1", baron)]).toMatchObject({
      location: "battlefield:0",
      ready: true,
    });
    expect(game.state.events.some((event) => event.type === "battlefieldCreated")).toBe(false);
    expect(game.state.showdown).toBeUndefined();
  });
  it("a second Baron sees the persistent Pit and enters its chosen base", () => {
    const game = setup({ hand: [baron, baron] });
    summon(game);
    settle(game);
    const location = pitLocation(game);
    summon(game);
    expect(game.state.battlefields).toHaveLength(3);
    const barons = game.ids("p1", baron, "board");
    expect(barons.map((id) => game.state.cards[id].location)).toEqual([location, "p1:base"]);
    expect(barons.map((id) => might(game.state, game.state.cards[id]))).toEqual([14, 14]);
  });
  it("must choose a legal initial location even though entry would be redirected", () => {
    const game = setup({}, { board: [control] });
    game.energy("p1", 10);
    game.power("p1", chaos, 3);
    const before = game.state;
    expect(
      game.attempt("p1", { type: "play", card: game.id("p1", baron), location: "battlefield:0" })
        .ok,
    ).toBe(false);
    expect(game.state).toEqual(before);
    expect(game.state.battlefields).toHaveLength(2);
  });
  it("failed payment neither creates a Pit nor consumes the Circle discount", () => {
    const game = setup({ board: [control] });
    game.energy("p1", 8);
    game.power("p1", chaos, 3);
    const before = game.state;
    const action = {
      type: "play" as const,
      card: game.id("p1", baron),
      location: "battlefield:0" as const,
    };
    expect(game.attempt("p1", action).ok).toBe(false);
    expect(game.state).toEqual(before);
    game.energy("p1", 1);
    game.act("p1", action);
    expect(game.state.players.p1.energy).toBe(0);
    expect(game.state.battlefields).toHaveLength(3);
  });
  it("Warden restricts the chosen play location but does not prevent Baron's replacement entry", () => {
    const game = setup(
      { legend: riven, board: [control] },
      { board: [{ cardId: "ogn-070-298", location: "battlefield:1" }] },
    );
    game.energy("p1", 10);
    game.power("p1", chaos, 3);
    const id = game.id("p1", baron);
    expect(game.attempt("p1", { type: "play", card: id, location: "battlefield:0" }).ok).toBe(
      false,
    );
    game.act("p1", { type: "play", card: id, location: "p1:base" });
    expect(game.state.cards[id]).toMatchObject({ location: pitLocation(game), ready: false });
  });
});
describe("Baron Pit and Baron's continuous text", () => {
  it("allows Standard Moves into the new Pit without Ganking, including suggestions and JSON continuation", () => {
    const game = setup({ board: [control] });
    summon(game);
    settle(game);
    const location = pitLocation(game),
      id = game.id("p1", unit, "board");
    const action = { type: "move" as const, cards: [id], destination: location };
    expect([...suggestedActions(game.state, "p1")]).toContainEqual(action);
    const resumed = applyAction(JSON.parse(JSON.stringify(game.state)), "p1", action);
    expect(resumed.ok).toBe(true);
    game.act("p1", action);
    expect(resumed.state).toEqual(game.state);
    expect(game.state.cards[id]).toMatchObject({ location, ready: false });
  });
  it("Pit movement permission is directional and does not waive exhaustion", () => {
    const game = setup(
      {
        board: [
          { ...control, ready: false },
          { cardId: unit, location: "battlefield:1" },
        ],
      },
      {},
      [pit, "ogn-297-298"],
    );
    const [atPit, outside] = game.ids("p1", unit, "board");
    expect(game.attempt("p1", { type: "move", cards: [atPit], destination: "p1:base" }).ok).toBe(
      false,
    );
    game.act("p1", { type: "move", cards: [outside], destination: "battlefield:0" });
    game.act("p1", { type: "endTurn" });
    settle(game);
    game.act("p2", { type: "endTurn" });
    settle(game);
    expect(
      game.attempt("p1", { type: "move", cards: [outside], destination: "battlefield:1" }).ok,
    ).toBe(false);
    game.act("p1", { type: "move", cards: [outside], destination: "p1:base" });
    expect(game.state.cards[outside].location).toBe("p1:base");
  });
  it("cannot start a deck with a token battlefield", () => {
    expect(
      deckIssues(
        {
          legend: "ogs-023-024",
          champion: "ogs-007-024",
          main: [],
          runes: [],
          battlefields: [pit],
        },
        false,
      ),
    ).toContain("Battlefields must be non-token battlefield cards");
  });
  it("buffs other friendly units everywhere, excludes itself and enemies, and loses its aura on departure", () => {
    const vengeance = "ogn-229-298";
    const game = setup(
      { hand: [vengeance], board: [{ cardId: baron }, control, { cardId: unit }] },
      { board: [{ cardId: unit, location: "battlefield:1" }] },
    );
    const id = game.id("p1", baron);
    for (const ally of game.ids("p1", unit, "board"))
      expect(might(game.state, game.state.cards[ally])).toBe(getGameplayCard(unit).might! + 2);
    expect(might(game.state, game.state.cards[id])).toBe(12);
    expect(might(game.state, game.state.cards[game.id("p2", unit)])).toBe(
      getGameplayCard(unit).might,
    );
    game.energy("p1", 4);
    game.power("p1", order, 2);
    game.act("p1", { type: "play", card: game.id("p1", vengeance), targets: [[id]] });
    settle(game);
    expect(game.state.cards[id].zone).toBe("trash");
    for (const ally of game.ids("p1", unit, "board"))
      expect(might(game.state, game.state.cards[ally])).toBe(getGameplayCard(unit).might);
  });
  it("rejects enemy spell choices without spending resources", () => {
    const disintegrate = "ogn-005-298";
    const game = setup(
      { hand: [disintegrate], board: [control] },
      { board: [{ cardId: baron, location: "battlefield:1" }] },
    );
    game.energy("p1", 4);
    const before = game.state;
    expect(
      game.attempt("p1", {
        type: "play",
        card: game.id("p1", disintegrate),
        targets: [[game.id("p2", baron)]],
      }).ok,
    ).toBe(false);
    expect(game.state).toEqual(before);
  });
});

describe("Hunters' Circle and Riven's original play location", () => {
  it("discounts only the first unit or gear at each Circle, and refreshes next turn", () => {
    const game = setup(
      {
        hand: [unit, unit, unit, unit],
        board: [control, { cardId: unit, location: "battlefield:1" }],
      },
      {},
      [circle, circle],
    );
    const cost = getGameplayCard(unit).cost.energy;
    for (const [location, price] of [
      ["battlefield:0", cost - 1],
      ["battlefield:0", cost],
      ["battlefield:1", cost - 1],
    ] as const) {
      game.energy("p1", price);
      game.act("p1", { type: "play", card: game.id("p1", unit, "hand"), location });
      expect(game.state.players.p1.energy).toBe(0);
    }
    game.act("p1", { type: "endTurn" });
    settle(game);
    game.act("p2", { type: "endTurn" });
    settle(game);
    game.energy("p1", cost - 1);
    game.act("p1", { type: "play", card: game.id("p1", unit, "hand"), location: "battlefield:0" });
    expect(game.state.players.p1.energy).toBe(0);
  });
  it("a Deploy gear uses the Circle discount without controlling the battlefield and consumes it for a later unit", () => {
    const gear = "rad-062-167";
    const game = setup({ hand: [gear, unit], board: [{ cardId: unit }] });
    const cost = getGameplayCard(gear).cost;
    game.energy("p1", cost.energy - 1);
    if (cost.power) game.power("p1", "ogn-089-298", cost.power);
    game.act("p1", { type: "play", card: game.id("p1", gear), location: "battlefield:0" });
    expect(game.state.players.p1.energy).toBe(0);
    expect(game.state.battlefields[0].controller).toBeUndefined();
    game.act("p1", {
      type: "move",
      cards: [game.id("p1", unit, "board")],
      destination: "battlefield:0",
    });
    settle(game);
    const energy = getGameplayCard(unit).cost.energy;
    game.energy("p1", energy - 1);
    const action = {
      type: "play" as const,
      card: game.id("p1", unit, "hand"),
      location: "battlefield:0" as const,
    };
    expect(game.attempt("p1", action).ok).toBe(false);
    game.energy("p1", 1);
    game.act("p1", action);
    expect(game.state.players.p1.energy).toBe(0);
  });
  it("a spell targeting Circle does not consume its discount or receive one", () => {
    const spell = "ogn-005-298";
    const game = setup({
      hand: [spell, unit],
      board: [{ cardId: "ogn-088-298", location: "battlefield:0" }],
    });
    game.energy("p1", 3);
    const action = {
      type: "play" as const,
      card: game.id("p1", spell),
      targets: [[game.id("p1", "ogn-088-298")]],
    };
    expect(game.attempt("p1", action).ok).toBe(false);
    game.energy("p1", 1);
    game.act("p1", action);
    settle(game);
    game.energy("p1", getGameplayCard(unit).cost.energy - 1);
    game.act("p1", { type: "play", card: game.id("p1", unit, "hand"), location: "battlefield:0" });
    expect(game.state.players.p1.energy).toBe(0);
  });
  it("does not discount an Ambush on the opponent's turn, while Riven still makes it enter ready", () => {
    const rengar = "unl-120-219";
    const game = setup(
      { hand: [rengar], legend: riven, board: [control] },
      { board: [{ cardId: unit }] },
    );
    game.act("p1", { type: "endTurn" });
    settle(game);
    game.act("p2", {
      type: "move",
      cards: [game.id("p2", unit, "board")],
      destination: "battlefield:0",
    });
    game.pass();
    const cost = getGameplayCard(rengar).cost;
    game.energy("p1", cost.energy - 1);
    game.power("p1", "ogn-126-298", cost.power);
    const action = {
      type: "play" as const,
      card: game.id("p1", rengar),
      location: "battlefield:0" as const,
    };
    expect(game.attempt("p1", action).ok).toBe(false);
    game.energy("p1", 1);
    game.act("p1", action);
    expect(game.state.players.p1.energy).toBe(0);
    expect(game.state.cards[game.id("p1", rengar)].ready).toBe(true);
  });
  it("a redirected Baron still consumes the original Circle's first-play discount", () => {
    const game = setup({ hand: [baron, unit], board: [control] });
    summon(game, "battlefield:0", 9);
    settle(game);
    game.energy("p1", getGameplayCard(unit).cost.energy - 1);
    const action = {
      type: "play" as const,
      card: game.id("p1", unit, "hand"),
      location: "battlefield:0" as const,
    };
    expect(game.attempt("p1", action).ok).toBe(false);
    game.energy("p1", 1);
    game.act("p1", action);
    expect(game.state.players.p1.energy).toBe(0);
  });
  it("Riven applies to friendly ordinary units at controlled battlefields, not base or enemy units", () => {
    const game = setup(
      { legend: riven, hand: [unit, unit], board: [control] },
      { hand: [unit], board: [{ cardId: unit, location: "battlefield:1" }] },
    );
    game.energy("p1", getGameplayCard(unit).cost.energy - 1);
    const ready = game.id("p1", unit, "hand");
    game.act("p1", { type: "play", card: ready, location: "battlefield:0" });
    expect(game.state.cards[ready].ready).toBe(true);
    game.energy("p1", getGameplayCard(unit).cost.energy);
    const exhausted = game.id("p1", unit, "hand");
    game.act("p1", { type: "play", card: exhausted });
    expect(game.state.cards[exhausted].ready).toBe(false);
    game.act("p1", { type: "endTurn" });
    settle(game);
    game.energy("p2", getGameplayCard(unit).cost.energy);
    const enemy = game.id("p2", unit, "hand");
    game.act("p2", { type: "play", card: enemy, location: "battlefield:1" });
    expect(game.state.cards[enemy].ready).toBe(false);
  });
});

describe("Baron battlefield boundaries", () => {
  it("the third battlefield counts toward the final conquer point", () => {
    const game = setup({ points: 7, board: [{ cardId: unit }, { cardId: unit }] });
    summon(game);
    settle(game);
    expect(game.state.players.p1.points).toBe(7);
    const [first, second] = game.ids("p1", unit, "board");
    game.act("p1", { type: "move", cards: [first], destination: "battlefield:0" });
    settle(game);
    expect(game.state.players.p1.points).toBe(7);
    expect(game.state.winner).toBeUndefined();
    game.act("p1", { type: "move", cards: [second], destination: "battlefield:1" });
    settle(game);
    expect(game.state.players.p1.scored).toEqual([
      pitLocation(game),
      "battlefield:0",
      "battlefield:1",
    ]);
    expect(game.state.players.p1.points).toBe(8);
    expect(game.state.winner).toBe("p1");
  });
  it("the Pit survives Baron's death and enemy area damage can kill him without choosing him", () => {
    const wipe = "ogn-123-298";
    const game = setup({}, { hand: [wipe] });
    summon(game);
    settle(game);
    const location = pitLocation(game),
      id = game.id("p1", baron);
    game.act("p1", { type: "endTurn" });
    settle(game);
    game.energy("p2", 7);
    game.power("p2", "ogn-089-298", 2);
    game.act("p2", { type: "play", card: game.id("p2", wipe) });
    settle(game);
    expect(game.state.cards[id].zone).toBe("trash");
    expect(game.state.battlefields.find((field) => field.id === location)).toMatchObject({
      cardId: pit,
      controller: undefined,
    });
    expect(game.state.battlefields).toHaveLength(3);
  });
  it("Hunker Down still prevents a ready unit from moving into Baron Pit", () => {
    const hunker = "rad-034-167";
    const game = setup({ hand: [hunker], board: [control] }, {}, [circle, pit]);
    const id = game.id("p1", unit, "board"),
      cost = getGameplayCard(hunker).cost;
    game.energy("p1", cost.energy);
    if (cost.power) game.power("p1", "ogn-089-298", cost.power);
    game.act("p1", { type: "play", card: game.id("p1", hunker), targets: [[id]] });
    settle(game);
    expect(game.state.cards[id]).toMatchObject({
      ready: true,
      cannotMoveBy: expect.arrayContaining(["p1", "p2"]),
    });
    const before = game.state;
    expect(game.attempt("p1", { type: "move", cards: [id], destination: "battlefield:1" }).ok).toBe(
      false,
    );
    expect(game.state).toEqual(before);
  });
  it("a played token consumes Circle's discount and Riven makes the token enter ready", () => {
    const garen = "ogn-265-298",
      recruit = "ogn-271-298";
    const game = setup({ legend: riven, hand: [unit], board: [{ cardId: garen }, control] });
    game.energy("p1", 1);
    game.act("p1", { type: "activate", card: game.id("p1", garen), ability: 0 });
    settle(game);
    expect(game.state.prompt).toMatchObject({ type: "token" });
    game.act("p1", { type: "chooseLocation", location: "battlefield:0" });
    settle(game);
    expect(game.state.cards[game.id("p1", recruit)]).toMatchObject({
      ready: true,
      location: "battlefield:0",
    });
    game.energy("p1", getGameplayCard(unit).cost.energy - 1);
    const action = {
      type: "play" as const,
      card: game.id("p1", unit, "hand"),
      location: "battlefield:0" as const,
    };
    expect(game.attempt("p1", action).ok).toBe(false);
    game.energy("p1", 1);
    game.act("p1", action);
    expect(game.state.players.p1.energy).toBe(0);
  });
  it("Circle applies for its opponent-owner's player on that player's own turn", () => {
    const game = setup({}, { hand: [unit], board: [control] });
    expect(game.state.battlefields[0]).toMatchObject({ owner: "p1", controller: "p2" });
    game.act("p1", { type: "endTurn" });
    settle(game);
    game.energy("p2", getGameplayCard(unit).cost.energy - 1);
    game.act("p2", { type: "play", card: game.id("p2", unit, "hand"), location: "battlefield:0" });
    expect(game.state.players.p2.energy).toBe(0);
  });
});
