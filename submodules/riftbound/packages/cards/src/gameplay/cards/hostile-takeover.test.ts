import { testRunes, runeBoard } from "../../../../engine/src/index.ts";
import { describe, expect, it } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import {
  RiftboundTestEngine,
  applyAction,
  suggestedActions,
  projectGame,
} from "../../../../engine/src/index.ts";
import type { PlayerFixture, PlayerId } from "../../../../engine/src/index.ts";
const takeover = "sfd-202-221",
  unit = "ogn-219-298",
  small = "ogn-044-298",
  big = "ogn-088-298";
const runes = testRunes;
const resources = () => runeBoard(14);
function setup(
  p1: PlayerFixture = {},
  p2: PlayerFixture = {},
  fields = ["ogn-278-298", "ogn-280-298"],
) {
  return new RiftboundTestEngine(
    {
      p1: { ...p1, board: [...resources(), ...(p1.board ?? [])] },
      p2: { ...p2, board: [...resources(), ...(p2.board ?? [])] },
    },
    fields,
  );
}

function fund(game: RiftboundTestEngine, id: string, player: PlayerId = "p1") {
  const cost = getGameplayCard(id).cost;
  game.asPlayer(player).energy(cost.energy);
  if (cost.power) game.asPlayer(player).power(runes[cost.domains[0]], cost.power);
}
function start(
  game: RiftboundTestEngine,
  id: string,
  targets: string[][] = [],
  player: PlayerId = "p1",
) {
  if (game.state.priority !== player) game.pass();
  fund(game, id, player);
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
function close(game: RiftboundTestEngine) {
  game.settle({ triggerOrder: "listed" });
  for (let i = 0; i < 20 && game.state.showdown; i++) {
    expect(game.state.prompt).toBeUndefined();
    game.pass();
    game.settle({ triggerOrder: "listed" });
  }
  expect(game.state.showdown).toBeUndefined();
}
function basic(extra: string[] = []) {
  return setup(
    { hand: [takeover, ...extra] },
    { board: [{ cardId: unit, location: "battlefield:0", ready: false, buff: 1, damage: 1 }] },
  );
}
describe("Hostile Takeover", () => {
  it("readies the same incarnation, opens a noncombat showdown, then returns and recalls it through a delayed ability", () => {
    const game = basic(),
      target = game.id("p2", unit),
      version = game.card(target).version;
    cast(game, takeover, [[target]]);
    expect(game.card(target)).toMatchObject({
      controller: "p1",
      owner: "p2",
      version,
      ready: true,
      buff: 1,
      damage: 1,
      location: "battlefield:0",
    });
    expect(game.state.showdown).toMatchObject({ attacker: "p1", combat: false });
    expect(game.playerOne.state.points).toBe(0);
    expect(game.state.delayedTriggers).toHaveLength(1);
    close(game);
    expect(game.playerOne.state.points).toBe(1);
    game.playerOne.endTurn();
    expect(game.state.chain).toHaveLength(1);
    expect(game.card(target).controller).toBe("p1");
    game.settle({ triggerOrder: "listed" });
    expect(game.card(target)).toMatchObject({
      controller: "p2",
      owner: "p2",
      version,
      zone: "board",
      location: "p2:base",
      buff: 1,
    });
    expect(game.state.events.filter((event) => event.type === "moved")).toEqual([]);
    expect(
      game.state.events.filter((event) => event.type === "recalled" && event.card === target),
    ).toHaveLength(1);
    expect(game.playerTwo.state.points).toBe(0);
    expect(projectGame(game.state, "p1").cards.find((card) => card.id === target)?.controller).toBe(
      "p2",
    );
  });
  it("starts combat when enemy units remain at the battlefield", () => {
    const game = setup(
      { hand: [takeover] },
      {
        board: [
          { cardId: unit, location: "battlefield:0", ready: false },
          { cardId: big, location: "battlefield:0" },
        ],
      },
    );
    const target = game.id("p2", unit);
    cast(game, takeover, [[target]]);
    expect(game.state.showdown).toMatchObject({
      attacker: "p1",
      defender: "p2",
      combat: true,
      location: "battlefield:0",
    });
    expect(game.card(target).ready).toBe(true);
    expect(game.playerOne.state.points).toBe(0);
  });
  it("has normal timing from hand and cannot respond to a spell or play in a showdown", () => {
    const game = setup(
      { hand: [takeover, "ogn-058-298"], board: [{ cardId: small }] },
      { board: [{ cardId: unit, location: "battlefield:1" }] },
    );
    const target = game.id("p2", unit),
      spell = game.id("p1", takeover);
    fund(game, takeover);
    start(game, "ogn-058-298", [[game.id("p1", small)]]);
    game.playerOne.expectFailure({ type: "play", card: spell, targets: [[target]] });
    game.settle({ triggerOrder: "listed" });
    game.playerOne.move([game.id("p1", small)], "battlefield:0");
    game.playerOne.expectFailure({ type: "play", card: spell, targets: [[target]] });
  });
  it("requires an enemy battlefield unit and pays Deflect", () => {
    const game = setup(
      { hand: [takeover], board: [{ cardId: small, location: "battlefield:1" }] },
      { board: [{ cardId: "ogn-013-298", location: "battlefield:0" }, { cardId: unit }] },
    );
    fund(game, takeover);
    const target = game.id("p2", "ogn-013-298"),
      spell = game.id("p1", takeover);
    for (const card of [target, game.id("p1", small), game.id("p2", unit)])
      game.playerOne.expectFailure({ type: "play", card: spell, targets: [[card]] });
    game.playerOne.power(runes.fury);
    expect([...suggestedActions(game.state, "p1")]).toContainEqual(
      expect.objectContaining({ type: "play", card: spell, targets: [[target]] }),
    );
    game.playerOne.play(spell, { targets: [[target]] });
    game.settle({ triggerOrder: "listed" });
    expect(game.card(target).controller).toBe("p1");
  });
  it.each(["ogn-104-298", "ogs-011-024"])(
    "ignores a target that leaves its legal location in response through %s",
    (response) => {
      const game = setup(
        { hand: [takeover] },
        { hand: [response], board: [{ cardId: unit, location: "battlefield:0", ready: false }] },
      );
      const target = game.id("p2", unit);
      start(game, takeover, [[target]]);
      cast(game, response, [[target]], "p2");
      expect(game.card(target).controller).toBe("p2");
      expect(game.state.delayedTriggers ?? []).toEqual([]);
      expect(game.state.events.filter((event) => event.type === "controlChanged")).toEqual([]);
    },
  );
  it("respects Warden's ready restriction after gaining control", () => {
    const game = setup(
      { hand: [takeover] },
      {
        board: [
          { cardId: unit, location: "battlefield:0", ready: false },
          { cardId: "ogn-070-298", location: "battlefield:1" },
        ],
      },
    );
    const target = game.id("p2", unit);
    cast(game, takeover, [[target]]);
    expect(game.card(target)).toMatchObject({ controller: "p1", ready: false });
  });
  it("returns to the preceding controller rather than the owner", () => {
    const game = setup(
      { hand: [takeover] },
      { board: [{ cardId: unit, owner: "p1", location: "battlefield:0" }] },
    );
    const target = game.id("p2", unit);
    cast(game, takeover, [[target]]);
    close(game);
    game.playerOne.endTurn();
    game.settle({ triggerOrder: "listed" });
    expect(game.card(target)).toMatchObject({
      owner: "p1",
      controller: "p2",
      location: "p2:base",
    });
  });
  it("removes only its control effect when a later Possession has taken control", () => {
    const game = setup(
      { hand: [takeover] },
      { hand: ["ogn-203-298"], board: [{ cardId: unit, location: "battlefield:0" }] },
    );
    const target = game.id("p2", unit);
    cast(game, takeover, [[target]]);
    cast(game, "ogn-203-298", [[target]], "p2");
    close(game);
    expect(game.card(target)).toMatchObject({ controller: "p2", location: "p2:base" });
    game.playerOne.endTurn();
    game.settle({ triggerOrder: "listed" });
    expect(game.card(target)).toMatchObject({ controller: "p2", location: "p2:base" });
    expect(game.card(target).controlEffects).toHaveLength(1);
  });
  it("does not affect a new incarnation after the unit is banished and replayed", () => {
    const game = basic(["ogn-102-298"]),
      target = game.id("p2", unit);
    cast(game, takeover, [[target]]);
    close(game);
    cast(game, "ogn-102-298", [[target]]);
    expect(game.state.prompt?.type).toBe("finalizePlay");
    game.playerTwo.play(target);
    game.settle({ triggerOrder: "listed" });
    const version = game.card(target).version,
      eventCount = game.state.events.length;
    game.playerOne.endTurn();
    game.settle({ triggerOrder: "listed" });
    expect(game.card(target)).toMatchObject({
      controller: "p2",
      version,
      location: "p2:base",
    });
    expect(
      game.state.events
        .slice(eventCount)
        .filter((event) => event.type === "controlChanged" || event.type === "recalled"),
    ).toEqual([]);
  });
  it("tracks the unit after movement to base and recalls through Vilemaw's restriction", () => {
    const game = setup(
      { hand: [takeover] },
      { board: [{ cardId: unit, location: "battlefield:0" }] },
      ["ogn-295-298", "ogn-280-298"],
    );
    const target = game.id("p2", unit);
    cast(game, takeover, [[target]]);
    close(game);
    game.playerOne.expectFailure({ type: "move", cards: [target], destination: "p1:base" });
    game.playerOne.endTurn();
    game.settle({ triggerOrder: "listed" });
    expect(game.card(target).location).toBe("p2:base");
  });
  it("follows movement without changing readiness during the return", () => {
    const game = basic(),
      target = game.id("p2", unit);
    cast(game, takeover, [[target]]);
    close(game);
    game.playerOne.move([target], "p1:base");
    expect(game.card(target).ready).toBe(false);
    game.playerOne.endTurn();
    const original = game.state;
    const first = applyAction(JSON.parse(JSON.stringify(original)), game.state.priority, {
      type: "pass",
    });
    expect(first.ok).toBe(true);
    game.pass();
    const second = applyAction(first.ok ? first.state : original, game.state.priority, {
      type: "pass",
    });
    expect(second.ok).toBe(true);
    game.pass();
    if (second.ok)
      expect(JSON.parse(JSON.stringify(game.state))).toEqual(
        JSON.parse(JSON.stringify(second.state)),
      );
    expect(
      game.state.events.find((event) => event.type === "recalled" && event.card === target)
        ?.location,
    ).toBe("p2:base");
  });
  it("rechecks its linked incarnation when the unit leaves in response to the ending trigger", () => {
    const game = basic(["ogn-104-298"]),
      target = game.id("p2", unit);
    cast(game, takeover, [[target]]);
    close(game);
    game.playerOne.endTurn();
    cast(game, "ogn-104-298", [[target]]);
    expect(game.card(target)).toMatchObject({ zone: "hand", owner: "p2", controller: "p2" });
    expect(
      game.state.events.filter((event) => event.type === "recalled" && event.card === target),
    ).toEqual([]);
  });
  it("can react from Hidden during the Ending Phase and keeps control because that end trigger was missed", () => {
    const game = setup(
      { hand: [takeover], board: [{ cardId: small, location: "battlefield:0" }] },
      { board: [{ cardId: "ogn-160-298" }], deck: [unit, "ogn-161-298", unit] },
    );
    const spell = game.id("p1", takeover);
    game.playerOne.power(runes.mind);
    game.playerOne.hide(spell, "battlefield:0");
    game.playerOne.endTurn();
    game.settle({ triggerOrder: "listed" });
    game.playerTwo.endTurn();
    game.settle({ triggerOrder: "listed" });
    expect(game.state.prompt?.type).toBe("finalizePlay");
    const target = game.state.pendingPlays![0].card;
    game.playerTwo.play(target, { location: "battlefield:0" });
    game.settle({ triggerOrder: "listed" });
    expect(game.state.phase).toBe("end");
    game.pass();
    game.playerOne.power(runes.mind);
    game.playerOne.play(spell, { targets: [[target]] });
    game.settle({ triggerOrder: "listed" });
    expect(game.card(target).controller).toBe("p1");
    expect(game.state.delayedTriggers ?? []).toEqual([]);
    close(game);
    expect(game.state.turnPlayer).toBe("p1");
    expect(game.card(target)).toMatchObject({ controller: "p1", location: "battlefield:0" });
  });
  it.each([false, true])(
    "Repeat keeps control grants and delayed returns independent (same target: %s)",
    (same) => {
      const game = setup(
        { hand: [takeover], board: [{ cardId: "sfd-078-221" }] },
        {
          board: [
            { cardId: unit, location: "battlefield:0", ready: false },
            { cardId: small, location: "battlefield:0", ready: false },
          ],
        },
      );
      const a = game.id("p2", unit),
        b = game.id("p2", small);
      game.playerOne.power(runes.mind);
      game.playerOne.activate(game.id("p1", "sfd-078-221"), 0);
      game.settle({ triggerOrder: "listed" });
      game.playerOne.energy(10);
      game.playerOne.power(runes.mind, 4);
      game.playerOne.play(game.id("p1", takeover), { repeat: [0], targets: [[a], [same ? a : b]] });
      game.settle({ triggerOrder: "listed" });
      expect(game.state.delayedTriggers).toHaveLength(same ? 1 : 2);
      expect(game.card(a).ready).toBe(true);
      expect(game.card(b)).toMatchObject({ controller: same ? "p2" : "p1", ready: !same });
      if (same) return;
      close(game);
      game.playerOne.endTurn();
      game.settle({ triggerOrder: "listed" });
      for (const id of [a, b])
        expect(game.card(id)).toMatchObject({
          controller: "p2",
          location: "p2:base",
          controlEffects: [],
        });
    },
  );
  it("preserves a later permanent control effect when two opposing delayed returns resolve", () => {
    const game = setup(
      { hand: [takeover, "ogn-203-298"] },
      {
        hand: [takeover],
        board: [
          { cardId: unit, location: "battlefield:0" },
          { cardId: big, location: "battlefield:0" },
        ],
      },
    );
    const target = game.id("p2", unit),
      hidden = game.id("p2", takeover);
    game.playerOne.endTurn();
    game.playerTwo.power(runes.mind);
    game.playerTwo.hide(hidden, "battlefield:0");
    game.playerTwo.endTurn();
    cast(game, takeover, [[target]]);
    game.pass();
    game.playerTwo.play(hidden, { targets: [[target]] });
    game.settle({ triggerOrder: "listed" });
    expect(game.card(target).controller).toBe("p2");
    cast(game, "ogn-203-298", [[target]]);
    close(game);
    expect(game.card(target).controlEffects).toHaveLength(3);
    game.playerOne.endTurn();
    game.settle({ triggerOrder: "listed" });
    expect(game.card(target)).toMatchObject({
      owner: "p2",
      controller: "p1",
      location: "p1:base",
    });
    expect(game.card(target).controlEffects).toHaveLength(1);
  });
  it("leaves attached Equipment under its own controller while carrying it through recall", () => {
    const game = setup(
      { board: [{ cardId: unit, location: "battlefield:0" }, { cardId: "sfd-095-221" }] },
      { hand: [takeover] },
    );
    const target = game.id("p1", unit),
      gear = game.id("p1", "sfd-095-221");
    game.playerOne.power(runes.body);
    game.playerOne.activate(gear, 0, { targets: [[target]] });
    game.settle({ triggerOrder: "listed" });
    game.playerOne.endTurn();
    cast(game, takeover, [[target]], "p2");
    close(game);
    expect(game.card(gear)).toMatchObject({
      controller: "p1",
      attachedTo: { id: target },
      location: "battlefield:0",
    });
    game.playerTwo.move([target], "p2:base");
    expect(game.card(gear)).toMatchObject({
      controller: "p1",
      attachedTo: { id: target },
      location: "p2:base",
    });
    game.playerTwo.endTurn();
    game.settle({ triggerOrder: "listed" });
    expect(game.card(gear)).toMatchObject({
      controller: "p1",
      attachedTo: { id: target },
      location: "p1:base",
    });
  });
});
