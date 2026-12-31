import { describe, expect, it } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import { RiftboundTestEngine, applyAction, projectGame, suggestedActions } from "./index.ts";
import type { PlayerFixture } from "./index.ts";
// https://playriftbound.com/en-us/news/rules-and-releases/unleashed-rules-faq-and-clarifications/
// A mandatory instruction cannot compel a quality-restricted choice from a private hand.
const herald = "unl-179-219",
  vengeance = "ogn-229-298",
  unit = "ogn-068-298";
const guard = "ogn-219-298",
  gear = "sfd-095-221",
  retreat = "ogn-104-298";
const runes = {
  fury: "ogn-007-298",
  calm: "ogn-042-298",
  mind: "ogn-089-298",
  body: "ogn-126-298",
  chaos: "ogn-166-298",
  order: "ogn-214-298",
};
function setup(p1: PlayerFixture = {}, p2: PlayerFixture = {}) {
  const resources = () =>
    Object.values(runes).flatMap((cardId) => Array.from({ length: 8 }, () => ({ cardId })));
  return new RiftboundTestEngine(
    {
      p1: {
        hand: [vengeance, unit, gear],
        ...p1,
        board: [
          ...resources(),
          ...(p1.board ?? [{ cardId: herald }, { cardId: guard, location: "battlefield:0" }]),
        ],
      },
      p2: { ...p2, board: [...resources(), ...(p2.board ?? [])] },
    },
    ["ogn-278-298", "ogn-297-298"],
  );
}
function cast(game: RiftboundTestEngine, card: string, targets: string[][]) {
  const cost = getGameplayCard(card).cost;
  game.energy("p1", cost.energy);
  if (cost.power) game.power("p1", runes[cost.domains[0]], cost.power);
  game.act("p1", { type: "play", card: game.id("p1", card, "hand"), targets });
  game.resolveChain();
}
function kill(game: RiftboundTestEngine) {
  cast(game, vengeance, [[game.id("p1", herald, "board")]]);
}
function select(game: RiftboundTestEngine, cards: string[]) {
  const action = { type: "chooseCards" as const, cards };
  const restored = applyAction(JSON.parse(JSON.stringify(game.state)), "p1", action);
  game.act("p1", action);
  expect(restored).toEqual({ ok: true, state: game.state });
}
describe("Rift Herald's private Deathknell choice", () => {
  it("may decline despite holding an eligible unit, without revealing it", () => {
    const game = setup(),
      chosen = game.id("p1", unit, "hand");
    kill(game);
    expect(game.state.prompt).toMatchObject({
      type: "selectCards",
      player: "p1",
      min: 0,
      max: 1,
      options: [chosen],
      public: false,
    });
    expect(suggestedActions(game.state, "p1")).toContainEqual({ type: "chooseCards", cards: [] });
    for (const viewer of ["p2", undefined] as const) {
      const view = projectGame(game.state, viewer);
      expect(view.choiceCards).toBeUndefined();
      expect(JSON.stringify(view)).not.toContain(`"${chosen}"`);
    }
    select(game, []);
    game.resolveChain();
    expect(game.state.cards[chosen].zone).toBe("hand");
    expect(game.state.pendingPlays ?? []).toEqual([]);
    expect(game.state.events.some((e) => e.type === "revealed" && e.card === chosen)).toBe(false);
  });
  it("plays the chosen unit only to base, ignoring Energy but requiring its own Power domain", () => {
    const game = setup(),
      chosen = game.id("p1", unit, "hand");
    kill(game);
    select(game, [chosen]);
    expect(game.state.prompt).toMatchObject({ type: "finalizePlay", player: "p1" });
    const attempt = (location: "p1:base" | "battlefield:0") => {
      const before = game.state;
      expect(game.attempt("p1", { type: "play", card: chosen, location }).ok).toBe(false);
      expect(game.state).toEqual(before);
    };
    attempt("p1:base");
    game.power("p1", runes.body);
    attempt("p1:base");
    game.power("p1", runes.calm);
    attempt("battlefield:0");
    const action = { type: "play" as const, card: chosen, location: "p1:base" as const };
    const restored = applyAction(JSON.parse(JSON.stringify(game.state)), "p1", action);
    game.act("p1", action);
    expect(restored).toEqual({ ok: true, state: game.state });
    expect(game.state.cards[chosen]).toMatchObject({
      zone: "board",
      ready: false,
      location: "p1:base",
    });
    expect(game.state.players.p1.energy).toBe(0);
    expect(game.state.players.p1.power.calm ?? 0).toBe(0);
    expect(game.state.players.p1.power.body).toBe(1);
  });
  it("rejects gear, an enemy hand card, multiple units, and opponent input atomically", () => {
    const game = setup({ hand: [vengeance, unit, guard, gear] }, { hand: [unit] });
    kill(game);
    const before = game.state;
    for (const cards of [
      [game.id("p1", gear, "hand")],
      [game.id("p2", unit, "hand")],
      [game.id("p1", unit, "hand"), game.id("p1", guard, "hand")],
    ])
      expect(game.attempt("p1", { type: "chooseCards", cards }).ok).toBe(false);
    expect(game.attempt("p2", { type: "chooseCards", cards: [] }).ok).toBe(false);
    expect(game.state).toEqual(before);
  });
  it.each([{ hand: [] }, { hand: [gear] }])(
    "finishes without a prompt when the remaining hand is $hand",
    ({ hand }) => {
      const game = setup({ hand: [vengeance, ...hand] });
      kill(game);
      expect(game.state.prompt).toBeUndefined();
      expect(game.state.pendingPlays ?? []).toEqual([]);
      expect(game.state.players.p1.hand).toHaveLength(hand.length);
    },
  );
  it("canceling an unpaid pending play returns the selected unit to hand", () => {
    const game = setup(),
      chosen = game.id("p1", unit, "hand");
    kill(game);
    select(game, [chosen]);
    game.act("p1", { type: "cancelPlay" });
    expect(game.state.cards[chosen].zone).toBe("hand");
    expect(game.state.prompt).toBeUndefined();
  });
  it("ignoring Energy does not waive the chosen unit's mandatory sacrifice", () => {
    const patron = "ogn-208-298";
    const game = setup({ hand: [vengeance, patron], board: [{ cardId: herald }] });
    kill(game);
    const chosen = game.id("p1", patron, "hand");
    select(game, [chosen]);
    const before = game.state;
    expect(game.attempt("p1", { type: "play", card: chosen }).ok).toBe(false);
    expect(game.state).toEqual(before);
    game.act("p1", { type: "cancelPlay" });
    expect(game.state.cards[chosen].zone).toBe("hand");
  });
  it("a borrowed Herald uses its last controller's hand and base, not its owner's", () => {
    const game = setup({ board: [{ cardId: herald, owner: "p2" }] }, { hand: [guard] });
    const source = game.id("p1", herald, "board"),
      chosen = game.id("p1", unit, "hand");
    kill(game);
    select(game, [chosen]);
    game.power("p1", runes.calm);
    game.act("p1", { type: "play", card: chosen });
    expect(game.state.players.p2.trash).toContain(source);
    expect(game.state.cards[chosen]).toMatchObject({
      controller: "p1",
      location: "p1:base",
      zone: "board",
    });
    expect(game.state.players.p2.hand).toHaveLength(1);
  });
});
describe("Rift Herald's move inspection", () => {
  it.each([false, true])(
    "Double Trouble recycles each inspection before the next Repeat execution (repeat=%s)",
    (repeat) => {
      const spell = "unl-032-219";
      const game = setup({ hand: [spell], deck: [unit, gear, vengeance, guard, retreat, gear] });
      const original = game.state.players.p1.deck;
      game.energy("p1", repeat ? 4 : 2);
      game.act("p1", { type: "play", card: game.id("p1", spell), repeat: repeat ? [0] : [] });
      game.resolveChain();
      select(game, [original[0]]);
      game.resolveChain();
      if (repeat) {
        expect(game.state.prompt).toMatchObject({
          type: "inspectDeck",
          cards: original.slice(3, 6),
          options: [original[3]],
        });
        select(game, [original[3]]);
        game.resolveChain();
      }
      expect(game.state.players.p1.hand).toEqual(
        repeat ? [original[0], original[3]] : [original[0]],
      );
      expect(game.state.players.p1.played).toBe(1);
      expect(game.state.events.filter((e) => e.type === "recycled")).toHaveLength(repeat ? 4 : 2);
      expect(game.state.players.p1.deck.slice(0, repeat ? 2 : 3).sort()).toEqual(
        (repeat ? original.slice(1, 3) : original.slice(3)).sort(),
      );
    },
  );
  it.each([false, true])(
    "looks at three, optionally reveals and draws a unit, and recycles the rest (take=%s)",
    (take) => {
      const game = setup({ hand: [], deck: [unit, gear, vengeance, guard] });
      const original = game.state.players.p1.deck;
      game.act("p1", {
        type: "move",
        cards: [game.id("p1", herald, "board")],
        destination: "battlefield:0",
      });
      game.resolveChain();
      expect(game.state.prompt).toMatchObject({
        type: "inspectDeck",
        cards: original.slice(0, 3),
        options: [original[0]],
        optional: true,
      });
      expect(projectGame(game.state, "p2").choiceCards).toBeUndefined();
      for (const id of original.slice(0, 3))
        expect(JSON.stringify(projectGame(game.state, "p2"))).not.toContain(`"${id}"`);
      expect(game.attempt("p1", { type: "chooseCards", cards: [original[1]] }).ok).toBe(false);
      select(game, take ? [original[0]] : []);
      game.resolveChain();
      expect(game.state.players.p1.hand).toEqual(take ? [original[0]] : []);
      expect(game.state.players.p1.deck[0]).toBe(original[3]);
      expect(new Set(game.state.players.p1.deck.slice(1))).toEqual(
        new Set(original.slice(take ? 1 : 0, 3)),
      );
      expect(game.state.events.filter((e) => e.type === "revealed").map((e) => e.card)).toEqual(
        take ? [original[0]] : [],
      );
      expect(game.state.events.filter((e) => e.type === "draw")).toHaveLength(take ? 1 : 0);
    },
  );
  it("moving to base does not trigger deck inspection", () => {
    const game = setup({ board: [{ cardId: herald, location: "battlefield:0" }] });
    game.act("p1", {
      type: "move",
      cards: [game.id("p1", herald, "board")],
      destination: "p1:base",
    });
    game.resolveChain();
    expect(game.state.chain).toEqual([]);
    expect(game.state.events.some((e) => e.type === "lookedAtDeck")).toBe(false);
  });
  it("returning Herald in response does not cancel its already-triggered inspection", () => {
    const game = setup({ hand: [retreat], deck: [unit, gear, vengeance, guard] });
    const source = game.id("p1", herald, "board"),
      top = game.state.players.p1.deck[0];
    game.act("p1", { type: "move", cards: [source], destination: "battlefield:0" });
    cast(game, retreat, [[source]]);
    expect(game.state.cards[source].zone).toBe("hand");
    select(game, [top]);
    game.resolveChain();
    expect(game.state.players.p1.hand).toEqual([source, top]);
  });
});
