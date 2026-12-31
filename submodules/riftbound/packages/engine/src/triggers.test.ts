import { testRunes as runeIds, runeBoard } from "./test-fixtures.ts";
import { describe, expect, it } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import { RiftboundTestEngine } from "./index.ts";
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

describe("event-based triggers", () => {
  it("discarding Jinx from hand does not activate her board-only discard observer", () => {
    const game = new RiftboundTestEngine(
      { p1: { hand: ["ogn-003-298", "ogn-202-298"], board: runeBoard(12) } },
      fields,
    );
    play(game, "ogn-003-298");
    game.settle({ triggerOrder: "listed" });
    game.playerOne.chooseCards([game.id("p1", "ogn-202-298", "hand")]);
    expect(game.state.chain).toEqual([]);
    expect(game.state.triggers).toEqual([]);
  });
  it("Jinx triggers once for a two-card discard and again for a separate discard", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["ogn-030-298", "ogn-003-298", "ogn-219-298", "ogn-049-298", "ogn-052-298"],
          board: [...runeBoard(12), { cardId: "ogn-202-298", ready: false }],
        },
      },
      fields,
    );
    const jinx = game.id("p1", "ogn-202-298"),
      initial = game.might(jinx);
    play(game, "ogn-030-298");
    game.settle({ triggerOrder: "listed" });
    game.playerOne.chooseCards([
      game.id("p1", "ogn-219-298", "hand"),
      game.id("p1", "ogn-049-298", "hand"),
    ]);
    expect(game.state.chain).toHaveLength(1);
    game.settle({ triggerOrder: "listed" });
    expect(game.card(jinx).ready).toBe(true);
    expect(game.might(jinx)).toBe(initial + 1);
    play(game, "ogn-003-298");
    game.settle({ triggerOrder: "listed" });
    game.playerOne.chooseCards([game.id("p1", "ogn-052-298", "hand")]);
    game.settle({ triggerOrder: "listed" });
    expect(game.might(jinx)).toBe(initial + 2);
  });

  it("each Jinx observes only her controller's batch, while discarded cards retain their own triggers", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["ogn-201-298", "ogn-182-298", "ogn-219-298"],
          board: [...runeBoard(12), { cardId: "ogn-202-298", ready: false }],
        },
        p2: {
          hand: ["ogn-219-298", "ogn-049-298"],
          board: [{ cardId: "ogn-202-298", ready: false }],
        },
      },
      fields,
    );
    play(game, "ogn-201-298");
    game.settle({ triggerOrder: "listed" });
    for (const player of ["p1", "p2"] as const) {
      const jinx = game.id(player, "ogn-202-298");
      expect(game.might(jinx)).toBe(getGameplayCard("ogn-202-298").might! + 1);
      expect(game.card(jinx).ready).toBe(true);
    }
    expect(game.playerOne.state.hand).toHaveLength(5); // Four from the spell, one from Scrapheap.
    expect(game.playerTwo.state.hand).toHaveLength(4);
  });

  it("Cithria ignores her own play and gear, then buffs for another unit", () => {
    const game = new RiftboundTestEngine(
      { p1: { hand: ["ogn-139-298", "ogn-040-298", "ogn-219-298"], board: runeBoard(12) } },
      fields,
    );
    play(game, "ogn-139-298");
    game.settle({ triggerOrder: "listed" });
    const cithria = game.id("p1", "ogn-139-298");
    expect(game.card(cithria).buff).toBe(0);
    play(game, "ogn-040-298");
    game.settle({ triggerOrder: "listed" });
    expect(game.card(cithria).buff).toBe(0);
    play(game, "ogn-219-298");
    game.settle({ triggerOrder: "listed" });
    expect(game.card(cithria).buff).toBe(1);
  });

  it("Pit Crew readies for gear and Ravenbloom Student grows only after a spell resolves", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["ogn-040-298", "ogn-095-298"],
          board: [
            ...runeBoard(12),
            { cardId: "ogn-091-298", ready: false },
            { cardId: "ogn-103-298" },
          ],
        },
      },
      fields,
    );
    const crew = game.id("p1", "ogn-091-298"),
      student = game.id("p1", "ogn-103-298");
    play(game, "ogn-040-298");
    game.settle({ triggerOrder: "listed" });
    expect(game.card(crew).ready).toBe(true);
    expect(game.might(student)).toBe(2);
    play(game, "ogn-095-298", [[crew]]);
    expect(game.might(student)).toBe(2);
    game.settle({ triggerOrder: "listed" });
    expect(game.might(student)).toBe(3);
    game.playerOne.endTurn();
    expect(game.might(student)).toBe(2);
  });

  it("Darius can be the second card himself and does not trigger for later cards", () => {
    const game = new RiftboundTestEngine(
      { p1: { hand: ["ogn-040-298", "ogn-027-298", "ogn-219-298"], board: runeBoard(12) } },
      fields,
    );
    play(game, "ogn-040-298");
    play(game, "ogn-027-298");
    game.settle({ triggerOrder: "listed" });
    const darius = game.id("p1", "ogn-027-298");
    expect(game.card(darius).ready).toBe(true);
    expect(game.might(darius)).toBe(7);
    play(game, "ogn-219-298");
    game.settle({ triggerOrder: "listed" });
    expect(game.might(darius)).toBe(7);
  });

  it("Darius played third cannot trigger on himself or the fourth card", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["ogn-040-298", "ogn-219-298", "ogn-027-298", "ogn-219-298"],
          board: runeBoard(12),
        },
      },
      fields,
    );
    play(game, "ogn-040-298");
    play(game, "ogn-219-298");
    play(game, "ogn-027-298");
    game.settle({ triggerOrder: "listed" });
    const darius = game.id("p1", "ogn-027-298");
    expect(game.state.cards[darius].ready).toBe(false);
    expect(game.might(darius)).toBe(5);
    play(game, "ogn-219-298");
    game.settle({ triggerOrder: "listed" });
    expect(game.state.cards[darius].ready).toBe(false);
    expect(game.might(darius)).toBe(5);
  });

  it("countered spells never fire Ravenbloom Student's resolved-play trigger", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["ogn-095-298"],
          board: [...runeBoard(12), { cardId: "ogn-103-298" }, { cardId: "ogn-219-298" }],
        },
        p2: { hand: ["ogn-045-298"], board: runeBoard(12) },
      },
      fields,
    );
    const student = game.id("p1", "ogn-103-298"),
      spell = game.id("p1", "ogn-095-298");
    play(game, "ogn-095-298", [[game.id("p1", "ogn-219-298", "board")]]);
    game.pass();
    play(game, "ogn-045-298", [[spell]], "p2");
    game.settle({ triggerOrder: "listed" });
    expect(game.card(spell).zone).toBe("trash");
    expect(game.might(student)).toBe(2);
  });

  it("Viktor Innovator triggers on the opponent's turn without recursively counting his Recruit", () => {
    const game = new RiftboundTestEngine(
      {
        p1: { board: [{ cardId: "ogn-219-298" }] },
        p2: { hand: ["ogn-095-298"], board: [...runeBoard(12), { cardId: "ogn-117-298" }] },
      },
      fields,
    );
    const attacker = game.id("p1", "ogn-219-298", "board");
    game.playerOne.move([attacker], "battlefield:0");
    game.pass();
    play(game, "ogn-095-298", [[attacker]], "p2");
    game.settle({ triggerOrder: "listed" });
    expect(game.ids("p2", "ogn-271-298", "board")).toHaveLength(1);
  });

  it("Ember Monk sees spells played from Hidden but ignores ordinary plays", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["ogn-057-298", "ogn-095-298"],
          board: [
            ...runeBoard(12),
            { cardId: "ogn-167-298" },
            { cardId: "ogn-219-298", location: "battlefield:0" },
          ],
        },
      },
      fields,
    );
    const monk = game.id("p1", "ogn-167-298"),
      guard = game.id("p1", "ogn-219-298", "board"),
      hidden = game.id("p1", "ogn-057-298");
    const initial = game.might(monk);
    game.playerOne.power(runeIds.chaos);
    game.playerOne.hide(hidden, "battlefield:0");
    game.playerOne.endTurn();
    game.playerTwo.endTurn();
    game.settle({ triggerOrder: "listed" });
    game.playerOne.play(hidden, { targets: [[guard]] });
    game.settle({ triggerOrder: "listed" });
    expect(game.might(monk)).toBe(initial + 2);
    play(game, "ogn-095-298", [[guard]]);
    game.settle({ triggerOrder: "listed" });
    expect(game.might(monk)).toBe(initial + 2);
  });
});

