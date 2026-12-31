import { expectGankingMovement } from "../testing/ganking.ts";
import { describe, expect, it } from "vitest";

import { RiftboundTestEngine, keyword } from "../../../../engine/src/index.ts";

import {
  fields,
  plate,
  runes,
  resources,
  settle,
  fund,
  play,
  equip,
} from "../testing/mech-tags.ts";

describe("Breakneck", () => {
  it("grants itself Ganking", () => expectGankingMovement("sfd-071-221"));
  it.each(["none", "enemy", "native", "attached"] as const)(
    "Breakneck's enter-ready condition with %s Mech support",
    (support) => {
      const game = new RiftboundTestEngine(
        {
          p1: {
            hand: ["sfd-071-221"],
            board: [
              ...resources(),
              { cardId: plate },
              { cardId: "ogn-219-298" },
              ...(support === "native" ? [{ cardId: "sfd-062-221" }] : []),
            ],
          },
          p2: { board: support === "enemy" ? [{ cardId: "sfd-062-221" }] : [] },
        },
        fields,
      );
      const unit = game.id("p1", "ogn-219-298", "board");
      if (support === "attached") equip(game, game.id("p1", plate), unit);
      play(game, "sfd-071-221");
      const mech = game.id("p1", "sfd-071-221");
      expect(game.state.cards[mech].ready).toBe(support === "native" || support === "attached");
      expect(keyword(game.state, game.state.cards[mech], "deflect")).toBe(1);
      expect(keyword(game.state, game.state.cards[mech], "ganking")).toBe(1);
    },
  );
  it("Breakneck imposes Deflect on a Hexplate bearer when an opponent chooses it", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          board: [
            ...resources(),
            { cardId: plate },
            { cardId: "sfd-071-221" },
            { cardId: "ogn-219-298" },
          ],
        },
        p2: { hand: ["ogn-095-298"], board: resources() },
      },
      fields,
    );
    const unit = game.id("p1", "ogn-219-298", "board");
    equip(game, game.id("p1", plate), unit);
    game.playerOne.endTurn();
    settle(game);
    fund(game, "ogn-095-298", "p2");
    const action = { type: "play" as const, card: game.id("p2", "ogn-095-298"), targets: [[unit]] };
    expect(game.attempt("p2", action)).toMatchObject({ ok: false, state: game.state });
    game.power("p2", runes.fury);
    game.act("p2", action);
    settle(game);
    expect(game.state.players.p2.power.fury).toBe(0);
  });
});
