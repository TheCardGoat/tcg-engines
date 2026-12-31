import { describe, expect, it } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import { RiftboundTestEngine, applyAction, suggestedActions } from "./index.ts";
import type { Location, PlayerId, PlayerFixture } from "./index.ts";

const moonfall = "unl-198-219",
  assault = "unl-202-219",
  faefolk = "unl-112-219",
  unit = "ogn-219-298",
  big = "ogn-088-298",
  retreat = "ogn-104-298",
  flash = "ogs-011-024";
const runes = {
  fury: "ogn-007-298",
  calm: "ogn-042-298",
  mind: "ogn-089-298",
  body: "ogn-126-298",
  chaos: "ogn-166-298",
  order: "ogn-214-298",
};
function setup(p1: PlayerFixture, p2: PlayerFixture = {}) {
  const resources = () =>
    Object.values(runes).flatMap((cardId) => Array.from({ length: 8 }, () => ({ cardId })));
  return new RiftboundTestEngine(
    {
      p1: { ...p1, board: [...resources(), ...(p1.board ?? [])] },
      p2: { ...p2, board: [...resources(), ...(p2.board ?? [])] },
    },
    ["ogn-278-298", "ogn-297-298"],
  );
}

function fund(game: RiftboundTestEngine, id: string, player: PlayerId = "p1") {
  if (game.state.priority !== player) game.pass();
  const cost = getGameplayCard(id).cost;
  game.asPlayer(player).energy(cost.energy);
  if (cost.power) game.asPlayer(player).power(runes[cost.domains[0]], cost.power);
}
function start(
  game: RiftboundTestEngine,
  id: string,
  targets: string[][],
  player: PlayerId = "p1",
  destinations?: Location[],
) {
  fund(game, id, player);
  game.asPlayer(player).play(game.id(player, id, "hand"), { targets, destinations });
}
function cast(
  game: RiftboundTestEngine,
  id: string,
  targets: string[][],
  player: PlayerId = "p1",
  destinations?: Location[],
) {
  start(game, id, targets, player, destinations);
  game.settle({ triggerOrder: "listed" });
}
function move(game: RiftboundTestEngine, id: string, destination: Location = "battlefield:0") {
  game.playerOne.move([id], destination);
  game.settle({ triggerOrder: "listed" });
}
function strength(game: RiftboundTestEngine, id: string) {
  return game.might(id);
}

