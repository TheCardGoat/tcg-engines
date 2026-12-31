import { testRunes as runeIds, runeBoard } from "./test-fixtures.ts";
import { describe, expect, it } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import { RiftboundTestEngine, suggestedActions } from "./index.ts";
import type { PlayerId } from "./index.ts";
const fields = ["ogn-280-298", "ogn-294-298"];
function fund(game: RiftboundTestEngine, cardId: string, player: PlayerId = "p1") {
  const cost = getGameplayCard(cardId).cost;
  game.asPlayer(player).energy(cost.energy);
  if (cost.power) game.asPlayer(player).power(runeIds[cost.domains[0]], cost.power);
}

describe("effect-driven movement", () => {
  it("chooses Charm's destination up front and preserves the moved enemy's controller and readiness", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["ogn-043-298"],
          board: [...runeBoard(12), { cardId: "ogn-219-298", location: "battlefield:0" }],
        },
        p2: { board: [{ cardId: "ogn-049-298", ready: false }] },
      },
      fields,
    );
    const card = game.id("p1", "ogn-043-298"),
      enemy = game.id("p2", "ogn-049-298");
    fund(game, "ogn-043-298");
    const action = { type: "play" as const, card, targets: [[enemy]] };
    game.playerOne.expectFailure(action);
    game.playerOne.expectFailure({ ...action, destinations: ["p1:base"] });
    game.act("p1", { ...action, destinations: ["battlefield:0"] });
    expect(game.card(enemy).location).toBe("p2:base");
    expect(game.state.showdown).toBeUndefined();
    game.resolveChain();
    expect(game.card(enemy)).toMatchObject({
      location: "battlefield:0",
      controller: "p2",
      ready: false,
    });
    expect(game.state.showdown).toMatchObject({ attacker: "p2", defender: "p1", combat: true });
    expect(game.state.priority).toBe("p2");
  });

  it("Ride the Wind moves an exhausted unit between battlefields without Ganking, then readies it", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["ogn-173-298"],
          board: [
            ...runeBoard(12),
            { cardId: "ogn-219-298", ready: false, location: "battlefield:0" },
          ],
        },
        p2: { board: [{ cardId: "ogn-049-298", location: "battlefield:1" }] },
      },
      fields,
    );
    const card = game.id("p1", "ogn-173-298"),
      unit = game.id("p1", "ogn-219-298", "board");
    fund(game, "ogn-173-298");
    game.playerOne.play(card, { targets: [[unit]], destinations: ["battlefield:1"] });
    game.resolveChain();
    expect(game.card(unit)).toMatchObject({ location: "battlefield:1", ready: true });
    expect(game.state.showdown).toMatchObject({ location: "battlefield:1", attacker: "p1" });
    expect(game.state.battlefields[0].controller).toBeUndefined();
  });

  it("allows Ride the Wind to choose base from Vilemaw's Lair, negates the move, and still readies", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["ogn-173-298"],
          board: [
            ...runeBoard(12),
            { cardId: "ogn-219-298", ready: false, location: "battlefield:0" },
          ],
        },
      },
      ["ogn-295-298", "ogn-280-298"],
    );
    fund(game, "ogn-173-298");
    const card = game.id("p1", "ogn-173-298"),
      unit = game.id("p1", "ogn-219-298", "board");
    const version = game.card(unit).version;
    const action = {
      type: "play" as const,
      card,
      targets: [[unit]],
      destinations: ["p1:base" as const],
    };
    expect([...suggestedActions(game.state, "p1")]).toContainEqual(expect.objectContaining(action));
    game.act("p1", action);
    expect(game.playerOne.state.energy).toBe(0);
    expect(game.card(unit).ready).toBe(false);
    game.resolveChain();
    expect(game.card(card).zone).toBe("trash");
    expect(game.card(unit)).toMatchObject({
      location: "battlefield:0",
      ready: true,
      version,
    });
    expect(game.card(unit).movesThisTurn ?? 0).toBe(0);
    expect(game.state.events.filter((e) => e.type === "moved" || e.type === "recalled")).toEqual(
      [],
    );
  });

  it("Traveling Merchant's movement trigger resolves before an empty battlefield showdown", () => {
    const game = new RiftboundTestEngine(
      { p1: { hand: ["ogn-049-298"], board: [{ cardId: "ogn-185-298" }] } },
      fields,
    );
    const merchant = game.id("p1", "ogn-185-298"),
      discarded = game.id("p1", "ogn-049-298", "hand");
    game.playerOne.move([merchant], "battlefield:0");
    expect(game.state.chain).toHaveLength(1);
    expect(game.state.showdown).toBeUndefined();
    game.resolveChain();
    expect(game.state.prompt).toMatchObject({ type: "cards", reason: "discard" });
    game.playerOne.chooseCards([discarded]);
    expect(game.card(discarded).zone).toBe("trash");
    expect(game.playerOne.state.hand).toHaveLength(1);
    expect(game.state.showdown).toMatchObject({ location: "battlefield:0", combat: false });
  });

  it("Noxian Drummer's trigger plays its Recruit at its new location", () => {
    const game = new RiftboundTestEngine({ p1: { board: [{ cardId: "ogn-222-298" }] } }, fields);
    game.playerOne.move([game.id("p1", "ogn-222-298")], "battlefield:0");
    game.resolveChain();
    const recruit = game.id("p1", "ogn-271-298", "board");
    expect(game.card(recruit)).toMatchObject({ location: "battlefield:0", ready: false });
    expect(game.state.showdown?.location).toBe("battlefield:0");
  });

  it("Yasuo scores only on his third move in a turn, including movement from spells", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["ogn-173-298", "ogn-173-298"],
          board: [...runeBoard(12), { cardId: "ogn-205-298" }],
        },
      },
      fields,
    );
    const yasuo = game.id("p1", "ogn-205-298");
    game.playerOne.move([yasuo], "battlefield:0");
    game.pass();
    game.pass();
    fund(game, "ogn-173-298");
    game.playerOne.play(game.id("p1", "ogn-173-298", "hand"), {
      targets: [[yasuo]],
      destinations: ["battlefield:1"],
    });
    game.resolveChain();
    game.pass();
    game.pass();
    expect(game.playerOne.state.points).toBe(2);
    game.playerOne.move([yasuo], "battlefield:0");
    game.resolveChain();
    game.pass();
    game.pass();
    expect(game.playerOne.state.points).toBe(3);
    fund(game, "ogn-173-298");
    game.playerOne.play(game.id("p1", "ogn-173-298", "hand"), {
      targets: [[yasuo]],
      destinations: ["p1:base"],
    });
    game.resolveChain();
    expect(game.playerOne.state.points).toBe(3);
    expect(game.card(yasuo).movesThisTurn).toBe(4);
  });

  it("Unforgiven restricts moves to or from base, and suggestions include the chosen destination", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          legend: "ogn-259-298",
          board: [...runeBoard(12), { cardId: "ogn-219-298", location: "battlefield:0" }],
        },
      },
      fields,
    );
    game.playerOne.energy(2);
    const card = game.id("p1", "ogn-259-298"),
      unit = game.id("p1", "ogn-219-298", "board");
    const action = { type: "activate" as const, card, ability: 0, targets: [[unit]] };
    game.playerOne.expectFailure({ ...action, destinations: ["battlefield:1"] });
    expect([...suggestedActions(game.state, "p1")]).toContainEqual(
      expect.objectContaining({ ...action, destinations: ["p1:base"] }),
    );
    game.act("p1", { ...action, destinations: ["p1:base"] });
    game.resolveChain();
    expect(game.card(unit).location).toBe("p1:base");
  });
});

