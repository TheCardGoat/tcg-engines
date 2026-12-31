import { describe, expect, it } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import {
  RiftboundTestEngine,
  applyAction,
  testRunes,
  runeBoard,
} from "../../../../engine/src/index.ts";
import type { PlayerFixture, PlayerId } from "../../../../engine/src/index.ts";
const axe = "unl-019-219",
  unit = "ogn-219-298",
  big = "ogn-088-298",
  retreat = "ogn-104-298";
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
  game.settle({ triggerOrder: "listed", showdown: true });
}

function equip(game: RiftboundTestEngine, gear: string, host: string, player: PlayerId = "p1") {
  game.asPlayer(player).energy(1);
  game.asPlayer(player).power(runes.fury);
  game.asPlayer(player).activate(gear, 0, { targets: [[host]] });
  game.settle({ triggerOrder: "listed", showdown: true });
}
function end(game: RiftboundTestEngine, player: PlayerId = game.state.turnPlayer) {
  game.asPlayer(player).endTurn();
  game.settle({ triggerOrder: "listed", showdown: true });
}
function move(game: RiftboundTestEngine, host: string) {
  game.playerOne.move([host], "battlefield:0");
  game.settle({ triggerOrder: "listed", showdown: true });
}
function fixture(extra: PlayerFixture = {}) {
  return setup({ ...extra, board: [{ cardId: axe }, { cardId: unit }, ...(extra.board ?? [])] });
}

