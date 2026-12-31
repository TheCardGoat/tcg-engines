import { describe, expect, it } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import { RiftboundTestEngine, applyAction, projectGame } from "./index.ts";
import type { PlayerFixture, PlayerId, Location } from "./index.ts";
const vex = "unl-150-219",
  lullaby = "unl-190-219",
  unit = "ogn-219-298",
  rearguard = "ogn-010-298",
  discipline = "ogn-058-298",
  retreat = "ogn-104-298",
  flash = "ogs-011-024",
  windwall = "ogn-064-298",
  reversal = "ogn-080-298";
const runes = {
  fury: "ogn-007-298",
  calm: "ogn-042-298",
  mind: "ogn-089-298",
  body: "ogn-126-298",
  chaos: "ogn-166-298",
  order: "ogn-214-298",
};
function setup(p1: PlayerFixture = {}, p2: PlayerFixture = {}) {
  const resources = () =>
    Object.values(runes).flatMap((cardId) => Array.from({ length: 12 }, () => ({ cardId })));
  return new RiftboundTestEngine(
    {
      p1: { ...p1, board: [...resources(), ...(p1.board ?? [])] },
      p2: { ...p2, board: [...resources(), ...(p2.board ?? [])] },
    },
    ["ogn-278-298", "ogn-297-298"],
  );
}

function fund(game: RiftboundTestEngine, cardId: string, player: PlayerId = "p1") {
  const cost = getGameplayCard(cardId).cost;
  game.asPlayer(player).energy(cost.energy);
  if (cost.power) game.asPlayer(player).power(runes[cost.domains[0]], cost.power);
}
function start(
  game: RiftboundTestEngine,
  cardId: string,
  targets: string[][] = [],
  player: PlayerId = "p1",
) {
  if (game.state.priority !== player) game.pass();
  fund(game, cardId, player);
  game.asPlayer(player).play(game.id(player, cardId, "hand"), { targets });
}
function cast(
  game: RiftboundTestEngine,
  cardId: string,
  targets: string[][] = [],
  player: PlayerId = "p1",
) {
  start(game, cardId, targets, player);
  game.settle({ triggerOrder: "listed" });
}
function end(game: RiftboundTestEngine) {
  game.asPlayer(game.state.turnPlayer).endTurn();
  game.settle({ triggerOrder: "listed" });
}
function readyUnit(game: RiftboundTestEngine, location: Location = "p2:base") {
  const target = game.id("p2", rearguard, "hand");
  game.playerTwo.energy(3);
  game.playerTwo.power(runes.fury, 1);
  game.playerTwo.play(target, { location, accelerate: true });
  return target;
}

