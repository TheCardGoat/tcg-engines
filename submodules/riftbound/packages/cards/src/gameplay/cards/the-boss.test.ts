import { describe, expect, it } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import type { Domain } from "@tcg/riftbound-types";
import {
  RiftboundTestEngine,
  applyAction,
  suggestedActions,
  projectGame,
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

const boss = "ogn-269-298",
  vengeance = "ogn-229-298",
  unitId = "ogn-219-298";
function basic(legend = boss, buff = 1) {
  return new RiftboundTestEngine(
    {
      p1: {
        legend,
        hand: [vengeance, vengeance, "ogn-123-298", "ogn-208-298"],
        board: [
          ...resources(),
          { cardId: "ogn-040-298" },
          { cardId: unitId, buff, damage: 1, location: "battlefield:0" },
          { cardId: "ogn-049-298", buff: 1 },
        ],
      },
      p2: { hand: [vengeance], board: resources() },
    },
    fields,
  );
}
function threaten(game: RiftboundTestEngine, unit = game.id("p1", unitId, "board")) {
  play(game, vengeance, [[unit]]);
  game.settle({ triggerOrder: "listed" });
  return unit;
}
function payFor(game: RiftboundTestEngine, pay = true, domain: Domain = "body") {
  if (pay) game.playerOne.power(runeIds[domain], 1);
  game.playerOne.payDeathReplacement(pay);
  game.settle({ triggerOrder: "listed" });
}
describe("The Boss replacement costs and conquer trigger", () => {
  it.each([boss, "ogn-310-298", "ogn-310-star-298"])(
    "%s spends one Power, exhausts the legend and spends the unit's buff atomically",
    (legend) => {
      const game = basic(legend),
        unit = game.id("p1", unitId, "board"),
        source = game.id("p1", legend, "legend"),
        version = game.card(unit).version;
      threaten(game, unit);
      expect(game.state.prompt).toMatchObject({
        type: "replacementPayment",
        player: "p1",
        unit,
        source,
        exhaust: source,
        spendBuff: unit,
        cost: { energy: 0, power: 1, domains: [] },
      });
      expect(game.card(source).ready).toBe(true);
      expect(game.card(unit).buff).toBe(1);
      const before = game.state;
      game.playerOne.expectFailure({ type: "payDeathReplacement", pay: true });
      game.playerTwo.expectFailure({ type: "payDeathReplacement", pay: false });
      expect(game.state).toEqual(before);
      payFor(game);
      expect(game.card(source).ready).toBe(false);
      expect(game.card(unit)).toMatchObject({
        zone: "board",
        location: "p1:base",
        buff: 0,
        damage: 0,
        ready: false,
        version,
      });
      expect(game.state.events.filter((e) => e.type === "buffSpent")).toEqual([
        expect.objectContaining({ card: unit, amount: 1 }),
      ]);
      expect(game.playerOne.state.unitsDiedThisTurn ?? 0).toBe(0);
    },
  );
  it.each(["body", "order", "fury", "calm", "mind", "chaos"] as const)(
    "accepts %s Power for the printed rainbow symbol",
    (domain) => {
      const game = basic(),
        unit = threaten(game);
      payFor(game, true, domain);
      expect(game.card(unit).zone).toBe("board");
      expect(game.playerOne.state.power[domain]).toBe(0);
    },
  );
  it("declines without exhausting The Boss or spending Power, then can save another unit", () => {
    const game = basic(),
      first = threaten(game),
      second = game.id("p1", "ogn-049-298"),
      source = game.id("p1", boss);
    game.playerOne.power(runeIds.body, 1);
    game.playerOne.payDeathReplacement(false);
    game.settle({ triggerOrder: "listed" });
    expect(game.card(first).zone).toBe("trash");
    expect(game.card(source).ready).toBe(true);
    expect(game.playerOne.state.power.body).toBe(1);
    threaten(game, second);
    game.playerOne.payDeathReplacement(true);
    game.settle({ triggerOrder: "listed" });
    expect(game.card(second)).toMatchObject({ zone: "board", buff: 0 });
  });
  it("does not apply to unbuffed units and cannot apply while the legend is exhausted", () => {
    const game = basic(boss, 0),
      first = threaten(game);
    expect(game.state.prompt).toBeUndefined();
    expect(game.card(first).zone).toBe("trash");
    const second = game.id("p1", "ogn-049-298");
    threaten(game, second);
    payFor(game);
    expect(game.card(game.id("p1", boss)).ready).toBe(false);
    // The saved unit is unbuffed; paying never creates a persistent protection.
    expect(game.card(second).deathReplacements ?? []).toEqual([]);
  });
  it("saves only one of two simultaneous buffed victims, with the controller choosing which", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          legend: boss,
          hand: ["ogn-123-298"],
          board: [
            ...resources(),
            { cardId: unitId, buff: 1, location: "battlefield:0" },
            { cardId: "ogn-049-298", buff: 1, location: "battlefield:1" },
          ],
        },
      },
      fields,
    );
    const first = game.id("p1", unitId, "board"),
      second = game.id("p1", "ogn-049-298");
    play(game, "ogn-123-298");
    game.settle({ triggerOrder: "listed" });
    const prompt = game.state.prompt;
    if (prompt?.type !== "deathReplacement") throw new Error("Expected replacement order");
    const option = prompt.options.find((o) => o.unit === second)!;
    game.playerOne.chooseDeathReplacement(second, option.id);
    payFor(game);
    expect(game.card(second)).toMatchObject({
      zone: "board",
      location: "p1:base",
      buff: 0,
      damage: 0,
    });
    expect(game.card(first).zone).toBe("trash");
    expect(game.playerOne.state.unitsDiedThisTurn).toBe(1);
  });
  it("allows declining one simultaneous victim before saving the other without looping", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          legend: boss,
          hand: ["ogn-123-298"],
          board: [
            ...resources(),
            { cardId: unitId, buff: 1, location: "battlefield:0" },
            { cardId: "ogn-049-298", buff: 1, location: "battlefield:1" },
          ],
        },
      },
      fields,
    );
    const first = game.id("p1", unitId, "board"),
      second = game.id("p1", "ogn-049-298");
    play(game, "ogn-123-298");
    game.settle({ triggerOrder: "listed" });
    const prompt = game.state.prompt;
    if (prompt?.type !== "deathReplacement") throw new Error("Expected order");
    game.playerOne.chooseDeathReplacement(first, prompt.options.find((o) => o.unit === first)!.id);
    game.playerOne.payDeathReplacement(false);
    expect(game.state.prompt).toMatchObject({ type: "replacementPayment", unit: second });
    payFor(game);
    expect(game.card(first).zone).toBe("trash");
    expect(game.card(second).zone).toBe("board");
  });
  it("readies through a separate conquer trigger and can protect again that turn", () => {
    const game = basic(),
      first = threaten(game),
      source = game.id("p1", boss),
      second = game.id("p1", "ogn-049-298");
    payFor(game);
    game.playerOne.move([second], "battlefield:1");
    game.pass();
    game.pass();
    expect(game.state.chain.at(-1)?.source.id).toBe(source);
    expect(game.card(source).ready).toBe(false);
    game.settle({ triggerOrder: "listed" });
    expect(game.card(source).ready).toBe(true);
    expect(game.playerOne.state.points).toBe(1);
    threaten(game, second);
    payFor(game);
    expect(game.card(first).zone).toBe("board");
    expect(game.card(second).zone).toBe("board");
    expect(game.card(source).ready).toBe(false);
  });
  it("spends exactly one buff from a unit allowed to hold multiple counters", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          legend: boss,
          hand: [vengeance],
          board: [...resources(), { cardId: "ogn-078-298", buff: 2, damage: 1 }],
        },
      },
      fields,
    );
    const unit = game.id("p1", "ogn-078-298");
    threaten(game, unit);
    payFor(game);
    expect(game.card(unit)).toMatchObject({ zone: "board", buff: 1, damage: 0 });
  });
  it("can generate Power with an Add ability during lethal cleanup", () => {
    const game = basic(),
      unit = game.id("p1", unitId, "board");
    play(game, "ogn-123-298");
    game.settle({ triggerOrder: "listed" });
    game.playerOne.activate(game.id("p1", "ogn-040-298"), 0);
    expect(game.card(unit).zone).toBe("board");
    game.playerOne.payDeathReplacement(true);
    game.settle({ triggerOrder: "listed" });
    expect(game.card(unit)).toMatchObject({ zone: "board", damage: 0, buff: 0 });
  });
  it("replaces a kill cost without refunding it or repeating the payment", () => {
    const game = basic(),
      unit = game.id("p1", unitId, "board"),
      patron = game.id("p1", "ogn-208-298", "hand");
    fund(game, "ogn-208-298");
    game.playerOne.play(patron, { costs: [[unit]] });
    payFor(game);
    expect(game.card(patron).zone).toBe("board");
    expect(game.card(unit).zone).toBe("board");
    expect(game.playerOne.state.energy).toBe(0);
    expect(game.playerOne.state.finalized).toBe(1);
  });
  it("can decline The Boss while a mandatory Hourglass still saves the unit", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          legend: boss,
          hand: [vengeance],
          board: [...resources(), { cardId: "ogn-077-298" }, { cardId: unitId, buff: 1 }],
        },
      },
      fields,
    );
    const unit = threaten(game),
      source = game.id("p1", boss),
      prompt = game.state.prompt;
    if (prompt?.type !== "deathReplacement") throw new Error("Expected order");
    game.playerOne.chooseDeathReplacement(
      unit,
      prompt.options.find((o) => o.source === source)!.id,
    );
    payFor(game, false);
    expect(game.card(source).ready).toBe(true);
    expect(game.card(unit)).toMatchObject({ zone: "board", buff: 1 });
    expect(game.id("p1", "ogn-077-298", "trash")).toBeTruthy();
  });
  it("protects a controlled borrowed unit, preserving ownership and recalling to its controller", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          legend: boss,
          hand: [vengeance],
          board: [
            ...resources(),
            { cardId: unitId, owner: "p2", buff: 1, location: "battlefield:0" },
          ],
        },
      },
      fields,
    );
    const unit = threaten(game);
    payFor(game);
    expect(game.card(unit)).toMatchObject({
      zone: "board",
      owner: "p2",
      controller: "p1",
      location: "p1:base",
      buff: 0,
    });
  });
  it("serializes combined costs and replays suggested payments identically", () => {
    const game = basic();
    threaten(game);
    game.playerOne.power(runeIds.order, 1);
    const state = game.state,
      restored = JSON.parse(JSON.stringify(state)),
      action = { type: "payDeathReplacement" as const, pay: true };
    expect([...suggestedActions(state, "p1")]).toContainEqual(action);
    expect(projectGame(state, "p1").prompt).toMatchObject({
      type: "replacementPayment",
      exhaust: game.id("p1", boss),
      spendBuff: game.id("p1", unitId, "board"),
    });
    const actual = applyAction(state, "p1", action),
      replay = applyAction(restored, "p1", action);
    expect(actual.ok).toBe(true);
    expect(JSON.parse(JSON.stringify(actual))).toEqual(JSON.parse(JSON.stringify(replay)));
  });
  it("does not offer a second buffed unit protection while exhausted", () => {
    const game = basic(),
      first = threaten(game);
    payFor(game);
    const second = game.id("p1", "ogn-049-298");
    threaten(game, second);
    expect(game.state.prompt).toBeUndefined();
    expect(game.card(second).zone).toBe("trash");
    expect(game.card(first).zone).toBe("board");
  });
  it("an opponent's conquer does not ready The Boss", () => {
    const game = new RiftboundTestEngine(
      {
        p1: { hand: [vengeance], board: [...resources(), { cardId: "ogn-088-298" }] },
        p2: { legend: boss, board: [...resources(), { cardId: unitId, buff: 1 }] },
      },
      fields,
    );
    const unit = game.id("p2", unitId, "board"),
      source = game.id("p2", boss);
    play(game, vengeance, [[unit]]);
    game.settle({ triggerOrder: "listed" });
    game.playerTwo.power(runeIds.body, 1);
    game.playerTwo.payDeathReplacement(true);
    game.settle({ triggerOrder: "listed" });
    expect(game.card(source).ready).toBe(false);
    game.playerOne.move([game.id("p1", "ogn-088-298")], "battlefield:0");
    game.pass();
    game.pass();
    expect(game.state.chain).toHaveLength(0);
    expect(game.card(source).ready).toBe(false);
    expect(game.playerOne.state.points).toBe(1);
  });
  it("holding a battlefield is not a conquer trigger", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          legend: boss,
          hand: [vengeance],
          board: [
            ...resources(),
            { cardId: unitId, buff: 1 },
            { cardId: "ogn-049-298", location: "battlefield:0" },
          ],
        },
      },
      fields,
    );
    const source = game.id("p1", boss);
    threaten(game);
    payFor(game);
    game.playerOne.endTurn();
    game.settle({ triggerOrder: "listed" });
    game.playerTwo.endTurn();
    expect(game.playerOne.state.points).toBe(1);
    expect(game.state.chain.map((item) => item.source.id)).not.toContain(source);
    expect(game.state.events.filter((e) => e.type === "readied" && e.card === source)).toHaveLength(
      1,
    );
  });
});
