import { testRunes, runeBoard } from "../../../../engine/src/index.ts";
import { describe, expect, it } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import {
  RiftboundTestEngine,
  applyAction,
  suggestedActions,
} from "../../../../engine/src/index.ts";
import type { PlayerFixture, PlayerId } from "../../../../engine/src/index.ts";
const soraka = "sfd-173-221",
  small = "ogn-044-298",
  unit = "ogn-219-298",
  big = "ogn-088-298",
  vengeance = "ogn-229-298",
  angel = "sfd-051-221",
  recruit = "ogn-271-298";
const runes = testRunes;
function setup(p1: PlayerFixture, p2: PlayerFixture = {}) {
  const resources = () => runeBoard(12);
  return new RiftboundTestEngine(
    {
      p1: { ...p1, board: [...resources(), ...(p1.board ?? [])] },
      p2: { ...p2, board: [...resources(), ...(p2.board ?? [])] },
    },
    ["ogn-278-298", "ogn-297-298"],
  );
}

function play(
  game: RiftboundTestEngine,
  card: string,
  targets: string[][] = [],
  player: PlayerId = "p1",
) {
  const cost = getGameplayCard(card).cost;
  game.asPlayer(player).energy(cost.energy);
  if (cost.power) game.asPlayer(player).power(runes[cost.domains[0]], cost.power);
  game.asPlayer(player).play(game.id(player, card, "hand"), { targets });
  game.settle({ triggerOrder: "listed" });
}

