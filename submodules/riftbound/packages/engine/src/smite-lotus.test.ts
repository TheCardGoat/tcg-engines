import { describe, expect, it } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import { RiftboundTestEngine, applyAction, suggestedActions } from "./index.ts";
import type { PlayerFixture, PlayerId, GameState } from "./index.ts";
const smite = "unl-007-219",
  lotus = "unl-013-219",
  hit = "ogn-005-298",
  kill = "ogn-229-298",
  unit = "ogn-219-298",
  small = "ogn-044-298",
  big = "ogn-088-298",
  deathknell = "ogn-096-298",
  recall = "unl-175-219",
  hourglass = "ogn-077-298",
  retreat = "ogn-104-298",
  protect = "sfd-194-221",
  spirit = "ogn-145-298";
const runes = {
  fury: "ogn-007-298",
  calm: "ogn-042-298",
  mind: "ogn-089-298",
  body: "ogn-126-298",
  chaos: "ogn-166-298",
  order: "ogn-214-298",
};
function setup(p1: PlayerFixture = {}, p2: PlayerFixture = {}, field = "ogn-278-298") {
  const resources = () =>
    Object.values(runes).flatMap((cardId) => Array.from({ length: 12 }, () => ({ cardId })));
  return new RiftboundTestEngine(
    {
      p1: { ...p1, board: [...resources(), ...(p1.board ?? [])] },
      p2: { ...p2, board: [...resources(), ...(p2.board ?? [])] },
    },
    [field, "ogn-297-298"],
  );
}

function start(game: RiftboundTestEngine, cardId: string, target: string, player: PlayerId = "p1") {
  if (game.state.priority !== player) game.pass();
  const cost = getGameplayCard(cardId).cost;
  game.asPlayer(player).energy(cost.energy);
  if (cost.power) game.asPlayer(player).power(runes[cost.domains[0]], cost.power);
  game.asPlayer(player).play(game.id(player, cardId, "hand"), { targets: [[target]] });
}
function cast(game: RiftboundTestEngine, cardId: string, target: string, player: PlayerId = "p1") {
  start(game, cardId, target, player);
  game.settle({ triggerOrder: "listed" });
}
function chooseDamage(game: RiftboundTestEngine, kind: "double" | "nextDamage" | "effectDamage") {
  const p = game.state.prompt;
  if (p?.type !== "damageReplacement") throw new Error("Expected damage replacement");
  const option = p.options.find((o) => o.kind === kind);
  if (!option) throw new Error("Missing replacement");
  game.asPlayer(p.player).chooseDamageReplacement(option.id);
  game.settle({ triggerOrder: "listed" });
}
function chooseDeath(game: RiftboundTestEngine, kind: "banish" | "recall" | "sacrificeSelf") {
  const p = game.state.prompt;
  if (p?.type !== "deathReplacement") throw new Error("Expected death replacement");
  const option = p.options.find((o) => o.kind === kind);
  if (!option) throw new Error("Missing replacement");
  game.asPlayer(p.player).chooseDeathReplacement(option.unit, option.id);
  game.settle({ triggerOrder: "listed" });
}
function end(game: RiftboundTestEngine) {
  game.asPlayer(game.state.turnPlayer).endTurn();
  game.settle({ triggerOrder: "listed" });
}
function damageEvents(game: RiftboundTestEngine, target: string) {
  return game.state.events.filter((e) => e.type === "damage" && e.card === target);
}

