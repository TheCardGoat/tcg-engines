import { testRunes as runeIds, runeBoard } from "./test-fixtures.ts";
import { describe, expect, it } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import { RiftboundTestEngine, keyword } from "./index.ts";
import type { PlayerId } from "./index.ts";
const fields = ["ogn-280-298", "ogn-297-298"];
function fund(game: RiftboundTestEngine, cardId: string, player: PlayerId = "p1") {
  const cost = getGameplayCard(cardId).cost;
  game.asPlayer(player).energy(cost.energy);
  if (cost.power) game.asPlayer(player).power(runeIds[cost.domains[0]], cost.power);
}

describe("dynamic amounts and linked instructions", () => {
  it("Get Excited uses the discarded card's Energy cost, excluding its Power cost", () => {
    const game = new RiftboundTestEngine(
      {
        p1: { hand: ["ogn-008-298", "ogn-229-298"], board: runeBoard(12) },
        p2: { board: [{ cardId: "ogn-088-298", location: "battlefield:0" }] },
      },
      fields,
    );
    const victim = game.id("p2", "ogn-088-298"),
      discarded = game.id("p1", "ogn-229-298", "hand");
    fund(game, "ogn-008-298");
    game.playerOne.play(game.id("p1", "ogn-008-298"), { targets: [[victim]] });
    game.resolveChain();
    expect(game.state.prompt).toMatchObject({ type: "cards", reason: "discard" });
    expect(game.card(victim).damage).toBe(0);
    game.playerOne.chooseCards([discarded]);
    expect(game.card(discarded).zone).toBe("trash");
    expect(game.card(victim).damage).toBe(getGameplayCard("ogn-229-298").cost.energy);
  });

  it("Get Excited can resolve with an empty hand but deals no linked damage", () => {
    const game = new RiftboundTestEngine(
      {
        p1: { hand: ["ogn-008-298"], board: runeBoard(12) },
        p2: { board: [{ cardId: "ogn-088-298", location: "battlefield:0" }] },
      },
      fields,
    );
    const victim = game.id("p2", "ogn-088-298");
    fund(game, "ogn-008-298");
    game.playerOne.play(game.id("p1", "ogn-008-298"), { targets: [[victim]] });
    game.resolveChain();
    expect(game.card(victim).damage).toBe(0);
    expect(game.state.prompt).toBeUndefined();
  });

  it("Yasuo reads his current Might after a reaction lowers it", () => {
    const game = new RiftboundTestEngine(
      {
        p1: { board: [{ cardId: "ogn-076-298" }] },
        p2: {
          hand: ["ogn-095-298"],
          board: [...runeBoard(12), { cardId: "ogn-088-298", location: "battlefield:0" }],
        },
      },
      fields,
    );
    const yasuo = game.id("p1", "ogn-076-298"),
      enemy = game.id("p2", "ogn-088-298");
    game.playerOne.move([yasuo], "battlefield:0");
    game.playerOne.chooseTargets([[enemy]]);
    game.pass();
    fund(game, "ogn-095-298", "p2");
    game.playerTwo.play(game.id("p2", "ogn-095-298"), { targets: [[yasuo]] });
    game.resolveChain();
    expect(game.card(enemy).damage).toBe(game.might(yasuo));
    expect(game.card(enemy).damage).toBe(getGameplayCard("ogn-076-298").might! - 1);
  });

  it("Last Breath readies its source and deals unit damage without Annie's spell/ability bonus", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["ogn-260-298"],
          board: [
            ...runeBoard(12),
            { cardId: "ogs-001-024" },
            { cardId: "ogn-219-298", ready: false },
          ],
        },
        p2: { board: [{ cardId: "ogn-088-298", location: "battlefield:0" }] },
      },
      fields,
    );
    const unit = game.id("p1", "ogn-219-298", "board"),
      enemy = game.id("p2", "ogn-088-298");
    fund(game, "ogn-260-298");
    game.playerOne.play(game.id("p1", "ogn-260-298"), { targets: [[unit], [enemy]] });
    game.resolveChain();
    expect(game.card(unit).ready).toBe(true);
    expect(game.card(enemy).damage).toBe(4);
    expect(
      game.state.events.find((event) => event.type === "damage" && event.card === enemy)?.source,
    ).toBe(unit);
  });

  it("Last Stand's Might boost expires at turn end while Temporary survives until the next beginning", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["ogn-069-298"],
          board: [...runeBoard(12), { cardId: "ogn-219-298", buff: 1 }],
        },
      },
      fields,
    );
    const unit = game.id("p1", "ogn-219-298", "board");
    fund(game, "ogn-069-298");
    game.playerOne.play(game.id("p1", "ogn-069-298"), { targets: [[unit]] });
    game.resolveChain();
    expect(game.might(unit)).toBe(10);
    game.playerOne.endTurn();
    expect(game.might(unit)).toBe(5);
    expect(keyword(game.state, game.card(unit), "temporary")).toBe(1);
    game.playerTwo.endTurn();
    expect(game.card(unit).zone).toBe("board");
    game.resolveChain();
    expect(game.card(unit).zone).toBe("trash");
  });

  it("returning a unit clears permanent grants and Retreat channels for its owner", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["ogn-069-298", "ogn-104-298"],
          board: [...runeBoard(12), { cardId: "ogn-219-298" }],
          runeDeck: [runeIds.chaos],
        },
      },
      fields,
    );
    const unit = game.id("p1", "ogn-219-298", "board"),
      rune = game.id("p1", runeIds.chaos, "runeDeck");
    for (const cardId of ["ogn-069-298", "ogn-104-298"]) {
      fund(game, cardId);
      game.playerOne.play(game.id("p1", cardId, "hand"), { targets: [[unit]] });
      game.resolveChain();
    }
    expect(game.card(unit).zone).toBe("hand");
    expect(keyword(game.state, game.card(unit), "temporary")).toBe(0);
    expect(game.card(rune)).toMatchObject({ zone: "board", ready: false });
  });

  it("a bounced exhausted unit loses damage and buffs before it is replayed", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["ogn-104-298"],
          board: [...runeBoard(12), { cardId: "ogn-219-298", ready: false, damage: 1, buff: 1 }],
        },
      },
      fields,
    );
    const unit = game.id("p1", "ogn-219-298", "board");
    const version = game.card(unit).version;
    fund(game, "ogn-104-298");
    game.playerOne.play("ogn-104-298", { targets: [[unit]] });
    game.resolveChain();
    expect(game.card(unit)).toMatchObject({ zone: "hand", damage: 0, buff: 0 });
    expect(game.card(unit).version).toBeGreaterThan(version);
    fund(game, "ogn-219-298");
    game.playerOne.play(unit);
    game.resolveChain();
    expect(game.card(unit)).toMatchObject({
      zone: "board",
      location: "p1:base",
      damage: 0,
      buff: 0,
      ready: false,
    });
  });

  it("Convergent Mutation requires a different friendly unit and reads its current Might", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["ogn-108-298", "ogn-095-298"],
          board: [...runeBoard(12), { cardId: "ogn-052-298" }, { cardId: "ogn-088-298" }],
        },
      },
      fields,
    );
    const first = game.id("p1", "ogn-052-298"),
      second = game.id("p1", "ogn-088-298");
    fund(game, "ogn-108-298");
    const card = game.id("p1", "ogn-108-298");
    game.playerOne.expectFailure({ type: "play", card, targets: [[first], [first]] });
    game.playerOne.play(card, { targets: [[first], [second]] });
    fund(game, "ogn-095-298");
    game.playerOne.play(game.id("p1", "ogn-095-298"), { targets: [[second]] });
    game.resolveChain();
    expect(game.might(first)).toBe(7);
    game.playerOne.endTurn();
    expect(game.might(first)).toBe(2);
  });

  it("Convergent Mutation ignores its linked increase when the comparison unit leaves", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["ogn-108-298", "ogn-104-298"],
          board: [...runeBoard(12), { cardId: "ogn-052-298" }, { cardId: "ogn-088-298" }],
        },
      },
      fields,
    );
    const first = game.id("p1", "ogn-052-298"),
      second = game.id("p1", "ogn-088-298");
    fund(game, "ogn-108-298");
    game.playerOne.play(game.id("p1", "ogn-108-298"), { targets: [[first], [second]] });
    fund(game, "ogn-104-298");
    game.playerOne.play(game.id("p1", "ogn-104-298"), { targets: [[second]] });
    game.resolveChain();
    expect(game.might(first)).toBe(2);
  });

  it("Hidden Blade remembers the killed unit's controller for its linked draw", () => {
    const game = new RiftboundTestEngine(
      {
        p1: { hand: ["ogn-213-298"], board: runeBoard(12) },
        p2: { board: [{ cardId: "ogn-052-298", location: "battlefield:0" }] },
      },
      fields,
    );
    const unit = game.id("p2", "ogn-052-298");
    fund(game, "ogn-213-298");
    game.playerOne.play(game.id("p1", "ogn-213-298"), { targets: [[unit]] });
    game.resolveChain();
    expect(game.card(unit).zone).toBe("trash");
    expect(game.playerTwo.state.hand).toHaveLength(2);
    expect(game.playerOne.state.hand).toHaveLength(0);
  });

  it.each(["ogs-020-024", "ogn-104-298"])(
    "Hidden Blade distinguishes a replaced kill from mistargeting (%s)",
    (reaction) => {
      const game = new RiftboundTestEngine(
        {
          p1: { hand: ["ogn-213-298"], board: runeBoard(12) },
          p2: {
            hand: [reaction],
            board: [...runeBoard(12), { cardId: "ogn-052-298", location: "battlefield:0" }],
          },
        },
        fields,
      );
      const unit = game.id("p2", "ogn-052-298");
      fund(game, "ogn-213-298");
      game.playerOne.play(game.id("p1", "ogn-213-298"), { targets: [[unit]] });
      game.pass();
      fund(game, reaction, "p2");
      game.playerTwo.play(game.id("p2", reaction), { targets: [[unit]] });
      game.resolveChain();
      expect(game.playerTwo.state.hand).toHaveLength(reaction === "ogs-020-024" ? 2 : 1);
      expect(game.card(unit).zone).toBe(reaction === "ogs-020-024" ? "board" : "hand");
    },
  );

  it("Kadregrin counts currently Mighty units, including itself, after reactions resolve", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["ogn-038-298", "ogn-095-298"],
          board: [...runeBoard(12), { cardId: "ogn-088-298" }, { cardId: "ogn-219-298", buff: 1 }],
        },
      },
      fields,
    );
    const small = game.id("p1", "ogn-219-298", "board");
    fund(game, "ogn-038-298");
    game.playerOne.play(game.id("p1", "ogn-038-298"));
    fund(game, "ogn-095-298");
    game.playerOne.play(game.id("p1", "ogn-095-298"), { targets: [[small]] });
    game.resolveChain();
    expect(game.playerOne.state.hand).toHaveLength(3); // One from Stupefy, two Mighty units.
  });

  it("Carnivorous Snapvine and its chosen enemy deal their current Might simultaneously", () => {
    const game = new RiftboundTestEngine(
      {
        p1: { hand: ["ogn-149-298"], board: [...runeBoard(12), { cardId: "ogs-001-024" }] },
        p2: { board: [{ cardId: "ogn-088-298", location: "battlefield:0" }] },
      },
      fields,
    );
    const target = game.id("p2", "ogn-088-298"),
      vine = game.id("p1", "ogn-149-298");
    fund(game, "ogn-149-298");
    game.playerOne.play(vine);
    game.playerOne.chooseTargets([[target]]);
    const amount = game.might(vine);
    game.resolveChain();
    expect(game.card(vine).zone).toBe("trash");
    expect(game.card(target).damage).toBe(amount);
    expect(game.state.events.filter((event) => event.type === "damage")).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ card: vine, source: target, amount: 8 }),
        expect.objectContaining({ card: target, source: vine, amount }),
      ]),
    );
  });
});

