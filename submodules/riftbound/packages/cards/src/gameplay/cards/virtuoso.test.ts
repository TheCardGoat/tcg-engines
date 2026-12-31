import { describe, expect, it } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import {
  RiftboundTestEngine,
  applyAction,
  projectGame,
  testRunes,
  runeBoard,
} from "../../../../engine/src/index.ts";
import type { PlayerFixture, PlayerId } from "../../../../engine/src/index.ts";
const virtuoso = "unl-181-219",
  consult = "ogn-083-298",
  unit = "ogn-219-298",
  portal = "sfd-078-221";
const runes = testRunes;
function setup(p1: PlayerFixture = {}, p2: PlayerFixture = {}) {
  const resources = () => runeBoard(12);
  return new RiftboundTestEngine(
    {
      p1: {
        legend: virtuoso,
        hand: [consult],
        ...p1,
        board: [...resources(), ...(p1.board ?? [])],
      },
      p2: { ...p2, board: [...resources(), ...(p2.board ?? [])] },
    },
    ["ogn-278-298", "ogn-278-298"],
  );
}

function fund(g: RiftboundTestEngine, cardId: string, player: PlayerId = "p1") {
  const c = getGameplayCard(cardId).cost;
  g.asPlayer(player).energy(c.energy);
  if (c.power) g.asPlayer(player).power(runes[c.domains[0]], c.power);
}
function cast(
  g: RiftboundTestEngine,
  cardId = consult,
  targets: string[][] = [],
  player: PlayerId = "p1",
) {
  const id = g.id(player, cardId, "hand");
  fund(g, cardId, player);
  g.asPlayer(player).play(id, { targets });
  g.settle({ triggerOrder: "listed" });
  return id;
}
function accept(g: RiftboundTestEngine, player: PlayerId = "p1", payCost = true) {
  expect(g.state.prompt).toMatchObject({ type: "targets", player });
  const action = { type: "chooseTargets" as const, targets: [], payCost };
  expect(applyAction(JSON.parse(JSON.stringify(g.state)), player, action).ok).toBe(true);
  g.act(player, action);
  g.settle({ triggerOrder: "listed" });
}
function linked(g: RiftboundTestEngine, player: PlayerId = "p1") {
  const source = Object.values(g.state.cards).find(
    (card) =>
      card.controller === player &&
      card.zone === "legend" &&
      getGameplayCard(card.cardId).name === "Virtuoso",
  )!.id;
  return (g.state.linkedBanishments ?? [])
    .filter((l) => l.source.id === source && l.key === "virtuosoSpells")
    .flatMap((l) => l.cards)
    .filter((ref) => g.card(ref.id).zone === "banished" && g.card(ref.id).version === ref.version)
    .map((ref) => ref.id);
}
describe("Virtuoso", () => {
  it.each([virtuoso, "unl-226-219", "unl-226-star-219"])(
    "links the resolved spell to printing %s, after its draw effect",
    (legend) => {
      const g = setup({ legend }),
        deck = g.playerOne.state.deck,
        id = cast(g);
      expect(g.card(id).zone).toBe("trash");
      expect(g.playerOne.state.hand).toEqual(deck.slice(0, 2));
      expect(linked(g)).toEqual([]);
      expect(projectGame(g.state, "p2").players.p1.hand).toBeUndefined();
      expect(g.playerOne.hasSuggestedAction((a) => a.type === "chooseTargets")).toBe(true);
      accept(g);
      expect(g.card(id).zone).toBe("banished");
      expect(linked(g)).toEqual([id]);
      expect(g.playerOne.state.deck).toEqual(deck.slice(2));
    },
  );
  it("may decline without banishing the spell", () => {
    const g = setup(),
      id = cast(g);
    accept(g, "p1", false);
    expect(g.card(id).zone).toBe("trash");
    expect(linked(g)).toEqual([]);
  });
  it("releases exactly four linked spells, channels four ready runes, draws one, and starts a fresh group", () => {
    const g = setup({
        hand: Array(5).fill(consult),
        runeDeck: [runes.fury, runes.mind, runes.fury, runes.mind, runes.fury],
      }),
      deck = g.playerOne.state.deck,
      runeDeck = g.playerOne.state.runeDeck,
      ids = g.ids("p1", consult, "hand");
    for (let i = 0; i < 4; i++) {
      const id = cast(g);
      expect(id).toBe(ids[i]);
      accept(g);
      if (i < 3) {
        expect(linked(g)).toEqual(ids.slice(0, i + 1));
        expect(g.playerOne.state.runeDeck).toEqual(runeDeck);
      }
    }
    for (const id of ids.slice(0, 4)) expect(g.card(id).zone).toBe("trash");
    expect(linked(g)).toEqual([]);
    expect(g.playerOne.state.runeDeck).toEqual(runeDeck.slice(4));
    for (const id of runeDeck.slice(0, 4))
      expect(g.card(id)).toMatchObject({ zone: "board", ready: true });
    expect(g.playerOne.state.deck).toEqual(deck.slice(9));
    cast(g);
    accept(g);
    expect(linked(g)).toEqual([ids[4]]);
    expect(g.playerOne.state.runeDeck).toEqual(runeDeck.slice(4));
  });
  it("draws after channeling as many as remain in a short rune deck", () => {
    const g = setup({ hand: Array(4).fill(consult), runeDeck: [runes.fury, runes.mind] }),
      deck = g.playerOne.state.deck;
    for (let i = 0; i < 4; i++) {
      cast(g);
      accept(g);
    }
    expect(g.playerOne.state.runeDeck).toEqual([]);
    expect(g.playerOne.state.deck).toEqual(deck.slice(9));
    expect(g.state.events.filter((e) => e.type === "burnout")).toHaveLength(0);
  });
  it("does not trigger from an unspent printed four-Energy cost played from Hidden", () => {
    const g = setup({ board: [{ cardId: unit, location: "battlefield:0" }] }),
      id = g.id("p1", consult, "hand");
    g.playerOne.power(runes.mind);
    g.playerOne.hide(id, "battlefield:0");
    g.playerOne.endTurn();
    g.settle({ triggerOrder: "listed" });
    g.playerTwo.endTurn();
    g.settle({ triggerOrder: "listed" });
    g.playerOne.play(id);
    g.settle({ triggerOrder: "listed" });
    expect(g.state.prompt).toBeUndefined();
    expect(g.card(id).zone).toBe("trash");
    expect(linked(g)).toEqual([]);
  });
  it("uses the discounted amount spent rather than printed Energy", () => {
    const sky = "ogn-014-298",
      big = "ogn-088-298",
      g = setup({ hand: [sky], board: [{ cardId: big, location: "battlefield:0" }] });
    g.playerOne.energy(1);
    g.playerOne.power(runes.fury, 1);
    const id = g.id("p1", sky, "hand");
    g.playerOne.play(id, { targets: [[g.id("p1", big, "board")]] });
    g.settle({ triggerOrder: "listed" });
    expect(g.state.prompt).toBeUndefined();
    expect(g.card(id).zone).toBe("trash");
    expect(linked(g)).toEqual([]);
  });
  it("counts Repeat's extra Energy but treats one repeated spell as only one spell", () => {
    const spell = "ven-049-166",
      g = setup({ hand: [spell], board: [{ cardId: portal }] }),
      deck = g.playerOne.state.deck;
    g.playerOne.power(runes.mind);
    g.playerOne.activate(g.id("p1", portal, "board"), 0);
    g.settle({ triggerOrder: "listed" });
    g.playerOne.energy(4);
    const id = g.id("p1", spell, "hand");
    g.playerOne.play(id, { repeat: [0] });
    g.settle({ triggerOrder: "listed" });
    accept(g);
    expect(linked(g)).toEqual([id]);
    expect(g.state.prompt).toBeUndefined();
    expect(g.playerOne.state.deck).toEqual(deck.slice(2));
  });
  it("does not trigger for a four-Energy permanent or an opponent's spell", () => {
    const big = "ogn-088-298",
      g = setup({ hand: [big] }, { hand: [consult] });
    cast(g, big);
    expect(g.state.prompt).toBeUndefined();
    g.playerOne.endTurn();
    g.settle({ triggerOrder: "listed" });
    cast(g, consult, [], "p2");
    expect(g.state.prompt).toBeUndefined();
    expect(linked(g)).toEqual([]);
  });
  it("waits for successful spell resolution and ignores a countered spell", () => {
    const counter = "ogn-064-298",
      g = setup({}, { hand: [counter] }),
      id = g.id("p1", consult, "hand");
    fund(g, consult);
    g.playerOne.play(id);
    expect(g.state.prompt).toBeUndefined();
    expect(linked(g)).toEqual([]);
    g.pass();
    fund(g, counter, "p2");
    g.playerTwo.play(g.id("p2", counter, "hand"), { targets: [[id]] });
    g.settle({ triggerOrder: "listed" });
    expect(g.state.prompt).toBeUndefined();
    expect(g.card(id).zone).toBe("trash");
    expect(linked(g)).toEqual([]);
  });
  it("does not claim a spell already banished by Flow", () => {
    const spell = "ven-049-166",
      g = setup({ hand: [], trash: [spell], board: [{ cardId: portal }] });
    g.playerOne.power(runes.mind);
    g.playerOne.activate(g.id("p1", portal, "board"), 0);
    g.settle({ triggerOrder: "listed" });
    g.playerOne.energy(4);
    const id = g.id("p1", spell, "trash");
    g.playerOne.play(id, { repeat: [0] });
    g.settle({ triggerOrder: "listed" });
    expect(g.card(id).zone).toBe("banished");
    const banishes = g.state.events.filter((e) => e.type === "banished" && e.card === id).length;
    accept(g);
    expect(linked(g)).toEqual([]);
    expect(g.state.events.filter((e) => e.type === "banished" && e.card === id)).toHaveLength(
      banishes,
    );
  });
  it("does not claim a spell banished by its own instructions", () => {
    const warp = "ogn-122-298",
      g = setup({ hand: [warp] }),
      id = cast(g, warp);
    expect(g.card(id).zone).toBe("banished");
    accept(g);
    expect(linked(g)).toEqual([]);
  });
  it("does not follow the resolved spell when an opponent recycles it in response", () => {
    const disposal = "unl-103-219",
      g = setup({}, { hand: [disposal] }),
      id = cast(g);
    g.playerOne.chooseTargets([]);
    g.pass();
    fund(g, disposal, "p2");
    g.playerTwo.play(g.id("p2", disposal, "hand"), { modes: [0], targets: [[id]] });
    g.settle({ triggerOrder: "listed" });
    expect(g.card(id).zone).toBe("deck");
    expect(linked(g)).toEqual([]);
  });
  it("does not combine spending on separate cheap spells", () => {
    const dredge = "ven-049-166",
      g = setup({ hand: [dredge, dredge] });
    cast(g, dredge);
    expect(g.state.prompt).toBeUndefined();
    cast(g, dredge);
    expect(g.state.prompt).toBeUndefined();
    expect(linked(g)).toEqual([]);
  });
  it("still triggers for a qualifying spell whose target became illegal", () => {
    const blast = "ogn-005-298",
      retreat = "ogn-104-298",
      g = setup(
        { hand: [blast] },
        { hand: [retreat], board: [{ cardId: unit, location: "battlefield:0" }] },
      ),
      id = g.id("p1", blast, "hand"),
      target = g.id("p2", unit, "board");
    fund(g, blast);
    g.playerOne.play(id, { targets: [[target]] });
    g.pass();
    fund(g, retreat, "p2");
    g.playerTwo.play(g.id("p2", retreat, "hand"), { targets: [[target]] });
    g.settle({ triggerOrder: "listed" });
    accept(g);
    expect(g.card(target).zone).toBe("hand");
    expect(linked(g)).toEqual([id]);
  });
  it("rejects the opponent's answer to the optional trigger without changing state", () => {
    const g = setup();
    cast(g);
    const before = g.state;
    g.playerTwo.expectFailure({ type: "chooseTargets", targets: [] });
    expect(g.state).toEqual(before);
    accept(g);
  });
  it("keeps each player's linked group separate", () => {
    const g = setup({ hand: [consult] }, { legend: virtuoso, hand: [consult] }),
      first = cast(g);
    accept(g);
    g.playerOne.endTurn();
    g.settle({ triggerOrder: "listed" });
    const second = cast(g, consult, [], "p2");
    accept(g, "p2");
    expect(linked(g, "p1")).toEqual([first]);
    expect(linked(g, "p2")).toEqual([second]);
  });
});