describe("Moonfall", () => {
  it("keeps the battlefield legal while another friendly unit remains", () => {
    const game = setup(
      {
        hand: [moonfall, retreat],
        board: [
          { cardId: unit, location: "battlefield:0" },
          { cardId: unit, location: "battlefield:0" },
        ],
      },
      { board: [{ cardId: big }] },
    );
    const [leaving, remaining] = game.ids("p1", unit, "board"),
      enemy = game.id("p2", big, "board");
    start(game, moonfall, [["battlefield:0"], [enemy]]);
    cast(game, retreat, [[leaving]]);
    expect(game.card(remaining).location).toBe("battlefield:0");
    expect(game.card(enemy).location).toBe("battlefield:0");
    expect(strength(game, enemy)).toBe(6);
  });
  it("Repeat remaps both battlefield movement and area weakening", () => {
    const portal = "sfd-078-221";
    const game = setup(
      {
        hand: [moonfall],
        board: [
          { cardId: portal },
          { cardId: unit, location: "battlefield:0" },
          { cardId: unit, location: "battlefield:1" },
        ],
      },
      { board: [{ cardId: big }, { cardId: big }] },
    );
    const [first, second] = game.ids("p2", big, "board");
    game.playerOne.power(runes.mind);
    game.playerOne.activate(game.id("p1", portal, "board"), 0);
    game.settle({ triggerOrder: "listed" });
    game.playerOne.energy(6);
    game.playerOne.power(runes.mind, 2);
    game.playerOne.play(game.id("p1", moonfall, "hand"), {
      repeat: [0],
      targets: [["battlefield:0"], [first], ["battlefield:1"], [second]],
    });
    game.settle({ triggerOrder: "listed" });
    expect(game.card(first).location).toBe("battlefield:0");
    expect(game.card(second).location).toBe("battlefield:1");
    expect(strength(game, first)).toBe(6);
    expect(strength(game, second)).toBe(6);
  });
  it("moves the optional enemy before weakening all enemies at the chosen occupied battlefield", () => {
    const game = setup(
      { hand: [moonfall], board: [{ cardId: unit }] },
      {
        board: [
          { cardId: big, location: "battlefield:0" },
          { cardId: unit },
          { cardId: unit, location: "battlefield:1" },
        ],
      },
    );
    const friendly = game.id("p1", unit, "board"),
      resident = game.id("p2", big, "board"),
      [incoming, elsewhere] = game.ids("p2", unit, "board");
    move(game, friendly);
    cast(game, moonfall, [["battlefield:0"], [incoming]]);
    expect(game.card(incoming).location).toBe("battlefield:0");
    expect(strength(game, incoming)).toBe(2);
    expect(strength(game, resident)).toBe(6);
    expect(strength(game, elsewhere)).toBe(4);
    expect(strength(game, friendly)).toBe(4);
  });
  it("can omit movement and still weaken untargetable enemies there", () => {
    const untargetable = "sfd-105-221";
    const game = setup(
      { hand: [moonfall], board: [{ cardId: unit }] },
      { board: [{ cardId: untargetable, location: "battlefield:0" }] },
    );
    move(game, game.id("p1", unit, "board"));
    const enemy = game.id("p2", untargetable, "board"),
      before = strength(game, enemy);
    fund(game, moonfall);
    game.playerOne.expectFailure({
      type: "play",
      card: game.id("p1", moonfall, "hand"),
      targets: [["battlefield:0"], [enemy]],
    });
    game.playerOne.play(game.id("p1", moonfall, "hand"), { targets: [["battlefield:0"], []] });
    game.settle({ triggerOrder: "listed" });
    expect(strength(game, enemy)).toBe(before - 2);
  });
  it("rejects empty or enemy-only battlefields, friendly movement targets, and multiple units", () => {
    const game = setup(
      { hand: [moonfall], board: [{ cardId: unit, location: "battlefield:0" }] },
      { board: [{ cardId: unit, location: "battlefield:1" }, { cardId: unit }] },
    );
    fund(game, moonfall);
    const card = game.id("p1", moonfall, "hand"),
      enemies = game.ids("p2", unit, "board");
    for (const targets of [
      [["battlefield:1"], []],
      [["p1:base"], []],
      [["battlefield:0"], [game.id("p1", unit, "board")]],
      [["battlefield:0"], enemies],
    ])
      game.playerOne.expectFailure({ type: "play", card, targets });
    const empty = setup({ hand: [moonfall], board: [{ cardId: unit }] });
    fund(empty, moonfall);
    empty.playerOne.expectFailure({
      type: "play",
      card: empty.id("p1", moonfall, "hand"),
      targets: [["battlefield:0"], []],
    });
  });
  it("does neither instruction if the last friendly unit leaves the chosen battlefield in response", () => {
    const game = setup(
      { hand: [moonfall, retreat], board: [{ cardId: unit }] },
      { board: [{ cardId: big, location: "battlefield:0" }, { cardId: unit }] },
    );
    const friendly = game.id("p1", unit, "board"),
      incoming = game.id("p2", unit, "board"),
      resident = game.id("p2", big, "board");
    move(game, friendly);
    start(game, moonfall, [["battlefield:0"], [incoming]]);
    cast(game, retreat, [[friendly]]);
    expect(game.card(incoming).location).toBe("p2:base");
    expect(strength(game, resident)).toBe(8);
  });
  it("still weakens the battlefield when the chosen enemy leaves the board", () => {
    const game = setup(
      { hand: [moonfall], board: [{ cardId: unit }] },
      { hand: [retreat], board: [{ cardId: big, location: "battlefield:0" }, { cardId: unit }] },
    );
    move(game, game.id("p1", unit, "board"));
    const incoming = game.id("p2", unit, "board");
    start(game, moonfall, [["battlefield:0"], [incoming]]);
    cast(game, retreat, [[incoming]], "p2");
    expect(game.card(incoming).zone).toBe("hand");
    expect(strength(game, game.id("p2", big, "board"))).toBe(6);
  });
  it("does not require battlefield control and preserves legal suggestions and JSON continuation", () => {
    const game = setup(
      { hand: [moonfall], board: [{ cardId: unit }] },
      { board: [{ cardId: big, location: "battlefield:0" }] },
    );
    move(game, game.id("p1", unit, "board"));
    expect(game.state.battlefields[0].controller).toBe("p2");
    fund(game, moonfall);
    const action = {
      type: "play" as const,
      card: game.id("p1", moonfall, "hand"),
      targets: [["battlefield:0"], []],
    };
    expect([...suggestedActions(game.state, "p1")]).toContainEqual(expect.objectContaining(action));
    expect(
      game.playerOne.hasSuggestedAction(
        (a) =>
          a.type === "play" && a.card === action.card && a.targets?.[0]?.includes("battlefield:1"),
      ),
    ).toBe(false);
    expect(applyAction(JSON.parse(JSON.stringify(game.state)), "p1", action).ok).toBe(true);
    game.act("p1", action);
    game.settle({ triggerOrder: "listed" });
  });
});

