import { testRunes as runeIds, runeBoard } from "./test-fixtures.ts";
import { describe, expect, it } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import { RiftboundTestEngine } from "./index.ts";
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

function oneDamage(game: RiftboundTestEngine) {
  play(game, "ogn-133-298");
  game.pass();
  game.pass();
}

describe("delayed damage triggers", () => {
  it("Guillotine as the first card waits for damage, then creates a reactable one-shot kill", () => {
    const game = new RiftboundTestEngine(
      {
        p1: { hand: ["ogn-254-298", "ogn-133-298"], board: runeBoard(12) },
        p2: { board: [{ cardId: "ogn-219-298", location: "battlefield:0" }] },
      },
      fields,
    );
    const victim = game.id("p2", "ogn-219-298");
    play(game, "ogn-254-298", [[victim]]);
    game.settle({ triggerOrder: "listed" });
    expect(game.card(victim).zone).toBe("board");
    expect(game.state.delayedTriggers).toHaveLength(1);
    oneDamage(game);
    expect(game.card(victim)).toMatchObject({ zone: "board", damage: 1 });
    expect(game.state.chain).toHaveLength(1);
    expect(game.state.delayedTriggers).toEqual([]);
    game.settle({ triggerOrder: "listed" });
    expect(game.card(victim).zone).toBe("trash");
  });

  it("Legion kills immediately when another card was finalized, including a countered card", () => {
    const game = new RiftboundTestEngine(
      {
        p1: { hand: ["ogn-095-298", "ogn-254-298"], board: runeBoard(12) },
        p2: { hand: ["ogn-045-298"], board: [...runeBoard(12), { cardId: "ogn-219-298" }] },
      },
      fields,
    );
    const victim = game.id("p2", "ogn-219-298", "board"),
      first = game.id("p1", "ogn-095-298");
    play(game, "ogn-095-298", [[victim]]);
    game.pass();
    play(game, "ogn-045-298", [[first]], "p2");
    game.settle({ triggerOrder: "listed" });
    play(game, "ogn-254-298", [[victim]]);
    game.settle({ triggerOrder: "listed" });
    expect(game.card(victim).zone).toBe("trash");
    expect(game.state.delayedTriggers ?? []).toEqual([]);
  });

  it("Legion can become active from its controller's reaction before Guillotine resolves", () => {
    const game = new RiftboundTestEngine(
      {
        p1: { hand: ["ogn-254-298", "ogn-095-298"], board: runeBoard(12) },
        p2: { board: [{ cardId: "ogn-219-298" }] },
      },
      fields,
    );
    const victim = game.id("p2", "ogn-219-298");
    play(game, "ogn-254-298", [[victim]]);
    play(game, "ogn-095-298", [[victim]]);
    game.settle({ triggerOrder: "listed" });
    expect(game.card(victim).zone).toBe("trash");
    expect(game.state.delayedTriggers ?? []).toEqual([]);
  });

  it("Guillotine's delayed kill can be evaded by returning the damaged unit in reaction", () => {
    const game = new RiftboundTestEngine(
      {
        p1: { hand: ["ogn-254-298", "ogn-133-298"], board: runeBoard(12) },
        p2: {
          hand: ["ogn-104-298"],
          board: [...runeBoard(12), { cardId: "ogn-219-298", location: "battlefield:0" }],
        },
      },
      fields,
    );
    const victim = game.id("p2", "ogn-219-298", "board");
    play(game, "ogn-254-298", [[victim]]);
    game.settle({ triggerOrder: "listed" });
    oneDamage(game);
    game.pass();
    play(game, "ogn-104-298", [[victim]], "p2");
    game.settle({ triggerOrder: "listed" });
    expect(game.card(victim).zone).toBe("hand");
    expect(game.state.delayedTriggers).toEqual([]);
  });

  it("the same delayed Guillotine does not trigger twice when more damage is dealt before its kill resolves", () => {
    const game = new RiftboundTestEngine(
      {
        p1: { hand: ["ogn-254-298", "ogn-133-298", "ogn-133-298"], board: runeBoard(12) },
        p2: { board: [{ cardId: "ogn-049-298", location: "battlefield:0" }] },
      },
      fields,
    );
    const victim = game.id("p2", "ogn-049-298");
    play(game, "ogn-254-298", [[victim]]);
    game.settle({ triggerOrder: "listed" });
    oneDamage(game);
    oneDamage(game);
    expect(game.card(victim).damage).toBe(2);
    expect(game.state.chain).toHaveLength(1);
    game.settle({ triggerOrder: "listed" });
    expect(
      game.state.events.filter((event) => event.type === "killed" && event.card === victim),
    ).toHaveLength(1);
  });

  it("prevented spell damage does not consume a delayed kill", () => {
    const game = new RiftboundTestEngine(
      {
        p1: { hand: ["ogn-254-298", "ogn-145-298", "ogn-133-298"], board: runeBoard(12) },
        p2: { board: [{ cardId: "ogn-219-298", location: "battlefield:0" }] },
      },
      fields,
    );
    const victim = game.id("p2", "ogn-219-298");
    play(game, "ogn-254-298", [[victim]]);
    game.settle({ triggerOrder: "listed" });
    play(game, "ogn-145-298");
    game.settle({ triggerOrder: "listed" });
    oneDamage(game);
    game.settle({ triggerOrder: "listed" });
    expect(game.card(victim)).toMatchObject({ zone: "board", damage: 0 });
    expect(game.state.delayedTriggers).toHaveLength(1);
  });

  it("Guillotine tracks the targeted incarnation, not a unit banished and replayed by Portal Rescue", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["ogn-254-298", "ogn-102-298", "ogn-133-298", "ogn-173-298"],
          board: [...runeBoard(12), { cardId: "ogn-219-298", location: "battlefield:0" }],
        },
      },
      fields,
    );
    const unit = game.id("p1", "ogn-219-298", "board");
    play(game, "ogn-254-298", [[unit]]);
    game.settle({ triggerOrder: "listed" });
    play(game, "ogn-102-298", [[unit]]);
    game.settle({ triggerOrder: "listed" });
    game.playerOne.play(unit);
    fund(game, "ogn-173-298");
    game.playerOne.play(game.id("p1", "ogn-173-298"), {
      targets: [[unit]],
      destinations: ["battlefield:0"],
    });
    game.settle({ triggerOrder: "listed" });
    game.pass();
    game.pass();
    oneDamage(game);
    game.settle({ triggerOrder: "listed" });
    expect(game.card(unit)).toMatchObject({ zone: "board", damage: 1 });
  });

  it("Imperial Decree observes every damaged unit, including friendly units, without choosing them", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["ogn-221-298", "ogn-133-298"],
          board: [...runeBoard(12), { cardId: "ogn-219-298", location: "battlefield:0" }],
        },
        p2: { board: [{ cardId: "ogn-013-298", location: "battlefield:1" }] },
      },
      fields,
    );
    const ally = game.id("p1", "ogn-219-298", "board"),
      enemy = game.id("p2", "ogn-013-298");
    play(game, "ogn-221-298");
    game.settle({ triggerOrder: "listed" });
    oneDamage(game);
    expect(game.card(ally).damage).toBe(1);
    expect(game.card(enemy).damage).toBe(1);
    expect(game.state.prompt?.type).toBe("orderTriggers");
    const powerBefore = game.playerOne.state.power;
    game.settle({ triggerOrder: "listed" });
    expect(game.card(ally).zone).toBe("trash");
    expect(game.card(enemy).zone).toBe("trash");
    expect(game.playerOne.state.power).toEqual(powerBefore); // Implied subject does not incur Deflect.
    expect(game.state.delayedTriggers).toHaveLength(1);
  });

  it("Imperial Decree remains active for units played after it resolved", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["ogn-221-298", "ogn-219-298", "ogn-173-298", "ogn-133-298"],
          board: runeBoard(12),
        },
      },
      fields,
    );
    play(game, "ogn-221-298");
    game.settle({ triggerOrder: "listed" });
    play(game, "ogn-219-298");
    const unit = game.id("p1", "ogn-219-298", "board");
    fund(game, "ogn-173-298");
    game.playerOne.play(game.id("p1", "ogn-173-298"), {
      targets: [[unit]],
      destinations: ["battlefield:0"],
    });
    game.settle({ triggerOrder: "listed" });
    game.pass();
    game.pass();
    oneDamage(game);
    game.settle({ triggerOrder: "listed" });
    expect(game.card(unit).zone).toBe("trash");
  });

  it("Imperial Decree triggers from combat damage after both sides have dealt damage", () => {
    const game = new RiftboundTestEngine(
      {
        p1: { hand: ["ogn-221-298"], board: [...runeBoard(12), { cardId: "ogn-219-298" }] },
        p2: { board: [{ cardId: "ogn-049-298", location: "battlefield:0" }] },
      },
      fields,
    );
    const attacker = game.id("p1", "ogn-219-298", "board"),
      defender = game.id("p2", "ogn-049-298");
    play(game, "ogn-221-298");
    game.settle({ triggerOrder: "listed" });
    game.playerOne.move([attacker], "battlefield:0");
    game.pass();
    game.pass();
    game.playerOne.assignDamage([defender]);
    game.playerTwo.assignDamage([attacker]);
    expect(game.card(attacker).zone).toBe("trash");
    expect(game.card(defender).zone).toBe("board");
    expect(game.state.events.filter((event) => event.type === "combatDamage")).toHaveLength(2);
    game.settle({ triggerOrder: "listed" });
    expect(game.card(defender).zone).toBe("trash");
    expect(game.state.battlefields[0].controller).toBeUndefined();
  });

  it("Imperial Decree triggers from a unit's ability damage", () => {
    const game = new RiftboundTestEngine(
      {
        p1: { hand: ["ogn-221-298"], board: [...runeBoard(12), { cardId: "ogn-148-298" }] },
        p2: { board: [{ cardId: "ogn-049-298", location: "battlefield:0" }] },
      },
      fields,
    );
    const attacker = game.id("p1", "ogn-148-298"),
      defender = game.id("p2", "ogn-049-298");
    play(game, "ogn-221-298");
    game.settle({ triggerOrder: "listed" });
    game.playerOne.move([attacker], "battlefield:0");
    game.settle({ triggerOrder: "listed" });
    expect(game.card(defender).zone).toBe("trash");
  });

  it("delayed damage effects expire before the next player's turn", () => {
    const game = new RiftboundTestEngine(
      {
        p1: { hand: ["ogn-221-298"], board: runeBoard(12) },
        p2: {
          hand: ["ogn-133-298"],
          board: [...runeBoard(12), { cardId: "ogn-219-298", location: "battlefield:0" }],
        },
      },
      fields,
    );
    const unit = game.id("p2", "ogn-219-298", "board");
    play(game, "ogn-221-298");
    game.settle({ triggerOrder: "listed" });
    game.playerOne.endTurn();
    game.settle({ triggerOrder: "listed" });
    expect(game.state.delayedTriggers).toEqual([]);
    play(game, "ogn-133-298", [], "p2");
    game.settle({ triggerOrder: "listed" });
    expect(game.card(unit)).toMatchObject({ zone: "board", damage: 1 });
  });
});

