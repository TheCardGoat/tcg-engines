import { describe, expect, it } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import { RiftboundTestEngine, applyAction, keyword, projectGame } from "./index.ts";
import type { PlayerFixture, PlayerId } from "./index.ts";
const red = "unl-029-219",
  blue = "unl-087-219",
  iascylla = "unl-050-219",
  queen = "unl-084-219",
  leblanc = "unl-090-219",
  beans = "unl-011-219",
  map = "unl-085-219",
  sprite = "unl-t07",
  unit = "ogn-219-298",
  retreat = "ogn-104-298",
  song = "sfd-059-221";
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
  game.settle({ triggerOrder: "listed" });
}
function one(game: RiftboundTestEngine) {
  game.pass();
  game.pass();
}
function end(game: RiftboundTestEngine) {
  game.asPlayer(game.state.turnPlayer).endTurn();
  game.settle({ triggerOrder: "listed" });
}
function draws(game: RiftboundTestEngine, player: PlayerId = "p1") {
  return game.state.events
    .filter((e) => e.type === "draw" && e.player === player)
    .reduce((n, e) => n + (e.amount ?? 0), 0);
}
function choose(game: RiftboundTestEngine, targets: string[][] = [], payCost = true) {
  game.asPlayer(game.state.prompt!.player).chooseTargets(targets, { payCost });
  game.settle({ triggerOrder: "listed" });
}
function conquer(game: RiftboundTestEngine, cards: string[]) {
  game.playerOne.move(cards, "battlefield:0");
  one(game);
  game.settle({ triggerOrder: "listed" });
}

describe("Blue Sentinel and Main Phase Add", () => {
  for (const copies of [1, 2])
    it(`${copies} Sentinels add once per held trigger, including additive extra triggers`, () => {
      const game = setup({
        board: Array.from({ length: copies }, () => ({ cardId: blue, location: "battlefield:0" })),
      });
      end(game);
      end(game);
      expect(game.state.phase).toBe("main");
      expect(game.playerOne.state.power.universal).toBe(copies * (copies + 1));
      expect(game.state.chain).toHaveLength(0);
      expect(game.state.delayedTriggers).toEqual([]);
      expect(game.playerTwo.state.power.universal ?? 0).toBe(0);
    });
  it("waits until Main Phase and survives Blue Sentinel leaving in response", () => {
    const game = setup({ hand: [retreat], board: [{ cardId: blue, location: "battlefield:0" }] });
    end(game);
    game.playerTwo.endTurn();
    const p = game.state.prompt;
    if (p?.type !== "orderTriggers") throw new Error("Expected doubled hold triggers");
    game.playerOne.orderTriggers(p.ids);
    expect(game.state.phase).toBe("start");
    expect(game.playerOne.state.power.universal ?? 0).toBe(0);
    cast(game, retreat, [[game.id("p1", blue, "board")]]);
    expect(game.state.phase).toBe("main");
    expect(game.playerOne.state.power.universal).toBe(2);
  });
  it("duplicates a battlefield hold effect as well as its own", () => {
    const game = setup({ board: [{ cardId: blue, location: "battlefield:0" }] }, {}, "ogn-280-298");
    end(game);
    end(game);
    expect(draws(game)).toBe(3); // Two battlefield draws plus the ordinary draw.
    expect(game.playerOne.state.power.universal).toBe(2);
  });
  it("does not multiply holds at another battlefield", () => {
    const game = setup(
      {
        board: [
          { cardId: blue, location: "battlefield:1" },
          { cardId: unit, location: "battlefield:0" },
        ],
      },
      {},
      "ogn-280-298",
    );
    end(game);
    end(game);
    expect(draws(game)).toBe(2);
  });
  it("copied text adds another hold bonus and another hold effect", () => {
    const game = setup({ board: [{ cardId: blue, location: "battlefield:0" }, { cardId: song }] });
    game.playerOne.energy(1);
    game.playerOne.power(runes.calm);
    game.playerOne.activate(game.id("p1", song), 0, { targets: [[game.id("p1", blue)]] });
    game.settle({ triggerOrder: "listed" });
    end(game);
    end(game);
    expect(game.playerOne.state.power.universal).toBe(6);
  });
});

