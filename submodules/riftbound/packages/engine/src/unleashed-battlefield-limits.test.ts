import { describe, expect, it } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import { RiftboundTestEngine, applyAction, projectGame } from "./index.ts";
import type { PlayerFixture, PlayerId, Location } from "./index.ts";
const spring = "unl-215-219",
  academy = "unl-216-219",
  vaults = "unl-219-219",
  unit = "ogn-219-298",
  keeper = "ogn-044-298",
  discipline = "ogn-058-298",
  retreat = "ogn-104-298",
  cub = "ogn-135-298",
  rengar = "unl-120-219";
const runes = {
  fury: "ogn-007-298",
  calm: "ogn-042-298",
  mind: "ogn-089-298",
  body: "ogn-126-298",
  chaos: "ogn-166-298",
  order: "ogn-214-298",
};
function setup(field: string, p1: PlayerFixture = {}, p2: PlayerFixture = {}) {
  const resources = () =>
    Object.values(runes).flatMap((cardId) => Array.from({ length: 16 }, () => ({ cardId })));
  return new RiftboundTestEngine(
    {
      p1: { ...p1, board: [...resources(), ...(p1.board ?? [])] },
      p2: { ...p2, board: [...resources(), ...(p2.board ?? [])] },
    },
    [field, "ogn-297-298"],
  );
}

function fund(game: RiftboundTestEngine, cardId: string, player: PlayerId = "p1", extra = 0) {
  const cost = getGameplayCard(cardId).cost;
  game.asPlayer(player).energy(cost.energy + extra);
  if (cost.power) game.asPlayer(player).power(runes[cost.domains[0]], cost.power);
}
function play(
  game: RiftboundTestEngine,
  cardId: string,
  location: Location = "p1:base",
  player: PlayerId = "p1",
  extra = 0,
) {
  fund(game, cardId, player, extra);
  const target = game.id(player, cardId, "hand");
  game.asPlayer(player).play(target, { location });
  game.settle({ triggerOrder: "listed" });
  return target;
}
function cast(
  game: RiftboundTestEngine,
  cardId: string,
  targets: string[][] = [],
  player: PlayerId = "p1",
) {
  if (game.state.priority !== player) game.pass();
  fund(game, cardId, player);
  game.asPlayer(player).play(game.id(player, cardId, "hand"), { targets });
  game.settle({ triggerOrder: "listed" });
}
function choose(game: RiftboundTestEngine, targets: string[][] = [], payCost = true) {
  game.asPlayer(game.state.prompt!.player).chooseTargets(targets, { payCost });
  game.settle({ triggerOrder: "listed" });
}
function end(game: RiftboundTestEngine) {
  game.asPlayer(game.state.turnPlayer).endTurn();
  game.settle({ triggerOrder: "listed" });
}
function hold(game: RiftboundTestEngine) {
  end(game);
  end(game);
}