function choose(game: RiftboundTestEngine, source: string, unit?: string) {
  const prompt = game.state.prompt;
  if (prompt?.type !== "deathReplacement") throw new Error("Expected death replacement order");
  const option = prompt.options.find(
    (option) => (option.sacrifice ?? option.source) === source && (!unit || option.unit === unit),
  );
  if (!option) throw new Error("Missing replacement");
  game.asPlayer(prompt.player).chooseDeathReplacement(option.unit, option.id);
  game.settle({ triggerOrder: "listed" });
}
function equip(game: RiftboundTestEngine, gear: string, host: string) {
  game.playerOne.power(runes.calm);
  game.playerOne.activate(gear, 0, { targets: [[host]] });
  game.settle({ triggerOrder: "listed" });
}
describe("Soraka, Wanderer", () => {
  it("does not save an enemy attacker at Soraka's battlefield", () => {
    const game = setup(
      { board: [{ cardId: small }] },
      { board: [{ cardId: soraka, location: "battlefield:0" }] },
    );
    const victim = game.id("p1", small),
      source = game.id("p2", soraka);
    game.playerOne.move([victim], "battlefield:0");
    game.pass();
    game.pass();
    for (let i = 0; i < 2; i++) {
      const prompt = game.state.prompt;
      if (prompt?.type === "damage") game.asPlayer(prompt.player).assignDamage(prompt.targets);
    }
    game.settle({ triggerOrder: "listed" });
    expect(game.card(victim).zone).toBe("trash");
    expect(game.card(source).zone).toBe("board");
    expect(game.state.events.some((event) => event.type === "deathReplaced")).toBe(false);
  });
  it("resumes a multi-unit replacement sequence from JSON without reopening the completed source later", () => {
    const rain = "ogn-248-298";
    const game = setup({
      hand: [rain],
      board: [
        { cardId: soraka, location: "battlefield:0", damage: 1 },
        { cardId: angel },
        { cardId: recruit, location: "battlefield:0" },
        { cardId: recruit, location: "battlefield:0" },
        { cardId: recruit, location: "battlefield:0" },
        { cardId: recruit },
      ],
    });
    const source = game.id("p1", soraka),
      gear = game.id("p1", angel),
      [first, second, third, atBase] = game.ids("p1", recruit);
    equip(game, gear, source);
    play(game, rain, [[source], [source], [first], [second], [third], [atBase]]);
    choose(game, source, first);
    const prompt = game.state.prompt;
    if (prompt?.type !== "deathReplacement") throw new Error("Expected continuation choice");
    expect(prompt.options.map((option) => option.unit)).toEqual([second, third]);
    expect(
      prompt.options.every(
        (option) => option.source === source && option.kind === "smallerHereRecall",
      ),
    ).toBe(true);
    const action = {
      type: "chooseDeathReplacement" as const,
      unit: second,
      replacement: prompt.options.find((option) => option.unit === second)!.id,
    };
    expect(applyAction(JSON.parse(JSON.stringify(game.state)), "p1", action)).toEqual(
      applyAction(game.state, "p1", action),
    );
    game.act("p1", action);
    game.settle({ triggerOrder: "listed" });
    for (const id of [first, second, third])
      expect(game.card(id)).toMatchObject({ zone: "board", location: "p1:base", damage: 0 });
    expect(game.card(atBase).zone).toBe("removed");
    expect(
      game.state.events.filter((event) => event.type === "deathReplaced" && event.card === first),
    ).toHaveLength(1);
  });

  it("heals, exhausts and recalls a smaller friendly unit here without changing its incarnation or buff", () => {
    const game = setup({
      hand: [vengeance],
      board: [
        { cardId: soraka, location: "battlefield:0", ready: false },
        { cardId: small, location: "battlefield:0", buff: 1, damage: 1 },
      ],
    });
    const source = game.id("p1", soraka),
      victim = game.id("p1", small),
      version = game.card(victim).version;
    play(game, vengeance, [[victim]]);
    expect(game.card(victim)).toMatchObject({
      zone: "board",
      location: "p1:base",
      ready: false,
      damage: 0,
      buff: 1,
      version,
    });
    expect(game.card(source)).toMatchObject({
      zone: "board",
      location: "battlefield:0",
      ready: false,
    });
    expect(
      game.state.events.filter((e) => e.card === victim && ["killed", "moved"].includes(e.type)),
    ).toHaveLength(0);
    expect(game.state.events.filter((e) => e.type === "deathReplaced")).toEqual([
      expect.objectContaining({ card: victim, source }),
    ]);
  });
  it("works at base and can replace another death in a later event", () => {
    const game = setup({
      hand: [vengeance, vengeance],
      board: [{ cardId: soraka }, { cardId: small }],
    });
    const victim = game.id("p1", small);
    play(game, vengeance, [[victim]]);
    play(game, vengeance, [[victim]]);
    expect(game.card(victim)).toMatchObject({
      zone: "board",
      location: "p1:base",
      ready: false,
    });
    expect(game.state.events.filter((e) => e.type === "deathReplaced")).toHaveLength(2);
  });
  it.each([soraka, unit, big])(
    "does not save itself or a unit whose Might is equal or greater (%s)",
    (card) => {
      const game = setup({
        hand: [vengeance],
        board: [{ cardId: soraka }, ...(card === soraka ? [] : [{ cardId: card }])],
      });
      const victim = game.id("p1", card);
      play(game, vengeance, [[victim]]);
      expect(game.card(victim).zone).toBe("trash");
      expect(game.state.events.some((e) => e.type === "deathReplaced")).toBe(false);
    },
  );
  it("does not protect a friendly unit at a different location or an enemy unit", () => {
    const game = setup(
      {
        hand: [vengeance, vengeance],
        board: [{ cardId: soraka }, { cardId: small, location: "battlefield:0" }],
      },
      { board: [{ cardId: small }] },
    );
    const own = game.id("p1", small),
      enemy = game.id("p2", small);
    play(game, vengeance, [[own]]);
    play(game, vengeance, [[enemy]]);
    expect(game.card(own).zone).toBe("trash");
    expect(game.card(enemy).zone).toBe("trash");
  });
  it("uses control rather than ownership and recalls to the controller's base", () => {
    const game = setup({
      hand: [vengeance],
      board: [
        { cardId: soraka, location: "battlefield:0" },
        { cardId: small, owner: "p2", location: "battlefield:0" },
      ],
    });
    const victim = game.id("p1", small);
    play(game, vengeance, [[victim]]);
    expect(game.card(victim)).toMatchObject({
      zone: "board",
      owner: "p2",
      controller: "p1",
      location: "p1:base",
    });
  });
  it("compares current Might including Equipment on Soraka", () => {
    const game = setup({
      hand: [vengeance],
      board: [{ cardId: soraka }, { cardId: angel }, { cardId: unit }],
    });
    const source = game.id("p1", soraka),
      victim = game.id("p1", unit);
    equip(game, game.id("p1", angel), source);
    expect(game.might(source)).toBe(5);
    play(game, vengeance, [[victim]]);
    expect(game.card(victim).zone).toBe("board");
    expect(game.card(game.id("p1", angel)).zone).toBe("board");
  });
  it("rechecks the Might comparison after a response reduces Soraka", () => {
    const game = setup({
      hand: [vengeance, "ogn-095-298"],
      board: [{ cardId: soraka }, { cardId: small, buff: 1 }],
    });
    const victim = game.id("p1", small),
      source = game.id("p1", soraka);
    game.playerOne.energy(4);
    game.playerOne.power(runes.order, 2);
    game.playerOne.play(game.id("p1", vengeance), { targets: [[victim]] });
    play(game, "ogn-095-298", [[source]]);
    expect(game.card(victim).zone).toBe("trash");
  });
  it("cannot protect after leaving the board in response", () => {
    const game = setup({
      hand: [vengeance, "ogn-104-298"],
      board: [{ cardId: soraka }, { cardId: small }],
    });
    const victim = game.id("p1", small),
      source = game.id("p1", soraka);
    game.playerOne.energy(4);
    game.playerOne.power(runes.order, 2);
    game.playerOne.play(game.id("p1", vengeance), { targets: [[victim]] });
    play(game, "ogn-104-298", [[source]]);
    expect(game.card(source).zone).toBe("hand");
    expect(game.card(victim).zone).toBe("trash");
  });
  it("saves all smaller units dying simultaneously with Soraka, including tokens", () => {
    const game = setup({
      hand: ["ogn-123-298"],
      board: [
        { cardId: soraka, location: "battlefield:0" },
        { cardId: small, location: "battlefield:0" },
        { cardId: recruit, location: "battlefield:0" },
      ],
    });
    const source = game.id("p1", soraka),
      first = game.id("p1", small),
      second = game.id("p1", recruit);
    play(game, "ogn-123-298");
    choose(game, source, first);
    expect(game.card(source).zone).toBe("trash");
    for (const id of [first, second])
      expect(game.card(id)).toMatchObject({
        zone: "board",
        location: "p1:base",
        ready: false,
        damage: 0,
      });
    expect(game.playerOne.state.unitsDiedThisTurn).toBe(1);
  });
  it.each(["soraka", "angel"] as const)(
    "applies the official simultaneous-death sequence with %s first",
    (firstEffect) => {
      const rain = "ogn-248-298";
      const game = setup({
        hand: [rain],
        board: [
          { cardId: soraka, location: "battlefield:0", damage: 1 },
          { cardId: angel },
          { cardId: recruit, location: "battlefield:0" },
          { cardId: recruit, location: "battlefield:0" },
          { cardId: recruit },
          { cardId: recruit },
        ],
      });
      const source = game.id("p1", soraka),
        gear = game.id("p1", angel),
        [field1, field2, base1, base2] = game.ids("p1", recruit);
      equip(game, gear, source);
      play(game, rain, [[source], [source], [field1], [field2], [base1], [base2]]);
      choose(
        game,
        firstEffect === "soraka" ? source : gear,
        firstEffect === "soraka" ? field1 : source,
      );
      if (game.state.prompt?.type === "deathReplacement") choose(game, source, base1);
      expect(game.card(source)).toMatchObject({
        zone: "board",
        location: "p1:base",
        ready: false,
        damage: 0,
      });
      expect(game.card(gear).zone).toBe("trash");
      const saved = firstEffect === "soraka" ? [field1, field2] : [base1, base2];
      const dead = firstEffect === "soraka" ? [base1, base2] : [field1, field2];
      for (const id of saved)
        expect(game.card(id)).toMatchObject({
          zone: "board",
          location: "p1:base",
          damage: 0,
          ready: false,
        });
      for (const id of dead) expect(game.card(id).zone).toBe("removed");
      expect(
        game.state.events.filter(
          (e) => e.type === "deathReplaced" && e.source === source && e.card !== source,
        ),
      ).toHaveLength(2);
    },
  );
  it("lets the affected unit's controller choose between Soraka and Hourglass", () => {
    const hourglass = "ogn-077-298";
    const game = setup({
      hand: [vengeance],
      board: [{ cardId: soraka }, { cardId: small }, { cardId: hourglass }],
    });
    const victim = game.id("p1", small),
      source = game.id("p1", soraka),
      gear = game.id("p1", hourglass);
    play(game, vengeance, [[victim]]);
    const prompt = game.state.prompt;
    if (prompt?.type !== "deathReplacement") throw new Error("Expected order");
    expect(prompt.player).toBe("p1");
    expect(new Set(prompt.options.map((o) => o.source))).toEqual(new Set([source, gear]));
    const action = {
      type: "chooseDeathReplacement" as const,
      unit: victim,
      replacement: prompt.options.find((o) => o.source === source)!.id,
    };
    const before = game.state;
    game.playerTwo.expectFailure(action);
    game.playerOne.expectFailure({ ...action, unit: source });
    expect(game.state).toEqual(before);
    expect([...suggestedActions(game.state, "p1")]).toContainEqual(action);
    expect(applyAction(JSON.parse(JSON.stringify(game.state)), "p1", action)).toEqual(
      applyAction(game.state, "p1", action),
    );
    game.act("p1", action);
    game.settle({ triggerOrder: "listed" });
    expect(game.card(gear).zone).toBe("board");
    expect(game.card(victim).zone).toBe("board");
  });
  it("a replaced sacrifice still pays Cruel Patron's additional cost", () => {
    const patron = "ogn-208-298";
    const game = setup({ hand: [patron], board: [{ cardId: soraka }, { cardId: small }] });
    const victim = game.id("p1", small);
    game.playerOne.energy(4);
    game.playerOne.play(game.id("p1", patron), { costs: [[victim]] });
    expect(game.card(victim)).toMatchObject({ zone: "board", ready: false });
    expect(game.card(game.id("p1", patron)).zone).toBe("board");
  });
  it("prevents Deathknell from triggering for a saved unit", () => {
    const sentry = "ogn-096-298";
    const game = setup({ hand: [vengeance], board: [{ cardId: soraka }, { cardId: sentry }] });
    const victim = game.id("p1", sentry),
      deck = game.playerOne.state.deck.length;
    play(game, vengeance, [[victim]]);
    expect(game.card(victim).zone).toBe("board");
    expect(game.playerOne.state.deck).toHaveLength(deck);
  });
  it("requires combat damage last and saves a smaller ally even as Soraka dies in combat", () => {
    const game = setup(
      { board: [{ cardId: big }] },
      {
        board: [
          { cardId: soraka, location: "battlefield:0" },
          { cardId: small, location: "battlefield:0" },
        ],
      },
    );
    const source = game.id("p2", soraka),
      victim = game.id("p2", small),
      attacker = game.id("p1", big);
    game.playerOne.move([attacker], "battlefield:0");
    game.pass();
    game.pass();
    expect(game.state.prompt).toMatchObject({ type: "damage", player: "p1" });
    game.playerOne.expectFailure({ type: "assignDamage", order: [source, victim] });
    game.playerOne.assignDamage([victim, source]);
    const prompt = game.state.prompt;
    if (prompt?.type === "damage") game.asPlayer(prompt.player).assignDamage(prompt.targets);
    game.settle({ triggerOrder: "listed" });
    expect(game.card(source).zone).toBe("trash");
    expect(game.card(victim)).toMatchObject({
      zone: "board",
      location: "p2:base",
      ready: false,
      damage: 0,
    });
  });
});