describe("Iascylla's next Main Phase movement", () => {
  it("chooses its target only in Main Phase, after the ordinary draw and pool reset", () => {
    const game = setup(
      { board: [{ cardId: iascylla, location: "battlefield:0" }] },
      { board: [{ cardId: unit }] },
    );
    end(game);
    end(game);
    expect(game.state).toMatchObject({ phase: "main", startPhase: undefined });
    expect(draws(game)).toBe(1);
    expect(game.state.prompt?.type).toBe("targets");
    const target = game.id("p2", unit, "board");
    const snapshot = JSON.parse(JSON.stringify(game.state));
    const action = { type: "chooseTargets" as const, targets: [[target]], payCost: true };
    const replay = applyAction(snapshot, "p1", action);
    game.act("p1", action);
    expect(JSON.parse(JSON.stringify(replay))).toEqual(
      JSON.parse(JSON.stringify({ ok: true, state: game.state })),
    );
    game.settle({ triggerOrder: "listed" });
    expect(game.card(target).location).toBe("battlefield:0");
    expect(game.state.showdown).toMatchObject({ combat: true, location: "battlefield:0" });
  });
  it("retains the held battlefield after Iascylla returns to hand", () => {
    const game = setup(
      { hand: [retreat], board: [{ cardId: iascylla, location: "battlefield:0" }] },
      { board: [{ cardId: unit }] },
    );
    end(game);
    game.playerTwo.endTurn();
    cast(game, retreat, [[game.id("p1", iascylla)]]);
    expect(game.state.phase).toBe("main");
    const target = game.id("p2", unit, "board");
    choose(game, [[target]]);
    expect(game.card(target).location).toBe("battlefield:0");
  });
  it("may decline and is consumed without recurring next turn", () => {
    const game = setup(
      { board: [{ cardId: iascylla, location: "battlefield:0" }] },
      { board: [{ cardId: unit }] },
    );
    end(game);
    end(game);
    choose(game, [], false);
    expect(game.state.delayedTriggers).toEqual([]);
    expect(game.state.prompt).toBeUndefined();
    end(game);
    expect(game.state.prompt).toBeUndefined();
  });
  it("finishes without a choice when there is no enemy unit", () => {
    const game = setup({ board: [{ cardId: iascylla, location: "battlefield:0" }] });
    end(game);
    end(game);
    expect(game.state.phase).toBe("main");
    expect(game.state.prompt).toBeUndefined();
    expect(game.state.delayedTriggers).toEqual([]);
  });
  it("Blue Sentinel duplicates the hold delay, but not its Main Phase trigger again", () => {
    const game = setup(
      {
        board: [
          { cardId: iascylla, location: "battlefield:0" },
          { cardId: blue, location: "battlefield:0" },
        ],
      },
      { board: [{ cardId: unit }] },
    );
    end(game);
    end(game);
    let choices = 0;
    while (game.state.prompt?.type === "targets") {
      choose(game, [], false);
      choices++;
    }
    expect(choices).toBe(2);
    expect(game.playerOne.state.power.universal).toBe(2);
  });
});