describe("Star Spring", () => {
  it("moves another friendly unit here to base, excluding the played unit and units elsewhere", () => {
    const game = setup(spring, {
      hand: [unit],
      board: [{ cardId: keeper, location: "battlefield:0" }, { cardId: keeper }],
    });
    const [resident, elsewhere] = game.ids("p1", keeper, "board"),
      played = play(game, unit, "battlefield:0");
    expect(game.state.prompt).toMatchObject({ type: "targets", player: "p1" });
    for (const target of [played, elsewhere])
      game.playerOne.expectFailure({ type: "chooseTargets", targets: [[target]] });
    const action = { type: "chooseTargets" as const, targets: [[resident]] };
    expect(applyAction(JSON.parse(JSON.stringify(game.state)), "p1", action).ok).toBe(true);
    choose(game, [[resident]]);
    expect(game.card(resident).location).toBe("p1:base");
    expect(game.card(played).location).toBe("battlefield:0");
    expect(projectGame(game.state, "p2").players.p1.nonTokenUnitPlayLocations).toEqual([
      "battlefield:0",
    ]);
  });
  it("declining the first trigger does not defer it to the second play", () => {
    const game = setup(spring, {
      hand: [unit, unit],
      board: [{ cardId: keeper, location: "battlefield:0" }],
    });
    play(game, unit, "battlefield:0");
    choose(game, [], false);
    play(game, unit, "battlefield:0");
    expect(game.state.prompt).toBeUndefined();
    expect(game.state.chain).toEqual([]);
  });
  it("a first play with no other friendly unit still uses the first-play event", () => {
    const game = setup(
      spring,
      { hand: [rengar, rengar] },
      { board: [{ cardId: unit, location: "battlefield:0" }] },
    );
    play(game, rengar, "battlefield:0");
    expect(game.state.prompt).toBeUndefined();
    play(game, rengar, "battlefield:0");
    expect(game.state.prompt).toBeUndefined();
    expect(game.playerOne.state.nonTokenUnitPlayLocations).toEqual(["battlefield:0"]);
  });
  it("ignores token plays here and non-token plays elsewhere when determining the first play here", () => {
    const game = setup(spring, {
      hand: [unit, unit, "unl-069-219"],
      board: [{ cardId: keeper, location: "battlefield:0" }],
    });
    play(game, unit);
    cast(game, "unl-069-219");
    for (let i = 0; i < 2; i++) {
      game.playerOne.chooseLocation("battlefield:0");
      game.settle({ triggerOrder: "listed" });
    }
    expect(game.playerOne.state.nonTokenUnitPlayLocations).toEqual(["p1:base"]);
    expect(game.state.prompt).toBeUndefined();
    play(game, unit, "battlefield:0");
    expect(game.state.prompt).toMatchObject({ type: "targets", player: "p1" });
    choose(game, [], false);
  });
  it("tracks each player independently during the same turn", () => {
    const game = setup(
      spring,
      { hand: [rengar], board: [{ cardId: unit, location: "battlefield:0" }] },
      { hand: [rengar], board: [{ cardId: unit }] },
    );
    end(game);
    game.playerTwo.move([game.id("p2", unit, "board")], "battlefield:0");
    play(game, rengar, "battlefield:0", "p2");
    expect(game.state.prompt).toMatchObject({ type: "targets", player: "p2" });
    choose(game, [], false);
    if (game.state.priority !== "p1") game.pass();
    play(game, rengar, "battlefield:0");
    expect(game.state.prompt).toMatchObject({ type: "targets", player: "p1" });
    choose(game, [], false);
    expect(game.playerOne.state.nonTokenUnitPlayLocations).toEqual(["battlefield:0"]);
    expect(game.playerTwo.state.nonTokenUnitPlayLocations).toEqual(["battlefield:0"]);
  });
  it("resets on each turn, even if the player already declined on their own turn", () => {
    const game = setup(
      spring,
      { hand: [unit, rengar], board: [{ cardId: keeper, location: "battlefield:0" }] },
      { hand: [discipline], board: [{ cardId: unit }] },
    );
    play(game, unit, "battlefield:0");
    choose(game, [], false);
    end(game);
    expect(game.playerOne.state.nonTokenUnitPlayLocations).toEqual([]);
    fund(game, discipline, "p2");
    game.playerTwo.play(game.id("p2", discipline, "hand"), {
      targets: [[game.id("p2", unit, "board")]],
    });
    game.pass();
    play(game, rengar, "battlefield:0");
    expect(game.state.prompt).toMatchObject({ type: "targets", player: "p1" });
    choose(game, [[game.id("p1", keeper, "board")]]);
    expect(game.card(game.id("p1", keeper, "board")).location).toBe("p1:base");
  });
  it("negates prohibited movement while retaining the first-play history", () => {
    const game = setup(spring, {
      hand: [unit],
      board: [{ cardId: "unl-111-219", location: "battlefield:0" }],
    });
    play(game, unit, "battlefield:0");
    choose(game, [[game.id("p1", "unl-111-219", "board")]]);
    expect(game.card(game.id("p1", "unl-111-219", "board")).location).toBe("battlefield:0");
    expect(game.playerOne.state.nonTokenUnitPlayLocations).toEqual(["battlefield:0"]);
  });
});

