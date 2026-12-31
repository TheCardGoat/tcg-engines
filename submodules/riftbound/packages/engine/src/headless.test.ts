import { describe, expect, it } from "vitest";
import {
  applyAction,
  createGame,
  deckIssues,
  projectGame,
  replayGame,
  RiftboundTestEngine,
  suggestedActions,
} from "./index.ts";
import type { DeckList, RecordedAction, GameState, PlayerId, Action } from "./index.ts";

const main = [
  "ogn-210-298",
  "ogn-215-298",
  "ogn-219-298",
  "ogn-216-298",
  "ogn-211-298",
  "ogn-229-298",
  "ogn-136-298",
  "ogn-137-298",
  "ogn-142-298",
  "ogn-134-298",
  "ogn-138-298",
  "ogn-154-298",
  "ogn-233-298",
].flatMap((id) => Array<string>(3).fill(id));
const deck: DeckList = {
  legend: "ogs-023-024",
  champion: "ogs-007-024",
  main,
  runes: [...Array<string>(6).fill("ogn-126-298"), ...Array<string>(6).fill("ogn-214-298")],
  battlefields: ["ogn-294-298", "ogn-295-298", "ogn-297-298"],
};

const neekoDeck: DeckList = {
  ...deck,
  main: main.map((id) => (id === "ogn-210-298" ? "rad-167-167" : id)),
  additionalLegends: ["ogn-257-298", "ogn-267-298", "ogn-251-298"],
};

const movementDeck: DeckList = {
  legend: "ogn-259-298",
  champion: "ogn-205-298",
  main: [
    "ogn-043-298",
    "ogn-071-298",
    "ogn-173-298",
    "ogn-174-298",
    "ogn-176-298",
    "ogn-185-298",
    "ogn-193-298",
    "ogn-052-298",
    "ogn-049-298",
    "ogn-050-298",
    "ogn-058-298",
    "ogn-064-298",
    "ogn-168-298",
  ].flatMap((id) => Array<string>(3).fill(id)),
  runes: [...Array<string>(6).fill("ogn-042-298"), ...Array<string>(6).fill("ogn-166-298")],
  battlefields: ["ogn-280-298", "ogn-288-298", "ogn-294-298"],
};

const triggerDeck: DeckList = {
  legend: "ogn-257-298",
  champion: "ogn-078-298",
  main: [
    "ogn-053-298",
    "ogn-073-298",
    "ogn-139-298",
    "ogn-143-298",
    "ogn-147-298",
    "ogn-152-298",
    "ogn-136-298",
    "ogn-137-298",
    "ogn-142-298",
    "ogn-148-298",
    "ogn-146-298",
    "ogn-134-298",
    "ogn-049-298",
  ].flatMap((id) => Array<string>(3).fill(id)),
  runes: [...Array<string>(6).fill("ogn-042-298"), ...Array<string>(6).fill("ogn-126-298")],
  battlefields: ["ogn-282-298", "ogn-280-298", "ogn-297-298"],
};

const revivalDeck: DeckList = {
  legend: "ogn-265-298",
  champion: "ogn-117-298",
  main: [
    "ogn-102-298",
    "ogn-226-298",
    "ogn-084-298",
    "ogn-091-298",
    "ogn-096-298",
    "ogn-103-298",
    "ogn-210-298",
    "ogn-211-298",
    "ogn-216-298",
    "ogn-217-298",
    "ogn-218-298",
    "ogn-219-298",
    "ogn-222-298",
  ].flatMap((id) => Array<string>(3).fill(id)),
  runes: [...Array<string>(6).fill("ogn-089-298"), ...Array<string>(6).fill("ogn-214-298")],
  battlefields: ["ogn-280-298", "ogn-294-298", "ogn-297-298"],
};

const inspectionDeck: DeckList = {
  ...movementDeck,
  main: movementDeck.main.map((id) =>
    id === "ogn-173-298" ? "ogn-062-298" : id === "ogn-174-298" ? "ogn-183-298" : id,
  ),
};

/** Save enough runes to exercise the registered legend mechanic during a complete game. */
function registeredLegendAction(state: GameState, player: PlayerId): Action | undefined {
  const neeko =
    !state.prompt && !state.chain.length && !state.showdown && state.turnPlayer === player
      ? state.players[player].hand.find((id) => state.cards[id].cardId === "rad-167-167")
      : undefined;
  let fallback: Action | undefined;
  for (const action of suggestedActions(state, player)) {
    if (!neeko) return action;
    if (action.type === "play" && action.card === neeko) return action;
    if (action.type === "rune") {
      if (action.mode === "energy" && state.players[player].energy < 6) return action;
      if (action.mode === "power") {
        if (state.players[player].energy >= 6) return action;
        continue;
      }
    }
    fallback ??= action;
  }
  return fallback;
}

function inspectionAction(state: GameState, player: PlayerId) {
  const reinforce =
    !state.prompt && !state.chain.length && !state.showdown && state.turnPlayer === player
      ? state.players[player].hand.find((id) => state.cards[id].cardId === "ogn-062-298")
      : undefined;
  let fallback: Action | undefined;
  for (const action of suggestedActions(state, player)) {
    // Retain runes between turns to reach five Energy; pending plays may still
    // recycle them for Power. Choose an inspected unit rather than declining.
    if (!state.prompt && action.type === "rune" && action.mode === "power") continue;
    fallback ??= action;
    if (state.prompt?.type === "inspectDeck") {
      if (action.type === "chooseCards" && action.cards.length) return action;
    } else if (reinforce) {
      if (
        (action.type === "play" && action.card === reinforce) ||
        (action.type === "rune" && action.mode === "energy")
      )
        return action;
    } else return action;
  }
  return fallback;
}

