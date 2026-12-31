import { describe, expect, it } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import { RiftboundTestEngine, might, keyword, definition, projectGame } from "./index.ts";
import type { PlayerFixture, PlayerId } from "./index.ts";
const allay = "unl-041-219",
  friendship = "unl-046-219",
  lillia = "unl-058-219",
  pixie = "unl-076-219",
  shepherd = "unl-077-219",
  initiate = "unl-097-219",
  dragon = "unl-104-219",
  pigeons = "unl-154-219",
  unit = "ogn-219-298",
  sprite = "unl-t07",
  reflection = "unl-t06",
  burst = "unl-069-219",
  mirror = "unl-200-219",
  retreat = "ogn-104-298",
  discipline = "ogn-058-298",
  bird = "unl-t02",
  cat = "ogn-135-298",
  dog = "ogn-165-298",
  poro = "ogn-013-298";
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
function settle(game: RiftboundTestEngine) {
  for (let i = 0; i < 100; i++) {
    const s = game.state;
    if (s.prompt?.type === "orderTriggers")
      game.asPlayer(s.prompt.player).orderTriggers(s.prompt.ids);
    // These scenarios choose base; token-location tests cover the other legal choices.
    else if (s.prompt?.type === "token")
      game.asPlayer(s.prompt.player).chooseLocation(`${s.prompt.player}:base`);
    else if (s.prompt || !s.chain.length) return;
    else game.pass();
  }
  throw new Error("Unsettled chain");
}
function start(
  game: RiftboundTestEngine,
  cardId: string,
  targets: string[][] = [],
  player: PlayerId = "p1",
) {
  if (game.state.priority !== player) game.pass();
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
  start(game, cardId, targets, player);
  settle(game);
}
function one(game: RiftboundTestEngine) {
  game.pass();
  game.pass();
}
function end(game: RiftboundTestEngine) {
  game.asPlayer(game.state.turnPlayer).endTurn();
  settle(game);
}
function choose(game: RiftboundTestEngine, targets: string[][] = [], payCost = true) {
  game.asPlayer(game.state.prompt!.player).chooseTargets(targets, { payCost });
  settle(game);
}

function strength(game: RiftboundTestEngine, id: string) {
  return game.might(id);
}
function key(game: RiftboundTestEngine, id: string, name: "tank" | "deflect") {
  return keyword(game.state, game.card(id), name);
}
function draws(game: RiftboundTestEngine) {
  return game.state.events.filter((e) => e.type === "draw" && e.player === "p1").length;
}

