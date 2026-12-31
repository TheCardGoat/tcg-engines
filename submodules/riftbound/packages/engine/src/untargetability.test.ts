import { describe, expect, it } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import { RiftboundTestEngine, applyAction, suggestedActions } from "./index.ts";
import type { PlayerFixture, PlayerId } from "./index.ts";
const runner = "sfd-105-221",
  unit = "ogn-219-298",
  discipline = "ogn-058-298",
  reversal = "ogn-080-298";
const runes = {
  fury: "ogn-007-298",
  calm: "ogn-042-298",
  mind: "ogn-089-298",
  body: "ogn-126-298",
  chaos: "ogn-166-298",
  order: "ogn-214-298",
};
const resources = () =>
  Object.values(runes).flatMap((cardId) => Array.from({ length: 12 }, () => ({ cardId })));
function setup(p1: PlayerFixture = {}, p2: PlayerFixture = {}) {
  return new RiftboundTestEngine(
    {
      p1: { ...p1, board: [...resources(), ...(p1.board ?? [])] },
      p2: { ...p2, board: [...resources(), ...(p2.board ?? [])] },
    },
    ["ogn-278-298", "ogn-280-298"],
  );
}
function fund(game: RiftboundTestEngine, id: string, player: PlayerId = "p1") {
  const cost = getGameplayCard(id).cost;
  game.asPlayer(player).energy(cost.energy);
  if (cost.power) game.asPlayer(player).power(runes[cost.domains[0]], cost.power);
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

describe("Ruin Runner and untargetability", () => {
  it("rejects enemy spells atomically and omits them from suggested plays", () => {
    const game = setup({ hand: [discipline] }, { board: [{ cardId: runner }] });
    fund(game, discipline);
    const id = game.id("p2", runner),
      spell = game.id("p1", discipline);
    const before = game.state;
    game.playerOne.expectFailure({ type: "play", card: spell, targets: [[id]] });
    expect(game.state).toEqual(before);
    expect(
      [...suggestedActions(game.state, "p1")].filter((a) => a.type === "play" && a.card === spell),
    ).toEqual([]);
  });
  it("allows friendly spells even when the unit is owned by the opponent", () => {
    const game = setup({ hand: [discipline], board: [{ cardId: runner, owner: "p2" }] });
    const id = game.id("p1", runner),
      before = game.might(id);
    play(game, discipline, [[id]]);
    game.settle({ triggerOrder: "listed" });
    expect(game.might(id)).toBe(before + 2);
  });
  it("blocks its owner's spells when an opponent controls the unit", () => {
    const game = setup({ hand: [discipline] }, { board: [{ cardId: runner, owner: "p1" }] });
    fund(game, discipline);
    game.playerOne.expectFailure({
      type: "play",
      card: game.id("p1", discipline),
      targets: [[game.id("p2", runner)]],
    });
  });
  it.each(["ogn-017-298", "ogn-090-298"])(
    "rejects an enemy activated ability from %s without exhausting its source",
    (source) => {
      const game = setup(
        { board: [{ cardId: source }] },
        { board: [{ cardId: runner, location: "battlefield:0" }] },
      );
      const id = game.id("p1", source),
        target = game.id("p2", runner);
      const before = game.state;
      game.playerOne.expectFailure({ type: "activate", card: id, ability: 0, targets: [[target]] });
      expect(game.state).toEqual(before);
      expect(
        [...suggestedActions(game.state, "p1")].filter(
          (a) => a.type === "activate" && a.card === id,
        ),
      ).toEqual([]);
    },
  );
  it("removes protected units from trigger candidates and validates manual choices", () => {
    const game = setup(
      { hand: ["ogn-234-298"] },
      { board: [{ cardId: runner }, { cardId: unit }] },
    );
    play(game, "ogn-234-298");
    const protectedId = game.id("p2", runner),
      target = game.id("p2", unit);
    expect(game.state.prompt).toMatchObject({ type: "targets", candidates: [[target]] });
    game.playerOne.expectFailure({ type: "chooseTargets", targets: [[protectedId]] });
    game.playerOne.chooseTargets([[target]]);
    game.settle({ triggerOrder: "listed" });
    expect(game.card(target).zone).toBe("trash");
    expect(game.card(protectedId).zone).toBe("board");
  });
  it("drops a mandatory trigger when its only otherwise eligible target is protected", () => {
    const game = setup({ hand: ["ogn-234-298"] }, { board: [{ cardId: runner }] });
    play(game, "ogn-234-298");
    expect(game.state.prompt).toBeUndefined();
    expect(game.state.chain).toEqual([]);
    expect(game.card(game.id("p1", "ogn-234-298")).zone).toBe("board");
  });
  it("does not prevent enemy area damage", () => {
    const game = setup(
      { hand: ["ogn-133-298"] },
      { board: [{ cardId: runner, location: "battlefield:0" }] },
    );
    play(game, "ogn-133-298");
    game.settle({ triggerOrder: "listed" });
    expect(game.card(game.id("p2", runner)).damage).toBe(1);
  });
  it("does not prevent a resolution-time selection ordered by an enemy spell", () => {
    const game = setup({ hand: ["ogn-237-298"] }, { board: [{ cardId: runner }] });
    play(game, "ogn-237-298");
    game.settle({ triggerOrder: "listed" });
    const id = game.id("p2", runner);
    expect(game.state.prompt).toMatchObject({ type: "selectCards", player: "p2", options: [id] });
    game.playerTwo.chooseCards([id]);
    game.settle({ triggerOrder: "listed" });
    expect(game.card(id).zone).toBe("trash");
  });
  it("does not prevent using the unit as a non-targeted additional cost", () => {
    const game = setup({ hand: ["ogn-208-298"], board: [{ cardId: runner }] });
    fund(game, "ogn-208-298");
    const id = game.id("p1", runner);
    game.playerOne.play(game.id("p1", "ogn-208-298"), { costs: [[id]] });
    expect(game.card(id).zone).toBe("trash");
  });
  it("rechecks protection after spell control changes and still executes independent draws", () => {
    const game = setup(
      { hand: ["ogn-095-298"], board: [{ cardId: runner }] },
      { hand: [reversal] },
    );
    const id = game.id("p1", runner);
    play(game, "ogn-095-298", [[id]]);
    game.pass();
    play(game, reversal, [[game.id("p1", "ogn-095-298", "chain")]], "p2");
    game.settle({ triggerOrder: "listed" });
    // No replacement target exists: the stolen spell retains its now-illegal choice.
    expect(game.state.prompt).toBeUndefined();
    expect(game.card(id).stunned).toBeFalsy();
    expect(game.playerTwo.state.hand).toHaveLength(1);
    expect(game.playerTwo.state.deck).toHaveLength(19);
  });
  it("rejects remaking a stolen spell to target an enemy Ruin Runner", () => {
    const game = setup(
      { hand: [discipline], board: [{ cardId: runner }, { cardId: unit }] },
      { hand: [reversal] },
    );
    const id = game.id("p1", runner);
    play(game, discipline, [[id]]);
    game.pass();
    play(game, reversal, [[game.id("p1", discipline, "chain")]], "p2");
    game.settle({ triggerOrder: "listed" });
    expect(game.state.prompt?.type).toBe("spellChoices");
    game.playerTwo.expectFailure({ type: "remakeChoices", targets: [[id]] });
    const target = game.id("p1", unit);
    game.playerTwo.remakeChoices([[target]]);
    game.settle({ triggerOrder: "listed" });
    expect(game.might(target)).toBe(6);
  });
  it("a second control change restores a spell's legal target with serialized continuation", () => {
    const game = setup(
      { hand: [discipline, reversal], board: [{ cardId: runner }, { cardId: unit }] },
      { hand: [reversal] },
    );
    const id = game.id("p1", runner),
      before = game.might(id);
    play(game, discipline, [[id]]);
    const spell = game.id("p1", discipline, "chain");
    game.pass();
    play(game, reversal, [[spell]], "p2");
    game.settle({ triggerOrder: "listed" });
    game.playerTwo.keepChoices();
    game.pass();
    play(game, reversal, [[spell]], "p1");
    game.settle({ triggerOrder: "listed" });
    expect(game.state.prompt?.type).toBe("spellChoices");
    const state = game.state,
      action = { type: "keepChoices" as const };
    const replay = applyAction(JSON.parse(JSON.stringify(state)), "p1", action);
    game.act("p1", action);
    expect(replay.ok).toBe(true);
    if (replay.ok)
      expect(JSON.parse(JSON.stringify(replay.state))).toEqual(
        JSON.parse(JSON.stringify(game.state)),
      );
    game.settle({ triggerOrder: "listed" });
    expect(game.might(id)).toBe(before + 2);
  });
  it("does not prevent combat damage assignment", () => {
    const game = setup(
      { board: [{ cardId: "ogn-088-298" }] },
      { board: [{ cardId: runner, location: "battlefield:0" }] },
    );
    const attacker = game.id("p1", "ogn-088-298"),
      defender = game.id("p2", runner);
    game.playerOne.move([attacker], "battlefield:0");
    game.pass();
    game.pass();
    expect(game.state.prompt?.type).toBe("damage");
    game.playerOne.assignDamage([defender]);
    game.playerTwo.assignDamage([attacker]);
    expect(game.card(defender).zone).toBe("trash");
    expect(game.card(attacker).zone).toBe("board");
  });
  it("its board-only protection does not block targeting it in trash", () => {
    const game = setup({
      board: [{ cardId: "sfd-035-221", location: "battlefield:0" }],
      trash: [runner],
    });
    game.playerOne.endTurn();
    game.playerTwo.endTurn();
    const id = game.id("p1", runner, "trash");
    expect(game.state.prompt).toMatchObject({ type: "targets", candidates: [[id]] });
    game.playerOne.chooseTargets([[id]]);
    game.settle({ triggerOrder: "listed" });
    expect(game.card(id).zone).toBe("hand");
  });
});
