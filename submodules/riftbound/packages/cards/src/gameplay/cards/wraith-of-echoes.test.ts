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

describe("Wraith of Echoes and first-death batches", () => {
  const wraith = "ogn-118-298",
    vengeance = "ogn-229-298",
    fox = "ogn-256-298";
  function batch(copies = 1, viktor = false) {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: [fox, vengeance],
          board: [
            ...resources(),
            ...Array.from({ length: copies }, () => ({ cardId: wraith })),
            ...(viktor ? [{ cardId: "ogn-246-298" }] : []),
            { cardId: "ogn-010-298", location: "battlefield:0" },
            { cardId: "ogn-044-298", location: "battlefield:0" },
            { cardId: "ogn-219-298" },
          ],
        },
      },
      fields,
    );
    const units = [game.id("p1", "ogn-010-298"), game.id("p1", "ogn-044-298")];
    play(game, fox, [units]);
    game.settle({ triggerOrder: "listed" });
    return { game, units };
  }
  it("draws only for the first friendly unit death each turn", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: [vengeance, vengeance],
          board: [
            ...resources(),
            { cardId: wraith },
            { cardId: "ogn-219-298" },
            { cardId: "ogn-049-298" },
          ],
        },
      },
      fields,
    );
    play(game, vengeance, [[game.id("p1", "ogn-219-298", "board")]]);
    game.settle({ triggerOrder: "listed" });
    expect(game.playerOne.state.deck).toHaveLength(19);
    play(game, vengeance, [[game.id("p1", "ogn-049-298")]]);
    game.settle({ triggerOrder: "listed" });
    expect(game.playerOne.state.deck).toHaveLength(19);
    expect(game.playerOne.state.unitsDiedThisTurn).toBe(2);
  });
  it("chooses one simultaneous death and queues exactly one draw", () => {
    const { game, units } = batch();
    expect(game.state.prompt).toMatchObject({ type: "triggerSubject", player: "p1", cards: units });
    expect(game.playerOne.state.unitsDiedThisTurn).toBe(2);
    expect(game.playerOne.state.deck).toHaveLength(20);
    expect(game.state.triggers).toHaveLength(1);
    expect([...suggestedActions(game.state, "p1")]).toEqual(
      units.map((id) => ({ type: "chooseCards", cards: [id] })),
    );
    const before = game.state;
    for (const cards of [[], units, [game.id("p1", wraith)]])
      game.playerOne.expectFailure({ type: "chooseCards", cards });
    game.playerTwo.expectFailure({ type: "chooseCards", cards: [units[0]] });
    expect(game.state).toEqual(before);
    const action = { type: "chooseCards" as const, cards: [units[1]] };
    const restored = applyAction(JSON.parse(JSON.stringify(before)), "p1", action);
    game.act("p1", action);
    expect(restored).toEqual({ ok: true, state: game.state });
    expect(game.state.chain[0].subject?.id).toBe(units[1]);
    game.settle({ triggerOrder: "listed" });
    expect(game.playerOne.state.deck).toHaveLength(19);
    play(game, vengeance, [[game.id("p1", "ogn-219-298", "board")]]);
    game.settle({ triggerOrder: "listed" });
    expect(game.playerOne.state.deck).toHaveLength(19);
  });
  it("lets multiple Wraiths choose their instances independently after trigger ordering", () => {
    const { game, units } = batch(2);
    expect(game.state.prompt).toMatchObject({ type: "triggerSubject" }); // settle already answered ordering.
    game.playerOne.chooseCards([units[0]]);
    expect(game.state.prompt).toMatchObject({ type: "triggerSubject" });
    game.playerOne.chooseCards([units[1]]);
    expect(game.state.chain.map((item) => item.subject?.id)).toEqual(units);
    game.settle({ triggerOrder: "listed" });
    expect(game.playerOne.state.deck).toHaveLength(18);
  });
  it("does not collapse ordinary per-unit death observers into a single trigger", () => {
    const { game, units } = batch(1, true);
    game.playerOne.chooseCards([units[0]]);
    game.settle({ triggerOrder: "listed" });
    expect(game.ids("p1", "ogn-271-298", "board")).toHaveLength(2);
    expect(game.playerOne.state.deck).toHaveLength(19);
  });
  it("counts deaths before Wraith enters instead of resetting its first-death condition", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: [vengeance, wraith, vengeance],
          board: [...resources(), { cardId: "ogn-219-298" }, { cardId: "ogn-049-298" }],
        },
      },
      fields,
    );
    play(game, vengeance, [[game.id("p1", "ogn-219-298", "board")]]);
    game.settle({ triggerOrder: "listed" });
    play(game, wraith);
    game.settle({ triggerOrder: "listed" });
    play(game, vengeance, [[game.id("p1", "ogn-049-298")]]);
    game.settle({ triggerOrder: "listed" });
    expect(game.playerOne.state.deck).toHaveLength(20);
  });
  it("returning and replaying Wraith does not reset the turn's death history", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: [vengeance, "ogn-104-298", vengeance],
          board: [
            ...resources(),
            { cardId: wraith },
            { cardId: "ogn-219-298" },
            { cardId: "ogn-049-298" },
          ],
        },
      },
      fields,
    );
    const id = game.id("p1", wraith);
    play(game, vengeance, [[game.id("p1", "ogn-219-298", "board")]]);
    game.settle({ triggerOrder: "listed" });
    play(game, "ogn-104-298", [[id]]);
    game.settle({ triggerOrder: "listed" });
    play(game, wraith);
    game.settle({ triggerOrder: "listed" });
    play(game, vengeance, [[game.id("p1", "ogn-049-298")]]);
    game.settle({ triggerOrder: "listed" });
    expect(game.playerOne.state.deck).toHaveLength(19);
  });
  it.each(["alone", "batch"])("does not trigger when Wraith dies %s", (mode) => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: [vengeance, "ogn-123-298"],
          board: [
            ...resources(),
            { cardId: wraith, location: "battlefield:0" },
            { cardId: "ogn-219-298", location: "battlefield:0" },
          ],
        },
      },
      fields,
    );
    if (mode === "alone") play(game, vengeance, [[game.id("p1", wraith)]]);
    else play(game, "ogn-123-298");
    game.settle({ triggerOrder: "listed" });
    expect(game.playerOne.state.deck).toHaveLength(20);
    expect(game.card(game.id("p1", wraith, "trash")).zone).toBe("trash");
  });
  it("an already-triggered draw survives Wraith leaving before it resolves", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: [vengeance, "ogn-104-298"],
          board: [...resources(), { cardId: wraith }, { cardId: "ogn-219-298" }],
        },
      },
      fields,
    );
    play(game, vengeance, [[game.id("p1", "ogn-219-298", "board")]]);
    game.pass();
    game.pass();
    expect(game.state.chain[0].source.cardId).toBe(wraith);
    play(game, "ogn-104-298", [[game.id("p1", wraith)]]);
    game.settle({ triggerOrder: "listed" });
    expect(game.playerOne.state.deck).toHaveLength(19);
    expect(game.id("p1", wraith, "hand")).toBeTruthy();
  });
  it("resets both players' history at the next turn, including an opponent's turn", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: [vengeance],
          board: [
            ...resources(),
            { cardId: wraith },
            { cardId: "ogn-219-298" },
            { cardId: "ogn-049-298" },
          ],
        },
        p2: { hand: [vengeance], board: resources() },
      },
      fields,
    );
    play(game, vengeance, [[game.id("p1", "ogn-219-298", "board")]]);
    game.settle({ triggerOrder: "listed" });
    game.playerOne.endTurn();
    game.settle({ triggerOrder: "listed" });
    expect(game.playerOne.state.unitsDiedThisTurn).toBe(0);
    play(game, vengeance, [[game.id("p1", "ogn-049-298")]], "p2");
    game.settle({ triggerOrder: "listed" });
    expect(game.playerOne.state.deck).toHaveLength(18);
  });
  it("tracks each controller independently when both players lose units in one batch", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["ogn-123-298"],
          board: [
            ...resources(),
            { cardId: wraith },
            { cardId: "ogn-219-298", location: "battlefield:0" },
          ],
        },
        p2: { board: [{ cardId: wraith }, { cardId: "ogn-049-298", location: "battlefield:1" }] },
      },
      fields,
    );
    play(game, "ogn-123-298");
    game.settle({ triggerOrder: "listed" });
    expect(game.playerOne.state.deck).toHaveLength(19);
    expect(game.playerTwo.state.deck).toHaveLength(19);
    expect(game.playerOne.state.unitsDiedThisTurn).toBe(1);
    expect(game.playerTwo.state.unitsDiedThisTurn).toBe(1);
  });
  it("counts tokens and borrowed units for their controller rather than their owner", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: [fox],
          board: [
            ...resources(),
            { cardId: wraith, owner: "p2" },
            { cardId: "ogn-271-298", location: "battlefield:0" },
            { cardId: "ogn-010-298", owner: "p2", location: "battlefield:0" },
          ],
        },
        p2: { board: [{ cardId: wraith }] },
      },
      fields,
    );
    const ids = [game.id("p1", "ogn-271-298"), game.id("p1", "ogn-010-298")];
    play(game, fox, [ids]);
    game.settle({ triggerOrder: "listed" });
    expect(game.state.prompt).toMatchObject({ type: "triggerSubject", player: "p1", cards: ids });
    game.playerOne.chooseCards([ids[0]]);
    game.settle({ triggerOrder: "listed" });
    expect(game.playerOne.state.deck).toHaveLength(19);
    expect(game.playerTwo.state.deck).toHaveLength(20);
    expect(game.playerOne.state.unitsDiedThisTurn).toBe(2);
    expect(game.playerTwo.state.unitsDiedThisTurn ?? 0).toBe(0);
  });
  it.each(["gear", "return", "replacement"])("does not count %s as a unit death", (mode) => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: [vengeance, vengeance, "ogn-104-298", "ogs-020-024"],
          board: [
            ...resources(),
            { cardId: wraith },
            { cardId: "ogn-212-298" },
            { cardId: "ogn-219-298" },
            { cardId: "ogn-049-298" },
          ],
        },
      },
      fields,
    );
    const unit = game.id("p1", "ogn-219-298", "board");
    if (mode === "gear") {
      const forge = game.id("p1", "ogn-212-298");
      game.playerOne.activate(forge, 0, { targets: [[]], costs: [[forge]] });
    } else if (mode === "return") play(game, "ogn-104-298", [[unit]]);
    else {
      play(game, "ogs-020-024", [[unit]]);
      game.settle({ triggerOrder: "listed" });
      play(game, vengeance, [[unit]]);
    }
    game.settle({ triggerOrder: "listed" });
    expect(game.playerOne.state.unitsDiedThisTurn ?? 0).toBe(0);
    expect(game.playerOne.state.deck).toHaveLength(20);
    play(game, vengeance, [[game.id("p1", "ogn-049-298")]]);
    game.settle({ triggerOrder: "listed" });
    expect(game.playerOne.state.deck).toHaveLength(19);
  });
  it("recognizes a death paid as a card cost", () => {
    const game = new RiftboundTestEngine(
      { p1: { board: [{ cardId: wraith }, { cardId: "ogn-113-298" }, { cardId: "ogn-219-298" }] } },
      fields,
    );
    game.playerOne.activate(game.id("p1", "ogn-113-298"), 0, {
      costs: [[game.id("p1", "ogn-219-298")]],
    });
    expect(game.playerOne.state.unitsDiedThisTurn).toBe(1);
    game.settle({ triggerOrder: "listed" });
    expect(game.playerOne.state.deck).toHaveLength(19);
  });
});
