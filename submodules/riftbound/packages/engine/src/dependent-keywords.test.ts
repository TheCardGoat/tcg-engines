import { describe, expect, it } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import { RiftboundTestEngine, applyAction, suggestedActions, might } from "./index.ts";
import type { Action, GameState, PlayerFixture, PlayerId } from "./index.ts";

const unit = "ogn-219-298",
  apprentice = "unl-040-219",
  poppy = "unl-178-219",
  disc = "ogn-021-298",
  duo = "ogn-016-298",
  discipline = "ogn-058-298";
const runes = [
  "ogn-007-298",
  "ogn-042-298",
  "ogn-089-298",
  "ogn-126-298",
  "ogn-166-298",
  "ogn-214-298",
];
function setup(player: PlayerId, fixture: PlayerFixture) {
  const g = new RiftboundTestEngine(
    {
      [player]: {
        ...fixture,
        board: [
          ...runes.flatMap((cardId) => Array.from({ length: 8 }, () => ({ cardId }))),
          ...(fixture.board ?? []),
        ],
      },
    },
    ["ogn-278-298", "ogn-278-298"],
  );
  if (player === "p2") g.act("p1", { type: "endTurn" });
  g.energy(player, 8);
  for (const rune of runes) g.power(player, rune, 2);
  return g;
}
function settle(g: RiftboundTestEngine) {
  for (let i = 0; i < 100; i++) {
    const s = g.state;
    if (s.prompt?.type === "orderTriggers")
      g.act(s.prompt.player, { type: "orderTriggers", ids: s.prompt.ids });
    else if (s.prompt || !s.chain.length) return;
    else g.pass();
  }
  throw new Error("Unsettled chain");
}
function act(state: GameState, player: PlayerId, action: Action): GameState {
  const result = applyAction(state, player, action);
  if (!result.ok) throw new Error(result.error);
  return result.state;
}
function resolve(state: GameState): GameState {
  for (let i = 0; i < 100; i++) {
    if (state.prompt?.type === "orderTriggers")
      state = act(state, state.prompt.player, { type: "orderTriggers", ids: state.prompt.ids });
    else if (state.prompt || !state.chain.length) return state;
    else state = act(state, state.priority, { type: "pass" });
  }
  throw new Error("Unsettled saved state");
}

describe("multiple dependent keywords: Core 727.1.b.3's Level 11 and Legion example", () => {
  for (const player of ["p1", "p2"] as const)
    for (const xp of [10, 11])
      for (const legion of [false, true]) {
        it(`${player} gains the extra conquer point at ${xp} XP with another card played=${legion}`, () => {
          const g = setup(player, { xp, hand: [unit], board: [{ cardId: unit }] });
          const source = g.id(player, unit, "board");
          // The Core Rules' example is hypothetical printed text. Arrange that text
          // on a vanilla unit, then exercise only public play/move/pass actions.
          let state = g.state;
          state.cards[source].grantedTriggers = [
            {
              event: "conquer",
              condition: { all: [{ minimumXp: 11 }, "legion"] },
              effects: [{ type: "points", amount: 1 }],
            },
          ];
          if (legion)
            state = resolve(act(state, player, { type: "play", card: g.id(player, unit, "hand") }));
          state = act(state, player, {
            type: "move",
            cards: [source],
            destination: "battlefield:0",
          });
          state = act(state, state.priority, { type: "pass" });
          state = act(state, state.priority, { type: "pass" });
          expect(state.players[player].points).toBe(1);
          expect(state.chain).toHaveLength(xp === 11 && legion ? 1 : 0);
          // Replay the pending ability, including its complete condition structure.
          state = resolve(JSON.parse(JSON.stringify(state)));
          expect(state.players[player].points).toBe(xp === 11 && legion ? 2 : 1);
          expect(state.players[player].xp).toBe(xp);
          expect(state.cards[source]).toMatchObject({
            zone: "board",
            location: "battlefield:0",
            controller: player,
          });
          expect(state.players[player === "p1" ? "p2" : "p1"].points).toBe(0);
        });
      }
});

