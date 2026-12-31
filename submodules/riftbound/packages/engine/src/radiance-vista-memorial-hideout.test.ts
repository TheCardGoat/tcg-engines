import { describe, expect, it } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import { RiftboundTestEngine, applyAction, suggestedActions, keyword } from "./index.ts";
import type { PlayerFixture, PlayerId } from "./index.ts";
const vista = "rad-160-167",
  memorial = "rad-161-167",
  hideout = "rad-162-167",
  unit = "ogn-219-298",
  big = "ogn-088-298",
  recruit = "ven-t04";
const runes = {
  fury: "ogn-007-298",
  calm: "ogn-042-298",
  mind: "ogn-089-298",
  body: "ogn-126-298",
  chaos: "ogn-166-298",
  order: "ogn-214-298",
};
const resources = () =>
  Object.values(runes).flatMap((cardId) => Array.from({ length: 12 }, () => ({ cardId })));
function setup(p1: PlayerFixture = {}, p2: PlayerFixture = {}, fields = [vista, "ogn-278-298"]) {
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
function close(g: RiftboundTestEngine) {
  for (let i = 0; i < 100 && (g.state.chain.length || g.state.showdown || g.state.prompt); i++) {
    const p = g.state.prompt;
    if (p?.type === "orderTriggers") g.asPlayer(p.player).orderTriggers(p.ids);
    else if (p?.type === "damage") g.asPlayer(p.player).assignDamage(p.targets);
    else if (p) throw new Error(`Unexpected ${p.type}`);
    else g.pass();
  }
}
function conquer(g: RiftboundTestEngine) {
  const card = g.ids("p1", unit, "board").find((id) => g.card(id).location === "p1:base")!;
  g.playerOne.move([card], "battlefield:0");
  close(g);
}
function fund(g: RiftboundTestEngine, id: string, player: PlayerId = "p1") {
  const c = getGameplayCard(id).cost;
  g.asPlayer(player).energy(c.energy);
  if (c.power) g.asPlayer(player).power(runes[c.domains[0] ?? "fury"], c.power);
}
describe("Cosmic Vista", () => {
  it.each([0, 1, 4])(
    "checks the Rune Deck at holding, before the normal channel: %s runes",
    (amount) => {
      const g = setup({
        runeDeck: Array(amount).fill(runes.fury),
        board: [{ cardId: unit, location: "battlefield:0" }],
      });
      end(g);
      end(g);
      expect(g.playerOne.state.points).toBe(amount === 0 ? 2 : 1);
      expect(g.playerOne.state.runeDeck).toHaveLength(Math.max(0, amount - 2));
    },
  );
  it("scores for the holding controller rather than the battlefield owner", () => {
    const g = setup(
      { runeDeck: [runes.fury] },
      { board: [{ cardId: unit, location: "battlefield:0" }] },
    );
    end(g);
    expect(g.playerTwo.state.points).toBe(2);
    expect(g.playerOne.state.points).toBe(0);
  });
  it("does not recheck its fulfilled trigger condition after a Rune is recycled in response", () => {
    const g = setup({ board: [{ cardId: unit, location: "battlefield:0" }] });
    end(g);
    g.playerTwo.endTurn();
    expect(g.state.chain).toHaveLength(1);
    expect(g.playerOne.state.points).toBe(1);
    g.playerOne.power(runes.fury, 1);
    expect(g.playerOne.state.runeDeck).toHaveLength(1);
    g.settle({ triggerOrder: "listed" });
    expect(g.playerOne.state.points).toBe(2);
  });
  it("does not award its extra point on conquer", () => {
    const g = setup({ board: [{ cardId: unit }] });
    conquer(g);
    expect(g.playerOne.state.points).toBe(1);
  });
  it("can award the winning point as a card effect", () => {
    const g = setup({ points: 6, board: [{ cardId: unit, location: "battlefield:0" }] });
    end(g);
    end(g);
    expect(g.playerOne.state.points).toBe(8);
    expect(g.state.winner).toBe("p1");
  });
});
describe("Durand Memorial", () => {
  it("triggers once per defense, targets a friendly local unit, and enforces Tank damage order", () => {
    const g = setup(
      { board: [{ cardId: big }] },
      {
        board: [
          { cardId: unit, location: "battlefield:0" },
          { cardId: unit, location: "battlefield:0" },
          { cardId: unit },
        ],
      },
      [memorial, "ogn-278-298"],
    );
    const attacker = g.id("p1", big, "board"),
      [first, second, distant] = g.ids("p2", unit, "board");
    g.playerOne.move([attacker], "battlefield:0");
    g.settle({ triggerOrder: "listed" });
    expect(g.state.prompt).toMatchObject({
      type: "targets",
      player: "p2",
      candidates: [[first, second]],
    });
    for (const bad of [attacker, distant])
      g.playerTwo.expectFailure({ type: "chooseTargets", targets: [[bad]] });
    const action = { type: "chooseTargets" as const, targets: [[second]] };
    expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p2", action).ok).toBe(true);
    g.act("p2", action);
    g.settle({ triggerOrder: "listed" });
    expect(keyword(g.state, g.card(second), "tank")).toBe(1);
    expect(keyword(g.state, g.card(first), "tank")).toBe(0);
    g.pass();
    g.pass();
    expect(g.state.prompt).toMatchObject({ type: "damage", player: "p1" });
    const before = g.state;
    g.playerOne.expectFailure({ type: "assignDamage", order: [first, second] });
    expect(g.state).toEqual(before);
    g.playerOne.assignDamage([second, first]);
    g.playerTwo.assignDamage([attacker]);
    g.settle({ triggerOrder: "listed" });
    expect(g.card(second).zone).toBe("trash");
  });
  it("expires its Tank after combat", () => {
    const g = setup(
      { board: [{ cardId: unit }] },
      { board: [{ cardId: big, location: "battlefield:0" }] },
      [memorial, "ogn-278-298"],
    );
    const defender = g.id("p2", big, "board");
    g.playerOne.move([g.id("p1", unit, "board")], "battlefield:0");
    g.settle({ triggerOrder: "listed" });
    g.playerTwo.chooseTargets([[defender]]);
    g.settle({ triggerOrder: "listed" });
    expect(keyword(g.state, g.card(defender), "tank")).toBe(1);
    close(g);
    expect(g.card(defender).zone).toBe("board");
    expect(keyword(g.state, g.card(defender), "tank")).toBe(0);
  });
  it("does not trigger for an empty-field move or a fight at another battlefield", () => {
    const g = setup(
      { board: [{ cardId: unit }, { cardId: unit }] },
      { board: [{ cardId: unit, location: "battlefield:1" }] },
      [memorial, "ogn-278-298"],
    );
    const [first, second] = g.ids("p1", unit, "board");
    g.playerOne.move([first], "battlefield:0");
    close(g);
    g.playerOne.move([second], "battlefield:1");
    g.settle({ triggerOrder: "listed" });
    expect(g.state.prompt?.type).not.toBe("targets");
  });
});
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
      g.playerOne.energy(1);
      g.playerOne.power(runes.order, 1);
    }
    const action = {
      type: "play" as const,
      card: first,
      ...(accelerate ? { accelerate: true } : {}),
    };
    expect([...suggestedActions(g.state, "p1")]).toContainEqual(expect.objectContaining(action));
    expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p1", action).ok).toBe(true);
    g.act("p1", action);
    g.settle({ triggerOrder: "listed" });
    expect(g.card(first).ready).toBe(accelerate);
    expect(g.playerOne.state.nextUnitPlays).toBeUndefined();
    expect(keyword(g.state, g.card(first), "accelerate")).toBe(1);
    fund(g, unit);
    g.playerOne.energy(1);
    g.playerOne.power(runes.order, 1);
    g.playerOne.expectFailure({ type: "play", card: second, accelerate: true });
    g.playerOne.play(second);
    g.settle({ triggerOrder: "listed" });
    expect(g.card(second).ready).toBe(false);
    end(g);
    end(g);
    expect(keyword(g.state, g.card(first), "accelerate")).toBe(1);
  });
  it("rejects wrong-domain Accelerate payment without consuming the benefit", () => {
    const g = setup({ hand: [unit], board: [{ cardId: unit }] }, {}, [hideout, "ogn-278-298"]);
    conquer(g);
    const card = g.id("p1", unit, "hand");
    g.playerOne.energy(5);
    g.playerOne.power(runes.fury, 1);
    const before = g.state;
    g.playerOne.expectFailure({ type: "play", card, accelerate: true });
    expect(g.state).toEqual(before);
    g.playerOne.power(runes.order, 1);
    g.playerOne.play(card, { accelerate: true });
    g.settle({ triggerOrder: "listed" });
    expect(g.card(card).ready).toBe(true);
  });
  it("charges Accelerate even when playing a unit from facedown for no base cost", () => {
    const hidden = "rad-095-167";
    const g = setup(
      { hand: [hidden], board: [{ cardId: unit }, { cardId: unit, location: "battlefield:1" }] },
      {},
      [hideout, "ogn-278-298"],
    );
    const card = g.id("p1", hidden, "hand");
    g.playerOne.power(runes.chaos, 1);
    g.playerOne.hide(card, "battlefield:1");
    end(g);
    end(g);
    conquer(g);
    const before = g.state;
    g.playerOne.expectFailure({ type: "play", card, accelerate: true });
    expect(g.state).toEqual(before);
    g.playerOne.energy(1);
    g.playerOne.power(runes.chaos, 1);
    g.playerOne.play(card, { accelerate: true });
    g.settle({ triggerOrder: "listed" });
    expect(g.card(card)).toMatchObject({
      zone: "board",
      location: "battlefield:1",
      ready: true,
    });
    expect(g.playerOne.state.energy).toBe(0);
    expect(g.playerOne.state.power.chaos).toBe(0);
  });
  it("does not multiply a unit's printed Accelerate cost", () => {
    const native = "rad-086-167";
    const g = setup({ hand: [native], board: [{ cardId: unit }] }, {}, [hideout, "ogn-278-298"]);
    conquer(g);
    g.playerOne.energy(6);
    g.playerOne.power(runes.body, 1);
    const card = g.id("p1", native, "hand");
    g.playerOne.play(card, { accelerate: true });
    g.settle({ triggerOrder: "listed" });
    expect(g.card(card).ready).toBe(true);
    expect(g.playerOne.state.energy).toBe(0);
    expect(g.playerOne.state.power.body).toBe(0);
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
    g.settle({ triggerOrder: "listed" });
    fund(g, "ogn-104-298");
    g.playerOne.play(g.id("p1", "ogn-104-298", "hand"), { targets: [[card]] });
    g.settle({ triggerOrder: "listed" });
    expect(keyword(g.state, g.card(card), "accelerate")).toBe(0);
    fund(g, unit);
    g.playerOne.energy(1);
    g.playerOne.power(runes.order, 1);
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
      g.settle({ triggerOrder: "listed" });
    }
    expect(g.playerOne.state.nextUnitPlays).toHaveLength(1);
    end(g);
    expect(g.playerOne.state.nextUnitPlays).toBeUndefined();
  });
  it("queues a created neutral token for optional universal Accelerate and consumes the benefit only once", () => {
    const encore = "rad-152-167";
    const g = setup({ hand: [encore], board: [{ cardId: unit }] }, {}, [hideout, "ogn-278-298"]);
    conquer(g);
    fund(g, encore);
    g.playerOne.play(g.id("p1", encore, "hand"), { modes: [1, 2], targets: [[]] });
    g.settle({ triggerOrder: "listed" });
    expect(g.state.prompt?.type).toBe("finalizePlay");
    expect(g.state.pendingPlays).toHaveLength(2);
    const first = g.state.pendingPlays![0].card,
      second = g.state.pendingPlays![1].card;
    g.playerOne.energy(1);
    g.playerOne.power(runes.fury, 1);
    g.playerOne.play(first, { accelerate: true });
    g.settle({ triggerOrder: "listed" });
    expect(g.card(first)).toMatchObject({ cardId: recruit, ready: true });
    g.playerOne.expectFailure({ type: "play", card: second, accelerate: true });
    g.playerOne.play(second);
    g.settle({ triggerOrder: "listed" });
    expect(g.card(second).ready).toBe(false);
  });
});
