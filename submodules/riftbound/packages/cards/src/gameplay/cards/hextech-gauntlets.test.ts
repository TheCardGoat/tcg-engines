import { describe, expect, it } from "vitest";

import { applyAction, suggestedActions, might } from "../../../../engine/src/index.ts";

import {
  gauntlets,
  unit,
  small,
  retreat,
  runes,
  setup,
  settle,
  play,
  equip,
  combat,
} from "../testing/unleashed-activation-costs.ts";

describe("Hextech Gauntlets", () => {
  it.each([
    ["unl-053-219", 3],
    ["ogn-271-298", 2],
    [small, 1],
    [unit, 0],
  ] as const)("reduces Equip Energy by %s's current Might", (cardId, energy) => {
    const game = setup({ board: [{ cardId: gauntlets }, { cardId }] });
    const gear = game.id("p1", gauntlets, "board"),
      host = game.id("p1", cardId, "board"),
      before = might(game.state, game.state.cards[host]);
    game.power("p1", runes.calm);
    if (energy > 0) {
      game.energy("p1", energy - 1);
      game.playerOne.expectFailure({ type: "activate", card: gear, ability: 0, targets: [[host]] });
      game.energy("p1", 1);
    }
    game.playerOne.activate(gear, 0, { targets: [[host]] });
    settle(game);
    expect(game.state.players.p1.energy).toBe(0);
    expect(might(game.state, game.state.cards[host])).toBe(before + 3);
  });
  it("uses buffs and other Equipment in the chosen unit's current Might", () => {
    const game = setup({
      board: [{ cardId: gauntlets }, { cardId: gauntlets }, { cardId: small, buff: 1 }],
    });
    const host = game.id("p1", small, "board");
    for (const gear of game.ids("p1", gauntlets, "board")) equip(game, gear, host);
    expect(might(game.state, game.state.cards[host])).toBe(9);
    expect(game.state.players.p1.energy).toBe(0);
  });
  it("still requires one Power of any domain and a friendly unit", () => {
    const game = setup(
      { board: [{ cardId: gauntlets }, { cardId: unit }] },
      { board: [{ cardId: unit }] },
    );
    const card = game.id("p1", gauntlets, "board"),
      host = game.id("p1", unit, "board");
    game.playerOne.expectFailure({ type: "activate", card, ability: 0, targets: [[host]] });
    game.power("p1", runes.mind);
    game.playerOne.expectFailure({
      type: "activate",
      card,
      ability: 0,
      targets: [[game.id("p2", unit, "board")]],
    });
    game.playerOne.activate(card, 0, { targets: [[host]] });
    settle(game);
  });
  it("does not recalculate the paid discount after a response lowers Might", () => {
    const frigid = "sfd-066-221";
    const game = setup({ board: [{ cardId: gauntlets }, { cardId: unit }] }, { hand: [frigid] });
    const card = game.id("p1", gauntlets, "board"),
      host = game.id("p1", unit, "board");
    game.power("p1", runes.body);
    game.playerOne.activate(card, 0, { targets: [[host]] });
    play(game, frigid, [[host]], "p2");
    expect(game.state.cards[card].attachedTo?.id).toBe(host);
    expect(might(game.state, game.state.cards[host])).toBe(5);
    expect(game.state.players.p1.energy).toBe(0);
  });
  it("does not refund costs when the chosen unit leaves before attachment", () => {
    const game = setup({ hand: [retreat], board: [{ cardId: gauntlets }, { cardId: small }] });
    const card = game.id("p1", gauntlets, "board"),
      host = game.id("p1", small, "board");
    game.energy("p1", 1);
    game.power("p1", runes.body);
    game.playerOne.activate(card, 0, { targets: [[host]] });
    expect(game.state.players.p1.energy).toBe(0);
    play(game, retreat, [[host]]);
    expect(game.state.cards[card].attachedTo).toBeUndefined();
    expect(game.state.cards[host].zone).toBe("hand");
  });
  it.each([0, 1])("draws only at three or more excess damage (defender buff %i)", (buff) => {
    const game = setup(
      { board: [{ cardId: gauntlets }, { cardId: unit }] },
      { board: [{ cardId: unit, buff, location: "battlefield:0" }] },
    );
    const host = game.id("p1", unit, "board");
    equip(game, game.id("p1", gauntlets, "board"), host);
    combat(game, [host]);
    expect(game.state.players.p1.cardsDrawnThisTurn ?? 0).toBe(buff ? 0 : 1);
  });
  it("each attached copy draws, but equipment on a non-conquering unit does not", () => {
    const game = setup(
      {
        board: [
          { cardId: gauntlets },
          { cardId: gauntlets },
          { cardId: gauntlets },
          { cardId: unit },
          { cardId: unit },
        ],
      },
      { board: [{ cardId: unit, location: "battlefield:0" }] },
    );
    const [attacker, base] = game.ids("p1", unit, "board"),
      [first, second, third] = game.ids("p1", gauntlets, "board");
    equip(game, first, attacker);
    equip(game, second, attacker);
    equip(game, third, base);
    combat(game, [attacker]);
    expect(game.state.players.p1.cardsDrawnThisTurn).toBe(2);
  });
  it("does not draw from conquering an empty battlefield", () => {
    const game = setup({ board: [{ cardId: gauntlets }, { cardId: unit }] });
    const host = game.id("p1", unit, "board");
    equip(game, game.id("p1", gauntlets, "board"), host);
    combat(game, [host]);
    expect(game.state.players.p1.cardsDrawnThisTurn ?? 0).toBe(0);
  });
  it.each([
    ["sfd-099-221", 1],
    ["sfd-008-221", 0],
  ] as const)("Weaponmaster on %s uses its receiving unit's Might", (master, energy) => {
    const game = setup({ hand: [master], board: [{ cardId: gauntlets }] });
    play(game, master);
    const gear = game.id("p1", gauntlets, "board"),
      host = game.id("p1", master, "board");
    game.playerOne.chooseTargets([[gear]]);
    settle(game);
    expect(game.state.prompt).toMatchObject({
      type: "equipPayment",
      options: [{ cost: { energy, power: 0 } }],
    });
    if (energy) {
      game.playerOne.expectFailure({ type: "payEquip", pay: true, ability: 0 });
      game.energy("p1", energy);
    }
    game.act("p1", { type: "payEquip", pay: true, ability: 0 });
    settle(game);
    expect(game.state.cards[gear].attachedTo?.id).toBe(host);
    expect(game.state.events.filter((e) => e.type === "equipped")).toHaveLength(0);
  });
  it("preserves zero-Energy Equip suggestions and JSON continuation", () => {
    const game = setup({ board: [{ cardId: gauntlets }, { cardId: unit }] });
    game.power("p1", runes.chaos);
    const action = {
      type: "activate" as const,
      card: game.id("p1", gauntlets, "board"),
      ability: 0,
      targets: [[game.id("p1", unit, "board")]],
    };
    expect([...suggestedActions(game.state, "p1")]).toContainEqual(expect.objectContaining(action));
    const result = applyAction(JSON.parse(JSON.stringify(game.state)), "p1", action);
    game.act("p1", action);
    expect(JSON.parse(JSON.stringify(result.state))).toEqual(
      JSON.parse(JSON.stringify(game.state)),
    );
    settle(game);
  });
  it("Weaponmaster can move attached Gauntlets and discounts using the new holder", () => {
    const master = "sfd-099-221";
    const game = setup({ hand: [master], board: [{ cardId: gauntlets }, { cardId: unit }] });
    const gear = game.id("p1", gauntlets, "board"),
      old = game.id("p1", unit, "board");
    equip(game, gear, old);
    play(game, master);
    game.playerOne.chooseTargets([[gear]]);
    settle(game);
    expect(game.state.prompt).toMatchObject({
      type: "equipPayment",
      options: [{ cost: { energy: 1, power: 0 } }],
    });
    game.energy("p1", 1);
    game.act("p1", { type: "payEquip", pay: true, ability: 0 });
    settle(game);
    const host = game.id("p1", master, "board");
    expect(game.state.cards[gear].attachedTo?.id).toBe(host);
    expect(might(game.state, game.state.cards[old])).toBe(4);
    expect(might(game.state, game.state.cards[host])).toBe(5);
  });
});
