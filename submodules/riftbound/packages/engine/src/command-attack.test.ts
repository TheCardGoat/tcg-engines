import { describe, expect, it } from "vitest";
import { RiftboundTestEngine, applyAction, projectGame, suggestedActions } from "./index.ts";
import type { Location, PlayerFixture } from "./index.ts";

const command = "rad-033-167",
  gravity = "rad-062-167",
  unit = "ogn-219-298",
  gear = "sfd-095-221";
const calm = "ogn-042-298";
function setup(p1: PlayerFixture = {}, p2: PlayerFixture = {}) {
  return new RiftboundTestEngine(
    {
      p1: {
        hand: [command],
        ...p1,
        board: [...Array.from({ length: 8 }, () => ({ cardId: calm })), ...(p1.board ?? [])],
      },
      p2,
    },
    ["ogn-297-298", "ogn-297-298"],
  );
}
function settle(game: RiftboundTestEngine) {
  for (let i = 0; i < 100; i++) {
    const s = game.state;
    if (s.prompt?.type === "orderTriggers")
      game.act(s.prompt.player, { type: "orderTriggers", ids: s.prompt.ids });
    else if (s.prompt || !s.chain.length) return;
    else game.pass();
  }
  throw new Error("Unsettled chain");
}
function fund(game: RiftboundTestEngine) {
  game.energy("p1", 1);
  game.power("p1", calm);
}
function moveGear(game: RiftboundTestEngine, id: string, destination: Location) {
  fund(game);
  game.act("p1", {
    type: "play",
    card: game.id("p1", command, "hand"),
    modes: [0],
    targets: [[id]],
    destinations: [destination],
  });
}
function inspect(game: RiftboundTestEngine) {
  fund(game);
  game.act("p1", { type: "play", card: game.id("p1", command, "hand"), modes: [1] });
  settle(game);
}