describe("delayed end-of-turn triggers", () => {
  it("Targon's Peak chooses runes at end of turn and survives losing the battlefield", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["ogn-104-298"],
          board: [...runeBoard(12), { cardId: "ogn-219-298" }],
          runeDeck: [runeIds.body],
        },
      },
      ["ogn-289-298", "ogn-297-298"],
    );
    const unit = game.id("p1", "ogn-219-298", "board");
    game.playerOne.move([unit], "battlefield:0");
    game.pass();
    game.pass();
    game.settle({ triggerOrder: "listed" });
    expect(game.state.delayedTriggers).toHaveLength(1);
    expect(game.state.prompt).toBeUndefined();
    play(game, "ogn-104-298", [[unit]]);
    game.settle({ triggerOrder: "listed" });
    expect(game.state.battlefields[0].controller).toBeUndefined();
    const newRune = game.ids("p1", runeIds.body, "board").find((id) => !game.card(id).ready)!;
    expect(newRune).toBeDefined();
    game.playerOne.endTurn();
    expect(game.state.prompt?.type).toBe("targets");
    game.playerOne.chooseTargets([[newRune]]);
    game.settle({ triggerOrder: "listed" });
    expect(game.card(newRune).ready).toBe(true);
    expect(game.state.turnPlayer).toBe("p2");
    expect(game.state.delayedTriggers).toEqual([]);
  });

  it("a rune recycled in reaction to Targon's Peak is no longer a legal ready target", () => {
    const game = new RiftboundTestEngine(
      { p1: { board: [...runeBoard(12), { cardId: "ogn-219-298" }] } },
      ["ogn-289-298", "ogn-297-298"],
    );
    const [first, second] = game.ids("p1", runeIds.body, "board");
    game.playerOne.move([game.id("p1", "ogn-219-298", "board")], "battlefield:0");
    game.pass();
    game.pass();
    game.settle({ triggerOrder: "listed" });
    game.playerOne.rune(first, "energy");
    game.playerOne.rune(second, "energy");
    game.playerOne.endTurn();
    game.playerOne.chooseTargets([[first, second]]);
    game.playerOne.rune(first, "power");
    game.settle({ triggerOrder: "listed" });
    expect(game.card(first)).toMatchObject({ zone: "runeDeck", ready: false });
    expect(game.card(second)).toMatchObject({ zone: "board", ready: true });
  });

  it("Targon's Peak permits choosing no runes or enemy runes, but rejects more than two", () => {
    const game = new RiftboundTestEngine(
      {
        p1: { board: [...runeBoard(12), { cardId: "ogn-219-298" }] },
        p2: { board: [{ cardId: runeIds.body }] },
      },
      ["ogn-289-298", "ogn-297-298"],
    );
    game.playerOne.move([game.id("p1", "ogn-219-298", "board")], "battlefield:0");
    game.pass();
    game.pass();
    game.settle({ triggerOrder: "listed" });
    game.playerOne.endTurn();
    game.playerOne.expectFailure({
      type: "chooseTargets",
      targets: [game.ids("p1", runeIds.body, "board").slice(0, 3)],
    });
    expect(
      game.attempt("p1", { type: "chooseTargets", targets: [[game.id("p2", runeIds.body)]] }).ok,
    ).toBe(true);
    game.playerOne.chooseTargets([[]]);
    game.settle({ triggerOrder: "listed" });
    expect(game.state.turnPlayer).toBe("p2");
  });
});
