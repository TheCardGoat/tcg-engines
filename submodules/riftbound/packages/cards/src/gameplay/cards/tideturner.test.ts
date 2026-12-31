import { describe, expect, it } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import type { Domain } from "@tcg/riftbound-types";
import {
  RiftboundTestEngine,
  applyAction,
  suggestedActions,
} from "../../../../engine/src/index.ts";
import type { PlayerId } from "../../../../engine/src/index.ts";
const fields = ["ogn-280-298", "ogn-297-298"];
const runeIds: Record<Domain, string> = {
  fury: "ogn-007-298",
  calm: "ogn-042-298",
  mind: "ogn-089-298",
  body: "ogn-126-298",
  chaos: "ogn-166-298",
  order: "ogn-214-298",
};
const resources = () =>
  Object.values(runeIds).flatMap((cardId) => Array.from({ length: 12 }, () => ({ cardId })));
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

describe("Tideturner location exchanges", () => {
  const tideId = "ogn-199-298";
  function basic(extraHand: string[] = []) {
    return new RiftboundTestEngine(
      {
        p1: {
          hand: [tideId, ...extraHand],
          board: [
            ...resources(),
            { cardId: "ogn-049-298", location: "battlefield:0", ready: false, damage: 2, buff: 1 },
            { cardId: "ogn-219-298" },
            { cardId: "ogn-081-298" },
          ],
        },
        p2: { board: [{ cardId: "ogn-088-298", location: "battlefield:1" }] },
      },
      fields,
    );
  }
  function choose(game: RiftboundTestEngine, target: string) {
    game.playerOne.chooseTargets([[target]]);
  }
  it("exchanges current locations without a standard-move cost or changing statuses and versions", () => {
    const game = basic(),
      ally = game.id("p1", "ogn-049-298");
    play(game, tideId);
    const tide = game.id("p1", tideId),
      before = game.state;
    expect(before.prompt).toMatchObject({ type: "targets", player: "p1", candidates: [[ally]] });
    choose(game, ally);
    game.settle({ triggerOrder: "listed" });
    expect(game.card(tide)).toMatchObject({
      location: "battlefield:0",
      ready: false,
      version: before.cards[tide].version,
      movesThisTurn: 1,
    });
    expect(game.card(ally)).toMatchObject({
      location: "p1:base",
      ready: false,
      damage: 2,
      buff: 1,
      version: before.cards[ally].version,
      movesThisTurn: 1,
    });
    expect(game.state.events.filter((e) => e.type === "moved")).toEqual([
      expect.objectContaining({ card: tide, origin: "p1:base", location: "battlefield:0" }),
      expect.objectContaining({ card: ally, origin: "battlefield:0", location: "p1:base" }),
    ]);
  });
  it("exchanges an opponent-owned unit under your control and excludes your unit under opposing control", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: [tideId],
          board: [
            ...resources(),
            { cardId: "ogn-049-298", owner: "p2", location: "battlefield:0" },
          ],
        },
        p2: { board: [{ cardId: "ogn-088-298", owner: "p1", location: "battlefield:1" }] },
      },
      fields,
    );
    const borrowed = game.id("p1", "ogn-049-298");
    const lent = game.id("p2", "ogn-088-298");
    play(game, tideId);
    expect(game.state.prompt).toMatchObject({ type: "targets", candidates: [[borrowed]] });
    game.playerOne.expectFailure({ type: "chooseTargets", targets: [[lent]] });
    choose(game, borrowed);
    game.settle({ triggerOrder: "listed" });
    expect(game.card(borrowed)).toMatchObject({
      owner: "p2",
      controller: "p1",
      location: "p1:base",
    });
    expect(game.card(lent)).toMatchObject({
      owner: "p1",
      controller: "p2",
      location: "battlefield:1",
    });
    expect(game.card(game.id("p1", tideId))).toMatchObject({ location: "battlefield:0" });
  });
  it("rejects self, same-location, enemy, and non-unit targets atomically", () => {
    const game = basic();
    play(game, tideId);
    const before = game.state;
    for (const target of [
      game.id("p1", tideId),
      game.id("p1", "ogn-219-298"),
      game.id("p2", "ogn-088-298"),
      game.id("p1", "ogn-081-298"),
    ]) {
      game.playerOne.expectFailure({ type: "chooseTargets", targets: [[target]] });
      expect(game.state).toEqual(before);
    }
    game.playerOne.chooseTargets([], { payCost: false });
    expect(game.state.prompt).toBeUndefined();
    expect(game.state.chain).toHaveLength(0);
    expect(game.card(game.id("p1", tideId)).location).toBe("p1:base");
  });
  it("can decline when no unit exists at another location", () => {
    const game = new RiftboundTestEngine({ p1: { hand: [tideId], board: resources() } }, fields);
    play(game, tideId);
    if (game.state.prompt?.type === "targets") game.playerOne.chooseTargets([], { payCost: false });
    expect(game.state.chain).toHaveLength(0);
    expect(game.card(game.id("p1", tideId)).zone).toBe("board");
  });
  it.each(["source", "target"])(
    "does nothing after the %s is returned before resolution",
    (removed) => {
      const game = basic(["ogn-104-298"]);
      play(game, tideId);
      const tide = game.id("p1", tideId),
        ally = game.id("p1", "ogn-049-298");
      choose(game, ally);
      play(game, "ogn-104-298", [[removed === "source" ? tide : ally]]);
      game.settle({ triggerOrder: "listed" });
      expect(game.card(removed === "source" ? tide : ally).zone).toBe("hand");
      expect(game.card(removed === "source" ? ally : tide).location).toBe(
        removed === "source" ? "battlefield:0" : "p1:base",
      );
      expect(game.state.events.filter((e) => e.type === "moved")).toHaveLength(0);
    },
  );
  it("revalidates the other-location restriction if its target moves to the source location", () => {
    const game = basic(["ogs-011-024"]);
    play(game, tideId);
    const ally = game.id("p1", "ogn-049-298"),
      tide = game.id("p1", tideId);
    choose(game, ally);
    play(game, "ogs-011-024", [[ally]]);
    game.settle({ triggerOrder: "listed" });
    expect(game.card(ally).location).toBe("p1:base");
    expect(game.card(tide).location).toBe("p1:base");
    expect(game.state.events.filter((e) => e.type === "moved")).toHaveLength(1);
  });
  it("uses the source's new origin if it moves to a third location in response", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: [tideId, "ogs-011-024"],
          board: [
            ...resources(),
            { cardId: "ogn-219-298", location: "battlefield:0" },
            { cardId: "ogn-049-298", location: "battlefield:1" },
          ],
        },
      },
      fields,
    );
    fund(game, tideId);
    const tide = game.id("p1", tideId, "hand"),
      ally = game.id("p1", "ogn-049-298");
    game.playerOne.play(tide, { location: "battlefield:0" });
    choose(game, ally);
    play(game, "ogs-011-024", [[tide]]);
    game.settle({ triggerOrder: "listed" });
    expect(game.card(tide).location).toBe("battlefield:1");
    expect(game.card(ally).location).toBe("p1:base");
    expect(game.state.events.filter((e) => e.type === "moved").slice(-2)).toEqual([
      expect.objectContaining({ card: tide, origin: "p1:base", location: "battlefield:1" }),
      expect.objectContaining({ card: ally, origin: "battlefield:1", location: "p1:base" }),
    ]);
  });
  it.each(["source", "target"])(
    "Vilemaw's Lair negates the %s's forced move to base",
    (blocked) => {
      const game = new RiftboundTestEngine(
        {
          p1: {
            hand: [tideId],
            board: [
              ...resources(),
              { cardId: "ogn-049-298", location: "battlefield:0" },
              { cardId: "ogn-219-298" },
            ],
          },
        },
        ["ogn-295-298", fields[1]],
      );
      fund(game, tideId);
      const tide = game.id("p1", tideId, "hand"),
        ally = game.id("p1", blocked === "source" ? "ogn-219-298" : "ogn-049-298");
      game.playerOne.play(tide, { location: blocked === "source" ? "battlefield:0" : "p1:base" });
      choose(game, ally);
      game.settle({ triggerOrder: "listed" });
      expect(game.card(tide).location).toBe("battlefield:0");
      expect(game.card(ally).location).toBe("battlefield:0");
      expect(game.state.events.filter((e) => e.type === "recalled")).toEqual([]);
      expect(game.state.events.filter((e) => e.type === "moved")).toEqual([
        expect.objectContaining({
          card: blocked === "source" ? ally : tide,
          origin: "p1:base",
          location: "battlefield:0",
        }),
      ]);
    },
  );
  it("applies departure triggers to the right unit after the exchange", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: [tideId],
          board: [...resources(), { cardId: "ogn-219-298", location: "battlefield:0" }],
        },
      },
      ["ogn-277-298", fields[1]],
    );
    const ally = game.id("p1", "ogn-219-298");
    play(game, tideId);
    const tide = game.id("p1", tideId);
    choose(game, ally);
    game.settle({ triggerOrder: "listed" });
    expect(game.might(ally)).toBe(5);
    expect(game.card(tide).modifiers).toHaveLength(0);
    expect(game.state.events.filter((e) => e.type === "moved")).toHaveLength(2);
  });
  it("plays from Hidden and chooses a friendly unit at another battlefield", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: [tideId],
          board: [
            ...resources(),
            { cardId: "ogn-049-298", location: "battlefield:0" },
            { cardId: "ogn-219-298", location: "battlefield:1" },
          ],
        },
      },
      fields,
    );
    const tide = game.id("p1", tideId, "hand"),
      ally = game.id("p1", "ogn-219-298");
    game.playerOne.power(runeIds.chaos, 1);
    game.playerOne.hide(tide, "battlefield:0");
    game.playerOne.endTurn();
    game.settle({ triggerOrder: "listed" });
    game.playerTwo.endTurn();
    game.settle({ triggerOrder: "listed" });
    game.playerOne.play(tide);
    expect(game.state.prompt).toMatchObject({ type: "targets", candidates: [[ally]] });
    expect([...suggestedActions(game.state, "p1")]).toContainEqual(
      expect.objectContaining({ type: "chooseTargets", targets: [[ally]] }),
    );
    const before = game.state;
    const action = { type: "chooseTargets" as const, targets: [[ally]] };
    const restored = applyAction(JSON.parse(JSON.stringify(before)), "p1", action);
    game.act("p1", action);
    expect(restored).toEqual({ ok: true, state: game.state });
    game.settle({ triggerOrder: "listed" });
    expect(game.card(tide).location).toBe("battlefield:1");
    expect(game.card(ally).location).toBe("battlefield:0");
    expect(game.card(ally).ready).toBe(true);
  });
  it("reproduces the Core Rules Hidden Blade response example", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: [tideId],
          board: [
            ...resources(),
            { cardId: "ogn-219-298" },
            { cardId: "ogn-049-298", location: "battlefield:1" },
          ],
        },
        p2: {
          hand: ["ogn-213-298"],
          board: [...resources(), { cardId: "ogn-088-298", location: "battlefield:0" }],
        },
      },
      fields,
    );
    const tide = game.id("p1", tideId, "hand"),
      blade = game.id("p2", "ogn-213-298", "hand"),
      target = game.id("p1", "ogn-219-298", "board");
    game.playerOne.power(runeIds.chaos, 1);
    game.playerOne.hide(tide, "battlefield:1");
    game.playerOne.endTurn();
    game.settle({ triggerOrder: "listed" });
    game.playerTwo.power(runeIds.order, 1);
    game.playerTwo.hide(blade, "battlefield:0");
    game.playerTwo.endTurn();
    game.settle({ triggerOrder: "listed" });
    game.playerOne.move([target], "battlefield:0");
    game.pass();
    game.playerTwo.play(blade, { targets: [[target]] });
    game.pass();
    game.playerOne.play(tide);
    choose(game, target);
    game.settle({ triggerOrder: "listed" });
    expect(game.card(target)).toMatchObject({ zone: "board", location: "battlefield:1" });
    expect(game.card(tide)).toMatchObject({ zone: "board", location: "battlefield:0" });
    expect(game.card(blade).zone).toBe("trash");
    expect(game.playerOne.state.hand).toHaveLength(1); // Normal draw only; Hidden Blade's dependent draw is ignored.
    expect(game.state.events.some((e) => e.type === "killed" && e.card === target)).toBe(false);
  });
});
