import { describe, expect, it } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import { RiftboundTestEngine, applyAction, activatedAbilities } from "./index.ts";
import type { PlayerFixture, PlayerId } from "./index.ts";
const prize = "sfd-075-221",
  explorer = "sfd-100-221",
  dragon = "sfd-101-221";
const unit = "ogn-219-298",
  heart = "sfd-052-221",
  gold = "sfd-t03",
  sword = "sfd-095-221";
const hunter = "ogn-150-298",
  albus = "ogn-230-298",
  lee = "ogn-078-298";
const runes = {
  fury: "ogn-007-298",
  calm: "ogn-042-298",
  mind: "ogn-089-298",
  body: "ogn-126-298",
  chaos: "ogn-166-298",
  order: "ogn-214-298",
};
function setup(p1: PlayerFixture = {}, p2: PlayerFixture = {}) {
  const resources = () =>
    Object.values(runes).flatMap((cardId) => Array.from({ length: 12 }, () => ({ cardId })));
  return new RiftboundTestEngine(
    {
      p1: { ...p1, board: [...resources(), ...(p1.board ?? [])] },
      p2: { ...p2, board: [...resources(), ...(p2.board ?? [])] },
    },
    ["ogn-278-298", "ogn-295-298"],
  );
}

function fund(game: RiftboundTestEngine, cardId: string, player: PlayerId = "p1") {
  const cost = getGameplayCard(cardId).cost;
  game.asPlayer(player).energy(cost.energy);
  if (cost.power) game.asPlayer(player).power(runes[cost.domains[0]], cost.power);
}
function cast(
  game: RiftboundTestEngine,
  cardId: string,
  targets: string[][] = [],
  player: PlayerId = "p1",
) {
  if (game.state.priority !== player) game.pass();
  fund(game, cardId, player);
  game.asPlayer(player).play(game.id(player, cardId, "hand"), { targets });
  game.settle({ triggerOrder: "listed" });
}
function power(game: RiftboundTestEngine, id = game.id("p1", prize, "board")) {
  return game.might(id);
}
function select(game: RiftboundTestEngine, targets: string[][]) {
  expect(game.state.prompt?.type).toBe("targets");
  game.playerOne.chooseTargets(targets);
  game.settle({ triggerOrder: "listed" });
}
function drawCount(game: RiftboundTestEngine, player: PlayerId = "p1") {
  return game.state.events.filter((e) => e.type === "draw" && e.player === player).length;
}

