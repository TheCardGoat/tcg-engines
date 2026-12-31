import { testRunes, runeBoard } from "../../../../engine/src/index.ts";
import { describe, expect, it } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import {
  RiftboundTestEngine,
  applyAction,
  suggestedActions,
} from "../../../../engine/src/index.ts";
import type { PlayerFixture, PlayerId, Location } from "../../../../engine/src/index.ts";
const resurrection = "unl-142-219",
  loyalty = "unl-168-219",
  sacrifice = "ogn-015-298",
  small = "ogn-044-298",
  legion = "unl-025-219",
  pet = "unl-137-219",
  big = "ogn-088-298",
  highPower = "ogn-188-298";
const runes = testRunes;
const resources = () => runeBoard(8);
function setup(p1: PlayerFixture, p2: PlayerFixture = {}) {
  return new RiftboundTestEngine(
    {
      p1: { ...p1, board: [...resources(), ...(p1.board ?? [])] },
      p2: { ...p2, board: [...resources(), ...(p2.board ?? [])] },
    },
    ["ogn-278-298", "ogn-297-298"],
  );
}

function start(
  game: RiftboundTestEngine,
  id: string,
  targets: string[][] = [],
  player: PlayerId = "p1",
) {
  if (game.state.priority !== player) game.pass();
  const cost = getGameplayCard(id).cost;
  game.asPlayer(player).energy(cost.energy);
  if (cost.power) game.asPlayer(player).power(runes[cost.domains[0]], cost.power);
  game.asPlayer(player).play(game.id(player, id, "hand"), { targets });
}
function cast(
  game: RiftboundTestEngine,
  id: string,
  targets: string[][] = [],
  player: PlayerId = "p1",
) {
  start(game, id, targets, player);
  game.settle({ triggerOrder: "listed" });
}

function fund(game: RiftboundTestEngine, energy = 2, power = 1) {
  game.playerOne.energy(energy);
  game.playerOne.power(runes.chaos, power);
}
function play(game: RiftboundTestEngine, killed: string, target: string, repeat = false) {
  game.act("p1", {
    type: "play",
    card: game.id("p1", resurrection, "hand"),
    costs: [[killed]],
    targets: [[target]],
    ...(repeat ? { repeat: [0] } : {}),
  });
}
function revive(
  game: RiftboundTestEngine,
  card: string,
  player: PlayerId = "p1",
  location?: Location,
) {
  expect(game.state.prompt?.type).toBe("finalizePlay");
  game.asPlayer(player).play(card, { location });
  game.settle({ triggerOrder: "listed" });
}