describe("headless match integration", () => {
  it.each([
    ...[1, 17, 119].map((seed) => ({ seed, deck, label: "starter mechanics" })),
    { seed: 17, deck: movementDeck, label: "movement and choices" },
    { seed: 17, deck: neekoDeck, label: "registered legends" },
    { seed: 21, deck: triggerDeck, label: "paid triggers and buffs" },
    { seed: 13, deck: revivalDeck, label: "revival and pending plays" },
    { seed: 13, deck: inspectionDeck, label: "deck inspection" },
  ])(
    "plays a complete legal duel and replays it exactly ($label, seed $seed)",
    ({ seed, deck, label }) => {
      expect(deckIssues(deck)).toEqual([]);
      const config = { players: [deck, deck] as const, seed };
      let state = createGame(config);
      const actions: RecordedAction[] = [];
      while (!state.winner && actions.length < 2000) {
        const player = state.prompt?.player ?? state.priority;
        const action =
          label === "deck inspection"
            ? inspectionAction(state, player)
            : label === "registered legends"
              ? registeredLegendAction(state, player)
              : suggestedActions(state, player).next().value;
        expect(
          action,
          JSON.stringify({ phase: state.phase, prompt: state.prompt, chain: state.chain }),
        ).toBeDefined();
        if (!action) throw new Error("No suggested action");
        const result = applyAction(state, player, action);
        if (!result.ok) throw new Error(result.error);
        state = result.state;
        actions.push({ player, action });
        expect(new Set(Object.values(state.cards).map((card) => card.id)).size).toBe(
          Object.keys(state.cards).length,
        );
        for (const p of Object.values(state.players)) {
          expect(p.energy).toBeGreaterThanOrEqual(0);
          expect(Object.values(p.power).every((amount) => amount >= 0)).toBe(true);
        }
      }
      expect(state.winner).toBeDefined();
      if (label === "registered legends")
        expect(state.events.some((event) => event.type === "legendCreated")).toBe(true);
      if (label === "starter mechanics")
        expect(state.events.some((event) => event.type === "combatDamage")).toBe(true);
      expect(state.events.some((event) => event.type === "conquer")).toBe(true);
      if (label === "movement and choices") {
        expect(actions.some(({ action }) => action.type === "chooseOption")).toBe(true);
        expect(
          actions.some(({ action }) => "destinations" in action && !!action.destinations?.length),
        ).toBe(true);
      }
      if (label === "paid triggers and buffs") {
        expect(
          actions.some(
            ({ action }) =>
              action.type === "chooseTargets" && action.costs?.some((ids) => ids.length),
          ),
        ).toBe(true);
        expect(state.events.some((event) => event.type === "buffSpent")).toBe(true);
      }
      if (label === "deck inspection") {
        expect(state.events.some((event) => event.type === "lookedAtDeck")).toBe(true);
        expect(actions.some(({ action }) => action.type === "chooseCards")).toBe(true);
      }
      if (label === "revival and pending plays" || label === "deck inspection") {
        expect(state.events.some((event) => event.type === "playPending")).toBe(true);
        expect(
          state.events.some(
            (event) =>
              event.type === "playPending" &&
              state.events.some(
                (later) =>
                  later.sequence > event.sequence &&
                  later.type === "played" &&
                  later.card === event.card,
              ),
          ),
        ).toBe(true);
      }
      expect(replayGame(config, actions)).toEqual(state);
    },
    // Complete matches enumerate legal actions and replay every command; retain the action bound
    // above, but allow CPU contention without imposing the unit-test timeout on a full duel.
    60_000,
  );
  it("projects only public information and the viewer's own private choices", () => {
    const state = createGame({ players: [deck, deck], seed: 3 });
    const view = projectGame(state, "p1");
    const serialized = JSON.stringify(view);
    expect(serialized).not.toContain('"rng"');
    expect(view.players.p2.hand).toBeUndefined();
    for (const id of [
      ...state.players.p1.deck,
      ...state.players.p2.deck,
      ...state.players.p2.hand,
      ...state.players.p1.runeDeck,
    ])
      expect(serialized).not.toContain(`"${id}"`);
    expect(view.players.p1.hand).toHaveLength(4);
  });
  it("does not reveal a hidden card's identity to its opponent or spectator", () => {
    const game = new RiftboundTestEngine({
      p1: {
        hand: ["ogn-135-298"],
        board: [{ cardId: "ogn-219-298", location: "battlefield:0" }, { cardId: "ogn-126-298" }],
      },
    });
    const id = game.id("p1", "ogn-135-298");
    game.playerOne.power("ogn-126-298");
    game.playerOne.hide(id, "battlefield:0");
    expect(JSON.stringify(projectGame(game.state, "p2"))).not.toContain("ogn-135-298");
    expect(JSON.stringify(projectGame(game.state))).not.toContain(id);
    expect(JSON.stringify(projectGame(game.state, "p1"))).toContain("ogn-135-298");
  });
});