describe("state-changing triggers and paid finalization", () => {
  it("stunning an enemy triggers Eclipse Herald and Radiant Dawn, but stunning it again does not", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["ogn-050-298", "ogn-050-298"],
          legend: "ogn-261-298",
          board: [...runeBoard(12), { cardId: "ogn-059-298", ready: false }],
        },
        p2: { board: [{ cardId: "ogn-219-298" }] },
      },
      fields,
    );
    const herald = game.id("p1", "ogn-059-298"),
      enemy = game.id("p2", "ogn-219-298", "board");
    play(game, "ogn-050-298", [[enemy]]);
    game.settle({ triggerOrder: "listed" });
    expect(game.state.prompt).toMatchObject({ type: "targets" });
    game.playerOne.chooseTargets([[herald]]);
    game.settle({ triggerOrder: "listed" });
    expect(game.card(herald)).toMatchObject({ ready: true, buff: 1 });
    expect(game.might(herald)).toBe(9);
    play(game, "ogn-050-298", [[enemy]]);
    game.settle({ triggerOrder: "listed" });
    expect(game.state.prompt).toBeUndefined();
    expect(game.might(herald)).toBe(9);
  });

  it("Pirate's Haven requires an actual ready and remembers its subject through reactions", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["ogn-146-298", "ogn-146-298", "ogn-146-298", "ogn-104-298"],
          board: [
            ...runeBoard(12),
            { cardId: "ogn-143-298" },
            { cardId: "ogn-219-298", ready: false },
          ],
        },
      },
      fields,
    );
    const guard = game.id("p1", "ogn-219-298", "board");
    play(game, "ogn-146-298", [[guard]]);
    game.pass();
    game.pass();
    expect(game.card(guard).ready).toBe(true);
    expect(game.state.chain).toHaveLength(1);
    play(game, "ogn-104-298", [[guard]]);
    game.settle({ triggerOrder: "listed" });
    expect(game.card(guard)).toMatchObject({ zone: "hand", modifiers: [] });
    play(game, "ogn-219-298");
    game.settle({ triggerOrder: "listed" });
    play(game, "ogn-146-298", [[guard]]);
    game.settle({ triggerOrder: "listed" });
    expect(game.might(guard)).toBe(5);
    play(game, "ogn-146-298", [[guard]]);
    game.settle({ triggerOrder: "listed" });
    expect(game.might(guard)).toBe(5);
  });

  it("Pirate's Haven triggers during Awakening only for previously exhausted units", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          board: [
            { cardId: "ogn-143-298" },
            { cardId: "ogn-219-298", ready: false },
            { cardId: "ogn-049-298" },
          ],
        },
      },
      fields,
    );
    const guard = game.id("p1", "ogn-219-298", "board"),
      poro = game.id("p1", "ogn-049-298");
    game.playerOne.endTurn();
    game.playerTwo.endTurn();
    game.settle({ triggerOrder: "listed" });
    expect(game.might(guard)).toBe(5);
    expect(game.might(poro)).toBe(getGameplayCard("ogn-049-298").might);
  });

  it("Mistfall pays power and exhausts before its ready effect can resolve", () => {
    const game = new RiftboundTestEngine(
      { p1: { board: [...runeBoard(12), { cardId: "ogn-152-298" }, { cardId: "ogn-078-298" }] } },
      fields,
    );
    const lee = game.id("p1", "ogn-078-298"),
      gear = game.id("p1", "ogn-152-298");
    game.playerOne.activate(lee, 0);
    game.settle({ triggerOrder: "listed" });
    expect(game.state.prompt).toMatchObject({ type: "targets" });
    game.playerOne.expectFailure({ type: "chooseTargets", targets: [] });
    expect(game.card(gear).ready).toBe(true);
    game.playerOne.power(runeIds.body);
    game.playerOne.chooseTargets([], { power: ["body"] });
    expect(game.card(gear).ready).toBe(false);
    expect(game.card(lee).ready).toBe(false);
    game.settle({ triggerOrder: "listed" });
    expect(game.card(lee).ready).toBe(true);
    game.playerOne.activate(lee, 0);
    game.settle({ triggerOrder: "listed" });
    game.playerOne.expectFailure({ type: "chooseTargets", targets: [] });
    game.playerOne.chooseTargets([], { payCost: false });
    expect(game.card(lee)).toMatchObject({ ready: false, buff: 2 });
  });

  it("Relentless Storm checks Might at the play event and consumes its exhaust cost before channeling", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["ogn-219-298", "ogn-088-298"],
          board: runeBoard(12),
          legend: "ogn-249-298",
          runeDeck: [runeIds.fury],
        },
      },
      fields,
    );
    play(game, "ogn-219-298");
    game.settle({ triggerOrder: "listed" });
    expect(game.state.prompt).toBeUndefined();
    play(game, "ogn-088-298");
    expect(game.state.prompt).toMatchObject({ type: "targets" });
    game.playerOne.chooseTargets([]);
    expect(game.card(game.id("p1", "ogn-249-298")).ready).toBe(false);
    expect(game.playerOne.state.runeDeck).toHaveLength(1);
    game.settle({ triggerOrder: "listed" });
    expect(game.playerOne.state.runeDeck).toHaveLength(0);
  });

  it("Wildclaw's paid buff is not refunded if the Shaman leaves before resolution", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["ogn-147-298", "ogn-104-298"],
          board: [...runeBoard(12), { cardId: "ogn-078-298", buff: 1 }],
        },
      },
      fields,
    );
    const lee = game.id("p1", "ogn-078-298"),
      shaman = game.id("p1", "ogn-147-298");
    play(game, "ogn-147-298");
    game.playerOne.chooseTargets([], { costs: [[lee]] });
    play(game, "ogn-104-298", [[shaman]]);
    game.settle({ triggerOrder: "listed" });
    expect(game.card(lee).buff).toBe(0);
    expect(game.card(shaman)).toMatchObject({ zone: "hand", buff: 0 });
  });
});

