import { testRunes, runeBoard } from "../../../../engine/src/index.ts";
import { describe, expect, it } from "vitest";
import { expectTankAssignment } from "../testing/keywords.ts";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import {
  RiftboundTestEngine,
  applyAction,
  might,
  projectGame,
} from "../../../../engine/src/index.ts";
import type { PlayerFixture, PlayerId } from "../../../../engine/src/index.ts";
const rell = "sfd-024-221",
  unit = "ogn-219-298";
const runes = testRunes;
function setup(p1: PlayerFixture, p2: PlayerFixture = {}, withRell = true) {
  const resources = () => runeBoard(12);
  return new RiftboundTestEngine(
    {
      p1: {
        ...p1,
        board: [...resources(), ...(withRell ? [{ cardId: rell }] : []), ...(p1.board ?? [])],
      },
      p2: {
        ...p2,
        board: [
          ...resources(),
          { cardId: "ogn-088-298", location: "battlefield:0" },
          ...(p2.board ?? []),
        ],
      },
    },
    ["ogn-278-298", "ogn-297-298"],
  );
}
function settle(game: RiftboundTestEngine) {
  game.settle({ triggerOrder: "listed", maxActions: 100 });
}
function play(
  game: RiftboundTestEngine,
  card: string,
  targets: string[][] = [],
  player: PlayerId = "p1",
) {
  const cost = getGameplayCard(card).cost;
  game.energy(player, cost.energy);
  if (cost.power) game.power(player, runes[cost.domains[0]], cost.power);
  game.asPlayer(player).play(game.id(player, card, "hand"), { targets });
  settle(game);
}

const sword = "sfd-095-221",
  shears = "sfd-172-221";
function attack(game: RiftboundTestEngine, accept = true) {
  game.playerOne.move([game.id("p1", rell, "board")], "battlefield:0");
  expect(game.state.prompt).toMatchObject({ type: "targets", player: "p1" });
  game.playerOne.chooseTargets([], { payCost: accept });
  settle(game);
}
function chooseGear(game: RiftboundTestEngine, cardId = sword) {
  const gear = game.id("p1", cardId, "hand");
  game.playerOne.chooseCards([gear]);
  settle(game);
  expect(game.state.prompt).toMatchObject({ type: "finalizePlay", player: "p1" });
  game.playerOne.play(gear);
  return gear;
}

