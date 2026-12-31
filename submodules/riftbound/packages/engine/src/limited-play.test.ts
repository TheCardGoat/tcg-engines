import { testRunes as runeIds, runeBoard } from "./test-fixtures.ts";
import { describe, expect, it } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import { RiftboundTestEngine, suggestedActions, projectGame } from "./index.ts";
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

describe("cards played by resolving effects", () => {
  it("Portal Rescue finishes before the banished unit finalizes, then plays a fresh exhausted unit to base", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["ogn-102-298"],
          board: [
            ...runeBoard(12),
            { cardId: "ogn-219-298", location: "battlefield:0", buff: 1, damage: 1 },
          ],
        },
      },
      fields,
    );
    const unit = game.id("p1", "ogn-219-298", "board"),
      rescue = game.id("p1", "ogn-102-298");
    const oldVersion = game.card(unit).version;
    play(game, "ogn-102-298", [[unit]]);
    game.settle({ triggerOrder: "listed" });
    expect(game.card(rescue).zone).toBe("trash");
    expect(game.card(unit).zone).toBe("chain");
    expect(game.state.prompt?.type).toBe("finalizePlay");
    expect(game.playerOne.state.finalized).toBe(1);
    expect(game.playerOne.state.played).toBe(1);
    game.playerOne.expectFailure({ type: "play", card: unit, location: "battlefield:0" });
    game.playerOne.expectFailure({ type: "cancelPlay" });
    game.playerTwo.expectFailure({ type: "pass" });
    game.playerOne.play(unit);
    expect(game.card(unit)).toMatchObject({
      zone: "board",
      location: "p1:base",
      ready: false,
      buff: 0,
      damage: 0,
    });
    expect(game.card(unit).version).toBeGreaterThan(oldVersion);
    expect(game.playerOne.state.finalized).toBe(2);
    expect(game.playerOne.state.played).toBe(2);
    expect(game.state.pendingPlays).toEqual([]);
  });

  it("Portal Rescue lets a borrowed unit's owner replay it to their base", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["ogn-102-298"],
          board: [...runeBoard(12), { cardId: "ogn-219-298", owner: "p2" }],
        },
      },
      fields,
    );
    const unit = game.id("p1", "ogn-219-298", "board");
    play(game, "ogn-102-298", [[unit]]);
    game.settle({ triggerOrder: "listed" });
    expect(game.state.prompt).toMatchObject({ type: "finalizePlay", player: "p2" });
    game.playerOne.expectFailure({ type: "play", card: unit });
    game.playerTwo.play(unit);
    expect(game.card(unit)).toMatchObject({
      zone: "board",
      controller: "p2",
      owner: "p2",
      location: "p2:base",
    });
    expect(game.playerTwo.state.finalized).toBe(1);
  });

  it("Portal Rescue cannot bring a token back from banishment", () => {
    const game = new RiftboundTestEngine(
      { p1: { hand: ["ogn-102-298"], board: [...runeBoard(12), { cardId: "ogn-271-298" }] } },
      fields,
    );
    const token = game.id("p1", "ogn-271-298");
    play(game, "ogn-102-298", [[token]]);
    game.settle({ triggerOrder: "listed" });
    expect(game.card(token).zone).toBe("removed");
    expect(game.state.prompt).toBeUndefined();
    expect(game.state.pendingPlays ?? []).toEqual([]);
  });

  it("a target that leaves before Portal Rescue resolves is not banished or replayed", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["ogn-102-298", "ogn-104-298"],
          board: [...runeBoard(12), { cardId: "ogn-219-298" }],
        },
      },
      fields,
    );
    const unit = game.id("p1", "ogn-219-298", "board");
    play(game, "ogn-102-298", [[unit]]);
    play(game, "ogn-104-298", [[unit]]);
    game.settle({ triggerOrder: "listed" });
    expect(game.card(unit).zone).toBe("hand");
    expect(game.state.pendingPlays ?? []).toEqual([]);
    expect(game.state.prompt).toBeUndefined();
  });

  it("Harrowing chooses its trash target before reactions, then ignores only the unit's Energy cost", () => {
    const game = new RiftboundTestEngine(
      { p1: { hand: ["ogn-198-298"], trash: ["ogn-162-298"], board: runeBoard(12) } },
      fields,
    );
    const unit = game.id("p1", "ogn-162-298", "trash");
    fund(game, "ogn-198-298");
    expect(game.attempt("p1", { type: "play", card: game.id("p1", "ogn-198-298") }).ok).toBe(false);
    game.act("p1", { type: "play", card: game.id("p1", "ogn-198-298"), targets: [[unit]] });
    expect(game.state.chain[0].targets[0].map((ref) => ref.id)).toEqual([unit]);
    expect(game.state.events.filter((e) => e.type === "targeted").map((e) => e.card)).toEqual([
      unit,
    ]);
    game.settle({ triggerOrder: "listed" });
    const before = game.state;
    game.playerOne.expectFailure({ type: "play", card: unit });
    expect(game.state).toEqual(before);
    game.playerOne.power(runeIds.body, 1);
    expect(game.state.prompt?.type).toBe("finalizePlay");
    game.playerOne.play(unit);
    expect(game.card(unit)).toMatchObject({ zone: "board", ready: false });
    expect(game.playerOne.state.energy).toBe(0);
    expect(game.playerOne.state.power.body).toBe(0);
  });

  it("a resource-adding ability may pay a pending unit's Power cost", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["ogn-198-298"],
          trash: ["ogn-061-298"],
          board: [...runeBoard(12), { cardId: "ogn-081-298" }],
        },
      },
      fields,
    );
    const unit = game.id("p1", "ogn-061-298", "trash");
    play(game, "ogn-198-298", [[unit]]);
    game.settle({ triggerOrder: "listed" });
    game.playerOne.activate(game.id("p1", "ogn-081-298"), 0);
    expect(game.state.prompt?.type).toBe("finalizePlay");
    expect(game.playerOne.state.power.calm).toBe(1);
    game.playerOne.play(unit);
    expect(game.card(unit).zone).toBe("board");
    expect(game.playerOne.state.power.calm).toBe(0);
  });

  it("Accelerate remains an additional Energy and Power payment on a free-base play", () => {
    const game = new RiftboundTestEngine(
      { p1: { hand: ["ogn-102-298"], board: [...runeBoard(12), { cardId: "ogn-162-298" }] } },
      fields,
    );
    const unit = game.id("p1", "ogn-162-298");
    play(game, "ogn-102-298", [[unit]]);
    game.settle({ triggerOrder: "listed" });
    game.playerOne.expectFailure({ type: "play", card: unit, accelerate: true });
    game.playerOne.energy(1);
    game.playerOne.power(runeIds.body, 1);
    game.playerOne.play(unit, { accelerate: true });
    expect(game.card(unit).ready).toBe(true);
    expect(game.playerOne.state.energy).toBe(0);
    expect(game.playerOne.state.power.body).toBe(0);
  });

  it("an unpayable mandatory additional cost returns Portal Rescue's unit to banishment", () => {
    const game = new RiftboundTestEngine(
      { p1: { hand: ["ogn-102-298"], board: [...runeBoard(12), { cardId: "ogn-208-298" }] } },
      fields,
    );
    const unit = game.id("p1", "ogn-208-298");
    play(game, "ogn-102-298", [[unit]]);
    game.settle({ triggerOrder: "listed" });
    game.playerOne.expectFailure({ type: "play", card: unit });
    game.playerOne.cancelPlay();
    expect(game.card(unit).zone).toBe("banished");
    expect(game.state.prompt).toBeUndefined();
    expect(game.playerOne.state.finalized).toBe(1);
  });

  it("free-base play still pays mandatory kill costs and produces their death triggers", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["ogn-102-298"],
          board: [...runeBoard(12), { cardId: "ogn-208-298" }, { cardId: "ogn-096-298" }],
        },
      },
      fields,
    );
    const patron = game.id("p1", "ogn-208-298"),
      victim = game.id("p1", "ogn-096-298", "board");
    play(game, "ogn-102-298", [[patron]]);
    game.settle({ triggerOrder: "listed" });
    game.playerOne.expectFailure({ type: "cancelPlay" });
    game.playerOne.play(patron, { costs: [[victim]] });
    game.settle({ triggerOrder: "listed" });
    expect(game.card(patron).zone).toBe("board");
    expect(game.card(victim).zone).toBe("trash");
    expect(game.playerOne.state.hand).toHaveLength(1);
  });

  it("failed Harrowing finalization returns its target to the same trash position without undoing Harrowing", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["ogn-198-298"],
          trash: ["ogn-219-298", "ogn-162-298", "ogn-049-298"],
          board: runeBoard(12),
        },
      },
      fields,
    );
    const unit = game.id("p1", "ogn-162-298", "trash"),
      original = game.card(unit),
      priorTrash = game.playerOne.state.trash;
    play(game, "ogn-198-298", [[unit]]);
    game.settle({ triggerOrder: "listed" });
    game.playerOne.cancelPlay();
    expect(game.card(unit)).toEqual(original);
    expect(game.playerOne.state.trash.slice(0, priorTrash.length)).toEqual(priorTrash);
    expect(game.card(game.id("p1", "ogn-198-298")).zone).toBe("trash");
    expect(game.playerOne.state.finalized).toBe(1);
  });

  it("Soulgorger's optional play triggers can chain through another Soulgorger in trash", () => {
    const game = new RiftboundTestEngine(
      {
        p1: { hand: ["ogn-196-298"], trash: ["ogn-196-298", "ogn-219-298"], board: runeBoard(12) },
      },
      fields,
    );
    const second = game.id("p1", "ogn-196-298", "trash"),
      recruit = game.id("p1", "ogn-219-298", "trash");
    play(game, "ogn-196-298");
    game.playerOne.chooseTargets([[second]]);
    game.settle({ triggerOrder: "listed" });
    game.playerOne.power(runeIds.chaos, getGameplayCard("ogn-196-298").cost.power);
    game.playerOne.play(second);
    expect(game.state.prompt?.type).toBe("targets");
    game.playerOne.chooseTargets([[recruit]]);
    game.settle({ triggerOrder: "listed" });
    game.playerOne.play(recruit);
    expect(game.ids("p1", "ogn-196-298", "board")).toHaveLength(2);
    expect(game.card(recruit).zone).toBe("board");
    expect(game.playerOne.state.finalized).toBe(3);
  });

  it("Spectral Matron limits the trash target's printed costs and can decline its trigger", () => {
    const game = new RiftboundTestEngine(
      {
        p1: { hand: ["ogn-226-298"], trash: ["ogn-061-298", "ogn-162-298"], board: runeBoard(12) },
      },
      fields,
    );
    play(game, "ogn-226-298");
    game.playerOne.expectFailure({
      type: "chooseTargets",
      targets: [[game.id("p1", "ogn-162-298", "trash")]],
    });
    game.playerOne.chooseTargets([], { payCost: false });
    expect(game.state.prompt).toBeUndefined();
    expect(game.playerOne.state.trash).toHaveLength(2);
  });

  it("Spectral Matron ignores both base costs, then the replayed unit gets its play trigger", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["ogn-226-298"],
          trash: ["ogn-061-298"],
          board: [...runeBoard(12), { cardId: "ogn-052-298" }],
        },
      },
      fields,
    );
    const herder = game.id("p1", "ogn-061-298", "trash");
    play(game, "ogn-226-298");
    game.playerOne.chooseTargets([[herder]]);
    game.settle({ triggerOrder: "listed" });
    expect(projectGame(game.state, "p2").pendingPlays[0]).toMatchObject({
      card: herder,
      ignoreCost: "base",
    });
    const action = suggestedActions(game.state, "p1").next().value;
    expect(action).toMatchObject({ type: "play", card: herder });
    game.act("p1", action!);
    game.settle({ triggerOrder: "listed" });
    expect(game.card(herder)).toMatchObject({ zone: "board", buff: 1 });
    expect(game.playerOne.state.hand).toHaveLength(1);
  });
});
