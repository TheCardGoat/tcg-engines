import { describe, expect, it } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import type { Domain } from "@tcg/riftbound-types";
import {
  RiftboundTestEngine,
  applyAction,
  suggestedActions,
} from "../../../../engine/src/index.ts";
import type { PlayerId } from "../../../../engine/src/index.ts";
const fields = ["ogn-280-298", "ogn-297-298"];
const runeIds: Record<Domain, string> = {
  fury: "ogn-007-298",
  calm: "ogn-042-298",
  mind: "ogn-089-298",
  body: "ogn-126-298",
  chaos: "ogn-166-298",
  order: "ogn-214-298",
};
const resources = () =>
  Object.values(runeIds).flatMap((cardId) => Array.from({ length: 12 }, () => ({ cardId })));
function fund(game: RiftboundTestEngine, id: string, player: PlayerId = "p1") {
  const cost = getGameplayCard(id).cost;
  game.asPlayer(player).energy(cost.energy);
  if (cost.power) game.asPlayer(player).power(runeIds[cost.domains[0]], cost.power);
}
function play(
  game: RiftboundTestEngine,
  id: string,
  targets: string[][] = [],
  player: PlayerId = "p1",
) {
  fund(game, id, player);
  game.asPlayer(player).play(game.id(player, id, "hand"), { targets });
}

