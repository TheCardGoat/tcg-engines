import { expect, it } from "vite-plus/test";
import type { AcActionCard } from "@tcg/alpha-clash-types";
import { projectState } from "../projection.ts";
import type { PlayerId } from "../types.ts";
import { Spec } from "../testing/index.ts";

const card: AcActionCard = {
  id: "mulligan-card",
  name: "Opening Card",
  cardType: "action",
  subtype: "basic",
  colors: [],
  cost: { total: 0 },
  effects: [],
};
function fixture(first: PlayerId = "player-one", handSize = 8, deckSize = 12) {
  return Spec.fromFixture({
    phase: { name: "setup" },
    turnNumber: 0,
    activePlayer: first,
    definitions: [card],
    playerOne: {
      hand: Array.from({ length: handSize }, () => card),
      deck: Array.from({ length: deckSize }, () => card),
    },
    playerTwo: {
      hand: Array.from({ length: handSize }, () => card),
      deck: Array.from({ length: deckSize }, () => card),
    },
  });
}
function hand(g: Spec, player: PlayerId = "player-one") {
  return Object.values(g.state.cards)
    .filter((c) => c.controller === player && c.zone === "hand")
    .map((c) => c.instanceId);
}
function declare(g: Spec, p1 = true, p2 = true) {
  const order: readonly PlayerId[] =
    g.state.activePlayer === "player-one"
      ? ["player-one", "player-two"]
      : ["player-two", "player-one"];
  for (const playerId of order)
    g.run({ type: "declareMulligan", playerId, take: playerId === "player-one" ? p1 : p2 });
}
function select(g: Spec, playerId: PlayerId, cardIds: readonly string[]) {
  g.run({ type: "mulligan", playerId, cardIds });
}
it.each(["player-one", "player-two"] as const)(
  "declarations follow the starting player %s",
  (first) => {
    const g = fixture(first);
    const other = first === "player-one" ? "player-two" : "player-one";
    expect(g.fail({ type: "declareMulligan", playerId: other, take: true })).toContain(
      "starting-player order",
    );
    g.run({ type: "declareMulligan", playerId: first, take: false });
    g.run({ type: "declareMulligan", playerId: other, take: false });
    expect(g.state.mulligansResolved).toBe(true);
    g.run({ type: "startGame" });
    expect(g.state.activePlayer).toBe(first);
    expect(g.state.turnNumber).toBe(1);
  },
);
it("cannot start before declarations or outstanding selections", () => {
  const g = fixture();
  expect(g.fail({ type: "startGame" })).toContain("Complete mulligan");
  g.playerOne.declareMulligan(true);
  expect(g.fail({ type: "startGame" })).toContain("Complete mulligan");
  g.playerTwo.declareMulligan(false);
  expect(g.fail({ type: "startGame" })).toContain("Complete mulligan");
  select(g, "player-one", []);
  g.run({ type: "startGame" });
});
it("both keep declarations preserve every hand and deck", () => {
  const g = fixture();
  const h1 = hand(g),
    h2 = hand(g, "player-two"),
    deck = structuredClone(g.state.deckOrder),
    rng = g.state.rngState;
  declare(g, false, false);
  expect(hand(g)).toEqual(h1);
  expect(hand(g, "player-two")).toEqual(h2);
  expect(g.state.deckOrder).toEqual(deck);
  expect(g.state.rngState).toBe(rng);
  expect(g.state.players["player-one"].hasMulliganed).toBe(false);
  expect(g.state.players["player-two"].hasMulliganed).toBe(false);
});
it.each([0, 1, 3, 8, 10])("can replace exactly %s cards and keep all others", (count) => {
  const g = fixture("player-one", Math.max(8, count));
  const ids = hand(g),
    selected = ids.slice(0, count),
    kept = ids.slice(count),
    deckSize = g.state.deckOrder["player-one"].length;
  const drawsBefore = g.state.moveLog.filter((e) => e.type === "effect.draw").length;
  const versions = selected.map((id) => g.state.cards[id].objectVersion ?? 0);
  declare(g, true, false);
  select(g, "player-one", selected);
  expect(hand(g)).toHaveLength(ids.length);
  expect(g.state.deckOrder["player-one"]).toHaveLength(deckSize);
  for (const id of kept) expect(g.state.cards[id].zone).toBe("hand");
  selected.forEach((id, i) => expect(g.state.cards[id].objectVersion).toBeGreaterThan(versions[i]));
  expect(g.state.moveLog.filter((e) => e.type === "effect.draw")).toHaveLength(drawsBefore + count);
  expect(g.state.players["player-one"].hasMulliganed).toBe(true);
});
it("a first submitted selection changes neither hand, deck, RNG, object version, nor draw logs", () => {
  const g = fixture();
  declare(g);
  const before = structuredClone({
    cards: g.state.cards,
    decks: g.state.deckOrder,
    rng: g.state.rngState,
    log: g.state.moveLog,
  });
  select(g, "player-one", hand(g).slice(0, 2));
  expect(g.state.cards).toEqual(before.cards);
  expect(g.state.deckOrder).toEqual(before.decks);
  expect(g.state.rngState).toBe(before.rng);
  expect(g.state.moveLog).toEqual(before.log);
  expect(g.state.mulligansResolved).toBe(false);
  expect(g.fail({ type: "startGame" })).toContain("Complete mulligan");
  select(g, "player-two", hand(g, "player-two").slice(0, 3));
  expect(g.state.mulligansResolved).toBe(true);
  expect(
    g.state.moveLog.slice(before.log.length).filter((e) => e.type === "effect.draw"),
  ).toHaveLength(5);
  expect(g.state.mulliganSelections).toEqual({});
});
it("either player may submit the first private selection after ordered declarations", () => {
  const g = fixture();
  declare(g);
  select(g, "player-two", hand(g, "player-two").slice(0, 2));
  expect(g.state.mulligansResolved).toBe(false);
  select(g, "player-one", hand(g).slice(0, 1));
  expect(g.state.mulligansResolved).toBe(true);
});
it("selection submission order does not alter seeded replacements", () => {
  const a = fixture(),
    b = fixture();
  declare(a);
  declare(b);
  const one = hand(a).slice(0, 3),
    two = hand(a, "player-two").slice(0, 2);
  select(a, "player-one", one);
  select(a, "player-two", two);
  select(b, "player-two", two);
  select(b, "player-one", one);
  expect(b.state.cards).toEqual(a.state.cards);
  expect(b.state.deckOrder).toEqual(a.state.deckOrder);
  expect(b.state.rngState).toBe(a.state.rngState);
});
it("selected cards return before replacement draws, so an empty remaining deck is valid", () => {
  const g = fixture("player-one", 8, 0);
  const ids = hand(g);
  declare(g, true, false);
  select(g, "player-one", ids.slice(0, 3));
  expect(hand(g)).toHaveLength(8);
  expect(g.state.deckOrder["player-one"]).toEqual([]);
  expect(g.state.phase.name).toBe("setup");
  for (const id of ids.slice(0, 3)) expect(g.state.cards[id].objectVersion).toBe(2);
});
it("preserves saved declarations and a private selection", () => {
  const g = fixture();
  declare(g);
  select(g, "player-one", hand(g).slice(0, 3));
  const saved = Spec.fromState(structuredClone(g.state));
  const ids = hand(g, "player-two").slice(0, 2);
  select(g, "player-two", ids);
  select(saved, "player-two", ids);
  expect(saved.state).toEqual(g.state);
});
it("a saved single declaration still enforces the second declaration", () => {
  const g = fixture();
  g.playerOne.declareMulligan(true);
  const saved = Spec.fromState(structuredClone(g.state));
  expect(saved.fail({ type: "mulligan", playerId: "player-one", cardIds: [] })).toContain(
    "Both players",
  );
  saved.playerTwo.declareMulligan(false);
  select(saved, "player-one", []);
  expect(saved.state.mulligansResolved).toBe(true);
});
it("projects declarations publicly and pending selections without opposing selected identities", () => {
  const g = fixture();
  declare(g);
  const ids = hand(g).slice(0, 2);
  select(g, "player-one", ids);
  expect(projectState(g.state, "player-one").mulligan).toMatchObject({
    declarations: { "player-one": true, "player-two": true },
    selectedCardIds: ids,
    pendingSelections: ["player-two"],
    resolved: false,
  });
  expect(projectState(g.state, "player-two").mulligan.selectedCardIds).toBeNull();
  expect(projectState(g.state, "spectator").mulligan.selectedCardIds).toBeNull();
  expect(g.state.moveLog.some((e) => ids.some((id) => e.message.includes(id)))).toBe(false);
});
it("cannot select before both declarations", () => {
  const g = fixture();
  expect(g.fail({ type: "mulligan", playerId: "player-one", cardIds: [] })).toContain(
    "Both players",
  );
  g.playerOne.declareMulligan(true);
  expect(g.fail({ type: "mulligan", playerId: "player-one", cardIds: [] })).toContain(
    "Both players",
  );
});
it("a player who kept their hand cannot select cards", () => {
  const g = fixture();
  declare(g, false, true);
  expect(
    g.fail({ type: "mulligan", playerId: "player-one", cardIds: hand(g).slice(0, 1) }),
  ).toContain("chose to keep");
});
it.each(["duplicate", "opposing", "contender", "deck", "missing"] as const)(
  "rejects %s selections without changing state",
  (kind) => {
    const g = fixture();
    declare(g);
    const id = hand(g)[0];
    const ids =
      kind === "duplicate"
        ? [id, id]
        : kind === "opposing"
          ? [hand(g, "player-two")[0]]
          : kind === "contender"
            ? [g.playerOne.contender().instanceId]
            : kind === "deck"
              ? [g.state.deckOrder["player-one"][0]]
              : ["missing"];
    const before = structuredClone(g.state);
    expect(g.fail({ type: "mulligan", playerId: "player-one", cardIds: ids })).toBeTruthy();
    expect(g.state).toEqual(before);
    select(g, "player-one", [id]);
  },
);
it("a submitted selection cannot be replaced or duplicated", () => {
  const g = fixture();
  declare(g);
  select(g, "player-one", []);
  expect(g.fail({ type: "mulligan", playerId: "player-one", cardIds: hand(g) })).toContain(
    "one mulligan",
  );
  select(g, "player-two", []);
  expect(g.fail({ type: "mulligan", playerId: "player-one", cardIds: [] })).toContain(
    "one mulligan",
  );
});
it("declarations cannot be revised", () => {
  const g = fixture();
  g.playerOne.declareMulligan(true);
  expect(g.fail({ type: "declareMulligan", playerId: "player-one", take: false })).toContain(
    "one mulligan declaration",
  );
  expect(g.state.mulliganDeclarations["player-one"]).toBe(true);
});
it("both mulligan commands are restricted to setup", () => {
  const g = fixture();
  declare(g, false, false);
  g.run({ type: "startGame" });
  expect(g.fail({ type: "declareMulligan", playerId: "player-one", take: true })).toContain(
    "before the game",
  );
  expect(g.fail({ type: "mulligan", playerId: "player-one", cardIds: [] })).toContain(
    "before the game",
  );
});
it("a regular turn draw also creates a fresh hand object", () => {
  const g = fixture();
  const id = g.state.deckOrder["player-two"][0],
    version = g.state.cards[id].objectVersion ?? 0;
  declare(g, false, false);
  g.run({ type: "startGame" });
  g.playerOne.turn("skip");
  g.playerOne.endTurn();
  expect(g.state.cards[id].zone).toBe("hand");
  expect(g.state.cards[id].objectVersion).toBe(version + 1);
});
