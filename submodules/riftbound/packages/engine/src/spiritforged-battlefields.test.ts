import { describe, expect, it } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import { RiftboundTestEngine, applyAction, suggestedActions } from "./index.ts";
import type { PlayerFixture, PlayerId, Location } from "./index.ts";
const card = (n: number) => `sfd-${String(n).padStart(3, "0")}-221`;
const unit = "ogn-219-298",
  big = "ogn-088-298",
  spell = "ogn-058-298",
  gear = "sfd-095-221";
const runes = {
  fury: "ogn-007-298",
  calm: "ogn-042-298",
  mind: "ogn-089-298",
  body: "ogn-126-298",
  chaos: "ogn-166-298",
  order: "ogn-214-298",
};
const resources = () =>
  Object.values(runes).flatMap((cardId) => Array.from({ length: 10 }, () => ({ cardId })));
function setup(field: number, p1: PlayerFixture = {}, p2: PlayerFixture = {}) {
  return new RiftboundTestEngine(
    {
      p1: { ...p1, board: [...resources(), ...(p1.board ?? [])] },
      p2: { ...p2, board: [...resources(), ...(p2.board ?? [])] },
    },
    [card(field), "ogn-278-298"],
  );
}

function conquer(
  game: RiftboundTestEngine,
  player: PlayerId = "p1",
  ids = [game.id(player, unit)],
  location: Location = "battlefield:0",
) {
  game.asPlayer(player).move(ids, location);
  game.pass();
  game.pass();
}
function play(game: RiftboundTestEngine, id: string, targets: string[][], player: PlayerId = "p1") {
  const cost = getGameplayCard(id).cost;
  game.asPlayer(player).energy(cost.energy);
  if (cost.power) game.asPlayer(player).power(runes[cost.domains[0]], cost.power);
  game.asPlayer(player).play(game.id(player, id, "hand"), { targets });
  game.settle({ triggerOrder: "listed" });
}
function nextTurn(game: RiftboundTestEngine) {
  game.asPlayer(game.state.turnPlayer).endTurn();
  game.settle({ triggerOrder: "listed" });
}
function accept(game: RiftboundTestEngine, targets: string[][] = []) {
  expect(game.state.prompt?.type).toBe("targets");
  game.asPlayer(game.state.prompt!.player).chooseTargets(targets, { payCost: true });
}
const events = (game: RiftboundTestEngine, type: string) =>
  game.state.events.filter((e) => e.type === type);