describe("Red Brambleback's additional conquer effects", () => {
  it("a Brambleback killed in combat does not duplicate the later battlefield conquer", () => {
    const game = setup(
      { board: [{ cardId: red }, { cardId: unit }] },
      { board: [{ cardId: "unl-018-219", location: "battlefield:0" }] },
      "sfd-212-221",
    );
    const dying = game.id("p1", red),
      survivor = game.id("p1", unit, "board");
    game.playerOne.move([dying, survivor], "battlefield:0");
    one(game);
    game.playerOne.assignDamage([game.id("p2", "unl-018-219")]);
    game.playerTwo.assignDamage([dying, survivor]);
    game.settle({ triggerOrder: "listed" });
    expect(game.card(dying).zone).toBe("trash");
    expect(game.card(survivor).zone).toBe("board");
    expect(game.playerOne.state.trash).toHaveLength(3); // Brambleback plus two milled cards.
  });
  it("duplicates its own buff trigger, allowing independent targets", () => {
    const game = setup({ board: [{ cardId: red }, { cardId: unit }] });
    const a = game.id("p1", red),
      b = game.id("p1", unit, "board");
    conquer(game, [a]);
    choose(game, [[a]]);
    choose(game, [[b]]);
    expect(game.card(a).buff).toBe(1);
    expect(game.card(b).buff).toBe(1);
    expect(game.playerOne.state.points).toBe(1);
  });
  it("duplicates battlefield conquer effects without duplicating the point", () => {
    const game = setup({ board: [{ cardId: red }] }, {}, "sfd-212-221");
    const id = game.id("p1", red);
    conquer(game, [id]);
    choose(game, [[id]]);
    choose(game, [[id]]);
    expect(game.playerOne.state.trash).toHaveLength(4);
    expect(game.playerOne.state.points).toBe(1);
  });
  it("does not duplicate a conquer effect activated by Reckoner's Arena", () => {
    const game = setup({ board: [{ cardId: red, location: "battlefield:0" }] }, {}, "ogn-286-298");
    end(game);
    end(game);
    choose(game, [[game.id("p1", red)]]);
    expect(game.state.prompt).toBeUndefined();
    expect(game.state.chain).toHaveLength(0);
    expect(game.card(game.id("p1", red)).buff).toBe(1);
  });
  it("stacks multiple Bramblebacks additively", () => {
    const game = setup({ board: [{ cardId: red }, { cardId: red }] });
    const ids = game.ids("p1", red, "board");
    conquer(game, ids);
    let choices = 0;
    while (game.state.prompt?.type === "targets") {
      choose(game, [[ids[0]]]);
      choices++;
    }
    expect(choices).toBe(6);
  });
  it("does not duplicate an enemy Sumpworks Map's score observation", () => {
    const game = setup({ board: [{ cardId: red }] }, { board: [{ cardId: map }] });
    const id = game.id("p1", red);
    conquer(game, [id]);
    choose(game, [[id]]);
    choose(game, [[id]]);
    expect(draws(game, "p2")).toBe(1);
  });
});

