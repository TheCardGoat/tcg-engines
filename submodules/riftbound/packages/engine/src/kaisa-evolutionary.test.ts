import { testRunes as runeIds, runeBoard } from "./test-fixtures.ts";
import { describe, expect, it } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import {
  RiftboundTestEngine,
  applyAction,
  suggestedActions,
  projectGame,
  keyword,
} from "./index.ts";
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

const kaisa = "ogn-112-298",
  ray = "ogn-009-298",
  consult = "ogn-083-298";
function conquer(game: RiftboundTestEngine, cards = game.ids("p1", kaisa)) {
  game.playerOne.move(cards, "battlefield:0");
  game.pass();
  game.pass();
}
function select(game: RiftboundTestEngine, cardId: string) {
  const id = game.id("p1", cardId, "trash");
  game.playerOne.chooseTargets([[id]]);
  game.settle({ triggerOrder: "listed" });
  return id;
}
describe("Kai'Sa Evolutionary delayed spell recycling", () => {
  it.each([kaisa, "ogn-112a-298"])(
    "%s targets using points after conquest and pays Power but no Energy",
    (cardId) => {
      const game = new RiftboundTestEngine(
        {
          p1: { points: 1, trash: [ray], board: [...runeBoard(12), { cardId }] },
          p2: { board: [{ cardId: "ogn-219-298", location: "battlefield:1" }] },
        },
        fields,
      );
      const source = game.id("p1", cardId),
        enemy = game.id("p2", "ogn-219-298");
      expect(keyword(game.state, game.card(source), "ganking")).toBe(1);
      conquer(game, [source]);
      expect(game.playerOne.state.points).toBe(2);
      const spell = select(game, ray);
      expect(game.state.prompt).toMatchObject({
        type: "finalizePlay",
        pending: { card: spell, recycleAfter: true, ignoreCost: "energy" },
      });
      expect(projectGame(game.state, "p2").pendingPlays[0]).toMatchObject({ recycleAfter: true });
      expect(game.card(spell).recycleOnChainExit).toBeUndefined();
      const action = { type: "play" as const, card: spell, targets: [[enemy]] };
      game.playerOne.expectFailure(action);
      game.playerOne.power(runeIds.fury, 1);
      expect(applyAction(game.state, "p1", { type: "cancelPlay" }).ok).toBe(true);
      game.act("p1", action);
      expect(game.playerOne.state.energy).toBe(0);
      expect(game.playerOne.state.power.fury).toBe(0);
      expect(game.card(spell)).toMatchObject({ zone: "chain", recycleOnChainExit: "p1" });
      game.settle({ triggerOrder: "listed" });
      expect(game.card(enemy).damage).toBe(3);
      expect(game.card(spell).zone).toBe("deck");
      expect(game.playerOne.state.deck.at(-1)).toBe(spell);
      expect(game.card(spell).recycleOnChainExit).toBeUndefined();
      expect(
        game.state.events.filter((e) => e.type === "recycled" && e.card === spell),
      ).toHaveLength(1);
    },
  );
  it("rejects equal-cost spells, nonspells, enemy trash, and hand cards; allows declining", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          points: 3,
          hand: [ray],
          trash: [ray, consult, "ogn-044-298"],
          board: [{ cardId: kaisa }],
        },
        p2: { trash: [ray] },
      },
      fields,
    );
    conquer(game);
    for (const id of [
      game.id("p1", consult, "trash"),
      game.id("p1", "ogn-044-298", "trash"),
      game.id("p2", ray, "trash"),
      game.id("p1", ray, "hand"),
    ])
      game.playerOne.expectFailure({ type: "chooseTargets", targets: [[id]] });
    game.playerOne.chooseTargets([], { payCost: false });
    expect(game.card(game.id("p1", ray, "trash")).zone).toBe("trash");
    expect(game.state.pendingPlays ?? []).toHaveLength(0);
  });
  it("does not finalize a trigger when no spell is below the current point total", () => {
    const game = new RiftboundTestEngine(
      { p1: { trash: [ray], board: [{ cardId: kaisa }] } },
      fields,
    );
    conquer(game);
    expect(game.playerOne.state.points).toBe(1);
    expect(game.state.prompt).toBeUndefined();
    expect(game.state.chain).toHaveLength(0);
  });
  it("restores the original trash incarnation when the spell cannot be finalized", () => {
    const game = new RiftboundTestEngine(
      { p1: { points: 1, trash: [ray], board: [{ cardId: kaisa }] } },
      fields,
    );
    const id = game.id("p1", ray, "trash"),
      original = game.card(id);
    conquer(game);
    select(game, ray);
    game.playerOne.cancelPlay();
    expect(game.card(id)).toEqual(original);
    expect(game.state.events.filter((e) => e.type === "recycled" && e.card === id)).toHaveLength(0);
  });
  it("recycles a countered spell without executing its effects", () => {
    const game = new RiftboundTestEngine(
      {
        p1: { points: 4, trash: [consult], board: [{ cardId: kaisa }] },
        p2: { hand: ["ogn-064-298"], board: runeBoard(12) },
      },
      fields,
    );
    conquer(game);
    const id = select(game, consult);
    game.playerOne.play(id);
    game.pass();
    play(game, "ogn-064-298", [[id]], "p2");
    game.settle({ triggerOrder: "listed" });
    expect(game.playerOne.state.hand).toHaveLength(0);
    expect(game.card(id).zone).toBe("deck");
    expect(game.playerOne.state.deck.at(-1)).toBe(id);
    expect(game.card(game.id("p2", "ogn-064-298", "trash")).zone).toBe("trash");
    expect(game.state.events.filter((e) => e.type === "recycled" && e.card === id)).toHaveLength(1);
  });
  it("continues the linked play after Kai'Sa leaves the board", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          points: 4,
          hand: ["ogn-104-298"],
          trash: [consult],
          board: [...runeBoard(12), { cardId: kaisa }],
        },
      },
      fields,
    );
    const source = game.id("p1", kaisa),
      id = game.id("p1", consult, "trash");
    conquer(game);
    game.playerOne.chooseTargets([[id]]);
    play(game, "ogn-104-298", [[source]]);
    game.settle({ triggerOrder: "listed" });
    expect(game.card(source).zone).toBe("hand");
    game.playerOne.play(id);
    game.settle({ triggerOrder: "listed" });
    expect(game.card(id).zone).toBe("deck");
    expect(game.playerOne.state.hand).toHaveLength(3);
  });
  it("two conquer abilities targeting the same spell cannot replay its old trash incarnation", () => {
    const game = new RiftboundTestEngine(
      { p1: { points: 4, trash: [consult], board: [{ cardId: kaisa }, { cardId: kaisa }] } },
      fields,
    );
    const id = game.id("p1", consult, "trash");
    conquer(game);
    const prompt = game.state.prompt;
    if (prompt?.type !== "orderTriggers") throw new Error("Expected ordering");
    game.playerOne.orderTriggers(prompt.ids);
    game.playerOne.chooseTargets([[id]]);
    game.playerOne.chooseTargets([[id]]);
    game.settle({ triggerOrder: "listed" });
    game.playerOne.play(id);
    game.settle({ triggerOrder: "listed" });
    expect(game.playerOne.state.hand).toHaveLength(2);
    expect(game.card(id).zone).toBe("deck");
    expect(game.state.events.filter((e) => e.type === "playPending" && e.card === id)).toHaveLength(
      1,
    );
  });
  it("preserves additional Deflect costs when ignoring Energy", () => {
    const game = new RiftboundTestEngine(
      {
        p1: { points: 1, trash: [ray], board: [...runeBoard(12), { cardId: kaisa }] },
        p2: { board: [{ cardId: "ogn-013-298", location: "battlefield:1" }] },
      },
      fields,
    );
    conquer(game);
    const id = select(game, ray),
      target = game.id("p2", "ogn-013-298");
    game.playerOne.power(runeIds.fury, 1);
    const action = { type: "play" as const, card: id, targets: [[target]] };
    game.playerOne.expectFailure(action);
    game.playerOne.power(runeIds.order, 1);
    game.act("p1", action);
    game.settle({ triggerOrder: "listed" });
    expect(game.card(id).zone).toBe("deck");
    expect(game.card(target).zone).toBe("trash");
  });
  it("does not replace a spell's own instruction to banish itself", () => {
    // A tied score above the normal victory threshold keeps the game active.
    const game = new RiftboundTestEngine(
      {
        p1: { points: 11, trash: ["ogn-122-298"], board: [...runeBoard(12), { cardId: kaisa }] },
        p2: { points: 11 },
      },
      fields,
    );
    conquer(game);
    const id = select(game, "ogn-122-298");
    game.playerOne.power(runeIds.mind, 4);
    game.playerOne.play(id);
    game.settle({ triggerOrder: "listed" });
    expect(game.card(id).zone).toBe("banished");
    expect(game.card(id).recycleOnChainExit).toBeUndefined();
    expect(game.state.additionalTurns).toEqual(["p1"]);
    expect(game.state.events.filter((e) => e.type === "recycled" && e.card === id)).toHaveLength(0);
  });
  it("attributes automatic recycling to Kai'Sa's controller and defers Karma until spell completion", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          points: 4,
          trash: [consult],
          board: [{ cardId: kaisa, owner: "p2" }, { cardId: "ogn-235-298" }],
        },
      },
      fields,
    );
    conquer(game);
    const id = select(game, consult);
    game.playerOne.play(id);
    game.settle({ triggerOrder: "listed" });
    expect(game.playerOne.state.hand).toHaveLength(2);
    expect(game.card(id).zone).toBe("deck");
    expect(game.state.prompt).toMatchObject({
      type: "targets",
      player: "p1",
      trigger: { source: { cardId: "ogn-235-298" } },
    });
    game.playerOne.chooseTargets([[game.id("p1", kaisa)]]);
    game.settle({ triggerOrder: "listed" });
    expect(game.card(game.id("p1", kaisa)).buff).toBe(1);
  });
  it("does not retain the delayed replacement after drawing and normally replaying the spell", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          points: 1,
          deck: ["ogn-219-298"],
          hand: [consult],
          trash: [ray],
          board: [...runeBoard(12), { cardId: kaisa }],
        },
        p2: { board: [{ cardId: "ogn-088-298", location: "battlefield:1" }] },
      },
      fields,
    );
    const enemy = game.id("p2", "ogn-088-298");
    conquer(game);
    const id = select(game, ray);
    game.playerOne.power(runeIds.fury, 1);
    game.playerOne.play(id, { targets: [[enemy]] });
    game.settle({ triggerOrder: "listed" });
    play(game, consult);
    game.settle({ triggerOrder: "listed" });
    expect(game.card(id).zone).toBe("hand");
    play(game, ray, [[enemy]]);
    game.settle({ triggerOrder: "listed" });
    expect(game.card(id).zone).toBe("trash");
    expect(game.card(enemy).damage).toBe(6);
    expect(game.state.events.filter((e) => e.type === "recycled" && e.card === id)).toHaveLength(1);
  });
  it("resumes pending finalization and spell completion after serialization", () => {
    const game = new RiftboundTestEngine(
      { p1: { points: 4, trash: [consult], board: [{ cardId: kaisa }] } },
      fields,
    );
    conquer(game);
    const id = select(game, consult);
    const snapshot = JSON.parse(JSON.stringify(game.state)),
      action = { type: "play" as const, card: id };
    expect([...suggestedActions(game.state, "p1")]).toContainEqual(expect.objectContaining(action));
    game.act("p1", action);
    const resumed = applyAction(snapshot, "p1", action);
    expect(JSON.parse(JSON.stringify(resumed))).toEqual(
      JSON.parse(JSON.stringify({ ok: true, state: game.state })),
    );
    let state = JSON.parse(JSON.stringify(game.state));
    while (state.chain.length) {
      const result = applyAction(state, state.priority, { type: "pass" });
      if (!result.ok) throw new Error(result.error);
      state = JSON.parse(JSON.stringify(result.state));
    }
    game.settle({ triggerOrder: "listed" });
    expect(state).toEqual(JSON.parse(JSON.stringify(game.state)));
  });
});
