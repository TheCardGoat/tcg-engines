import { expect, it } from "vite-plus/test";
import { allCards, getCard } from "@tcg/alpha-clash-cards";
import { createInitialState, validateDeck, type DeckConfig } from "../state.ts";
import { HUNTERS_DECK, STORM_DECK, card, Spec } from "../testing/index.ts";
const main = HUNTERS_DECK.map((c) => c.id);
const extras = STORM_DECK.slice(0, 15).map((c) => c.id);
const constructedBans = [
  "ac-ac1-120",
  "ac-ac1-021",
  "ac-ac1-066",
  "ac-ac1-039",
  "ac-ac1-093",
  "ac-ks-ac1-039",
  "ac-ks-ac1-066",
];
function match(deck: Partial<DeckConfig> = {}, eventStartDate?: string) {
  const base = eventStartDate === undefined ? main : storm;
  return createInitialState({
    id: "v8-construction",
    eventStartDate,
    players: {
      "player-one": { name: "One", deck: { contenderId: "ac-ac4-060", deckIds: base, ...deck } },
      "player-two": { name: "Two", deck: { contenderId: "ac-ac4-060", deckIds: base } },
    },
  });
}
it.each([0, 15])("accepts a %s-card Sideboard without dealing its cards into the match", (size) => {
  const state = match({ sideboardIds: extras.slice(0, size) });
  expect(Object.values(state.cards).filter((c) => c.owner === "player-one")).toHaveLength(51);
});
it("rejects a 16-card Sideboard", () =>
  expect(() => match({ sideboardIds: [...extras, card.bonnard.id] })).toThrow(/15/));
it.each(constructedBans)("rejects constructed-banned %s in either deck area", (id) => {
  expect(() => match({ deckIds: [...main.slice(1), id] })).toThrow(/banned/i);
  expect(() => match({ sideboardIds: [id] })).toThrow(/banned/i);
});
it("counts English-name copies across Main Deck and Sideboard", () =>
  expect(() => match({ sideboardIds: [card.riggins.id] })).toThrow(/at most 4/));
it("rejects a Contender in the Sideboard", () =>
  expect(() => match({ sideboardIds: ["ac-ac1-047"] })).toThrow(/Contender/));
it("counts Clash Buffs across Main Deck and Sideboard", () => {
  const buffs = allCards().filter((c) => c.cardType === "action" && c.subtype === "clash-buff");
  const four = Array.from({ length: 4 }, () => buffs[0].id);
  expect(() =>
    match({ deckIds: [...main.slice(4), ...four], sideboardIds: [buffs[1].id] }),
  ).toThrow(/Clash Buff/);
  expect(() => match({ deckIds: [...main.slice(4), ...four] })).not.toThrow();
});
it("counts Unrivaled and Rivaled across both deck areas", () => {
  const deckIds = [...main.slice(1), card.warSecond.id];
  expect(() => match({ deckIds, sideboardIds: ["ac-ac6-177"] })).toThrow(/Unrivaled/);
  expect(() => match({ deckIds, sideboardIds: ["ac-tp1-031"] })).toThrow(/Unrivaled and Rivaled/);
});
it("allows Annihilation with either declared face of Shadowlight, using both faces' colors", () => {
  for (const contenderId of ["ac-ac4-060", "ac-ac4-002"])
    expect(() => match({ contenderId, sideboardIds: ["ac-ac7-035"] })).not.toThrow();
  expect(() => match({ contenderId: "ac-ac1-047", sideboardIds: ["ac-ac7-035"] })).toThrow(
    /deck-building restriction/,
  );
});
it.each(["ac-ac1-094", "ac-ac1-095"])(
  "%s requires a blue Earth Contender at deck construction",
  (id) => {
    expect(() => match({ contenderId: "ac-ac1-071", sideboardIds: [id] })).not.toThrow();
    expect(() => match({ contenderId: "ac-st-001", sideboardIds: [id] })).toThrow(
      /deck-building restriction/,
    );
    expect(() => match({ contenderId: "ac-ac2-001", sideboardIds: [id] })).toThrow(
      /deck-building restriction/,
    );
  },
);
it("a deck-building color restriction does not prevent Annihilation being played on Shadowlight's white face", () => {
  const annihilation = getCard("ac-ac7-035");
  const g = Spec.fromFixture({
    playerOne: {
      contender: getCard("ac-ac4-060"),
      hand: [annihilation],
      resource: [card.riggins, card.riggins, card.riggins, card.riggins],
    },
    playerTwo: { clash: [{ card: card.krung, ready: false }] },
  });
  g.playerOne.play(annihilation);
  while (g.state.responseWindow) g.asPlayer(g.state.responseWindow.openFor).passRound();
  expect(g.playerTwo.zone(card.krung)).toBe("oblivion");
});

