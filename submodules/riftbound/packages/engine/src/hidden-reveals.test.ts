import { testRunes as runeIds, runeBoard } from "./test-fixtures.ts";
import { describe, expect, it } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import { RiftboundTestEngine, projectGame, applyAction } from "./index.ts";
import type { PlayerId } from "./index.ts";
const fields = ["ogn-280-298", "ogn-297-298"];
function fund(game: RiftboundTestEngine, id: string, player: PlayerId = "p1") {
  const cost = getGameplayCard(id).cost;
  game.asPlayer(player).energy(cost.energy);
  if (cost.power) game.asPlayer(player).power(runeIds[cost.domains[0]], cost.power);
}
function play(
  game: RiftboundTestEngine,
  id: string,
  targets: string[][] = [],
  player: PlayerId = "p1",
) {
  fund(game, id, player);
  game.asPlayer(player).play(game.id(player, id, "hand"), { targets });
}

describe("Facedown reveal obligations", () => {
  function arrange(points = 0) {
    return new RiftboundTestEngine(
      {
        p1: {
          points,
          hand: ["ogn-083-298", "ogn-057-298", "ogn-104-298"],
          board: [...runeBoard(12), { cardId: "ogn-049-298", location: "battlefield:0" }],
        },
        p2: {
          hand: ["ogn-053-298"],
          board: [...runeBoard(12), { cardId: "ogn-049-298", location: "battlefield:1" }],
        },
      },
      ["ogn-278-298", fields[1]],
    );
  }
  function hide(
    game: RiftboundTestEngine,
    player: PlayerId,
    cardId: string,
    location: "battlefield:0" | "battlefield:1",
  ) {
    const card = game.id(player, cardId, "hand");
    game.asPlayer(player).power(runeIds.mind, 1);
    game.asPlayer(player).hide(card, location);
    return card;
  }
  function revealed(game: RiftboundTestEngine, viewer?: PlayerId) {
    return projectGame(game.state, viewer).events.filter((event) => event.type === "revealed");
  }
  it("reveals every facedown card removed after losing control", () => {
    const game = arrange();
    const first = hide(game, "p1", "ogn-083-298", "battlefield:0");
    const second = hide(game, "p1", "ogn-057-298", "battlefield:0");
    expect(revealed(game, "p2")).toEqual([]);
    play(game, "ogn-104-298", [[game.id("p1", "ogn-049-298")]]);
    game.settle({ triggerOrder: "listed" });
    for (const viewer of ["p2", undefined] as const) {
      expect(revealed(game, viewer)).toEqual([
        expect.objectContaining({ card: first, cardId: "ogn-083-298", player: "p1" }),
        expect.objectContaining({ card: second, cardId: "ogn-057-298", player: "p1" }),
      ]);
    }
    expect([first, second].map((id) => game.card(id).zone)).toEqual(["trash", "trash"]);
  });
  it("reveals a hidden card exactly once when it is played, leaving other hidden identities private", () => {
    const game = arrange();
    const card = hide(game, "p1", "ogn-083-298", "battlefield:0");
    hide(game, "p1", "ogn-057-298", "battlefield:0");
    const before = game.state;
    game.playerOne.expectFailure({ type: "play", card });
    expect(game.state).toEqual(before);
    game.playerOne.endTurn();
    game.settle({ triggerOrder: "listed" });
    game.playerTwo.endTurn();
    game.settle({ triggerOrder: "listed" });
    expect(revealed(game)).toEqual([]);
    game.playerOne.play(card);
    expect(revealed(game)).toEqual([expect.objectContaining({ card, cardId: "ogn-083-298" })]);
    game.settle({ triggerOrder: "listed" });
    expect(revealed(game)).toHaveLength(1);
    expect(JSON.stringify(projectGame(game.state, "p2"))).not.toContain("ogn-057-298");
  });
  it.each(["concede", "score"])(
    "reveals both players' remaining facedown cards on %s victory",
    (ending) => {
      const game = arrange(ending === "score" ? 7 : 0);
      const first = hide(game, "p1", "ogn-083-298", "battlefield:0");
      game.playerOne.endTurn();
      game.settle({ triggerOrder: "listed" });
      const second = hide(game, "p2", "ogn-053-298", "battlefield:1");
      expect(revealed(game)).toEqual([]);
      expect(projectGame(game.state).hidden.every((card) => !("cardId" in card))).toBe(true);
      expect(
        projectGame(game.state, "p1").hidden.find((card) => card.controller === "p2"),
      ).not.toHaveProperty("cardId");
      expect(
        projectGame(game.state, "p2").hidden.find((card) => card.controller === "p1"),
      ).not.toHaveProperty("cardId");
      if (ending === "concede") game.playerTwo.concede();
      else {
        game.playerTwo.endTurn();
        game.settle({ triggerOrder: "listed" });
      }
      expect(game.state.winner).toBe("p1");
      for (const viewer of ["p1", "p2", undefined] as const) {
        expect(projectGame(game.state, viewer).hidden).toEqual([
          expect.objectContaining({ id: first, cardId: "ogn-083-298" }),
          expect.objectContaining({ id: second, cardId: "ogn-053-298" }),
        ]);
        expect(revealed(game, viewer)).toEqual([
          expect.objectContaining({ card: first, cardId: "ogn-083-298", player: "p1" }),
          expect.objectContaining({ card: second, cardId: "ogn-053-298", player: "p2" }),
        ]);
      }
      expect([first, second].map((id) => game.card(id).zone)).toEqual(["hidden", "hidden"]);
      const saved = JSON.parse(JSON.stringify(game.state));
      const rejected = applyAction(saved, "p2", { type: "concede" });
      expect(rejected.ok).toBe(false);
      expect(rejected.state).toEqual(saved);
    },
  );
});
