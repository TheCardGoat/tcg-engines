import { describe, expect, it } from "vitest";
import { RiftboundTestEngine, keyword, applyAction } from "./index.ts";
import type { PlayerFixture, PlayerId } from "./index.ts";

const recital = "unl-207-219",
  altar = "unl-208-219",
  waste = "unl-210-219",
  fortress = "unl-212-219",
  unit = "ogn-219-298",
  sprite = "unl-t07",
  big = "ogn-088-298",
  recruit = "ogn-271-298",
  retreat = "ogn-104-298",
  discipline = "ogn-058-298",
  flash = "ogs-011-024",
  sentry = "unl-111-219";
function setup(field: string, p1: PlayerFixture = {}, p2: PlayerFixture = {}) {
  const resources = () => Array.from({ length: 12 }, () => ({ cardId: "ogn-126-298" }));
  return new RiftboundTestEngine(
    {
      p1: { ...p1, board: [...resources(), ...(p1.board ?? [])] },
      p2: { ...p2, board: [...resources(), ...(p2.board ?? [])] },
    },
    [field, "ogn-297-298"],
  );
}

function end(game: RiftboundTestEngine) {
  game.asPlayer(game.state.turnPlayer).endTurn();
  game.settle({ triggerOrder: "listed" });
}
function cast(
  game: RiftboundTestEngine,
  cardId: string,
  targets: string[][],
  player: PlayerId = "p1",
) {
  if (game.state.priority !== player) game.pass();
  game.asPlayer(player).energy(cardId === retreat ? 1 : 2);
  game.asPlayer(player).play(game.id(player, cardId, "hand"), { targets });
  game.settle({ triggerOrder: "listed" });
}
function strength(game: RiftboundTestEngine, id: string) {
  return game.might(id);
}
function shield(game: RiftboundTestEngine, id: string) {
  return keyword(game.state, game.card(id), "shield");
}
function choose(game: RiftboundTestEngine, targets: string[][] = [], payCost = true) {
  game.asPlayer(game.state.prompt!.player).chooseTargets(targets, { payCost });
  game.settle({ triggerOrder: "listed" });
}

describe("Black Flame Altar", () => {
  it("grants Shield to both players' Temporary units here, adding Might only to defenders", () => {
    const game = setup(
      altar,
      { board: [{ cardId: sprite }] },
      { board: [{ cardId: sprite, location: "battlefield:0" }] },
    );
    const attacker = game.id("p1", sprite, "board"),
      defender = game.id("p2", sprite, "board");
    expect(shield(game, attacker)).toBe(0);
    expect(shield(game, defender)).toBe(1);
    expect(strength(game, defender)).toBe(3);
    game.playerOne.move([attacker], "battlefield:0");
    expect(shield(game, attacker)).toBe(1);
    expect(strength(game, attacker)).toBe(3);
    expect(strength(game, defender)).toBe(4);
  });
  it("does not grant Shield to ordinary units, or Temporary units elsewhere", () => {
    const game = setup(altar, {
      board: [
        { cardId: unit, location: "battlefield:0" },
        { cardId: sprite, location: "battlefield:1" },
      ],
    });
    expect(shield(game, game.id("p1", unit, "board"))).toBe(0);
    expect(shield(game, game.id("p1", sprite, "board"))).toBe(0);
  });
  it("grants Shield when Temporary is gained and removes it when the unit leaves", () => {
    const game = setup(altar, {
      hand: ["unl-165-219", flash],
      board: [{ cardId: unit, location: "battlefield:0" }],
    });
    const target = game.id("p1", unit, "board");
    game.playerOne.energy(2);
    game.playerOne.play(game.id("p1", "unl-165-219", "hand"), { targets: [[target]] });
    game.settle({ triggerOrder: "listed" });
    expect(shield(game, target)).toBe(1);
    cast(game, flash, [[target]]);
    expect(shield(game, target)).toBe(0);
  });
  it("stacks with existing Shield while Temporary's death trigger is suppressed", () => {
    const game = setup(altar, {
      hand: ["unl-165-219"],
      board: [
        { cardId: "unl-099-219", location: "battlefield:0" },
        { cardId: "unl-090-219", location: "battlefield:0" },
      ],
    });
    const target = game.id("p1", "unl-099-219", "board");
    game.playerOne.energy(2);
    game.playerOne.play(game.id("p1", "unl-165-219", "hand"), { targets: [[target]] });
    game.settle({ triggerOrder: "listed" });
    expect(shield(game, target)).toBe(3);
    end(game);
    end(game);
    expect(game.card(target).zone).toBe("board");
    expect(shield(game, target)).toBe(3);
  });
});