it("selective mulligans retain unselected real card instances and replace exactly the selected count", () => {
  const hand = [
    card.riggins,
    card.krung,
    card.gur,
    card.sidearm,
    card.vest,
    card.warcry,
    card.detroit,
    card.conquest,
  ];
  const g = Spec.fromFixture({
    phase: { name: "setup" },
    turnNumber: 0,
    playerOne: { hand, deck: STORM_DECK },
    playerTwo: { hand, deck: STORM_DECK },
  });
  const drawsBefore = g.state.moveLog.filter((e) => e.type === "effect.draw").length;
  const kept = hand.slice(2).map((c) => g.playerOne.at(c, "hand").instanceId);
  const selected = hand.slice(0, 2).map((c) => g.playerOne.at(c, "hand").instanceId);
  g.run({ type: "declareMulligan", playerId: "player-one", take: true });
  g.run({ type: "declareMulligan", playerId: "player-two", take: false });
  g.run({ type: "mulligan", playerId: "player-one", cardIds: selected });
  expect(g.playerOne.handCount()).toBe(8);
  for (const id of kept) expect(g.state.cards[id].zone).toBe("hand");
  expect(g.state.moveLog.filter((e) => e.type === "effect.draw")).toHaveLength(drawsBefore + 2);
  expect(g.state.deckOrder["player-one"]).toHaveLength(STORM_DECK.length);
  expect(g.state.mulligansResolved).toBe(true);
  expect(g.fail({ type: "mulligan", playerId: "player-one", cardIds: [] })).toBeTruthy();
});

it("Life From Ashes requires a Savior Contender at deck construction", () => {
  expect(() => match({ contenderId: "ac-ac7-072", sideboardIds: ["ac-ac7-101"] })).not.toThrow();
  expect(() => match({ contenderId: "ac-ac2-098", sideboardIds: ["ac-ac7-101"] })).toThrow(
    /deck-building restriction/,
  );
});

const storm = STORM_DECK.map((card) => card.id);
const january = "2027-01-01";
const december = "2026-12-31";
function official(deck: Partial<DeckConfig>, firstDay = january) {
  return validateDeck({ contenderId: "ac-ac4-060", deckIds: storm, ...deck }, firstDay);
}

it.each(["ac-ac6-188", "ac-ac3-011"])("uses the first day of the event for %s", (id) => {
  const sideboard = { sideboardIds: [id] };
  expect(() => match(sideboard, december)).not.toThrow();
  expect(() => match(sideboard, january)).toThrow(/banned/);
  expect(official({ deckIds: [...storm.slice(1), id] }, "2027-03-31")).toMatch(/banned/);
  expect(() => match(sideboard)).not.toThrow();
});

it("unbans only Incoming Support for season 1", () => {
  const sideboard = { sideboardIds: ["ac-ac1-021"] };
  expect(official(sideboard, december)).toMatch(/banned/);
  expect(official(sideboard)).toBeNull();
  for (const id of constructedBans.filter((id) => id !== "ac-ac1-021")) {
    expect(official({ sideboardIds: [id] })).toMatch(/banned/);
  }
});

