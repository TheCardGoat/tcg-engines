import { testRunes as runes, runeBoard } from "./test-fixtures.ts";
import { describe, expect, it } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import { RiftboundTestEngine, applyAction, triggeredAbilities } from "./index.ts";
import type { PlayerId } from "./index.ts";
const fields = ["ogn-278-298", "ogn-280-298"];

function fund(game: RiftboundTestEngine, cardId: string, player: PlayerId = "p1") {
  const cost = getGameplayCard(cardId).cost;
  game.asPlayer(player).energy(cost.energy);
  if (cost.power) game.asPlayer(player).power(runes[cost.domains[0]], cost.power);
}
function play(
  game: RiftboundTestEngine,
  cardId: string,
  targets: string[][] = [],
  player: PlayerId = "p1",
) {
  fund(game, cardId, player);
  game.asPlayer(player).play(game.id(player, cardId, "hand"), { targets });
  game.settle({ triggerOrder: "listed" });
}
function equip(game: RiftboundTestEngine, gear: string, unit: string, player: PlayerId = "p1") {
  const cost = getGameplayCard(game.card(gear).cardId).behavior!.activated![0].cost!;
  game.asPlayer(player).energy(cost.energy);
  game.asPlayer(player).power(runes[cost.domains[0]], cost.power);
  game.asPlayer(player).activate(gear, 0, { targets: [[unit]] });
  game.settle({ triggerOrder: "listed" });
}
function conquer(game: RiftboundTestEngine, unit: string) {
  game.playerOne.move([unit], "battlefield:0");
  game.settle({ triggerOrder: "listed" });
  game.pass();
  game.pass();
  game.settle({ triggerOrder: "listed" });
}
function basic(gearId: string, hand: string[] = [], unitId = "ogn-219-298") {
  const game = new RiftboundTestEngine(
    { p1: { hand, board: [...runeBoard(12), { cardId: gearId }, { cardId: unitId }] } },
    fields,
  );
  const unit = game.id("p1", unitId, "board"),
    gear = game.id("p1", gearId);
  equip(game, gear, unit);
  return { game, unit, gear };
}