describe("Minefield puts deck cards in trash without discarding or killing", () => {
  it.each([2, 3])("moves two cards without burnout from a %i-card deck", (length) => {
    const game = setup(212, {
      deck: ["ogn-182-298", "ogn-006-298", spell].slice(0, length),
      board: [{ cardId: unit }, { cardId: "ogn-202-298", ready: false }],
    });
    const top = game.playerOne.state.deck.slice(0, 2);
    conquer(game);
    game.settle({ triggerOrder: "listed" });
    expect(game.playerOne.state.trash).toEqual(top);
    expect(events(game, "trashed").map((e) => e.card)).toEqual(top);
    expect(game.playerOne.state.deck).toHaveLength(Math.max(0, length - 2));
    expect(game.playerOne.state.points).toBe(1);
    for (const type of ["discarded", "killed", "draw", "burnout"])
      expect(events(game, type)).toEqual([]);
    expect(game.card(game.id("p1", "ogn-202-298")).ready).toBe(false);
  });
  it("finishes a short transfer by recycling the card it just put in trash", () => {
    const game = setup(212, { deck: [gear], board: [{ cardId: unit }] });
    const top = game.playerOne.state.deck[0];
    conquer(game);
    game.settle({ triggerOrder: "listed" });
    expect(events(game, "trashed").map((e) => e.card)).toEqual([top, top]);
    expect(game.playerOne.state.deck).toEqual([]);
    expect(game.playerOne.state.trash).toEqual([top]);
    expect(events(game, "burnout")).toHaveLength(1);
    expect(game.playerTwo.state.points).toBe(1);
    expect(game.state.winner).toBeUndefined();
  });
  it("recycles the existing trash when beginning with an empty deck", () => {
    const game = setup(212, { deck: [], trash: [gear, spell], board: [{ cardId: unit }] });
    const trash = game.playerOne.state.trash;
    conquer(game);
    game.settle({ triggerOrder: "listed" });
    expect(game.playerOne.state.trash).toEqual(expect.arrayContaining(trash));
    expect(events(game, "trashed")).toHaveLength(2);
    expect(events(game, "burnout")).toHaveLength(1);
    expect(game.playerTwo.state.points).toBe(1);
    expect(game.playerOne.state.hand).toEqual([]);
  });
  it("repeatedly burns out to an immediate loss when deck and trash are empty", () => {
    const game = setup(212, { deck: [], board: [{ cardId: unit }] }, { points: 6 });
    conquer(game);
    game.settle({ triggerOrder: "listed" });
    expect(events(game, "burnout")).toHaveLength(2);
    expect(events(game, "trashed")).toEqual([]);
    expect(game.state.winner).toBe("p2");
    expect(game.playerTwo.state.points).toBe(8);
    expect(events(game, "won")).toHaveLength(1);
  });
  it.each([false, true])(
    "applies Tianna to the first burnout but not an empty sequence (%s)",
    (empty) => {
      const game = setup(212, {
        deck: empty ? [] : [gear],
        board: [{ cardId: unit }, { cardId: "sfd-060-221", location: "battlefield:1" }],
      });
      conquer(game);
      game.settle({ triggerOrder: "listed" });
      expect(game.playerTwo.state.points).toBe(empty ? 8 : 0);
      expect(events(game, "burnout")).toHaveLength(empty ? 9 : 1);
      expect(game.state.winner).toBe(empty ? "p2" : undefined);
    },
  );
  it("uses the conquering player even at the opponent's battlefield", () => {
    const game = setup(212, {}, { board: [{ cardId: unit }], deck: [spell, gear, unit, big] });
    nextTurn(game);
    const top = game.playerTwo.state.deck.slice(0, 2);
    conquer(game, "p2");
    game.settle({ triggerOrder: "listed" });
    expect(game.playerTwo.state.trash).toEqual(top);
    expect(game.playerOne.state.trash).toEqual([]);
  });
  it("uses the top cards when the trigger resolves after a draw response", () => {
    const game = setup(212, { hand: [spell], deck: [gear, unit, big], board: [{ cardId: unit }] });
    const before = game.playerOne.state.deck;
    conquer(game);
    play(game, spell, [[game.id("p1", unit)]]);
    expect(game.playerOne.state.hand).toContain(before[0]);
    expect(game.playerOne.state.trash).toEqual(expect.arrayContaining(before.slice(1)));
    expect(events(game, "trashed").map((e) => e.card)).toEqual(before.slice(1));
  });
});