describe("Lilting Lullaby", () => {
  function locked(extra: string[] = [], board: PlayerFixture["board"] = []) {
    const game = setup(
      { hand: [discipline, ...extra], board: [{ cardId: unit }, ...board] },
      { hand: [lullaby] },
    );
    const target = game.id("p1", unit, "board");
    start(game, discipline, [[target]]);
    const spell = game.id("p1", discipline, "chain");
    cast(game, lullaby, [[spell]], "p2");
    return { game, target, spell };
  }
  it("counters the spell and prevents only its controller from playing spells", () => {
    const { game, target, spell } = locked([retreat]);
    expect(game.card(spell).zone).toBe("trash");
    expect(game.playerOne.state).toMatchObject({ cannotPlaySpells: true });
    expect(game.playerTwo.state.cannotPlaySpells).not.toBe(true);
    game.playerOne.energy(1);
    const action = {
      type: "play" as const,
      card: game.id("p1", retreat, "hand"),
      targets: [[target]],
    };
    game.playerOne.expectFailure(action);
    expect(applyAction(JSON.parse(JSON.stringify(game.state)), "p1", action).ok).toBe(false);
    expect(
      game.playerOne.hasSuggestedAction((a) => a.type === "play" && a.card === action.card),
    ).toBe(false);
    expect(projectGame(game.state, "p2").players.p1.cannotPlaySpells).toBe(true);
  });
  it("permits units, gear, abilities, and ordinary movement", () => {
    const { game, target } = locked([rearguard, "ogn-032-298"], [{ cardId: "ogs-014-024" }]);
    const resourceUnit = game.id("p1", "ogs-014-024", "board");
    cast(game, rearguard);
    cast(game, "ogn-032-298");
    game.playerOne.activate(resourceUnit, 0);
    expect(game.playerOne.state.spellEnergy).toBe(2);
    game.playerOne.move([target], "battlefield:0");
    expect(game.card(target).location).toBe("battlefield:0");
  });
  it("does not counter a spell that was already on the chain below the chosen one", () => {
    const game = setup(
      { hand: [discipline, retreat], board: [{ cardId: unit }] },
      { hand: [lullaby] },
    );
    const target = game.id("p1", unit, "board");
    start(game, discipline, [[target]]);
    start(game, retreat, [[target]]);
    cast(game, lullaby, [[game.id("p1", retreat, "chain")]], "p2");
    expect(game.playerOne.state.cannotPlaySpells).toBe(true);
    expect(game.playerOne.state.cardsDrawnThisTurn).toBe(1);
    expect(game.card(target).zone).toBe("board");
  });
  it("expires at the end of the current turn", () => {
    const { game, target } = locked([retreat]);
    end(game);
    end(game);
    expect(game.playerOne.state.cannotPlaySpells).toBe(false);
    cast(game, retreat, [[target]]);
    expect(game.card(target).zone).toBe("hand");
  });
  it("allows self-targeting and locks the player whose spell was countered", () => {
    const game = setup({ hand: [discipline, lullaby], board: [{ cardId: unit }] });
    start(game, discipline, [[game.id("p1", unit, "board")]]);
    cast(game, lullaby, [[game.id("p1", discipline, "chain")]]);
    expect(game.playerOne.state.cannotPlaySpells).toBe(true);
    expect(game.playerTwo.state.cannotPlaySpells).not.toBe(true);
  });
  it("uses the targeted spell's controller at resolution, after a control change", () => {
    const game = setup(
      { hand: [discipline], board: [{ cardId: unit }] },
      { hand: [lullaby, reversal] },
    );
    start(game, discipline, [[game.id("p1", unit, "board")]]);
    const spell = game.id("p1", discipline, "chain");
    start(game, lullaby, [[spell]], "p2");
    cast(game, reversal, [[spell]], "p2");
    expect(game.state.prompt?.type).toBe("spellChoices");
    game.playerTwo.keepChoices();
    game.settle({ triggerOrder: "listed" });
    expect(game.playerOne.state.cannotPlaySpells).not.toBe(true);
    expect(game.playerTwo.state.cannotPlaySpells).toBe(true);
    expect(game.card(spell).zone).toBe("trash");
  });
  for (const counterOriginal of [false, true])
    it(`does not impose a lock if ${counterOriginal ? "its target disappears" : "Lullaby is countered"}`, () => {
      const game = setup(
        { hand: [discipline, windwall], board: [{ cardId: unit }] },
        { hand: [lullaby] },
      );
      start(game, discipline, [[game.id("p1", unit, "board")]]);
      const spell = game.id("p1", discipline, "chain");
      start(game, lullaby, [[spell]], "p2");
      cast(game, windwall, [[counterOriginal ? spell : game.id("p2", lullaby, "chain")]]);
      expect(game.playerOne.state.cannotPlaySpells).not.toBe(true);
      expect(game.playerOne.state.cardsDrawnThisTurn ?? 0).toBe(counterOriginal ? 0 : 1);
    });
  it("prevents a free pending spell play from Ava without removing it from hand", () => {
    const game = setup(
      { hand: [discipline, "unl-042-219"], board: [{ cardId: "ogn-107-298" }] },
      { hand: [lullaby], board: [{ cardId: unit, location: "battlefield:0" }] },
    );
    start(game, discipline, [[game.id("p1", "ogn-107-298", "board")]]);
    cast(game, lullaby, [[game.id("p1", discipline, "chain")]], "p2");
    game.playerOne.power(runes.mind, 1);
    game.playerOne.move([game.id("p1", "ogn-107-298", "board")], "battlefield:0");
    game.playerOne.chooseTargets([], { payCost: true });
    game.settle({ triggerOrder: "listed" });
    const spell = game.id("p1", "unl-042-219", "hand");
    game.playerOne.chooseCards([spell]);
    game.settle({ triggerOrder: "listed" });
    expect(game.card(spell).zone).toBe("hand");
    expect(game.state.pendingPlays ?? []).toHaveLength(0);
    expect(game.state.prompt).toBeUndefined();
    expect(game.playerOne.state.cannotPlaySpells).toBe(true);
  });
});