describe("death and phase trigger boundaries", () => {
  it.each([false, true])(
    "Viktor Leader must survive simultaneous deaths to observe them (dies=%s)",
    (dies) => {
      const game = new RiftboundTestEngine(
        {
          p1: {
            hand: ["ogn-123-298"],
            board: [
              ...runeBoard(12),
              { cardId: "ogn-246-298", location: dies ? "battlefield:0" : "p1:base" },
              { cardId: "ogn-219-298", location: "battlefield:0" },
            ],
          },
        },
        fields,
      );
      play(game, "ogn-123-298");
      game.settle({ triggerOrder: "listed" });
      expect(game.ids("p1", "ogn-271-298", "board")).toHaveLength(dies ? 0 : 1);
    },
  );

  it("Viktor Leader ignores Recruit deaths and Vanguard Helm sees pre-death buffs", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["ogn-229-298", "ogn-229-298"],
          board: [
            ...runeBoard(12),
            { cardId: "ogn-246-298" },
            { cardId: "ogn-228-298" },
            { cardId: "ogn-219-298", buff: 1 },
            { cardId: "ogn-271-298" },
          ],
        },
      },
      fields,
    );
    const victim = game.id("p1", "ogn-219-298", "board"),
      viktor = game.id("p1", "ogn-246-298"),
      recruit = game.id("p1", "ogn-271-298");
    play(game, "ogn-229-298", [[recruit]]);
    game.settle({ triggerOrder: "listed" });
    expect(game.ids("p1", "ogn-271-298", "board")).toHaveLength(0);
    play(game, "ogn-229-298", [[victim]]);
    game.settle({ triggerOrder: "listed" });
    expect(game.state.prompt).toMatchObject({ type: "targets" });
    game.playerOne.chooseTargets([[viktor]]);
    game.settle({ triggerOrder: "listed" });
    expect(game.card(viktor).buff).toBe(1);
    expect(game.ids("p1", "ogn-271-298", "board")).toHaveLength(1);
  });

  it("Sona's battlefield condition is checked when the turn ends, not after a reaction returns her", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["ogn-104-298"],
          board: [...runeBoard(12), { cardId: "ogn-073-298", location: "battlefield:0" }],
        },
      },
      fields,
    );
    const sona = game.id("p1", "ogn-073-298");
    game.playerOne.energy(4);
    game.playerOne.endTurn();
    const exhausted = Object.values(game.state.cards)
      .filter(
        (card) =>
          card.controller === "p1" &&
          card.zone === "board" &&
          !card.ready &&
          getGameplayCard(card.cardId).kind === "rune",
      )
      .slice(0, 4)
      .map((card) => card.id);
    expect(game.state.prompt?.type).toBe("targets");
    game.playerOne.chooseTargets([exhausted]);
    game.playerOne.play(game.id("p1", "ogn-104-298"), { targets: [[sona]] });
    game.settle({ triggerOrder: "listed" });
    expect(game.card(sona).zone).toBe("hand");
    expect(exhausted.every((id) => game.card(id).ready)).toBe(true);
  });

  it("Loose Cannon checks hand size during resolution after a reaction draws cards", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["ogn-048-298"],
          board: [...runeBoard(12), { cardId: "ogn-219-298" }],
          legend: "ogn-251-298",
        },
      },
      fields,
    );
    game.playerOne.endTurn();
    game.playerTwo.endTurn();
    const before = game.playerOne.state.deck.length;
    fund(game, "ogn-048-298");
    game.playerOne.play(game.id("p1", "ogn-048-298"), {
      costs: [[game.id("p1", "ogn-219-298", "board")]],
    });
    game.settle({ triggerOrder: "listed" });
    expect(game.playerOne.state.hand).toHaveLength(3); // Two from the reaction, one normal turn draw.
    expect(game.playerOne.state.deck).toHaveLength(before - 3);
  });
});