describe("The Academy", () => {
  function prepared(hand: string[], extra: PlayerFixture["board"] = []) {
    const game = setup(academy, {
      hand,
      board: [{ cardId: unit, location: "battlefield:0" }, ...extra],
    });
    hold(game);
    return game;
  }
  it("grants the next spell Repeat at its printed base cost", () => {
    const game = prepared([discipline]);
    expect(game.playerOne.state.nextSpellRepeat).toBe(1);
    const target = game.id("p1", unit, "board");
    game.playerOne.energy(3);
    const action = {
      type: "play" as const,
      card: game.id("p1", discipline, "hand"),
      repeat: [0],
      targets: [[target], [target]],
    };
    game.playerOne.expectFailure(action);
    game.playerOne.energy(1);
    game.act("p1", action);
    game.settle({ triggerOrder: "listed" });
    expect(game.playerOne.state.cardsDrawnThisTurn).toBe(3);
    expect(game.playerOne.state.nextSpellRepeat).toBe(0);
  });
  it("does not consume the grant on unit or gear plays", () => {
    const game = prepared([keeper, "ogn-032-298", discipline]);
    play(game, keeper);
    play(game, "ogn-032-298");
    expect(game.playerOne.state.nextSpellRepeat).toBe(1);
    cast(game, discipline, [[game.id("p1", unit, "board")]]);
    expect(game.playerOne.state.nextSpellRepeat).toBe(0);
  });
  it("consumes the grant on finalization even if Repeat is declined and the spell is countered", () => {
    const game = setup(
      academy,
      { hand: [discipline, discipline], board: [{ cardId: unit, location: "battlefield:0" }] },
      { hand: ["ogn-064-298"] },
    );
    hold(game);
    const target = game.id("p1", unit, "board");
    fund(game, discipline);
    game.playerOne.play(game.id("p1", discipline, "hand"), { targets: [[target]] });
    expect(game.playerOne.state.nextSpellRepeat).toBe(0);
    cast(game, "ogn-064-298", [[game.id("p1", discipline, "chain")]], "p2");
    game.playerOne.energy(4);
    game.playerOne.expectFailure({
      type: "play",
      card: game.id("p1", discipline, "hand"),
      targets: [[target], [target]],
      repeat: [0],
    });
  });
  it("stacks with Portal's separately granted Repeat", () => {
    const game = prepared([discipline], [{ cardId: "sfd-078-221" }]);
    game.playerOne.power(runes.mind, 1);
    game.playerOne.activate(game.id("p1", "sfd-078-221", "board"), 0);
    game.settle({ triggerOrder: "listed" });
    const target = game.id("p1", unit, "board");
    game.playerOne.energy(6);
    game.playerOne.play(game.id("p1", discipline, "hand"), {
      repeat: [0, 1],
      targets: [[target], [target], [target]],
    });
    game.settle({ triggerOrder: "listed" });
    expect(game.playerOne.state.cardsDrawnThisTurn).toBe(4);
  });
  it("expires at turn end and does not grant anything on conquer", () => {
    const game = setup(academy, { board: [{ cardId: unit }] });
    game.playerOne.move([game.id("p1", unit, "board")], "battlefield:0");
    game.pass();
    game.pass();
    expect(game.playerOne.state.nextSpellRepeat ?? 0).toBe(0);
    hold(game);
    expect(game.playerOne.state.nextSpellRepeat).toBe(1);
    end(game);
    expect(game.playerOne.state.nextSpellRepeat).toBe(0);
    expect(game.playerTwo.state.nextSpellRepeat ?? 0).toBe(0);
  });
});

