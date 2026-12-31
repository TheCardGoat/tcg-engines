import { describe, expect, it } from "vitest";
import { RiftboundTestEngine, applyAction } from "./index.ts";
import type { Action, PlayerId } from "./index.ts";

const guard = "ogn-219-298",
  shaman = "ogn-147-298",
  rune = "ogn-126-298";

// Unleashed FAQ: no cleanup during finalization; one occurs after finalization.
// https://playriftbound.com/en-us/news/rules-and-releases/unleashed-rules-faq-and-clarifications/
describe("cleanup at the finalization boundary", () => {
  it.each(["p1", "p2"] as const)(
    "%s completes every lethal cleanup before finalizing the Deathknell it creates",
    (player) => {
      const garen = "ogs-013-024",
        mixologist = "sfd-165-221",
        keeper = "ogn-044-298",
        patron = "ogn-208-298",
        game = new RiftboundTestEngine({
          [player]: {
            hand: [patron],
            board: [
              { cardId: garen },
              { cardId: mixologist, damage: 5 },
              { cardId: keeper, damage: 2 },
              ...Array.from({ length: 4 }, () => ({ cardId: rune })),
            ],
          },
        }),
        aura = game.id(player, garen, "board"),
        source = game.id(player, mixologist, "board"),
        target = game.id(player, keeper, "board"),
        card = game.id(player, patron, "hand");
      let state = game.state;
      state.turnPlayer = player;
      state.priority = player;
      const act = (action: Action, who: PlayerId = state.prompt?.player ?? state.priority) => {
        const result = applyAction(state, who, action);
        if (!result.ok) throw new Error(result.error);
        state = result.state;
      };
      for (const resource of game.ids(player, rune, "board"))
        act({ type: "rune", card: resource, mode: "energy" });
      act({ type: "play", card, costs: [[aura]] });
      expect(state.cards[card].zone).toBe("board");
      for (const id of [aura, source, target]) expect(state.cards[id].zone).toBe("trash");
      expect(state.prompt).toMatchObject({ type: "targets", player, candidates: [[target]] });
      const lastDeath = state.events.filter((event) => event.type === "killed").at(-1)!.sequence;
      act({ type: "chooseTargets", targets: [[target]] });
      expect(
        state.events.filter((event) => event.type === "targeted" && event.card === target).at(-1)!
          .sequence,
      ).toBeGreaterThan(lastDeath);
      act({ type: "pass" });
      act({ type: "pass" });
      expect(state.prompt).toMatchObject({ type: "finalizePlay", player });
      const action = { type: "play" as const, card: target },
        resumed = applyAction(JSON.parse(JSON.stringify(state)), player, action);
      act(action);
      expect(resumed.state).toEqual(state);
      expect(state.cards[target]).toMatchObject({ zone: "board", ready: false, damage: 0 });
      expect(state.cards[source].zone).toBe("trash");
      expect(state.players[player].unitsDiedThisTurn).toBe(3);
    },
  );
  for (const player of ["p1", "p2"] as const)
    it.each(["ogn-164-298", "ogn-164a-298"])(
      `${player}'s damaged Sett %s dies after spending his buff before the +4 can resolve`,
      (sett) => {
        const game = new RiftboundTestEngine({
            [player]: { board: [{ cardId: sett, damage: 4, buff: 1 }] },
          }),
          source = game.id(player, sett, "board");
        let state = game.state;
        state.turnPlayer = player;
        state.priority = player;
        const before = JSON.parse(JSON.stringify(state)),
          action = { type: "activate" as const, card: source, ability: 0, costs: [[source]] },
          result = applyAction(state, player, action),
          resumed = applyAction(before, player, action);
        expect(result.ok).toBe(true);
        expect(resumed).toEqual(result);
        state = result.state;
        expect(state.cards[source]).toMatchObject({ zone: "trash", buff: 0, damage: 0 });
        expect(state.chain).toHaveLength(1);
        expect(state.chain[0].source.id).toBe(source);
        for (let i = 0; i < 2; i++)
          state = applyAction(state, state.priority, { type: "pass" }).state;
        expect(state.chain).toEqual([]);
        expect(state.cards[source].zone).toBe("trash");
        expect(state.events.filter((e) => e.type === "killed" && e.card === source)).toHaveLength(
          1,
        );
      },
    );
  it.each(["p1", "p2"] as const)(
    "%s pays Wildclaw Shaman's buff cost before cleanup, while its buff and ready wait for resolution",
    (player) => {
      const game = new RiftboundTestEngine({
          [player]: {
            hand: [shaman],
            board: [
              { cardId: guard, damage: 4, buff: 1 },
              ...Array.from({ length: 4 }, () => ({ cardId: rune })),
            ],
          },
        }),
        victim = game.id(player, guard, "board"),
        source = game.id(player, shaman, "hand");
      let state = game.state;
      state.turnPlayer = player;
      state.priority = player;
      const act = (action: Action, who: PlayerId = state.prompt?.player ?? state.priority) => {
        const result = applyAction(state, who, action);
        expect(result.ok).toBe(true);
        state = result.state;
      };
      for (const card of game.ids(player, rune, "board"))
        act({ type: "rune", card, mode: "energy" });
      act({ type: "play", card: source });
      expect(state.prompt).toMatchObject({ type: "targets", player });
      expect(state.cards[victim].zone).toBe("board");
      act({ type: "chooseTargets", targets: [], costs: [[victim]] });
      expect(state.cards[victim].zone).toBe("trash");
      expect(state.cards[source]).toMatchObject({ ready: false, buff: 0 });
      expect(state.chain).toHaveLength(1);
      act({ type: "pass" });
      act({ type: "pass" });
      expect(state.cards[source]).toMatchObject({ ready: true, buff: 1 });
      expect(state.cards[victim].zone).toBe("trash");
    },
  );
});