describe("Irresistible Faefolk", () => {
  it("optionally draws an enemy from base to the movement destination", () => {
    const game = setup({ board: [{ cardId: faefolk }] }, { board: [{ cardId: unit }] });
    const source = game.id("p1", faefolk, "board"),
      enemy = game.id("p2", unit, "board");
    move(game, source);
    expect(game.state.prompt?.type).toBe("targets");
    game.playerOne.chooseTargets([[enemy]], { payCost: true });
    game.settle({ triggerOrder: "listed" });
    expect(game.card(enemy)).toMatchObject({
      location: "battlefield:0",
      ready: true,
      movesThisTurn: 1,
    });
    expect(game.state.showdown).toMatchObject({
      location: "battlefield:0",
      attacker: "p1",
      defender: "p2",
      combat: true,
    });
  });
  it("can decline its trigger", () => {
    const game = setup({ board: [{ cardId: faefolk }] }, { board: [{ cardId: unit }] });
    move(game, game.id("p1", faefolk, "board"));
    game.playerOne.chooseTargets([], { payCost: false });
    game.settle({ triggerOrder: "listed" });
    expect(game.card(game.id("p2", unit, "board")).location).toBe("p2:base");
  });
  it("does not trigger on a move to base", () => {
    const game = setup(
      { board: [{ cardId: faefolk, location: "battlefield:0" }] },
      { board: [{ cardId: unit }] },
    );
    move(game, game.id("p1", faefolk, "board"), "p1:base");
    expect(game.state.prompt).toBeUndefined();
    expect(game.state.chain).toHaveLength(0);
  });
  it.each([retreat, flash])(
    "retains the original battlefield if the source responds with %s",
    (response) => {
      const game = setup(
        { hand: [response], board: [{ cardId: faefolk }] },
        { board: [{ cardId: unit }] },
      );
      const source = game.id("p1", faefolk, "board"),
        enemy = game.id("p2", unit, "board");
      move(game, source);
      game.playerOne.chooseTargets([[enemy]], { payCost: true });
      cast(game, response, [[source]]);
      expect(game.card(enemy).location).toBe("battlefield:0");
      expect(game.card(source).zone).toBe(response === retreat ? "hand" : "board");
    },
  );
  it("revalidates the board incarnation and rejects friendly targets", () => {
    const game = setup(
      { board: [{ cardId: faefolk }, { cardId: unit }] },
      { hand: [retreat], board: [{ cardId: unit }] },
    );
    const enemy = game.id("p2", unit, "board");
    move(game, game.id("p1", faefolk, "board"));
    game.playerOne.expectFailure({
      type: "chooseTargets",
      targets: [[game.id("p1", unit, "board")]],
      payCost: true,
    });
    game.playerOne.chooseTargets([[enemy]], { payCost: true });
    cast(game, retreat, [[enemy]], "p2");
    expect(game.card(enemy).zone).toBe("hand");
  });
  it("allows a unit already there without creating another movement event", () => {
    const game = setup(
      { board: [{ cardId: faefolk }] },
      { board: [{ cardId: unit, location: "battlefield:0" }] },
    );
    const enemy = game.id("p2", unit, "board");
    move(game, game.id("p1", faefolk, "board"));
    game.playerOne.chooseTargets([[enemy]], { payCost: true });
    game.settle({ triggerOrder: "listed" });
    expect(game.state.events.filter((e) => e.type === "moved" && e.card === enemy)).toHaveLength(0);
  });
});