describe("Rell, Magnetic", () => {
  it("must be assigned combat damage before a non-Tank ally", () => {
    expectTankAssignment(rell);
  });
  it.each([sword, shears])(
    "plays %s for no resources and attaches only when the child resolves",
    (cardId) => {
      const game = setup({ hand: [cardId] });
      const source = game.id("p1", rell, "board");
      attack(game);
      expect(game.state.prompt?.type).toBe("selectCards");
      const gear = chooseGear(game, cardId);
      expect(game.state.cards[gear]).toMatchObject({ zone: "board", location: "p1:base" });
      expect(game.state.cards[gear].attachedTo).toBeUndefined();
      expect(game.state.chain).toHaveLength(1);
      expect(game.state.chain[0]).toMatchObject({
        source: { id: source },
        subject: { id: gear },
        targets: [],
      });
      expect(game.state.players.p1.energy).toBe(0);
      expect(game.state.players.p1.power).toEqual({});
      settle(game);
      expect(game.state.cards[gear].attachedTo?.id).toBe(source);
      expect(game.state.cards[gear].location).toBe("battlefield:0");
      expect(might(game.state, game.state.cards[source])).toBe(
        4 + getGameplayCard(cardId).mightBonus!,
      );
      expect(game.state.events.some((event) => event.type === "equipped")).toBe(false);
      expect(game.state.events.some((event) => event.type === "targeted")).toBe(false);
    },
  );
  it("offers only Equipment of printed Energy cost at most two from its controller's hand", () => {
    const game = setup(
      {
        hand: [sword, shears, "sfd-030-221", "ogn-023-298", unit],
        trash: ["sfd-009-221"],
        board: [{ cardId: "sfd-033-221" }],
      },
      { hand: ["sfd-064-221"] },
    );
    attack(game);
    expect(game.state.prompt).toMatchObject({
      type: "selectCards",
      options: [game.id("p1", sword, "hand"), game.id("p1", shears, "hand")],
    });
    for (const id of [
      game.id("p1", "sfd-030-221"),
      game.id("p1", "ogn-023-298"),
      game.id("p1", unit, "hand"),
      game.id("p1", "sfd-009-221"),
      game.id("p1", "sfd-033-221"),
      game.id("p2", "sfd-064-221"),
    ])
      game.playerOne.expectFailure({ type: "chooseCards", cards: [id] });
    game.playerOne.expectFailure({
      type: "chooseCards",
      cards: [game.id("p1", sword), game.id("p1", shears)],
    });
  });
  it("keeps the optional hand selection private", () => {
    const game = setup({ hand: [sword, "sfd-030-221"] });
    attack(game);
    for (const viewer of ["p2", undefined] as const) {
      const view = projectGame(game.state, viewer);
      expect(view.choiceCards).toBeUndefined();
      expect(JSON.stringify(view)).not.toContain(sword);
      expect(JSON.stringify(view)).not.toContain("sfd-030-221");
    }
    expect(projectGame(game.state, "p1").choiceCards?.map((card) => card.cardId)).toEqual([sword]);
  });
  it("decides the optional trigger before responses and chooses its Equipment only on resolution", () => {
    const game = setup({ hand: [sword] });
    game.playerOne.move([game.id("p1", rell, "board")], "battlefield:0");
    expect(game.state.prompt).toMatchObject({ type: "targets", player: "p1" });
    expect(game.state.chain).toHaveLength(0);
    game.playerOne.chooseTargets([], { payCost: true });
    expect(game.state.chain).toHaveLength(1);
    expect(game.state.prompt).toBeUndefined();
    settle(game);
    expect(game.state.prompt).toMatchObject({ type: "selectCards", min: 0 });
    // Accepting the trigger does not force a later quality-restricted private choice.
    game.playerOne.chooseCards([]);
    expect(game.state.players.p1.hand).toEqual([game.id("p1", sword)]);
    expect(game.state.pendingPlays ?? []).toEqual([]);
    expect(game.state.prompt).toBeUndefined();
    expect(
      game.state.events.some((event) => event.type === "attached" || event.type === "revealed"),
    ).toBe(false);
  });
  it("may decline without playing or attaching a card", () => {
    const game = setup({ hand: [sword] });
    attack(game, false);
    expect(game.state.players.p1.hand).toEqual([game.id("p1", sword)]);
    expect(game.state.pendingPlays ?? []).toEqual([]);
    expect(game.state.chain).toHaveLength(0);
    expect(game.state.events.some((event) => event.type === "attached")).toBe(false);
  });
  it("finishes without a choice when no eligible Equipment is available", () => {
    const game = setup({ hand: ["ogn-023-298", "sfd-030-221"] });
    attack(game);
    expect(game.state.prompt).toBeUndefined();
    expect(game.state.chain).toHaveLength(0);
    expect(game.state.pendingPlays ?? []).toEqual([]);
  });
  it("does not trigger for an uncontested move without a defender", () => {
    const game = new RiftboundTestEngine({ p1: { hand: [sword], board: [{ cardId: rell }] } }, [
      "ogn-278-298",
      "ogn-297-298",
    ]);
    game.playerOne.move([game.id("p1", rell)], "battlefield:0");
    expect(game.state.prompt).toBeUndefined();
    expect(game.state.chain).toHaveLength(0);
  });
  it("can play Equipment even if Rell leaves before her attack trigger resolves", () => {
    const game = setup({ hand: [sword, "ogn-104-298"] });
    const source = game.id("p1", rell, "board");
    game.playerOne.move([source], "battlefield:0");
    game.playerOne.chooseTargets([]);
    play(game, "ogn-104-298", [[source]]);
    expect(game.state.cards[source].zone).toBe("hand");
    const gear = chooseGear(game);
    settle(game);
    expect(game.state.cards[gear].attachedTo).toBeUndefined();
    expect(game.state.cards[gear]).toMatchObject({ zone: "board", location: "p1:base" });
  });
  it("allows a response between the Equipment play and its attachment", () => {
    const game = setup({ hand: [sword, "ogn-104-298"] });
    const source = game.id("p1", rell, "board");
    attack(game);
    const gear = chooseGear(game);
    play(game, "ogn-104-298", [[source]]);
    expect(game.state.cards[source].zone).toBe("hand");
    expect(game.state.cards[gear]).toMatchObject({ zone: "board", location: "p1:base" });
    expect(game.state.cards[gear].attachedTo).toBeUndefined();
  });
  it("reattaches the same played Equipment if Angle Shot attached it elsewhere in response", () => {
    const game = setup({ hand: [sword, "sfd-011-221"], board: [{ cardId: unit }] });
    const source = game.id("p1", rell, "board"),
      other = game.id("p1", unit, "board");
    attack(game);
    const gear = chooseGear(game);
    play(game, "sfd-011-221", [[other], [gear]]);
    game.playerOne.chooseOption(0);
    settle(game);
    expect(game.state.cards[gear].attachedTo?.id).toBe(source);
    expect(
      game.state.events
        .filter((event) => event.type === "attached" && event.card === gear)
        .map((event) => event.source),
    ).toEqual([other, source]);
  });
  it("Quick-Draw and Rell's follow-up remain separate abilities with independent order", () => {
    const game = setup({ hand: ["sfd-022-221"], board: [{ cardId: unit }] });
    const source = game.id("p1", rell, "board"),
      other = game.id("p1", unit, "board");
    attack(game);
    const gear = chooseGear(game, "sfd-022-221");
    expect(game.state.players.p1.energy).toBe(0);
    expect(game.state.players.p1.power).toEqual({});
    expect(game.state.prompt?.type).toBe("orderTriggers");
    settle(game);
    expect(game.state.prompt?.type).toBe("targets");
    game.playerOne.chooseTargets([[other]]);
    expect(game.state.chain).toHaveLength(2);
    settle(game);
    expect(
      game.state.events
        .filter((event) => event.type === "attached" && event.card === gear)
        .map((event) => event.source),
    ).toEqual([source, other]);
    expect(game.state.cards[gear].attachedTo?.id).toBe(other);
  });
  it("cannot cancel a selected free Equipment that has a legal finalization", () => {
    const game = setup({ hand: [sword] });
    attack(game);
    game.playerOne.chooseCards([game.id("p1", sword, "hand")]);
    const before = game.state;
    game.playerOne.expectFailure({ type: "cancelPlay" });
    expect(game.state).toEqual(before);
    expect(game.state.triggers).toHaveLength(0);
  });
  it("does not play Equipment when defending", () => {
    const game = setup(
      { hand: [sword], board: [{ cardId: rell, location: "battlefield:1" }] },
      { board: [{ cardId: unit }] },
      false,
    );
    game.playerOne.endTurn();
    settle(game);
    game.playerTwo.move([game.id("p2", unit, "board")], "battlefield:1");
    settle(game);
    expect(game.state.prompt).toBeUndefined();
    expect(game.state.chain).toHaveLength(0);
    expect(game.state.cards[game.id("p1", sword)].zone).toBe("hand");
  });
  it("the linked attachment does not choose a target for Not So Fast", () => {
    const game = setup({ hand: [sword] }, { hand: ["sfd-045-221"] });
    attack(game);
    chooseGear(game);
    const child = game.state.chain[0];
    game.pass();
    const cost = getGameplayCard("sfd-045-221").cost;
    game.energy("p2", cost.energy);
    if (cost.power) game.power("p2", runes[cost.domains[0]], cost.power);
    game.playerTwo.expectFailure({
      type: "play",
      card: game.id("p2", "sfd-045-221", "hand"),
      targets: [[child.id]],
    });
  });
  it("retains the exact parent and played-card identities through JSON continuation", () => {
    const game = setup({ hand: [sword] });
    attack(game);
    const gear = game.id("p1", sword, "hand");
    game.playerOne.chooseCards([gear]);
    const before = game.state,
      action = { type: "play" as const, card: gear };
    expect(applyAction(JSON.parse(JSON.stringify(before)), "p1", action)).toEqual(
      applyAction(before, "p1", action),
    );
    expect(
      game.playerOne.hasSuggestedAction(
        (candidate) => candidate.type === "play" && candidate.card === gear,
      ),
    ).toBe(true);
    game.act("p1", action);
    settle(game);
    expect(game.state.cards[gear].attachedTo?.id).toBe(game.id("p1", rell, "board"));
    expect(
      game.state.events.filter((event) => event.type === "attached" && event.card === gear),
    ).toHaveLength(1);
  });
});