describe("Forbidding Waste", () => {
  it("reduces only a lone defender, only during combat", () => {
    const game = setup(
      waste,
      { hand: [flash], board: [{ cardId: unit }] },
      { board: [{ cardId: unit, location: "battlefield:0" }] },
    );
    const attacker = game.id("p1", unit, "board"),
      defender = game.id("p2", unit, "board");
    expect(strength(game, defender)).toBe(4);
    game.playerOne.move([attacker], "battlefield:0");
    expect(strength(game, attacker)).toBe(4);
    expect(strength(game, defender)).toBe(2);
    cast(game, flash, [[attacker]]);
    game.pass();
    game.pass();
    expect(strength(game, defender)).toBe(4);
  });
  it("counts other friendly units here, and updates when that companion leaves", () => {
    const game = setup(
      waste,
      { board: [{ cardId: big }] },
      {
        hand: [retreat],
        board: [
          { cardId: unit, location: "battlefield:0" },
          { cardId: unit, location: "battlefield:0" },
        ],
      },
    );
    const [defender, companion] = game.ids("p2", unit, "board");
    game.playerOne.move([game.id("p1", big, "board")], "battlefield:0");
    expect(strength(game, defender)).toBe(4);
    cast(game, retreat, [[companion]], "p2");
    expect(strength(game, defender)).toBe(2);
  });
  it("combines with printed Shield and ignores units at another location", () => {
    const game = setup(
      waste,
      { board: [{ cardId: big }] },
      {
        board: [
          { cardId: "unl-099-219", location: "battlefield:0" },
          { cardId: unit, location: "battlefield:1" },
        ],
      },
    );
    game.playerOne.move([game.id("p1", big, "board")], "battlefield:0");
    expect(strength(game, game.id("p2", "unl-099-219", "board"))).toBe(3);
  });
  it("zero Might does not kill an undamaged defender", () => {
    const game = setup(
      waste,
      { board: [{ cardId: unit }] },
      { board: [{ cardId: recruit, location: "battlefield:0" }] },
    );
    const defender = game.id("p2", recruit, "board");
    game.playerOne.move([game.id("p1", unit, "board")], "battlefield:0");
    expect(strength(game, defender)).toBe(0);
    expect(game.card(defender).zone).toBe("board");
  });
});