describe("Vex, Apathetic", () => {
  it("stuns an accelerated enemy play and forbids its controller's standard movement until end of turn", () => {
    const game = setup(
      { board: [{ cardId: vex, location: "battlefield:0" }] },
      { hand: [rearguard] },
    );
    end(game);
    const target = readyUnit(game);
    game.settle({ triggerOrder: "listed" });
    expect(game.card(target)).toMatchObject({
      ready: true,
      stunned: true,
      cannotMoveBy: ["p2"],
    });
    const action = {
      type: "move" as const,
      cards: [target],
      destination: "battlefield:1" as const,
    };
    game.playerTwo.expectFailure(action);
    expect(applyAction(JSON.parse(JSON.stringify(game.state)), "p2", action).ok).toBe(false);
    expect(
      game.playerTwo.hasSuggestedAction((a) => a.type === "move" && a.cards.includes(target)),
    ).toBe(false);
    end(game);
    end(game);
    game.act("p2", action);
    expect(game.card(target).location).toBe("battlefield:1");
  });
  it("negates its opponent's Flash only for the restricted unit", () => {
    const game = setup(
      { board: [{ cardId: vex, location: "battlefield:0" }] },
      { hand: [rearguard, flash], board: [{ cardId: unit, location: "battlefield:1" }] },
    );
    end(game);
    const target = readyUnit(game, "battlefield:1");
    game.settle({ triggerOrder: "listed" });
    const other = game.id("p2", unit, "board");
    cast(game, flash, [[target, other]], "p2");
    expect(game.card(target).location).toBe("battlefield:1");
    expect(game.card(other).location).toBe("p2:base");
  });
  it("also observes opponent token plays, but allows another player to move that unit", () => {
    const game = setup({
      hand: ["unl-130-219", "ogn-043-298"],
      board: [{ cardId: vex, location: "battlefield:0" }],
    });
    cast(game, "unl-130-219");
    expect(game.state.prompt).toMatchObject({ type: "token", player: "p2" });
    game.playerTwo.chooseLocation("p2:base");
    game.settle({ triggerOrder: "listed" });
    const target = game.id("p2", "unl-t02", "board");
    expect(game.card(target)).toMatchObject({ stunned: true, cannotMoveBy: ["p2"] });
    fund(game, "ogn-043-298");
    game.playerOne.power(runes.body, 1);
    game.playerOne.play(game.id("p1", "ogn-043-298", "hand"), {
      targets: [[target]],
      destinations: ["battlefield:1"],
    });
    game.settle({ triggerOrder: "listed" });
    expect(game.card(target).location).toBe("battlefield:1");
  });
  it("does not trigger from base or for its controller's own unit play", () => {
    const game = setup({ board: [{ cardId: vex }] }, { hand: [rearguard] });
    end(game);
    const target = readyUnit(game);
    game.settle({ triggerOrder: "listed" });
    expect(game.card(target).stunned).toBe(false);
    expect(game.card(target).cannotMoveBy ?? []).toEqual([]);
    const own = setup({ hand: [rearguard], board: [{ cardId: vex, location: "battlefield:0" }] });
    cast(own, rearguard);
    expect(own.card(own.id("p1", rearguard, "board")).stunned).toBe(false);
  });
  it("a queued restriction still resolves after Vex leaves", () => {
    const game = setup(
      { hand: [retreat], board: [{ cardId: vex, location: "battlefield:0" }] },
      { hand: [rearguard] },
    );
    end(game);
    const target = readyUnit(game);
    cast(game, retreat, [[game.id("p1", vex, "board")]]);
    expect(game.card(target)).toMatchObject({ stunned: true, cannotMoveBy: ["p2"] });
  });
  it("does not follow a unit that returns to hand before the trigger resolves", () => {
    const game = setup(
      { board: [{ cardId: vex, location: "battlefield:0" }] },
      { hand: [rearguard, retreat] },
    );
    end(game);
    const target = readyUnit(game);
    cast(game, retreat, [[target]], "p2");
    expect(game.card(target)).toMatchObject({
      zone: "hand",
      stunned: false,
      cannotMoveBy: [],
    });
  });
  it("does not prevent a death replacement from recalling the restricted unit", () => {
    const game = setup(
      { board: [{ cardId: vex, location: "battlefield:0" }] },
      {
        hand: [rearguard, "ogn-229-298"],
        board: [{ cardId: unit, location: "battlefield:1" }, { cardId: "ogn-077-298" }],
      },
    );
    end(game);
    const target = readyUnit(game, "battlefield:1");
    game.settle({ triggerOrder: "listed" });
    cast(game, "ogn-229-298", [[target]], "p2");
    expect(game.card(target)).toMatchObject({
      zone: "board",
      location: "p2:base",
      cannotMoveBy: ["p2"],
    });
  });
  it("multiple copies do not create duplicate player prohibitions", () => {
    const game = setup(
      {
        board: [
          { cardId: vex, location: "battlefield:0" },
          { cardId: vex, location: "battlefield:0" },
        ],
      },
      { hand: [rearguard] },
    );
    end(game);
    const target = readyUnit(game);
    game.settle({ triggerOrder: "listed" });
    expect(game.card(target).cannotMoveBy).toEqual(["p2"]);
  });
});