it("combines printings in both deck areas for the one-copy limit and the standard four-copy limit", () => {
  const deckIds = [...storm.slice(1), "ac-ac1-001"];
  expect(official({ deckIds })).toBeNull();
  const deck = { deckIds, sideboardIds: ["ac-cvp-008"] };
  expect(official(deck)).toMatch(/at most 1 .*Denver/);
  expect(official(deck, december)).toBeNull();
  expect(official({ ...deck, sideboardIds: Array(4).fill("ac-cvp-008") }, december)).toMatch(
    /at most 4/,
  );
});

it("limits The Absence after checking the Contender requirement", () => {
  const contenderId = "ac-ac7-001";
  const id = "ac-ac7-016";
  expect(official({ contenderId, sideboardIds: [id] })).toBeNull();
  expect(official({ contenderId, sideboardIds: [id, id] })).toMatch(/at most 1 .*The Absence/);
  expect(official({ sideboardIds: [id] })).toMatch(/deck-building restriction/);
});

it("counts a staff promo towards the two-copy limit for Pestilence", () => {
  const deckIds = [...storm.slice(1), "ac-db1-054"];
  expect(official({ deckIds, sideboardIds: ["ac-ac2-033"] })).toBeNull();
  expect(official({ deckIds, sideboardIds: ["ac-ac2-033", "ac-db1-054"] })).toMatch(
    /at most 2 .*Pestilence/,
  );
});
it.each(["ac-ac3-010", "ac-ac3-139"])(
  "adds a Discarded Contender requirement to %s only for season 1",
  (id) => {
    expect(official({ sideboardIds: [id] }, december)).toBeNull();
    expect(official({ sideboardIds: [id] })).toMatch(/deck-building restriction/);
  },
);

it.each(["2027-02-29", "2027-1-20", "2027-01-02T18:00:00Z", ""])(
  "rejects malformed official dates (%s)",
  (date) => {
    expect(official({}, date)).toMatch(/event start date/i);
  },
);
it("does not claim to validate unreviewed seasons", () => {
  expect(official({}, "2027-04-01")).toMatch(/no reviewed/i);
});

it.each([
  ["ac-ac1-011", "ac-ac1-012"],
  ["ac-ac1-011", "ac-cvp-003"],
  ["ac-ac1-004", "ac-ac6-180"],
  ["ac-ac4-030", "ac-vtd1-016-p-black"],
  ["ac-ac1-049", "ac-vtd2-002-p-white"],
])("100.2f counts label variants of %s and %s across deck areas", (first, second) => {
  const deckIds = [...main.slice(4), first, first, first, first];
  expect(() => match({ deckIds })).not.toThrow();
  expect(() => match({ deckIds, sideboardIds: [second] })).toThrow(/at most 4/);
});

it.each([
  ["ac-ac1-107", "ac-ks-ac1-107", "clash"],
  ["ac-cvp-005", "ac-ac1-026", "clashground"],
  ["ac-ac2-033", "ac-db1-054", "clash"],
  ["ac-pp6-001", "ac-ac1-040", "action"],
  ["ac-sotv-055", "ac-sotv-047", "accessory"],
  ["ac-sotv-056", "ac-sotv-048", "accessory"],
] as const)("existing deck ID %s instantiates the reviewed definition %s", (id, owner, type) => {
  const state = match({ deckIds: [id, ...main.slice(1)] });
  const loaded = Object.values(state.cards).filter(
    (c) => c.owner === "player-one" && c.definitionId === owner,
  );
  expect(loaded).toHaveLength(1);
  expect(state.definitions[owner]).toEqual(getCard(id));
  expect(getCard(id).cardType).toBe(type);
});

it.each(["ac-ks-ac1-047", "ac-db1-074"])(
  "creates a match from an alternate Contender printing %s",
  (contenderId) => {
    const state = match({ contenderId });
    expect(state.cards[state.players["player-one"].contenderId].definitionId).toBe("ac-ac1-047");
  },
);