const zenith = "ogn-262-298";
function basic(extra: string[] = []) {
  return new RiftboundTestEngine(
    {
      p1: {
        hand: [zenith, ...extra],
        board: [...resources(), { cardId: "ogn-219-298", ready: false, damage: 1, buff: 1 }],
      },
      p2: {
        hand: ["ogs-011-024", "ogn-104-298", "ogn-064-298"],
        board: [...resources(), { cardId: "ogn-049-298", location: "battlefield:0" }],
      },
    },
    fields,
  );
}
function cast(game: RiftboundTestEngine) {
  const friend = game.id("p1", "ogn-219-298", "board"),
    enemy = game.id("p2", "ogn-049-298");
  play(game, zenith, [[enemy], [friend]]);
  return { friend, enemy };
}
describe("Zenith Blade optional movement", () => {
  it("targets both units first, stuns, then chooses whether to move without another response window", () => {
    const game = basic(["ogs-011-024"]),
      { friend, enemy } = cast(game),
      version = game.card(friend).version;
    expect(game.card(enemy).stunned).toBe(false);
    expect(game.state.chain[0].targets.map((g) => g.map((t) => t.id))).toEqual([[enemy], [friend]]);
    game.settle({ triggerOrder: "listed" });
    expect(game.state.prompt).toMatchObject({ type: "choice", player: "p1" });
    expect(game.card(enemy).stunned).toBe(true);
    expect(game.card(friend).location).toBe("p1:base");
    const before = game.state;
    game.playerOne.expectFailure({ type: "pass" });
    game.playerOne.expectFailure({
      type: "play",
      card: game.id("p1", "ogs-011-024", "hand"),
      targets: [[friend]],
    });
    game.playerOne.expectFailure({ type: "chooseOption", option: 2 });
    game.playerTwo.expectFailure({ type: "chooseOption", option: 0 });
    expect(game.state).toEqual(before);
    game.playerOne.chooseOption(0);
    expect(game.card(friend)).toMatchObject({
      location: "battlefield:0",
      ready: false,
      damage: 1,
      buff: 1,
      version,
      movesThisTurn: 1,
    });
    expect(game.state.showdown).toMatchObject({
      location: "battlefield:0",
      combat: true,
      attacker: "p1",
    });
  });
  it("declining movement leaves the enemy stunned", () => {
    const game = basic(),
      { friend, enemy } = cast(game);
    game.settle({ triggerOrder: "listed" });
    game.playerOne.chooseOption(1);
    expect(game.card(enemy).stunned).toBe(true);
    expect(game.card(friend).location).toBe("p1:base");
    expect(game.state.events.some((e) => e.type === "moved")).toBe(false);
    expect(game.card(game.id("p1", zenith, "trash")).zone).toBe("trash");
  });
  it("requires a friendly target even if the player intends to decline movement", () => {
    const game = basic();
    fund(game, zenith);
    const id = game.id("p1", zenith, "hand"),
      friend = game.id("p1", "ogn-219-298", "board"),
      enemy = game.id("p2", "ogn-049-298");
    for (const targets of [[[enemy]], [[enemy], []], [[friend], [friend]], [[enemy], [enemy]]])
      game.playerOne.expectFailure({ type: "play", card: id, targets });
    const empty = new RiftboundTestEngine(
      {
        p1: { hand: [zenith], board: resources() },
        p2: { board: [{ cardId: "ogn-049-298", location: "battlefield:0" }] },
      },
      fields,
    );
    fund(empty, zenith);
    empty.playerOne.expectFailure({
      type: "play",
      card: empty.id("p1", zenith, "hand"),
      targets: [[empty.id("p2", "ogn-049-298")], []],
    });
  });
  it.each(["ogs-011-024", "ogn-104-298"])(
    "enemy departure via %s invalidates the stun and movement destination",
    (response) => {
      const game = basic(),
        { friend, enemy } = cast(game);
      game.pass();
      play(game, response, [[enemy]], "p2");
      game.settle({ triggerOrder: "listed" });
      game.playerOne.chooseOption(0);
      expect(game.card(enemy).stunned).toBe(false);
      expect(game.card(friend).location).toBe("p1:base");
      expect(game.card(friend).movesThisTurn).toBe(0);
    },
  );
  it("still stuns when the friendly target returns to hand", () => {
    const game = basic(["ogn-104-298"]),
      { friend, enemy } = cast(game);
    play(game, "ogn-104-298", [[friend]]);
    game.settle({ triggerOrder: "listed" });
    game.playerOne.chooseOption(0);
    expect(game.card(enemy).stunned).toBe(true);
    expect(game.card(friend).zone).toBe("hand");
  });
  it("uses the enemy's new battlefield after a Hidden Tideturner exchange", () => {
    const game = new RiftboundTestEngine(
      {
        p1: { hand: [zenith], board: [...resources(), { cardId: "ogn-219-298" }] },
        p2: {
          hand: ["ogn-199-298"],
          board: [
            ...resources(),
            { cardId: "ogn-049-298", location: "battlefield:0" },
            { cardId: "ogn-219-298", location: "battlefield:1" },
          ],
        },
      },
      fields,
    );
    game.playerOne.endTurn();
    game.settle({ triggerOrder: "listed" });
    const tide = game.id("p2", "ogn-199-298", "hand");
    game.playerTwo.power(runeIds.chaos, 1);
    game.playerTwo.hide(tide, "battlefield:1");
    game.playerTwo.endTurn();
    game.settle({ triggerOrder: "listed" });
    const { friend, enemy } = cast(game);
    game.pass();
    game.playerTwo.play(tide);
    game.playerTwo.chooseTargets([[enemy]]);
    game.settle({ triggerOrder: "listed" });
    expect(game.card(enemy)).toMatchObject({ location: "battlefield:1", stunned: true });
    game.playerOne.chooseOption(0);
    expect(game.card(friend).location).toBe("battlefield:1");
  });
  it("defers stun triggers until after the optional movement and full spell execution", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: [zenith],
          board: [
            ...resources(),
            { cardId: "ogn-059-298", ready: false },
            { cardId: "ogn-219-298" },
          ],
        },
        p2: { board: [{ cardId: "ogn-049-298", location: "battlefield:0" }] },
      },
      fields,
    );
    const watcher = game.id("p1", "ogn-059-298"),
      { friend } = cast(game);
    game.settle({ triggerOrder: "listed" });
    expect(game.card(watcher).ready).toBe(false);
    expect(game.state.triggers).toHaveLength(1);
    game.playerOne.chooseOption(0);
    expect(game.card(friend).location).toBe("battlefield:0");
    expect(game.card(watcher).ready).toBe(false);
    game.settle({ triggerOrder: "listed" });
    expect(game.card(watcher).ready).toBe(true);
  });
  it("can be played in a showdown but not as a Reaction", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: [zenith, "ogn-083-298"],
          board: [...resources(), { cardId: "ogn-219-298" }, { cardId: "ogn-044-298" }],
        },
        p2: { board: [{ cardId: "ogn-049-298", location: "battlefield:0" }] },
      },
      fields,
    );
    play(game, "ogn-083-298");
    fund(game, zenith);
    const friend = game.id("p1", "ogn-219-298", "board"),
      enemy = game.id("p2", "ogn-049-298");
    const action = {
      type: "play" as const,
      card: game.id("p1", zenith, "hand"),
      targets: [[enemy], [friend]],
    };
    game.playerOne.expectFailure(action);
    game.settle({ triggerOrder: "listed" });
    game.playerOne.move([game.id("p1", "ogn-044-298")], "battlefield:0");
    game.act("p1", action);
    game.settle({ triggerOrder: "listed" });
    game.playerOne.chooseOption(0);
    expect(game.card(friend).location).toBe("battlefield:0");
    expect(game.card(enemy).stunned).toBe(true);
  });
  it("pays enemy Deflect at finalization even when the move is declined", () => {
    const game = new RiftboundTestEngine(
      {
        p1: { hand: [zenith], board: [...resources(), { cardId: "ogn-219-298" }] },
        p2: { board: [{ cardId: "ogn-013-298", location: "battlefield:0" }] },
      },
      fields,
    );
    fund(game, zenith);
    const action = {
      type: "play" as const,
      card: game.id("p1", zenith, "hand"),
      targets: [[game.id("p2", "ogn-013-298")], [game.id("p1", "ogn-219-298", "board")]],
    };
    game.playerOne.expectFailure(action);
    game.playerOne.power(runeIds.fury, 1);
    game.act("p1", action);
    game.settle({ triggerOrder: "listed" });
    game.playerOne.chooseOption(1);
    expect(game.playerOne.state.power.fury).toBe(0);
    expect(game.card(game.id("p2", "ogn-013-298")).stunned).toBe(true);
  });
  it("a countered Zenith Blade neither stuns nor offers movement", () => {
    const game = basic(),
      { friend, enemy } = cast(game),
      spell = game.id("p1", zenith, "chain");
    game.pass();
    play(game, "ogn-064-298", [[spell]], "p2");
    game.settle({ triggerOrder: "listed" });
    expect(game.state.prompt).toBeUndefined();
    expect(game.card(enemy).stunned).toBe(false);
    expect(game.card(friend).location).toBe("p1:base");
  });
  it("preserves the selected targets and optional decision through serialization", () => {
    const game = basic(),
      { friend } = cast(game);
    game.settle({ triggerOrder: "listed" });
    const snapshot = JSON.parse(JSON.stringify(game.state));
    for (const action of [
      { type: "chooseOption" as const, option: 0 },
      { type: "chooseOption" as const, option: 1 },
    ])
      expect([...suggestedActions(game.state, "p1")]).toContainEqual(action);
    const action = { type: "chooseOption" as const, option: 0 };
    game.act("p1", action);
    expect(JSON.parse(JSON.stringify(applyAction(snapshot, "p1", action)))).toEqual(
      JSON.parse(JSON.stringify({ ok: true, state: game.state })),
    );
    expect(game.card(friend).location).toBe("battlefield:0");
  });
});
