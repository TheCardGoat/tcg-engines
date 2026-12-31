import { describe, expect, it } from "vitest";

import { applyAction, suggestedActions, keyword } from "../../../../engine/src/index.ts";

import {
  hideout,
  unit,
  recruit,
  runes,
  setup,
  settle,
  end,
  conquer,
  fund,
} from "../testing/radiance-vista-memorial-hideout.ts";

describe("Firelights' Hideout", () => {
  it.each([false, true])("offers exactly the next unit Accelerate, paid %s", (accelerate) => {
    const g = setup({ hand: [unit, unit], board: [{ cardId: unit }] }, {}, [
      hideout,
      "ogn-278-298",
    ]);
    conquer(g);
    const [first, second] = g.ids("p1", unit, "hand");
    fund(g, unit);
    if (accelerate) {
      g.energy("p1", 1);
      g.power("p1", runes.order, 1);
    }
    const action = {
      type: "play" as const,
      card: first,
      ...(accelerate ? { accelerate: true } : {}),
    };
    expect([...suggestedActions(g.state, "p1")]).toContainEqual(expect.objectContaining(action));
    expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p1", action).ok).toBe(true);
    g.act("p1", action);
    settle(g);
    expect(g.state.cards[first].ready).toBe(accelerate);
    expect(g.state.players.p1.nextUnitPlays).toBeUndefined();
    expect(keyword(g.state, g.state.cards[first], "accelerate")).toBe(1);
    fund(g, unit);
    g.energy("p1", 1);
    g.power("p1", runes.order, 1);
    g.playerOne.expectFailure({ type: "play", card: second, accelerate: true });
    g.playerOne.play(second);
    settle(g);
    expect(g.state.cards[second].ready).toBe(false);
    end(g);
    end(g);
    expect(keyword(g.state, g.state.cards[first], "accelerate")).toBe(1);
  });
  it("rejects wrong-domain Accelerate payment without consuming the benefit", () => {
    const g = setup({ hand: [unit], board: [{ cardId: unit }] }, {}, [hideout, "ogn-278-298"]);
    conquer(g);
    const card = g.id("p1", unit, "hand");
    g.energy("p1", 5);
    g.power("p1", runes.fury, 1);
    const before = g.state;
    g.playerOne.expectFailure({ type: "play", card, accelerate: true });
    expect(g.state).toEqual(before);
    g.power("p1", runes.order, 1);
    g.playerOne.play(card, { accelerate: true });
    settle(g);
    expect(g.state.cards[card].ready).toBe(true);
  });
  it("charges Accelerate even when playing a unit from facedown for no base cost", () => {
    const hidden = "rad-095-167";
    const g = setup(
      { hand: [hidden], board: [{ cardId: unit }, { cardId: unit, location: "battlefield:1" }] },
      {},
      [hideout, "ogn-278-298"],
    );
    const card = g.id("p1", hidden, "hand");
    g.power("p1", runes.chaos, 1);
    g.playerOne.hide(card, "battlefield:1");
    end(g);
    end(g);
    conquer(g);
    const before = g.state;
    g.playerOne.expectFailure({ type: "play", card, accelerate: true });
    expect(g.state).toEqual(before);
    g.energy("p1", 1);
    g.power("p1", runes.chaos, 1);
    g.playerOne.play(card, { accelerate: true });
    settle(g);
    expect(g.state.cards[card]).toMatchObject({
      zone: "board",
      location: "battlefield:1",
      ready: true,
    });
    expect(g.state.players.p1.energy).toBe(0);
    expect(g.state.players.p1.power.chaos).toBe(0);
  });
  it("does not multiply a unit's printed Accelerate cost", () => {
    const native = "rad-086-167";
    const g = setup({ hand: [native], board: [{ cardId: unit }] }, {}, [hideout, "ogn-278-298"]);
    conquer(g);
    g.energy("p1", 6);
    g.power("p1", runes.body, 1);
    const card = g.id("p1", native, "hand");
    g.playerOne.play(card, { accelerate: true });
    settle(g);
    expect(g.state.cards[card].ready).toBe(true);
    expect(g.state.players.p1.energy).toBe(0);
    expect(g.state.players.p1.power.body).toBe(0);
  });
  it("does not follow a returned incarnation into a later replay", () => {
    const g = setup({ hand: [unit, "ogn-104-298"], board: [{ cardId: unit }] }, {}, [
      hideout,
      "ogn-278-298",
    ]);
    conquer(g);
    const card = g.id("p1", unit, "hand");
    fund(g, unit);
    g.playerOne.play(card);
    settle(g);
    fund(g, "ogn-104-298");
    g.playerOne.play(g.id("p1", "ogn-104-298", "hand"), { targets: [[card]] });
    settle(g);
    expect(keyword(g.state, g.state.cards[card], "accelerate")).toBe(0);
    fund(g, unit);
    g.energy("p1", 1);
    g.power("p1", runes.order, 1);
    g.playerOne.expectFailure({ type: "play", card, accelerate: true });
  });
  it("survives intervening spell and gear plays and expires if unused at turn end", () => {
    const gear = "rad-150-167",
      spell = "ogn-083-298";
    const g = setup({ hand: [gear, spell, unit], board: [{ cardId: unit }] }, {}, [
      hideout,
      "ogn-278-298",
    ]);
    conquer(g);
    for (const id of [spell, gear]) {
      fund(g, id);
      g.playerOne.play(g.id("p1", id, "hand"));
      settle(g);
    }
    expect(g.state.players.p1.nextUnitPlays).toHaveLength(1);
    end(g);
    expect(g.state.players.p1.nextUnitPlays).toBeUndefined();
  });
  it("queues a created neutral token for optional universal Accelerate and consumes the benefit only once", () => {
    const encore = "rad-152-167";
    const g = setup({ hand: [encore], board: [{ cardId: unit }] }, {}, [hideout, "ogn-278-298"]);
    conquer(g);
    fund(g, encore);
    g.playerOne.play(g.id("p1", encore, "hand"), { modes: [1, 2], targets: [[]] });
    settle(g);
    expect(g.state.prompt?.type).toBe("finalizePlay");
    expect(g.state.pendingPlays).toHaveLength(2);
    const first = g.state.pendingPlays![0].card,
      second = g.state.pendingPlays![1].card;
    g.energy("p1", 1);
    g.power("p1", runes.fury, 1);
    g.playerOne.play(first, { accelerate: true });
    settle(g);
    expect(g.state.cards[first]).toMatchObject({ cardId: recruit, ready: true });
    g.playerOne.expectFailure({ type: "play", card: second, accelerate: true });
    g.playerOne.play(second);
    settle(g);
    expect(g.state.cards[second].ready).toBe(false);
  });
});
