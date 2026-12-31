import { testRunes as runeIds, runeBoard } from "./test-fixtures.ts";
import { describe, expect, it } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import { RiftboundTestEngine, applyAction, suggestedActions } from "./index.ts";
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

describe("Activated conquer effects and Rocket recovery", () => {
  const arena = "ogn-286-298",
    rocketId = "ogn-252-298";
  function beginHold(game: RiftboundTestEngine) {
    game.playerOne.endTurn();
    game.settle({ triggerOrder: "listed" });
    game.playerTwo.endTurn();
  }
  function conquer(
    game: RiftboundTestEngine,
    unit: string,
    destination: "battlefield:0" | "battlefield:1" = "battlefield:0",
  ) {
    game.playerOne.move([unit], destination);
    for (
      let i = 0;
      i < 20 && !game.state.prompt && (game.state.showdown || game.state.chain.length);
      i++
    )
      game.pass();
  }
  // Unleashed FAQ: activating a conquer effect still checks its additional condition.
  it("Arena does not trigger Yone's previously-uncontrolled condition when held", () => {
    const yone = "sfd-116-221";
    const game = new RiftboundTestEngine(
      {
        p1: {
          board: [
            { cardId: yone, location: "battlefield:0" },
            { cardId: "ogn-039-298", location: "battlefield:0" },
          ],
        },
        p2: { board: [{ cardId: "ogn-088-298" }] },
      },
      [arena, fields[1]],
    );
    const enemy = game.id("p2", "ogn-088-298");
    beginHold(game);
    expect(game.state.chain).toHaveLength(1);
    game.settle({ triggerOrder: "listed" });
    expect(game.state.cards[enemy].damage).toBe(0);
    expect(game.state.prompt).toBeUndefined();
    expect(game.state.players.p1.hand).toHaveLength(2);
    expect(game.state.players.p1.points).toBe(1);
    expect(game.state.events.filter((e) => e.type === "conquer")).toEqual([]);
  });
  it("Arena activates only units there, without a new conquer event or global conquer observers", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          legend: "ogs-023-024",
          trash: [rocketId],
          board: [
            { cardId: "ogn-039-298", location: "battlefield:0" },
            { cardId: "ogn-164-298", location: "battlefield:0" },
            { cardId: "ogn-219-298", location: "battlefield:0" },
            { cardId: "ogn-219-298", location: "battlefield:0" },
            { cardId: "ogn-039-298" },
            { cardId: "ogn-039-298", location: "battlefield:1" },
          ],
        },
      },
      [arena, fields[1]],
    );
    beginHold(game);
    expect(game.state.chain).toHaveLength(1);
    expect(game.state.chain[0].source.cardId).toBe(arena);
    game.settle({ triggerOrder: "listed" });
    expect(game.card(game.id("p1", "ogn-164-298")).buff).toBe(1);
    expect(game.playerOne.state.hand).toHaveLength(2); // One conquer effect and the normal draw step.
    expect(game.playerOne.state.points).toBe(2); // One hold at each battlefield.
    expect(game.state.events.filter((e) => e.type === "conquer")).toHaveLength(0);
    expect(game.card(game.id("p1", rocketId, "trash")).zone).toBe("trash");
    expect(game.state.prompt).toBeUndefined();
  });
  it("Arena uses units still present when its hold trigger resolves", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["ogn-104-298"],
          board: [...runeBoard(12), { cardId: "ogn-039-298", location: "battlefield:0" }],
        },
      },
      [arena, fields[1]],
    );
    const unit = game.id("p1", "ogn-039-298");
    beginHold(game);
    if (game.state.priority !== "p1") game.pass();
    play(game, "ogn-104-298", [[unit]]);
    game.settle({ triggerOrder: "listed" });
    expect(game.card(unit).zone).toBe("hand");
    expect(game.playerOne.state.hand).toHaveLength(2); // Returned unit plus normal draw, no conquer draw.
    expect(game.state.events.filter((e) => e.type === "draw" && e.player === "p1")).toHaveLength(1);
  });
  it("an activated conquer draw still resolves if its unit leaves afterward", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["ogn-104-298"],
          board: [...runeBoard(12), { cardId: "ogn-039-298", location: "battlefield:0" }],
        },
      },
      [arena, fields[1]],
    );
    const unit = game.id("p1", "ogn-039-298");
    beginHold(game);
    game.pass();
    game.pass();
    expect(game.state.chain[0].source.id).toBe(unit);
    if (game.state.priority !== "p1") game.pass();
    play(game, "ogn-104-298", [[unit]]);
    game.settle({ triggerOrder: "listed" });
    expect(game.playerOne.state.hand).toHaveLength(3);
    expect(game.state.events.filter((e) => e.type === "draw" && e.player === "p1")).toHaveLength(2);
  });
  it.each([false, true])(
    "Arena preserves Vayne's optional cost and owner return (pay: %s)",
    (pay) => {
      const game = new RiftboundTestEngine(
        {
          p1: {
            board: [
              ...runeBoard(12),
              { cardId: "ogn-035-298", location: "battlefield:0", owner: "p2" },
            ],
          },
        },
        [arena, fields[1]],
      );
      const unit = game.id("p1", "ogn-035-298");
      beginHold(game);
      game.settle({ triggerOrder: "listed" });
      expect(game.state.prompt).toMatchObject({
        type: "targets",
        player: "p1",
        trigger: { source: { id: unit } },
      });
      const before = game.state;
      game.playerOne.expectFailure({ type: "chooseTargets", targets: [] });
      expect(game.state).toEqual(before);
      if (pay) game.playerOne.energy(1);
      game.playerOne.chooseTargets([], { payCost: pay });
      game.settle({ triggerOrder: "listed" });
      expect(game.card(unit).zone).toBe(pay ? "hand" : "board");
      expect(game.playerTwo.state.hand.includes(unit)).toBe(pay);
    },
  );
  it("Arena preserves Qiyana's resolution-time mode choice and serialized continuation", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          board: [{ cardId: "ogn-155-298", location: "battlefield:0" }],
          runeDeck: [runeIds.body],
        },
      },
      [arena, fields[1]],
    );
    beginHold(game);
    game.settle({ triggerOrder: "listed" });
    expect(game.state.prompt).toMatchObject({ type: "choice", player: "p1" });
    const action = { type: "chooseOption" as const, option: 1 };
    const result = applyAction(JSON.parse(JSON.stringify(game.state)), "p1", action);
    game.act("p1", action);
    expect(result.state).toEqual(game.state);
    game.settle({ triggerOrder: "listed" });
    expect(game.card(game.id("p1", runeIds.body))).toMatchObject({
      zone: "board",
      ready: false,
    });
    expect(game.playerOne.state.hand).toHaveLength(1);
  });
  it("Rocket deals five to a base unit and then recovers only after a real conquer", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: [rocketId, "ogn-219-298"],
          board: [...runeBoard(12), { cardId: "ogn-049-298" }],
        },
        p2: { board: [{ cardId: "ogn-088-298" }] },
      },
      fields,
    );
    const rocket = game.id("p1", rocketId, "hand"),
      enemy = game.id("p2", "ogn-088-298");
    play(game, rocketId, [[enemy]]);
    game.settle({ triggerOrder: "listed" });
    expect(game.card(enemy).damage).toBe(5);
    expect(game.card(rocket).zone).toBe("trash");
    const discard = game.id("p1", "ogn-219-298", "hand");
    conquer(game, game.id("p1", "ogn-049-298"));
    expect(game.state.prompt).toMatchObject({
      type: "targets",
      trigger: { source: { id: rocket } },
    });
    const action = { type: "chooseTargets" as const, targets: [], costs: [[discard]] };
    expect([...suggestedActions(game.state, "p1")]).toContainEqual(expect.objectContaining(action));
    game.act("p1", action);
    expect(game.card(discard).zone).toBe("trash");
    expect(game.card(rocket).zone).toBe("trash");
    game.settle({ triggerOrder: "listed" });
    expect(game.card(rocket).zone).toBe("hand");
  });
  it("Rocket's trash trigger can be declined and rejects unpaid or illegal discards atomically", () => {
    const game = new RiftboundTestEngine(
      { p1: { trash: [rocketId], hand: ["ogn-219-298"], board: [{ cardId: "ogn-049-298" }] } },
      fields,
    );
    const rocket = game.id("p1", rocketId, "trash");
    conquer(game, game.id("p1", "ogn-049-298"));
    const before = game.state;
    for (const costs of [[], [[rocket]], [[game.id("p1", "ogn-049-298")]]]) {
      game.playerOne.expectFailure({ type: "chooseTargets", targets: [], costs });
      expect(game.state).toEqual(before);
    }
    game.playerOne.chooseTargets([], { payCost: false });
    game.settle({ triggerOrder: "listed" });
    expect(game.card(rocket).zone).toBe("trash");
    expect(game.playerOne.state.hand).toHaveLength(1);
  });
  it("a Rocket discarded to recover another Rocket does not retroactively trigger", () => {
    const game = new RiftboundTestEngine(
      { p1: { trash: [rocketId], hand: [rocketId], board: [{ cardId: "ogn-049-298" }] } },
      fields,
    );
    const first = game.id("p1", rocketId, "trash"),
      second = game.id("p1", rocketId, "hand");
    conquer(game, game.id("p1", "ogn-049-298"));
    game.playerOne.chooseTargets([], { costs: [[second]] });
    game.settle({ triggerOrder: "listed" });
    expect(game.card(first).zone).toBe("hand");
    expect(game.card(second).zone).toBe("trash");
    expect(game.state.prompt).toBeUndefined();
  });
  it("only the conquering player's Rocket triggers, and only from trash", () => {
    const game = new RiftboundTestEngine(
      { p1: { hand: [rocketId], board: [{ cardId: "ogn-049-298" }] }, p2: { trash: [rocketId] } },
      fields,
    );
    conquer(game, game.id("p1", "ogn-049-298"));
    game.settle({ triggerOrder: "listed" });
    expect(game.state.prompt).toBeUndefined();
    expect(game.state.chain).toHaveLength(0);
    expect(game.playerOne.state.hand).toHaveLength(1);
    expect(game.playerTwo.state.trash).toHaveLength(1);
  });
  it("discarding Flame Chompers for Rocket creates a separate optional discard trigger", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          trash: [rocketId],
          hand: ["ogn-006-298"],
          board: [...runeBoard(12), { cardId: "ogn-049-298" }],
        },
      },
      fields,
    );
    const rocket = game.id("p1", rocketId, "trash"),
      chompers = game.id("p1", "ogn-006-298", "hand");
    conquer(game, game.id("p1", "ogn-049-298"));
    game.playerOne.chooseTargets([], { costs: [[chompers]] });
    expect(game.state.prompt).toMatchObject({
      type: "targets",
      trigger: { source: { id: chompers } },
    });
    game.playerOne.chooseTargets([], { payCost: false });
    game.settle({ triggerOrder: "listed" });
    expect(game.card(rocket).zone).toBe("hand");
    expect(game.card(chompers).zone).toBe("trash");
  });
});
