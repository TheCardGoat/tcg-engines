import { testRunes as runes, runeBoard } from "./test-fixtures.ts";
import { describe, expect, it } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import {
  RiftboundTestEngine,
  activatedAbilities,
  attachments,
  applyAction,
  projectGame,
} from "./index.ts";
import type { PlayerId } from "./index.ts";
const fields = ["ogn-280-298", "ogn-297-298"];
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
  game.resolveChain();
}
function equip(game: RiftboundTestEngine, gear: string, unit: string, costs?: string[][]) {
  const card = getGameplayCard(game.card(gear).cardId);
  game.playerOne.power(runes[card.behavior!.activated![0].cost!.domains[0]]);
  game.playerOne.activate(gear, 0, { targets: [[unit]], costs });
  game.resolveChain();
}
function strength(game: RiftboundTestEngine, unit: string) {
  return game.might(unit);
}
function basic(extraHand: string[] = [], location: "p1:base" | "battlefield:0" = "p1:base") {
  const game = new RiftboundTestEngine(
    {
      p1: {
        hand: extraHand,
        board: [...runeBoard(12), { cardId: "sfd-095-221" }, { cardId: "ogn-219-298", location }],
      },
    },
    fields,
  );
  return { game, gear: game.id("p1", "sfd-095-221"), unit: game.id("p1", "ogn-219-298", "board") };
}