describe("Void Assault", () => {
  it("Repeat keeps the two movement destination pairs independent", () => {
    const portal = "sfd-078-221";
    const game = setup(
      { hand: [assault], board: [{ cardId: portal }, { cardId: unit }] },
      { board: [{ cardId: unit }] },
    );
    const friendly = game.id("p1", unit, "board"),
      enemy = game.id("p2", unit, "board");
    game.playerOne.power(runes.body);
    game.playerOne.activate(game.id("p1", portal, "board"), 0);
    game.settle({ triggerOrder: "listed" });
    game.playerOne.energy(4);
    game.playerOne.power(runes.body, 2);
    game.playerOne.play(game.id("p1", assault, "hand"), {
      repeat: [0],
      targets: [[friendly], [enemy], [friendly], [enemy]],
      destinations: ["battlefield:0", "battlefield:0", "battlefield:1", "battlefield:1"],
    });
    game.settle({ triggerOrder: "listed" });
    expect(game.card(friendly).location).toBe("battlefield:1");
    expect(game.card(enemy).location).toBe("battlefield:1");
    expect(game.state.events.filter((e) => e.type === "moved").map((e) => e.card)).toEqual([
      friendly,
      enemy,
      friendly,
      enemy,
    ]);
  });
  it("has normal timing and cannot be played during an active chain", () => {
    const game = setup(
      { hand: [assault, "ogn-058-298"], board: [{ cardId: unit }] },
      { board: [{ cardId: unit }] },
    );
    const friendly = game.id("p1", unit, "board"),
      enemy = game.id("p2", unit, "board");
    start(game, "ogn-058-298", [[friendly]]);
    fund(game, assault);
    game.playerOne.expectFailure({
      type: "play",
      card: game.id("p1", assault, "hand"),
      targets: [[friendly], [enemy]],
      destinations: ["battlefield:0", "battlefield:0"],
    });
  });
  it("queues the friendly unit's movement trigger only after completing the enemy move", () => {
    const game = setup(
      { hand: [assault], board: [{ cardId: faefolk }] },
      { board: [{ cardId: unit }] },
    );
    const friendly = game.id("p1", faefolk, "board"),
      enemy = game.id("p2", unit, "board");
    cast(game, assault, [[friendly], [enemy]], "p1", ["battlefield:0", "battlefield:0"]);
    expect(game.state.prompt?.type).toBe("targets");
    expect(game.card(enemy).location).toBe("battlefield:0");
    game.playerOne.chooseTargets([], { payCost: false });
    game.settle({ triggerOrder: "listed" });
    expect(game.state.showdown).toMatchObject({ attacker: "p1", defender: "p2", combat: true });
  });
  it("moves the friendly unit first and makes its controller the attacker at an empty battlefield", () => {
    const game = setup(
      { hand: [assault], board: [{ cardId: unit }] },
      { board: [{ cardId: unit }] },
    );
    const friendly = game.id("p1", unit, "board"),
      enemy = game.id("p2", unit, "board");
    cast(game, assault, [[friendly], [enemy]], "p1", ["battlefield:0", "battlefield:0"]);
    expect(game.state.events.filter((e) => e.type === "moved").map((e) => e.card)).toEqual([
      friendly,
      enemy,
    ]);
    expect(game.state.showdown).toMatchObject({
      location: "battlefield:0",
      attacker: "p1",
      defender: "p2",
      combat: true,
    });
  });
  it("chooses separate destinations and can move enemies to their own base", () => {
    const game = setup(
      { hand: [assault], board: [{ cardId: unit }] },
      { board: [{ cardId: unit, location: "battlefield:1" }] },
    );
    const friendly = game.id("p1", unit, "board"),
      enemy = game.id("p2", unit, "board");
    cast(game, assault, [[friendly], [enemy]], "p1", ["battlefield:0", "p2:base"]);
    expect(game.card(friendly).location).toBe("battlefield:0");
    expect(game.card(enemy).location).toBe("p2:base");
  });
  it("requires both targets and two legal destinations at finalization", () => {
    const game = setup(
      { hand: [assault], board: [{ cardId: unit }] },
      { board: [{ cardId: unit }] },
    );
    fund(game, assault);
    const friendly = game.id("p1", unit, "board"),
      enemy = game.id("p2", unit, "board"),
      card = game.id("p1", assault, "hand");
    for (const targets of [
      [[friendly], []],
      [[], [enemy]],
      [[enemy], [friendly]],
    ])
      game.playerOne.expectFailure({
        type: "play",
        card,
        targets,
        destinations: ["battlefield:0", "battlefield:0"],
      });
    for (const destinations of [
      ["battlefield:0"],
      ["p1:base", "battlefield:0"],
      ["battlefield:0", "p1:base"],
    ] as Location[][])
      game.playerOne.expectFailure({
        type: "play",
        card,
        targets: [[friendly], [enemy]],
        destinations,
      });
  });
  it("still moves the enemy if the friendly target leaves in response", () => {
    const game = setup(
      { hand: [assault, retreat], board: [{ cardId: unit }] },
      { board: [{ cardId: unit }] },
    );
    const friendly = game.id("p1", unit, "board"),
      enemy = game.id("p2", unit, "board");
    start(game, assault, [[friendly], [enemy]], "p1", ["battlefield:0", "battlefield:0"]);
    cast(game, retreat, [[friendly]]);
    expect(game.card(friendly).zone).toBe("hand");
    expect(game.card(enemy).location).toBe("battlefield:0");
    expect(game.state.battlefields[0].contested).toBe("p2");
  });
  it("replays both destination choices after JSON serialization and suggests the ordered move", () => {
    const game = setup(
      { hand: [assault], board: [{ cardId: unit }] },
      { board: [{ cardId: unit }] },
    );
    fund(game, assault);
    const action = {
      type: "play" as const,
      card: game.id("p1", assault, "hand"),
      targets: [[game.id("p1", unit, "board")], [game.id("p2", unit, "board")]],
      destinations: ["battlefield:0", "battlefield:0"] as Location[],
    };
    expect([...suggestedActions(game.state, "p1")]).toContainEqual(expect.objectContaining(action));
    const resumed = applyAction(JSON.parse(JSON.stringify(game.state)), "p1", action);
    game.act("p1", action);
    expect(JSON.parse(JSON.stringify(resumed.state))).toEqual(
      JSON.parse(JSON.stringify(game.state)),
    );
    game.settle({ triggerOrder: "listed" });
  });
});