describe("staged showdowns and source referents", () => {
  it("a unit entering an existing non-combat showdown upgrades it without replacing its attacker", () => {
    const game = new RiftboundTestEngine(
      {
        p1: { board: [{ cardId: "ogn-219-298" }] },
        p2: { hand: ["ogn-173-298"], board: [...runeBoard(12), { cardId: "ogn-049-298" }] },
      },
      fields,
    );
    game.playerOne.move([game.id("p1", "ogn-219-298", "board")], "battlefield:0");
    expect(game.state.showdown?.combat).toBe(false);
    game.pass();
    fund(game, "ogn-173-298", "p2");
    game.playerTwo.play(game.id("p2", "ogn-173-298"), {
      targets: [[game.id("p2", "ogn-049-298")]],
      destinations: ["battlefield:0"],
    });
    game.resolveChain();
    expect(game.state.showdown).toMatchObject({
      attacker: "p1",
      defender: "p2",
      combat: true,
      focus: "p1",
    });
  });

  it("moving to another battlefield during a showdown stages its conflict until the current one ends", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["ogn-173-298"],
          board: [...runeBoard(12), { cardId: "ogn-219-298" }, { cardId: "ogn-049-298" }],
        },
      },
      fields,
    );
    game.playerOne.move([game.id("p1", "ogn-219-298", "board")], "battlefield:0");
    fund(game, "ogn-173-298");
    game.playerOne.play(game.id("p1", "ogn-173-298"), {
      targets: [[game.id("p1", "ogn-049-298")]],
      destinations: ["battlefield:1"],
    });
    game.resolveChain();
    expect(game.state.showdown?.location).toBe("battlefield:0");
    expect(game.state.battlefields[1].contested).toBe("p1");
    expect(game.state.battlefields[1].controller).toBeUndefined();
    game.pass();
    game.pass();
    expect(game.playerOne.state.points).toBe(1);
    expect(game.state.showdown?.location).toBe("battlefield:1");
    game.pass();
    game.pass();
    expect(game.playerOne.state.points).toBe(2);
    expect(game.state.showdown).toBeUndefined();
  });

  it("moving Ahri away makes an attack trigger targeting an enemy 'here' mistarget", () => {
    const game = new RiftboundTestEngine(
      {
        p1: { board: [{ cardId: "ogn-119-298" }] },
        p2: {
          hand: ["ogn-168-298"],
          board: [...runeBoard(12), { cardId: "ogn-049-298", location: "battlefield:0" }],
        },
      },
      fields,
    );
    const ahri = game.id("p1", "ogn-119-298"),
      defender = game.id("p2", "ogn-049-298"),
      flash = game.id("p2", "ogn-168-298");
    game.playerOne.endTurn();
    game.resolveChain();
    game.playerTwo.power(runeIds.chaos);
    game.playerTwo.hide(flash, "battlefield:0");
    game.playerTwo.endTurn();
    game.playerOne.move([ahri], "battlefield:0");
    game.playerOne.chooseTargets([[defender]]);
    game.pass();
    game.playerTwo.play(flash, { targets: [[ahri]] });
    game.resolveChain();
    expect(game.card(ahri).location).toBe("p1:base");
    expect(game.might(defender)).toBe(5);
  });
});

