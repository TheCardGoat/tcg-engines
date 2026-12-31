import { describe, expect, it } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import type { Domain } from "@tcg/riftbound-types";
import {
  RiftboundTestEngine,
  applyAction,
  suggestedActions,
  might,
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

describe("Overt Operation", () => {
  const operation = "ogn-153-298";
  function fixture(extraHand: string[] = [], warden = false) {
    return new RiftboundTestEngine(
      {
        p1: {
          hand: [operation, ...extraHand],
          board: [
            ...resources(),
            { cardId: "ogn-219-298", buff: 1, ready: false, damage: 4 },
            { cardId: "ogn-049-298", buff: 1 },
            { cardId: "ogn-135-298", ready: false, location: "battlefield:0" },
            { cardId: "ogn-078-298", buff: 3, ready: false },
            { cardId: "ogn-088-298", buff: 1, ready: false },
            { cardId: "ogn-081-298", ready: false },
          ],
        },
        p2: {
          hand: ["ogn-064-298"],
          board: [
            ...resources(),
            { cardId: "ogn-155-298", buff: 1, ready: false },
            ...(warden ? [{ cardId: "ogn-070-298", location: "battlefield:1" as const }] : []),
          ],
        },
      },
      fields,
    );
  }
  function cast(game: RiftboundTestEngine) {
    play(game, operation);
    game.settle({ triggerOrder: "listed" });
  }
  it("spends one buff per chosen unit, readies it, then buffs every friendly unit", () => {
    const game = fixture();
    cast(game);
    const exhausted = game.id("p1", "ogn-219-298", "board"),
      alreadyReady = game.id("p1", "ogn-049-298"),
      multi = game.id("p1", "ogn-078-298"),
      unbuffed = game.id("p1", "ogn-135-298"),
      skipped = game.id("p1", "ogn-088-298");
    expect(game.state.prompt).toMatchObject({
      type: "cards",
      reason: "readyBySpendingBuff",
      min: 0,
      max: 4,
      options: [exhausted, alreadyReady, multi, skipped],
    });
    const start = game.state.events.length;
    game.playerOne.chooseCards([multi, alreadyReady, exhausted]);
    expect(game.card(exhausted)).toMatchObject({
      zone: "board",
      ready: true,
      buff: 1,
      damage: 4,
    });
    expect(game.card(alreadyReady)).toMatchObject({ ready: true, buff: 1 });
    expect(game.card(multi)).toMatchObject({ ready: true, buff: 3 });
    expect(game.card(unbuffed)).toMatchObject({ ready: false, buff: 1 });
    expect(game.card(skipped)).toMatchObject({ ready: false, buff: 1 });
    expect(game.card(game.id("p2", "ogn-155-298"))).toMatchObject({ ready: false, buff: 1 });
    expect(game.card(game.id("p1", "ogn-081-298"))).toMatchObject({ ready: false, buff: 0 });
    expect(
      game.state.events
        .slice(start)
        .filter((e) => ["buffSpent", "readied", "buffed"].includes(e.type))
        .map((e) => [e.type, e.card]),
    ).toEqual([
      ["buffSpent", multi],
      ["readied", multi],
      ["buffSpent", alreadyReady],
      ["buffSpent", exhausted],
      ["readied", exhausted],
      ["buffed", exhausted],
      ["buffed", alreadyReady],
      ["buffed", unbuffed],
      ["buffed", multi],
    ]);
  });
  it("may decline every payment and still buffs all friendly units", () => {
    const game = fixture();
    cast(game);
    game.playerOne.chooseCards([]);
    expect(game.card(game.id("p1", "ogn-219-298", "board"))).toMatchObject({
      ready: false,
      buff: 1,
    });
    expect(game.card(game.id("p1", "ogn-135-298"))).toMatchObject({ ready: false, buff: 1 });
    expect(game.card(game.id("p1", "ogn-078-298"))).toMatchObject({ ready: false, buff: 4 });
    expect(game.state.events.some((e) => e.type === "buffSpent")).toBe(false);
  });
  it("skips the payment prompt when no friendly unit has a buff", () => {
    const game = new RiftboundTestEngine(
      {
        p1: { hand: [operation], board: [...resources(), { cardId: "ogn-219-298", ready: false }] },
      },
      fields,
    );
    cast(game);
    expect(game.state.prompt).toBeUndefined();
    expect(game.card(game.id("p1", "ogn-219-298", "board"))).toMatchObject({
      ready: false,
      buff: 1,
    });
  });
  it("rejects repeated units, unbuffed units, opponents, other card kinds, and reactions during payment", () => {
    const game = fixture();
    cast(game);
    const multi = game.id("p1", "ogn-078-298"),
      before = game.state;
    for (const cards of [
      [multi, multi],
      [game.id("p1", "ogn-135-298")],
      [game.id("p2", "ogn-155-298")],
      [game.id("p1", "ogn-081-298")],
      [game.id("p1", runeIds.mind, "board")],
    ]) {
      game.playerOne.expectFailure({ type: "chooseCards", cards });
      expect(game.state).toEqual(before);
    }
    game.playerTwo.expectFailure({ type: "chooseCards", cards: [] });
    game.playerOne.expectFailure({ type: "chooseCards", cards: [multi], order: [multi] });
    game.playerOne.expectFailure({ type: "pass" });
    game.playerOne.expectFailure({
      type: "rune",
      card: game.id("p1", runeIds.mind, "board"),
      mode: "power",
    });
  });
  it("spends the chosen buff even when Warden prevents readying, then restores it with the final buff", () => {
    const game = fixture([], true);
    cast(game);
    const unit = game.id("p1", "ogn-219-298", "board");
    game.playerOne.chooseCards([unit]);
    expect(game.card(unit)).toMatchObject({
      zone: "board",
      ready: false,
      buff: 1,
      damage: 4,
    });
    expect(
      game.state.events
        .filter((e) => e.card === unit && ["buffSpent", "readied", "buffed"].includes(e.type))
        .map((e) => e.type),
    ).toEqual(["buffSpent", "buffed"]);
  });
  it("calculates payment candidates on resolution after a reaction returns a buffed unit", () => {
    const game = fixture(["ogn-104-298"]),
      returned = game.id("p1", "ogn-219-298", "board");
    play(game, operation);
    play(game, "ogn-104-298", [[returned]]);
    game.settle({ triggerOrder: "listed" });
    const prompt = game.state.prompt;
    expect(prompt).toMatchObject({ type: "cards", reason: "readyBySpendingBuff", max: 3 });
    if (prompt?.type !== "cards") throw new Error("Missing payment");
    expect(prompt.options).not.toContain(returned);
    game.playerOne.chooseCards([]);
    expect(game.card(returned)).toMatchObject({ zone: "hand", buff: 0 });
  });
  it("does not spend buffs or ready units when countered", () => {
    const game = fixture();
    play(game, operation);
    game.pass();
    play(game, "ogn-064-298", [[game.id("p1", operation, "chain")]], "p2");
    game.settle({ triggerOrder: "listed" });
    expect(game.state.prompt).toBeUndefined();
    expect(game.card(game.id("p1", "ogn-219-298", "board"))).toMatchObject({
      ready: false,
      buff: 1,
    });
    expect(game.card(game.id("p1", "ogn-135-298")).buff).toBe(0);
    expect(game.state.events.some((e) => e.type === "buffSpent")).toBe(false);
  });
  it("defers ready triggers until all payments and the final buff have finished", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: [operation],
          board: [
            ...resources(),
            { cardId: "ogn-143-298" },
            { cardId: "ogn-219-298", ready: false, buff: 1 },
            { cardId: "ogn-049-298", ready: false, buff: 1 },
          ],
        },
      },
      fields,
    );
    cast(game);
    const units = [game.id("p1", "ogn-219-298", "board"), game.id("p1", "ogn-049-298")];
    game.playerOne.chooseCards(units);
    expect(game.state.resolution).toBeUndefined();
    expect(game.state.prompt).toBeUndefined();
    expect(game.state.triggers).toHaveLength(0);
    expect(game.state.chain).toHaveLength(2);
    expect(game.state.chain.map((item) => item.subject?.id)).toEqual(units);
    for (const unit of units)
      expect(game.card(unit)).toMatchObject({ ready: true, buff: 1, modifiers: [] });
    game.settle({ triggerOrder: "listed" });
    expect(units.map((id) => game.might(id))).toEqual([6, 7]);
  });
  it("uses control rather than ownership for buff payment and the final buff", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: [operation],
          board: [...resources(), { cardId: "ogn-219-298", owner: "p2", buff: 1, ready: false }],
        },
        p2: { board: [{ cardId: "ogn-049-298", owner: "p1", ready: false }] },
      },
      fields,
    );
    cast(game);
    const borrowed = game.id("p1", "ogn-219-298", "board");
    game.playerOne.chooseCards([borrowed]);
    expect(game.card(borrowed)).toMatchObject({
      owner: "p2",
      controller: "p1",
      ready: true,
      buff: 1,
    });
    expect(game.card(game.id("p2", "ogn-049-298"))).toMatchObject({
      owner: "p1",
      ready: false,
      buff: 0,
    });
  });
  it("suggests legal subsets and resumes the payment prompt from serialized state", () => {
    const game = fixture();
    cast(game);
    const unit = game.id("p1", "ogn-219-298", "board"),
      multi = game.id("p1", "ogn-078-298");
    const suggestions = [...suggestedActions(game.state, "p1")];
    expect(suggestions).toContainEqual({ type: "chooseCards", cards: [] });
    expect(suggestions).toContainEqual({ type: "chooseCards", cards: [unit, multi] });
    const action = { type: "chooseCards" as const, cards: [multi, unit] };
    const result = applyAction(JSON.parse(JSON.stringify(game.state)), "p1", action);
    game.act("p1", action);
    expect(result).toEqual({ ok: true, state: game.state });
  });
});