describe("Prize of Progress observes resolved gear abilities", () => {
  it("waits for resolution, then puts a separate Might trigger on the chain", () => {
    const game = setup({ board: [{ cardId: prize }, { cardId: heart }, { cardId: unit }] });
    const target = game.id("p1", unit, "board");
    game.playerOne.activate(game.id("p1", heart), 0, { targets: [[target]] });
    expect(power(game)).toBe(3);
    expect(game.state.chain).toHaveLength(1);
    game.pass();
    game.pass();
    expect(power(game, target)).toBe(7);
    expect(power(game)).toBe(3);
    expect(game.state.chain).toHaveLength(1);
    expect(game.state.chain[0].source.cardId).toBe(prize);
    game.settle({ triggerOrder: "listed" });
    expect(power(game)).toBe(4);
    game.playerOne.endTurn();
    game.settle({ triggerOrder: "listed" });
    expect(power(game)).toBe(3);
  });
  it("does not trigger when the gear ability is countered", () => {
    const game = setup(
      { board: [{ cardId: prize }, { cardId: heart }] },
      { hand: ["sfd-045-221"], board: [{ cardId: unit }] },
    );
    game.playerOne.activate(game.id("p1", heart), 0, { targets: [[game.id("p2", unit, "board")]] });
    const ability = game.state.chain[0].id;
    cast(game, "sfd-045-221", [[ability]], "p2");
    expect(power(game)).toBe(3);
    expect(game.card(game.id("p1", heart)).ready).toBe(false);
  });
  it("still triggers when a resolved gear ability's chosen unit has left", () => {
    const game = setup({
      hand: ["ogn-104-298"],
      board: [{ cardId: prize }, { cardId: heart }, { cardId: unit }],
    });
    const target = game.id("p1", unit, "board");
    game.playerOne.activate(game.id("p1", heart), 0, { targets: [[target]] });
    cast(game, "ogn-104-298", [[target]]);
    expect(game.card(target).zone).toBe("hand");
    expect(power(game)).toBe(4);
  });
  it("observes Add reactions even when the gear was sacrificed as a cost", () => {
    const game = setup({ board: [{ cardId: prize }, { cardId: gold }] });
    const id = game.id("p1", gold);
    game.playerOne.activate(id, 0, { costs: [[id]] });
    expect(game.card(id).zone).not.toBe("board");
    expect(game.playerOne.state.power.universal).toBe(1);
    expect(game.state.chain).toHaveLength(1);
    expect(power(game)).toBe(3);
    game.settle({ triggerOrder: "listed" });
    expect(power(game)).toBe(4);
  });
  it("normal Equip is a gear ability, while Weaponmaster pays an Equip cost without using it", () => {
    const game = setup({ hand: ["sfd-113-221"], board: [{ cardId: prize }, { cardId: sword }] });
    const equipment = game.id("p1", sword),
      target = game.id("p1", prize);
    game.playerOne.power(runes.body);
    game.playerOne.activate(equipment, 0, { targets: [[target]] });
    game.settle({ triggerOrder: "listed" });
    expect(power(game)).toBe(6); // Printed 3, Equipment +2, trigger +1.
    cast(game, "sfd-113-221");
    select(game, [[equipment]]);
    expect(game.state.prompt?.type).toBe("equipPayment");
    game.playerOne.payEquip({ pay: true, ability: 0 });
    game.settle({ triggerOrder: "listed" });
    expect(power(game)).toBe(4);
  });
  it("does not count borrowed gear text activated by a unit", () => {
    const game = setup({
      board: [{ cardId: prize }, { cardId: heart }, { cardId: "ogn-111-298" }, { cardId: unit }],
    });
    const heimer = game.id("p1", "ogn-111-298"),
      gear = game.id("p1", heart);
    const option = activatedAbilities(game.state, game.card(heimer)).find((o) =>
      String(o.id).includes(gear),
    );
    expect(option).toBeDefined();
    if (!option) throw new Error("Missing borrowed ability");
    game.playerOne.activate(heimer, option.id, { targets: [[game.id("p1", unit, "board")]] });
    game.settle({ triggerOrder: "listed" });
    expect(power(game)).toBe(3);
  });
  it("does not observe enemy gear uses or ordinary rune resource actions", () => {
    const game = setup(
      { board: [{ cardId: prize }] },
      { board: [{ cardId: heart }, { cardId: unit }] },
    );
    game.playerOne.energy(1);
    game.playerOne.power(runes.mind);
    expect(power(game)).toBe(3);
    game.playerOne.endTurn();
    game.settle({ triggerOrder: "listed" });
    game.playerTwo.activate(game.id("p2", heart), 0, { targets: [[game.id("p2", unit, "board")]] });
    game.settle({ triggerOrder: "listed" });
    expect(power(game)).toBe(3);
  });
  it("stacks independently for multiple observers and gear uses", () => {
    const game = setup({
      board: [
        { cardId: prize },
        { cardId: prize },
        { cardId: sword },
        { cardId: sword },
        { cardId: unit },
      ],
    });
    const target = game.id("p1", unit, "board");
    for (const equipment of game.ids("p1", sword)) {
      game.playerOne.power(runes.body);
      game.playerOne.activate(equipment, 0, { targets: [[target]] });
      game.settle({ triggerOrder: "listed" });
    }
    expect(game.ids("p1", prize).map((id) => power(game, id))).toEqual([5, 5]);
  });
  it("emits once after all token-location choices of a gear ability finish", () => {
    const game = setup({ board: [{ cardId: prize }, { cardId: "sfd-168-221" }] });
    game.playerOne.activate(game.id("p1", "sfd-168-221"), 0);
    game.settle({ triggerOrder: "listed" });
    for (let i = 0; i < 3; i++) {
      expect(game.state.prompt?.type).toBe("token");
      expect(power(game)).toBe(3);
      game.playerOne.chooseLocation("p1:base");
    }
    expect(game.ids("p1", "ogn-271-298", "board")).toHaveLength(3);
    expect(game.state.chain).toHaveLength(1);
    game.settle({ triggerOrder: "listed" });
    expect(power(game)).toBe(4);
  });
  it("defers its trigger while a Gold Add ability pays a pending trigger's cost", () => {
    const game = setup(
      { board: [{ cardId: prize }, { cardId: gold }, { cardId: "sfd-020-221" }] },
      { board: [{ cardId: unit, location: "battlefield:0" }] },
    );
    game.playerOne.move([game.id("p1", "sfd-020-221")], "battlefield:0");
    game.settle({ triggerOrder: "listed" });
    expect(game.state.prompt?.type).toBe("targets");
    const prompt = game.state.prompt,
      id = game.id("p1", gold);
    game.playerOne.activate(id, 0, { costs: [[id]] });
    expect(game.state.prompt).toEqual(prompt);
    expect(power(game)).toBe(3);
    game.playerOne.chooseTargets([], { payCost: true });
    game.settle({ triggerOrder: "listed" });
    expect(power(game)).toBe(4);
    expect(game.playerOne.state.power.universal).toBe(0);
  });
  it("resolves after the gear source is killed and preserves its type through JSON", () => {
    const game = setup({ board: [{ cardId: prize }, { cardId: "sfd-046-221" }] });
    const id = game.id("p1", "sfd-046-221");
    game.playerOne.energy(1);
    game.playerOne.power(runes.calm);
    game.playerOne.activate(id, 0, { costs: [[id]] });
    expect(game.card(id).zone).toBe("trash");
    let restored = JSON.parse(JSON.stringify(game.state)) as typeof game.state;
    while (game.state.chain.length) {
      const result = applyAction(restored, restored.priority, { type: "pass" });
      expect(result.ok).toBe(true);
      if (!result.ok) throw new Error(result.error);
      restored = result.state;
      game.pass();
    }
    expect(restored).toEqual(game.state);
    expect(drawCount(game)).toBe(1);
    expect(power(game)).toBe(4);
  });
});