describe("Heedless Resurrection", () => {
  it.each([sacrifice, legion, pet])(
    "compares both printed costs and ignores the revived %s's base cost",
    (cardId) => {
      const game = setup({ hand: [resurrection], board: [{ cardId: sacrifice }], trash: [cardId] });
      const killed = game.id("p1", sacrifice, "board"),
        target = game.id("p1", cardId, "trash");
      fund(game);
      play(game, killed, target);
      expect(game.card(killed).zone).toBe("trash");
      expect(game.card(target).zone).toBe("trash");
      game.settle({ triggerOrder: "listed" });
      revive(game, target);
      expect(game.card(target)).toMatchObject({
        zone: "board",
        location: "p1:base",
        ready: false,
      });
      expect(game.playerOne.state.energy).toBe(0);
    },
  );
  it("requires each cost component independently and rejects invalid target zones and kinds", () => {
    const game = setup(
      {
        hand: [resurrection, small],
        board: [{ cardId: sacrifice }],
        trash: [big, highPower, "ogn-032-298"],
      },
      { trash: [small] },
    );
    fund(game);
    const killed = game.id("p1", sacrifice, "board"),
      spell = game.id("p1", resurrection, "hand");
    const invalid = [
      killed,
      game.id("p1", small, "hand"),
      game.id("p2", small, "trash"),
      ...game.playerOne.state.trash,
    ];
    for (const target of invalid)
      game.playerOne.expectFailure({
        type: "play",
        card: spell,
        costs: [[killed]],
        targets: [[target]],
      });
    expect(game.card(killed).zone).toBe("board");
    expect(game.playerOne.state.energy).toBe(2);
  });
  it("does not trade excess Energy for a missing printed Power", () => {
    const game = setup({ hand: [resurrection], board: [{ cardId: legion }], trash: [pet] });
    fund(game);
    game.playerOne.expectFailure({
      type: "play",
      card: game.id("p1", resurrection),
      costs: [[game.id("p1", legion, "board")]],
      targets: [[game.id("p1", pet, "trash")]],
    });
  });
  it("requires exactly one friendly board unit as the additional cost", () => {
    const game = setup(
      {
        hand: [resurrection, sacrifice],
        board: [{ cardId: sacrifice }, { cardId: "ogn-032-298" }],
        trash: [small],
      },
      { board: [{ cardId: sacrifice }] },
    );
    fund(game);
    const board = game.id("p1", sacrifice, "board"),
      target = game.id("p1", small, "trash");
    for (const costs of [
      [],
      [[]],
      [[game.id("p2", sacrifice, "board")]],
      [[game.id("p1", sacrifice, "hand")]],
      [[target]],
      [[game.id("p1", "ogn-032-298", "board")]],
      [[board, board]],
    ])
      game.playerOne.expectFailure({
        type: "play",
        card: game.id("p1", resurrection),
        costs,
        targets: [[target]],
      });
    expect(game.card(board).zone).toBe("board");
  });
  it("uses printed Energy even if the sacrificed unit was played at a discount", () => {
    const hopeful = "ogn-012-298";
    const game = setup({ hand: [small, hopeful, resurrection], trash: [hopeful] });
    cast(game, small);
    game.playerOne.energy(2);
    game.playerOne.play(game.id("p1", hopeful, "hand"));
    fund(game);
    const target = game.id("p1", hopeful, "trash");
    play(game, game.id("p1", hopeful, "board"), target);
    game.settle({ triggerOrder: "listed" });
    revive(game, target);
    expect(game.card(target).zone).toBe("board");
  });
  it("does not resurrect the sacrificed unit when there was no trash target before payment", () => {
    const game = setup({ hand: [resurrection], board: [{ cardId: sacrifice }] });
    const card = game.id("p1", sacrifice, "board");
    fund(game);
    game.playerOne.expectFailure({
      type: "play",
      card: game.id("p1", resurrection),
      costs: [[card]],
      targets: [[card]],
    });
    expect([...suggestedActions(game.state, "p1")]).not.toContainEqual(
      expect.objectContaining({ type: "play", card: game.id("p1", resurrection) }),
    );
  });
  it("can resolve as a Reaction during the opponent's turn", () => {
    const discipline = "ogn-058-298";
    const game = setup(
      { hand: [resurrection], board: [{ cardId: sacrifice }], trash: [small] },
      { hand: [discipline], board: [{ cardId: sacrifice }] },
    );
    game.playerOne.endTurn();
    game.settle({ triggerOrder: "listed" });
    start(game, discipline, [[game.id("p2", sacrifice, "board")]], "p2");
    game.pass();
    fund(game);
    const target = game.id("p1", small, "trash");
    play(game, game.id("p1", sacrifice, "board"), target);
    game.settle({ triggerOrder: "listed" });
    revive(game, target);
    expect(game.state.turnPlayer).toBe("p2");
  });
  it("does not refund the sacrifice when the spell is countered", () => {
    const wall = "ogn-064-298";
    const game = setup(
      { hand: [resurrection], board: [{ cardId: sacrifice }], trash: [small] },
      { hand: [wall] },
    );
    fund(game);
    const killed = game.id("p1", sacrifice, "board"),
      target = game.id("p1", small, "trash");
    play(game, killed, target);
    cast(game, wall, [[game.id("p1", resurrection)]], "p2");
    expect(game.card(killed).zone).toBe("trash");
    expect(game.card(target).zone).toBe("trash");
    expect(game.state.prompt).toBeUndefined();
  });
  it("retains the chosen payment's cost when Hourglass replaces its death", () => {
    const hourglass = "ogn-077-298";
    const game = setup({
      hand: [resurrection],
      board: [{ cardId: sacrifice, location: "battlefield:0" }, { cardId: hourglass }],
      trash: [pet],
    });
    fund(game);
    const killed = game.id("p1", sacrifice, "board"),
      target = game.id("p1", pet, "trash");
    play(game, killed, target);
    expect(game.card(killed)).toMatchObject({
      zone: "board",
      location: "p1:base",
      ready: false,
    });
    expect(game.card(game.id("p1", hourglass)).zone).toBe("trash");
    game.settle({ triggerOrder: "listed" });
    revive(game, target);
  });
  it("revalidates the chosen trash incarnation when another Resurrection plays it first", () => {
    const game = setup({
      hand: [resurrection, resurrection],
      board: [{ cardId: sacrifice }, { cardId: sacrifice }],
      trash: [small],
    });
    const [first, second] = game.ids("p1", sacrifice, "board"),
      target = game.id("p1", small, "trash");
    fund(game);
    play(game, first, target);
    fund(game);
    play(game, second, target);
    game.settle({ triggerOrder: "listed" });
    revive(game, target);
    expect(game.state.prompt).toBeUndefined();
    expect(game.state.chain).toHaveLength(0);
    expect(game.card(target).zone).toBe("board");
  });
  it("retains the paid cost cap across control changes and remade choices", () => {
    const reversal = "ogn-080-298";
    const game = setup(
      { hand: [resurrection], board: [{ cardId: sacrifice }], trash: [small] },
      { hand: [reversal], trash: [pet, highPower, big] },
    );
    fund(game);
    play(game, game.id("p1", sacrifice, "board"), game.id("p1", small, "trash"));
    cast(game, reversal, [[game.id("p1", resurrection)]], "p2");
    expect(game.state.prompt?.type).toBe("spellChoices");
    for (const cardId of [highPower, big])
      game.playerTwo.expectFailure({
        type: "remakeChoices",
        targets: [[game.id("p2", cardId, "trash")]],
      });
    const target = game.id("p2", pet, "trash");
    game.playerTwo.remakeChoices([[target]]);
    game.settle({ triggerOrder: "listed" });
    revive(game, target, "p2");
    expect(game.card(target)).toMatchObject({ controller: "p2", location: "p2:base" });
  });
  it("pays the additional sacrifice once for Repeat and preserves cost limits in serialized suggestions", () => {
    const portal = "sfd-078-221";
    const game = setup({
      hand: [resurrection],
      board: [{ cardId: sacrifice }, { cardId: portal }],
      trash: [small, legion, highPower],
    });
    game.playerOne.power(runes.chaos);
    game.playerOne.activate(game.id("p1", portal, "board"), 0);
    game.settle({ triggerOrder: "listed" });
    fund(game, 4, 2);
    const first = game.id("p1", small, "trash"),
      second = game.id("p1", legion, "trash"),
      killed = game.id("p1", sacrifice, "board");
    const action = {
      type: "play" as const,
      card: game.id("p1", resurrection),
      costs: [[killed]],
      targets: [[first], [second]],
      repeat: [0],
    };
    expect([...suggestedActions(game.state, "p1")]).toContainEqual(expect.objectContaining(action));
    expect(applyAction(JSON.parse(JSON.stringify(game.state)), "p1", action).ok).toBe(true);
    game.playerOne.expectFailure({
      ...action,
      targets: [[first], [game.id("p1", highPower, "trash")]],
    });
    game.act("p1", action);
    game.settle({ triggerOrder: "listed" });
    revive(game, first);
    revive(game, second);
    expect(game.playerOne.state.energy).toBe(0);
  });
  it("keeps payment limits in the Repeat template when remaking choices", () => {
    const portal = "sfd-078-221",
      reversal = "ogn-080-298";
    const game = setup(
      { hand: [resurrection], board: [{ cardId: sacrifice }, { cardId: portal }], trash: [small] },
      { hand: [reversal], trash: [pet, legion, highPower] },
    );
    game.playerOne.power(runes.chaos);
    game.playerOne.activate(game.id("p1", portal, "board"), 0);
    game.settle({ triggerOrder: "listed" });
    fund(game, 4, 2);
    const original = game.id("p1", small, "trash");
    game.playerOne.play(game.id("p1", resurrection), {
      targets: [[original], [original]],
      costs: [[game.id("p1", sacrifice, "board")]],
      repeat: [0],
    });
    cast(game, reversal, [[game.id("p1", resurrection)]], "p2");
    const first = game.id("p2", pet, "trash"),
      second = game.id("p2", legion, "trash");
    game.playerTwo.expectFailure({
      type: "remakeChoices",
      targets: [[first], [game.id("p2", highPower, "trash")]],
    });
    game.playerTwo.remakeChoices([[first], [second]]);
    game.settle({ triggerOrder: "listed" });
    revive(game, first, "p2");
    revive(game, second, "p2");
    expect(game.card(first).zone).toBe("board");
    expect(game.card(second).zone).toBe("board");
  });
  it("still charges an optional Accelerate cost on the revived unit", () => {
    const game = setup({
      hand: [resurrection],
      board: [{ cardId: sacrifice }, { cardId: "sfd-029-221" }],
      trash: [pet],
    });
    fund(game);
    const target = game.id("p1", pet, "trash");
    play(game, game.id("p1", sacrifice, "board"), target);
    game.settle({ triggerOrder: "listed" });
    game.playerOne.expectFailure({ type: "play", card: target, accelerate: true });
    game.playerOne.energy(1);
    game.playerOne.power(runes.chaos);
    game.playerOne.play(target, { accelerate: true });
    game.settle({ triggerOrder: "listed" });
    expect(game.card(target).ready).toBe(true);
  });
});

describe.each([resurrection, loyalty])("%s play locations", (spell) => {
  it("allows a controlled battlefield but rejects the opponent's battlefield", () => {
    const game = setup(
      {
        hand: [spell],
        board: [{ cardId: sacrifice }, { cardId: legion, location: "battlefield:0" }],
        trash: [small],
      },
      { board: [{ cardId: legion, location: "battlefield:1" }] },
    );
    const target = game.id("p1", small, "trash");
    if (spell === resurrection) {
      fund(game);
      play(game, game.id("p1", sacrifice, "board"), target);
      game.settle({ triggerOrder: "listed" });
    } else cast(game, spell, [[target]]);
    game.playerOne.expectFailure({ type: "play", card: target, location: "battlefield:1" });
    revive(game, target, "p1", "battlefield:0");
    expect(game.card(target)).toMatchObject({
      zone: "board",
      location: "battlefield:0",
      ready: false,
    });
  });
});