describe("Frozen Fortress", () => {
  for (const controller of ["p1", "p2", undefined] as const)
    it(`assigns its Beginning ability to ${controller ?? "the turn player when uncontrolled"}`, () => {
      const present = { board: [{ cardId: unit, location: "battlefield:0" as const }] };
      const game = setup(
        fortress,
        controller === "p1" ? present : {},
        controller === "p2" ? present : {},
      );
      game.playerOne.endTurn();
      expect(game.state.chain).toHaveLength(1);
      expect(game.state.chain[0].controller).toBe(controller ?? "p2");
      game.settle({ triggerOrder: "listed" });
      if (controller) expect(game.card(game.id(controller, unit, "board")).damage).toBe(1);
      expect(game.state.phase).toBe("main");
    });
  it("deals damage before scoring and prevents a dead lone unit from holding", () => {
    const game = setup(fortress, {}, { board: [{ cardId: recruit, location: "battlefield:0" }] });
    const target = game.id("p2", recruit, "board");
    end(game);
    expect(game.card(target).zone).toBe("removed");
    expect(game.playerTwo.state.points).toBe(0);
    expect(game.state.battlefields[0].controller).toBeUndefined();
  });
  it("can be responded to, and resolves with the same controller after serialization", () => {
    const game = setup(
      fortress,
      {},
      { hand: [discipline], board: [{ cardId: recruit, location: "battlefield:0" }] },
    );
    const target = game.id("p2", recruit, "board");
    game.playerOne.endTurn();
    const snapshot = JSON.parse(JSON.stringify(game.state));
    expect(applyAction(snapshot, snapshot.priority, { type: "pass" }).ok).toBe(true);
    cast(game, discipline, [[target]], "p2");
    expect(game.card(target)).toMatchObject({ zone: "board", damage: 1 });
    expect(game.playerTwo.state.points).toBe(1);
  });
  it("triggers on both players' turns and only damages units at its own location", () => {
    const game = setup(fortress, {
      board: [
        { cardId: unit, location: "battlefield:0" },
        { cardId: big, location: "battlefield:1" },
        { cardId: recruit },
      ],
    });
    const target = game.id("p1", unit, "board");
    end(game);
    expect(game.card(target).damage).toBe(1);
    end(game);
    expect(game.card(target).damage).toBe(1);
    expect(game.playerOne.state.points).toBe(2);
    expect(game.card(game.id("p1", big, "board")).damage).toBe(0);
    expect(game.card(game.id("p1", recruit, "board")).damage).toBe(0);
  });
  it("its damage is untargeted, so Alpha Wildclaw does not protect weaker units", () => {
    const game = setup(fortress, {
      board: [
        { cardId: "unl-057-219", location: "battlefield:0" },
        { cardId: unit, location: "battlefield:0" },
      ],
    });
    end(game);
    expect(game.card(game.id("p1", unit, "board")).damage).toBe(1);
    expect(game.card(game.id("p1", "unl-057-219", "board")).damage).toBe(1);
  });
});

describe("Amateur Recital", () => {
  for (const targetPlayer of ["p1", "p2"] as const)
    it(`may move ${targetPlayer}'s unit from any battlefield to that unit's base`, () => {
      const game = setup(
        recital,
        { board: [{ cardId: unit, location: "battlefield:0", ready: false }] },
        { board: [{ cardId: big, location: "battlefield:1", ready: false }] },
      );
      end(game);
      end(game);
      expect(game.state.prompt).toMatchObject({ type: "targets", player: "p1" });
      const target = game.id(targetPlayer, targetPlayer === "p1" ? unit : big, "board"),
        ready = game.card(target).ready;
      const action = game.playerOne.findSuggestedAction(
        (a) => a.type === "chooseTargets" && a.targets?.[0]?.includes(target),
      );
      expect(action).toBeDefined();
      choose(game, [[target]]);
      expect(game.card(target)).toMatchObject({ location: `${targetPlayer}:base`, ready });
      expect(game.playerOne.state.points).toBe(1);
    });
  it("can be declined and rejects a unit already in base", () => {
    const game = setup(recital, {
      board: [{ cardId: unit, location: "battlefield:0" }, { cardId: big }],
    });
    end(game);
    end(game);
    game.playerOne.expectFailure({
      type: "chooseTargets",
      targets: [[game.id("p1", big, "board")]],
    });
    choose(game, [], false);
    expect(game.card(game.id("p1", unit, "board")).location).toBe("battlefield:0");
  });
  it("respects Determined Sentry's movement restriction without undoing the hold", () => {
    const game = setup(recital, { board: [{ cardId: sentry, location: "battlefield:0" }] });
    end(game);
    end(game);
    const target = game.id("p1", sentry, "board");
    choose(game, [[target]]);
    expect(game.card(target).location).toBe("battlefield:0");
    expect(game.playerOne.state.points).toBe(1);
  });
  it("the player holding it controls the optional ability", () => {
    const game = setup(recital, {}, { board: [{ cardId: unit, location: "battlefield:0" }] });
    end(game);
    expect(game.state.prompt).toMatchObject({ type: "targets", player: "p2" });
    choose(game, [[game.id("p2", unit, "board")]]);
    expect(game.card(game.id("p2", unit, "board")).location).toBe("p2:base");
  });
});
