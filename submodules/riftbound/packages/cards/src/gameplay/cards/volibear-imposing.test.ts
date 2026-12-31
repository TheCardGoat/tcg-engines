import { describe, expect, it } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import type { Domain } from "@tcg/riftbound-types";
import { RiftboundTestEngine, applyAction, keyword } from "../../../../engine/src/index.ts";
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

const voli = "ogn-158-298",
  vanguard = "ogn-219-298";
function moveSpell(
  game: RiftboundTestEngine,
  cardId: string,
  target: string,
  destination: "battlefield:0" | "battlefield:1" | "p1:base",
  player: PlayerId = "p1",
) {
  fund(game, cardId, player);
  game
    .asPlayer(player)
    .play(game.id(player, cardId, "hand"), { targets: [[target]], destinations: [destination] });
  game.settle({ triggerOrder: "listed" });
}
describe("Volibear Imposing movement actor", () => {
  it.each([voli, "ogn-158a-298"])(
    "%s draws once for an opposing grouped move while at base",
    (cardId) => {
      const game = new RiftboundTestEngine(
        {
          p1: { board: [{ cardId: vanguard }, { cardId: vanguard }] },
          p2: { board: [{ cardId }] },
        },
        fields,
      );
      const group = game.ids("p1", vanguard, "board");
      const before = game.state;
      game.playerOne.move(group, "battlefield:0");
      expect(game.playerTwo.state.hand).toHaveLength(0);
      expect(game.state.chain).toHaveLength(1);
      expect(game.state.chain[0]).toMatchObject({
        controller: "p2",
        source: { cardId },
        movement: { actor: "p1", destination: "battlefield:0" },
      });
      expect(game.state.events.filter((e) => e.type === "moved")).toHaveLength(2);
      const result = applyAction(JSON.parse(JSON.stringify(before)), "p1", {
        type: "move",
        cards: group,
        destination: "battlefield:0",
      });
      expect(JSON.parse(JSON.stringify(result))).toEqual(
        JSON.parse(JSON.stringify({ ok: true, state: game.state })),
      );
      game.settle({ triggerOrder: "listed" });
      expect(game.playerTwo.state.hand).toHaveLength(1);
      expect(game.state.showdown).toMatchObject({ location: "battlefield:0" });
    },
  );
  it("excludes its own battlefield and enforces Shield and Tank in that combat", () => {
    const game = new RiftboundTestEngine(
      {
        p1: { board: [{ cardId: "ogn-088-298" }, { cardId: "ogn-088-298" }] },
        p2: {
          board: [
            { cardId: voli, location: "battlefield:0" },
            { cardId: vanguard, location: "battlefield:0" },
          ],
        },
      },
      fields,
    );
    const bear = game.id("p2", voli),
      ally = game.id("p2", vanguard, "board");
    game.playerOne.move(game.ids("p1", "ogn-088-298"), "battlefield:0");
    expect(game.state.chain).toHaveLength(0);
    expect(keyword(game.state, game.card(bear), "shield")).toBe(3);
    expect(keyword(game.state, game.card(bear), "tank")).toBe(1);
    expect(game.might(bear)).toBe(13);
    game.pass();
    game.pass();
    game.playerOne.expectFailure({ type: "assignDamage", order: [ally, bear] });
    game.playerOne.assignDamage([bear, ally]);
    expect(game.state.showdown?.assignments.p1).toEqual({ [bear]: 13, [ally]: 3 });
    expect(game.playerTwo.state.hand).toHaveLength(0);
  });
  it("draws for each separate move, including different origins, without counting its controller's moves", () => {
    const game = new RiftboundTestEngine(
      {
        p1: { board: [{ cardId: vanguard }, { cardId: vanguard }] },
        p2: { board: [{ cardId: voli, location: "battlefield:1" }] },
      },
      fields,
    );
    const [first, second] = game.ids("p1", vanguard, "board");
    game.playerOne.move([first], "battlefield:0");
    game.settle({ triggerOrder: "listed" });
    game.pass();
    game.pass();
    game.playerOne.move([second], "battlefield:0");
    game.settle({ triggerOrder: "listed" });
    expect(game.playerTwo.state.hand).toHaveLength(2);
    const own = new RiftboundTestEngine(
      { p1: { board: [{ cardId: voli }, { cardId: vanguard }] } },
      fields,
    );
    own.playerOne.move([own.id("p1", vanguard, "board")], "battlefield:0");
    expect(own.state.chain).toHaveLength(0);
    expect(own.playerOne.state.hand).toHaveLength(0);
  });
  it("does not draw for a move to base", () => {
    const game = new RiftboundTestEngine(
      {
        p1: { board: [{ cardId: vanguard, location: "battlefield:0" }] },
        p2: { board: [{ cardId: voli }] },
      },
      fields,
    );
    game.playerOne.move([game.id("p1", vanguard, "board")], "p1:base");
    expect(game.state.chain).toHaveLength(0);
    expect(game.playerTwo.state.hand).toHaveLength(0);
  });
  it("attributes forced enemy movement to the spell caster, not the moving unit's controller", () => {
    const game = new RiftboundTestEngine(
      {
        p1: { hand: ["ogn-043-298"], board: [...resources(), { cardId: voli }] },
        p2: { board: [{ cardId: voli }, { cardId: vanguard }] },
      },
      fields,
    );
    const target = game.id("p2", vanguard, "board");
    moveSpell(game, "ogn-043-298", target, "battlefield:0");
    expect(game.playerOne.state.hand).toHaveLength(0);
    expect(game.playerTwo.state.hand).toHaveLength(1);
    expect(game.state.events.find((e) => e.type === "moved")).toMatchObject({
      card: target,
      actor: "p1",
      player: "p2",
    });
  });
  it("evaluates a moved Volibear at its new location and does not trigger on that same arrival", () => {
    const game = new RiftboundTestEngine(
      { p1: { hand: ["ogn-043-298"], board: resources() }, p2: { board: [{ cardId: voli }] } },
      fields,
    );
    const target = game.id("p2", voli);
    moveSpell(game, "ogn-043-298", target, "battlefield:0");
    expect(game.card(target).location).toBe("battlefield:0");
    expect(game.playerTwo.state.hand).toHaveLength(0);
  });
  it("tracks two destinations in a Tideturner exchange as one movement instruction", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["ogn-199-298"],
          board: [...resources(), { cardId: vanguard, location: "battlefield:0" }],
        },
        p2: { board: [{ cardId: voli, location: "battlefield:1" }] },
      },
      fields,
    );
    play(game, "ogn-199-298");
    game.playerOne.chooseTargets([[game.id("p1", vanguard, "board")]]);
    game.settle({ triggerOrder: "listed" });
    expect(game.state.events.filter((e) => e.type === "moved")).toHaveLength(2);
    expect(game.playerTwo.state.hand).toHaveLength(1);
  });
  it("each Volibear gets its own draw and keeps an earned trigger after source removal", () => {
    const game = new RiftboundTestEngine(
      {
        p1: { board: [{ cardId: vanguard }] },
        p2: { hand: ["ogn-104-298"], board: [...resources(), { cardId: voli }, { cardId: voli }] },
      },
      fields,
    );
    game.playerOne.move([game.id("p1", vanguard, "board")], "battlefield:0");
    const prompt = game.state.prompt;
    if (prompt?.type !== "orderTriggers") throw new Error("Expected ordering");
    game.playerTwo.orderTriggers(prompt.ids);
    const source = game.ids("p2", voli)[0];
    if (game.state.priority !== "p2") game.pass();
    play(game, "ogn-104-298", [[source]], "p2");
    game.settle({ triggerOrder: "listed" });
    expect(game.card(source).zone).toBe("hand");
    expect(game.playerTwo.state.hand).toHaveLength(3); // returned unit + two draws
  });
  it("a borrowed Volibear's controller receives the draw", () => {
    const game = new RiftboundTestEngine(
      { p1: { board: [{ cardId: vanguard }] }, p2: { board: [{ cardId: voli, owner: "p1" }] } },
      fields,
    );
    game.playerOne.move([game.id("p1", vanguard, "board")], "battlefield:0");
    game.settle({ triggerOrder: "listed" });
    expect(game.playerTwo.state.hand).toHaveLength(1);
    expect(game.playerOne.state.hand).toHaveLength(0);
  });
  it("ordinary entry and control-changing recall do not count as movement", () => {
    const game = new RiftboundTestEngine(
      {
        p1: { hand: [vanguard, "ogn-203-298"], board: resources() },
        p2: { board: [{ cardId: voli }, { cardId: "ogn-044-298", location: "battlefield:0" }] },
      },
      fields,
    );
    play(game, vanguard);
    game.settle({ triggerOrder: "listed" });
    play(game, "ogn-203-298", [[game.id("p2", "ogn-044-298")]]);
    game.settle({ triggerOrder: "listed" });
    expect(game.state.events.some((e) => e.type === "recalled")).toBe(true);
    expect(game.state.events.some((e) => e.type === "moved")).toBe(false);
    expect(game.playerTwo.state.hand).toHaveLength(0);
  });
  it("leaves ordinary per-unit departure triggers intact during a grouped move", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          board: [
            { cardId: "ogn-036-298", location: "battlefield:0" },
            { cardId: "ogn-036-298", location: "battlefield:0" },
          ],
        },
        p2: { board: [{ cardId: voli }] },
      },
      ["ogn-277-298", fields[1]],
    );
    const ids = game.ids("p1", "ogn-036-298"),
      before = game.might(ids[0]);
    game.playerOne.move(ids, "battlefield:1");
    game.settle({ triggerOrder: "listed" });
    expect(game.playerTwo.state.hand).toHaveLength(1);
    for (const id of ids) expect(game.might(id)).toBe(before + 1);
  });
});