describe("Ravenbloom Conservatory triggers once when its controller defends", () => {
  it("reveals and takes a spell without drawing, even with multiple defenders", () => {
    const game = setup(
      215,
      { board: [{ cardId: big }] },
      {
        deck: [spell, gear],
        board: [
          { cardId: unit, location: "battlefield:0" },
          { cardId: unit, location: "battlefield:0" },
        ],
      },
    );
    const top = game.playerTwo.state.deck[0];
    game.playerOne.move([game.id("p1", big)], "battlefield:0");
    game.settle({ triggerOrder: "listed" });
    expect(game.playerTwo.state.hand).toEqual([top]);
    expect(events(game, "revealed").map((e) => e.card)).toContain(top);
    expect(events(game, "lookedAtDeck")).toEqual([]);
    expect(events(game, "revealedDeck")).toHaveLength(1);
    expect(events(game, "draw")).toEqual([]);
  });
  it("recycles a non-spell without revealing its new position", () => {
    const game = setup(
      215,
      { board: [{ cardId: big }] },
      { deck: [gear, spell, unit], board: [{ cardId: unit, location: "battlefield:0" }] },
    );
    const top = game.playerTwo.state.deck[0];
    game.playerOne.move([game.id("p1", big)], "battlefield:0");
    game.settle({ triggerOrder: "listed" });
    expect(game.playerTwo.state.hand).toEqual([]);
    expect(game.playerTwo.state.deck).toContain(top);
    expect(events(game, "recycled")).toHaveLength(1);
    expect(events(game, "recycled")[0].card).toBeUndefined();
    expect(events(game, "revealed").map((e) => e.card)).toEqual([top]);
  });
  it("does nothing to an empty deck without burning out", () => {
    const game = setup(
      215,
      { board: [{ cardId: big }] },
      { deck: [], board: [{ cardId: unit, location: "battlefield:0" }] },
    );
    game.playerOne.move([game.id("p1", big)], "battlefield:0");
    game.settle({ triggerOrder: "listed" });
    expect(events(game, "burnout")).toEqual([]);
    expect(game.playerTwo.state.hand).toEqual([]);
  });
  it("does not trigger from attacking or conquering an open battlefield", () => {
    const game = setup(215, { board: [{ cardId: unit }], deck: [spell] });
    conquer(game);
    game.settle({ triggerOrder: "listed" });
    expect(events(game, "revealedDeck")).toEqual([]);
    expect(game.playerOne.state.hand).toEqual([]);
  });
  it("still resolves if the sole defender leaves in response", () => {
    const game = setup(
      215,
      { board: [{ cardId: big }] },
      {
        hand: ["ogn-104-298"],
        deck: [spell],
        board: [{ cardId: unit, location: "battlefield:0" }],
      },
    );
    const top = game.playerTwo.state.deck[0];
    game.playerOne.move([game.id("p1", big)], "battlefield:0");
    expect(game.state.priority).toBe("p2");
    play(game, "ogn-104-298", [[game.id("p2", unit)]], "p2");
    expect(game.playerTwo.state.hand).toContain(top);
    expect(events(game, "revealedDeck")).toHaveLength(1);
  });
  it("offers an inspection replacement for a revealed Shaco instead of recycling it", () => {
    const game = setup(
      215,
      { board: [{ cardId: big }] },
      { deck: ["ogn-194-298", spell], board: [{ cardId: unit, location: "battlefield:0" }] },
    );
    const top = game.playerTwo.state.deck[0];
    game.playerOne.move([game.id("p1", big)], "battlefield:0");
    game.settle({ triggerOrder: "listed" });
    expect(game.state.prompt?.type).toBe("inspectReplacement");
    game.playerTwo.inspectReplacement(top, "banish");
    game.settle({ triggerOrder: "listed" });
    expect(game.card(top).zone).toBe("banished");
    expect(events(game, "recycled")).toEqual([]);
  });
});

describe("Seat of Power counts other controlled battlefields", () => {
  it.each([false, true])(
    "excludes itself and counts the other field only when controlled (%s)",
    (controls) => {
      const game = setup(217, {
        board: [
          { cardId: unit },
          ...(controls ? [{ cardId: big, location: "battlefield:1" as const }] : []),
        ],
      });
      conquer(game);
      game.settle({ triggerOrder: "listed" });
      expect(game.playerOne.state.hand).toHaveLength(controls ? 1 : 0);
      expect(events(game, "draw")).toHaveLength(controls ? 1 : 0);
    },
  );
  it("does not count an enemy-controlled battlefield", () => {
    const game = setup(
      217,
      { board: [{ cardId: unit }] },
      { board: [{ cardId: big, location: "battlefield:1" }] },
    );
    conquer(game);
    game.settle({ triggerOrder: "listed" });
    expect(game.playerOne.state.hand).toEqual([]);
  });
  it("does not draw on holding", () => {
    const game = setup(217, {
      board: [
        { cardId: unit, location: "battlefield:0" },
        { cardId: big, location: "battlefield:1" },
      ],
    });
    nextTurn(game);
    nextTurn(game);
    expect(game.playerOne.state.hand).toHaveLength(1);
  });
});

