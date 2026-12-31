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

describe("optional resource costs and spell-only Power", () => {
  it.each([false, true])(
    "Clockwork Keeper pays its optional cost only when chosen (%s)",
    (payAdditional) => {
      const game = new RiftboundTestEngine(
        { p1: { hand: ["ogn-044-298"], board: runeBoard(12) } },
        fields,
      );
      const card = game.id("p1", "ogn-044-298", "hand");
      game.playerOne.energy(2);
      game.playerOne.power(runeIds.calm);
      const suggestions = [...suggestedActions(game.state, "p1")].filter(
        (a) => a.type === "play" && a.card === card,
      );
      expect(suggestions).toEqual(
        expect.arrayContaining([
          expect.objectContaining({ payAdditional: true }),
          expect.objectContaining({ payAdditional: false }),
        ]),
      );
      game.playerOne.play(card, { payAdditional });
      expect(game.card(card).zone).toBe("board");
      expect(game.playerOne.state.energy).toBe(0);
      expect(game.playerOne.state.power.calm).toBe(payAdditional ? 0 : 1);
      expect(game.playerOne.state.hand).toHaveLength(0);
      expect(game.state.chain).toHaveLength(payAdditional ? 1 : 0);
      game.settle({ triggerOrder: "listed" });
      expect(game.playerOne.state.hand).toHaveLength(payAdditional ? 1 : 0);
    },
  );
  it("rejects an unpaid or wrong-domain additional cost without spending Energy", () => {
    const game = new RiftboundTestEngine(
      { p1: { hand: ["ogn-044-298"], board: runeBoard(12) } },
      fields,
    );
    const card = game.id("p1", "ogn-044-298", "hand");
    game.playerOne.energy(2);
    game.playerOne.power(runeIds.fury);
    const before = game.state;
    game.playerOne.expectFailure({ type: "play", card, payAdditional: true });
    expect(game.state).toEqual(before);
    game.playerOne.play(card);
    expect(game.playerOne.state.power.fury).toBe(1);
    expect(game.state.chain).toHaveLength(0);
  });
  it("does not accept an additional-cost declaration on a card without one", () => {
    const game = new RiftboundTestEngine(
      { p1: { hand: ["ogn-219-298"], board: runeBoard(12) } },
      fields,
    );
    fund(game, "ogn-219-298");
    game.playerOne.expectFailure({
      type: "play",
      card: game.id("p1", "ogn-219-298", "hand"),
      payAdditional: true,
    });
  });
  it("retains the paid draw trigger when Keeper leaves and does not retain the payment on replay", () => {
    const game = new RiftboundTestEngine(
      { p1: { hand: ["ogn-044-298", "ogn-104-298"], board: runeBoard(12) } },
      fields,
    );
    const card = game.id("p1", "ogn-044-298", "hand");
    game.playerOne.energy(2);
    game.playerOne.power(runeIds.calm);
    game.playerOne.play(card, { payAdditional: true });
    play(game, "ogn-104-298", [[card]]);
    game.settle({ triggerOrder: "listed" });
    expect(game.card(card).zone).toBe("hand");
    expect(game.state.events.filter((e) => e.type === "draw")).toHaveLength(1);
    play(game, "ogn-044-298");
    game.settle({ triggerOrder: "listed" });
    expect(game.state.events.filter((e) => e.type === "draw")).toHaveLength(1);
  });
  it.each([false, true])(
    "Dazzling Aurora ignores the base cost but still offers Keeper's additional cost (%s)",
    (payAdditional) => {
      const game = new RiftboundTestEngine(
        {
          p1: {
            board: [...runeBoard(12), { cardId: "ogn-160-298" }],
            deck: ["ogn-044-298", "ogn-219-298"],
          },
        },
        fields,
      );
      const card = game.playerOne.state.deck[0];
      game.playerOne.endTurn();
      game.settle({ triggerOrder: "listed" });
      expect(game.state.prompt?.type).toBe("finalizePlay");
      if (payAdditional) {
        game.playerOne.expectFailure({ type: "play", card, payAdditional });
        game.playerOne.power(runeIds.calm);
      }
      expect([...suggestedActions(game.state, "p1")]).toEqual(
        expect.arrayContaining([expect.objectContaining({ type: "play", card, payAdditional })]),
      );
      game.playerOne.play(card, { payAdditional });
      game.settle({ triggerOrder: "listed" });
      expect(game.card(card).zone).toBe("board");
      expect(game.playerOne.state.hand).toHaveLength(payAdditional ? 1 : 0);
    },
  );
  function daughter(hand: string[] = [], extra: { cardId: string }[] = []) {
    const game = new RiftboundTestEngine(
      {
        p1: { legend: "ogn-247-298", hand, board: [...runeBoard(12), ...extra] },
        p2: { board: [{ cardId: "ogn-013-298", location: "battlefield:0" }] },
      },
      fields,
    );
    const legend = game.id("p1", "ogn-247-298");
    game.playerOne.activate(legend, 0);
    expect(game.card(legend).ready).toBe(false);
    expect(game.state.chain).toHaveLength(0);
    expect(game.playerOne.state.power.universal ?? 0).toBe(0);
    expect(game.playerOne.state.spellPower?.universal).toBe(1);
    expect(projectGame(game.state, "p2").players.p1.spellPower).toEqual({ universal: 1 });
    return game;
  }
  it("Daughter's Power pays a spell's matching-domain cost and preserves ordinary Power", () => {
    const game = daughter(["ogn-050-298"], [{ cardId: "ogn-219-298" }]);
    game.playerOne.energy(2);
    game.playerOne.power(runeIds.calm);
    game.playerOne.play(game.id("p1", "ogn-050-298", "hand"), {
      targets: [[game.id("p1", "ogn-219-298", "board")]],
    });
    expect(game.playerOne.state.spellPower?.universal).toBe(0);
    expect(game.playerOne.state.power.calm).toBe(1);
    game.settle({ triggerOrder: "listed" });
    expect(game.card(game.id("p1", "ogn-219-298", "board")).stunned).toBe(true);
  });
  it("spell-only Power can pay Deflect and an explicit domain selection can preserve it", () => {
    const game = daughter(["ogn-095-298"], []);
    game.playerOne.energy(1);
    game.playerOne.power(runeIds.calm);
    const action = {
      type: "play" as const,
      card: game.id("p1", "ogn-095-298", "hand"),
      targets: [[game.id("p2", "ogn-013-298")]],
    };
    const ordinary = game.attempt("p1", { ...action, power: ["calm"] });
    expect(ordinary.ok && ordinary.state.players.p1.spellPower?.universal).toBe(1);
    game.act("p1", { ...action, power: ["universal"] });
    expect(game.playerOne.state.spellPower?.universal).toBe(0);
    expect(game.playerOne.state.power.calm).toBe(1);
  });
  it("rejects an over-specified power payment atomically", () => {
    const game = daughter(["ogn-095-298"]);
    game.playerOne.energy(1);
    const before = game.state;
    game.playerOne.expectFailure({
      type: "play",
      card: game.id("p1", "ogn-095-298", "hand"),
      targets: [[game.id("p2", "ogn-013-298")]],
      power: ["universal", "universal"],
    });
    expect(game.state).toEqual(before);
  });
  it("cannot spend spell-only Power on units, gear, hiding, or activated abilities", () => {
    const game = daughter(
      ["ogn-044-298", "ogn-081-298", "ogn-121-298"],
      [{ cardId: "ogn-242-298" }, { cardId: "ogn-219-298" }],
    );
    game.playerOne.energy(3);
    const before = game.state;
    game.playerOne.expectFailure({
      type: "play",
      card: game.id("p1", "ogn-044-298", "hand"),
      payAdditional: true,
    });
    game.playerOne.expectFailure({ type: "play", card: game.id("p1", "ogn-081-298", "hand") });
    game.playerOne.expectFailure({
      type: "activate",
      card: game.id("p1", "ogn-242-298"),
      ability: 0,
      targets: [[game.id("p1", "ogn-219-298", "board")]],
    });
    expect(game.state).toEqual(before);
    game.playerOne.move([game.id("p1", "ogn-219-298", "board")], "battlefield:1");
    game.pass();
    game.pass();
    game.settle({ triggerOrder: "listed" });
    game.playerOne.expectFailure({
      type: "hide",
      card: game.id("p1", "ogn-121-298", "hand"),
      location: "battlefield:1",
    });
    expect(game.playerOne.state.spellPower?.universal).toBe(1);
  });
  it("makes restricted Power immediately during a pending spell's finalization", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          legend: "ogn-247-298",
          board: runeBoard(12),
          hand: ["ogn-115-298"],
          deck: ["ogn-050-298"],
        },
        p2: { deck: ["ogn-219-298"] },
      },
      fields,
    );
    play(game, "ogn-115-298");
    game.settle({ triggerOrder: "listed" });
    const opponentPrompt = game.state.prompt;
    if (opponentPrompt?.type !== "finalizePlay")
      throw new Error("Expected the opponent's pending play");
    game.playerTwo.play(opponentPrompt.pending.card);
    expect(game.state.prompt).toMatchObject({ type: "finalizePlay", player: "p1" });
    game.playerOne.activate(game.id("p1", "ogn-247-298"), 0);
    const ownPrompt = game.state.prompt;
    if (ownPrompt?.type !== "finalizePlay") throw new Error("Expected our pending spell");
    const card = ownPrompt.pending.card;
    game.playerOne.play(card, { targets: [[game.id("p2", "ogn-219-298", "board")]] });
    expect(game.playerOne.state.spellPower?.universal).toBe(0);
    game.settle({ triggerOrder: "listed" });
    expect(game.card(game.id("p2", "ogn-219-298", "board")).stunned).toBe(true);
  });
  it("expires unused spell-only Power at the turn boundary", () => {
    const game = daughter();
    game.playerOne.endTurn();
    game.settle({ triggerOrder: "listed" });
    expect(game.playerOne.state.spellPower).toEqual({});
  });
});
