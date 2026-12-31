import { testRunes, runeBoard } from "../../../../engine/src/index.ts";
import { describe, expect, it } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import {
  RiftboundTestEngine,
  applyAction,
  suggestedActions,
  projectGame,
} from "../../../../engine/src/index.ts";
import type { PlayerFixture, Location } from "../../../../engine/src/index.ts";
const bone = "unl-139-219",
  unit = "ogn-219-298",
  gear = "ogn-077-298";
const runes = testRunes;
function setup(p1: PlayerFixture = {}, p2: PlayerFixture = {}) {
  const resources = () => runeBoard(12);
  return new RiftboundTestEngine(
    {
      p1: { hand: [bone], ...p1, board: [...resources(), ...(p1.board ?? [])] },
      p2: { hand: [unit, gear], ...p2, board: [...resources(), ...(p2.board ?? [])] },
    },
    ["ogn-278-298", "ogn-278-298"],
  );
}

function start(g: RiftboundTestEngine, field: Location = "battlefield:1") {
  const card = g.id("p1", bone, "hand");
  g.playerOne.energy(2);
  g.playerOne.power(runes.chaos, 1);
  g.playerOne.play(card, { targets: [[field]] });
  g.settle({ triggerOrder: "listed" });
  return card;
}
function select(g: RiftboundTestEngine, id: string) {
  expect(g.state.prompt).toMatchObject({
    type: "selectCards",
    player: "p1",
    min: 0,
    max: 1,
    public: true,
  });
  const action = { type: "chooseCards" as const, cards: [id] };
  expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p1", action).ok).toBe(true);
  g.act("p1", action);
  g.settle({ triggerOrder: "listed" });
  expect(g.state.prompt).toMatchObject({
    type: "finalizePlay",
    player: "p2",
    pending: { card: id, ignoreCost: "all", controller: "p2" },
  });
}
describe("Bone Skewer", () => {
  it("reveals the opponent's hand and separately stuns their freely played unit at the chosen field", () => {
    const g = setup(),
      id = g.id("p2", unit, "hand"),
      spell = start(g);
    expect(projectGame(g.state, "p1").choiceCards?.map((c) => c.id)).toContain(id);
    select(g, id);
    expect(g.card(spell).zone).toBe("trash");
    const action = { type: "play" as const, card: id, location: "battlefield:1" as const };
    expect(
      g.playerTwo.hasSuggestedAction(
        (a) => a.type === "play" && a.card === id && a.location === "battlefield:1",
      ),
    ).toBe(true);
    expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p2", action).ok).toBe(true);
    g.act("p2", action);
    expect(g.card(id)).toMatchObject({
      zone: "board",
      controller: "p2",
      owner: "p2",
      location: "battlefield:1",
      ready: false,
      stunned: false,
    });
    expect(g.state.chain.some((item) => item.controller === "p1")).toBe(true);
    g.settle({ triggerOrder: "listed" });
    expect(g.card(id).stunned).toBe(true);
    expect(g.playerTwo.state.energy).toBe(0);
    expect(g.playerTwo.state.power).toEqual({});
  });
  it.each([{ hand: [] }, { hand: [gear] }])(
    "does not queue a play from a hand with no units: %j",
    ({ hand }) => {
      const g = setup({}, { hand });
      start(g);
      if (g.state.prompt?.type === "selectCards") {
        g.playerOne.chooseCards([]);
        g.settle({ triggerOrder: "listed" });
      }
      expect(g.state.prompt).toBeUndefined();
      expect(g.state.pendingPlays ?? []).toHaveLength(0);
    },
  );
  it("may decline a unit and rejects selecting gear, own cards, or the wrong player", () => {
    const g = setup({ hand: [bone, unit] }),
      id = g.id("p2", unit, "hand");
    start(g);
    for (const [player, card] of [
      ["p1", g.id("p2", gear, "hand")],
      ["p1", g.id("p1", unit, "hand")],
      ["p2", id],
    ] as const) {
      const before = g.state;
      g.asPlayer(player).expectFailure({ type: "chooseCards", cards: [card] });
      expect(g.state).toEqual(before);
    }
    g.playerOne.chooseCards([]);
    g.settle({ triggerOrder: "listed" });
    expect(g.card(id).zone).toBe("hand");
    expect(g.state.prompt).toBeUndefined();
  });
  it.each(["ogn-208-298", "sfd-044-221", "unl-166-219"])(
    "waives mandatory additional non-resource costs on %s",
    (cardId) => {
      const g = setup({}, { hand: [cardId], board: [{ cardId: unit }, { cardId: gear }] }),
        id = g.id("p2", cardId, "hand"),
        other = g.id("p2", unit, "board"),
        equipment = g.id("p2", gear, "board");
      start(g);
      select(g, id);
      expect(
        g.playerTwo.hasSuggestedAction(
          (a) => a.type === "play" && a.card === id && a.location === "battlefield:1",
        ),
      ).toBe(true);
      g.playerTwo.play(id, { location: "battlefield:1" });
      g.settle({ triggerOrder: "listed" });
      expect(g.card(id)).toMatchObject({
        zone: "board",
        location: "battlefield:1",
        stunned: true,
      });
      expect(g.card(other).zone).toBe("board");
      expect(g.card(equipment).zone).toBe("board");
    },
  );
  it("requires the opponent to finalize the play at its selected battlefield", () => {
    const g = setup(),
      id = g.id("p2", unit, "hand");
    start(g);
    select(g, id);
    for (const action of [
      { type: "play" as const, card: id, location: "p2:base" as const },
      { type: "play" as const, card: id, location: "battlefield:0" as const },
      { type: "cancelPlay" as const },
    ]) {
      const before = g.state;
      g.playerTwo.expectFailure(action);
      expect(g.state).toEqual(before);
    }
    g.playerOne.expectFailure({ type: "play", card: id, location: "battlefield:1" });
  });
  it("lets the opponent choose their unit's tag when finalizing", () => {
    const g = setup({}, { hand: ["unl-177-219"] }),
      id = g.id("p2", "unl-177-219", "hand");
    start(g);
    select(g, id);
    g.playerTwo.expectFailure({ type: "play", card: id, location: "battlefield:1" });
    g.playerTwo.play(id, { location: "battlefield:1", chosenTag: "Poro" });
    g.settle({ triggerOrder: "listed" });
    expect(g.card(id)).toMatchObject({ chosenTag: "Poro", stunned: true });
  });
  it("offers Accelerate without spending resources", () => {
    const g = setup({}, { hand: ["unl-006-219"] }),
      id = g.id("p2", "unl-006-219", "hand");
    start(g);
    select(g, id);
    expect(
      g.playerTwo.hasSuggestedAction((a) => a.type === "play" && a.card === id && a.accelerate),
    ).toBe(true);
    g.playerTwo.play(id, { location: "battlefield:1", accelerate: true });
    g.settle({ triggerOrder: "listed" });
    expect(g.card(id)).toMatchObject({ ready: true, stunned: true });
    expect(g.playerTwo.state.energy).toBe(0);
    expect(g.playerTwo.state.power).toEqual({});
  });
  it("replaces Baron's entry with a new Pit before the stun ability", () => {
    const baron = "unl-147-219",
      g = setup({}, { hand: [baron] }),
      id = g.id("p2", baron, "hand");
    start(g);
    select(g, id);
    g.playerTwo.play(id, { location: "battlefield:1" });
    g.settle({ triggerOrder: "listed" });
    expect(g.card(id)).toMatchObject({ location: "battlefield:2", stunned: true });
    expect(g.state.battlefields[2].cardId).toBe("unl-t01");
  });
  it("allows an optional sacrifice to be selected as waived without sacrificing a gear", () => {
    const cardId = "sfd-160-221",
      g = setup({}, { hand: [cardId], board: [{ cardId: gear }] }),
      id = g.id("p2", cardId, "hand"),
      equipment = g.id("p2", gear, "board");
    start(g);
    select(g, id);
    for (const waivedCosts of [[0, 0], [1], [-1]]) {
      const before = g.state;
      g.playerTwo.expectFailure({ type: "play", card: id, location: "battlefield:1", waivedCosts });
      expect(g.state).toEqual(before);
    }
    g.playerTwo.play(id, { location: "battlefield:1", waivedCosts: [0] });
    g.settle({ triggerOrder: "listed" });
    expect(g.card(equipment).zone).toBe("board");
    expect(g.state.prompt?.type).toBe("targets");
    g.playerTwo.chooseTargets([[equipment]]);
    g.settle({ triggerOrder: "listed" });
    expect(g.card(equipment).zone).toBe("trash");
    expect(g.card(id).stunned).toBe(true);
  });
  it("plays from Hidden for zero and can choose a different battlefield", () => {
    const g = setup({ board: [{ cardId: unit, location: "battlefield:0" }] }),
      spell = g.id("p1", bone, "hand"),
      id = g.id("p2", unit, "hand");
    g.power("p1", runes.chaos, 1);
    g.playerOne.hide(spell, "battlefield:0");
    g.playerOne.endTurn();
    g.settle({ triggerOrder: "listed" });
    g.playerTwo.endTurn();
    g.settle({ triggerOrder: "listed" });
    g.playerOne.play(spell, { targets: [["battlefield:1"]] });
    g.settle({ triggerOrder: "listed" });
    select(g, id);
    const locations = [...suggestedActions(g.state, "p2")].flatMap((a) =>
      a.type === "play" && a.card === id ? [a.location] : [],
    );
    expect(locations).toContain("battlefield:1");
    expect(locations).not.toContain("battlefield:0");
    expect(locations).not.toContain("p2:base");
    g.playerTwo.play(id, { location: "battlefield:1" });
    g.settle({ triggerOrder: "listed" });
    expect(g.state.cards[id]).toMatchObject({ location: "battlefield:1", stunned: true });
    expect(g.state.players.p1.energy).toBe(0);
  });
  it("keeps repeated choices bound to their individual battlefields", () => {
    const portal = "sfd-078-221",
      g = setup({ board: [{ cardId: portal }] }, { hand: [unit, unit] }),
      ids = g.ids("p2", unit, "hand");
    g.playerOne.power(runes.mind, 1);
    g.playerOne.activate(g.id("p1", portal, "board"), 0);
    g.settle({ triggerOrder: "listed" });
    g.playerOne.energy(4);
    g.playerOne.power(runes.chaos, 2);
    g.playerOne.play(g.id("p1", bone, "hand"), {
      targets: [["battlefield:0"], ["battlefield:1"]],
      repeat: [0],
    });
    g.settle({ triggerOrder: "listed" });
    // Both inspections resolve before the queued plays are finalized.
    g.playerOne.chooseCards([ids[0]]);
    g.settle({ triggerOrder: "listed" });
    if (g.state.prompt?.type === "selectCards") {
      g.playerOne.chooseCards([ids[1]]);
      g.settle({ triggerOrder: "listed" });
    }
    for (let n = 0; n < 2; n++) {
      const p = g.state.prompt;
      if (p?.type !== "finalizePlay") throw new Error(`Expected queued play, got ${p?.type}`);
      const field = p.pending.card === ids[0] ? "battlefield:0" : "battlefield:1";
      g.playerTwo.play(p.pending.card, { location: field });
      g.settle({ triggerOrder: "listed" });
      if (g.state.prompt?.type === "selectCards") {
        g.playerOne.chooseCards([ids[1]]);
        g.settle({ triggerOrder: "listed" });
      }
    }
    expect(g.card(ids[0])).toMatchObject({ location: "battlefield:0", stunned: true });
    expect(g.card(ids[1])).toMatchObject({ location: "battlefield:1", stunned: true });
  });
  it("does not follow a unit into hand when it is recalled in response", () => {
    const retreat = "ogn-104-298",
      g = setup({}, { hand: [unit, retreat] }),
      id = g.id("p2", unit, "hand");
    start(g);
    select(g, id);
    g.playerTwo.play(id, { location: "battlefield:1" });
    g.pass();
    g.playerTwo.energy(getGameplayCard(retreat).cost.energy);
    g.playerTwo.power(runes.calm, getGameplayCard(retreat).cost.power);
    g.playerTwo.play(g.id("p2", retreat, "hand"), { targets: [[id]] });
    g.settle({ triggerOrder: "listed" });
    expect(g.card(id)).toMatchObject({ zone: "hand", stunned: false });
  });
  it("does not waive a unit's play restriction or stun a failed play", () => {
    const grimwyrm = "sfd-015-221",
      g = setup({}, { hand: [grimwyrm, gear] }),
      id = g.id("p2", grimwyrm, "hand"),
      hand = g.playerTwo.state.hand;
    start(g);
    select(g, id);
    g.playerTwo.expectFailure({ type: "play", card: id, location: "battlefield:1" });
    expect(g.playerTwo.hasSuggestedAction((a) => a.type === "play" && a.card === id)).toBe(false);
    g.playerTwo.cancelPlay();
    g.settle({ triggerOrder: "listed" });
    expect(g.card(id)).toMatchObject({ zone: "hand", stunned: false });
    expect(g.playerTwo.state.hand).toEqual(hand);
    expect(g.state.chain).toHaveLength(0);
  });
  it("treats a freely selected optional resource cost as paid", () => {
    const keeper = "ogn-044-298",
      g = setup({}, { hand: [keeper] }),
      id = g.id("p2", keeper, "hand"),
      deck = g.playerTwo.state.deck;
    start(g);
    select(g, id);
    g.playerTwo.play(id, { location: "battlefield:1", payAdditional: true });
    g.settle({ triggerOrder: "listed" });
    expect(g.playerTwo.state.deck).toEqual(deck.slice(1));
    expect(g.playerTwo.state.hand).toContain(deck[0]);
    expect(g.playerTwo.state.power).toEqual({});
    expect(g.card(id).stunned).toBe(true);
  });
  it("rejects waived cost selections on ordinary plays", () => {
    const g = setup({ hand: [unit] });
    const id = g.id("p1", unit, "hand"),
      cost = getGameplayCard(unit).cost;
    g.playerOne.energy(cost.energy);
    g.playerOne.power(runes.order, cost.power);
    const before = g.state;
    g.playerOne.expectFailure({ type: "play", card: id, waivedCosts: [] });
    expect(g.state).toEqual(before);
  });
});
