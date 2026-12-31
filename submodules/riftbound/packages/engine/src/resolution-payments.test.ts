import { testRunes as runeIds, runeBoard } from "./test-fixtures.ts";
import { describe, expect, it } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import { RiftboundTestEngine, projectGame, applyAction, suggestedActions } from "./index.ts";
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

describe("Power paid during resolution", () => {
  function bullet(reaction?: string, bonus = false) {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["ogn-268-298"],
          legend: "ogn-247-298",
          board: [
            ...runeBoard(12),
            { cardId: "ogn-040-298" },
            ...(bonus ? [{ cardId: "ogs-001-024" }] : []),
          ],
        },
        p2: {
          hand: reaction ? [reaction] : [],
          board: [
            ...runeBoard(12),
            { cardId: "ogn-088-298", location: "battlefield:0" },
            { cardId: "ogn-041-298", location: "battlefield:0" },
            { cardId: "ogn-049-298", location: "battlefield:1" },
          ],
        },
      },
      fields,
    );
    const targets = [game.id("p2", "ogn-088-298"), game.id("p2", "ogn-041-298")];
    play(game, "ogn-268-298", [["battlefield:0"]]);
    return { game, targets };
  }
  it("pays only the printed Energy before reactions and defers Power until resolution", () => {
    const { game, targets } = bullet();
    expect(game.state.prompt).toBeUndefined();
    expect(game.playerOne.state.energy).toBe(0);
    expect(game.playerOne.state.power).toEqual({});
    game.settle({ triggerOrder: "listed" });
    expect(game.state.prompt).toMatchObject({ type: "payPower", player: "p1" });
    game.playerOne.power(runeIds.calm, 2);
    game.playerOne.power(runeIds.order, 1);
    game.playerOne.payPower(3, { power: ["calm", "order", "calm"] });
    expect(targets.map((id) => game.card(id).damage)).toEqual([3, 3]);
    expect(game.card(game.id("p2", "ogn-049-298")).damage).toBe(0);
    expect(game.playerOne.state.power).toMatchObject({ calm: 0, order: 0 });
  });
  it("countering Bullet Time never opens its payment window", () => {
    const { game, targets } = bullet("ogn-064-298");
    game.pass();
    play(game, "ogn-064-298", [[game.id("p1", "ogn-268-298", "chain")]], "p2");
    game.settle({ triggerOrder: "listed" });
    expect(game.state.prompt).toBeUndefined();
    expect(targets.map((id) => game.card(id).damage)).toEqual([0, 0]);
    expect(game.state.events.some((e) => e.type === "powerPaid")).toBe(false);
  });
  it("chooses payment after a reaction changes the battlefield's occupants", () => {
    const { game, targets } = bullet("ogs-011-024");
    game.pass();
    play(game, "ogs-011-024", [[targets[0]]], "p2");
    game.settle({ triggerOrder: "listed" });
    game.playerOne.power(runeIds.body, 4);
    game.playerOne.payPower(4);
    expect(targets.map((id) => game.card(id).damage)).toEqual([0, 4]);
  });
  it("Add reactions suspend and resume the payment's parent resolution", () => {
    const { game, targets } = bullet();
    game.settle({ triggerOrder: "listed" });
    const spell = game.id("p1", "ogn-268-298", "chain");
    const priority = game.state.priority;
    game.playerOne.activate(game.id("p1", "ogn-040-298"), 0);
    expect(game.state.prompt).toMatchObject({ type: "payPower" });
    expect(game.state.resolution?.item.spell).toBe(spell);
    expect(game.state.priority).toBe(priority);
    expect(game.playerOne.state.played).toBe(0);
    expect(game.card(spell).zone).toBe("chain");
    const available = [...suggestedActions(game.state, "p1")];
    expect(available).toContainEqual({ type: "payPower", amount: 1 });
    expect(available).toContainEqual({ type: "payPower", amount: 0 });
    game.playerOne.payPower(1);
    expect(targets.map((id) => game.card(id).damage)).toEqual([1, 1]);
    expect(game.playerOne.state.played).toBe(1);
    expect(game.card(spell).zone).toBe("trash");
  });
  it("can exhaust and recycle runes during payment without opening a response window", () => {
    const { game, targets } = bullet();
    game.settle({ triggerOrder: "listed" });
    const rune = game.id("p1", runeIds.body, "board");
    game.playerOne.rune(rune, "energy");
    game.playerOne.rune(rune, "power");
    expect(game.state.prompt?.type).toBe("payPower");
    expect(game.playerOne.state.energy).toBe(1);
    game.playerTwo.expectFailure({ type: "pass" });
    game.playerTwo.expectFailure({
      type: "rune",
      card: game.id("p2", runeIds.body, "board"),
      mode: "power",
    });
    game.playerOne.payPower(1);
    expect(targets.map((id) => game.card(id).damage)).toEqual([1, 1]);
  });
  it("cannot spend Power restricted to playing spells on this cost within instructions", () => {
    const { game } = bullet();
    game.settle({ triggerOrder: "listed" });
    game.playerOne.activate(game.id("p1", "ogn-247-298"), 0);
    expect(game.playerOne.state.spellPower?.universal).toBe(1);
    const before = game.state;
    game.playerOne.expectFailure({ type: "payPower", amount: 1 });
    expect(game.state).toEqual(before);
    expect([...suggestedActions(game.state, "p1")].filter((a) => a.type === "payPower")).toEqual([
      { type: "payPower", amount: 0 },
    ]);
    game.playerOne.payPower(0);
    expect(game.playerOne.state.spellPower?.universal).toBe(1);
  });
  it("rejects invalid amounts and Power selections atomically", () => {
    const { game } = bullet();
    game.settle({ triggerOrder: "listed" });
    game.playerOne.power(runeIds.calm, 2);
    const before = game.state;
    for (const amount of [-1, 0.5, 3, Number.NaN, Number.POSITIVE_INFINITY]) {
      game.playerOne.expectFailure({ type: "payPower", amount });
      expect(game.state).toEqual(before);
    }
    for (const power of [["fury" as const], ["calm" as const, "calm" as const]]) {
      game.playerOne.expectFailure({ type: "payPower", amount: 1, power });
      expect(game.state).toEqual(before);
    }
    game.playerOne.expectFailure({ type: "pass" });
    game.playerTwo.expectFailure({ type: "payPower", amount: 0 });
    expect(game.state).toEqual(before);
  });
  it.each([0, 2])(
    "bonuses apply per damage instance only for a positive payment (%s)",
    (amount) => {
      const { game, targets } = bullet(undefined, true);
      game.settle({ triggerOrder: "listed" });
      if (amount) game.playerOne.power(runeIds.fury, amount);
      game.playerOne.payPower(amount);
      expect(targets.map((id) => game.card(id).damage)).toEqual([amount ? 3 : 0, amount ? 3 : 0]);
      expect(game.state.events.filter((e) => e.type === "damage")).toHaveLength(amount ? 2 : 0);
    },
  );
  it("prevention does not refund Power paid during resolution", () => {
    const { game, targets } = bullet("ogn-145-298");
    game.pass();
    play(game, "ogn-145-298", [], "p2");
    game.settle({ triggerOrder: "listed" });
    game.playerOne.power(runeIds.body, 2);
    game.playerOne.payPower(2);
    expect(targets.map((id) => game.card(id).damage)).toEqual([0, 0]);
    expect(game.playerOne.state.power.body).toBe(0);
  });
  it("serializes a payment window and resumes after adding a resource", () => {
    const { game } = bullet();
    game.settle({ triggerOrder: "listed" });
    game.playerOne.activate(game.id("p1", "ogn-040-298"), 0);
    const saved = JSON.parse(JSON.stringify(game.state));
    expect(projectGame(saved, "p1").prompt).toMatchObject({ type: "payPower" });
    const action = { type: "payPower" as const, amount: 1 };
    const result = applyAction(saved, "p1", action);
    game.act("p1", action);
    expect(result.state).toEqual(game.state);
  });
});