describe("triggered abilities appended by equipment", () => {
  it.each(["attack", "defend"])(
    "Recurve Bow's %s trigger belongs to its unit and targets an enemy there",
    (role) => {
      const game = new RiftboundTestEngine(
        {
          p1: {
            board: [
              ...runeBoard(12),
              { cardId: "sfd-016-221" },
              { cardId: "ogn-219-298", location: role === "defend" ? "battlefield:0" : "p1:base" },
            ],
          },
          p2: {
            board: [
              { cardId: "ogn-088-298", location: role === "attack" ? "battlefield:0" : "p2:base" },
              { cardId: "ogn-044-298" },
            ],
          },
        },
        fields,
      );
      const unit = game.id("p1", "ogn-219-298", "board"),
        enemy = game.id("p2", "ogn-088-298"),
        elsewhere = game.id("p2", "ogn-044-298");
      equip(game, game.id("p1", "sfd-016-221"), unit);
      if (role === "defend") {
        game.playerOne.endTurn();
        game.settle({ triggerOrder: "listed" });
      }
      game
        .asPlayer(role === "attack" ? "p1" : "p2")
        .move([role === "attack" ? unit : enemy], "battlefield:0");
      expect(game.state.prompt).toMatchObject({ type: "targets", player: "p1" });
      game.playerOne.expectFailure({ type: "chooseTargets", targets: [[elsewhere]] });
      game.playerOne.chooseTargets([[enemy]]);
      expect(game.state.chain[0].source).toMatchObject({ id: unit, cardId: "ogn-219-298" });
      game.settle({ triggerOrder: "listed" });
      expect(game.card(enemy).damage).toBe(2);
    },
  );

  it("two Recurve Bows create separate, ordered triggers rather than one gear-sourced ability", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          board: [
            ...runeBoard(12),
            { cardId: "sfd-016-221" },
            { cardId: "sfd-016-221" },
            { cardId: "ogn-219-298" },
          ],
        },
        p2: { board: [{ cardId: "ogn-088-298", location: "battlefield:0" }] },
      },
      fields,
    );
    const unit = game.id("p1", "ogn-219-298", "board"),
      enemy = game.id("p2", "ogn-088-298");
    for (const gear of game.ids("p1", "sfd-016-221")) equip(game, gear, unit);
    expect(
      new Set(triggeredAbilities(game.state, game.card(unit)).map((option) => option.id)).size,
    ).toBe(4);
    game.playerOne.move([unit], "battlefield:0");
    expect(game.state.prompt?.type).toBe("orderTriggers");
    game.settle({ triggerOrder: "listed" });
    game.playerOne.chooseTargets([[enemy]]);
    game.playerOne.chooseTargets([[enemy]]);
    expect(game.state.chain).toHaveLength(2);
    game.settle({ triggerOrder: "listed" });
    expect(game.card(enemy).damage).toBe(4);
  });

  it("Warmog's Armor buffs the conquering unit without buffing the gear", () => {
    const { game, unit, gear } = basic("sfd-108-221");
    conquer(game, unit);
    expect(game.card(unit).buff).toBe(1);
    expect(game.card(gear).buff).toBe(0);
    expect(game.playerOne.state.points).toBe(1);
  });

  it("Arena activates an appended conquer ability on hold without a conquer event", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          board: [
            ...runeBoard(12),
            { cardId: "sfd-108-221" },
            { cardId: "ogn-219-298", location: "battlefield:0" },
          ],
        },
      },
      ["ogn-286-298", fields[1]],
    );
    const unit = game.id("p1", "ogn-219-298", "board");
    equip(game, game.id("p1", "sfd-108-221"), unit);
    game.playerOne.endTurn();
    game.settle({ triggerOrder: "listed" });
    game.playerTwo.endTurn();
    game.settle({ triggerOrder: "listed" });
    expect(game.card(unit).buff).toBe(1);
    expect(game.state.events.some((event) => event.type === "conquer")).toBe(false);
  });

  it("Trinity Force scores a separate point after holding, including the winning point", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          points: 6,
          board: [
            ...runeBoard(12),
            { cardId: "sfd-115-221" },
            { cardId: "ogn-219-298", location: "battlefield:0" },
          ],
        },
      },
      fields,
    );
    equip(game, game.id("p1", "sfd-115-221"), game.id("p1", "ogn-219-298", "board"));
    game.playerOne.endTurn();
    game.settle({ triggerOrder: "listed" });
    game.playerTwo.endTurn();
    expect(game.playerOne.state.points).toBe(7);
    expect(game.state.winner).toBeUndefined();
    game.settle({ triggerOrder: "listed" });
    expect(game.playerOne.state.points).toBe(8);
    expect(game.state.winner).toBe("p1");
  });

  it("Boneshiver pays its Energy-plus-Power Equip cost and channels an exhausted rune on conquer", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          runeDeck: [runes.mind],
          board: [...runeBoard(12), { cardId: "sfd-118-221" }, { cardId: "ogn-219-298" }],
        },
      },
      fields,
    );
    const gear = game.id("p1", "sfd-118-221"),
      unit = game.id("p1", "ogn-219-298", "board"),
      rune = game.id("p1", runes.mind, "runeDeck");
    game.playerOne.power(runes.body);
    game.playerOne.expectFailure({ type: "activate", card: gear, ability: 0, targets: [[unit]] });
    game.playerOne.energy(1);
    game.playerOne.activate(gear, 0, { targets: [[unit]] });
    game.settle({ triggerOrder: "listed" });
    conquer(game, unit);
    expect(game.card(rune)).toMatchObject({ zone: "board", ready: false });
  });

  it("Doran's Ring completes its required discard before drawing", () => {
    const { game, unit } = basic("sfd-124-221", ["ogn-044-298"]);
    const discarded = game.id("p1", "ogn-044-298", "hand"),
      top = game.playerOne.state.deck[0];
    conquer(game, unit);
    expect(game.state.prompt).toMatchObject({ type: "cards", reason: "discard", min: 1, max: 1 });
    expect(game.card(top).zone).toBe("deck");
    game.playerOne.expectFailure({ type: "chooseCards", cards: [] });
    game.playerOne.chooseCards([discarded]);
    game.settle({ triggerOrder: "listed" });
    expect(game.card(discarded).zone).toBe("trash");
    expect(game.playerOne.state.hand).toEqual([top]);
  });

  it("Doran's Ring still draws when there is no card to discard", () => {
    const { game, unit } = basic("sfd-124-221");
    conquer(game, unit);
    expect(game.playerOne.state.hand).toHaveLength(1);
  });

  it("Eye of the Herald triggers once for its unit's movement and places an exhausted Recruit there", () => {
    const { game, unit } = basic("sfd-153-221");
    expect(game.ids("p1", "ogn-271-298", "board")).toHaveLength(0);
    game.playerOne.move([unit], "battlefield:0");
    expect(game.state.chain[0].source.id).toBe(unit);
    game.settle({ triggerOrder: "listed" });
    const tokens = game.ids("p1", "ogn-271-298", "board");
    expect(tokens).toHaveLength(1);
    expect(game.card(tokens[0])).toMatchObject({ location: "battlefield:0", ready: false });
  });

  it("Sacred Shears preserves its granted Deathknell through detachment on death", () => {
    const { game, unit, gear } = basic("sfd-172-221", ["ogn-229-298"]);
    play(game, "ogn-229-298", [[unit]]);
    expect(game.playerOne.state.hand).toHaveLength(1);
    expect(game.card(unit).zone).toBe("trash");
    expect(game.card(gear)).toMatchObject({ zone: "board", location: "p1:base" });
    expect(game.card(gear).attachedTo).toBeUndefined();
  });

  it("native Deathknell and Sacred Shears remain separate abilities", () => {
    const { game, unit } = basic("sfd-172-221", ["ogn-229-298"], "ogn-096-298");
    play(game, "ogn-229-298", [[unit]]);
    expect(game.playerOne.state.hand).toHaveLength(2);
  });

  it("Karthus duplicates both granted Deathknells when two Sacred Shears are attached", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["ogn-229-298"],
          board: [
            ...runeBoard(12),
            { cardId: "sfd-172-221" },
            { cardId: "sfd-172-221" },
            { cardId: "ogn-219-298" },
            { cardId: "ogn-236-298" },
          ],
        },
      },
      fields,
    );
    const unit = game.id("p1", "ogn-219-298", "board");
    for (const gear of game.ids("p1", "sfd-172-221")) equip(game, gear, unit);
    play(game, "ogn-229-298", [[unit]]);
    expect(game.playerOne.state.hand).toHaveLength(4);
  });

  it("destroying Sacred Shears itself does not draw from its inactive Effect Text", () => {
    const { game, unit, gear } = basic("sfd-172-221", ["ogn-224-298", "ogn-229-298"]);
    play(game, "ogn-224-298", [[gear]]);
    expect(game.playerOne.state.hand).toHaveLength(2); // Remaining Vengeance plus Salvage's draw.
    play(game, "ogn-229-298", [[unit]]);
    expect(game.playerOne.state.hand).toHaveLength(1);
  });

  it("returning an equipped unit does not trigger its Deathknell", () => {
    const { game, unit } = basic("sfd-172-221", ["ogn-104-298"]);
    play(game, "ogn-104-298", [[unit]]);
    expect(game.playerOne.state.hand).toEqual([unit]);
  });

  it("a replaced death preserves the equipment and produces no Deathknell", () => {
    const { game, unit, gear } = basic("sfd-172-221", ["ogs-020-024", "ogn-229-298"]);
    play(game, "ogs-020-024", [[unit]]);
    play(game, "ogn-229-298", [[unit]]);
    expect(game.card(unit).zone).toBe("board");
    expect(game.card(gear).attachedTo?.id).toBe(unit);
    expect(game.playerOne.state.hand).toHaveLength(0);
  });

  it("the unit's new controller receives a granted Deathknell even though the gear is enemy-controlled", () => {
    const game = new RiftboundTestEngine(
      {
        p1: { hand: ["ogn-203-298", "ogn-229-298"], board: runeBoard(12) },
        p2: {
          board: [
            ...runeBoard(12),
            { cardId: "sfd-172-221" },
            { cardId: "ogn-219-298", location: "battlefield:0" },
          ],
        },
      },
      fields,
    );
    const unit = game.id("p2", "ogn-219-298", "board"),
      gear = game.id("p2", "sfd-172-221");
    game.playerOne.endTurn();
    game.settle({ triggerOrder: "listed" });
    equip(game, gear, unit, "p2");
    game.playerTwo.endTurn();
    game.settle({ triggerOrder: "listed" });
    play(game, "ogn-203-298", [[unit]]);
    const before = game.playerTwo.state.hand.length,
      mine = game.playerOne.state.hand.length;
    play(game, "ogn-229-298", [[unit]]);
    expect(game.playerOne.state.hand).toHaveLength(mine);
    expect(game.playerTwo.state.hand).toHaveLength(before);
    expect(game.card(gear)).toMatchObject({ controller: "p2", location: "p2:base" });
  });

  it("a granted Deathknell triggers when its unit is sacrificed to play another card", () => {
    const { game, unit } = basic("sfd-172-221", ["ogn-208-298"]);
    fund(game, "ogn-208-298");
    game.playerOne.play(game.id("p1", "ogn-208-298"), { costs: [[unit]] });
    game.settle({ triggerOrder: "listed" });
    expect(game.playerOne.state.hand).toHaveLength(1);
    expect(game.card(game.id("p1", "ogn-208-298")).zone).toBe("board");
  });

  it("serialized death-trigger ordering retains equipment-granted abilities", () => {
    const { game, unit } = basic("sfd-172-221", ["ogn-229-298"], "ogn-096-298");
    fund(game, "ogn-229-298");
    game.playerOne.play(game.id("p1", "ogn-229-298"), { targets: [[unit]] });
    game.resolveChain();
    const prompt = game.state.prompt;
    expect(prompt?.type).toBe("orderTriggers");
    if (prompt?.type !== "orderTriggers") throw new Error("Expected Deathknell ordering");
    const action = { type: "orderTriggers" as const, ids: [...prompt.ids].reverse() };
    const resumed = applyAction(JSON.parse(JSON.stringify(game.state)), prompt.player, action);
    game.act(prompt.player, action);
    expect(JSON.parse(JSON.stringify(resumed.state))).toEqual(
      JSON.parse(JSON.stringify(game.state)),
    );
    game.settle({ triggerOrder: "listed" });
    expect(game.playerOne.state.hand).toHaveLength(2);
  });
});
