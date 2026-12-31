import { testRunes as runeIds, runeBoard } from "./test-fixtures.ts";
import { describe, expect, it } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import { RiftboundTestEngine, applyAction, suggestedActions } from "./index.ts";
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

describe("Gear departures and trash recycling", () => {
  const troveId = "ogn-186-298";
  const forgeId = "ogn-212-298";
  it.each(["p1", "p2"] as const)(
    "Treasure Trove's paid ability draws and channels for its controller (owner: %s)",
    (owner) => {
      const game = new RiftboundTestEngine(
        {
          p1: { board: [...runeBoard(12), { cardId: troveId, owner }], runeDeck: [runeIds.order] },
          p2: { runeDeck: [runeIds.body] },
        },
        fields,
      );
      const trove = game.id("p1", troveId),
        rune = game.id("p1", runeIds.order, "runeDeck");
      game.playerOne.power(runeIds.chaos, 1);
      game.playerOne.activate(trove, 0);
      expect(game.card(trove)).toMatchObject({ zone: "board", ready: false });
      expect(game.playerOne.state.hand).toHaveLength(0);
      game.settle({ triggerOrder: "listed" });
      expect(game.card(trove)).toMatchObject({ zone: "trash", owner, controller: owner });
      expect(game.asPlayer(owner).state.trash).toContain(trove);
      expect(game.playerOne.state.hand).toHaveLength(1);
      expect(game.playerTwo.state.hand).toHaveLength(0);
      expect(game.card(rune)).toMatchObject({
        zone: "board",
        ready: false,
        controller: "p1",
      });
      expect(game.playerTwo.state.runeDeck).toHaveLength(1);
      expect(game.playerOne.state.power.chaos).toBe(0);
    },
  );
  it("rejects wrong-domain or repeated Trove activations without paying partial costs", () => {
    const game = new RiftboundTestEngine(
      { p1: { board: [...runeBoard(12), { cardId: troveId }] } },
      fields,
    );
    const card = game.id("p1", troveId);
    game.playerOne.power(runeIds.mind, 1);
    const before = game.state;
    game.playerOne.expectFailure({ type: "activate", card, ability: 0 });
    expect(game.state).toEqual(before);
    game.playerOne.power(runeIds.chaos, 2);
    game.playerOne.activate(card, 0);
    const paying = game.state;
    game.playerOne.expectFailure({ type: "activate", card, ability: 0 });
    expect(game.state).toEqual(paying);
    game.settle({ triggerOrder: "listed" });
    expect(game.playerOne.state.power.chaos).toBe(1);
  });
  it("returning Treasure Trove with Pack of Wonders triggers without killing it", () => {
    const game = new RiftboundTestEngine(
      {
        p1: { board: [{ cardId: troveId }, { cardId: "ogn-181-298" }], runeDeck: [runeIds.chaos] },
      },
      fields,
    );
    const trove = game.id("p1", troveId);
    game.playerOne.activate(game.id("p1", "ogn-181-298"), 0, { targets: [[trove]] });
    game.settle({ triggerOrder: "listed" });
    expect(game.card(trove).zone).toBe("hand");
    expect(game.playerOne.state.hand).toHaveLength(2);
    expect(game.playerOne.state.runeDeck).toHaveLength(0);
    expect(game.state.events.some((e) => e.type === "killed" && e.card === trove)).toBe(false);
  });
  it("Salvage finishes its draw before Trove's separate departure trigger resolves", () => {
    const game = new RiftboundTestEngine(
      {
        p1: { hand: ["ogn-224-298"], board: runeBoard(12) },
        p2: { board: [{ cardId: troveId }], runeDeck: [runeIds.chaos] },
      },
      fields,
    );
    const trove = game.id("p2", troveId);
    play(game, "ogn-224-298", [[trove]]);
    game.pass();
    game.pass();
    expect(game.card(trove).zone).toBe("trash");
    expect(game.playerOne.state.hand).toHaveLength(1);
    expect(game.playerTwo.state.hand).toHaveLength(0);
    expect(game.state.chain).toEqual([
      expect.objectContaining({
        controller: "p2",
        source: expect.objectContaining({ id: trove, live: false }),
      }),
    ]);
    game.settle({ triggerOrder: "listed" });
    expect(game.playerTwo.state.hand).toHaveLength(1);
    expect(game.playerTwo.state.runeDeck).toHaveLength(0);
  });
  it("Trove is not a Deathknell and a short Rune Deck adds no replacement draw", () => {
    const game = new RiftboundTestEngine(
      { p1: { board: [...runeBoard(12), { cardId: troveId }, { cardId: "ogn-236-298" }] } },
      fields,
    );
    game.playerOne.power(runeIds.chaos, 1);
    game.playerOne.activate(game.id("p1", troveId), 0);
    game.settle({ triggerOrder: "listed" });
    expect(game.playerOne.state.hand).toHaveLength(1);
    expect(game.playerOne.state.deck).toHaveLength(19);
  });
  it("discarding Trove from hand never triggers its board departure ability", () => {
    const game = new RiftboundTestEngine(
      { p1: { hand: ["ogn-002-298", troveId], board: runeBoard(12), runeDeck: [runeIds.chaos] } },
      fields,
    );
    const trove = game.id("p1", troveId, "hand");
    fund(game, "ogn-002-298");
    game.playerOne.play(game.id("p1", "ogn-002-298"), { costs: [[trove]] });
    game.settle({ triggerOrder: "listed" });
    expect(game.card(trove).zone).toBe("trash");
    expect(game.playerOne.state.runeDeck).toHaveLength(1);
    expect(game.playerOne.state.deck).toHaveLength(20);
    expect(game.playerOne.state.hand).toHaveLength(0);
  });
  it("Forge creates a Recruit at base when played, then kills itself as a cost even with no targets", () => {
    const game = new RiftboundTestEngine({ p1: { hand: [forgeId], board: runeBoard(12) } }, fields);
    play(game, forgeId);
    game.settle({ triggerOrder: "listed" });
    const recruit = game.id("p1", "ogn-271-298");
    expect(game.card(recruit)).toMatchObject({
      zone: "board",
      location: "p1:base",
      ready: false,
    });
    const forge = game.id("p1", forgeId);
    game.playerOne.activate(forge, 0, { targets: [[]], costs: [[forge]] });
    expect(game.card(forge).zone).toBe("trash");
    expect(game.state.chain).toHaveLength(1);
    game.settle({ triggerOrder: "listed" });
    expect(game.card(recruit).zone).toBe("board");
  });
  it("Forge recycles mixed kinds from both trashes into each owner's deck", () => {
    const game = new RiftboundTestEngine(
      {
        p1: { board: [{ cardId: forgeId }], trash: ["ogn-219-298", troveId] },
        p2: { trash: ["ogn-083-298", "ogn-181-298"] },
      },
      fields,
    );
    const forge = game.id("p1", forgeId);
    const targets = [...game.playerOne.state.trash, ...game.playerTwo.state.trash];
    expect([...suggestedActions(game.state, "p1")]).toContainEqual(
      expect.objectContaining({
        type: "activate",
        card: forge,
        targets: [targets],
        costs: [[forge]],
      }),
    );
    game.playerOne.activate(forge, 0, { targets: [targets], costs: [[forge]] });
    const saved = JSON.parse(JSON.stringify(game.state));
    const result = applyAction(saved, game.state.priority, { type: "pass" });
    game.pass();
    expect(result.state).toEqual(game.state);
    game.settle({ triggerOrder: "listed" });
    for (const target of targets) {
      const card = game.card(target);
      expect(card.zone).toBe("deck");
      expect(game.asPlayer(card.owner).state.deck).toContain(target);
    }
    expect(game.playerOne.state.trash).toEqual([forge]);
    expect(game.playerTwo.state.trash).toEqual([]);
    expect(game.playerOne.state.hand).toHaveLength(0);
    expect(game.playerTwo.state.hand).toHaveLength(0);
  });
  it("Forge chooses targets before its sacrifice and rejects runes, excess cards, or the wrong sacrifice", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          board: [{ cardId: forgeId }, { cardId: troveId }],
          trash: [runeIds.chaos, ...Array(5).fill("ogn-219-298")],
        },
      },
      fields,
    );
    const forge = game.id("p1", forgeId),
      trove = game.id("p1", troveId);
    const before = game.state;
    const cards = game.ids("p1", "ogn-219-298", "trash");
    for (const targets of [
      [forge],
      [game.id("p1", runeIds.chaos, "trash")],
      cards,
      [cards[0], cards[0]],
    ]) {
      game.playerOne.expectFailure({
        type: "activate",
        card: forge,
        ability: 0,
        targets: [targets],
        costs: [[forge]],
      });
      expect(game.state).toEqual(before);
    }
    game.playerOne.expectFailure({
      type: "activate",
      card: forge,
      ability: 0,
      targets: [[cards[0]]],
      costs: [[trove]],
    });
    expect(game.state).toEqual(before);
  });
  it("Forge rechecks a trash target revived during responses and still recycles other targets", () => {
    const game = new RiftboundTestEngine(
      {
        p1: { board: [{ cardId: forgeId }, { cardId: "ogn-219-298" }], trash: [troveId] },
        p2: { hand: ["ogn-033-298"], board: runeBoard(12), trash: ["ogn-037-298"] },
      },
      fields,
    );
    const forge = game.id("p1", forgeId),
      trove = game.id("p1", troveId),
      phoenix = game.id("p2", "ogn-037-298", "trash");
    game.playerOne.activate(forge, 0, { targets: [[trove, phoenix]], costs: [[forge]] });
    if (game.state.priority !== "p2") game.pass();
    play(game, "ogn-033-298", [[game.id("p1", "ogn-219-298")]], "p2");
    game.settle({ triggerOrder: "listed" });
    game.playerOne.chooseOption(1);
    game.playerTwo.energy(1);
    game.playerTwo.power(runeIds.fury, 1);
    game.playerTwo.chooseTargets([]);
    game.settle({ triggerOrder: "listed" });
    expect(game.state.prompt).toMatchObject({ type: "finalizePlay", player: "p2" });
    game.playerTwo.play(phoenix);
    game.settle({ triggerOrder: "listed" });
    expect(game.card(phoenix).zone).toBe("board");
    expect(game.card(trove).zone).toBe("deck");
    expect(game.card(forge).zone).toBe("trash");
  });
  it("Forge's batch recycling triggers each card owner's Karma once", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          board: [{ cardId: forgeId }, { cardId: "ogn-235-298" }],
          trash: [troveId, "ogn-219-298"],
        },
        p2: { board: [{ cardId: "ogn-235-298" }], trash: ["ogn-083-298"] },
      },
      fields,
    );
    const forge = game.id("p1", forgeId),
      karma = game.id("p1", "ogn-235-298");
    const targets = [...game.playerOne.state.trash, ...game.playerTwo.state.trash];
    game.playerOne.activate(forge, 0, { targets: [targets], costs: [[forge]] });
    game.settle({ triggerOrder: "listed" });
    expect(game.state.prompt).toMatchObject({
      type: "targets",
      player: "p1",
      trigger: { source: { id: karma } },
    });
    expect(game.state.triggers.map((trigger) => trigger.controller).sort()).toEqual(["p1", "p2"]);
    game.act("p1", { type: "chooseTargets", targets: [[karma]] });
    game.settle({ triggerOrder: "listed" });
    const enemyKarma = game.id("p2", "ogn-235-298");
    expect(game.state.prompt).toMatchObject({
      type: "targets",
      player: "p2",
      trigger: { source: { id: enemyKarma } },
    });
    game.act("p2", { type: "chooseTargets", targets: [[enemyKarma]] });
    game.settle({ triggerOrder: "listed" });
    expect(game.state.cards[karma].buff).toBe(1);
    expect(game.state.cards[enemyKarma].buff).toBe(1);
  });
});