describe("Yordle Explorer checks a played card's printed Power", () => {
  it("draws for a two-Power unit even when buffs paid all its Power", () => {
    const game = setup({
      hand: [hunter],
      board: [{ cardId: explorer }, { cardId: unit, buff: 1 }, { cardId: lee, buff: 1 }],
    });
    game.playerOne.energy(3);
    game.playerOne.play(game.id("p1", hunter), {
      costs: [[game.id("p1", unit, "board"), game.id("p1", lee)]],
    });
    expect(drawCount(game)).toBe(0);
    game.settle({ triggerOrder: "listed" });
    expect(drawCount(game)).toBe(1);
  });
  it("additional Power from Deflect does not change a zero-Power spell's printed cost", () => {
    const game = setup(
      { hand: ["ogn-058-298"], board: [{ cardId: explorer }] },
      { board: [{ cardId: "ogn-041-298" }] },
    );
    game.playerOne.power(runes.mind, 2);
    cast(game, "ogn-058-298", [[game.id("p2", "ogn-041-298")]]);
    expect(drawCount(game)).toBe(1); // Discipline alone.
  });
  it("draws after a qualifying spell resolves, but never for a countered spell", () => {
    const game = setup(
      { hand: ["ogn-229-298", "ogn-229-298"], board: [{ cardId: explorer }] },
      { hand: ["ogn-064-298"], board: [{ cardId: unit }, { cardId: unit }] },
    );
    const targets = game.ids("p2", unit, "board");
    cast(game, "ogn-229-298", [[targets[0]]]);
    expect(drawCount(game)).toBe(1);
    fund(game, "ogn-229-298");
    game.playerOne.play(game.id("p1", "ogn-229-298", "hand"), { targets: [[targets[1]]] });
    const spell = game.id("p1", "ogn-229-298", "chain");
    expect(drawCount(game)).toBe(1);
    cast(game, "ogn-064-298", [[spell]], "p2");
    expect(drawCount(game)).toBe(1);
  });
  it("draws for two-Power gear and stacks multiple Explorers", () => {
    const game = setup({
      hand: ["ogn-160-298"],
      board: [{ cardId: explorer }, { cardId: explorer }],
    });
    cast(game, "ogn-160-298");
    expect(drawCount(game)).toBe(2);
  });
  it("does not observe opponents' qualifying plays", () => {
    const game = setup({ board: [{ cardId: explorer }] }, { hand: [hunter] });
    game.playerOne.endTurn();
    game.settle({ triggerOrder: "listed" });
    const before = drawCount(game);
    cast(game, hunter, [], "p2");
    expect(drawCount(game)).toBe(before);
  });
});

