import { describe, expect, it } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import {
  RiftboundTestEngine,
  applyAction,
  suggestedActions,
  definition,
  projectGame,
} from "./index.ts";
import type { PlayerFixture, PlayerId, Location } from "./index.ts";
const circle = "rad-163-167",
  amphitheater = "rad-164-167",
  rakelstake = "rad-165-167",
  monastery = "rad-166-167",
  unit = "ogn-219-298",
  standard = "rad-156-167",
  encore = "rad-152-167",
  champion = "ogn-068-298",
  draw = "ogn-083-298";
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
function setup(p1: PlayerFixture = {}, p2: PlayerFixture = {}, fields = [circle, "ogn-278-298"]) {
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
function fund(g: RiftboundTestEngine, id: string, discount = 0, player: PlayerId = "p1") {
  const c = getGameplayCard(id).cost;
  g.asPlayer(player).energy(Math.max(0, c.energy - discount));
  if (c.power) g.asPlayer(player).power(runes[c.domains[0] ?? "fury"], c.power);
}
function play(
  g: RiftboundTestEngine,
  id: string,
  location: Location = "p1:base",
  discount = 0,
  player: PlayerId = "p1",
  targets: string[][] = [],
) {
  fund(g, id, discount, player);
  const card = g.id(player, id, "hand");
  g.asPlayer(player).play(card, { location, targets });
  g.settle({ triggerOrder: "listed" });
  return card;
}
function conquer(g: RiftboundTestEngine) {
  g.playerOne.move([g.id("p1", unit, "board")], "battlefield:0");
  for (let i = 0; i < 30 && !g.state.prompt && (g.state.showdown || g.state.chain.length); i++) {
    g.pass();
    g.settle({ triggerOrder: "listed" });
  }
}
function predict(g: RiftboundTestEngine, recycle = false) {
  const p = g.state.prompt;
  if (p?.type !== "cards" || p.reason !== "predict") throw new Error("Expected Predict");
  g.asPlayer(p.player).chooseCards(recycle ? [p.options[0]] : []);
  g.settle({ triggerOrder: "listed" });
}
describe("Hunters' Circle", () => {
  it("discounts the first gear or unit together, preserves Power, and rolls back failed plays", () => {
    const g = setup({
      hand: [standard, unit],
      board: [{ cardId: unit, location: "battlefield:0" }],
    });
    const gear = play(g, standard, "battlefield:0", 1);
    expect(g.card(gear).zone).toBe("board");
    expect(g.playerOne.state.energy).toBe(0);
    expect(g.playerOne.state.power.fury).toBe(0);
    g.playerOne.energy(3);
    const card = g.id("p1", unit, "hand"),
      before = g.state;
    g.playerOne.expectFailure({ type: "play", card, location: "battlefield:0" });
    expect(g.state).toEqual(before);
    g.playerOne.energy(1);
    g.playerOne.play(card, { location: "battlefield:0" });
    g.settle({ triggerOrder: "listed" });
    expect(g.playerOne.state.energy).toBe(0);
  });
  it("does not spend the local first play on a base unit or a spell", () => {
    const g = setup({
      hand: [unit, unit, draw],
      board: [{ cardId: unit, location: "battlefield:0" }],
    });
    const [first, second] = g.ids("p1", unit, "hand");
    fund(g, unit);
    g.playerOne.play(first);
    g.settle({ triggerOrder: "listed" });
    play(g, draw);
    g.playerOne.energy(3);
    const action = { type: "play" as const, card: second, location: "battlefield:0" as const };
    expect([...suggestedActions(g.state, "p1")]).toContainEqual(expect.objectContaining(action));
    expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p1", action).ok).toBe(true);
    g.act("p1", action);
    g.settle({ triggerOrder: "listed" });
    expect(g.playerOne.state.energy).toBe(0);
  });
  it("does not require control and keeps players and turns independent", () => {
    const g = setup(
      { hand: [standard, standard] },
      { hand: [standard], board: [{ cardId: unit, location: "battlefield:0" }] },
    );
    play(g, standard, "battlefield:0", 1);
    end(g);
    play(g, standard, "battlefield:0", 1, "p2");
    // Deploy gear dies on the opposing hold; that does not change its earlier payment history.
    end(g);
    play(g, standard, "battlefield:0", 1);
    expect(g.playerOne.state.energy).toBe(0);
  });
  it("lets the first neutral token's discount pay Accelerate Energy without multiplying the discount", () => {
    const g = setup({
      hand: [encore, unit],
      board: [{ cardId: "sfd-029-221" }, { cardId: unit, location: "battlefield:0" }],
    });
    fund(g, encore);
    g.playerOne.play(g.id("p1", encore, "hand"), { modes: [1, 2], targets: [[]] });
    g.settle({ triggerOrder: "listed" });
    expect(g.state.prompt?.type).toBe("finalizePlay");
    const first = g.state.pendingPlays![0].card;
    g.playerOne.power(runes.fury, 1);
    g.playerOne.play(first, { location: "battlefield:0", accelerate: true });
    g.settle({ triggerOrder: "listed" });
    expect(g.card(first).ready).toBe(true);
    expect(g.playerOne.state.energy).toBe(0);
    const second = g.state.pendingPlays![0].card;
    g.playerOne.play(second, { location: "p1:base" });
    g.settle({ triggerOrder: "listed" });
    g.playerOne.energy(3);
    g.playerOne.expectFailure({
      type: "play",
      card: g.id("p1", unit, "hand"),
      location: "battlefield:0",
    });
  });
  it("a direct zero-cost token still consumes its location's first play", () => {
    const g = setup({ hand: [encore, unit], board: [{ cardId: unit, location: "battlefield:0" }] });
    fund(g, encore);
    g.playerOne.play(g.id("p1", encore, "hand"), { modes: [1, 2], targets: [[]] });
    g.settle({ triggerOrder: "listed" });
    g.playerOne.chooseLocation("battlefield:0");
    g.settle({ triggerOrder: "listed" });
    g.playerOne.chooseLocation("p1:base");
    g.settle({ triggerOrder: "listed" });
    expect(g.playerOne.state.unitOrGearFinalizationLocations).toEqual(["battlefield:0"]);
    g.playerOne.energy(3);
    g.playerOne.expectFailure({
      type: "play",
      card: g.id("p1", unit, "hand"),
      location: "battlefield:0",
    });
  });
  it("does not reduce an off-turn facedown unit's Accelerate cost", () => {
    const hidden = "rad-095-167";
    const g = setup(
      {
        hand: [hidden],
        board: [{ cardId: "sfd-029-221" }, { cardId: unit, location: "battlefield:0" }],
      },
      { hand: [draw] },
    );
    const card = g.id("p1", hidden, "hand");
    g.playerOne.power(runes.chaos, 1);
    g.playerOne.hide(card, "battlefield:0");
    end(g);
    fund(g, draw, 0, "p2");
    g.playerTwo.play(g.id("p2", draw, "hand"));
    g.pass();
    g.playerOne.power(runes.chaos, 1);
    const before = g.state;
    g.playerOne.expectFailure({ type: "play", card, accelerate: true });
    expect(g.state).toEqual(before);
    g.playerOne.energy(1);
    g.playerOne.play(card, { accelerate: true });
    g.settle({ triggerOrder: "listed" });
    expect(g.card(card).ready).toBe(true);
    expect(g.playerOne.state.energy).toBe(0);
  });
});
describe("Rakelstake", () => {
  it("privately Predicts once for the first gear or unit, even when its controller does not control the battlefield", () => {
    const g = setup(
      { hand: [standard, standard] },
      { hand: [standard], board: [{ cardId: unit, location: "battlefield:0" }] },
      [rakelstake, "ogn-278-298"],
    );
    const top = g.playerOne.state.deck[0];
    play(g, standard, "battlefield:0");
    expect(g.state.prompt).toMatchObject({
      type: "cards",
      reason: "predict",
      player: "p1",
      options: [top],
    });
    expect(projectGame(g.state, "p1").choiceCards).toHaveLength(1);
    expect(projectGame(g.state, "p2").choiceCards).toBeUndefined();
    const action = { type: "chooseCards" as const, cards: [top] };
    expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p1", action).ok).toBe(true);
    g.act("p1", action);
    g.settle({ triggerOrder: "listed" });
    expect(g.playerOne.state.deck.at(-1)).toBe(top);
    play(g, standard, "battlefield:0");
    expect(g.state.prompt).toBeUndefined();
    end(g);
    play(g, standard, "battlefield:0", 0, "p2");
    expect(g.state.prompt).toMatchObject({ type: "cards", reason: "predict", player: "p2" });
    predict(g);
  });
  it("does not count base or distant plays, but shares unit and gear plays at the actual field", () => {
    const g = setup(
      { hand: [unit, unit, standard], board: [{ cardId: unit, location: "battlefield:0" }] },
      {},
      [rakelstake, "ogn-278-298"],
    );
    play(g, unit);
    expect(g.state.prompt).toBeUndefined();
    play(g, standard, "battlefield:1");
    expect(g.state.prompt).toBeUndefined();
    play(g, unit, "battlefield:0");
    expect(g.state.prompt?.type).toBe("cards");
    predict(g);
    expect(g.state.prompt).toBeUndefined();
  });
  it("Predicts only once when two zero-cost tokens are played here by the same spell", () => {
    const g = setup({ hand: [encore], board: [{ cardId: unit, location: "battlefield:0" }] }, {}, [
      rakelstake,
      "ogn-278-298",
    ]);
    fund(g, encore);
    g.playerOne.play(g.id("p1", encore, "hand"), { modes: [1, 2], targets: [[]] });
    g.settle({ triggerOrder: "listed" });
    for (let i = 0; i < 2; i++) {
      g.playerOne.chooseLocation("battlefield:0");
      g.settle({ triggerOrder: "listed" });
    }
    predict(g);
    expect(g.state.prompt).toBeUndefined();
    expect(g.state.chain).toHaveLength(0);
  });
  it("keeps each physical battlefield's first-play limit independent", () => {
    const g = setup({ hand: [standard, standard] }, {}, [rakelstake, rakelstake]);
    for (const location of ["battlefield:0", "battlefield:1"] as const) {
      play(g, standard, location);
      predict(g);
    }
    expect(g.playerOne.state.unitOrGearPlayLocations).toEqual(["battlefield:0", "battlefield:1"]);
  });
});
describe("Packed Amphitheater", () => {
  it.each([amphitheater, "rad-184-167"])(
    "continuously boosts only champion units here and removes the bonus on departure: %s",
    (printing) => {
      const g = setup(
        {
          hand: ["ogn-104-298"],
          board: [
            { cardId: champion },
            { cardId: champion, location: "battlefield:0" },
            { cardId: unit, location: "battlefield:0" },
          ],
        },
        {},
        [printing, "ogn-278-298"],
      );
      const [atBase, here] = g.ids("p1", champion, "board");
      expect(g.might(atBase)).toBe(3);
      expect(g.might(here)).toBe(4);
      expect(g.might(g.id("p1", unit, "board"))).toBe(4);
      g.playerOne.move([atBase], "battlefield:0");
      g.settle({ triggerOrder: "listed" });
      expect(g.might(atBase)).toBe(4);
      play(g, "ogn-104-298", "p1:base", 0, "p1", [[atBase]]);
      expect(g.might(atBase)).toBe(3);
    },
  );
  it("boosts opposing champions in the same combat regardless of ownership", () => {
    const g = setup(
      { board: [{ cardId: champion, owner: "p2" }] },
      { board: [{ cardId: champion, location: "battlefield:0" }] },
      [amphitheater, "ogn-278-298"],
    );
    const attacker = g.id("p1", champion, "board"),
      defender = g.id("p2", champion, "board");
    g.playerOne.move([attacker], "battlefield:0");
    g.settle({ triggerOrder: "listed" });
    expect(g.might(attacker)).toBe(4);
    expect(g.might(defender)).toBe(4);
  });
  it("uses copy-layer champion status on a Reflection token", () => {
    const mirror = "unl-200-219";
    const g = setup(
      {
        hand: [mirror],
        board: [{ cardId: champion }, { cardId: unit, location: "battlefield:0" }],
      },
      {},
      [amphitheater, "ogn-278-298"],
    );
    play(g, mirror, "p1:base", 0, "p1", [[g.id("p1", champion, "board")]]);
    const copy = g.id("p1", "unl-t06", "board");
    expect(definition(g.card(copy)).champion).toBe(true);
    expect(g.might(copy)).toBe(3);
    g.playerOne.move([copy], "battlefield:0");
    g.settle({ triggerOrder: "listed" });
    expect(g.might(copy)).toBe(4);
  });
});
describe("Ruined Monastery", () => {
  it.each([false, true])(
    "decides whether to perform the whole trigger at finalization, choice %s",
    (accept) => {
      const g = setup(
        { hand: [draw], runeDeck: [runes.fury, runes.fury], board: [{ cardId: unit }] },
        {},
        [monastery, "ogn-278-298"],
      );
      const card = g.id("p1", draw, "hand"),
        rune = g.playerOne.state.runeDeck[0];
      conquer(g);
      expect(g.state.prompt).toMatchObject({ type: "targets", player: "p1" });
      g.playerOne.chooseTargets([], { payCost: accept });
      expect(g.card(card).zone).toBe("hand");
      g.settle({ triggerOrder: "listed" });
      if (accept) {
        expect(g.state.prompt).toMatchObject({ type: "cards", reason: "discard" });
        g.playerOne.chooseCards([card]);
        g.settle({ triggerOrder: "listed" });
        expect(g.card(card).zone).toBe("trash");
        expect(g.card(rune)).toMatchObject({ zone: "board", ready: false });
        expect(g.playerOne.state.runeDeck).toHaveLength(1);
      } else {
        expect(g.card(card).zone).toBe("hand");
        expect(g.playerOne.state.runeDeck).toHaveLength(2);
      }
    },
  );
  it("still channels when there is no card to discard", () => {
    const g = setup({ runeDeck: [runes.fury], board: [{ cardId: unit }] }, {}, [
      monastery,
      "ogn-278-298",
    ]);
    const rune = g.playerOne.state.runeDeck[0];
    conquer(g);
    g.playerOne.chooseTargets([], { payCost: true });
    g.settle({ triggerOrder: "listed" });
    expect(g.card(rune)).toMatchObject({ zone: "board", ready: false });
    expect(g.playerOne.state.hand).toHaveLength(0);
  });
  it("still discards if there is no rune to channel", () => {
    const g = setup({ hand: [draw], board: [{ cardId: unit }] }, {}, [monastery, "ogn-278-298"]);
    const card = g.id("p1", draw, "hand");
    conquer(g);
    g.playerOne.chooseTargets([], { payCost: true });
    g.settle({ triggerOrder: "listed" });
    g.playerOne.chooseCards([card]);
    g.settle({ triggerOrder: "listed" });
    expect(g.card(card).zone).toBe("trash");
    expect(g.playerOne.state.runeDeck).toHaveLength(0);
  });
});