describe("equipment attachments and Equip (Core 435–436, 716–725, 818–819)", () => {
  it.each(["sfd-095-221", "sfd-161-221", "sfd-022-221", "sfd-056-221"])(
    "%s equips with its printed Power cost and Might Bonus",
    (cardId) => {
      const game = new RiftboundTestEngine(
        { p1: { board: [...runeBoard(12), { cardId }, { cardId: "ogn-219-298" }] } },
        fields,
      );
      const gear = game.id("p1", cardId),
        unit = game.id("p1", "ogn-219-298", "board");
      const version = game.card(gear).version;
      expect(strength(game, unit)).toBe(4);
      equip(game, gear, unit);
      expect(strength(game, unit)).toBe(4 + getGameplayCard(cardId).mightBonus!);
      expect(game.card(gear)).toMatchObject({
        zone: "board",
        ready: true,
        version,
        attachedTo: { id: unit, version: game.card(unit).version },
      });
      expect(activatedAbilities(game.state, game.card(gear))).toEqual([]);
      expect(game.state.events).toContainEqual(
        expect.objectContaining({ type: "equipped", player: "p1", card: unit, source: gear }),
      );
    },
  );

  it("stacks multiple attached Might Bonuses and leaves the unit's buff independent", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          board: [
            ...runeBoard(12),
            { cardId: "sfd-095-221" },
            { cardId: "sfd-161-221" },
            { cardId: "ogn-219-298", buff: 1 },
          ],
        },
      },
      fields,
    );
    const unit = game.id("p1", "ogn-219-298", "board");
    equip(game, game.id("p1", "sfd-095-221"), unit);
    equip(game, game.id("p1", "sfd-161-221"), unit);
    expect(strength(game, unit)).toBe(10);
    expect(attachments(game.state, game.card(unit))).toHaveLength(2);
    expect(game.card(unit).buff).toBe(1);
  });

  it("rejects unpaid, wrong-domain and enemy-target Equip atomically", () => {
    const game = new RiftboundTestEngine(
      {
        p1: { board: [...runeBoard(12), { cardId: "sfd-095-221" }, { cardId: "ogn-219-298" }] },
        p2: { board: [{ cardId: "ogn-219-298" }] },
      },
      fields,
    );
    const gear = game.id("p1", "sfd-095-221"),
      unit = game.id("p1", "ogn-219-298", "board"),
      enemy = game.id("p2", "ogn-219-298", "board");
    const action = { type: "activate" as const, card: gear, ability: 0, targets: [[unit]] };
    expect(game.attempt("p1", action)).toMatchObject({ ok: false, state: game.state });
    game.playerOne.power(runes.calm);
    expect(game.attempt("p1", action)).toMatchObject({ ok: false, state: game.state });
    game.playerOne.power(runes.body);
    expect(game.attempt("p1", { ...action, targets: [[enemy]] })).toMatchObject({
      ok: false,
      state: game.state,
    });
    game.act("p1", action);
    game.resolveChain();
    expect(strength(game, unit)).toBe(6);
  });

  it("attached gear cannot activate Equip again or move on its own", () => {
    const { game, gear, unit } = basic();
    equip(game, gear, unit);
    game.playerOne.expectFailure({ type: "activate", card: gear, ability: 0, targets: [[unit]] });
    game.playerOne.expectFailure({ type: "move", cards: [gear], destination: "battlefield:0" });
    expect(
      game.playerOne.hasSuggestedAction(
        (action) => action.type === "activate" && action.card === gear,
      ),
    ).toBe(false);
  });

  it("exhausted equipment attaches without readying, exhausting or buffing its unit", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          board: [
            ...runeBoard(12),
            { cardId: "sfd-095-221", ready: false },
            { cardId: "ogn-219-298", ready: false, damage: 1 },
          ],
        },
      },
      fields,
    );
    const gear = game.id("p1", "sfd-095-221"),
      unit = game.id("p1", "ogn-219-298", "board");
    equip(game, gear, unit);
    expect(game.card(gear).ready).toBe(false);
    expect(game.card(unit)).toMatchObject({ ready: false, damage: 1, buff: 0 });
  });

  it("attachments follow standard moves and surviving combat recalls without Move events or exhaustion", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["ogn-050-298"],
          board: [...runeBoard(12), { cardId: "sfd-095-221" }, { cardId: "ogn-219-298" }],
        },
        p2: { board: [{ cardId: "ogn-088-298", location: "battlefield:0" }] },
      },
      fields,
    );
    const gear = game.id("p1", "sfd-095-221"),
      unit = game.id("p1", "ogn-219-298", "board");
    equip(game, gear, unit);
    game.playerOne.move([unit], "battlefield:0");
    expect(game.card(gear)).toMatchObject({ location: "battlefield:0", ready: true });
    expect(game.state.events.some((e) => e.type === "moved" && e.card === gear)).toBe(false);
    const enemy = game.id("p2", "ogn-088-298");
    play(game, "ogn-050-298", [[enemy]]);
    game.pass();
    game.pass();
    game.playerOne.assignDamage([enemy]);
    game.playerTwo.assignDamage([unit]);
    expect(game.card(unit)).toMatchObject({ zone: "board", location: "p1:base" });
    expect(game.card(gear)).toMatchObject({
      location: "p1:base",
      ready: true,
      attachedTo: { id: unit },
    });
  });

  it("returning a top-most unit detaches gear at its old location and cleanup recalls it", () => {
    const { game, gear, unit } = basic(["ogn-104-298"], "battlefield:0");
    equip(game, gear, unit);
    const version = game.card(gear).version;
    play(game, "ogn-104-298", [[unit]]);
    expect(game.card(unit).zone).toBe("hand");
    expect(game.card(gear)).toMatchObject({
      zone: "board",
      location: "p1:base",
      version,
      ready: true,
    });
    expect(game.card(gear).attachedTo).toBeUndefined();
    expect(game.state.events).toContainEqual(
      expect.objectContaining({
        type: "detached",
        card: gear,
        source: unit,
        location: "battlefield:0",
      }),
    );
    expect(activatedAbilities(game.state, game.card(gear))).toHaveLength(1);
  });

  it("a killed unit leaves its equipment on the board and available to equip again", () => {
    const { game, gear, unit } = basic(["ogn-229-298"]);
    equip(game, gear, unit);
    play(game, "ogn-229-298", [[unit]]);
    expect(game.card(unit).zone).toBe("trash");
    expect(game.card(gear)).toMatchObject({ zone: "board", location: "p1:base" });
    expect(game.card(gear).attachedTo).toBeUndefined();
  });

  it("destroying attached gear removes its bonus and can make its unit's existing damage lethal", () => {
    // The unit survives four damage while equipped, then loses the +2 bonus.
    const enemyGame = new RiftboundTestEngine(
      {
        p1: {
          hand: ["ogn-224-298", "ogn-024-298"],
          board: [
            ...runeBoard(12),
            { cardId: "sfd-095-221" },
            { cardId: "ogn-219-298", location: "battlefield:0" },
          ],
        },
      },
      fields,
    );
    const victim = enemyGame.id("p1", "ogn-219-298", "board"),
      sword = enemyGame.id("p1", "sfd-095-221");
    equip(enemyGame, sword, victim);
    play(enemyGame, "ogn-024-298", [[victim]]);
    expect(enemyGame.card(victim)).toMatchObject({ zone: "board", damage: 4 });
    play(enemyGame, "ogn-224-298", [[sword]]);
    expect(enemyGame.card(victim).zone).toBe("trash");
    expect(enemyGame.card(sword).zone).toBe("trash");
    expect(enemyGame.card(sword).attachedTo).toBeUndefined();
  });

  it("an attachment target returned in reaction is not replaced by its new incarnation", () => {
    const { game, gear, unit } = basic(["ogn-104-298"]);
    game.playerOne.power(runes.body);
    game.playerOne.activate(gear, 0, { targets: [[unit]] });
    play(game, "ogn-104-298", [[unit]]);
    expect(game.card(gear).attachedTo).toBeUndefined();
    expect(game.card(unit).zone).toBe("hand");
    expect(game.playerOne.state.power.body ?? 0).toBe(0);
  });

  it("Quick-Draw attaches through a targetable play trigger without paying Equip again", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["sfd-022-221"],
          board: [...runeBoard(12), { cardId: "ogn-219-298", location: "battlefield:0" }],
        },
      },
      fields,
    );
    const gear = game.id("p1", "sfd-022-221"),
      unit = game.id("p1", "ogn-219-298", "board");
    play(game, "sfd-022-221");
    expect(game.state.prompt?.type).toBe("targets");
    expect(game.card(gear).attachedTo).toBeUndefined();
    game.playerOne.chooseTargets([[unit]]);
    expect(game.card(gear).attachedTo).toBeUndefined();
    game.resolveChain();
    expect(game.card(gear)).toMatchObject({
      location: "battlefield:0",
      attachedTo: { id: unit },
    });
    expect(game.state.events.some((event) => event.type === "equipped")).toBe(false);
    expect(strength(game, unit)).toBe(6);
  });

  it("Quick-Draw can be played on an opponent's turn in response to a spell", () => {
    const game = new RiftboundTestEngine(
      {
        p1: { hand: ["ogn-093-298"], board: [...runeBoard(12), { cardId: "ogn-219-298" }] },
        p2: { hand: ["sfd-022-221"], board: [...runeBoard(12), { cardId: "ogn-219-298" }] },
      },
      fields,
    );
    const first = game.id("p1", "ogn-219-298", "board"),
      second = game.id("p2", "ogn-219-298", "board");
    fund(game, "ogn-093-298");
    game.playerOne.play(game.id("p1", "ogn-093-298"), { targets: [[first]] });
    game.pass();
    play(game, "sfd-022-221", [], "p2");
    expect(game.state.prompt).toMatchObject({ type: "targets", player: "p2" });
    game.playerTwo.chooseTargets([[second]]);
    game.resolveChain();
    expect(strength(game, second)).toBe(6);
    expect(strength(game, first)).toBe(1);
  });

  it("Quick-Draw with no friendly unit stays unattached and can be equipped later", () => {
    const game = new RiftboundTestEngine(
      { p1: { hand: ["sfd-022-221"], board: runeBoard(12) } },
      fields,
    );
    play(game, "sfd-022-221");
    expect(game.state.prompt).toBeUndefined();
    expect(game.card(game.id("p1", "sfd-022-221"))).toMatchObject({
      zone: "board",
      location: "p1:base",
    });
  });

  it("Blade of the Ruined King pays its unit sacrifice before the attachment resolves", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          board: [
            ...runeBoard(12),
            { cardId: "sfd-178-221" },
            { cardId: "ogn-219-298" },
            { cardId: "ogn-044-298" },
          ],
        },
      },
      fields,
    );
    const gear = game.id("p1", "sfd-178-221"),
      unit = game.id("p1", "ogn-219-298", "board"),
      sacrifice = game.id("p1", "ogn-044-298");
    game.playerOne.power(runes.order);
    const action = { type: "activate" as const, card: gear, ability: 0, targets: [[unit]] };
    game.playerOne.expectFailure(action);
    game.act("p1", { ...action, costs: [[sacrifice]] });
    expect(game.card(sacrifice).zone).toBe("trash");
    expect(strength(game, unit)).toBe(4);
    game.resolveChain();
    expect(strength(game, unit)).toBe(8);
  });

  it("sacrificing the intended recipient pays the cost but leaves the equipment unattached", () => {
    const game = new RiftboundTestEngine(
      { p1: { board: [...runeBoard(12), { cardId: "sfd-178-221" }, { cardId: "ogn-219-298" }] } },
      fields,
    );
    const gear = game.id("p1", "sfd-178-221"),
      unit = game.id("p1", "ogn-219-298", "board");
    equip(game, gear, unit, [[unit]]);
    expect(game.card(unit).zone).toBe("trash");
    expect(game.card(gear).attachedTo).toBeUndefined();
  });

  it("a new controller recalls a stolen unit carrying equipment still controlled by its original player", () => {
    const game = new RiftboundTestEngine(
      {
        p1: { hand: ["ogn-203-298"], board: runeBoard(12) },
        p2: {
          board: [
            ...runeBoard(12),
            { cardId: "sfd-095-221" },
            { cardId: "ogn-219-298", location: "battlefield:0" },
          ],
        },
      },
      fields,
    );
    game.playerOne.endTurn();
    game.resolveChain();
    const gear = game.id("p2", "sfd-095-221"),
      unit = game.id("p2", "ogn-219-298", "board");
    game.playerTwo.power(runes.body);
    game.playerTwo.activate(gear, 0, { targets: [[unit]] });
    game.resolveChain();
    game.playerTwo.endTurn();
    game.resolveChain();
    play(game, "ogn-203-298", [[unit]]);
    expect(game.card(unit)).toMatchObject({
      controller: "p1",
      owner: "p2",
      location: "p1:base",
    });
    expect(game.card(gear)).toMatchObject({
      controller: "p2",
      owner: "p2",
      location: "p1:base",
      attachedTo: { id: unit },
    });
    expect(strength(game, unit)).toBe(6);
  });

  it("attachment choices survive JSON continuation and expose the public link", () => {
    const { game, gear, unit } = basic();
    game.playerOne.power(runes.body);
    const action = game.playerOne.findSuggestedAction(
      (a) => a.type === "activate" && a.card === gear && a.targets?.[0]?.[0] === unit,
    )!;
    expect(action).toBeDefined();
    const snapshot = JSON.parse(JSON.stringify(game.state));
    const resumed = applyAction(snapshot, "p1", action);
    game.act("p1", action);
    expect(JSON.parse(JSON.stringify(resumed.state))).toEqual(
      JSON.parse(JSON.stringify(game.state)),
    );
    game.resolveChain();
    expect(
      projectGame(game.state, "p2").cards.find((card) => card.id === gear)?.attachedTo?.id,
    ).toBe(unit);
  });
});