describe("Caitlyn and combat assignment priorities", () => {
  it("Caitlyn can activate only at a battlefield and reads Might when her ability resolves", () => {
    const game = new RiftboundTestEngine(
      {
        p1: { board: [{ cardId: "ogn-068-298" }] },
        p2: {
          hand: ["ogn-095-298"],
          board: [...runeBoard(12), { cardId: "ogn-088-298", location: "battlefield:1" }],
        },
      },
      fields,
    );
    const caitlyn = game.id("p1", "ogn-068-298"),
      enemy = game.id("p2", "ogn-088-298");
    const action = { type: "activate" as const, card: caitlyn, ability: 0, targets: [[enemy]] };
    game.playerOne.expectFailure(action);
    game.playerOne.move([caitlyn], "battlefield:0");
    game.pass();
    game.pass();
    game.playerOne.endTurn();
    game.playerTwo.endTurn();
    game.resolveChain();
    game.act("p1", action);
    game.pass();
    fund(game, "ogn-095-298", "p2");
    game.playerTwo.play(game.id("p2", "ogn-095-298"), { targets: [[caitlyn]] });
    game.resolveChain();
    expect(game.card(enemy).damage).toBe(game.might(caitlyn));
  });

  it.each([false, true])(
    "Caitlyn's Backline and optional Tank requirement allow only legal orders (Tank=%s)",
    (tank) => {
      const game = new RiftboundTestEngine(
        {
          p1: {
            hand: tank ? ["ogn-057-298"] : [],
            board: [...runeBoard(12), { cardId: "ogn-088-298" }],
          },
          p2: {
            board: [
              { cardId: "ogn-068-298", location: "battlefield:0" },
              { cardId: "ogn-219-298", location: "battlefield:0" },
              { cardId: "ogn-052-298", location: "battlefield:0" },
            ],
          },
        },
        fields,
      );
      const caitlyn = game.id("p2", "ogn-068-298"),
        first = game.id("p2", "ogn-219-298", "board"),
        second = game.id("p2", "ogn-052-298");
      if (tank) {
        fund(game, "ogn-057-298");
        game.playerOne.play(game.id("p1", "ogn-057-298"), { targets: [[caitlyn]] });
        game.resolveChain();
      }
      game.playerOne.move([game.id("p1", "ogn-088-298")], "battlefield:0");
      game.pass();
      game.pass();
      expect(game.attempt("p1", { type: "assignDamage", order: [caitlyn, first, second] }).ok).toBe(
        tank,
      );
      game.playerOne.expectFailure({ type: "assignDamage", order: [first, caitlyn, second] });
      expect(game.attempt("p1", { type: "assignDamage", order: [first, second, caitlyn] }).ok).toBe(
        true,
      );
    },
  );
});
