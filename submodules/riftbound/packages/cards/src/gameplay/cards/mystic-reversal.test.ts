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

const reversal = "ogn-080-298",
  stupefy = "ogn-095-298",
  wall = "ogn-064-298";
function basic(original = stupefy, battlefields = fields) {
  return new RiftboundTestEngine(
    {
      p1: {
        hand: [original, wall, reversal],
        board: [...resources(), { cardId: "ogn-219-298", location: "battlefield:0" }],
      },
      p2: {
        hand: [reversal, wall],
        board: [
          ...resources(),
          { cardId: "ogn-049-298", location: "battlefield:1" },
          { cardId: "ogn-013-298" },
        ],
      },
    },
    battlefields,
  );
}
function steal(game: RiftboundTestEngine, original: string) {
  game.pass();
  play(game, reversal, [[original]], "p2");
  game.settle({ triggerOrder: "listed" });
}
describe("Mystic Reversal spell control and new choices", () => {
  it("keeps choices, transfers resolution to the new controller, and preserves ownership and finalization history", () => {
    const game = basic(),
      unit = game.id("p1", "ogn-219-298", "board");
    play(game, stupefy, [[unit]]);
    const original = game.id("p1", stupefy, "chain"),
      version = game.card(original).version;
    steal(game, original);
    expect(game.state.prompt).toMatchObject({ type: "spellChoices", player: "p2" });
    expect(game.card(original)).toMatchObject({ owner: "p1", controller: "p2", version });
    expect(game.state.chain[0]).toMatchObject({ controller: "p2", targets: [[{ id: unit }]] });
    game.playerTwo.keepChoices();
    game.settle({ triggerOrder: "listed" });
    expect(game.playerTwo.state.deck).toHaveLength(19);
    expect(game.playerOne.state.deck).toHaveLength(20);
    expect(game.playerOne.state).toMatchObject({ finalized: 1, played: 0 });
    expect(game.playerTwo.state).toMatchObject({ finalized: 1, played: 2 });
    expect(game.card(original)).toMatchObject({
      owner: "p1",
      controller: "p1",
      zone: "trash",
    });
  });
  it("makes a new Deflect target without paying play costs again and rejects invalid prompt actions atomically", () => {
    const game = basic(),
      old = game.id("p1", "ogn-219-298", "board"),
      target = game.id("p2", "ogn-013-298");
    play(game, stupefy, [[old]]);
    steal(game, game.id("p1", stupefy, "chain"));
    const before = game.state;
    game.playerTwo.expectFailure({ type: "remakeChoices", targets: [] });
    game.playerOne.expectFailure({ type: "keepChoices" });
    game.playerTwo.expectFailure({ type: "pass" });
    game.playerTwo.expectFailure({
      type: "rune",
      mode: "energy",
      card: game.id("p2", runeIds.calm, "board"),
    });
    expect(game.state).toEqual(before);
    game.playerTwo.remakeChoices([[target]]);
    expect(game.playerTwo.state.power).toEqual(before.players.p2.power);
    expect(game.playerTwo.state.energy).toBe(before.players.p2.energy);
    expect(game.state.chain[0].targets[0][0].id).toBe(target);
    game.settle({ triggerOrder: "listed" });
    expect(game.playerTwo.state.deck).toHaveLength(19);
  });
  it("can keep a now-illegal friendly target, which mistargets when the stolen spell resolves", () => {
    const game = basic("ogn-104-298"),
      unit = game.id("p1", "ogn-219-298", "board");
    play(game, "ogn-104-298", [[unit]]);
    steal(game, game.id("p1", "ogn-104-298", "chain"));
    game.playerTwo.keepChoices();
    game.settle({ triggerOrder: "listed" });
    expect(game.card(unit).zone).toBe("board");
  });
  it("transfers control without offering new choices when no legal complete choice exists", () => {
    const game = new RiftboundTestEngine(
      {
        p1: { hand: ["ogn-104-298"], board: [...resources(), { cardId: "ogn-219-298" }] },
        p2: { hand: [reversal], board: resources() },
      },
      fields,
    );
    const unit = game.id("p1", "ogn-219-298", "board");
    play(game, "ogn-104-298", [[unit]]);
    const original = game.id("p1", "ogn-104-298", "chain");
    steal(game, original);
    expect(game.state.prompt).toBeUndefined();
    expect(game.card(unit).zone).toBe("board");
    expect(game.playerTwo.state.played).toBe(2);
  });
  it("requires a complete legal target and destination replacement", () => {
    const game = basic("ogn-043-298"),
      old = game.id("p2", "ogn-049-298"),
      target = game.id("p1", "ogn-219-298", "board");
    fund(game, "ogn-043-298");
    game.playerOne.play(game.id("p1", "ogn-043-298", "hand"), {
      targets: [[old]],
      destinations: ["p2:base"],
    });
    steal(game, game.id("p1", "ogn-043-298", "chain"));
    const before = game.state;
    game.playerTwo.expectFailure({ type: "remakeChoices", targets: [[target]] });
    game.playerTwo.expectFailure({
      type: "remakeChoices",
      targets: [[target]],
      destinations: ["p2:base"],
    });
    expect(game.state).toEqual(before);
    game.playerTwo.remakeChoices([[target]], { destinations: ["p1:base"] });
    game.settle({ triggerOrder: "listed" });
    expect(game.card(target).location).toBe("p1:base");
    expect(game.card(old).location).toBe("battlefield:1");
  });
  // Radiance patch: making new decisions remakes modes, targets, and destinations
  // together, while preserving the original payment and finalization history.
  // https://playriftbound.com/en-us/news/announcements/core-rules-radiance-patch-notes-effective-october-16-2026/
  it.each([0, 1])("remakes every decision of a stolen modal spell (new mode=%s)", (mode) => {
    const command = "rad-033-167",
      gravity = "rad-062-167",
      gear = "sfd-095-221",
      game = new RiftboundTestEngine(
        {
          p1: { hand: [command], board: [...resources(), { cardId: gravity }] },
          p2: {
            hand: [reversal],
            board: [...resources(), { cardId: gravity }],
            deck: [gear, ...Array(19).fill("ogn-219-298")],
          },
        },
        fields,
      ),
      original = game.id("p1", gravity, "board"),
      replacement = game.id("p2", gravity, "board");
    fund(game, command);
    game.playerOne.play(game.id("p1", command, "hand"), {
      modes: [0],
      targets: [[original]],
      destinations: ["battlefield:0"],
    });
    steal(game, game.id("p1", command, "chain"));
    const before = game.state;
    game.playerTwo.expectFailure({ type: "remakeChoices", targets: [] });
    game.playerTwo.expectFailure({
      type: "remakeChoices",
      modes: [mode],
      targets: [[original]],
      destinations: ["battlefield:0"],
    });
    game.playerTwo.expectFailure({ type: "remakeChoices", modes: [0], targets: [[replacement]] });
    expect(game.state).toEqual(before);
    const action = {
      type: "remakeChoices" as const,
      modes: [mode],
      targets: mode === 0 ? [[replacement]] : [],
      destinations: mode === 0 ? (["battlefield:1"] as const) : [],
    };
    const resumed = applyAction(JSON.parse(JSON.stringify(before)), "p2", {
      ...action,
      destinations: [...action.destinations],
    });
    game.act("p2", { ...action, destinations: [...action.destinations] });
    expect(resumed.state).toEqual(game.state);
    expect(game.state.players.p2.energy).toBe(before.players.p2.energy);
    expect(game.state.players.p2.power).toEqual(before.players.p2.power);
    expect(game.state.players.p1.finalized).toBe(1);
    expect(game.state.players.p2.finalized).toBe(1);
    game.settle({ triggerOrder: "listed" });
    expect(game.state.cards[original].location).toBe("p1:base");
    if (mode === 0) {
      expect(game.state.cards[replacement].location).toBe("battlefield:1");
      expect(game.state.prompt).toBeUndefined();
    } else {
      expect(game.state.cards[replacement].location).toBe("p2:base");
      expect(game.state.prompt).toMatchObject({ type: "inspectDeck", player: "p2" });
      game.playerTwo.chooseCards([game.id("p2", gear, "deck")]);
      game.settle({ triggerOrder: "listed" });
      expect(game.state.players.p2.hand.map((id) => game.state.cards[id].cardId)).toEqual([gear]);
    }
  });
  it.each([false, true])(
    "only remaking choices fires targeting events again (remake=%s)",
    (remake) => {
      const game = new RiftboundTestEngine(
        {
          p1: { hand: [stupefy], board: resources() },
          p2: {
            hand: [reversal],
            board: [...resources(), { cardId: "ogn-049-298", location: "battlefield:0" }],
          },
        },
        ["ogn-292-298", fields[1]],
      );
      const unit = game.id("p2", "ogn-049-298");
      play(game, stupefy, [[unit]]);
      steal(game, game.id("p1", stupefy, "chain"));
      game.act(
        "p2",
        remake ? { type: "remakeChoices", targets: [[unit]] } : { type: "keepChoices" },
      );
      expect(game.state.chain.map((item) => item.source.cardId)).toEqual(
        remake ? [stupefy, "ogn-292-298"] : [stupefy],
      );
      game.settle({ triggerOrder: "listed" });
      expect(game.playerTwo.state.deck).toHaveLength(remake ? 18 : 19);
    },
  );
  it("can redirect a counterspell to the currently resolving Reversal, making the counter mistarget later", () => {
    const game = basic();
    play(game, stupefy, [[game.id("p1", "ogn-219-298", "board")]]);
    const original = game.id("p1", stupefy, "chain");
    play(game, wall, [[original]]);
    steal(game, game.id("p1", wall, "chain"));
    const resolving = game.id("p2", reversal, "chain");
    game.playerTwo.remakeChoices([[resolving]]);
    game.settle({ triggerOrder: "listed" });
    expect(game.playerOne.state.deck).toHaveLength(19);
    expect(game.playerTwo.state.deck).toHaveLength(20);
  });
  it.each(["reversal", "original"])(
    "countering the %s before Reversal resolves prevents control transfer",
    (counter) => {
      const game = basic();
      play(game, stupefy, [[game.id("p1", "ogn-219-298", "board")]]);
      const original = game.id("p1", stupefy, "chain");
      game.pass();
      play(game, reversal, [[original]], "p2");
      game.pass();
      play(game, wall, [[counter === "reversal" ? game.id("p2", reversal, "chain") : original]]);
      game.settle({ triggerOrder: "listed" });
      expect(game.state.prompt).toBeUndefined();
      expect(game.state.events.some((e) => e.type === "controlChanged")).toBe(false);
      expect(game.playerOne.state.deck).toHaveLength(counter === "reversal" ? 19 : 20);
    },
  );
  it("can steal another Reversal while preserving each spell's owner", () => {
    const game = basic();
    play(game, stupefy, [[game.id("p1", "ogn-219-298", "board")]]);
    const original = game.id("p1", stupefy, "chain");
    game.pass();
    play(game, reversal, [[original]], "p2");
    const enemy = game.id("p2", reversal, "chain");
    game.pass();
    play(game, reversal, [[enemy]]);
    game.settle({ triggerOrder: "listed" });
    expect(game.state.prompt).toMatchObject({ type: "spellChoices", player: "p1" });
    game.playerOne.keepChoices();
    game.settle({ triggerOrder: "listed" });
    expect(game.state.prompt).toMatchObject({ type: "spellChoices", player: "p1" });
    game.playerOne.keepChoices();
    game.settle({ triggerOrder: "listed" });
    expect(game.playerOne.state.deck).toHaveLength(19);
    expect(game.card(enemy)).toMatchObject({ owner: "p2", controller: "p2", zone: "trash" });
  });
  it("serializes its pending choice and suggests complete actions that replay identically", () => {
    const game = basic();
    play(game, stupefy, [[game.id("p1", "ogn-219-298", "board")]]);
    steal(game, game.id("p1", stupefy, "chain"));
    const state = game.state,
      restored = JSON.parse(JSON.stringify(state));
    const actions = [...suggestedActions(state, "p2")];
    expect(actions).toContainEqual({ type: "keepChoices" });
    expect(actions.some((a) => a.type === "remakeChoices")).toBe(true);
    for (const action of actions) {
      const actual = applyAction(state, "p2", action),
        replay = applyAction(restored, "p2", action);
      expect(actual.ok).toBe(true);
      expect(JSON.parse(JSON.stringify(actual))).toEqual(JSON.parse(JSON.stringify(replay)));
    }
  });
  it("preserves a Hidden spell's original battlefield restriction after control changes", () => {
    const game = basic("ogn-057-298"),
      unit = game.id("p1", "ogn-219-298", "board"),
      elsewhere = game.id("p2", "ogn-049-298");
    const spell = game.id("p1", "ogn-057-298", "hand");
    game.playerOne.power(runeIds.mind, 1);
    game.playerOne.hide(spell, "battlefield:0");
    game.playerOne.endTurn();
    game.settle({ triggerOrder: "listed" });
    game.playerTwo.endTurn();
    game.settle({ triggerOrder: "listed" });
    game.playerOne.play(spell, { targets: [[unit]] });
    steal(game, spell);
    const before = game.state;
    game.playerTwo.expectFailure({ type: "remakeChoices", targets: [[elsewhere]] });
    expect(game.state).toEqual(before);
    expect(
      [...suggestedActions(game.state, "p2")].filter((a) => a.type === "remakeChoices"),
    ).toEqual([{ type: "remakeChoices", targets: [[unit]], destinations: [] }]);
    game.playerTwo.remakeChoices([[unit]]);
    game.settle({ triggerOrder: "listed" });
    expect(game.card(spell).zone).toBe("trash");
  });
  it("preserves Kai'Sa's delayed recycling to the original owner's deck", () => {
    const ray = "ogn-009-298",
      kaisa = "ogn-112-298";
    const game = new RiftboundTestEngine(
      {
        p1: { points: 1, trash: [ray], board: [...resources(), { cardId: kaisa }] },
        p2: {
          hand: [reversal],
          board: [...resources(), { cardId: "ogn-088-298", location: "battlefield:1" }],
        },
      },
      fields,
    );
    game.playerOne.move([game.id("p1", kaisa)], "battlefield:0");
    game.pass();
    game.pass();
    const spell = game.id("p1", ray, "trash"),
      unit = game.id("p2", "ogn-088-298");
    game.playerOne.chooseTargets([[spell]]);
    game.settle({ triggerOrder: "listed" });
    game.playerOne.power(runeIds.fury, 1);
    game.playerOne.play(spell, { targets: [[unit]] });
    steal(game, spell);
    expect(game.card(spell)).toMatchObject({ controller: "p2", recycleOnChainExit: "p1" });
    game.playerTwo.remakeChoices([[unit]]);
    game.settle({ triggerOrder: "listed" });
    expect(game.card(unit).damage).toBe(3);
    expect(game.card(spell)).toMatchObject({ zone: "deck", owner: "p1", controller: "p1" });
    expect(game.playerOne.state.deck.at(-1)).toBe(spell);
    expect(game.playerTwo.state.deck).not.toContain(spell);
  });
  it("retains the bonus already attached to the spell without finalizing it again", () => {
    const ray = "ogn-009-298";
    const game = new RiftboundTestEngine(
      {
        p1: { hand: [ray], board: [...resources(), { cardId: "ogn-032-298" }] },
        p2: {
          hand: [reversal],
          board: [...resources(), { cardId: "ogn-088-298", location: "battlefield:1" }],
        },
      },
      fields,
    );
    const unit = game.id("p2", "ogn-088-298");
    game.playerOne.activate(game.id("p1", "ogn-032-298"), 0);
    game.settle({ triggerOrder: "listed" });
    play(game, ray, [[unit]]);
    const spell = game.id("p1", ray, "chain");
    steal(game, spell);
    expect(game.state.chain[0].bonusDamage).toBe(1);
    game.playerTwo.remakeChoices([[unit]]);
    game.settle({ triggerOrder: "listed" });
    expect(game.card(unit).damage).toBe(4);
    expect(game.playerOne.state.finalized).toBe(1);
    expect(game.playerTwo.state.finalized).toBe(1);
  });
  it.each([false, true])("preserves the original optional additional payment (paid=%s)", (paid) => {
    const meditation = "ogn-048-298",
      game = basic(meditation),
      unit = game.id("p1", "ogn-219-298", "board");
    fund(game, meditation);
    game.playerOne.play(game.id("p1", meditation, "hand"), { costs: paid ? [[unit]] : [[]] });
    const spell = game.id("p1", meditation, "chain");
    steal(game, spell);
    expect(game.card(unit).ready).toBe(!paid);
    game.playerTwo.remakeChoices([]);
    game.settle({ triggerOrder: "listed" });
    expect(game.playerTwo.state.deck).toHaveLength(paid ? 18 : 19);
    expect(game.playerOne.state.deck).toHaveLength(20);
    expect(game.card(unit).ready).toBe(!paid);
  });
});