describe("expanded unit play locations", () => {
  it("Sneaky Deckhand can enter an open battlefield and must finish a showdown to conquer it", () => {
    const game = new RiftboundTestEngine(
      { p1: { hand: ["ogn-176-298", "ogn-219-298"], board: runeBoard(12) } },
      fields,
    );
    fund(game, "ogn-219-298");
    game.playerOne.expectFailure({
      type: "play",
      card: game.id("p1", "ogn-219-298", "hand"),
      location: "battlefield:0",
    });
    fund(game, "ogn-176-298");
    game.playerOne.play(game.id("p1", "ogn-176-298"), { location: "battlefield:0" });
    expect(game.state.battlefields[0].controller).toBeUndefined();
    expect(game.state.showdown?.combat).toBe(false);
    game.pass();
    game.pass();
    expect(game.state.battlefields[0].controller).toBe("p1");
    expect(game.playerOne.state.points).toBe(1);
  });

  it("Deadbloom Predator can enter an occupied enemy battlefield and initiates combat", () => {
    const game = new RiftboundTestEngine(
      {
        p1: { hand: ["ogn-161-298"], board: runeBoard(12) },
        p2: { board: [{ cardId: "ogn-219-298", location: "battlefield:0" }] },
      },
      fields,
    );
    fund(game, "ogn-161-298");
    const card = game.id("p1", "ogn-161-298");
    game.playerOne.expectFailure({ type: "play", card, location: "battlefield:1" });
    game.playerOne.play(card, { location: "battlefield:0" });
    expect(game.card(card)).toMatchObject({ ready: false, location: "battlefield:0" });
    expect(game.state.showdown).toMatchObject({ combat: true, attacker: "p1" });
  });
});

