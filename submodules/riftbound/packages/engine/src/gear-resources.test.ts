import { describe, expect, it } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import {
  RiftboundTestEngine,
  applyAction,
  activatedAbilities,
  projectGame,
  suggestedActions,
} from "./index.ts";
import type { PlayerFixture } from "./index.ts";
const legend = "sfd-189-221",
  snax = "sfd-046-221",
  sword = "sfd-095-221",
  unit = "ogn-219-298";
const runes = {
  fury: "ogn-007-298",
  calm: "ogn-042-298",
  mind: "ogn-089-298",
  body: "ogn-126-298",
  chaos: "ogn-166-298",
  order: "ogn-214-298",
};
function setup(p1: PlayerFixture = {}, p2: PlayerFixture = {}) {
  return new RiftboundTestEngine(
    {
      p1: {
        legend,
        ...p1,
        board: [
          ...Object.values(runes).flatMap((cardId) =>
            Array.from({ length: 12 }, () => ({ cardId })),
          ),
          ...(p1.board ?? []),
        ],
      },
      p2,
    },
    ["ogn-278-298", "ogn-295-298"],
  );
}

function add(game: RiftboundTestEngine, cardId = legend) {
  game.playerOne.activate(game.id("p1", cardId), 0);
}
function remaining(game: RiftboundTestEngine) {
  return game.playerOne.state.gearPower?.universal ?? 0;
}