describe("Blighted Battleaxe", () => {
  it("adds four Might, then detaches before dealing four damage to a non-conquering host", () => {
    const game = fixture(),
      gear = game.id("p1", axe, "board"),
      host = game.id("p1", unit, "board");
    equip(game, gear, host);
    expect(game.might(host)).toBe(8);
    end(game);
    expect(game.card(host).zone).toBe("trash");
    expect(game.card(gear)).toMatchObject({ zone: "board", location: "p1:base" });
    expect(game.card(gear).attachedTo).toBeUndefined();
    expect(game.state.events).toContainEqual(
      expect.objectContaining({ type: "damage", card: host, amount: 4 }),
    );
  });
  it("requires both Equip resources including Fury Power", () => {
    const game = fixture(),
      gear = game.id("p1", axe, "board"),
      host = game.id("p1", unit, "board");
    const action = { type: "activate" as const, card: gear, ability: 0, targets: [[host]] };
    game.playerOne.energy(1);
    game.playerOne.power(runes.calm);
    game.playerOne.expectFailure(action);
    game.playerOne.power(runes.fury);
    game.act("p1", action);
    game.settle({ triggerOrder: "listed", showdown: true });
    expect(game.card(gear).attachedTo?.id).toBe(host);
  });
  it.each([false, true])(
    "recognizes the host's conquer whether Equipment was attached first: %s",
    (attachedFirst) => {
      const game = fixture(),
        gear = game.id("p1", axe, "board"),
        host = game.id("p1", unit, "board");
      if (attachedFirst) equip(game, gear, host);
      move(game, host);
      if (!attachedFirst) equip(game, gear, host);
      end(game);
      expect(game.card(host).zone).toBe("board");
      expect(game.card(gear).attachedTo?.id).toBe(host);
      expect(game.state.events.filter((e) => e.type === "damage" && e.card === host)).toHaveLength(
        0,
      );
    },
  );
  it("records every friendly unit present at a group conquer", () => {
    const game = fixture({ board: [{ cardId: unit }] });
    const hosts = game.ids("p1", unit, "board"),
      gear = game.id("p1", axe, "board");
    game.playerOne.move(hosts, "battlefield:0");
    game.settle({ triggerOrder: "listed", showdown: true });
    equip(game, gear, hosts[1]);
    end(game);
    expect(game.card(gear).attachedTo?.id).toBe(hosts[1]);
  });
  it("does not give a later arrival credit for another unit's conquer", () => {
    const game = fixture({ board: [{ cardId: big }] }),
      gear = game.id("p1", axe, "board"),
      host = game.id("p1", unit, "board");
    move(game, game.id("p1", big, "board"));
    equip(game, gear, host);
    move(game, host);
    end(game);
    expect(game.card(host).zone).toBe("trash");
    expect(game.card(game.id("p1", big, "board")).zone).toBe("board");
  });
  it("does not treat holding on a later turn as conquering", () => {
    const game = fixture(),
      gear = game.id("p1", axe, "board"),
      host = game.id("p1", unit, "board");
    equip(game, gear, host);
    move(game, host);
    end(game);
    end(game);
    end(game);
    expect(game.card(host).zone).toBe("trash");
    expect(game.card(gear).attachedTo).toBeUndefined();
  });
  it("clears conquest history when the unit leaves the board and is replayed", () => {
    const game = fixture({ hand: [retreat] }),
      gear = game.id("p1", axe, "board"),
      host = game.id("p1", unit, "board");
    move(game, host);
    cast(game, retreat, [[host]]);
    cast(game, unit);
    equip(game, gear, host);
    end(game);
    expect(game.card(host).zone).toBe("trash");
  });
  it("does not trigger while unattached", () => {
    const game = fixture(),
      host = game.id("p1", unit, "board");
    end(game);
    expect(game.card(host).zone).toBe("board");
    expect(game.state.events.filter((e) => e.type === "damage")).toHaveLength(0);
  });
  it("damages its surviving host only once and leaves other Equipment attached", () => {
    const sword = "unl-039-219";
    const game = fixture({ board: [{ cardId: sword }] }),
      gear = game.id("p1", axe, "board"),
      host = game.id("p1", unit, "board"),
      other = game.id("p1", sword, "board");
    equip(game, gear, host);
    game.playerOne.power(runes.calm);
    game.playerOne.activate(other, 0, { targets: [[host]] });
    game.settle({ triggerOrder: "listed", showdown: true });
    end(game);
    expect(game.card(host).zone).toBe("board");
    expect(game.card(gear).attachedTo).toBeUndefined();
    expect(game.card(other).attachedTo?.id).toBe(host);
    expect(game.state.events.filter((e) => e.type === "damage" && e.card === host)).toHaveLength(1);
  });
  it("retains each granting Equipment identity when two axes trigger together", () => {
    const game = setup({ board: [{ cardId: axe }, { cardId: axe }, { cardId: big }] }),
      host = game.id("p1", big, "board"),
      gears = game.ids("p1", axe, "board");
    for (const gear of gears) equip(game, gear, host);
    end(game);
    for (const gear of gears) expect(game.card(gear).attachedTo).toBeUndefined();
    expect(game.state.events.filter((e) => e.type === "damage" && e.card === host)).toHaveLength(2);
    expect(game.card(host).zone).toBe("trash");
  });
  it("does not damage a host that returns to hand in response to its end trigger", () => {
    const game = fixture({ hand: [retreat] }),
      gear = game.id("p1", axe, "board"),
      host = game.id("p1", unit, "board");
    equip(game, gear, host);
    game.playerOne.endTurn();
    cast(game, retreat, [[host]]);
    expect(game.card(host).zone).toBe("hand");
    expect(game.card(gear).attachedTo).toBeUndefined();
    expect(game.state.events.filter((e) => e.type === "damage" && e.card === host)).toHaveLength(0);
  });
  it("still detaches when a Reaction prevents the self-damage", () => {
    const counter = "sfd-194-221";
    const game = fixture({ hand: [counter] }),
      gear = game.id("p1", axe, "board"),
      host = game.id("p1", unit, "board");
    equip(game, gear, host);
    game.playerOne.endTurn();
    cast(game, counter, [[host]]);
    expect(game.card(host).zone).toBe("board");
    expect(game.card(gear).attachedTo).toBeUndefined();
  });
  it("uses the host's controller's turn after control changes, regardless of the gear's controller", () => {
    const possession = "ogn-203-298";
    const game = setup({ board: [{ cardId: axe }, { cardId: unit }] }, { hand: [possession] });
    const gear = game.id("p1", axe, "board"),
      host = game.id("p1", unit, "board");
    equip(game, gear, host);
    move(game, host);
    end(game);
    expect(game.card(gear).attachedTo?.id).toBe(host);
    cast(game, possession, [[host]], "p2");
    expect(game.card(host).controller).toBe("p2");
    expect(game.card(gear).controller).toBe("p1");
    end(game);
    expect(game.card(host).zone).toBe("trash");
    expect(game.card(gear)).toMatchObject({ zone: "board", location: "p1:base" });
  });
  it("continues a pending penalty after serialization", () => {
    const game = fixture(),
      gear = game.id("p1", axe, "board"),
      host = game.id("p1", unit, "board");
    equip(game, gear, host);
    game.playerOne.endTurn();
    let restored = JSON.parse(JSON.stringify(game.state));
    for (let i = 0; i < 8 && restored.chain.length; i++) {
      const result = applyAction(restored, restored.priority, { type: "pass" });
      expect(result.ok).toBe(true);
      if (!result.ok) throw new Error("Failed continuation");
      restored = result.state;
    }
    expect(restored.cards[host].zone).toBe("trash");
    expect(restored.cards[gear].attachedTo).toBeUndefined();
  });
});