describe("Temporary suppression and Sprite Queen", () => {
  it("suppresses LeBlanc's own granted Temporary at her battlefield", () => {
    const fading = "ogn-180-298";
    const game = setup({
      hand: [fading],
      board: [
        { cardId: leblanc, location: "battlefield:0" },
        { cardId: sprite, location: "battlefield:0" },
      ],
    });
    cast(game, fading, [[game.id("p1", leblanc)]]);
    end(game);
    end(game);
    expect(game.card(game.id("p1", leblanc)).zone).toBe("board");
    expect(game.ids("p1", sprite, "board")).toHaveLength(1);
  });
  it("creates a new ready Sprite at Beginning while the older Sprite dies", () => {
    const game = setup({ hand: [queen] });
    cast(game, queen);
    const first = game.id("p1", sprite, "board");
    expect(game.card(first).ready).toBe(true);
    end(game);
    end(game);
    expect(game.card(first).zone).toBe("removed");
    const next = game.id("p1", sprite, "board");
    expect(next).not.toBe(first);
    expect(game.card(next)).toMatchObject({ ready: true, location: "p1:base" });
    expect(game.ids("p1", sprite, "board")).toHaveLength(1);
  });
  it("suppresses friendly Temporary at LeBlanc's battlefield without removing the keyword", () => {
    const game = setup({
      board: [
        { cardId: leblanc, location: "battlefield:0" },
        { cardId: sprite, location: "battlefield:0" },
        { cardId: sprite },
        { cardId: sprite, location: "battlefield:1" },
      ],
    });
    const ids = game.ids("p1", sprite, "board");
    end(game);
    end(game);
    expect(game.card(ids[0]).zone).toBe("board");
    expect(keyword(game.state, game.card(ids[0]), "temporary")).toBe(1);
    expect(game.card(ids[1]).zone).toBe("removed");
    expect(game.card(ids[2]).zone).toBe("removed");
  });
  it("does not suppress Temporary at base", () => {
    const game = setup({ board: [{ cardId: leblanc }, { cardId: sprite }] });
    end(game);
    end(game);
    expect(game.ids("p1", sprite, "board")).toHaveLength(0);
  });
  it("removing LeBlanc after Beginning does not retroactively trigger Temporary", () => {
    const game = setup({
      hand: [retreat],
      board: [
        { cardId: leblanc, location: "battlefield:0" },
        { cardId: sprite, location: "battlefield:0" },
      ],
    });
    end(game);
    end(game);
    const id = game.id("p1", sprite, "board");
    cast(game, retreat, [[game.id("p1", leblanc)]]);
    expect(game.card(id).zone).toBe("board");
    end(game);
    end(game);
    expect(game.card(id).zone).toBe("removed");
  });
});

describe("Fresh Beans and Sumpworks Map", () => {
  it("Fresh Beans may decline without exhausting or drawing", () => {
    const game = setup({ hand: ["ogn-241-298"], board: [{ cardId: beans }, { cardId: unit }] });
    game.playerOne.move([game.id("p1", unit, "board")], "battlefield:0");
    cast(game, "ogn-241-298");
    choose(game, [], false);
    expect(game.card(game.id("p1", beans)).ready).toBe(true);
    expect(draws(game)).toBe(0);
  });
  it("Fresh Beans does not trigger from an opponent's unit play", () => {
    const game = setup({ board: [{ cardId: beans }, { cardId: unit }] }, { hand: ["ogn-241-298"] });
    game.playerOne.move([game.id("p1", unit, "board")], "battlefield:0");
    cast(game, "ogn-241-298", [], "p2");
    expect(game.state.prompt).toBeUndefined();
    expect(draws(game)).toBe(0);
  });
  it("Fresh Beans does not trigger on a normal unit play", () => {
    const game = setup({ hand: [unit], board: [{ cardId: beans }] });
    cast(game, unit);
    expect(game.state.prompt).toBeUndefined();
    expect(draws(game)).toBe(0);
  });
  it("Fresh Beans pays exhaust before drawing for a unit played in a showdown", () => {
    const game = setup({ hand: ["ogn-241-298"], board: [{ cardId: beans }, { cardId: unit }] });
    game.playerOne.move([game.id("p1", unit, "board")], "battlefield:0");
    cast(game, "ogn-241-298");
    expect(game.state.prompt?.type).toBe("targets");
    choose(game);
    expect(game.card(game.id("p1", beans)).ready).toBe(false);
    expect(draws(game)).toBe(1);
  });
  it("Sumpworks Map draws for an opponent's hold before dying at its own Beginning", () => {
    const game = setup(
      { board: [{ cardId: map }] },
      { board: [{ cardId: unit, location: "battlefield:0" }] },
    );
    end(game);
    expect(draws(game)).toBe(1);
    expect(game.card(game.id("p1", map)).zone).toBe("board");
    end(game);
    expect(game.card(game.id("p1", map)).zone).toBe("trash");
  });
  it("Sumpworks Map does not draw for its controller's score", () => {
    const game = setup({ board: [{ cardId: map }, { cardId: unit }] });
    conquer(game, [game.id("p1", unit, "board")]);
    expect(draws(game)).toBe(0);
  });
});