describe("Fire Below the Mountain restricted Power", () => {
  it.each([legend, "sfd-244-221"])(
    "adds immediately, exhausts, and publicly projects its separate pool (%s)",
    (cardId) => {
      const game = setup({ legend: cardId });
      add(game, cardId);
      expect(game.state.chain).toHaveLength(0);
      expect(game.card(game.id("p1", cardId)).ready).toBe(false);
      expect(game.playerOne.state.power.universal ?? 0).toBe(0);
      expect(remaining(game)).toBe(1);
      expect(projectGame(game.state, "p2").players.p1.gearPower).toEqual({ universal: 1 });
      game.playerOne.expectFailure({ type: "activate", card: game.id("p1", cardId), ability: 0 });
    },
  );
  it("pays gear's matching-domain Power and prefers restricted resources", () => {
    const game = setup({ hand: [snax] });
    add(game);
    game.playerOne.energy(1);
    game.playerOne.power(runes.calm);
    const card = game.id("p1", snax, "hand");
    game.playerOne.play(card);
    game.settle({ triggerOrder: "listed" });
    expect(game.card(card).zone).toBe("board");
    expect(remaining(game)).toBe(0);
    expect(
      projectGame(game.state, "p2")
        .events.filter((e) => e.type === "resourcesSpent")
        .at(-1)?.payment,
    ).toContainEqual({ pool: "gear", resource: "universal", amount: 1 });
    expect(game.playerOne.state.power.calm).toBe(1);
    expect(game.playerOne.state.hand).toHaveLength(1);
  });
  it("honors explicit ordinary Power and rejects wrong or surplus selections atomically", () => {
    const game = setup({ hand: [snax] });
    add(game);
    game.playerOne.energy(1);
    game.playerOne.power(runes.calm);
    game.playerOne.power(runes.fury);
    const action = { type: "play" as const, card: game.id("p1", snax, "hand") },
      before = game.state;
    game.playerOne.expectFailure({ ...action, power: ["fury"] });
    game.playerOne.expectFailure({ ...action, power: ["universal", "calm"] });
    expect(game.state).toEqual(before);
    game.act("p1", { ...action, power: ["calm"] });
    expect(remaining(game)).toBe(1);
    expect(game.playerOne.state.power.calm).toBe(0);
  });
  it("pays an Equip activation", () => {
    const game = setup({ board: [{ cardId: sword }, { cardId: unit }] });
    add(game);
    const gear = game.id("p1", sword),
      target = game.id("p1", unit, "board");
    game.playerOne.activate(gear, 0, { targets: [[target]] });
    game.settle({ triggerOrder: "listed" });
    expect(remaining(game)).toBe(0);
    expect(game.might(target)).toBe(6);
  });
  it("pays a gear ability even when that gear is sacrificed as an additional cost", () => {
    const game = setup({ board: [{ cardId: snax }] });
    add(game);
    game.playerOne.energy(1);
    const card = game.id("p1", snax);
    game.playerOne.activate(card, 0, { costs: [[card]] });
    game.settle({ triggerOrder: "listed" });
    expect(remaining(game)).toBe(0);
    expect(game.card(card).zone).toBe("trash");
    expect(game.playerOne.state.hand).toHaveLength(1);
  });
  it("pays Deflect when a gear ability targets an enemy", () => {
    const game = setup(
      { board: [{ cardId: "sfd-052-221" }] },
      { board: [{ cardId: "ogn-013-298", location: "battlefield:0" }] },
    );
    add(game);
    const target = game.id("p2", "ogn-013-298"),
      before = game.might(target);
    game.playerOne.activate(game.id("p1", "sfd-052-221"), 0, { targets: [[target]] });
    game.settle({ triggerOrder: "listed" });
    expect(remaining(game)).toBe(0);
    expect(game.might(target)).toBe(before + 3);
  });
  it.each(["sfd-171-221", "ogn-024-298"])(
    "cannot pay a unit or spell's Power cost (%s)",
    (cardId) => {
      const game = setup(
        { hand: [cardId] },
        { board: [{ cardId: unit, location: "battlefield:0" }] },
      );
      add(game);
      const def = getGameplayCard(cardId);
      game.playerOne.energy(def.cost.energy);
      const action = {
        type: "play" as const,
        card: game.id("p1", cardId, "hand"),
        targets: def.kind === "spell" ? [[game.id("p2", unit, "board")]] : [],
      };
      const before = game.state;
      game.playerOne.expectFailure(action);
      expect(game.state).toEqual(before);
      game.playerOne.power(runes[def.cost.domains[0]], def.cost.power);
      game.act("p1", action);
      expect(remaining(game)).toBe(1);
    },
  );
  it("cannot pay a unit's activated ability", () => {
    const game = setup({ board: [{ cardId: "sfd-088-221", location: "battlefield:0" }] });
    add(game);
    game.playerOne.energy(1);
    const action = { type: "activate" as const, card: game.id("p1", "sfd-088-221"), ability: 0 },
      before = game.state;
    game.playerOne.expectFailure(action);
    expect(game.state).toEqual(before);
    game.playerOne.power(runes.mind);
    game.act("p1", action);
    game.settle({ triggerOrder: "listed" });
    expect(game.playerOne.state.hand).toHaveLength(1);
    expect(remaining(game)).toBe(1);
  });
  it("cannot pay gear text borrowed by Heimerdinger", () => {
    const game = setup({ board: [{ cardId: snax }, { cardId: "ogn-111-298" }] });
    add(game);
    game.playerOne.energy(1);
    const card = game.id("p1", "ogn-111-298");
    const ability = activatedAbilities(game.state, game.card(card)).find(
      (o) => o.ability.cost?.power === 1,
    );
    if (!ability) throw new Error("Missing borrowed ability");
    const action = { type: "activate" as const, card, ability: ability.id, costs: [[card]] },
      before = game.state;
    game.playerOne.expectFailure(action);
    expect(game.state).toEqual(before);
    game.playerOne.power(runes.calm);
    game.act("p1", action);
    game.settle({ triggerOrder: "listed" });
    expect(game.card(card).zone).toBe("trash");
    expect(remaining(game)).toBe(1);
  });
  it("pays a triggered gear ability, including after saving and resuming its payment prompt", () => {
    const game = setup({ board: [{ cardId: "ogn-152-298" }, { cardId: "ogn-078-298" }] });
    const lee = game.id("p1", "ogn-078-298");
    game.playerOne.activate(lee, 0);
    game.settle({ triggerOrder: "listed" });
    expect(game.state.prompt?.type).toBe("targets");
    add(game);
    const action = { type: "chooseTargets" as const, targets: [], payCost: true };
    const restored = applyAction(JSON.parse(JSON.stringify(game.state)), "p1", action);
    game.act("p1", action);
    expect(restored.ok && restored.state).toEqual(game.state);
    game.settle({ triggerOrder: "listed" });
    expect(game.card(lee).ready).toBe(true);
    expect(game.card(game.id("p1", "ogn-152-298")).ready).toBe(false);
    expect(remaining(game)).toBe(0);
  });
  it("cannot pay a unit's triggered move ability", () => {
    const porter = "sfd-125-221",
      game = setup({ board: [{ cardId: porter }, { cardId: unit }] });
    add(game);
    game.playerOne.move([game.id("p1", porter)], "battlefield:1");
    game.settle({ triggerOrder: "listed" });
    expect(game.state.prompt?.type).toBe("targets");
    const action = {
        type: "chooseTargets" as const,
        targets: [[game.id("p1", unit, "board")]],
        payCost: true,
      },
      before = game.state;
    game.playerOne.expectFailure(action);
    expect(game.state).toEqual(before);
    game.playerOne.power(runes.chaos);
    game.act("p1", action);
    game.settle({ triggerOrder: "listed" });
    expect(game.card(game.id("p1", unit, "board")).location).toBe("battlefield:1");
    expect(remaining(game)).toBe(1);
  });
  it("cannot pay to hide gear", () => {
    const game = setup({
      hand: ["sfd-139-221"],
      board: [{ cardId: unit, location: "battlefield:0" }],
    });
    add(game);
    const action = {
        type: "hide" as const,
        card: game.id("p1", "sfd-139-221", "hand"),
        location: "battlefield:0" as const,
      },
      before = game.state;
    game.playerOne.expectFailure(action);
    expect(game.state).toEqual(before);
    game.playerOne.power(runes.mind);
    game.act("p1", action);
    expect(remaining(game)).toBe(1);
  });
  it("cannot pay a cost within a spell's instructions and omits it from suggestions", () => {
    const game = setup(
      { hand: ["ogn-268-298"] },
      { board: [{ cardId: unit, location: "battlefield:0" }] },
    );
    game.playerOne.energy(getGameplayCard("ogn-268-298").cost.energy);
    game.playerOne.play(game.id("p1", "ogn-268-298", "hand"), { targets: [["battlefield:0"]] });
    game.settle({ triggerOrder: "listed" });
    expect(game.state.prompt?.type).toBe("payPower");
    add(game);
    const before = game.state;
    game.playerOne.expectFailure({ type: "payPower", amount: 1 });
    expect(game.state).toEqual(before);
    expect([...suggestedActions(game.state, "p1")].filter((a) => a.type === "payPower")).toEqual([
      { type: "payPower", amount: 0 },
    ]);
    game.playerOne.payPower(0);
    expect(remaining(game)).toBe(1);
  });
  it.each([false, true])(
    "distinguishes a delayed gear replacement from borrowed unit text (borrowed=%s)",
    (borrowed) => {
      const armory = "ogn-023-298",
        vengeance = "ogn-229-298";
      const game = setup({
        hand: [unit, vengeance],
        board: [
          { cardId: armory },
          { cardId: "ogn-111-298" },
          { cardId: unit, location: "battlefield:0" },
        ],
      });
      const target = game.id("p1", unit, "board"),
        gear = game.id("p1", armory);
      const source = borrowed ? game.id("p1", "ogn-111-298") : gear;
      const ability = activatedAbilities(game.state, game.card(source)).find((o) =>
        borrowed ? String(o.id).includes(gear) : o.id === 0,
      );
      if (!ability) throw new Error("Missing protection ability");
      game.playerOne.activate(source, ability.id, {
        targets: [[target]],
        costs: [[game.id("p1", unit, "hand")]],
      });
      game.settle({ triggerOrder: "listed" });
      add(game);
      game.playerOne.energy(4);
      game.playerOne.power(runes.order, 2);
      game.playerOne.play(game.id("p1", vengeance, "hand"), { targets: [[target]] });
      game.settle({ triggerOrder: "listed" });
      expect(game.state.prompt?.type).toBe("replacementPayment");
      if (borrowed) {
        const before = game.state;
        game.playerOne.expectFailure({ type: "payDeathReplacement", pay: true });
        expect(game.state).toEqual(before);
        game.playerOne.power(runes.fury);
      }
      game.playerOne.payDeathReplacement(true);
      game.settle({ triggerOrder: "listed" });
      expect(game.card(target)).toMatchObject({
        zone: "board",
        location: "p1:base",
        ready: false,
      });
      expect(remaining(game)).toBe(borrowed ? 1 : 0);
    },
  );
  it("legend Add does not trigger Prize of Progress; spending it on Equip does", () => {
    const prize = "sfd-075-221",
      game = setup({ board: [{ cardId: prize }, { cardId: sword }] });
    const target = game.id("p1", prize);
    add(game);
    expect(game.state.chain).toHaveLength(0);
    expect(game.might(target)).toBe(3);
    game.playerOne.activate(game.id("p1", sword), 0, { targets: [[target]] });
    game.settle({ triggerOrder: "listed" });
    expect(game.might(target)).toBe(6);
  });
  it("expires unused restricted Power at the turn boundary", () => {
    const game = setup();
    add(game);
    game.playerOne.endTurn();
    game.settle({ triggerOrder: "listed" });
    expect(game.playerOne.state.gearPower).toEqual({});
  });
});
