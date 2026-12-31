import { testRunes, runeBoard } from "../../../../engine/src/index.ts";
import { describe, expect, it } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import {
  RiftboundTestEngine,
  applyAction,
  suggestedActions,
  projectGame,
} from "../../../../engine/src/index.ts";
import type { PlayerId } from "../../../../engine/src/index.ts";
const fields = ["ogn-278-298", "ogn-280-298"];
const angel = "sfd-051-221",
  vengeance = "ogn-229-298";
const runes = testRunes;
const resources = () => runeBoard(10);

function fund(game: RiftboundTestEngine, cardId: string, player: PlayerId = "p1") {
  const cost = getGameplayCard(cardId).cost;
  game.asPlayer(player).energy(cost.energy);
  if (cost.power) game.asPlayer(player).power(runes[cost.domains[0]], cost.power);
}
function play(
  game: RiftboundTestEngine,
  cardId: string,
  targets: string[][] = [],
  player: PlayerId = "p1",
) {
  fund(game, cardId, player);
  game.asPlayer(player).play(game.id(player, cardId, "hand"), { targets });
  game.settle({ triggerOrder: "listed" });
}
function equip(game: RiftboundTestEngine, gear: string, unit: string) {
  game.playerOne.power(runes.calm);
  game.playerOne.activate(gear, 0, { targets: [[unit]] });
  game.settle({ triggerOrder: "listed" });
}
function choose(game: RiftboundTestEngine, source: string) {
  const prompt = game.state.prompt;
  if (prompt?.type !== "deathReplacement") throw new Error("Expected replacement choice");
  const option = prompt.options.find((o) => (o.sacrifice ?? o.source) === source);
  if (!option) throw new Error("Missing replacement option");
  game.asPlayer(prompt.player).chooseDeathReplacement(option.unit, option.id);
  game.settle({ triggerOrder: "listed" });
}