describe("movement during combat", () => {
  it("a joining unit attacks once per combat, even if it leaves and comes back", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["ogn-173-298", "ogn-173-298", "ogn-173-298", "ogs-003-024"],
          board: [...runeBoard(12), { cardId: "ogn-219-298" }, { cardId: "ogn-159-298" }],
        },
        p2: {
          board: [
            { cardId: "ogn-052-298", damage: 1, location: "battlefield:0" },
            { cardId: "ogn-088-298", location: "battlefield:0" },
          ],
        },
      },
      fields,
    );
    const warwick = game.id("p1", "ogn-159-298"),
      poro = game.id("p2", "ogn-052-298"),
      mech = game.id("p2", "ogn-088-298");
    game.playerOne.move([game.id("p1", "ogn-219-298", "board")], "battlefield:0");
    fund(game, "ogn-173-298");
    game.playerOne.play(game.id("p1", "ogn-173-298", "hand"), {
      targets: [[warwick]],
      destinations: ["battlefield:0"],
    });
    game.resolveChain();
    expect(game.card(poro).zone).toBe("trash");
    game.pass();
    fund(game, "ogn-173-298");
    game.playerOne.play(game.id("p1", "ogn-173-298", "hand"), {
      targets: [[warwick]],
      destinations: ["p1:base"],
    });
    game.resolveChain();
    game.pass();
    fund(game, "ogs-003-024");
    game.playerOne.play(game.id("p1", "ogs-003-024"), { targets: [[mech]] });
    game.resolveChain();
    game.pass();
    fund(game, "ogn-173-298");
    game.playerOne.play(game.id("p1", "ogn-173-298", "hand"), {
      targets: [[warwick]],
      destinations: ["battlefield:0"],
    });
    game.resolveChain();
    expect(game.card(mech)).toMatchObject({ zone: "board", damage: 2 });
  });

  it.each(["alone", "with an ally"] as const)(
    "Flash returns Akali before the staged showdown when she moves %s",
    (formation) => {
      const akali = "ven-038-166",
        guard = "ogn-219-298",
        flash = "ogs-011-024";
      const game = new RiftboundTestEngine(
        {
          p1: { hand: [flash], board: [...runeBoard(3), { cardId: akali }, { cardId: guard }] },
          p2: { board: [{ cardId: guard, location: "battlefield:0" }] },
        },
        fields,
      );
      const scout = game.id("p1", akali);
      const ally = game.id("p1", guard, "board");
      game.playerOne.move(formation === "alone" ? [scout] : [scout, ally], "battlefield:0");
      expect(game.state.showdown).toBeUndefined();
      expect(game.state.battlefields[0].contested).toBe("p1");
      expect(game.state.chain.map((item) => item.source.id)).toEqual([scout]);
      fund(game, flash);
      game.playerOne.play(flash, { targets: [[scout]] });
      game.pass();
      game.pass();
      expect(game.card(scout).location).toBe("p1:base");
      expect(game.state.chain.map((item) => item.source.id)).toEqual([scout]);
      expect(game.state.battlefields[0].contested).toBe(formation === "alone" ? undefined : "p1");
      game.resolveChain();
      expect(game.state.battlefields[0].controller).toBe("p2");
      expect(game.playerOne.state.points).toBe(0);
      if (formation === "alone") expect(game.state.showdown).toBeUndefined();
      else
        expect(game.state.showdown).toMatchObject({ attacker: "p1", defender: "p2", combat: true });
    },
  );

  it("Rengar contests the uncontrolled field when Flash removes the original challenger", () => {
    const akali = "ven-038-166",
      rengar = "unl-120-219",
      flash = "ogs-011-024";
    const game = new RiftboundTestEngine(
      {
        p1: { hand: [flash], board: [...runeBoard(3), { cardId: akali }] },
        p2: { hand: [rengar], board: runeBoard(6, ["body"]) },
      },
      fields,
    );
    const scout = game.id("p1", akali);
    game.playerOne.move([scout], "battlefield:0");
    game.pass();
    fund(game, rengar, "p2");
    game.playerTwo.play(rengar, { location: "battlefield:0" });
    expect(game.state.battlefields[0].contested).toBe("p1");
    if (game.state.priority !== "p1") game.pass();
    fund(game, flash);
    game.playerOne.play(flash, { targets: [[scout]] });
    game.pass();
    game.pass();
    expect(game.card(scout).location).toBe("p1:base");
    expect(game.state.battlefields[0].controller).toBeUndefined();
    expect(game.state.battlefields[0].contested).toBe("p2");
    game.resolveChain();
    expect(game.state.showdown).toMatchObject({ attacker: "p2", combat: false });
    game.pass();
    game.pass();
    expect(game.state.battlefields[0].controller).toBe("p2");
    expect(game.playerTwo.state.points).toBe(1);
    expect(game.playerOne.state.points).toBe(0);
  });

  it("a staged showdown disappears if its units leave before it can start", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["ogn-173-298", "ogn-173-298"],
          board: [...runeBoard(12), { cardId: "ogn-219-298" }, { cardId: "ogn-049-298" }],
        },
      },
      fields,
    );
    const traveler = game.id("p1", "ogn-049-298");
    game.playerOne.move([game.id("p1", "ogn-219-298", "board")], "battlefield:0");
    fund(game, "ogn-173-298");
    game.playerOne.play(game.id("p1", "ogn-173-298", "hand"), {
      targets: [[traveler]],
      destinations: ["battlefield:1"],
    });
    game.resolveChain();
    game.pass();
    fund(game, "ogn-173-298");
    game.playerOne.play(game.id("p1", "ogn-173-298", "hand"), {
      targets: [[traveler]],
      destinations: ["p1:base"],
    });
    game.resolveChain();
    expect(game.state.battlefields[1].contested).toBeUndefined();
    game.pass();
    game.pass();
    expect(game.state.showdown).toBeUndefined();
    expect(game.playerOne.state.points).toBe(1);
  });

  it("Miss Fortune extends open-battlefield play permission to friendly units", () => {
    const game = new RiftboundTestEngine(
      { p1: { hand: ["ogn-219-298"], board: [...runeBoard(12), { cardId: "ogn-193-298" }] } },
      fields,
    );
    fund(game, "ogn-219-298");
    game.playerOne.play(game.id("p1", "ogn-219-298", "hand"), { location: "battlefield:0" });
    expect(game.state.showdown).toMatchObject({ location: "battlefield:0", combat: false });
  });
});
