import { describe, expect, it } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import { applyAction } from "../../../../engine/src/index.ts";

import {
  rites,
  unit,
  small,
  big,
  seeker,
  eligible,
  runes,
  setup,
  settle,
  cast,
  select,
  equipRites,
  conquer,
} from "../testing/spiritforged-revival.ts";

describe("Last Rites", () => {
  it("pays one Chaos Power and exactly two distinct trash cards before attaching", () => {
    const game = setup({
      trash: [small, seeker, big],
      board: [{ cardId: rites }, { cardId: unit }],
    });
    const gear = game.id("p1", rites),
      target = game.id("p1", unit, "board"),
      a = game.id("p1", small, "trash"),
      b = game.id("p1", seeker, "trash");
    game.power("p1", runes.chaos);
    for (const costs of [[], [[a]], [[a, a]], [[a, b, game.id("p1", big, "trash")]]])
      game.playerOne.expectFailure({
        type: "activate",
        card: gear,
        ability: 0,
        targets: [[target]],
        costs,
      });
    game.playerOne.activate(gear, 0, { targets: [[target]], costs: [[a, b]] });
    expect(game.state.cards[a].zone).toBe("deck");
    expect(game.state.cards[b].zone).toBe("deck");
    expect(game.state.cards[gear].attachedTo).toBeUndefined();
    settle(game);
    expect(game.state.cards[gear].attachedTo?.id).toBe(target);
  });
  it("keeps its paid recycle costs when the unit leaves in response", () => {
    const game = setup({
      hand: ["ogn-104-298"],
      trash: [small, seeker],
      board: [{ cardId: rites }, { cardId: unit }],
    });
    const target = game.id("p1", unit),
      gear = game.id("p1", rites),
      paid = game.state.players.p1.trash;
    game.power("p1", runes.chaos);
    game.playerOne.activate(gear, 0, { targets: [[target]], costs: [paid] });
    cast(game, "ogn-104-298", [[target]]);
    expect(game.state.cards[gear].attachedTo).toBeUndefined();
    for (const id of paid) expect(game.state.cards[id].zone).toBe("deck");
  });
  it("grants a conquer trigger to its unit and charges the revived unit's complete cost", () => {
    const game = setup({
      trash: [small, seeker, eligible],
      board: [{ cardId: rites }, { cardId: unit }],
    });
    const source = game.id("p1", unit),
      chosen = game.id("p1", eligible, "trash");
    equipRites(game, source, [game.id("p1", small, "trash"), game.id("p1", seeker, "trash")]);
    conquer(game, source);
    select(game, chosen);
    game.playerOne.expectFailure({ type: "play", card: chosen });
    game.energy("p1", getGameplayCard(eligible).cost.energy);
    game.playerOne.expectFailure({ type: "play", card: chosen });
    game.power("p1", runes.calm, getGameplayCard(eligible).cost.power);
    game.playerOne.play(chosen, { location: "battlefield:0" });
    settle(game);
    expect(game.state.cards[chosen]).toMatchObject({
      zone: "board",
      ready: false,
      location: "battlefield:0",
    });
    expect(game.state.players.p1.energy).toBe(0);
  });
  it("also triggers when the equipped unit holds", () => {
    const game = setup({
      trash: [small, seeker, big],
      board: [{ cardId: rites }, { cardId: unit, location: "battlefield:0" }],
    });
    equipRites(game, game.id("p1", unit), [
      game.id("p1", small, "trash"),
      game.id("p1", seeker, "trash"),
    ]);
    game.playerOne.endTurn();
    settle(game);
    game.playerTwo.endTurn();
    settle(game);
    expect(game.state.prompt).toMatchObject({
      type: "targets",
      candidates: [[game.id("p1", big, "trash")]],
    });
    game.playerOne.chooseTargets([], { payCost: false });
    settle(game);
  });
  it("grants its trigger to the stolen unit's controller, using that player's trash", () => {
    const game = setup(
      {
        trash: [small, seeker, big],
        board: [{ cardId: rites }, { cardId: unit, location: "battlefield:0" }],
      },
      { hand: ["ogn-203-298"], trash: [eligible] },
    );
    const source = game.id("p1", unit, "board"),
      gear = game.id("p1", rites);
    equipRites(game, source, [game.id("p1", small, "trash"), game.id("p1", seeker, "trash")]);
    game.playerOne.endTurn();
    settle(game);
    cast(game, "ogn-203-298", [[source]], "p2");
    expect(game.state.cards[gear]).toMatchObject({ controller: "p1", attachedTo: { id: source } });
    game.playerTwo.move([source], "battlefield:1");
    game.pass();
    game.pass();
    expect(game.state.prompt).toMatchObject({
      type: "targets",
      player: "p2",
      candidates: [[game.id("p2", eligible, "trash")]],
    });
    game.playerTwo.expectFailure({
      type: "chooseTargets",
      targets: [[game.id("p1", big, "trash")]],
    });
    game.playerTwo.chooseTargets([], { payCost: false });
    settle(game);
  });
  it("does not grant its triggers while unattached", () => {
    const game = setup({ trash: [big], board: [{ cardId: rites }, { cardId: unit }] });
    conquer(game, game.id("p1", unit));
    settle(game);
    expect(game.state.prompt).toBeUndefined();
    expect(game.state.pendingPlays ?? []).toEqual([]);
  });
  it("Weaponmaster discounts Power but still requires both recycled cards", () => {
    const master = "sfd-113-221";
    const game = setup({ hand: [master], trash: [small, seeker], board: [{ cardId: rites }] });
    cast(game, master);
    select(game, game.id("p1", rites));
    expect(game.state.prompt).toMatchObject({
      type: "equipPayment",
      options: [{ cost: { energy: 0, power: 0 } }],
    });
    game.playerOne.expectFailure({ type: "payEquip", pay: true, ability: 0 });
    const payments = game.state.players.p1.trash;
    game.act("p1", { type: "payEquip", pay: true, ability: 0, costs: [payments] });
    settle(game);
    expect(game.state.cards[game.id("p1", rites)].attachedTo?.id).toBe(
      game.id("p1", master, "board"),
    );
    for (const id of payments) expect(game.state.cards[id].zone).toBe("deck");
  });
  it("continues a paid Equip from JSON with identical recycling and attachment", () => {
    const game = setup({ trash: [small, seeker], board: [{ cardId: rites }, { cardId: unit }] });
    game.power("p1", runes.chaos);
    const action = {
      type: "activate" as const,
      card: game.id("p1", rites),
      ability: 0,
      targets: [[game.id("p1", unit)]],
      costs: [game.state.players.p1.trash],
    };
    const result = applyAction(JSON.parse(JSON.stringify(game.state)), "p1", action);
    game.act("p1", action);
    expect(result.ok).toBe(true);
    if (result.ok)
      expect(JSON.parse(JSON.stringify(result.state))).toEqual(
        JSON.parse(JSON.stringify(game.state)),
      );
  });
});
