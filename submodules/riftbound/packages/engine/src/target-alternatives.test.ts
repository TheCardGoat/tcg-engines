import { testRunes as runeIds, runeBoard } from "./test-fixtures.ts";
import { describe, expect, it } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import { RiftboundTestEngine, projectGame, applyAction, suggestedActions } from "./index.ts";
import { keyword } from "./queries.ts";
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

describe("Alternative target filters", () => {
  const packId = "ogn-181-298";
  const fadingId = "ogn-180-298";
  function activate(game: RiftboundTestEngine, target: string) {
    game.playerOne.activate(game.id("p1", packId), 0, { targets: [[target]] });
  }
  it.each(["ogn-219-298", "ogn-274-298", "ogn-181-298"])(
    "Pack returns another friendly %s, removing tokens",
    (cardId) => {
      const game = new RiftboundTestEngine(
        { p1: { board: [{ cardId: packId }, { cardId }] } },
        fields,
      );
      const target = game.ids("p1", cardId, "board").at(-1)!;
      activate(game, target);
      expect(game.card(game.id("p1", packId)).ready).toBe(false);
      game.settle({ triggerOrder: "listed" });
      expect(game.card(target).zone).toBe(cardId === "ogn-274-298" ? "removed" : "hand");
    },
  );
  it("Pack sends a borrowed unit to its owner's hand", () => {
    const game = new RiftboundTestEngine(
      { p1: { board: [{ cardId: packId }, { cardId: "ogn-219-298", owner: "p2" }] } },
      fields,
    );
    const target = game.id("p1", "ogn-219-298");
    activate(game, target);
    game.settle({ triggerOrder: "listed" });
    expect(game.playerTwo.state.hand).toContain(target);
    expect(game.card(target)).toMatchObject({ owner: "p2", controller: "p2", zone: "hand" });
  });
  it("Pack rejects itself, enemies, runes, legends, and cards outside the board or facedown zone", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          legend: "ogn-263-298",
          champion: "ogn-197-298",
          hand: ["ogn-219-298"],
          trash: ["ogn-219-298", "ogn-083-298"],
          deck: ["ogn-083-298", "ogn-219-298"],
          board: [{ cardId: packId }, { cardId: runeIds.mind }],
        },
        p2: { board: [{ cardId: "ogn-219-298" }] },
      },
      fields,
    );
    const before = game.state;
    for (const target of [
      game.id("p1", packId),
      game.id("p1", runeIds.mind),
      game.id("p1", "ogn-263-298"),
      game.id("p1", "ogn-197-298"),
      game.id("p1", "ogn-219-298", "hand"),
      game.id("p1", "ogn-219-298", "trash"),
      game.id("p1", "ogn-083-298", "trash"),
      game.id("p1", "ogn-083-298", "deck"),
      game.id("p1", "ogn-219-298", "deck"),
      game.id("p2", "ogn-219-298"),
    ]) {
      game.playerOne.expectFailure({
        type: "activate",
        card: game.id("p1", packId),
        ability: 0,
        targets: [[target]],
      });
      expect(game.state).toEqual(before);
    }
  });
  it.each(["ogn-083-298", "ogn-197-298"])(
    "Pack keeps a facedown %s private until returning it, then reveals it and frees its slot",
    (cardId) => {
      const game = new RiftboundTestEngine(
        {
          p1: {
            hand: [cardId, "ogn-057-298"],
            board: [
              ...runeBoard(12),
              { cardId: packId },
              { cardId: "ogn-049-298", location: "battlefield:0" },
            ],
          },
        },
        fields,
      );
      const target = game.id("p1", cardId, "hand");
      game.playerOne.power(runeIds.mind, 2);
      game.playerOne.hide(target, "battlefield:0");
      expect([...suggestedActions(game.state, "p1")]).toContainEqual(
        expect.objectContaining({ type: "activate", targets: [[target]] }),
      );
      activate(game, target);
      for (const viewer of ["p2", undefined] as const) {
        const projection = projectGame(game.state, viewer);
        expect(projection.chain[0].targets[0].map((ref) => ref.id)).toEqual([target]);
        expect(game.state.events.filter((e) => e.type === "targeted").map((e) => e.card)).toEqual([
          target,
        ]);
        expect(JSON.stringify(projection)).not.toContain(cardId);
        expect(projection.hidden[0]).not.toHaveProperty("cardId");
      }
      const saved = JSON.parse(JSON.stringify(game.state));
      expect(applyAction(saved, game.state.priority, { type: "pass" })).toEqual(
        applyAction(game.state, game.state.priority, { type: "pass" }),
      );
      game.settle({ triggerOrder: "listed" });
      expect(game.card(target).zone).toBe("hand");
      for (const viewer of ["p2", undefined] as const) {
        const view = projectGame(game.state, viewer);
        expect(
          view.events.filter((event) => event.type === "revealed" && event.card === target),
        ).toEqual([expect.objectContaining({ card: target, cardId, player: "p1" })]);
        expect(view.players.p1.hand).toBeUndefined();
      }
      expect(projectGame(game.state, "p1").players.p1.hand).toEqual(
        expect.arrayContaining([expect.objectContaining({ id: target, cardId })]),
      );
      game.playerOne.hide(game.id("p1", "ogn-057-298", "hand"), "battlefield:0");
      expect(projectGame(game.state, "p2").hidden).toHaveLength(1);
    },
  );
  it.each(["friendly unit", "enemy unit", "friendly gear", "enemy gear"])(
    "Fading Memories grants permanent Temporary to a %s",
    (kind) => {
      const controller = kind.startsWith("friendly") ? "p1" : "p2";
      const cardId = kind.endsWith("gear") ? packId : "ogn-219-298";
      const targetBoard = {
        cardId,
        location: cardId === packId ? (`${controller}:base` as const) : ("battlefield:0" as const),
      };
      const game = new RiftboundTestEngine(
        {
          p1: {
            hand: [fadingId],
            board: [...runeBoard(12), ...(controller === "p1" ? [targetBoard] : [])],
          },
          p2: { board: controller === "p2" ? [targetBoard] : [] },
        },
        fields,
      );
      const target = game.id(controller, cardId);
      play(game, fadingId, [[target]]);
      game.settle({ triggerOrder: "listed" });
      expect(keyword(game.state, game.card(target), "temporary")).toBe(1);
      game.playerOne.endTurn();
      game.settle({ triggerOrder: "listed" });
      if (controller === "p1") {
        expect(game.card(target).zone).toBe("board");
        expect(keyword(game.state, game.card(target), "temporary")).toBe(1);
        game.playerTwo.endTurn();
        game.settle({ triggerOrder: "listed" });
      }
      expect(game.card(target).zone).toBe("trash");
      expect(game.asPlayer(controller).state.points).toBe(0);
    },
  );
  it("Fading Memories rejects base units, runes, legends, and facedown cards", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          legend: "ogn-263-298",
          hand: [fadingId, "ogn-197-298"],
          board: [
            ...runeBoard(12),
            { cardId: "ogn-219-298" },
            { cardId: "ogn-049-298", location: "battlefield:0" },
          ],
        },
      },
      fields,
    );
    const hidden = game.id("p1", "ogn-197-298", "hand");
    game.playerOne.power(runeIds.mind, 1);
    game.playerOne.hide(hidden, "battlefield:0");
    fund(game, fadingId);
    const before = game.state;
    for (const target of [
      hidden,
      game.id("p1", "ogn-219-298"),
      game.id("p1", runeIds.mind),
      game.id("p1", "ogn-263-298"),
    ]) {
      game.playerOne.expectFailure({
        type: "play",
        card: game.id("p1", fadingId),
        targets: [[target]],
      });
      expect(game.state).toEqual(before);
    }
  });
  it.each([true, false])(
    "Fading Memories revalidates battlefield status before resolution (move first: %s)",
    (moveFirst) => {
      const game = new RiftboundTestEngine(
        {
          p1: {
            hand: [fadingId, "ogs-011-024"],
            board: [...runeBoard(12), { cardId: "ogn-219-298", location: "battlefield:0" }],
          },
        },
        fields,
      );
      const target = game.id("p1", "ogn-219-298");
      play(game, fadingId, [[target]]);
      if (!moveFirst) game.settle({ triggerOrder: "listed" });
      if (game.state.priority !== "p1") game.pass();
      fund(game, "ogs-011-024");
      game.playerOne.play(game.id("p1", "ogs-011-024", "hand"), { targets: [[target]] });
      game.settle({ triggerOrder: "listed" });
      expect(game.card(target).location).toBe("p1:base");
      expect(keyword(game.state, game.card(target), "temporary")).toBe(moveFirst ? 0 : 1);
    },
  );
  it("returning and replaying a Temporary gear clears the grant", () => {
    const game = new RiftboundTestEngine(
      {
        p1: { hand: [fadingId], board: [...runeBoard(12), { cardId: packId }, { cardId: packId }] },
      },
      fields,
    );
    const target = game.ids("p1", packId, "board")[1];
    play(game, fadingId, [[target]]);
    game.settle({ triggerOrder: "listed" });
    activate(game, target);
    game.settle({ triggerOrder: "listed" });
    expect(keyword(game.state, game.card(target), "temporary")).toBe(0);
    play(game, packId);
    game.settle({ triggerOrder: "listed" });
    game.playerOne.endTurn();
    game.settle({ triggerOrder: "listed" });
    game.playerTwo.endTurn();
    game.settle({ triggerOrder: "listed" });
    expect(game.card(target).zone).toBe("board");
  });
});
