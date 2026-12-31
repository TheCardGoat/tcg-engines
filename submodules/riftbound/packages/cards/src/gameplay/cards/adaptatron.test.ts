import { describe, expect, it } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import type { Domain } from "@tcg/riftbound-types";
import {
  RiftboundTestEngine,
  applyAction,
  suggestedActions,
} from "../../../../engine/src/index.ts";
import type { PlayerId } from "../../../../engine/src/index.ts";
const fields = ["ogn-280-298", "ogn-297-298"];
const runeIds: Record<Domain, string> = {
  fury: "ogn-007-298",
  calm: "ogn-042-298",
  mind: "ogn-089-298",
  body: "ogn-126-298",
  chaos: "ogn-166-298",
  order: "ogn-214-298",
};
const resources = () =>
  Object.values(runeIds).flatMap((cardId) => Array.from({ length: 12 }, () => ({ cardId })));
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

describe("Adaptatron linked kill effects", () => {
  const adapt = "ogn-056-298",
    gearId = "ogn-081-298";
  function conquer(game: RiftboundTestEngine, cards: string[]) {
    game.playerOne.move(cards, "battlefield:0");
    for (
      let i = 0;
      i < 20 && !game.state.prompt && (game.state.showdown || game.state.chain.length);
      i++
    )
      game.pass();
  }
  it.each(["p1", "p2"] as const)(
    "can kill %s's gear and buffs only when the effect resolves",
    (controller) => {
      const game = new RiftboundTestEngine(
        {
          p1: { board: [{ cardId: adapt }, ...(controller === "p1" ? [{ cardId: gearId }] : [])] },
          p2: { board: controller === "p2" ? [{ cardId: gearId }] : [] },
        },
        fields,
      );
      const source = game.id("p1", adapt),
        gear = game.id(controller, gearId);
      conquer(game, [source]);
      expect(game.state.prompt).toMatchObject({
        type: "targets",
        player: "p1",
        candidates: [[gear]],
      });
      expect([...suggestedActions(game.state, "p1")]).toContainEqual(
        expect.objectContaining({ type: "chooseTargets", targets: [[gear]] }),
      );
      game.playerOne.chooseTargets([[gear]]);
      expect(game.card(gear).zone).toBe("board");
      expect(game.card(source).buff).toBe(0);
      game.settle({ triggerOrder: "listed" });
      expect(game.card(gear).zone).toBe("trash");
      expect(game.card(source).buff).toBe(1);
      expect(game.playerOne.state.points).toBe(1);
    },
  );
  it("rejects non-gears and non-board gears and permits declining", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          board: [{ cardId: adapt }, { cardId: gearId }, { cardId: runeIds.calm }],
          trash: [gearId],
        },
      },
      fields,
    );
    const source = game.id("p1", adapt),
      gear = game.id("p1", gearId, "board");
    conquer(game, [source]);
    const before = game.state;
    for (const target of [
      source,
      game.id("p1", runeIds.calm, "board"),
      game.id("p1", gearId, "trash"),
    ]) {
      game.playerOne.expectFailure({ type: "chooseTargets", targets: [[target]] });
      expect(game.state).toEqual(before);
    }
    game.playerOne.chooseTargets([], { payCost: false });
    game.settle({ triggerOrder: "listed" });
    expect(game.card(gear).zone).toBe("board");
    expect(game.card(source).buff).toBe(0);
  });
  it("cannot create the buff when no gear is available", () => {
    const game = new RiftboundTestEngine({ p1: { board: [{ cardId: adapt }] } }, fields);
    const source = game.id("p1", adapt);
    conquer(game, [source]);
    game.settle({ triggerOrder: "listed" });
    expect(game.state.prompt).toBeUndefined();
    expect(game.card(source).buff).toBe(0);
  });
  it("only the Adaptatron that actually kills shared gear receives a buff", () => {
    const game = new RiftboundTestEngine(
      { p1: { board: [{ cardId: adapt }, { cardId: adapt }, { cardId: gearId }] } },
      fields,
    );
    const sources = game.ids("p1", adapt),
      gear = game.id("p1", gearId);
    conquer(game, sources);
    const prompt = game.state.prompt;
    if (prompt?.type !== "orderTriggers") throw new Error("Missing trigger ordering");
    game.playerOne.orderTriggers(prompt.ids);
    game.playerOne.chooseTargets([[gear]]);
    game.playerOne.chooseTargets([[gear]]);
    const firstToResolve = game.state.chain.at(-1)!.source.id;
    game.settle({ triggerOrder: "listed" });
    expect(game.card(gear).zone).toBe("trash");
    expect(sources.map((id) => game.card(id).buff)).toEqual(
      sources.map((id) => (id === firstToResolve ? 1 : 0)),
    );
    expect(game.state.events.filter((e) => e.type === "killed" && e.card === gear)).toHaveLength(1);
    expect(game.state.events.filter((e) => e.type === "buffed")).toHaveLength(1);
  });
  it("still kills the gear if Adaptatron returns to hand before resolving, but does not buff the hand card", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["ogn-104-298"],
          board: [...resources(), { cardId: adapt }, { cardId: gearId }],
        },
      },
      fields,
    );
    const source = game.id("p1", adapt),
      gear = game.id("p1", gearId);
    conquer(game, [source]);
    game.playerOne.chooseTargets([[gear]]);
    play(game, "ogn-104-298", [[source]]);
    game.settle({ triggerOrder: "listed" });
    expect(game.card(gear).zone).toBe("trash");
    expect(game.card(source)).toMatchObject({ zone: "hand", buff: 0 });
  });
  it("may kill a gear while already buffed without adding a second buff", () => {
    const game = new RiftboundTestEngine(
      { p1: { board: [{ cardId: adapt, buff: 1 }, { cardId: gearId }] } },
      fields,
    );
    const source = game.id("p1", adapt),
      gear = game.id("p1", gearId);
    conquer(game, [source]);
    game.playerOne.chooseTargets([[gear]]);
    game.settle({ triggerOrder: "listed" });
    expect(game.card(gear).zone).toBe("trash");
    expect(game.card(source).buff).toBe(1);
    expect(game.state.events.filter((e) => e.type === "buffed")).toHaveLength(0);
  });
  it("finishes the linked buff before the killed gear's leave-board ability resolves", () => {
    const game = new RiftboundTestEngine(
      {
        p1: { board: [{ cardId: adapt }] },
        p2: { board: [{ cardId: "ogn-186-298" }], runeDeck: [runeIds.chaos] },
      },
      fields,
    );
    const source = game.id("p1", adapt),
      gear = game.id("p2", "ogn-186-298");
    conquer(game, [source]);
    game.playerOne.chooseTargets([[gear]]);
    game.pass();
    game.pass();
    expect(game.card(source).buff).toBe(1);
    expect(game.card(gear).zone).toBe("trash");
    expect(game.playerTwo.state.hand).toHaveLength(0);
    expect(game.state.chain).toHaveLength(1);
    expect(game.state.chain[0].source.cardId).toBe("ogn-186-298");
    game.settle({ triggerOrder: "listed" });
    expect(game.playerTwo.state.hand).toHaveLength(1);
    expect(game.playerTwo.state.runeDeck).toHaveLength(0);
    expect(game.card(game.id("p2", runeIds.chaos, "board")).ready).toBe(false);
  });
  it("returns borrowed gear to its owner without changing who receives Adaptatron's buff", () => {
    const game = new RiftboundTestEngine(
      { p1: { board: [{ cardId: adapt }, { cardId: gearId, owner: "p2" }] } },
      fields,
    );
    const source = game.id("p1", adapt),
      gear = game.id("p1", gearId);
    conquer(game, [source]);
    game.playerOne.chooseTargets([[gear]]);
    game.settle({ triggerOrder: "listed" });
    expect(game.card(gear)).toMatchObject({ owner: "p2", controller: "p2", zone: "trash" });
    expect(game.playerTwo.state.trash).toContain(gear);
    expect(game.card(source).buff).toBe(1);
  });
  it("serializes the finalized linked effect and resolves it deterministically", () => {
    const game = new RiftboundTestEngine(
      { p1: { board: [{ cardId: adapt }, { cardId: gearId }] } },
      fields,
    );
    const source = game.id("p1", adapt),
      gear = game.id("p1", gearId);
    conquer(game, [source]);
    game.playerOne.chooseTargets([[gear]]);
    game.pass();
    const state = game.state,
      action = { type: "pass" as const };
    const restored = applyAction(JSON.parse(JSON.stringify(state)), state.priority, action);
    game.act(state.priority, action);
    expect(restored).toEqual({ ok: true, state: game.state });
    expect(game.card(source).buff).toBe(1);
  });
});
