import { testRunes as runeIds, runeBoard } from "./test-fixtures.ts";
import { describe, expect, it } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import { RiftboundTestEngine, suggestedActions, projectGame } from "./index.ts";
import type { PlayerId } from "./index.ts";
const fields = ["ogn-280-298", "ogn-297-298"];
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

describe("inspection follow-up effects", () => {
  function sanctum(deck = ["ogn-219-298", "ogn-049-298", "ogn-095-298"]) {
    const game = new RiftboundTestEngine({ p1: { board: [{ cardId: "ogn-219-298" }], deck } }, [
      "ogn-291-298",
      "ogn-297-298",
    ]);
    const original = game.playerOne.state.deck;
    game.playerOne.move([game.id("p1", "ogn-219-298", "board")], "battlefield:0");
    game.pass();
    game.pass();
    game.settle({ triggerOrder: "listed" });
    return { game, original };
  }
  it("Candlelit Sanctum privately reorders both kept cards without drawing", () => {
    const { game, original } = sanctum();
    expect(game.state.prompt).toMatchObject({ type: "inspectDeck", max: 2, orderRemainder: true });
    expect(projectGame(game.state, "p1").choiceCards?.map((c) => c.id)).toEqual(
      original.slice(0, 2),
    );
    for (const viewer of ["p2", undefined] as const) {
      const view = projectGame(game.state, viewer);
      expect(view.choiceCards).toBeUndefined();
      for (const id of original) expect(JSON.stringify(view)).not.toContain(`"${id}"`);
    }
    expect([...suggestedActions(game.state, "p1")]).toContainEqual({
      type: "chooseCards",
      cards: [],
      order: [original[1], original[0]],
    });
    game.playerOne.chooseCards([], { order: [original[1], original[0]] });
    expect(game.playerOne.state.deck).toEqual([original[1], original[0], original[2]]);
    expect(game.playerOne.state.hand).toEqual([]);
    expect(game.state.events.some((e) => e.type === "draw")).toBe(false);
  });
  it.each([1, 2])(
    "Candlelit Sanctum recycles %i selected cards below the untouched deck",
    (count) => {
      const { game, original } = sanctum();
      game.playerOne.chooseCards(original.slice(0, count));
      expect(game.playerOne.state.deck.slice(0, 3 - count)).toEqual(original.slice(count));
      expect(new Set(game.playerOne.state.deck.slice(3 - count))).toEqual(
        new Set(original.slice(0, count)),
      );
    },
  );
  it("rejects incomplete, duplicate, and foreign orders atomically", () => {
    const { game, original } = sanctum();
    const before = game.state;
    for (const order of [
      undefined,
      [],
      [original[0]],
      [original[0], original[0]],
      [original[0], original[2]],
    ])
      game.playerOne.expectFailure({ type: "chooseCards", cards: [], order });
    game.playerOne.expectFailure({ type: "chooseCards", cards: [original[2]] });
    game.playerOne.expectFailure({
      type: "chooseCards",
      cards: [original[0]],
      order: original.slice(0, 2),
    });
    expect(game.state).toEqual(before);
  });
  it("does not replace a Nocturne removed from the inspected pair", () => {
    const { game, original } = sanctum(["ogn-194-298", "ogn-049-298", "ogn-095-298"]);
    game.playerOne.inspectReplacement(original[0], "banish");
    expect(game.state.prompt).toMatchObject({ type: "inspectDeck", cards: [original[1]] });
    game.playerOne.chooseCards([]);
    expect(game.playerOne.state.deck).toEqual(original.slice(1));
  });
  it.each([{ deck: [] }, { deck: ["ogn-049-298"] }])(
    "handles a short Sanctum deck $deck without burnout",
    ({ deck }) => {
      const { game, original } = sanctum(deck);
      if (original.length) game.playerOne.chooseCards([]);
      expect(game.playerOne.state.deck).toEqual(original);
      expect(game.state.events.some((e) => e.type === "burnout")).toBe(false);
    },
  );
  function defending(deck: string[], hand: string[] = []) {
    const game = new RiftboundTestEngine(
      {
        p1: { board: [...runeBoard(12), { cardId: "ogn-049-298" }], hand },
        p2: {
          board: [
            ...runeBoard(12),
            { cardId: "ogn-121-298", location: "battlefield:0" },
            { cardId: "ogs-001-024" },
          ],
          deck,
        },
      },
      fields,
    );
    const attacker = game.id("p1", "ogn-049-298", "board"),
      original = game.playerTwo.state.deck;
    game.playerOne.move([attacker], "battlefield:0");
    expect(game.state.prompt).toMatchObject({ type: "targets", player: "p2" });
    expect(game.state.events.some((e) => e.type === "revealed")).toBe(false);
    game.playerTwo.chooseTargets([[attacker]]);
    return { game, attacker, original };
  }
  it("Teemo counts printed Hidden and resolves damage and recycling before a Nocturne play", () => {
    const { game, attacker, original } = defending([
      "ogn-135-298",
      "ogn-220-298",
      "ogn-194-298",
      "ogn-219-298",
      "ogn-095-298",
      "ogn-049-298",
    ]);
    game.settle({ triggerOrder: "listed" });
    expect(game.state.prompt).toMatchObject({ type: "inspectReplacement", player: "p2" });
    expect(game.card(attacker).damage).toBe(0);
    game.playerTwo.inspectReplacement(original[2], "play");
    expect(game.card(attacker).damage).toBe(3);
    expect(game.state.prompt).toMatchObject({ type: "finalizePlay", player: "p2" });
    expect(game.playerTwo.state.deck[0]).toBe(original[5]);
    expect(new Set(game.playerTwo.state.deck.slice(1))).toEqual(
      new Set([original[0], original[1], original[3], original[4]]),
    );
    expect(game.state.events.filter((e) => e.type === "revealed").map((e) => e.card)).toEqual(
      original.slice(0, 5),
    );
    game.playerTwo.power(runeIds.fury);
    game.playerTwo.play(original[2]);
    expect(game.card(original[2]).zone).toBe("board");
  });
  it("Teemo counts Hidden spells but excludes Ember Monk and Noxus Saboteur", () => {
    const { game, attacker, original } = defending([
      "ogn-167-298",
      "ogn-018-298",
      "ogn-220-298",
      "ogn-219-298",
      "ogn-095-298",
    ]);
    game.settle({ triggerOrder: "listed" });
    // Facebreaker has Hidden; mentioning that keyword does not grant it.
    // One Hidden card plus Annie's one Bonus Damage deals two, not four.
    expect(game.state.cards[attacker].damage).toBe(2);
    expect(
      game.state.events.filter((event) => event.type === "revealed").map((event) => event.card),
    ).toEqual(original);
    expect(new Set(game.state.players.p2.deck)).toEqual(new Set(original));
  });

  it("Teemo chooses exactly one local enemy before revealing the deck", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          board: [
            { cardId: "ogn-049-298" },
            { cardId: "ogn-219-298" },
            { cardId: "ogn-088-298", location: "battlefield:1" },
            { cardId: "ogn-135-298" },
          ],
        },
        p2: {
          board: [{ cardId: "ogn-121-298", location: "battlefield:0" }],
          deck: ["ogn-135-298", "ogn-220-298"],
        },
      },
      fields,
    );
    const attacker = game.id("p1", "ogn-049-298");
    const second = game.id("p1", "ogn-219-298");
    game.act("p1", { type: "move", cards: [attacker, second], destination: "battlefield:0" });
    expect(game.state.prompt).toMatchObject({ type: "targets", player: "p2" });
    const before = game.state;
    for (const targets of [
      [[attacker, second]],
      [[game.id("p1", "ogn-135-298")]],
      [[game.id("p1", "ogn-088-298")]],
      [[game.id("p2", "ogn-121-298")]],
    ]) {
      expect(game.attempt("p2", { type: "chooseTargets", targets }).ok).toBe(false);
      expect(game.state).toEqual(before);
    }
    expect(game.state.events.some((event) => event.type === "revealed")).toBe(false);
    game.act("p2", { type: "chooseTargets", targets: [[attacker]] });
    expect(game.state.events.some((event) => event.type === "revealed")).toBe(false);
    game.settle({ triggerOrder: "listed" });
    expect(game.state.cards[attacker].damage).toBe(2);
    expect(game.state.cards[second].damage).toBe(0);
    expect(game.state.events.filter((event) => event.type === "revealed")).toHaveLength(2);
  });

  it("zero Hidden cards deal no damage despite Annie's Bonus Damage", () => {
    const { game, attacker } = defending(["ogn-219-298", "ogn-095-298"]);
    game.settle({ triggerOrder: "listed" });
    expect(game.card(attacker).damage).toBe(0);
    expect(game.state.events.some((e) => e.type === "damage")).toBe(false);
    expect(game.playerTwo.state.deck).toHaveLength(2);
  });
  it("still reveals and recycles when Teemo's chosen enemy leaves", () => {
    const { game, attacker, original } = defending(["ogn-135-298", "ogn-220-298"], ["ogn-104-298"]);
    if (game.state.priority !== "p1") game.pass();
    play(game, "ogn-104-298", [[attacker]]);
    game.settle({ triggerOrder: "listed" });
    expect(game.card(attacker).zone).toBe("hand");
    expect(game.state.events.filter((e) => e.type === "revealed")).toHaveLength(2);
    expect(new Set(game.playerTwo.state.deck)).toEqual(new Set(original));
  });
  it("playing Teemo from Hidden reveals Teemo but does not inspect or reveal the deck", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["ogn-121-298"],
          board: [...runeBoard(12), { cardId: "ogn-219-298", location: "battlefield:0" }],
        },
      },
      fields,
    );
    const teemo = game.id("p1", "ogn-121-298", "hand");
    game.playerOne.power(runeIds.body);
    game.playerOne.hide(teemo, "battlefield:0");
    game.playerOne.endTurn();
    game.playerTwo.endTurn();
    game.settle({ triggerOrder: "listed" });
    const before = game.playerOne.state.deck;
    game.playerOne.play(teemo);
    game.settle({ triggerOrder: "listed" });
    expect(game.playerOne.state.deck).toEqual(before);
    expect(game.state.events.filter((e) => e.type === "revealed")).toEqual([
      expect.objectContaining({ card: teemo, cardId: "ogn-121-298", player: "p1" }),
    ]);
  });
  function hook(hand: string[] = [], deck = ["ogn-049-298", "ogn-088-298", "ogn-095-298"]) {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand,
          board: [...runeBoard(12), { cardId: "ogn-242-298" }, { cardId: "ogn-219-298" }],
          deck,
        },
      },
      fields,
    );
    const victim = game.id("p1", "ogn-219-298", "board"),
      gear = game.id("p1", "ogn-242-298"),
      original = game.playerOne.state.deck;
    game.playerOne.energy(1);
    game.playerOne.power(runeIds.order);
    game.playerOne.activate(gear, 0, { targets: [[victim]] });
    expect(game.card(gear).ready).toBe(false);
    expect(game.playerOne.state.energy).toBe(0);
    expect(game.playerOne.state.power.order).toBe(0);
    return { game, victim, original };
  }
  it("Baited Hook limits its free unit to the actual killed Might plus one", () => {
    const { game, victim, original } = hook();
    game.settle({ triggerOrder: "listed" });
    expect(game.card(victim).zone).toBe("trash");
    expect(game.state.prompt).toMatchObject({ type: "inspectDeck", options: [original[0]] });
    for (const card of original.slice(1))
      game.playerOne.expectFailure({ type: "chooseCards", cards: [card] });
    game.playerOne.chooseCards([original[0]]);
    expect(game.state.prompt?.type).toBe("finalizePlay");
    expect(new Set(game.playerOne.state.deck)).toEqual(new Set(original.slice(1)));
    game.playerOne.play(original[0]);
    expect(game.card(original[0])).toMatchObject({ zone: "board", ready: false });
    expect(game.playerOne.state.energy).toBe(0);
  });
  it("reads the sacrificed unit's Might after reactions resolve", () => {
    const { game, victim, original } = hook(["ogn-207-298"]);
    play(game, "ogn-207-298", [[victim]]);
    game.settle({ triggerOrder: "listed" });
    expect(game.state.prompt).toMatchObject({ type: "inspectDeck", options: original.slice(0, 2) });
    game.playerOne.chooseCards([original[1]]);
    game.playerOne.play(original[1]);
    expect(game.card(original[1]).zone).toBe("board");
  });
  it.each(["ogs-020-024", "ogn-104-298"])(
    "has no eligible unit when %s prevents the sacrifice",
    (reaction) => {
      const { game, victim, original } = hook([reaction]);
      play(game, reaction, [[victim]]);
      game.settle({ triggerOrder: "listed" });
      expect(game.card(victim).zone).toBe(reaction === "ogs-020-024" ? "board" : "hand");
      expect(game.state.prompt).toBeUndefined();
      expect(game.state.pendingPlays ?? []).toEqual([]);
      expect(new Set(game.playerOne.state.deck)).toEqual(new Set(original));
      expect(game.state.events.some((e) => e.type === "lookedAtDeck")).toBe(true);
    },
  );
  it("still offers Nocturne's own replacement after a prevented sacrifice", () => {
    const { game, victim, original } = hook(["ogs-020-024"], ["ogn-194-298", "ogn-049-298"]);
    play(game, "ogs-020-024", [[victim]]);
    game.settle({ triggerOrder: "listed" });
    game.playerOne.inspectReplacement(original[0], "play");
    expect(game.state.prompt?.type).toBe("finalizePlay");
    expect(game.playerOne.state.deck).toEqual([original[1]]);
    game.playerOne.power(runeIds.fury);
    game.playerOne.play(original[0]);
    expect(game.card(original[0]).zone).toBe("board");
  });
  it("Baited Hook has no eligible unit when its victim dies before the ability resolves", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["ogn-133-298"],
          board: [
            ...runeBoard(12),
            { cardId: "ogn-242-298" },
            { cardId: "ogn-219-298", location: "battlefield:0", damage: 3 },
          ],
          deck: ["ogn-049-298", "ogn-088-298", "ogn-095-298"],
        },
      },
      fields,
    );
    const victim = game.id("p1", "ogn-219-298", "board"),
      original = game.state.players.p1.deck;
    game.energy("p1", 1);
    game.power("p1", runeIds.order);
    game.act("p1", {
      type: "activate",
      card: game.id("p1", "ogn-242-298"),
      ability: 0,
      targets: [[victim]],
    });
    play(game, "ogn-133-298");
    game.pass();
    game.pass();
    expect(game.state.cards[victim].zone).toBe("trash");
    expect(game.state.chain).toHaveLength(1);
    game.settle({ triggerOrder: "listed" });
    expect(game.state.prompt).toBeUndefined();
    expect(game.state.pendingPlays ?? []).toEqual([]);
    expect(new Set(game.state.players.p1.deck)).toEqual(new Set(original));
    expect(game.state.events.filter((e) => e.type === "killed" && e.card === victim)).toHaveLength(
      1,
    );
    expect(game.state.events.some((e) => e.type === "lookedAtDeck")).toBe(true);
  });
});