describe("Smite's delayed banishment replacement", () => {
  for (const owner of ["p1", "p2"] as const)
    it(`banishes a lethally damaged ${owner} unit instead of killing it`, () => {
      const board: PlayerFixture["board"] = [{ cardId: small, location: "battlefield:0" }];
      const game = setup(
        { hand: [smite], board: owner === "p1" ? board : [] },
        { board: owner === "p2" ? board : [] },
      );
      const target = game.id(owner, small);
      cast(game, smite, target);
      expect(game.card(target).zone).toBe("banished");
      expect(game.asPlayer(owner).state.trash).not.toContain(target);
      expect(game.asPlayer(owner).state.unitsDiedThisTurn ?? 0).toBe(0);
      expect(game.state.events.some((e) => e.type === "killed" && e.card === target)).toBe(false);
    });
  it("keeps the replacement on a survivor and applies it to a later direct kill", () => {
    const game = setup(
      { hand: [smite, kill] },
      { board: [{ cardId: big, location: "battlefield:0" }] },
    );
    const target = game.id("p2", big);
    cast(game, smite, target);
    expect(game.card(target).damage).toBe(3);
    expect(game.card(target).zone).toBe("board");
    cast(game, kill, target);
    expect(game.card(target).zone).toBe("banished");
  });
  it("does not produce Deathknell or death history", () => {
    const game = setup(
      { hand: [smite] },
      { board: [{ cardId: deathknell, location: "battlefield:0" }] },
    );
    const target = game.id("p2", deathknell);
    const before = game.playerTwo.state.hand.length;
    cast(game, smite, target);
    expect(game.card(target).zone).toBe("banished");
    expect(game.playerTwo.state.hand).toHaveLength(before);
    expect(game.playerTwo.state.unitsDiedThisTurn ?? 0).toBe(0);
  });
  it("rejects base units without paying", () => {
    const game = setup({ hand: [smite] }, { board: [{ cardId: unit }] });
    game.playerOne.energy(2);
    game.playerOne.power(runes.fury);
    const before = game.state;
    game.playerOne.expectFailure({
      type: "play",
      card: game.id("p1", smite),
      targets: [[game.id("p2", unit)]],
    });
    expect(game.state).toEqual(before);
  });
  it("still establishes banishment when the initial damage is prevented", () => {
    const game = setup(
      { hand: [smite, kill, protect] },
      { board: [{ cardId: big, location: "battlefield:0" }] },
    );
    const target = game.id("p2", big);
    cast(game, protect, target);
    cast(game, smite, target);
    expect(game.card(target).damage).toBe(0);
    cast(game, kill, target);
    expect(game.card(target).zone).toBe("banished");
  });
  it("expires at turn end", () => {
    const game = setup(
      { hand: [smite] },
      { hand: [kill], board: [{ cardId: big, location: "battlefield:0" }] },
    );
    const target = game.id("p2", big);
    cast(game, smite, target);
    end(game);
    cast(game, kill, target, "p2");
    expect(game.card(target).zone).toBe("trash");
  });
  it("does not follow a unit out of play and back in", () => {
    const game = setup({
      hand: [smite, retreat, kill],
      board: [{ cardId: unit, location: "battlefield:0" }],
    });
    const target = game.id("p1", unit);
    cast(game, smite, target);
    cast(game, retreat, target);
    game.playerOne.energy(4);
    game.playerOne.play(target);
    game.settle({ triggerOrder: "listed" });
    cast(game, kill, target);
    expect(game.card(target).zone).toBe("trash");
  });
  it("mistargeting prevents both damage and the banishment instruction", () => {
    const game = setup(
      { hand: [smite] },
      { hand: [retreat], board: [{ cardId: unit, location: "battlefield:0" }] },
    );
    const target = game.id("p2", unit);
    start(game, smite, target);
    cast(game, retreat, target, "p2");
    expect(game.card(target).zone).toBe("hand");
    expect(game.card(target).deathReplacements ?? []).toEqual([]);
    expect(damageEvents(game, target)).toEqual([]);
  });
  for (const choice of ["banish", "sacrificeSelf"] as const)
    it(`the victim's controller orders Smite and Hourglass: ${choice}`, () => {
      const game = setup(
        { hand: [smite] },
        { board: [{ cardId: small, location: "battlefield:0" }, { cardId: hourglass }] },
      );
      const target = game.id("p2", small),
        gear = game.id("p2", hourglass);
      cast(game, smite, target);
      expect(game.state.prompt).toMatchObject({ type: "deathReplacement", player: "p2" });
      chooseDeath(game, choice);
      expect(game.card(target).zone).toBe(choice === "banish" ? "banished" : "board");
      expect(game.card(gear).zone).toBe(choice === "banish" ? "board" : "trash");
      if (choice === "sacrificeSelf")
        expect(game.card(target)).toMatchObject({
          location: "p2:base",
          damage: 0,
          ready: false,
        });
    });
  it("remains active after another replacement recalls the unit", () => {
    const game = setup({
      hand: [smite, kill, recall],
      board: [{ cardId: small, location: "battlefield:0" }],
    });
    const target = game.id("p1", small);
    cast(game, recall, target);
    cast(game, smite, target);
    chooseDeath(game, "recall");
    expect(game.card(target).zone).toBe("board");
    expect(game.card(target).location).toBe("p1:base");
    cast(game, kill, target);
    expect(game.card(target).zone).toBe("banished");
  });
  it("preserves replacement choices across JSON serialization and suggests both legal options", () => {
    const game = setup(
      { hand: [smite] },
      { board: [{ cardId: small, location: "battlefield:0" }, { cardId: hourglass }] },
    );
    const target = game.id("p2", small);
    cast(game, smite, target);
    const saved: GameState = JSON.parse(JSON.stringify(game.state));
    const actions = [...suggestedActions(saved, "p2")].filter(
      (a) => a.type === "chooseDeathReplacement",
    );
    expect(actions).toHaveLength(2);
    const prompt = saved.prompt;
    if (prompt?.type !== "deathReplacement") throw new Error("No choice");
    const option = prompt.options.find((o) => o.kind === "banish")!;
    const result = applyAction(saved, "p2", {
      type: "chooseDeathReplacement",
      unit: target,
      replacement: option.id,
    });
    expect(result.ok).toBe(true);
    expect(result.state.cards[target].zone).toBe("banished");
  });
});

