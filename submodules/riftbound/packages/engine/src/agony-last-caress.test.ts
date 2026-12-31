import { describe, expect, it } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import { RiftboundTestEngine, applyAction, suggestedActions } from "./index.ts";
import type { PlayerFixture, PlayerId, Location } from "./index.ts";
const agony = "rad-153-167",
  caress = "rad-154-167",
  unit = "ogn-219-298",
  hidden = "rad-095-167",
  draw = "ogn-083-298",
  fae = "ogn-097-298";
const runes = {
  fury: "ogn-007-298",
  calm: "ogn-042-298",
  mind: "ogn-089-298",
  body: "ogn-126-298",
  chaos: "ogn-166-298",
  order: "ogn-214-298",
};
const resources = () =>
  Object.values(runes).flatMap((cardId) => Array.from({ length: 10 }, () => ({ cardId })));
function setup(
  p1: PlayerFixture = {},
  p2: PlayerFixture = {},
  fields = ["ogn-278-298", "ogn-278-298"],
) {
  return new RiftboundTestEngine(
    {
      p1: { ...p1, board: [...resources(), ...(p1.board ?? [])] },
      p2: { ...p2, board: [...resources(), ...(p2.board ?? [])] },
    },
    fields,
  );
}

function fund(g: RiftboundTestEngine, cardId: string, player: PlayerId = "p1") {
  const c = getGameplayCard(cardId).cost;
  g.asPlayer(player).energy(c.energy);
  if (c.power) g.asPlayer(player).power(runes[c.domains[0]], c.power);
}
function cast(g: RiftboundTestEngine, cardId = caress, player: PlayerId = "p1") {
  if (g.state.priority !== player) g.pass();
  fund(g, cardId, player);
  g.asPlayer(player).play(g.id(player, cardId, "hand"));
  g.settle({ triggerOrder: "listed" });
}
function hide(g: RiftboundTestEngine, card: string, player: PlayerId = "p1") {
  g.asPlayer(player).power(runes.chaos, 1);
  g.asPlayer(player).hide(card, player === "p1" ? "battlefield:0" : "battlefield:1");
}
function openReactionWindow(g: RiftboundTestEngine) {
  const player = g.state.turnPlayer;
  fund(g, draw, player);
  g.asPlayer(player).play(g.id(player, draw, "hand"));
  g.pass();
}
function nextTurn(g: RiftboundTestEngine) {
  g.asPlayer(g.state.turnPlayer).endTurn();
  g.settle({ triggerOrder: "listed" });
}
describe("Agony's Embrace", () => {
  it.each([agony, "rad-175-167"])(
    "draws only for the first friendly facedown play each turn: %s",
    (printing) => {
      const g = setup({
        legend: printing,
        hand: [hidden, hidden, unit],
        board: [{ cardId: unit, location: "battlefield:0" }],
      });
      const cards = g.ids("p1", hidden, "hand");
      for (const card of cards) hide(g, card);
      nextTurn(g);
      nextTurn(g);
      fund(g, unit);
      g.playerOne.play(g.id("p1", unit, "hand"));
      g.settle({ triggerOrder: "listed" });
      const before = g.playerOne.state.hand.length;
      g.playerOne.play(cards[0]);
      g.settle({ triggerOrder: "listed" });
      expect(g.playerOne.state.hand).toHaveLength(before + 1);
      expect(g.state.prompt).toBeUndefined();
      g.playerOne.play(cards[1]);
      g.settle({ triggerOrder: "listed" });
      expect(g.playerOne.state.hand).toHaveLength(before + 1);
    },
  );
  it.each([agony, "rad-175-167"])(
    "draws before discarding off-turn and resets on the next turn: %s",
    (printing) => {
      const g = setup(
        {
          legend: printing,
          hand: [draw, draw],
          board: [{ cardId: unit, location: "battlefield:0" }],
        },
        { hand: [draw] },
      );
      const cards = g.ids("p1", draw, "hand");
      for (const card of cards) hide(g, card);
      nextTurn(g);
      openReactionWindow(g);
      const before = g.playerOne.state.hand.length;
      g.playerOne.play(cards[0]);
      g.settle({ triggerOrder: "listed" });
      expect(g.playerOne.state.hand).toHaveLength(before + 3);
      expect(g.state.prompt).toMatchObject({
        type: "cards",
        reason: "discard",
        player: "p1",
        min: 1,
        max: 1,
      });
      const drawn = g.playerOne.state.hand.at(-1)!;
      const action = { type: "chooseCards" as const, cards: [drawn] };
      expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p1", action).ok).toBe(true);
      g.act("p1", action);
      g.settle({ triggerOrder: "listed" });
      expect(g.card(drawn).zone).toBe("trash");
      expect(g.playerOne.state.hand).toHaveLength(before + 2);
      nextTurn(g);
      const now = g.playerOne.state.hand.length;
      g.playerOne.play(cards[1]);
      g.settle({ triggerOrder: "listed" });
      expect(g.playerOne.state.hand).toHaveLength(now + 3);
      expect(g.state.prompt).toBeUndefined();
    },
  );
  it("does not observe an opponent's facedown play or spend its own trigger on it", () => {
    const g = setup(
      { legend: agony, hand: [draw, caress], board: [{ cardId: unit, location: "battlefield:0" }] },
      { hand: [draw], board: [{ cardId: unit, location: "battlefield:1" }] },
    );
    const own = g.id("p1", draw, "hand"),
      enemy = g.id("p2", draw, "hand");
    hide(g, own);
    nextTurn(g);
    hide(g, enemy, "p2");
    nextTurn(g);
    fund(g, caress);
    g.playerOne.play(g.id("p1", caress, "hand"));
    const before = g.playerOne.state.hand.length;
    g.pass();
    g.playerTwo.play(enemy);
    g.settle({ triggerOrder: "listed" });
    expect(g.playerOne.state.hand).toHaveLength(before);
    if (g.state.priority !== "p1") g.pass();
    g.playerOne.play(own);
    g.settle({ triggerOrder: "listed" });
    expect(g.playerOne.state.hand).toHaveLength(before + 3);
  });
});
describe("Last Caress", () => {
  it.each(["battlefield:0", "battlefield:1", "p1:base"] as const)(
    "permits the next unit at %s and puts its Buff on the chain",
    (location) => {
      const g = setup(
        { hand: [caress, unit, unit] },
        { board: [{ cardId: unit, location: "battlefield:1" }] },
      );
      cast(g);
      const [first, second] = g.ids("p1", unit, "hand");
      fund(g, unit);
      const action = { type: "play" as const, card: first, location };
      expect([...suggestedActions(g.state, "p1")]).toContainEqual(expect.objectContaining(action));
      expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p1", action).ok).toBe(true);
      g.act("p1", action);
      expect(g.card(first)).toMatchObject({ zone: "board", location, buff: 0 });
      expect(g.playerOne.state.nextUnitPlays).toBeUndefined();
      g.settle({ triggerOrder: "listed" });
      expect(g.card(first).buff).toBe(1);
      if (location === "p1:base") {
        fund(g, unit);
        const before = g.state;
        g.playerOne.expectFailure({ type: "play", card: second, location: "battlefield:0" });
        expect(g.state).toEqual(before);
      }
    },
  );
  it("redirects a facedown unit off-turn, using its destination for Hidden play-effect targets", () => {
    const g = setup(
      { hand: [caress, fae, unit], board: [{ cardId: unit, location: "battlefield:0" }] },
      { hand: [draw], board: [{ cardId: unit, location: "battlefield:1" }] },
    );
    const card = g.id("p1", fae, "hand"),
      local = g.id("p2", unit, "board"),
      distant = g.id("p1", unit, "board");
    hide(g, card);
    nextTurn(g);
    openReactionWindow(g);
    fund(g, caress);
    g.playerOne.play(g.id("p1", caress, "hand"));
    g.pass();
    g.pass();
    if (g.state.priority !== "p1") g.pass();
    // Location permission does not grant Reaction to an ordinary unit in hand.
    fund(g, unit);
    g.playerOne.expectFailure({
      type: "play",
      card: g.id("p1", unit, "hand"),
      location: "battlefield:1",
    });
    const action = { type: "play" as const, card, location: "battlefield:1" as const };
    expect([...suggestedActions(g.state, "p1")]).toContainEqual(expect.objectContaining(action));
    g.act("p1", action);
    g.settle({ triggerOrder: "listed" });
    expect(g.state.prompt).toMatchObject({ type: "targets" });
    g.playerOne.expectFailure({ type: "chooseTargets", targets: [[distant]] });
    g.playerOne.chooseTargets([[local]]);
    g.settle({ triggerOrder: "listed" });
    expect(g.card(card)).toMatchObject({ location: "battlefield:1", buff: 1 });
    expect(g.might(local)).toBe(2);
    expect(g.might(distant)).toBe(4);
  });
  it("keeps a newly hidden unit's turn restriction and forbids a facedown unit entering base", () => {
    const g = setup({
      hand: [caress, caress, hidden],
      board: [{ cardId: unit, location: "battlefield:0" }],
    });
    const card = g.id("p1", hidden, "hand");
    hide(g, card);
    cast(g);
    const before = g.state;
    for (const location of ["battlefield:0", "battlefield:1", "p1:base"] as Location[])
      g.playerOne.expectFailure({ type: "play", card, location });
    expect(g.state).toEqual(before);
    nextTurn(g);
    nextTurn(g);
    cast(g);
    expect(g.playerOne.state.nextUnitPlays).toHaveLength(1);
    g.playerOne.expectFailure({ type: "play", card, location: "p1:base" });
  });
  it.each(["rockfall", "warden"])(
    "preserves the %s prohibition without consuming its benefit",
    (restriction) => {
      const g = setup(
        { hand: [caress, unit] },
        restriction === "warden"
          ? { board: [{ cardId: "ogn-070-298", location: "battlefield:1" }] }
          : {},
        [restriction === "rockfall" ? "sfd-216-221" : "ogn-278-298", "ogn-278-298"],
      );
      cast(g);
      fund(g, unit);
      const card = g.id("p1", unit, "hand"),
        before = g.state;
      g.playerOne.expectFailure({ type: "play", card, location: "battlefield:0" });
      expect(g.state).toEqual(before);
      g.playerOne.play(card);
      g.settle({ triggerOrder: "listed" });
      expect(g.card(card).buff).toBe(1);
    },
  );
  it("multiple Caresses apply to the same unit, and Buff still gives only one buff", () => {
    const g = setup({ hand: [caress, caress, unit] });
    cast(g);
    cast(g);
    expect(g.playerOne.state.nextUnitPlays).toHaveLength(2);
    const card = g.id("p1", unit, "hand");
    fund(g, unit);
    g.playerOne.play(card);
    g.settle({ triggerOrder: "listed" });
    expect(g.card(card).buff).toBe(1);
    expect(g.playerOne.state.nextUnitPlays).toBeUndefined();
  });
  it("ignores intervening spells and gear, then expires unused at the end of the turn", () => {
    const g = setup({ hand: [caress, draw, "rad-123-167", unit] });
    cast(g);
    cast(g, draw);
    cast(g, "rad-123-167");
    expect(g.playerOne.state.nextUnitPlays).toHaveLength(1);
    nextTurn(g);
    expect(g.playerOne.state.nextUnitPlays).toBeUndefined();
    nextTurn(g);
    fund(g, unit);
    g.playerOne.expectFailure({
      type: "play",
      card: g.id("p1", unit, "hand"),
      location: "battlefield:0",
    });
  });
  it("keeps an effect's mandatory play location while applying the next-unit Buff", () => {
    const help = "sfd-111-221";
    const g = setup({
      hand: [caress, help, unit],
      board: [{ cardId: unit, location: "battlefield:0" }],
    });
    cast(g);
    cast(g, help);
    const card = g.id("p1", unit, "hand");
    expect(g.state.prompt?.type).toBe("selectCards");
    g.playerOne.chooseCards([card]);
    g.settle({ triggerOrder: "listed" });
    expect(g.state.prompt?.type).toBe("finalizePlay");
    g.playerOne.energy(1);
    const before = g.state;
    for (const location of ["p1:base", "battlefield:1"] as const)
      g.playerOne.expectFailure({ type: "play", card, location });
    expect(g.state).toEqual(before);
    const action = { type: "play" as const, card, location: "battlefield:0" as const };
    expect([...suggestedActions(g.state, "p1")]).toContainEqual(expect.objectContaining(action));
    g.act("p1", action);
    g.settle({ triggerOrder: "listed" });
    expect(g.card(card)).toMatchObject({
      zone: "board",
      location: "battlefield:0",
      buff: 1,
    });
    expect(g.playerOne.state.nextUnitPlays).toBeUndefined();
  });
  it("does not buff a returned incarnation or a later replay of that unit", () => {
    const g = setup({ hand: [caress, unit, "ogn-104-298"] });
    cast(g);
    const card = g.id("p1", unit, "hand");
    fund(g, unit);
    g.playerOne.play(card);
    expect(g.card(card).buff).toBe(0);
    fund(g, "ogn-104-298");
    g.playerOne.play(g.id("p1", "ogn-104-298", "hand"), { targets: [[card]] });
    g.settle({ triggerOrder: "listed" });
    expect(g.card(card)).toMatchObject({ zone: "hand", buff: 0 });
    fund(g, unit);
    g.playerOne.play(card);
    g.settle({ triggerOrder: "listed" });
    expect(g.card(card)).toMatchObject({ zone: "board", buff: 0 });
  });
  it("applies to only the first of two independently placed unit tokens", () => {
    const g = setup({ hand: [caress, "rad-152-167"] });
    cast(g);
    fund(g, "rad-152-167");
    g.playerOne.play(g.id("p1", "rad-152-167", "hand"), { modes: [1, 2], targets: [[]] });
    g.settle({ triggerOrder: "listed" });
    expect(g.state.prompt).toMatchObject({
      type: "token",
      locations: ["p1:base", "battlefield:0", "battlefield:1"],
    });
    g.playerOne.chooseLocation("battlefield:0");
    g.settle({ triggerOrder: "listed" });
    expect(g.state.prompt).toMatchObject({
      type: "token",
      locations: ["p1:base"],
    });
    g.playerOne.chooseLocation("p1:base");
    g.settle({ triggerOrder: "listed" });
    const tokens = g.ids("p1", "ven-t04", "board");
    expect(tokens.map((id) => g.card(id).buff).sort()).toEqual([0, 1]);
    expect(g.playerOne.state.nextUnitPlays).toBeUndefined();
  });
});
