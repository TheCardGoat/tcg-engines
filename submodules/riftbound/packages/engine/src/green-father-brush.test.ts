import { describe, expect, it } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import {
  RiftboundTestEngine,
  applyAction,
  suggestedActions,
  keyword,
  projectGame,
  victoryScore,
} from "./index.ts";
import type { PlayerFixture, Location } from "./index.ts";
const green = "unl-195-219",
  brush = "unl-t03",
  unit = "ogn-219-298",
  pit = "unl-t01";
const runes = {
  fury: "ogn-007-298",
  calm: "ogn-042-298",
  mind: "ogn-089-298",
  body: "ogn-126-298",
  chaos: "ogn-166-298",
  order: "ogn-214-298",
};
function setup(
  p1: PlayerFixture = {},
  p2: PlayerFixture = {},
  fields = ["ogn-278-298", "ogn-297-298"],
) {
  const resources = () =>
    Object.values(runes).flatMap((cardId) => Array.from({ length: 12 }, () => ({ cardId })));
  return new RiftboundTestEngine(
    {
      p1: { ...p1, board: [...resources(), ...(p1.board ?? [])] },
      p2: { ...p2, board: [...resources(), ...(p2.board ?? [])] },
    },
    fields,
  );
}

function end(g: RiftboundTestEngine) {
  g.asPlayer(g.state.turnPlayer).endTurn();
  g.settle({ triggerOrder: "listed" });
}
function choice(g: RiftboundTestEngine, source: string, payCost = true) {
  const p = g.state.prompt;
  if (p?.type !== "targets") throw new Error("Expected optional trigger");
  expect(p.trigger.source.cardId).toBe(source);
  const action = { type: "chooseTargets" as const, targets: [], payCost };
  expect(
    g
      .asPlayer(p.player)
      .hasSuggestedAction(
        (a) =>
          a.type === "chooseTargets" &&
          a.targets?.length === 0 &&
          (payCost ? a.payCost !== false : a.payCost === false),
      ),
  ).toBe(true);
  expect(applyAction(JSON.parse(JSON.stringify(g.state)), p.player, action).ok).toBe(true);
  g.act(p.player, action);
  g.settle({ triggerOrder: "listed" });
}
function conquer(g: RiftboundTestEngine, location: Location = "battlefield:0") {
  g.playerOne.move([g.id("p1", unit, "board")], location);
  g.pass();
  g.pass();
  g.settle({ triggerOrder: "listed" });
}
function fund(g: RiftboundTestEngine, id: string) {
  const c = getGameplayCard(id).cost;
  g.playerOne.energy(c.energy);
  if (c.power) g.playerOne.power(runes[c.domains[0] ?? "fury"], c.power);
}
describe("Green Father and Brush", () => {
  it.each([green, "unl-233-219", "unl-233-star-219"])(
    "%s optionally exhausts to replace the conquered battlefield while preserving its statuses",
    (id) => {
      const g = setup({ legend: id, board: [{ cardId: unit, damage: 1, buff: 1 }] }),
        mover = g.id("p1", unit, "board"),
        legend = g.id("p1", id, "legend");
      conquer(g);
      const before = g.state.battlefields[0];
      expect(g.card(legend).ready).toBe(true);
      choice(g, id);
      expect(g.card(legend).ready).toBe(false);
      expect(g.state.battlefields[0]).toMatchObject({
        id: before.id,
        cardId: brush,
        controller: before.controller,
        owner: "p1",
        replacedCards: [{ cardId: before.cardId, owner: before.owner }],
      });
      expect(g.card(mover)).toMatchObject({
        location: "battlefield:0",
        ready: false,
        damage: 1,
        buff: 1,
      });
      expect(g.playerOne.state.points).toBe(1);
      expect(g.playerOne.state.scored).toEqual(["battlefield:0"]);
      expect(g.state.events.some((e) => e.type === "banished" && e.cardId === before.cardId)).toBe(
        false,
      );
      expect(projectGame(g.state, "p2").battlefields[0].replacedCards?.[0]?.cardId).toBe(
        before.cardId,
      );
    },
  );
  it("can decline without exhausting or replacing anything", () => {
    const g = setup({ legend: green, board: [{ cardId: unit }] });
    conquer(g);
    choice(g, green, false);
    expect(g.card(g.id("p1", green, "legend")).ready).toBe(true);
    expect(g.state.battlefields[0].cardId).toBe("ogn-278-298");
  });
  it("also replaces on hold and can swap back on a later hold", () => {
    const g = setup({ legend: green, board: [{ cardId: unit, location: "battlefield:0" }] });
    end(g);
    end(g);
    choice(g, green);
    expect(g.state.battlefields[0].cardId).toBe(brush);
    end(g);
    end(g);
    choice(g, green, false);
    choice(g, brush);
    expect(g.state.battlefields[0]).toMatchObject({
      cardId: "ogn-278-298",
      controller: "p1",
      id: "battlefield:0",
      owner: "p1",
    });
    expect(g.state.battlefields[0].replacedCards ?? []).toEqual([]);
  });
  it("does not trigger for the opponent scoring a battlefield", () => {
    const g = setup({ legend: green }, { board: [{ cardId: unit, location: "battlefield:1" }] });
    end(g);
    expect(g.state.prompt).toBeUndefined();
    expect(g.state.battlefields[1].cardId).toBe("ogn-297-298");
    expect(g.card(g.id("p1", green, "legend")).ready).toBe(true);
  });
  it.each(["ogn-216-298", "ogn-135-298", "ogn-165-298", "ogn-052-298", "unl-051-219"])(
    "grants the printed %s unit exactly +1 Might only here",
    (id) => {
      const g = setup({ board: [{ cardId: id, location: "battlefield:0" }, { cardId: id }] }, {}, [
          brush,
          "ogn-278-298",
        ]),
        cards = g.ids("p1", id, "board"),
        local = cards.find((c) => g.card(c).location === "battlefield:0")!,
        base = cards.find((c) => g.card(c).location === "p1:base")!;
      expect(g.might(local)).toBe(g.might(base) + 1);
    },
  );
  it("boosts both players' eligible units without granting any Ganking", () => {
    const cat = "ogn-135-298",
      g = setup(
        { board: [{ cardId: cat }] },
        { board: [{ cardId: cat, location: "battlefield:0" }] },
        [brush, "ogn-278-298"],
      ),
      friendly = g.id("p1", cat, "board"),
      enemy = g.id("p2", cat, "board");
    g.playerOne.move([friendly], "battlefield:0");
    expect(g.might(friendly)).toBe(4);
    expect(g.might(enemy)).toBe(4);
    expect(keyword(g.state, g.card(friendly), "ganking")).toBe(0);
  });
  it("does not boost an ineligible unit and applies only once to a multi-tag Ivern", () => {
    const ivern = "unl-177-219",
      g = setup({ hand: [ivern], board: [{ cardId: unit, location: "battlefield:0" }] }, {}, [
        brush,
        "ogn-278-298",
      ]),
      source = g.id("p1", ivern, "hand");
    expect(g.might(g.id("p1", unit, "board"))).toBe(4);
    fund(g, ivern);
    g.playerOne.play(source, { location: "battlefield:0", chosenTag: "Bird" });
    g.settle({ triggerOrder: "listed" });
    expect(g.might(source)).toBe(getGameplayCard(ivern).might! + 1);
  });
  it("restores the original owner after replacing an opponent-owned battlefield", () => {
    const g = setup({ legend: green, board: [{ cardId: unit }] });
    conquer(g, "battlefield:1");
    choice(g, green);
    expect(g.state.battlefields[1]).toMatchObject({
      owner: "p1",
      replacedCards: [{ cardId: "ogn-297-298", owner: "p2" }],
      controller: "p1",
    });
    end(g);
    end(g);
    choice(g, green, false);
    choice(g, brush);
    expect(g.state.battlefields[1]).toMatchObject({
      cardId: "ogn-297-298",
      owner: "p2",
      controller: "p1",
    });
  });
  it("preserves the original card through a second Brush replacement", () => {
    const g = setup({ legend: green, board: [{ cardId: unit }] });
    conquer(g);
    choice(g, green);
    end(g);
    end(g);
    // The old Brush's hold trigger exists before the new Brush replaces it.
    choice(g, green);
    choice(g, brush, false);
    expect(g.state.battlefields[0].replacedCards).toMatchObject([
      { cardId: "ogn-278-298", owner: "p1" },
    ]);
    end(g);
    end(g);
    choice(g, green, false);
    choice(g, brush);
    expect(g.state.battlefields[0].cardId).toBe("ogn-278-298");
  });
  it("cannot swap back to a replaced Baron Pit token, which ceases to exist", () => {
    const g = setup({ legend: green, board: [{ cardId: unit }] }, {}, [pit, "ogn-278-298"]);
    conquer(g);
    choice(g, green);
    expect(g.state.battlefields[0]).toMatchObject({ cardId: brush });
    expect(g.state.battlefields[0].replacedCards ?? []).toEqual([]);
    end(g);
    end(g);
    choice(g, green, false);
    choice(g, brush);
    expect(g.state.prompt).toBeUndefined();
    expect(g.state.battlefields[0].cardId).toBe(brush);
  });
  it("keeps Navori Fighting Pit's finalized target legal after Green Father replaces it", () => {
    const g = setup({ legend: green, board: [{ cardId: unit, location: "battlefield:0" }] }, {}, [
        "ogn-283-298",
        "ogn-278-298",
      ]),
      target = g.id("p1", unit, "board");
    g.playerOne.endTurn();
    g.playerTwo.endTurn();
    const p = g.state.prompt;
    if (p?.type !== "orderTriggers") throw new Error("Expected simultaneous hold effects");
    const triggers = g.state.triggers,
      field = triggers.find((t) => t.source.cardId === "ogn-283-298")!,
      legend = triggers.find((t) => t.source.cardId === green)!;
    g.playerOne.orderTriggers([field.id, legend.id]);
    g.playerOne.chooseTargets([[target]]);
    choice(g, green);
    expect(g.state.battlefields[0].cardId).toBe(brush);
    expect(g.card(target).buff).toBe(1);
  });
  it("retains hidden cards and ordinary location references when replacing a battlefield", () => {
    const hidden = "ogn-094-298",
      g = setup({
        legend: green,
        hand: [hidden],
        board: [{ cardId: unit, location: "battlefield:0" }],
      });
    const card = g.id("p1", hidden, "hand");
    g.playerOne.power(runes.mind, 1);
    g.playerOne.hide(card, "battlefield:0");
    end(g);
    end(g);
    choice(g, green);
    expect(g.card(card)).toMatchObject({ zone: "hidden", location: "battlefield:0" });
    g.playerOne.play(card);
    g.settle({ triggerOrder: "listed" });
    expect(g.card(g.id("p1", "ogn-274-298", "board")).location).toBe("battlefield:0");
  });
  it("updates the Victory Score immediately without declaring a winner when points are tied", () => {
    const g = setup({ legend: green, points: 8, board: [{ cardId: unit }] }, { points: 8 }, [
      "ogn-276-298",
      "ogn-278-298",
    ]);
    expect(victoryScore(g.state)).toBe(9);
    conquer(g);
    choice(g, green);
    expect(victoryScore(g.state)).toBe(8);
    expect(g.playerOne.state.points).toBe(8);
    expect(g.playerTwo.state.points).toBe(8);
    expect(g.state.winner).toBeUndefined();
  });
  it("requires the controller to choose excess hidden cards when Brush removes Bandle Tree's extra slot", () => {
    const hidden = "ogn-094-298",
      g = setup({
        legend: green,
        hand: [hidden, hidden],
        board: [{ cardId: unit, location: "battlefield:0" }],
      }),
      cards = g.ids("p1", hidden, "hand");
    g.playerOne.power(runes.mind, 2);
    for (const card of cards) g.playerOne.hide(card, "battlefield:0");
    end(g);
    end(g);
    choice(g, green);
    expect(g.state.prompt).toMatchObject({
      type: "cards",
      reason: "hiddenOverflow",
      player: "p1",
      options: cards,
      min: 1,
      max: 1,
    });
    const otherView = projectGame(g.state, "p2");
    expect(otherView.prompt).toEqual({ type: "cards", player: "p1" });
    const before = g.state;
    g.playerTwo.expectFailure({ type: "chooseCards", cards: [cards[0]] });
    g.playerOne.expectFailure({ type: "chooseCards", cards: [] });
    g.playerOne.expectFailure({ type: "chooseCards", cards });
    expect(g.state).toEqual(before);
    const action = { type: "chooseCards" as const, cards: [cards[1]] };
    expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p1", action).ok).toBe(true);
    expect([...suggestedActions(g.state, "p1")]).toContainEqual(action);
    g.act("p1", action);
    g.settle({ triggerOrder: "listed" });
    expect(g.card(cards[1]).zone).toBe("trash");
    expect(g.card(cards[0])).toMatchObject({ zone: "hidden", location: "battlefield:0" });
    expect(g.state.events.filter((e) => e.type === "revealed" && e.card === cards[1])).toHaveLength(
      1,
    );
    expect(g.state.events.some((e) => e.type === "discarded" && e.card === cards[1])).toBe(false);
    expect(g.playerOne.state.discardedThisTurn ?? 0).toBe(0);
  });
  it("lets the opponent swap Brush back when they conquer it", () => {
    const g = setup(
      { legend: green, board: [{ cardId: unit }] },
      { board: [{ cardId: "ogn-088-298" }] },
    );
    conquer(g);
    choice(g, green);
    end(g);
    const attacker = g.id("p2", "ogn-088-298", "board");
    g.playerTwo.move([attacker], "battlefield:0");
    for (let i = 0; i < 50; i++) {
      const state = g.state,
        p = state.prompt;
      if (p?.type === "targets") break;
      if (p?.type === "damage") g.asPlayer(p.player).assignDamage(p.targets);
      else if (p?.type === "orderTriggers") g.asPlayer(p.player).orderTriggers(p.ids);
      else if (state.showdown || state.chain.length) g.pass();
      else break;
    }
    expect(g.state.prompt).toMatchObject({ type: "targets", player: "p2" });
    choice(g, brush);
    expect(g.state.battlefields[0]).toMatchObject({
      cardId: "ogn-278-298",
      owner: "p1",
      controller: "p2",
    });
    expect(g.card(attacker)).toMatchObject({
      location: "battlefield:0",
      ready: false,
    });
  });
  it("checks victory after replacing Aspirant's Climb when only one player meets the lowered score", () => {
    const g = setup({ legend: green, points: 8, board: [{ cardId: unit }] }, { points: 7 }, [
      "ogn-276-298",
      "ogn-278-298",
    ]);
    conquer(g);
    choice(g, green);
    expect(victoryScore(g.state)).toBe(8);
    expect(g.state.winner).toBe("p1");
    expect(g.state.phase).toBe("finished");
  });
});