describe("Smite with non-resource payments", () => {
  it("a replaced kill still pays its cost without producing a death", () => {
    const sage = "ogn-113-298";
    const game = setup({
      hand: [smite],
      board: [{ cardId: sage }, { cardId: big, location: "battlefield:0" }],
    });
    const target = game.id("p1", big);
    cast(game, smite, target);
    game.playerOne.activate(game.id("p1", sage), 0, { costs: [[target]] });
    expect(game.card(target).zone).toBe("banished");
    expect(game.playerOne.state.power.universal).toBe(2);
    expect(game.playerOne.state.unitsDiedThisTurn ?? 0).toBe(0);
  });
});

describe("Lotus Trap's damage doubling", () => {
  it("doubles every damage event for the turn, without changing its source", () => {
    const game = setup(
      { hand: [lotus, hit, hit] },
      { board: [{ cardId: big, location: "battlefield:0" }] },
    );
    const target = game.id("p2", big);
    cast(game, lotus, target);
    cast(game, hit, target);
    expect(game.card(target).damage).toBe(6);
    cast(game, hit, target);
    expect(damageEvents(game, target).map((e) => e.amount)).toEqual([6, 6]);
    expect(game.card(target).zone).toBe("trash");
    expect(game.state.events.find((e) => e.type === "killed" && e.card === target)).toMatchObject({
      actor: "p1",
      spell: true,
    });
  });
  it("applies after spell and battlefield bonus damage", () => {
    const game = setup(
      { hand: [lotus, hit], board: [{ cardId: "ogs-001-024" }] },
      { board: [{ cardId: big, location: "battlefield:0" }] },
      "ogn-296-298",
    );
    const target = game.id("p2", big);
    cast(game, lotus, target);
    cast(game, hit, target);
    expect(damageEvents(game, target).map((e) => e.amount)).toEqual([10]);
  });
  it("two Traps each apply once and quadruple damage", () => {
    const game = setup(
      { hand: [lotus, lotus, hit] },
      { board: [{ cardId: big, location: "battlefield:0" }] },
    );
    const target = game.id("p2", big);
    cast(game, lotus, target);
    cast(game, lotus, target);
    cast(game, hit, target);
    expect(game.state.prompt).toMatchObject({ type: "damageReplacement", player: "p2" });
    chooseDamage(game, "double");
    expect(damageEvents(game, target).map((e) => e.amount)).toEqual([12]);
    expect(
      game.state.events.filter((e) => e.type === "damageDoubled" && e.card === target),
    ).toHaveLength(2);
  });
  for (const first of ["double", "nextDamage"] as const)
    it(`orders doubling and Counter Strike with ${first} first`, () => {
      const game = setup(
        { hand: [lotus, protect, hit, hit] },
        { board: [{ cardId: big, location: "battlefield:0" }] },
      );
      const target = game.id("p2", big);
      cast(game, lotus, target);
      cast(game, protect, target);
      cast(game, hit, target);
      chooseDamage(game, first);
      expect(game.card(target).damage).toBe(0);
      expect(game.card(target).nextDamagePreventions).toEqual([]);
      expect(
        game.state.events.filter((e) => e.type === "damagePrevented" && e.card === target).at(-1)
          ?.amount,
      ).toBe(first === "double" ? 6 : 3);
      cast(game, hit, target);
      expect(game.card(target).damage).toBe(6);
    });
  it("retains Counter Strike when global prevention is chosen first", () => {
    const game = setup(
      { hand: [lotus, protect, hit, spirit] },
      { board: [{ cardId: big, location: "battlefield:0" }] },
    );
    const target = game.id("p2", big);
    cast(game, lotus, target);
    cast(game, protect, target);
    const cost = getGameplayCard(spirit).cost;
    game.playerOne.energy(cost.energy);
    game.playerOne.power(runes.body, cost.power);
    game.playerOne.play(game.id("p1", spirit));
    game.settle({ triggerOrder: "listed" });
    cast(game, hit, target);
    chooseDamage(game, "effectDamage");
    expect(game.card(target).damage).toBe(0);
    expect(game.card(target).nextDamagePreventions).toHaveLength(1);
    expect(game.card(target).damageDoublings).toHaveLength(1);
  });
  it("doubles each recipient's allocated share, not the available split-damage pool", () => {
    const attackerCard = "ogn-041-298";
    const game = setup(
      { hand: [lotus], board: [{ cardId: attackerCard }] },
      {
        board: [
          { cardId: big, location: "battlefield:0" },
          { cardId: big, location: "battlefield:0" },
        ],
      },
    );
    const [target, other] = game.ids("p2", big, "board");
    cast(game, lotus, target);
    game.playerOne.move([game.id("p1", attackerCard)], "battlefield:0");
    expect(game.state.prompt?.type).toBe("targets");
    game.playerOne.chooseTargets([[target, other]]);
    game.settle({ triggerOrder: "listed" });
    expect(game.state.prompt).toMatchObject({ type: "splitDamage", amount: 5 });
    game.playerOne.assignSplitDamage({ [target]: 3, [other]: 2 });
    game.settle({ triggerOrder: "listed" });
    expect(game.card(target).damage).toBe(6);
    expect(game.card(other).damage).toBe(2);
  });
  it("doubles unit-sourced fight damage without making it spell damage", () => {
    const fight = "unl-110-219";
    const game = setup(
      { hand: [lotus, fight], board: [{ cardId: unit }] },
      { board: [{ cardId: big }] },
    );
    const target = game.id("p2", big),
      friend = game.id("p1", unit);
    cast(game, lotus, target);
    const cost = getGameplayCard(fight).cost;
    game.playerOne.energy(cost.energy);
    game.playerOne.power(runes.body, cost.power);
    game.playerOne.play(game.id("p1", fight), { targets: [[friend], [target]] });
    game.settle({ triggerOrder: "listed" });
    expect(damageEvents(game, target).at(-1)).toMatchObject({ amount: 8, source: friend });
    expect(game.card(target).zone).toBe("trash");
    expect(game.state.events.find((e) => e.type === "killed" && e.card === target)).toMatchObject({
      source: friend,
      spell: false,
    });
  });
  it("expires at turn end", () => {
    const game = setup(
      { hand: [lotus] },
      { hand: [hit], board: [{ cardId: big, location: "battlefield:0" }] },
    );
    const target = game.id("p2", big);
    cast(game, lotus, target);
    end(game);
    cast(game, hit, target, "p2");
    expect(game.card(target).damage).toBe(3);
  });
  it("does not follow a returned and replayed unit", () => {
    const game = setup({
      hand: [lotus, retreat, smite],
      board: [{ cardId: big, location: "battlefield:0" }],
    });
    const target = game.id("p1", big);
    cast(game, lotus, target);
    cast(game, retreat, target);
    expect(game.card(target).damageDoublings ?? []).toEqual([]);
    game.playerOne.energy(getGameplayCard(big).cost.energy);
    const cost = getGameplayCard(big).cost;
    if (cost.power) game.playerOne.power(runes[cost.domains[0]], cost.power);
    game.playerOne.play(target);
    game.settle({ triggerOrder: "listed" });
    expect(game.card(target).damageDoublings ?? []).toEqual([]);
  });
  it("can be played from facedown for zero with the local targeting restriction", () => {
    const game = setup({
      hand: [lotus, hit],
      board: [{ cardId: big, location: "battlefield:0" }, { cardId: unit }],
    });
    const target = game.id("p1", big),
      card = game.id("p1", lotus);
    game.playerOne.power(runes.fury);
    game.playerOne.hide(card, "battlefield:0");
    end(game);
    end(game);
    game.playerOne.expectFailure({ type: "play", card, targets: [[game.id("p1", unit)]] });
    game.playerOne.play(card, { targets: [[target]] });
    game.settle({ triggerOrder: "listed" });
    expect(game.playerOne.state.energy).toBe(0);
    cast(game, hit, target);
    expect(game.card(target).damage).toBe(6);
  });
  it("mistargeting does not install a doubling replacement", () => {
    const game = setup({ hand: [lotus] }, { hand: [retreat], board: [{ cardId: big }] });
    const target = game.id("p2", big);
    start(game, lotus, target);
    cast(game, retreat, target, "p2");
    expect(game.card(target).zone).toBe("hand");
    expect(game.card(target).damageDoublings ?? []).toEqual([]);
  });
  for (const buff of [0, 1])
    it(`uses minimum lethal raw combat assignment with ${2 + buff} Might`, () => {
      const game = setup(
        { hand: [lotus], board: [{ cardId: unit }] },
        {
          board: [
            { cardId: small, buff, location: "battlefield:0" },
            { cardId: unit, location: "battlefield:0" },
          ],
        },
      );
      const target = game.id("p2", small),
        other = game.id("p2", unit),
        attacker = game.id("p1", unit);
      cast(game, lotus, target);
      game.playerOne.move([attacker], "battlefield:0");
      game.pass();
      game.pass();
      expect(game.state.prompt?.type).toBe("damage");
      game.playerOne.assignDamage([target, other]);
      expect(game.state.showdown?.assignments.p1).toEqual({
        [target]: buff ? 4 : 2,
        [other]: buff ? 2 : 3,
      });
      game.playerTwo.assignDamage([attacker]);
      game.settle({ triggerOrder: "listed" });
      expect(
        game.state.events.find((e) => e.type === "combatDamage" && e.card === target)?.amount,
      ).toBe(buff ? 4 : 2);
    });
  it("records doubled excess damage and does not double again when dealing combat damage", () => {
    const game = setup(
      { hand: [lotus], board: [{ cardId: unit }] },
      { board: [{ cardId: small, buff: 1, location: "battlefield:0" }] },
    );
    const target = game.id("p2", small),
      attacker = game.id("p1", unit);
    cast(game, lotus, target);
    game.playerOne.move([attacker], "battlefield:0");
    game.pass();
    game.pass();
    game.playerOne.assignDamage([target]);
    expect(game.state.showdown?.assignments.p1?.[target]).toBe(8);
    expect(game.state.showdown?.excessDamage?.p1).toBe(5);
    game.playerTwo.assignDamage([attacker]);
    game.settle({ triggerOrder: "listed" });
    expect(
      game.state.events.find((e) => e.type === "combatDamage" && e.card === target)?.amount,
    ).toBe(8);
  });
  it("a doubling choice during combat survives JSON and resumes the original assignment", () => {
    const game = setup(
      { hand: [lotus, lotus], board: [{ cardId: unit }] },
      { board: [{ cardId: big, location: "battlefield:0" }] },
    );
    const target = game.id("p2", big),
      attacker = game.id("p1", unit);
    cast(game, lotus, target);
    cast(game, lotus, target);
    game.playerOne.move([attacker], "battlefield:0");
    game.pass();
    game.pass();
    game.playerOne.assignDamage([target]);
    const state: GameState = JSON.parse(JSON.stringify(game.state));
    const prompt = state.prompt;
    if (prompt?.type !== "damageReplacement") throw new Error("Expected choice");
    expect(prompt.player).toBe("p2");
    expect(
      [...suggestedActions(state, "p2")].filter((a) => a.type === "chooseDamageReplacement"),
    ).toHaveLength(2);
    const result = applyAction(state, "p2", {
      type: "chooseDamageReplacement",
      replacement: prompt.options[1].id,
    });
    expect(result.ok).toBe(true);
    expect(result.state.showdown?.assignments.p1?.[target]).toBe(16);
    expect(result.state.prompt?.type).toBe("damage");
  });
});