describe("dependent keyword timing", () => {
  for (const player of ["p1", "p2"] as const) {
    it(`${player}'s finalized Level-and-Legion conquer ability survives losing Level`, () => {
      const g = setup(player, {
        xp: 11,
        hand: [unit, poppy],
        board: [{ cardId: unit }],
      });
      const source = g.id(player, unit, "board");
      let state = g.state;
      state.cards[source].grantedTriggers = [
        {
          event: "conquer",
          condition: { all: [{ minimumXp: 11 }, "legion"] },
          effects: [{ type: "points", amount: 1 }],
        },
      ];
      state = resolve(act(state, player, { type: "play", card: g.id(player, unit, "hand") }));
      state = act(state, player, { type: "move", cards: [source], destination: "battlefield:0" });
      state = act(state, state.priority, { type: "pass" });
      state = act(state, state.priority, { type: "pass" });
      expect(state.chain).toHaveLength(1);
      expect(state.players[player].points).toBe(1);
      state = act(JSON.parse(JSON.stringify(state)), player, {
        type: "play",
        card: g.id(player, poppy, "hand"),
        location: "battlefield:0",
        payAdditional: true,
      });
      expect(state.players[player].xp).toBe(8);
      expect(state.chain).toHaveLength(1);
      state = resolve(state);
      expect(state.players[player]).toMatchObject({ xp: 8, points: 2 });
    });

    it(`${player}'s Level play trigger still draws after a reaction spends XP below its threshold`, () => {
      const g = setup(player, {
        xp: 6,
        hand: [apprentice, poppy],
        board: [{ cardId: unit, location: "battlefield:0" }],
      });
      const source = g.id(player, apprentice, "hand"),
        deck = g.state.players[player].deck.length,
        hand = g.state.players[player].hand.length;
      g.act(player, { type: "play", card: source });
      expect(g.state.chain).toHaveLength(1);
      expect(g.state.players[player].deck).toHaveLength(deck);
      const ability = g.state.chain[0].id;
      const action = {
        type: "play" as const,
        card: g.id(player, poppy, "hand"),
        location: "battlefield:0" as const,
        payAdditional: true,
      };
      expect([...suggestedActions(g.state, player)]).toContainEqual(
        expect.objectContaining(action),
      );
      const saved = applyAction(JSON.parse(JSON.stringify(g.state)), player, action);
      g.act(player, action);
      expect(saved.ok).toBe(true);
      if (saved.ok)
        expect(JSON.parse(JSON.stringify(saved.state))).toEqual(
          JSON.parse(JSON.stringify(g.state)),
        );
      expect(g.state.players[player].xp).toBe(3);
      expect(g.state.chain.map((item) => item.id)).toContain(ability);
      settle(g);
      expect(g.state.players[player].deck).toHaveLength(deck - 1);
      expect(g.state.players[player].hand).toHaveLength(hand - 1);
      expect(g.state.players[player].xp).toBe(3);
    });

    it(`${player} cannot activate inactive Legion text, then playing Sun Disc enables its own activated ability`, () => {
      const g = setup(player, { hand: [disc, unit], board: [{ cardId: disc }] });
      const old = g.id(player, disc, "board"),
        action = { type: "activate" as const, card: old, ability: 0 };
      const before = g.state;
      expect(g.attempt(player, action).ok).toBe(false);
      expect(g.state).toEqual(before);
      expect([...suggestedActions(g.state, player)]).not.toContainEqual(
        expect.objectContaining(action),
      );
      const played = g.id(player, disc, "hand");
      g.act(player, { type: "play", card: played });
      expect([...suggestedActions(g.state, player)]).toContainEqual(
        expect.objectContaining({ type: "activate", card: played, ability: 0 }),
      );
      g.act(player, { type: "activate", card: played, ability: 0 });
      expect(g.state.cards[played].ready).toBe(false);
      expect(g.state.players[player].enterReady).toBe(false);
      settle(g);
      expect(g.state.players[player].enterReady).toBe(true);
      const next = g.id(player, unit, "hand");
      g.act(player, { type: "play", card: next });
      expect(g.state.cards[next]).toMatchObject({ zone: "board", ready: true });
      expect(g.state.cards[old].ready).toBe(true);
    });

    it(`${player}'s first Dangerous Duo cannot count itself toward Legion`, () => {
      const g = setup(player, { hand: [duo, discipline], board: [{ cardId: unit }] });
      const id = g.id(player, duo, "hand");
      g.act(player, { type: "play", card: id });
      expect(g.state.prompt).toBeUndefined();
      expect(g.state.chain).toHaveLength(0);
      g.act(player, { type: "play", card: g.id(player, discipline, "hand"), targets: [[id]] });
      settle(g);
      expect(g.state.prompt).toBeUndefined();
      expect(g.state.chain).toHaveLength(0);
      expect(might(g.state, g.state.cards[id])).toBe(getGameplayCard(duo).might! + 2);
    });
  }
});
