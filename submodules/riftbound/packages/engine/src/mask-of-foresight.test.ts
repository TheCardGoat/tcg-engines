import { describe, expect, it } from "vitest";
import { RiftboundTestEngine, might } from "./index.ts";

const mask = "ogn-060-298",
  rengar = "unl-120-219",
  attackerCard = "ogn-219-298",
  defenderCard = "ogn-044-298",
  warrens = "ogn-298-298",
  bodyRune = "ogn-126-298";

describe("Mask of Foresight across consecutive combats", () => {
  // October 9 Core Rules 466.2.c.3.a, 468.5–468.7, 383.4.e–f, and 190.3.a.1:
  // https://cmsassets.rgpub.io/sanity/files/dsfx7636/news_live/5c7946f7c3b8c6e0faff85ab6dadc6d2e721ea94.pdf
  // Trophy Hunter's erratum extends Ambush to an enemy-occupied battlefield:
  // https://playriftbound.com/en-us/news/rules-and-releases/unleashed-errata-updates/
  it("gives Rengar +1 for defending during conquest and +1 for attacking in the next combat", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["ogn-049-298", defenderCard],
          board: [{ cardId: attackerCard }],
        },
        p2: {
          hand: [rengar],
          board: [
            { cardId: mask },
            { cardId: defenderCard, location: "battlefield:0" },
            ...Array.from({ length: 5 }, () => ({ cardId: bodyRune })),
          ],
        },
      },
      [warrens, "ogn-297-298"],
    );
    const attacker = game.id("p1", attackerCard, "board"),
      defender = game.id("p2", defenderCard, "board"),
      hunter = game.id("p2", rengar, "hand"),
      maskId = game.id("p2", mask, "board"),
      discarded = game.id("p1", "ogn-049-298", "hand");

    // The original defender gets Mask's bonus, then dies to the first attack.
    game.act("p1", { type: "move", cards: [attacker], destination: "battlefield:0" });
    game.resolveChain();
    game.pass();
    game.pass();
    game.act("p1", { type: "assignDamage", order: [defender] });
    game.act("p2", { type: "assignDamage", order: [attacker] });
    expect(game.state.cards[defender].zone).toBe("trash");
    expect(game.state.cards[attacker].damage).toBe(0);
    expect(game.state.battlefields[0].controller).toBe("p1");
    expect(game.state.players.p1.points).toBe(1);
    expect(game.state.showdown).toMatchObject({ attacker: "p1", defender: "p2" });
    expect(game.state.chain.map((item) => item.source.id)).toEqual(["battlefield:0"]);

    // Respond to Zaun Warrens before its discard/draw or combat-end task.
    game.pass();
    game.energy("p2", 5);
    game.power("p2", bodyRune);
    game.act("p2", { type: "play", card: hunter, location: "battlefield:0" });
    expect(game.state.cards[hunter]).toMatchObject({
      location: "battlefield:0",
      ready: false,
    });
    expect(game.state.chain.map((item) => item.source.id)).toEqual(["battlefield:0", maskId]);
    game.pass();
    game.pass();
    expect(might(game.state, game.state.cards[hunter])).toBe(7);
    expect(game.state.showdown).toMatchObject({ attacker: "p1", defender: "p2" });
    expect(game.state.players.p1.hand).toHaveLength(2);

    // Resolve Warrens, pausing at its discard choice.
    game.resolveChain();
    expect(game.state.prompt).toMatchObject({ type: "cards", player: "p1", reason: "discard" });
    expect(might(game.state, game.state.cards[hunter])).toBe(7);
    expect(game.state.events.filter((event) => event.type === "showdownEnded")).toHaveLength(0);
    game.act("p1", { type: "chooseCards", cards: [discarded] });

    // Control stays with p1; Rengar contests it and becomes the next attacker.
    expect(game.state.cards[discarded].zone).toBe("trash");
    expect(game.state.players.p1.hand).toHaveLength(2);
    expect(game.state.battlefields[0].controller).toBe("p1");
    expect(game.state.showdown).toMatchObject({ attacker: "p2", defender: "p1" });
    expect(game.state.chain.map((item) => item.source.id)).toEqual([maskId]);
    expect(might(game.state, game.state.cards[hunter])).toBe(7);
    game.resolveChain();
    expect(might(game.state, game.state.cards[hunter])).toBe(8);
    expect(game.state.cards[hunter].ready).toBe(false);

    // Rengar deals combat damage only in this second combat, at eight Might.
    game.pass();
    game.pass();
    expect(game.state.prompt).toMatchObject({ type: "damage", player: "p2", amount: 8 });
    game.act("p2", { type: "assignDamage", order: [attacker] });
    game.act("p1", { type: "assignDamage", order: [hunter] });
    game.resolveChain();
    expect(game.state.cards[attacker].zone).toBe("trash");
    expect(game.state.cards[hunter]).toMatchObject({ zone: "board", damage: 0, ready: false });
    expect(game.state.battlefields[0].controller).toBe("p2");
    expect(game.state.players.p2.points).toBe(1);
    expect(game.state.showdown).toBeUndefined();
    expect(might(game.state, game.state.cards[hunter])).toBe(8);
    expect(game.state.events.filter((event) => event.type === "showdownEnded")).toHaveLength(2);

    game.act("p1", { type: "endTurn" });
    expect(might(game.state, game.state.cards[hunter])).toBe(6);
  });
});
