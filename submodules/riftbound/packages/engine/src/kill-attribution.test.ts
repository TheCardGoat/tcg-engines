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

describe("kill attribution and reflexive triggers", () => {
  it("Disintegrate permits a Reaction after its kill but before its reflexive draw", () => {
    const game = new RiftboundTestEngine(
      {
        p1: { hand: ["ogn-005-298", "ogn-083-298"], board: runeBoard(12) },
        p2: { board: [{ cardId: "ogn-219-298", location: "battlefield:0", damage: 1 }] },
      },
      fields,
    );
    const victim = game.id("p2", "ogn-219-298", "board");
    play(game, "ogn-005-298", [[victim]]);
    game.pass();
    game.pass();
    expect(game.state.cards[victim].zone).toBe("trash");
    expect(game.state.players.p1.hand).toHaveLength(1);
    expect(game.state.chain).toHaveLength(1);
    play(game, "ogn-083-298");
    game.pass();
    game.pass();
    expect(game.state.players.p1.hand).toHaveLength(2);
    expect(game.state.chain).toHaveLength(1);
    game.settle({ triggerOrder: "listed" });
    expect(game.state.players.p1.hand).toHaveLength(3);
  });
  it("Disintegrate draws from a separate chain item after its target actually dies", () => {
    const game = new RiftboundTestEngine(
      {
        p1: { hand: ["ogn-005-298"], board: runeBoard(12) },
        p2: { board: [{ cardId: "ogn-219-298", location: "battlefield:0", damage: 1 }] },
      },
      fields,
    );
    const victim = game.id("p2", "ogn-219-298");
    const spell = game.id("p1", "ogn-005-298");
    play(game, "ogn-005-298", [[victim]]);
    game.pass();
    game.pass();
    expect(game.card(victim).zone).toBe("trash");
    expect(game.card(spell).zone).toBe("trash");
    expect(game.playerOne.state.hand).toHaveLength(0);
    expect(game.state.chain).toHaveLength(1);
    expect(game.state.events.find((e) => e.type === "killed" && e.card === victim)).toMatchObject({
      actor: "p1",
      source: spell,
      spell: true,
    });
    game.settle({ triggerOrder: "listed" });
    expect(game.playerOne.state.hand).toHaveLength(1);
  });

  it("a later spell's kill does not give a nonlethal Disintegrate a draw", () => {
    const game = new RiftboundTestEngine(
      {
        p1: { hand: ["ogn-005-298", "ogn-229-298"], board: runeBoard(12) },
        p2: { board: [{ cardId: "ogn-049-298", location: "battlefield:0" }] },
      },
      fields,
    );
    const victim = game.id("p2", "ogn-049-298");
    play(game, "ogn-005-298", [[victim]]);
    game.settle({ triggerOrder: "listed" });
    expect(game.card(victim)).toMatchObject({ zone: "board", damage: 3 });
    play(game, "ogn-229-298", [[victim]]);
    game.settle({ triggerOrder: "listed" });
    expect(game.card(victim).zone).toBe("trash");
    expect(game.playerOne.state.hand).toHaveLength(0);
  });

  it("a replacement death prevents both Disintegrate's draw and Phoenix's trigger", () => {
    const game = new RiftboundTestEngine(
      {
        p1: { hand: ["ogn-005-298"], trash: ["ogn-037-298"], board: runeBoard(12) },
        p2: {
          hand: ["ogs-020-024"],
          board: [
            ...runeBoard(12),
            { cardId: "ogn-219-298", location: "battlefield:0", damage: 1 },
          ],
        },
      },
      fields,
    );
    const victim = game.id("p2", "ogn-219-298", "board");
    play(game, "ogn-005-298", [[victim]]);
    game.pass();
    play(game, "ogs-020-024", [[victim]], "p2");
    game.settle({ triggerOrder: "listed" });
    expect(game.card(victim)).toMatchObject({
      zone: "board",
      location: "p2:base",
      damage: 0,
    });
    expect(game.state.prompt).toBeUndefined();
    expect(game.playerOne.state.hand).toHaveLength(0);
    expect(game.state.events.filter((e) => e.type === "killed")).toHaveLength(0);
  });

  it("Phoenix pays its trigger before reactions and then plays from trash ignoring printed cost", () => {
    const game = new RiftboundTestEngine(
      {
        p1: { hand: ["ogn-229-298"], trash: ["ogn-037-298"], board: runeBoard(12) },
        p2: { board: [{ cardId: "ogn-219-298" }] },
      },
      fields,
    );
    const phoenix = game.id("p1", "ogn-037-298", "trash");
    play(game, "ogn-229-298", [[game.id("p2", "ogn-219-298")]]);
    game.settle({ triggerOrder: "listed" });
    expect(game.state.prompt?.type).toBe("targets");
    game.playerOne.expectFailure({ type: "chooseTargets", targets: [] });
    game.playerOne.energy(1);
    game.playerOne.power(runeIds.fury);
    game.playerOne.chooseTargets([]);
    expect(game.card(phoenix).zone).toBe("trash");
    expect(game.playerOne.state.energy).toBe(0);
    expect(game.playerOne.state.power.fury).toBe(0);
    expect(game.state.chain).toHaveLength(1);
    game.settle({ triggerOrder: "listed" });
    expect(game.state.prompt).toMatchObject({ type: "finalizePlay", player: "p1" });
    game.playerOne.play(phoenix);
    expect(game.card(phoenix)).toMatchObject({
      zone: "board",
      location: "p1:base",
      ready: false,
    });
  });

  it("Phoenix observes its own death from a spell and can decline the payment", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["ogn-229-298"],
          board: [...runeBoard(12), { cardId: "ogn-037-298" }],
        },
      },
      fields,
    );
    const phoenix = game.id("p1", "ogn-037-298", "board");
    play(game, "ogn-229-298", [[phoenix]]);
    game.settle({ triggerOrder: "listed" });
    expect(game.card(phoenix).zone).toBe("trash");
    expect(game.state.prompt?.type).toBe("targets");
    game.playerOne.chooseTargets([], { payCost: false });
    expect(game.state.prompt).toBeUndefined();
    expect(game.state.chain).toHaveLength(0);
    expect(game.card(phoenix).zone).toBe("trash");
  });

  it("a delayed kill retains its original spell attribution", () => {
    const game = new RiftboundTestEngine(
      {
        p1: { hand: ["ogn-254-298", "ogn-133-298"], trash: ["ogn-037-298"], board: runeBoard(12) },
        p2: { board: [{ cardId: "ogn-049-298", location: "battlefield:0" }] },
      },
      fields,
    );
    const victim = game.id("p2", "ogn-049-298");
    const spell = game.id("p1", "ogn-254-298");
    play(game, "ogn-254-298", [[victim]]);
    game.settle({ triggerOrder: "listed" });
    play(game, "ogn-133-298");
    game.settle({ triggerOrder: "listed" });
    expect(game.state.events.find((e) => e.type === "killed" && e.card === victim)).toMatchObject({
      actor: "p1",
      source: spell,
      spell: true,
    });
    expect(game.state.prompt?.type).toBe("targets");
  });

  it("Solari Shrine exhausts for a stunned enemy killed by its controller", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["ogn-050-298", "ogn-229-298"],
          board: [...runeBoard(12), { cardId: "ogn-072-298" }],
        },
        p2: { board: [{ cardId: "ogn-219-298" }] },
      },
      fields,
    );
    const victim = game.id("p2", "ogn-219-298");
    const shrine = game.id("p1", "ogn-072-298", "board");
    play(game, "ogn-050-298", [[victim]]);
    game.settle({ triggerOrder: "listed" });
    play(game, "ogn-229-298", [[victim]]);
    game.settle({ triggerOrder: "listed" });
    expect(game.state.prompt?.type).toBe("targets");
    expect(game.card(shrine).ready).toBe(true);
    game.playerOne.chooseTargets([]);
    expect(game.card(shrine).ready).toBe(false);
    expect(game.playerOne.state.hand).toHaveLength(0);
    game.settle({ triggerOrder: "listed" });
    expect(game.playerOne.state.hand).toHaveLength(1);
  });

  it("unit-sourced fight damage triggers Shrine but not Phoenix", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["ogn-050-298", "ogn-128-298"],
          trash: ["ogn-037-298"],
          board: [...runeBoard(12), { cardId: "ogn-072-298" }, { cardId: "ogn-049-298" }],
        },
        p2: { board: [{ cardId: "ogn-219-298" }] },
      },
      fields,
    );
    const victim = game.id("p2", "ogn-219-298");
    const attacker = game.id("p1", "ogn-049-298", "board");
    play(game, "ogn-050-298", [[victim]]);
    game.settle({ triggerOrder: "listed" });
    play(game, "ogn-128-298", [[attacker], [victim]]);
    game.settle({ triggerOrder: "listed" });
    expect(game.state.events.find((e) => e.type === "killed" && e.card === victim)).toMatchObject({
      actor: "p1",
      source: attacker,
      spell: false,
    });
    game.playerOne.chooseTargets([], { payCost: false });
    expect(game.state.prompt).toBeUndefined();
    expect(game.state.chain).toHaveLength(0);
  });

  it("combat kills a stunned enemy with Shrine credit but without a Phoenix trigger", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["ogn-050-298"],
          trash: ["ogn-037-298"],
          board: [...runeBoard(12), { cardId: "ogn-072-298" }, { cardId: "ogn-049-298" }],
        },
        p2: { board: [{ cardId: "ogn-219-298", location: "battlefield:0" }] },
      },
      fields,
    );
    const victim = game.id("p2", "ogn-219-298");
    const attacker = game.id("p1", "ogn-049-298", "board");
    play(game, "ogn-050-298", [[victim]]);
    game.settle({ triggerOrder: "listed" });
    game.playerOne.move([attacker], "battlefield:0");
    game.pass();
    game.pass();
    game.playerOne.assignDamage([victim]);
    game.playerTwo.assignDamage([attacker]);
    expect(game.card(attacker).damage).toBe(0);
    expect(game.state.events.find((e) => e.type === "killed" && e.card === victim)).toMatchObject({
      actor: "p1",
      source: attacker,
      spell: false,
    });
    game.settle({ triggerOrder: "listed" });
    game.playerOne.chooseTargets([], { payCost: false });
    expect(game.state.prompt).toBeUndefined();
  });
  it("Might reduction does not receive credit for damage dealt by an earlier spell", () => {
    const game = new RiftboundTestEngine(
      {
        p1: { hand: ["ogn-005-298", "ogn-093-298"], trash: ["ogn-037-298"], board: runeBoard(12) },
        p2: { board: [{ cardId: "ogn-219-298", location: "battlefield:0" }] },
      },
      fields,
    );
    const victim = game.id("p2", "ogn-219-298");
    play(game, "ogn-005-298", [[victim]]);
    game.settle({ triggerOrder: "listed" });
    play(game, "ogn-093-298", [[victim]]);
    game.settle({ triggerOrder: "listed" });
    expect(game.card(victim).zone).toBe("trash");
    expect(
      game.state.events.find((e) => e.type === "killed" && e.card === victim)?.actor,
    ).toBeUndefined();
    expect(game.state.prompt).toBeUndefined();
    expect(game.playerOne.state.hand).toHaveLength(0);
  });

  it("a unit returned in reaction produces no Disintegrate draw or kill trigger", () => {
    const game = new RiftboundTestEngine(
      {
        p1: { hand: ["ogn-005-298"], trash: ["ogn-037-298"], board: runeBoard(12) },
        p2: {
          hand: ["ogn-104-298"],
          board: [
            ...runeBoard(12),
            { cardId: "ogn-219-298", location: "battlefield:0", damage: 1 },
          ],
        },
      },
      fields,
    );
    const victim = game.id("p2", "ogn-219-298");
    play(game, "ogn-005-298", [[victim]]);
    game.pass();
    play(game, "ogn-104-298", [[victim]], "p2");
    game.settle({ triggerOrder: "listed" });
    expect(game.card(victim).zone).toBe("hand");
    expect(game.state.prompt).toBeUndefined();
    expect(game.playerOne.state.hand).toHaveLength(0);
  });

  it("Shrine does not trigger for an unstunned enemy", () => {
    const game = new RiftboundTestEngine(
      {
        p1: { hand: ["ogn-229-298"], board: [...runeBoard(12), { cardId: "ogn-072-298" }] },
        p2: { board: [{ cardId: "ogn-219-298" }] },
      },
      fields,
    );
    play(game, "ogn-229-298", [[game.id("p2", "ogn-219-298")]]);
    game.settle({ triggerOrder: "listed" });
    expect(game.state.prompt).toBeUndefined();
    expect(game.card(game.id("p1", "ogn-072-298")).ready).toBe(true);
  });

  it("Phoenix does not trigger when the opponent kills it with a spell", () => {
    const game = new RiftboundTestEngine(
      {
        p1: { hand: ["ogn-229-298"], board: runeBoard(12) },
        p2: { board: [{ cardId: "ogn-037-298" }] },
      },
      fields,
    );
    const phoenix = game.id("p2", "ogn-037-298");
    play(game, "ogn-229-298", [[phoenix]]);
    game.settle({ triggerOrder: "listed" });
    expect(game.card(phoenix).zone).toBe("trash");
    expect(game.state.prompt).toBeUndefined();
  });

  it("simultaneous kills trigger Phoenix separately but cannot replay its new incarnation twice", () => {
    const game = new RiftboundTestEngine(
      {
        p1: { hand: ["ogn-105-298"], board: [...runeBoard(12), { cardId: "ogn-037-298" }] },
        p2: { board: [{ cardId: "ogn-219-298" }] },
      },
      fields,
    );
    const phoenix = game.id("p1", "ogn-037-298", "board");
    play(game, "ogn-105-298", [[phoenix, game.id("p2", "ogn-219-298")]]);
    game.settle({ triggerOrder: "listed" });
    for (let i = 0; i < 2; i++) {
      expect(game.state.prompt?.type).toBe("targets");
      game.playerOne.energy(1);
      game.playerOne.power(runeIds.fury);
      game.playerOne.chooseTargets([]);
    }
    expect(game.state.chain).toHaveLength(2);
    game.settle({ triggerOrder: "listed" });
    game.playerOne.play(phoenix);
    game.settle({ triggerOrder: "listed" });
    expect(game.card(phoenix).zone).toBe("board");
    expect(game.state.pendingPlays).toEqual([]);
    expect(game.state.prompt).toBeUndefined();
    expect(game.playerOne.state.played).toBe(2);
  });
});