describe("Guardian Angel's appended death replacement", () => {
  it("sacrifices the named Equipment and heals, exhausts and recalls its unit without Deathknell", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: [vengeance],
          board: [
            ...resources(),
            { cardId: angel },
            { cardId: "ogn-096-298", location: "battlefield:0", buff: 1, damage: 1 },
          ],
        },
      },
      fields,
    );
    const unit = game.id("p1", "ogn-096-298"),
      gear = game.id("p1", angel),
      version = game.card(unit).version;
    equip(game, gear, unit);
    const deck = game.playerOne.state.deck.length;
    play(game, vengeance, [[unit]]);
    expect(game.card(unit)).toMatchObject({
      zone: "board",
      location: "p1:base",
      damage: 0,
      ready: false,
      buff: 1,
      version,
    });
    expect(game.card(gear).zone).toBe("trash");
    expect(game.playerOne.state.deck).toHaveLength(deck);
    expect(game.playerOne.state.unitsDiedThisTurn ?? 0).toBe(0);
    expect(game.state.events.filter((e) => e.type === "killed")).toEqual([
      expect.objectContaining({ card: gear, actor: "p1", source: unit, spell: false }),
    ]);
    expect(game.state.events.some((e) => e.type === "moved")).toBe(false);
  });

  it.each([false, true])(
    "does not protect an unrelated unit when attached elsewhere: %s",
    (attached) => {
      const game = new RiftboundTestEngine(
        {
          p1: {
            hand: [vengeance],
            board: [
              ...resources(),
              { cardId: angel },
              { cardId: "ogn-219-298" },
              { cardId: "ogn-088-298" },
            ],
          },
        },
        fields,
      );
      const unit = game.id("p1", "ogn-219-298", "board"),
        gear = game.id("p1", angel);
      if (attached) equip(game, gear, game.id("p1", "ogn-088-298"));
      play(game, vengeance, [[unit]]);
      expect(game.card(unit).zone).toBe("trash");
      expect(game.card(gear).zone).toBe("board");
      expect(game.state.events.some((e) => e.type === "deathReplaced")).toBe(false);
    },
  );

  it("detaching Guardian Angel removes its protection immediately", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: [vengeance, "sfd-011-221"],
          board: [...resources(), { cardId: angel }, { cardId: "ogn-219-298" }],
        },
      },
      fields,
    );
    const unit = game.id("p1", "ogn-219-298", "board"),
      gear = game.id("p1", angel);
    equip(game, gear, unit);
    play(game, "sfd-011-221", [[unit], [gear]]);
    game.playerOne.chooseOption(1);
    game.settle({ triggerOrder: "listed" });
    play(game, vengeance, [[unit]]);
    expect(game.card(unit).zone).toBe("trash");
    expect(game.card(gear).zone).toBe("board");
  });

  it("transferring Guardian Angel protects only the new top-most unit", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: [vengeance, vengeance, "sfd-011-221"],
          board: [
            ...resources(),
            { cardId: angel },
            { cardId: "ogn-219-298" },
            { cardId: "ogn-088-298" },
          ],
        },
      },
      fields,
    );
    const first = game.id("p1", "ogn-219-298", "board"),
      second = game.id("p1", "ogn-088-298"),
      gear = game.id("p1", angel);
    equip(game, gear, first);
    play(game, "sfd-011-221", [[second], [gear]]);
    game.playerOne.chooseOption(0);
    game.settle({ triggerOrder: "listed" });
    play(game, vengeance, [[first]]);
    play(game, vengeance, [[second]]);
    expect(game.card(first).zone).toBe("trash");
    expect(game.card(second)).toMatchObject({ zone: "board", ready: false });
    expect(game.card(gear).zone).toBe("trash");
  });

  it("destroying Guardian Angel can expose lethal damage without leaving its replacement active", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["ogn-024-298", "ogn-022-298"],
          board: [
            ...resources(),
            { cardId: angel },
            { cardId: "ogn-219-298", location: "battlefield:0" },
          ],
        },
      },
      fields,
    );
    const unit = game.id("p1", "ogn-219-298", "board"),
      gear = game.id("p1", angel);
    equip(game, gear, unit);
    play(game, "ogn-024-298", [[unit]]);
    expect(game.card(unit)).toMatchObject({ zone: "board", damage: 4 });
    play(game, "ogn-022-298");
    expect(game.card(gear).zone).toBe("trash");
    expect(game.card(unit).zone).toBe("trash");
    expect(game.state.events.some((e) => e.type === "deathReplaced")).toBe(false);
  });

  it("a stolen unit controls the appended replacement while its gear retains its own controller and owner", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          board: [
            ...resources(),
            { cardId: angel },
            { cardId: "ogn-219-298", location: "battlefield:0" },
          ],
        },
        p2: { hand: ["ogn-203-298", vengeance], board: resources() },
      },
      fields,
    );
    const unit = game.id("p1", "ogn-219-298", "board"),
      gear = game.id("p1", angel);
    equip(game, gear, unit);
    game.playerOne.endTurn();
    game.settle({ triggerOrder: "listed" });
    play(game, "ogn-203-298", [[unit]], "p2");
    expect(game.card(gear)).toMatchObject({
      controller: "p1",
      owner: "p1",
      attachedTo: { id: unit },
      location: "p2:base",
    });
    play(game, vengeance, [[unit]], "p2");
    expect(game.card(unit)).toMatchObject({
      zone: "board",
      controller: "p2",
      owner: "p1",
      location: "p2:base",
    });
    expect(game.playerOne.state.trash).toContain(gear);
    expect(game.state.events).toContainEqual(
      expect.objectContaining({
        type: "killed",
        card: gear,
        actor: "p2",
        player: "p1",
        source: unit,
        spell: false,
      }),
    );
    expect(game.state.events).toContainEqual(
      expect.objectContaining({ type: "deathReplaced", card: unit, player: "p2", source: unit }),
    );
  });

  it("multiple Angels offer distinct replacements and only the selected one is sacrificed", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: [vengeance, vengeance],
          board: [
            ...resources(),
            { cardId: angel },
            { cardId: angel },
            { cardId: "ogn-219-298", location: "battlefield:0" },
          ],
        },
      },
      fields,
    );
    const unit = game.id("p1", "ogn-219-298", "board"),
      [first, second] = game.ids("p1", angel);
    equip(game, first, unit);
    equip(game, second, unit);
    play(game, vengeance, [[unit]]);
    const prompt = game.state.prompt;
    expect(prompt?.type).toBe("deathReplacement");
    if (prompt?.type !== "deathReplacement") throw new Error("Expected replacement choice");
    expect(new Set(prompt.options.map((o) => o.id)).size).toBe(2);
    const option = prompt.options.find((o) => o.sacrifice === second)!;
    const action = { type: "chooseDeathReplacement" as const, unit, replacement: option.id };
    expect([...suggestedActions(game.state, "p1")]).toContainEqual(action);
    expect(projectGame(game.state, "p1").prompt).toMatchObject({
      type: "deathReplacement",
      options: expect.arrayContaining([
        expect.objectContaining({ sacrifice: second, source: unit }),
      ]),
    });
    const replay = applyAction(JSON.parse(JSON.stringify(game.state)), "p1", action);
    game.act("p1", action);
    expect(replay.ok).toBe(true);
    expect(JSON.parse(JSON.stringify(replay.state))).toEqual(
      JSON.parse(JSON.stringify(game.state)),
    );
    game.settle({ triggerOrder: "listed" });
    expect(game.card(second).zone).toBe("trash");
    expect(game.card(first)).toMatchObject({
      zone: "board",
      location: "p1:base",
      attachedTo: { id: unit },
    });
    play(game, vengeance, [[unit]]);
    expect(game.card(first).zone).toBe("trash");
    expect(game.card(unit).zone).toBe("board");
  });

  it("choosing Hourglass first preserves the attached Angel for a later death", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: [vengeance, vengeance],
          board: [
            ...resources(),
            { cardId: angel },
            { cardId: "ogn-077-298" },
            { cardId: "ogn-219-298", location: "battlefield:0" },
          ],
        },
      },
      fields,
    );
    const unit = game.id("p1", "ogn-219-298", "board"),
      gear = game.id("p1", angel),
      hourglass = game.id("p1", "ogn-077-298");
    equip(game, gear, unit);
    play(game, vengeance, [[unit]]);
    choose(game, hourglass);
    expect(game.card(hourglass).zone).toBe("trash");
    expect(game.card(gear)).toMatchObject({ zone: "board", attachedTo: { id: unit } });
    play(game, vengeance, [[unit]]);
    expect(game.card(gear).zone).toBe("trash");
    expect(game.card(unit).zone).toBe("board");
  });

  it("saves the attached victim before an unprotected simultaneous death and only that death draws", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["ogn-123-298"],
          board: [
            ...resources(),
            { cardId: angel },
            { cardId: "ogn-096-298", location: "battlefield:0" },
            { cardId: "ogn-096-298", location: "battlefield:0" },
          ],
        },
      },
      fields,
    );
    const [first, second] = game.ids("p1", "ogn-096-298"),
      gear = game.id("p1", angel);
    equip(game, gear, first);
    const deck = game.playerOne.state.deck.length;
    play(game, "ogn-123-298");
    expect(game.card(first)).toMatchObject({
      zone: "board",
      damage: 0,
      location: "p1:base",
    });
    expect(game.card(second).zone).toBe("trash");
    expect(game.playerOne.state.deck).toHaveLength(deck - 1);
    expect(game.state.events.filter((e) => e.type === "killed").map((e) => e.card)).toEqual([
      gear,
      second,
    ]);
  });

  it("a replacement still satisfies a unit sacrifice cost without killing that unit", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["ogn-208-298"],
          board: [...resources(), { cardId: angel }, { cardId: "ogn-219-298" }],
        },
      },
      fields,
    );
    const unit = game.id("p1", "ogn-219-298", "board"),
      gear = game.id("p1", angel),
      patron = game.id("p1", "ogn-208-298");
    equip(game, gear, unit);
    fund(game, "ogn-208-298");
    game.playerOne.play(patron, { costs: [[unit]] });
    game.settle({ triggerOrder: "listed" });
    expect(game.card(patron).zone).toBe("board");
    expect(game.card(unit)).toMatchObject({ zone: "board", ready: false });
    expect(game.card(gear).zone).toBe("trash");
  });

  it("replaces lethal combat damage before control is awarded to the surviving attacker", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          board: [
            ...resources(),
            { cardId: angel },
            { cardId: "ogn-219-298", location: "battlefield:0" },
          ],
        },
        p2: { board: [{ cardId: "ogn-088-298" }] },
      },
      fields,
    );
    const unit = game.id("p1", "ogn-219-298", "board"),
      gear = game.id("p1", angel),
      enemy = game.id("p2", "ogn-088-298");
    equip(game, gear, unit);
    game.playerOne.endTurn();
    game.settle({ triggerOrder: "listed" });
    game.playerTwo.move([enemy], "battlefield:0");
    game.pass();
    game.pass();
    game.playerTwo.assignDamage([unit]);
    game.playerOne.assignDamage([enemy]);
    game.settle({ triggerOrder: "listed" });
    expect(game.card(unit)).toMatchObject({
      zone: "board",
      damage: 0,
      ready: false,
      location: "p1:base",
    });
    expect(game.card(enemy)).toMatchObject({
      zone: "board",
      damage: 0,
      location: "battlefield:0",
    });
    expect(game.card(gear).zone).toBe("trash");
    expect(game.playerTwo.state.points).toBe(1);
    expect(game.state.showdown).toBeUndefined();
  });
});