// Printed official card: https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/b025756992e22af480902e13b01e25acbc747221-744x1039.png
// Radiance patch: Deploy gear can remain in base after losing unit status and can be moved out by Command: Attack.
// https://playriftbound.com/en-us/news/announcements/core-rules-radiance-patch-notes-effective-october-16-2026/
describe("Command: Attack", () => {
  it.each(["open", "friendly", "enemy"] as const)(
    "moves exhausted Deploy gear to the %s battlefield without contesting or paying unit movement costs",
    (occupancy) => {
      const game = setup(
        {
          board: [
            { cardId: gravity, ready: false },
            ...(occupancy === "friendly"
              ? [{ cardId: unit, location: "battlefield:0" as const }]
              : []),
          ],
        },
        {
          board: [
            { cardId: gravity, location: "battlefield:0" },
            ...(occupancy === "enemy"
              ? [{ cardId: unit, location: "battlefield:0" as const }]
              : []),
          ],
        },
      );
      const id = game.id("p1", gravity, "board");
      moveGear(game, id, "battlefield:0");
      expect(game.state.cards[id].location).toBe("p1:base");
      expect(game.state.chain).toHaveLength(1);
      settle(game);
      expect(game.state.cards[id]).toMatchObject({
        zone: "board",
        location: "battlefield:0",
        ready: false,
      });
      expect(game.state.cards[game.id("p1", command)]).toMatchObject({ zone: "trash" });
      expect(game.state.prompt).toBeUndefined();
      expect(game.state.battlefields[0].controller).toBe(
        occupancy === "open" ? undefined : occupancy === "friendly" ? "p1" : "p2",
      );
      expect(game.state.battlefields[0].contested).toBeUndefined();
      expect(game.state.showdown).toBeUndefined();
      expect(game.state.events.filter((e) => e.type === "moved")).toEqual([
        expect.objectContaining({
          card: id,
          actor: "p1",
          origin: "p1:base",
          location: "battlefield:0",
        }),
      ]);
      expect(game.state.events.some((e) => e.type === "movementCostPaid")).toBe(false);
    },
  );
  it("relocates Deploy's hold trigger to the new battlefield", () => {
    const game = setup(
      { hand: [command, command], board: [{ cardId: gravity, location: "battlefield:0" }] },
      { board: [{ cardId: unit, location: "battlefield:0" }] },
    );
    const id = game.id("p1", gravity, "board");
    moveGear(game, id, "battlefield:1");
    settle(game);
    game.act("p1", { type: "endTurn" });
    settle(game);
    expect(game.state.players.p2.points).toBe(1);
    expect(game.state.cards[id]).toMatchObject({ zone: "board", location: "battlefield:1" });
    game.act("p2", { type: "endTurn" });
    settle(game);
    moveGear(game, id, "battlefield:0");
    settle(game);
    game.act("p1", { type: "endTurn" });
    settle(game);
    expect(game.state.cards[id].zone).toBe("trash");
    expect(game.state.players.p2.points).toBe(2);
    expect(game.state.events.filter((e) => e.type === "draw" && e.player === "p1")).toHaveLength(2); // turn draw + Deathknell
  });
  it("rejects a unit, a non-Deploy gear, or an enemy Deploy gear as the movement target", () => {
    const game = setup(
      { board: [{ cardId: unit }, { cardId: gear }] },
      { board: [{ cardId: gravity, location: "battlefield:0" }] },
    );
    fund(game);
    const before = game.state;
    for (const id of [game.id("p1", unit), game.id("p1", gear), game.id("p2", gravity)]) {
      expect(
        game.attempt("p1", {
          type: "play",
          card: game.id("p1", command),
          modes: [0],
          targets: [[id]],
          destinations: ["battlefield:1"],
        }).ok,
      ).toBe(false);
      expect(game.state).toEqual(before);
    }
  });
  it("rejects base and the current battlefield as movement destinations", () => {
    const game = setup({ board: [{ cardId: gravity, location: "battlefield:0" }] });
    fund(game);
    const before = game.state;
    for (const destination of ["p1:base", "battlefield:0"] as const) {
      expect(
        game.attempt("p1", {
          type: "play",
          card: game.id("p1", command),
          modes: [0],
          targets: [[game.id("p1", gravity)]],
          destinations: [destination],
        }).ok,
      ).toBe(false);
      expect(game.state).toEqual(before);
    }
    expect([...suggestedActions(game.state, "p1")]).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ type: "play", modes: [0], destinations: ["battlefield:1"] }),
      ]),
    );
  });
  it("Deploy does not grant the Standard Move action", () => {
    const game = setup({ board: [{ cardId: gravity, location: "battlefield:0" }] });
    const before = game.state;
    expect(
      game.attempt("p1", {
        type: "move",
        cards: [game.id("p1", gravity)],
        destination: "battlefield:1",
      }).ok,
    ).toBe(false);
    expect(game.state).toEqual(before);
  });
  it("privately inspects five, reveals and draws only the selected gear, then recycles the rest", () => {
    const game = setup({ deck: [unit, gravity, command, gear, unit, gravity] });
    const original = game.state.players.p1.deck;
    inspect(game);
    expect(game.state.prompt).toMatchObject({
      type: "inspectDeck",
      cards: original.slice(0, 5),
      options: [original[1], original[3]],
      optional: true,
    });
    expect(projectGame(game.state, "p1").choiceCards).toHaveLength(5);
    for (const viewer of ["p2", undefined] as const) {
      expect(projectGame(game.state, viewer).choiceCards).toBeUndefined();
      expect(projectGame(game.state, viewer).events.filter((e) => e.type === "revealed")).toEqual(
        [],
      );
    }
    for (const cards of [[original[2]], [original[5]], [original[1], original[3]]])
      expect(game.attempt("p1", { type: "chooseCards", cards }).ok).toBe(false);
    expect(game.attempt("p2", { type: "chooseCards", cards: [original[3]] }).ok).toBe(false);
    const saved = JSON.parse(JSON.stringify(game.state));
    const action = { type: "chooseCards" as const, cards: [original[3]] };
    const continued = applyAction(saved, "p1", action);
    expect(continued.ok).toBe(true);
    game.act("p1", action);
    expect(continued.state).toEqual(game.state);
    settle(game);
    expect(game.state.players.p1.hand).toEqual([original[3]]);
    expect(game.state.players.p1.deck[0]).toBe(original[5]);
    expect(new Set(game.state.players.p1.deck.slice(1))).toEqual(
      new Set([original[0], original[1], original[2], original[4]]),
    );
    expect(game.state.events.filter((e) => e.type === "draw")).toHaveLength(1);
    expect(projectGame(game.state, "p2").events.filter((e) => e.type === "revealed")).toEqual([
      expect.objectContaining({ card: original[3], cardId: gear }),
    ]);
  });
  it("can decline the gear without revealing or drawing it", () => {
    const game = setup({ deck: [unit, gravity, unit, unit, unit, gear] });
    const original = game.state.players.p1.deck;
    inspect(game);
    game.act("p1", { type: "chooseCards", cards: [] });
    settle(game);
    expect(game.state.players.p1.hand).toEqual([]);
    expect(game.state.players.p1.deck[0]).toBe(original[5]);
    expect(new Set(game.state.players.p1.deck.slice(1))).toEqual(new Set(original.slice(0, 5)));
    expect(game.state.events.filter((e) => e.type === "revealed" || e.type === "draw")).toEqual([]);
  });
  it.each([[], [unit, command], [unit, gravity]].map((deck) => ({ deck })))(
    "handles a short or empty deck without burnout: $deck",
    ({ deck }) => {
      const game = setup({ deck });
      const original = game.state.players.p1.deck;
      inspect(game);
      if (game.state.prompt?.type === "inspectDeck")
        game.act("p1", { type: "chooseCards", cards: deck.includes(gravity) ? [original[1]] : [] });
      settle(game);
      expect(game.state.players.p1.hand).toEqual(deck.includes(gravity) ? [original[1]] : []);
      expect(new Set(game.state.players.p1.deck)).toEqual(
        new Set(deck.includes(gravity) ? [original[0]] : original),
      );
      expect(game.state.events.some((e) => e.type === "burnout")).toBe(false);
    },
  );
});