describe("Vaults of Helia", () => {
  function prepared(hand: string[], extra: PlayerFixture["board"] = [], p2: PlayerFixture = {}) {
    const game = setup(
      vaults,
      { hand, board: [{ cardId: unit, location: "battlefield:0" }, ...extra] },
      p2,
    );
    hold(game);
    return game;
  }
  it("increases each non-token unit play by one Energy and exposes the active surcharge", () => {
    const game = prepared([keeper, keeper]);
    expect(projectGame(game.state, "p2").players.p1.nonTokenUnitCostIncrease).toBe(1);
    for (const card of game.ids("p1", keeper, "hand")) {
      fund(game, keeper);
      const action = { type: "play" as const, card };
      game.playerOne.expectFailure(action);
      expect(game.playerOne.hasSuggestedAction((a) => a.type === "play" && a.card === card)).toBe(
        false,
      );
      game.playerOne.energy(1);
      expect(applyAction(JSON.parse(JSON.stringify(game.state)), "p1", action).ok).toBe(true);
      game.act("p1", action);
      game.settle({ triggerOrder: "listed" });
      expect(game.playerOne.state.energy).toBe(0);
    }
  });
  it("leaves spells, gear, and its controller's unit tokens at their ordinary costs", () => {
    const game = prepared([discipline, "ogn-032-298", "unl-069-219"]);
    cast(game, discipline, [[game.id("p1", unit, "board")]]);
    play(game, "ogn-032-298");
    cast(game, "unl-069-219");
    for (let i = 0; i < 2; i++) {
      game.playerOne.chooseLocation("p1:base");
      game.settle({ triggerOrder: "listed" });
    }
    expect(game.ids("p1", "unl-t07", "board")).toHaveLength(2);
    expect(game.playerOne.state.energy).toBe(0);
  });
  it("applies the increase before Monch's discount", () => {
    const game = prepared(["unl-035-219", "ogn-050-298"], [], { board: [{ cardId: unit }] });
    cast(game, "ogn-050-298", [[game.id("p2", unit, "board")]]);
    game.playerOne.energy(4);
    const action = { type: "play" as const, card: game.id("p1", "unl-035-219", "hand") };
    game.playerOne.expectFailure(action);
    game.playerOne.energy(1);
    game.act("p1", action);
    expect(game.card(action.card).ready).toBe(true);
    expect(game.playerOne.state.energy).toBe(0);
  });
  it("applies even when Hidden ignores the base cost", () => {
    const game = setup(vaults, {
      hand: [cub],
      board: [{ cardId: unit, location: "battlefield:0" }],
    });
    game.playerOne.power(runes.body, 1);
    game.playerOne.hide(game.id("p1", cub, "hand"), "battlefield:0");
    hold(game);
    const action = { type: "play" as const, card: game.id("p1", cub, "hidden") };
    game.playerOne.expectFailure(action);
    game.playerOne.energy(1);
    game.act("p1", action);
    expect(game.playerOne.state.energy).toBe(0);
  });
  it("applies to Ava's pending play that ignores the unit's base cost", () => {
    const game = prepared([cub], [{ cardId: "ogn-107-298" }], {
      board: [{ cardId: unit, location: "battlefield:1" }],
    });
    game.playerOne.power(runes.mind, 1);
    game.playerOne.move([game.id("p1", "ogn-107-298", "board")], "battlefield:1");
    choose(game);
    game.playerOne.chooseCards([game.id("p1", cub, "hand")]);
    game.settle({ triggerOrder: "listed" });
    expect(game.state.prompt?.type).toBe("finalizePlay");
    const action = { type: "play" as const, card: game.id("p1", cub, "chain") };
    game.playerOne.expectFailure(action);
    game.playerOne.energy(1);
    game.act("p1", action);
    expect(game.card(action.card).zone).toBe("board");
  });
  it("retains the surcharge after losing the battlefield and expires at turn end", () => {
    const game = prepared([keeper, retreat]);
    cast(game, retreat, [[game.id("p1", unit, "board")]]);
    expect(game.state.battlefields[0].controller).toBeUndefined();
    fund(game, keeper);
    game.playerOne.expectFailure({ type: "play", card: game.id("p1", keeper, "hand") });
    end(game);
    expect(game.playerOne.state.nonTokenUnitCostIncrease).toBe(0);
    end(game);
    play(game, keeper);
    expect(game.playerOne.state.energy).toBe(0);
  });
  it("adds a surcharge for every duplicated hold trigger", () => {
    const game = prepared([keeper], [{ cardId: "unl-087-219", location: "battlefield:0" }]);
    expect(game.playerOne.state.nonTokenUnitCostIncrease).toBe(2);
    fund(game, keeper, "p1", 1);
    const action = { type: "play" as const, card: game.id("p1", keeper, "hand") };
    game.playerOne.expectFailure(action);
    game.playerOne.energy(1);
    game.act("p1", action);
    expect(game.playerOne.state.energy).toBe(0);
  });
});