describe("Sunken Temple checks Mighty at conquest", () => {
  it("includes an attached Equipment's Might bonus", () => {
    const game = setup(218, { board: [{ cardId: unit }, { cardId: gear }] });
    game.playerOne.power(runes.body);
    game.playerOne.activate(game.id("p1", gear), 0, { targets: [[game.id("p1", unit)]] });
    game.settle({ triggerOrder: "listed" });
    game.playerOne.energy(1);
    conquer(game);
    accept(game);
    game.settle({ triggerOrder: "listed" });
    expect(game.playerOne.state.hand).toHaveLength(1);
  });
  it.each([0, 1])("uses current Might at the 4/5 boundary (buff %i)", (buff) => {
    const game = setup(218, { board: [{ cardId: unit, buff }] });
    game.playerOne.energy(1);
    conquer(game);
    if (buff) {
      accept(game);
      game.settle({ triggerOrder: "listed" });
    }
    expect(game.playerOne.state.hand).toHaveLength(buff);
    expect(game.playerOne.state.energy).toBe(1 - buff);
  });
  it("ignores a Mighty unit at another location", () => {
    const game = setup(218, {
      board: [{ cardId: unit }, { cardId: big, location: "battlefield:1" }],
    });
    conquer(game);
    game.settle({ triggerOrder: "listed" });
    expect(game.state.prompt).toBeUndefined();
    expect(game.playerOne.state.hand).toEqual([]);
  });
  it("triggers only once for multiple Mighty conquerors and may be declined", () => {
    const game = setup(218, { board: [{ cardId: big }, { cardId: big }] });
    conquer(
      game,
      "p1",
      Object.values(game.state.cards)
        .filter((c) => c.cardId === big && c.zone === "board")
        .map((c) => c.id),
    );
    game.playerOne.chooseTargets([], { payCost: false });
    game.settle({ triggerOrder: "listed" });
    expect(game.state.prompt).toBeUndefined();
    expect(game.state.chain).toEqual([]);
    expect(game.playerOne.state.hand).toEqual([]);
  });
  it("requires payment and retains the trigger after the Mighty unit returns to hand", () => {
    const game = setup(218, { hand: ["ogn-104-298"], board: [{ cardId: big }] });
    const id = game.id("p1", big);
    conquer(game, "p1", [id]);
    game.playerOne.expectFailure({ type: "chooseTargets", targets: [], payCost: true });
    game.playerOne.energy(1);
    accept(game);
    play(game, "ogn-104-298", [[id]]);
    expect(game.playerOne.state.hand).toContain(id);
    expect(events(game, "draw")).toHaveLength(1);
  });
});

describe("The Papertree channels for each player on hold", () => {
  it.each(["p1", "p2"] as const)("channels for both players when %s holds", (player) => {
    const fixture = {
      runeDeck: Array(6).fill(runes.calm),
      board: [{ cardId: unit, location: "battlefield:0" as const }],
    };
    const game = setup(
      219,
      player === "p1" ? fixture : { runeDeck: Array(6).fill(runes.calm) },
      player === "p2" ? fixture : { runeDeck: Array(6).fill(runes.calm) },
    );
    const initial = { p1: game.playerOne.state.runeDeck, p2: game.playerTwo.state.runeDeck };
    nextTurn(game);
    if (player === "p1") nextTurn(game);
    const own = initial[player][0],
      opponent = player === "p1" ? "p2" : "p1",
      opponentIndex = player === "p1" ? 2 : 0;
    expect(game.card(own)).toMatchObject({ zone: "board", ready: false });
    expect(game.card(initial[opponent][opponentIndex])).toMatchObject({
      zone: "board",
      ready: false,
    });
    expect(events(game, "channel").filter((e) => e.player === player)).toHaveLength(3);
  });
  it("still channels for the opponent when the holder's rune deck is empty", () => {
    const game = setup(
      219,
      { runeDeck: [], board: [{ cardId: unit, location: "battlefield:0" }] },
      { runeDeck: Array(4).fill(runes.calm) },
    );
    nextTurn(game);
    nextTurn(game);
    expect(events(game, "channel").filter((e) => e.player === "p2")).toHaveLength(3);
    expect(events(game, "burnout")).toEqual([]);
  });
  it("does not channel from conquest", () => {
    const game = setup(
      219,
      { runeDeck: [runes.calm], board: [{ cardId: unit }] },
      { runeDeck: [runes.calm] },
    );
    conquer(game);
    game.settle({ triggerOrder: "listed" });
    expect(events(game, "channel")).toEqual([]);
  });
});