describe("Deadly Flourish's delayed death trigger", () => {
  const flourish = "unl-073-219",
    gold = "unl-t05";
  it("rewards its own lethal damage with one exhausted Gold", () => {
    const game = setup({ hand: [flourish] }, { board: [{ cardId: small }] });
    const target = game.id("p2", small);
    cast(game, flourish, target);
    expect(game.card(target).zone).toBe("trash");
    const tokens = game.ids("p1", gold, "board");
    expect(tokens).toHaveLength(1);
    expect(game.card(tokens[0])).toMatchObject({ location: "p1:base", ready: false });
    expect(game.state.delayedTriggers ?? []).toEqual([]);
  });
  it("waits for a surviving enemy to die later this turn, even to its own controller's spell", () => {
    const game = setup(
      { hand: [flourish, hit] },
      { hand: ["unl-066-219"], board: [{ cardId: big, location: "battlefield:0" }] },
    );
    const target = game.id("p2", big);
    cast(game, flourish, target);
    expect(game.ids("p1", gold, "board")).toHaveLength(0);
    start(game, hit, target);
    cast(game, "unl-066-219", target, "p2");
    expect(game.card(target).zone).toBe("trash");
    expect(game.ids("p1", gold, "board")).toHaveLength(1);
    expect(game.ids("p2", gold, "board")).toHaveLength(0);
  });
  it("does not reward Smite's banishment", () => {
    const game = setup(
      { hand: [flourish, smite, kill] },
      { board: [{ cardId: big, location: "battlefield:0" }] },
    );
    const target = game.id("p2", big);
    cast(game, flourish, target);
    cast(game, smite, target);
    cast(game, kill, target);
    expect(game.card(target).zone).toBe("banished");
    expect(game.ids("p1", gold, "board")).toHaveLength(0);
  });
  it("does not reward a replaced death but remains active after recall", () => {
    const game = setup(
      { hand: [flourish, kill] },
      { board: [{ cardId: small }, { cardId: hourglass }] },
    );
    const target = game.id("p2", small);
    cast(game, flourish, target);
    expect(game.card(target).zone).toBe("board");
    expect(game.ids("p1", gold, "board")).toHaveLength(0);
    cast(game, kill, target);
    expect(game.ids("p1", gold, "board")).toHaveLength(1);
  });
  it("expires at end of turn", () => {
    const game = setup({ hand: [flourish] }, { hand: [kill], board: [{ cardId: big }] });
    const target = game.id("p2", big);
    cast(game, flourish, target);
    end(game);
    cast(game, kill, target, "p2");
    expect(game.ids("p1", gold, "board")).toHaveLength(0);
  });
  it("installs the death trigger even if initial damage is prevented", () => {
    const game = setup({ hand: [protect, flourish, kill] }, { board: [{ cardId: small }] });
    const target = game.id("p2", small);
    cast(game, protect, target);
    cast(game, flourish, target);
    expect(game.card(target).damage).toBe(0);
    cast(game, kill, target);
    expect(game.ids("p1", gold, "board")).toHaveLength(1);
  });
  it("each separate Flourish supplies its own delayed trigger", () => {
    const game = setup({ hand: [flourish, flourish, kill] }, { board: [{ cardId: big }] });
    const target = game.id("p2", big);
    cast(game, flourish, target);
    cast(game, flourish, target);
    cast(game, kill, target);
    expect(game.ids("p1", gold, "board")).toHaveLength(2);
  });
  it("does not follow a banished and replayed unit", () => {
    const portal = "ogn-102-298";
    const game = setup(
      { hand: [flourish, kill], board: [{ cardId: unit }] },
      { hand: [portal], board: [{ cardId: big, location: "battlefield:0" }] },
    );
    const target = game.id("p2", big);
    cast(game, flourish, target);
    game.playerOne.move([game.id("p1", unit)], "battlefield:0");
    cast(game, portal, target, "p2");
    expect(game.state.prompt?.type).toBe("finalizePlay");
    game.playerTwo.play(target);
    game.settle({ triggerOrder: "listed" });
    if (game.state.showdown) {
      game.pass();
      game.pass();
      game.settle({ triggerOrder: "listed" });
    }
    cast(game, kill, target);
    expect(game.card(target).zone).toBe("trash");
    expect(game.ids("p1", gold, "board")).toHaveLength(0);
  });
  it("rejects friendly units and retains a pending delayed death trigger through serialization", () => {
    const game = setup(
      { hand: [flourish, kill], board: [{ cardId: unit }] },
      { board: [{ cardId: big }] },
    );
    const target = game.id("p2", big);
    game.playerOne.energy(4);
    game.playerOne.expectFailure({
      type: "play",
      card: game.id("p1", flourish),
      targets: [[game.id("p1", unit)]],
    });
    game.playerOne.play(game.id("p1", flourish), { targets: [[target]] });
    game.settle({ triggerOrder: "listed" });
    start(game, kill, target);
    let state: GameState = JSON.parse(JSON.stringify(game.state));
    for (let i = 0; i < 4; i++) {
      const result = applyAction(state, state.priority, { type: "pass" });
      expect(result.ok).toBe(true);
      state = result.state;
    }
    expect(
      Object.values(state.cards).filter((card) => card.cardId === gold && card.zone === "board"),
    ).toHaveLength(1);
  });
});