describe("Token unit auras", () => {
  it("Lillia gains +1 per played token unit, grants Tank across locations, and expires only the bonus", () => {
    const game = setup({ hand: [burst], board: [{ cardId: lillia, location: "battlefield:0" }] });
    const source = game.id("p1", lillia, "board");
    cast(game, burst);
    expect(strength(game, source)).toBe(6);
    const tokens = Object.values(game.state.cards).filter((c) => c.cardId === sprite);
    expect(tokens).toHaveLength(2);
    for (const token of tokens) expect(key(game, token.id, "tank")).toBe(1);
    expect(key(game, source, "tank")).toBe(0);
    end(game);
    expect(strength(game, source)).toBe(4);
    for (const token of tokens) expect(key(game, token.id, "tank")).toBe(1);
  });
  it("Lillia ignores non-token units and enemy token plays", () => {
    const game = setup({ hand: [unit], board: [{ cardId: lillia }] }, { hand: [burst] });
    cast(game, unit);
    end(game);
    cast(game, burst, [], "p2");
    expect(strength(game, game.id("p1", lillia, "board"))).toBe(4);
    for (const c of Object.values(game.state.cards).filter((c) => c.cardId === sprite))
      expect(key(game, c.id, "tank")).toBe(0);
  });
  it("applies token bonuses by current control rather than ownership", () => {
    const game = setup(
      { board: [{ cardId: lillia }, { cardId: shepherd }, { cardId: sprite, owner: "p2" }] },
      { board: [{ cardId: sprite, owner: "p1" }] },
    );
    expect(strength(game, game.id("p1", sprite, "board"))).toBe(4);
    expect(key(game, game.id("p1", sprite, "board"), "tank")).toBe(1);
    expect(strength(game, game.id("p2", sprite, "board"))).toBe(3);
    expect(key(game, game.id("p2", sprite, "board"), "tank")).toBe(0);
  });
  it("token gear receives neither aura", () => {
    const game = setup({
      board: [{ cardId: lillia }, { cardId: shepherd }, { cardId: "unl-t05" }, { cardId: unit }],
    });
    expect(key(game, game.id("p1", "unl-t05", "board"), "tank")).toBe(0);
    expect(strength(game, game.id("p1", "unl-t05", "board"))).toBe(0);
    expect(strength(game, game.id("p1", unit, "board"))).toBe(4);
  });
  it("Shepherd bonuses stack and disappear as a source leaves", () => {
    const game = setup({
      hand: [retreat],
      board: [
        { cardId: shepherd },
        { cardId: shepherd },
        { cardId: sprite, location: "battlefield:0" },
      ],
    });
    const token = game.id("p1", sprite, "board");
    expect(strength(game, token)).toBe(5);
    cast(game, retreat, [[game.id("p1", shepherd, "board")]]);
    expect(strength(game, token)).toBe(4);
  });
  it("losing Shepherd can make existing damage lethal", () => {
    const game = setup({
      hand: [retreat],
      board: [{ cardId: shepherd }, { cardId: sprite, damage: 3 }],
    });
    const token = game.id("p1", sprite, "board");
    cast(game, retreat, [[game.id("p1", shepherd, "board")]]);
    expect(game.card(token).zone).toBe("removed");
  });
  it("a Reflection copy remains a token and gets both auras", () => {
    const game = setup({
      hand: [mirror],
      board: [{ cardId: lillia }, { cardId: shepherd }, { cardId: unit }],
    });
    cast(game, mirror, [[game.id("p1", unit, "board")]]);
    const token = game.id("p1", reflection, "board");
    expect(definition(game.card(token)).token).toBe(true);
    expect(strength(game, token)).toBe(5);
    expect(key(game, token, "tank")).toBe(1);
    expect(strength(game, game.id("p1", lillia, "board"))).toBe(5);
  });
  it("copying Lillia does not retroactively trigger the token's own play", () => {
    const game = setup({ hand: [mirror, burst], board: [{ cardId: lillia }] });
    cast(game, mirror, [[game.id("p1", lillia, "board")]]);
    const copy = game.id("p1", reflection, "board");
    expect(strength(game, copy)).toBe(4);
    cast(game, burst);
    expect(strength(game, copy)).toBe(6);
    expect(strength(game, game.id("p1", lillia, "board"))).toBe(7);
  });
  it("copied Shepherd text adds another independent aura", () => {
    const song = "sfd-059-221";
    const game = setup({ board: [{ cardId: shepherd }, { cardId: song }, { cardId: sprite }] });
    game.playerOne.energy(1);
    game.playerOne.power(runes.calm, 1);
    game.playerOne.activate(game.id("p1", song, "board"), 0, {
      targets: [[game.id("p1", shepherd, "board")]],
    });
    settle(game);
    expect(strength(game, game.id("p1", sprite, "board"))).toBe(5);
  });
  it("Tank granted by Lillia constrains combat assignment", () => {
    const game = setup(
      { board: [{ cardId: "ogn-088-298" }] },
      {
        board: [
          { cardId: lillia },
          { cardId: sprite, location: "battlefield:0" },
          { cardId: unit, location: "battlefield:0" },
        ],
      },
    );
    game.playerOne.move([game.id("p1", "ogn-088-298", "board")], "battlefield:0");
    one(game);
    const token = game.id("p2", sprite, "board"),
      other = game.id("p2", unit, "board");
    game.playerOne.expectFailure({ type: "assignDamage", order: [other, token] });
    game.playerOne.assignDamage([token, other]);
  });
});
describe("Allay's local Deflect", () => {
  it("grants only to other friendly units at its battlefield", () => {
    const game = setup(
      {
        board: [
          { cardId: allay, location: "battlefield:0" },
          { cardId: unit, location: "battlefield:0" },
          { cardId: cat },
          { cardId: "unl-t05" },
        ],
      },
      { board: [{ cardId: unit, location: "battlefield:1" }] },
    );
    expect(key(game, game.id("p1", allay, "board"), "deflect")).toBe(1);
    expect(key(game, game.id("p1", unit, "board"), "deflect")).toBe(1);
    expect(key(game, game.id("p1", cat, "board"), "deflect")).toBe(0);
    expect(key(game, game.id("p2", unit, "board"), "deflect")).toBe(0);
    expect(key(game, game.id("p1", "unl-t05", "board"), "deflect")).toBe(0);
  });
  it("removes the aura when its source returns to hand", () => {
    const game = setup({
      hand: [retreat],
      board: [
        { cardId: allay, location: "battlefield:0" },
        { cardId: unit, location: "battlefield:0" },
        { cardId: cat },
      ],
    });
    cast(game, retreat, [[game.id("p1", allay, "board")]]);
    expect(key(game, game.id("p1", unit, "board"), "deflect")).toBe(0);
    expect(key(game, game.id("p1", cat, "board"), "deflect")).toBe(0);
    expect(key(game, game.id("p1", allay, "hand"), "deflect")).toBe(1);
  });
  it("keeps only its own printed Deflect at base", () => {
    const game = setup({ board: [{ cardId: allay }, { cardId: unit }] });
    expect(key(game, game.id("p1", allay, "board"), "deflect")).toBe(1);
    expect(key(game, game.id("p1", unit, "board"), "deflect")).toBe(0);
  });
  it("two Allays grant each other Deflect without double-applying their own aura", () => {
    const game = setup({
      board: [
        { cardId: allay, location: "battlefield:0" },
        { cardId: allay, location: "battlefield:0" },
        { cardId: unit, location: "battlefield:0" },
      ],
    });
    for (const c of Object.values(game.state.cards).filter((c) => c.location === "battlefield:0"))
      expect(key(game, c.id, "deflect")).toBe(2);
  });
  it("charges an opponent the aura's Deflect Power", () => {
    const game = setup(
      { hand: [discipline] },
      {
        board: [
          { cardId: allay, location: "battlefield:0" },
          { cardId: unit, location: "battlefield:0" },
        ],
      },
    );
    const target = game.id("p2", unit, "board"),
      spell = game.id("p1", discipline, "hand");
    game.playerOne.energy(2);
    game.playerOne.expectFailure({ type: "play", card: spell, targets: [[target]] });
    game.playerOne.power(runes.calm, 1);
    game.playerOne.play(spell, { targets: [[target]] });
    settle(game);
    expect(strength(game, target)).toBe(6);
  });
});
describe("Petal Pixie's live Temporary count", () => {
  it("counts friendly Temporary units here, including non-tokens, but not at base", () => {
    const game = setup(
      {
        board: [
          { cardId: pixie, location: "battlefield:0" },
          { cardId: sprite, location: "battlefield:0" },
          { cardId: "unl-081-219", location: "battlefield:0" },
          { cardId: sprite },
          { cardId: pixie },
        ],
      },
      { board: [{ cardId: sprite, location: "battlefield:1" }] },
    );
    const pixies = Object.values(game.state.cards).filter((c) => c.cardId === pixie);
    expect(strength(game, pixies.find((c) => c.location === "battlefield:0")!.id)).toBe(4);
    expect(strength(game, pixies.find((c) => c.location === "p1:base")!.id)).toBe(2);
  });
  it("updates as a Sprite moves to its battlefield and leaves", () => {
    const game = setup({
      hand: [retreat],
      board: [{ cardId: pixie, location: "battlefield:0" }, { cardId: sprite }],
    });
    const source = game.id("p1", pixie, "board"),
      token = game.id("p1", sprite, "board");
    expect(strength(game, source)).toBe(2);
    game.playerOne.move([token], "battlefield:0");
    settle(game);
    expect(strength(game, source)).toBe(3);
    cast(game, retreat, [[token]]);
    expect(strength(game, source)).toBe(2);
  });
  it("counts its own Temporary keyword after becoming a Reflection copy", () => {
    const game = setup({ hand: [mirror], board: [{ cardId: pixie, location: "battlefield:0" }] });
    cast(game, mirror, [[game.id("p1", pixie, "board")]]);
    const copy = game.id("p1", reflection, "board");
    expect(strength(game, copy)).toBe(2);
    game.playerOne.move([copy], "battlefield:0");
    settle(game);
    expect(strength(game, copy)).toBe(3);
    expect(strength(game, game.id("p1", pixie, "board"))).toBe(3);
  });
  it("copied Petal Pixie text counts the same Temporary units again", () => {
    const song = "sfd-059-221";
    const game = setup({
      board: [
        { cardId: pixie, location: "battlefield:0" },
        { cardId: sprite, location: "battlefield:0" },
        { cardId: song },
      ],
    });
    game.playerOne.energy(1);
    game.playerOne.power(runes.calm, 1);
    const source = game.id("p1", pixie, "board");
    game.playerOne.activate(game.id("p1", song, "board"), 0, { targets: [[source]] });
    settle(game);
    expect(strength(game, source)).toBe(4);
  });
  it("still counts Temporary when LeBlanc suppresses its death instruction", () => {
    const game = setup({
      board: [
        { cardId: pixie, location: "battlefield:0" },
        { cardId: sprite, location: "battlefield:0" },
        { cardId: "unl-090-219", location: "battlefield:0" },
      ],
    });
    end(game);
    end(game);
    expect(strength(game, game.id("p1", pixie, "board"))).toBe(3);
  });
});
describe("Friendship's distinct tribes", () => {
  for (const count of [0, 1, 2, 3, 4])
    it(`gives +${count} for ${count} distinct eligible tags`, () => {
      const game = setup({
        hand: [friendship],
        board: [
          { cardId: unit },
          ...[bird, cat, dog, poro].slice(0, count).map((cardId) => ({ cardId })),
        ],
      });
      const target = game.id("p1", unit, "board");
      cast(game, friendship, [[target]]);
      expect(strength(game, target)).toBe(4 + count);
      end(game);
      expect(strength(game, target)).toBe(4);
    });
  it("counts repeated Birds once and ignores enemy, hand, and trash tribes", () => {
    const game = setup(
      {
        hand: [friendship, cat],
        trash: [dog],
        board: [{ cardId: unit }, { cardId: bird }, { cardId: bird }],
      },
      { board: [{ cardId: poro }, { cardId: unit }] },
    );
    const target = game.id("p2", unit, "board");
    cast(game, friendship, [[target]]);
    expect(strength(game, target)).toBe(5);
  });
  it("counts current tags on resolution after a tribe unit leaves in response", () => {
    const game = setup({ hand: [friendship, retreat], board: [{ cardId: unit }, { cardId: cat }] });
    const target = game.id("p1", unit, "board");
    start(game, friendship, [[target]]);
    cast(game, retreat, [[game.id("p1", cat, "board")]]);
    expect(strength(game, target)).toBe(4);
  });
});
describe("Kinkou Initiate's total Might", () => {
  for (const buff of [0, 1])
    it(`draws only at the five Might threshold (other unit buff ${buff})`, () => {
      const game = setup({ hand: [initiate], board: [{ cardId: unit, buff }] });
      cast(game, initiate);
      expect(draws(game)).toBe(buff);
    });
  it("excludes itself and includes allies at different locations", () => {
    const empty = setup({ hand: [initiate] });
    cast(empty, initiate);
    expect(draws(empty)).toBe(0);
    const game = setup({
      hand: [initiate],
      board: [{ cardId: unit, location: "battlefield:0" }, { cardId: "ogn-271-298" }],
    });
    cast(game, initiate);
    expect(draws(game)).toBe(1);
  });
  it("checks Might on resolution, including a response that raises the total", () => {
    const game = setup({ hand: [initiate, discipline], board: [{ cardId: unit }] });
    start(game, initiate);
    cast(game, discipline, [[game.id("p1", unit, "board")]]);
    expect(draws(game)).toBe(2);
  });
  it("uses zero for an ally's negative Might instead of reducing the total", () => {
    const game = setup({
      hand: ["unl-066-219", initiate],
      board: [{ cardId: unit, buff: 1 }, { cardId: cat }],
    });
    cast(game, "unl-066-219", [[game.id("p1", cat, "board")]]);
    expect(strength(game, game.id("p1", cat, "board"))).toBe(0);
    cast(game, initiate);
    expect(draws(game)).toBe(1);
  });
  it("does not draw when the qualifying ally leaves before the trigger resolves", () => {
    const game = setup({ hand: [initiate, retreat], board: [{ cardId: unit, buff: 1 }] });
    start(game, initiate);
    cast(game, retreat, [[game.id("p1", unit, "board")]]);
    expect(draws(game)).toBe(0);
  });
});
describe("Gentle Gemdragon rune choices", () => {
  for (const count of [0, 1, 2])
    it(`chooses ${count} rune targets on its own play`, () => {
      const game = setup({ hand: [dragon] });
      cast(game, dragon);
      const targets = Object.values(game.state.cards)
        .filter(
          (c) =>
            c.controller === "p1" &&
            c.zone === "board" &&
            definition(c).kind === "rune" &&
            !c.ready,
        )
        .slice(0, count)
        .map((c) => c.id);
      expect(targets).toHaveLength(count);
      choose(game, [targets]);
      for (const id of targets) expect(game.card(id).ready).toBe(true);
      expect(game.state.chain).toHaveLength(0);
    });
  it("triggers on another friendly Dragon, and can choose enemy runes", () => {
    const game = setup(
      { hand: ["sfd-006-221"], board: [{ cardId: dragon }] },
      { board: [{ cardId: runes.fury, ready: false }] },
    );
    cast(game, "sfd-006-221");
    const enemy = Object.values(game.state.cards).find(
      (c) => c.controller === "p2" && c.cardId === runes.fury && !c.ready,
    )!;
    choose(game, [[enemy.id]]);
    expect(game.card(enemy.id).ready).toBe(true);
  });
  it("ignores friendly non-Dragons and enemy Dragons", () => {
    const game = setup({ hand: [unit], board: [{ cardId: dragon }] }, { hand: ["sfd-006-221"] });
    cast(game, unit);
    expect(game.state.prompt).toBeUndefined();
    end(game);
    cast(game, "sfd-006-221", [], "p2");
    expect(game.state.prompt).toBeUndefined();
  });
});
describe("Crimson Pigeons attacking with another unit", () => {
  it("gains the bonus only in combat, loses it as its ally leaves, and serializes", () => {
    const game = setup(
      { hand: [retreat], board: [{ cardId: pigeons }, { cardId: unit }] },
      { board: [{ cardId: "ogn-088-298", location: "battlefield:0" }] },
    );
    const source = game.id("p1", pigeons, "board"),
      ally = game.id("p1", unit, "board");
    expect(strength(game, source)).toBe(3);
    game.playerOne.move([source, ally], "battlefield:0");
    expect(strength(game, source)).toBe(5);
    const saved = JSON.parse(JSON.stringify(game.state));
    expect(might(saved, saved.cards[source])).toBe(5);
    expect(projectGame(saved, "p2").showdown).toBeDefined();
    cast(game, retreat, [[ally]]);
    expect(strength(game, source)).toBe(3);
  });
  it("does not gain the bonus while alone, defending, or in a noncombat showdown", () => {
    const solo = setup(
      { board: [{ cardId: pigeons }] },
      { board: [{ cardId: unit, location: "battlefield:0" }] },
    );
    solo.playerOne.move([solo.id("p1", pigeons, "board")], "battlefield:0");
    expect(strength(solo, solo.id("p1", pigeons, "board"))).toBe(3);
    const defending = setup(
      { board: [{ cardId: unit }] },
      {
        board: [
          { cardId: pigeons, location: "battlefield:0" },
          { cardId: unit, location: "battlefield:0" },
        ],
      },
    );
    defending.playerOne.move([defending.id("p1", unit, "board")], "battlefield:0");
    expect(strength(defending, defending.id("p2", pigeons, "board"))).toBe(3);
    const open = setup({ board: [{ cardId: pigeons }, { cardId: unit }] });
    open.playerOne.move(
      [open.id("p1", pigeons, "board"), open.id("p1", unit, "board")],
      "battlefield:0",
    );
    expect(strength(open, open.id("p1", pigeons, "board"))).toBe(3);
  });
});