describe("Veiled Temple readies a targeted gear and optionally detaches Equipment", () => {
  it("ignores a target that sacrifices itself before resolution", () => {
    const game = setup(221, { board: [{ cardId: unit }, { cardId: "sfd-t03" }] });
    const target = game.id("p1", "sfd-t03");
    conquer(game);
    accept(game, [[target]]);
    game.playerOne.activate(target, 0, { costs: [[target]] });
    game.settle({ triggerOrder: "listed" });
    expect(game.card(target).zone).toBe("removed");
    expect(game.state.prompt).toBeUndefined();
    expect(events(game, "readied").some((e) => e.card === target)).toBe(false);
  });
  it("detaches from the current host after Equipment is reattached in response", () => {
    const game = setup(221, {
      hand: [card(11)],
      board: [{ cardId: unit }, { cardId: big }, { cardId: gear, ready: false }],
    });
    const target = game.id("p1", gear),
      first = game.id("p1", unit),
      second = game.id("p1", big);
    game.playerOne.power(runes.body);
    game.playerOne.activate(target, 0, { targets: [[first]] });
    game.settle({ triggerOrder: "listed" });
    conquer(game);
    accept(game, [[target]]);
    play(game, card(11), [[second], [target]]);
    game.playerOne.chooseOption(0);
    game.settle({ triggerOrder: "listed" });
    expect(game.card(target).attachedTo?.id).toBe(second);
    expect(game.state.prompt?.type).toBe("choice");
    game.playerOne.chooseOption(1);
    game.settle({ triggerOrder: "listed" });
    expect(game.card(target).attachedTo).toBeUndefined();
    expect(events(game, "detached").at(-1)?.source).toBe(second);
  });
  it("readies ordinary friendly gear without offering detachment", () => {
    const game = setup(
      221,
      { board: [{ cardId: unit }, { cardId: "sfd-t03", ready: false }] },
      { board: [{ cardId: gear }] },
    );
    const target = game.id("p1", "sfd-t03");
    conquer(game);
    game.playerOne.expectFailure({
      type: "chooseTargets",
      targets: [[game.id("p2", gear)]],
      payCost: true,
    });
    accept(game, [[target]]);
    game.settle({ triggerOrder: "listed" });
    expect(game.card(target).ready).toBe(true);
    expect(game.state.prompt).toBeUndefined();
  });
  it.each([0, 1])("chooses detachment on resolution (option %i)", (option) => {
    const game = setup(221, { board: [{ cardId: unit }, { cardId: gear, ready: false }] });
    const target = game.id("p1", gear),
      host = game.id("p1", unit);
    game.playerOne.power(runes.body);
    game.playerOne.activate(target, 0, { targets: [[host]] });
    game.settle({ triggerOrder: "listed" });
    conquer(game);
    expect([...suggestedActions(game.state, "p1")]).toContainEqual(
      expect.objectContaining({ type: "chooseTargets", targets: [[target]] }),
    );
    accept(game, [[target]]);
    expect(game.card(target).ready).toBe(false);
    game.settle({ triggerOrder: "listed" });
    expect(game.card(target).ready).toBe(true);
    expect(game.state.prompt?.type).toBe("choice");
    const state = game.state,
      action = { type: "chooseOption" as const, option };
    const replay = applyAction(JSON.parse(JSON.stringify(state)), "p1", action);
    game.act("p1", action);
    expect(replay.ok).toBe(true);
    if (replay.ok)
      expect(JSON.parse(JSON.stringify(replay.state))).toEqual(
        JSON.parse(JSON.stringify(game.state)),
      );
    game.settle({ triggerOrder: "listed" });
    if (option) {
      expect(game.card(target).attachedTo).toBeUndefined();
      expect(game.card(target).location).toBe("p1:base");
      expect(events(game, "moved").some((e) => e.card === target)).toBe(false);
    } else expect(game.card(target).attachedTo?.id).toBe(host);
  });
  it("can decline without readying or detaching", () => {
    const game = setup(221, { board: [{ cardId: unit }, { cardId: gear, ready: false }] });
    conquer(game);
    game.playerOne.chooseTargets([], { payCost: false });
    game.settle({ triggerOrder: "listed" });
    expect(game.card(game.id("p1", gear)).ready).toBe(false);
  });
  it("drops the trigger when no friendly gear can be chosen", () => {
    const game = setup(221, { board: [{ cardId: unit }] });
    conquer(game);
    game.settle({ triggerOrder: "listed" });
    expect(game.state.prompt).toBeUndefined();
    expect(game.state.chain).toEqual([]);
  });
});
