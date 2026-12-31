import { describe, expect, it } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import type { Domain } from "@tcg/riftbound-types";
import {
  RiftboundTestEngine,
  applyAction,
  suggestedActions,
  projectGame,
} from "../../../../engine/src/index.ts";
import type { PlayerId } from "../../../../engine/src/index.ts";
const tree = "ogn-292-298";
const fields = [tree, "ogn-297-298"];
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

const stun = "ogn-050-298";
const vanguard = "ogn-219-298";
const stupefy = "ogn-095-298";
function basic(hand = [stun, stun]) {
  return new RiftboundTestEngine(
    {
      p1: { hand, board: [...resources(), { cardId: vanguard, location: "battlefield:0" }] },
      p2: { hand: ["ogn-064-298", stupefy], board: resources() },
    },
    fields,
  );
}
describe("The Dreaming Tree spell-target events", () => {
  it("puts the draw above the spell and draws only once per player per turn", () => {
    const game = basic(),
      unit = game.id("p1", vanguard, "board");
    play(game, stun, [[unit]]);
    expect(game.state.chain.map((item) => item.source.cardId)).toEqual([stun, tree]);
    expect(game.playerOne.state.deck).toHaveLength(20);
    game.pass();
    game.pass();
    expect(game.playerOne.state.deck).toHaveLength(19);
    expect(game.card(unit).stunned).toBe(false);
    game.settle({ triggerOrder: "listed" });
    expect(game.card(unit).stunned).toBe(true);
    play(game, stun, [[unit]]);
    expect(game.state.chain).toHaveLength(1);
    game.settle({ triggerOrder: "listed" });
    expect(game.playerOne.state.deck).toHaveLength(19);
    expect(projectGame(game.state).players.p1.friendlySpellTargetLocations).toEqual([
      "battlefield:0",
    ]);
  });
  it("keeps the draw and consumed first occurrence when the spell is countered", () => {
    const game = basic(),
      unit = game.id("p1", vanguard, "board");
    play(game, stun, [[unit]]);
    const original = game.id("p1", stun, "chain");
    game.pass();
    play(game, "ogn-064-298", [[original]], "p2");
    game.settle({ triggerOrder: "listed" });
    expect(game.card(unit).stunned).toBe(false);
    expect(game.card(original).zone).toBe("trash");
    expect(game.playerOne.state.deck).toHaveLength(19);
    play(game, stun, [[unit]]);
    game.settle({ triggerOrder: "listed" });
    expect(game.playerOne.state.deck).toHaveLength(19);
  });
  it("uses the target's location when chosen, even if it leaves before the draw", () => {
    const game = basic([stun, "ogn-104-298"]),
      unit = game.id("p1", vanguard, "board");
    play(game, stun, [[unit]]);
    play(game, "ogn-104-298", [[unit]]);
    game.settle({ triggerOrder: "listed" });
    expect(game.card(unit).zone).toBe("hand");
    expect(game.card(unit).stunned).toBe(false);
    expect(game.playerOne.state.deck).toHaveLength(19);
    expect(game.playerOne.state.friendlySpellTargetLocations).toEqual(["battlefield:0"]);
  });
  it("does not count units in a base or at a different battlefield", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: [stun, stun, stun],
          board: [
            ...resources(),
            { cardId: vanguard, location: "battlefield:0" },
            { cardId: "ogn-049-298", location: "battlefield:1" },
            { cardId: "ogn-044-298" },
          ],
        },
      },
      fields,
    );
    for (const id of ["ogn-044-298", "ogn-049-298"]) {
      play(game, stun, [[game.id("p1", id)]]);
      game.settle({ triggerOrder: "listed" });
      expect(game.playerOne.state.deck).toHaveLength(20);
    }
    play(game, stun, [[game.id("p1", vanguard, "board")]]);
    game.settle({ triggerOrder: "listed" });
    expect(game.playerOne.state.deck).toHaveLength(19);
  });
  it("enemy targets do not consume a player's first friendly target", () => {
    const game = new RiftboundTestEngine(
      {
        p1: { hand: [stun, stun], board: [...resources(), { cardId: vanguard }] },
        p2: { board: [{ cardId: "ogn-049-298", location: "battlefield:0" }] },
      },
      fields,
    );
    play(game, stun, [[game.id("p2", "ogn-049-298")]]);
    game.settle({ triggerOrder: "listed" });
    expect(game.playerOne.state.friendlySpellTargetLocations).toEqual([]);
    const unit = game.id("p1", vanguard, "board");
    game.playerOne.move([unit], "battlefield:0");
    play(game, stun, [[unit]]);
    game.settle({ triggerOrder: "listed" });
    expect(game.playerOne.state.deck).toHaveLength(19);
    expect(game.playerTwo.state.deck).toHaveLength(20);
  });
  it("tracks both players independently at a contested Tree, regardless of ability controller", () => {
    const game = new RiftboundTestEngine(
      {
        p1: { hand: [stupefy], board: [...resources(), { cardId: vanguard }] },
        p2: {
          hand: [stupefy],
          board: [...resources(), { cardId: "ogn-049-298", location: "battlefield:0" }],
        },
      },
      fields,
    );
    const attacker = game.id("p1", vanguard, "board"),
      defender = game.id("p2", "ogn-049-298");
    game.playerOne.move([attacker], "battlefield:0");
    play(game, stupefy, [[attacker]]);
    expect(game.state.chain.at(-1)).toMatchObject({ controller: "p2", eventPlayer: "p1" });
    play(game, stupefy, [[defender]], "p2");
    expect(game.state.chain.at(-1)).toMatchObject({ controller: "p2", eventPlayer: "p2" });
    game.settle({ triggerOrder: "listed" });
    for (const player of ["p1", "p2"] as const) {
      expect(game.asPlayer(player).state.deck).toHaveLength(18); // spell draw + Tree draw
      expect(game.asPlayer(player).state.friendlySpellTargetLocations).toEqual(["battlefield:0"]);
    }
  });
  it("lets the battlefield ability controller choose one simultaneous instance, then draws once", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["ogs-011-024"],
          board: [...resources(), { cardId: vanguard }, { cardId: "ogn-044-298" }],
        },
        p2: { board: [{ cardId: "ogn-049-298", location: "battlefield:0" }] },
      },
      fields,
    );
    const units = [game.id("p1", vanguard, "board"), game.id("p1", "ogn-044-298")];
    game.playerOne.move(units, "battlefield:0");
    play(game, "ogs-011-024", [units]);
    expect(game.state.prompt).toMatchObject({ type: "triggerSubject", player: "p2", cards: units });
    const snapshot = JSON.parse(JSON.stringify(game.state));
    const choice = { type: "chooseCards" as const, cards: [units[1]] };
    expect([...suggestedActions(game.state, "p2")]).toContainEqual(choice);
    for (const [player, cards] of [
      ["p1", [units[0]]],
      ["p2", []],
      ["p2", units],
    ] as const)
      game.asPlayer(player).expectFailure({ type: "chooseCards", cards: [...cards] });
    game.act("p2", choice);
    expect(JSON.parse(JSON.stringify(applyAction(snapshot, "p2", choice)))).toEqual(
      JSON.parse(JSON.stringify({ ok: true, state: game.state })),
    );
    expect(game.state.chain.at(-1)).toMatchObject({
      controller: "p2",
      eventPlayer: "p1",
      subject: { id: units[1] },
    });
    game.settle({ triggerOrder: "listed" });
    expect(game.playerOne.state.deck).toHaveLength(19);
    expect(game.playerTwo.state.deck).toHaveLength(20);
    for (const unit of units) expect(game.card(unit).location).toBe("p1:base");
  });
  it("resets on either player's turn, including an off-turn Reaction", () => {
    const game = basic([stun, stupefy]),
      unit = game.id("p1", vanguard, "board");
    play(game, stun, [[unit]]);
    game.settle({ triggerOrder: "listed" });
    game.playerOne.endTurn();
    game.settle({ triggerOrder: "listed" });
    expect(game.playerOne.state.friendlySpellTargetLocations).toEqual([]);
    play(game, stupefy, [[unit]], "p2");
    game.pass();
    play(game, stupefy, [[unit]]);
    game.settle({ triggerOrder: "listed" });
    expect(game.playerOne.state.deck).toHaveLength(17); // first-turn Tree + off-turn Tree + spell
    expect(game.playerTwo.state.friendlySpellTargetLocations).toEqual([]);
  });
  it("uses control, not ownership, to identify a friendly unit", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: [stun],
          board: [...resources(), { cardId: vanguard, owner: "p2", location: "battlefield:0" }],
        },
      },
      fields,
    );
    play(game, stun, [[game.id("p1", vanguard, "board")]]);
    game.settle({ triggerOrder: "listed" });
    expect(game.playerOne.state.deck).toHaveLength(19);
    expect(game.playerTwo.state.deck).toHaveLength(20);
  });
  it("rolls back target history and triggers when finalization cannot be paid", () => {
    const game = basic(),
      unit = game.id("p1", vanguard, "board");
    const action = { type: "play" as const, card: game.id("p1", stun, "hand"), targets: [[unit]] };
    const snapshot = game.state;
    game.playerOne.expectFailure(action);
    expect(game.state).toEqual(snapshot);
    play(game, stun, [[unit]]);
    game.settle({ triggerOrder: "listed" });
    expect(game.playerOne.state.deck).toHaveLength(19);
  });
  it("ignores activated and play-trigger targeting", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["ogn-051-298", stun],
          board: [
            ...resources(),
            { cardId: "ogn-267-298" },
            { cardId: vanguard, location: "battlefield:0" },
          ],
        },
      },
      fields,
    );
    const unit = game.id("p1", vanguard, "board");
    game.playerOne.activate(game.id("p1", "ogn-267-298"), 0, { targets: [[unit]] });
    game.settle({ triggerOrder: "listed" });
    play(game, "ogn-051-298");
    game.playerOne.chooseTargets([[unit]]);
    game.settle({ triggerOrder: "listed" });
    expect(game.playerOne.state.friendlySpellTargetLocations ?? []).toEqual([]);
    expect(game.playerOne.state.deck).toHaveLength(20);
    play(game, stun, [[unit]]);
    game.settle({ triggerOrder: "listed" });
    expect(game.playerOne.state.deck).toHaveLength(19);
  });
  it("still triggers for a target of an optional instruction that is later declined", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["ogn-262-298"],
          board: [...resources(), { cardId: vanguard, location: "battlefield:0" }],
        },
        p2: { board: [{ cardId: "ogn-049-298", location: "battlefield:1" }] },
      },
      fields,
    );
    const friend = game.id("p1", vanguard, "board");
    play(game, "ogn-262-298", [[game.id("p2", "ogn-049-298")], [friend]]);
    game.settle({ triggerOrder: "listed" });
    expect(game.playerOne.state.deck).toHaveLength(19);
    game.playerOne.chooseOption(1);
    expect(game.card(friend).location).toBe("battlefield:0");
  });
  it("treats a zero-target spell as no targeting event", () => {
    const game = basic(["ogs-011-024", stun]);
    play(game, "ogs-011-024", [[]]);
    game.settle({ triggerOrder: "listed" });
    expect(game.playerOne.state.friendlySpellTargetLocations).toEqual([]);
    expect(game.playerOne.state.deck).toHaveLength(20);
    play(game, stun, [[game.id("p1", vanguard, "board")]]);
    game.settle({ triggerOrder: "listed" });
    expect(game.playerOne.state.deck).toHaveLength(19);
  });
  it("does not count automatic recipients of an area effect", () => {
    const game = basic(["ogs-024-024", stun]);
    play(game, "ogs-024-024");
    game.settle({ triggerOrder: "listed" });
    expect(game.playerOne.state.friendlySpellTargetLocations).toEqual([]);
    expect(game.playerOne.state.deck).toHaveLength(20);
    play(game, stun, [[game.id("p1", vanguard, "board")]]);
    game.settle({ triggerOrder: "listed" });
    expect(game.playerOne.state.deck).toHaveLength(19);
  });
  it("does not count a player's non-target choice made while resolving a spell", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["ogn-209-298", stun],
          board: [
            ...resources(),
            { cardId: vanguard, location: "battlefield:0" },
            { cardId: "ogn-044-298", location: "battlefield:0" },
          ],
        },
      },
      fields,
    );
    play(game, "ogn-209-298");
    game.settle({ triggerOrder: "listed" });
    expect(game.state.prompt).toMatchObject({ type: "selectCards", player: "p1" });
    game.playerOne.chooseCards([game.id("p1", "ogn-044-298")]);
    game.settle({ triggerOrder: "listed" });
    expect(game.playerOne.state.friendlySpellTargetLocations).toEqual([]);
    expect(game.playerOne.state.deck).toHaveLength(20);
    play(game, stun, [[game.id("p1", vanguard, "board")]]);
    game.settle({ triggerOrder: "listed" });
    expect(game.playerOne.state.deck).toHaveLength(19);
  });
});