describe("Fae Dragon observes actual buff spending", () => {
  it("buffs up to four distinct friendly units including itself", () => {
    const game = setup(
      { hand: [dragon], board: [{ cardId: unit }, { cardId: unit, buff: 1 }, { cardId: lee }] },
      { board: [{ cardId: unit }] },
    );
    cast(game, dragon);
    const targets = [...game.ids("p1", unit, "board"), game.id("p1", lee), game.id("p1", dragon)];
    game.playerOne.expectFailure({ type: "chooseTargets", targets: [[targets[0], targets[0]]] });
    game.playerOne.expectFailure({
      type: "chooseTargets",
      targets: [[game.id("p2", unit, "board")]],
    });
    select(game, [targets]);
    expect(targets.map((id) => game.card(id).buff)).toEqual([1, 1, 1, 1]);
    expect(game.ids("p1", gold)).toHaveLength(0);
  });
  it("can choose no units for the play trigger", () => {
    const game = setup({ hand: [dragon] });
    cast(game, dragon);
    select(game, [[]]);
    expect(game.card(game.id("p1", dragon)).buff).toBe(0);
    expect(game.ids("p1", gold)).toHaveLength(0);
  });
  it("produces one exhausted Gold per buff spent as a play cost, including multiple buffs on one unit", () => {
    const game = setup({ hand: [hunter], board: [{ cardId: dragon }, { cardId: lee, buff: 3 }] });
    const id = game.id("p1", lee);
    game.playerOne.energy(4);
    game.playerOne.play(game.id("p1", hunter), { accelerate: true, costs: [[id, id, id]] });
    game.settle({ triggerOrder: "listed" });
    expect(game.card(id).buff).toBe(0);
    const tokens = game.ids("p1", gold, "board");
    expect(tokens).toHaveLength(3);
    expect(tokens.every((id) => !game.card(id).ready)).toBe(true);
  });
  it("does not spend counters or trigger on an invalid payment", () => {
    const game = setup({ hand: [hunter], board: [{ cardId: dragon }, { cardId: lee, buff: 2 }] });
    const id = game.id("p1", lee);
    game.playerOne.energy(4);
    const before = game.state;
    game.playerOne.expectFailure({
      type: "play",
      card: game.id("p1", hunter),
      accelerate: true,
      costs: [[id, id, id]],
    });
    expect(game.state).toEqual(before);
  });
  it("triggers for an ability cost and each Dragon observes independently", () => {
    const game = setup({
      board: [{ cardId: dragon }, { cardId: dragon }, { cardId: "ogn-164-298", buff: 1 }],
    });
    const sett = game.id("p1", "ogn-164-298");
    game.playerOne.activate(sett, 0, { costs: [[sett]] });
    game.settle({ triggerOrder: "listed" });
    expect(game.ids("p1", gold, "board")).toHaveLength(2);
  });
  it.each([0, 2])("triggers %i times for buffs spent by a resolving effect", (count) => {
    const game = setup({
      hand: [albus],
      board: [{ cardId: dragon }, { cardId: lee, buff: 2 }],
      runeDeck: [runes.body, runes.body],
    });
    cast(game, albus);
    expect(game.state.prompt).toMatchObject({ type: "cards", reason: "spendBuff" });
    game.playerOne.chooseCards(Array<string>(count).fill(game.id("p1", lee)));
    game.settle({ triggerOrder: "listed" });
    expect(game.ids("p1", gold, "board")).toHaveLength(count);
    expect(game.playerOne.state.runeDeck).toHaveLength(2 - count);
  });
  it("does not treat counters cleared by leaving the board as spending", () => {
    const game = setup({
      hand: ["ogn-104-298"],
      board: [{ cardId: dragon }, { cardId: unit, buff: 1 }],
    });
    cast(game, "ogn-104-298", [[game.id("p1", unit, "board")]]);
    expect(game.ids("p1", gold)).toHaveLength(0);
  });
  it("ignores buffs spent by an opponent", () => {
    const game = setup(
      { board: [{ cardId: dragon }] },
      { hand: [hunter], board: [{ cardId: lee, buff: 2 }] },
    );
    game.playerOne.endTurn();
    game.settle({ triggerOrder: "listed" });
    game.playerTwo.energy(3);
    const id = game.id("p2", lee);
    game.playerTwo.play(game.id("p2", hunter), { costs: [[id, id]] });
    game.settle({ triggerOrder: "listed" });
    expect(game.ids("p1", gold)).toHaveLength(0);
  });
  it("observes a buff spent for The Boss's death replacement exactly once", () => {
    const game = setup({
      legend: "ogn-269-298",
      hand: ["ogn-229-298"],
      board: [{ cardId: dragon }, { cardId: unit, buff: 1, location: "battlefield:0" }],
    });
    const target = game.id("p1", unit, "board");
    cast(game, "ogn-229-298", [[target]]);
    expect(game.state.prompt?.type).toBe("replacementPayment");
    game.playerOne.power(runes.body);
    game.playerOne.payDeathReplacement(true);
    game.settle({ triggerOrder: "listed" });
    expect(game.card(target)).toMatchObject({ zone: "board", buff: 0, location: "p1:base" });
    expect(game.ids("p1", gold, "board")).toHaveLength(1);
    expect(game.state.events.filter((e) => e.type === "buffSpent")).toHaveLength(1);
  });
  it("combines with Industrialist, then Gold spending triggers Prize of Progress", () => {
    const game = setup({
      hand: [hunter],
      board: [
        { cardId: dragon },
        { cardId: "sfd-171-221" },
        { cardId: prize },
        { cardId: lee, buff: 2 },
      ],
    });
    game.playerOne.energy(3);
    const id = game.id("p1", lee);
    game.playerOne.play(game.id("p1", hunter), { costs: [[id, id]] });
    game.settle({ triggerOrder: "listed" });
    const tokens = game.ids("p1", gold, "board");
    expect(tokens).toHaveLength(2);
    expect(tokens.every((id) => game.card(id).ready)).toBe(true);
    for (const token of tokens) {
      game.playerOne.activate(token, 0, { costs: [[token]] });
      game.settle({ triggerOrder: "listed" });
    }
    expect(power(game)).toBe(5);
    expect(game.playerOne.state.power.universal).toBe(2);
  });
});
