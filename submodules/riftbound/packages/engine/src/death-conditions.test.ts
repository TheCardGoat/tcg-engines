import { describe, expect, it } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import { RiftboundTestEngine, applyAction } from "./index.ts";
import type { PlayerFixture, PlayerId } from "./index.ts";
const poro = "sfd-036-221",
  hero = "sfd-167-221",
  unit = "ogn-219-298",
  kill = "ogn-229-298",
  sword = "sfd-161-221",
  discipline = "ogn-058-298",
  singularity = "ogn-105-298";
const runes = {
  fury: "ogn-007-298",
  calm: "ogn-042-298",
  mind: "ogn-089-298",
  body: "ogn-126-298",
  chaos: "ogn-166-298",
  order: "ogn-214-298",
};
const resources = () =>
  Object.values(runes).flatMap((cardId) => Array.from({ length: 12 }, () => ({ cardId })));
function setup(p1: PlayerFixture = {}, p2: PlayerFixture = {}) {
  return new RiftboundTestEngine(
    {
      p1: { ...p1, board: [...resources(), ...(p1.board ?? [])] },
      p2: { ...p2, board: [...resources(), ...(p2.board ?? [])] },
    },
    ["ogn-278-298", "ogn-280-298"],
  );
}

function play(
  game: RiftboundTestEngine,
  cardId: string,
  targets: string[][] = [],
  player: PlayerId = "p1",
) {
  const cost = getGameplayCard(cardId).cost;
  game.asPlayer(player).energy(cost.energy);
  if (cost.power) game.asPlayer(player).power(runes[cost.domains[0]], cost.power);
  game.asPlayer(player).play(game.id(player, cardId, "hand"), { targets });
}
function cast(
  game: RiftboundTestEngine,
  cardId: string,
  targets: string[][] = [],
  player: PlayerId = "p1",
) {
  play(game, cardId, targets, player);
  game.settle({ triggerOrder: "listed" });
}
function draws(game: RiftboundTestEngine, player: PlayerId = "p1") {
  return game.state.events
    .filter((e) => e.type === "draw" && e.player === player)
    .reduce((n, e) => n + (e.amount ?? 0), 0);
}
function equip(game: RiftboundTestEngine, target: string) {
  game.playerOne.power(runes.order);
  game.playerOne.activate(game.id("p1", sword), 0, { targets: [[target]] });
  game.settle({ triggerOrder: "listed" });
}
function dieInCombat(game: RiftboundTestEngine, attacker: string, defender: string) {
  game.playerOne.move([attacker], "battlefield:0");
  game.pass();
  game.pass();
  game.playerOne.assignDamage([defender]);
  game.playerTwo.assignDamage([attacker]);
  game.settle({ triggerOrder: "listed" });
}
describe("death conditions use the board immediately before death", () => {
  it.each(["p1:base", "battlefield:0"] as const)(
    "Lonely Poro draws when dying alone at %s",
    (location) => {
      const game = setup({ hand: [kill], board: [{ cardId: poro, location }] });
      cast(game, kill, [[game.id("p1", poro)]]);
      expect(draws(game)).toBe(1);
    },
  );
  it("a surviving friendly unit prevents Lonely Poro's trigger", () => {
    const game = setup({ hand: [kill], board: [{ cardId: poro }, { cardId: unit }] });
    cast(game, kill, [[game.id("p1", poro)]]);
    expect(draws(game)).toBe(0);
  });
  it("friendly units elsewhere, gear here, and enemies here do not prevent alone", () => {
    const game = setup(
      {
        hand: [kill],
        board: [{ cardId: poro }, { cardId: unit }, { cardId: sword, location: "battlefield:0" }],
      },
      { board: [{ cardId: unit, location: "battlefield:0" }] },
    );
    dieInCombat(game, game.id("p1", poro), game.id("p2", unit));
    expect(draws(game)).toBe(1);
  });
  it("simultaneously dying friendly units were not alone", () => {
    const game = setup({ hand: [singularity], board: [{ cardId: poro }, { cardId: unit }] });
    cast(game, singularity, [[game.id("p1", poro), game.id("p1", unit)]]);
    expect(draws(game)).toBe(0);
    expect(game.playerOne.state.trash).toHaveLength(3);
  });
  it("two Poros dying at different locations each draw", () => {
    const game = setup({
      hand: [singularity],
      board: [{ cardId: poro }, { cardId: poro, location: "battlefield:0" }],
    });
    cast(game, singularity, [game.ids("p1", poro)]);
    expect(draws(game)).toBe(2);
  });
  it("sequential deaths evaluate alone separately", () => {
    const game = setup({ hand: [kill, kill], board: [{ cardId: poro }, { cardId: unit }] });
    cast(game, kill, [[game.id("p1", unit)]]);
    cast(game, kill, [[game.id("p1", poro)]]);
    expect(draws(game)).toBe(1);
  });
  it("a stolen Poro checks its controller's units and draws for that controller", () => {
    const game = setup(
      { hand: [kill], board: [{ cardId: poro, owner: "p2" }] },
      { board: [{ cardId: unit, location: "battlefield:0" }] },
    );
    const id = game.id("p1", poro);
    dieInCombat(game, id, game.id("p2", unit));
    expect(game.card(id)).toMatchObject({ zone: "trash", controller: "p2" });
    expect(draws(game)).toBe(1);
    expect(draws(game, "p2")).toBe(0);
  });
  it("a non-death departure does not trigger Deathknell", () => {
    const game = setup({ hand: ["ogn-104-298"], board: [{ cardId: poro }] });
    cast(game, "ogn-104-298", [[game.id("p1", poro)]]);
    expect(draws(game)).toBe(0);
  });
  it("a replaced death does not trigger Deathknell", () => {
    const game = setup({
      hand: [kill],
      board: [{ cardId: poro, location: "battlefield:0" }, { cardId: "ogn-077-298" }],
    });
    const id = game.id("p1", poro);
    cast(game, kill, [[id]]);
    expect(draws(game)).toBe(0);
    expect(game.card(id)).toMatchObject({
      zone: "board",
      location: "p1:base",
      ready: false,
    });
  });
  it.each([
    { buff: 0, boosts: 0, expected: 0 },
    { buff: 1, boosts: 0, expected: 0 },
    { buff: 0, boosts: 1, expected: 0 },
    { buff: 1, boosts: 1, expected: 2 },
    { buff: 0, boosts: 2, expected: 2 },
  ])(
    "Unsung Hero checks Might with $buff buff and $boosts temporary boosts",
    ({ buff, boosts, expected }) => {
      const game = setup({
        hand: [kill, ...Array<string>(boosts).fill(discipline)],
        board: [{ cardId: hero, buff }],
      });
      const id = game.id("p1", hero);
      for (let i = 0; i < boosts; i++) cast(game, discipline, [[id]]);
      const before = draws(game);
      cast(game, kill, [[id]]);
      expect(draws(game) - before).toBe(expected);
    },
  );
  it("Unsung Hero includes attached Equipment before it detaches", () => {
    const game = setup({ hand: [kill], board: [{ cardId: hero }, { cardId: sword }] });
    const id = game.id("p1", hero);
    equip(game, id);
    expect(game.might(id)).toBe(5);
    cast(game, kill, [[id]]);
    expect(draws(game)).toBe(2);
    expect(game.card(game.id("p1", sword)).attachedTo).toBeUndefined();
  });
  it("a removed Equipment bonus does not count toward later death", () => {
    const game = setup({
      hand: [kill, "ogn-022-298"],
      board: [{ cardId: hero }, { cardId: sword }],
    });
    const id = game.id("p1", hero);
    equip(game, id);
    cast(game, "ogn-022-298");
    cast(game, kill, [[id]]);
    expect(draws(game)).toBe(0);
  });
  it("a simultaneously dying Might aura still counts for Unsung Hero", () => {
    const game = setup({
      hand: [discipline, singularity],
      board: [{ cardId: hero }, { cardId: "ogn-243-298" }],
    });
    const id = game.id("p1", hero),
      aura = game.id("p1", "ogn-243-298");
    cast(game, discipline, [[id]]);
    expect(game.might(id)).toBe(5);
    const before = draws(game);
    cast(game, singularity, [[id, aura]]);
    expect(game.card(aura).zone).toBe("trash");
    expect(draws(game) - before).toBe(2);
  });
  it("a simultaneously dying Karthus still duplicates a qualifying Deathknell", () => {
    const game = setup({
      hand: [singularity],
      board: [{ cardId: poro, location: "battlefield:0" }, { cardId: "ogn-236-298" }],
    });
    cast(game, singularity, [[game.id("p1", poro), game.id("p1", "ogn-236-298")]]);
    expect(draws(game)).toBe(2);
  });
  it("a dying observer does not observe another unit's death", () => {
    const game = setup({
      hand: [singularity],
      board: [{ cardId: poro }, { cardId: "ogn-246-298" }],
    });
    cast(game, singularity, [[game.id("p1", poro), game.id("p1", "ogn-246-298")]]);
    expect(game.ids("p1", "ogn-271-298")).toEqual([]);
    expect(draws(game)).toBe(0);
  });
  it("dying as a play cost checks alone before the incoming unit enters", () => {
    const game = setup({ hand: ["ogn-208-298"], board: [{ cardId: poro }] });
    const cost = getGameplayCard("ogn-208-298").cost;
    game.playerOne.energy(cost.energy);
    if (cost.power) game.playerOne.power(runes.order, cost.power);
    game.playerOne.play(game.id("p1", "ogn-208-298"), { costs: [[game.id("p1", poro)]] });
    game.settle({ triggerOrder: "listed" });
    expect(draws(game)).toBe(1);
    expect(game.card(game.id("p1", "ogn-208-298")).zone).toBe("board");
  });
  it("checks death conditions after another simultaneous death is replaced", () => {
    const game = setup({
      hand: [singularity],
      board: [
        { cardId: poro, location: "battlefield:0" },
        { cardId: poro, location: "battlefield:0" },
        { cardId: "ogn-077-298" },
      ],
    });
    const [saved, dying] = game.ids("p1", poro);
    cast(game, singularity, [[saved, dying]]);
    const prompt = game.state.prompt;
    expect(prompt?.type).toBe("deathReplacement");
    if (prompt?.type !== "deathReplacement") throw new Error("Expected replacement choice");
    const option = prompt.options.find((option) => option.unit === saved)!;
    game.playerOne.chooseDeathReplacement(saved, option.id);
    game.settle({ triggerOrder: "listed" });
    expect(game.card(saved)).toMatchObject({ zone: "board", location: "p1:base" });
    expect(game.card(dying).zone).toBe("trash");
    expect(draws(game)).toBe(1);
  });
  it("includes a response's temporary Might when the death actually occurs", () => {
    const game = setup(
      { hand: [kill], board: [{ cardId: hero, buff: 1 }] },
      { hand: [discipline] },
    );
    const id = game.id("p1", hero);
    play(game, kill, [[id]]);
    game.pass();
    play(game, discipline, [[id]], "p2");
    game.settle({ triggerOrder: "listed" });
    expect(draws(game)).toBe(2);
    expect(draws(game, "p2")).toBe(1);
  });
  it("a qualifying trigger keeps its result across JSON continuation after death", () => {
    const game = setup({ hand: [kill], board: [{ cardId: hero }, { cardId: sword }] });
    const id = game.id("p1", hero);
    equip(game, id);
    play(game, kill, [[id]]);
    game.pass();
    game.pass();
    expect(game.card(id).zone).toBe("trash");
    expect(game.state.chain).toHaveLength(1);
    const state = game.state,
      action = { type: "pass" as const };
    const replay = applyAction(JSON.parse(JSON.stringify(state)), state.priority, action);
    game.pass();
    expect(replay.ok).toBe(true);
    if (replay.ok)
      expect(JSON.parse(JSON.stringify(replay.state))).toEqual(
        JSON.parse(JSON.stringify(game.state)),
      );
    game.settle({ triggerOrder: "listed" });
    expect(draws(game)).toBe(2);
  });
});
