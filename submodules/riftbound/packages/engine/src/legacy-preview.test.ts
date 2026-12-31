import { describe, expect, it } from "vitest";
import {
  getGameplayCard,
  gameplayCardsById,
  previewCardsById,
} from "@tcg/riftbound-cards/gameplay";
import {
  RiftboundTestEngine,
  createTestGame,
  deckIssues,
  registerLimitedDeck,
  projectGame,
  keyword,
} from "./index.ts";
import { definition, hasCardKind } from "./queries.ts";
import { runeBoard, testRunes as runes, garenTestDeck } from "./test-fixtures.ts";
import type { PlayerFixture } from "./test-engine.ts";
const key = (n: string) => "preview:lgc:" + n;
const [
  wrathful,
  snapper,
  ascetic,
  demolisher,
  journey,
  conscript,
  singed,
  upgrade,
  lux,
  seal,
  scrap,
  otherScrap,
] = ["029", "041", "056", "095", "135", "171", "205", "214", "223", "239", "T06", "T07"].map(key);
const unit = "ogn-219-298",
  drake = "ogn-131-298",
  burn = "sfd-080-221",
  draw = "sfd-087-221";
const fields = ["ogn-278-298", "ogn-280-298"];
const field = "battlefield:0";
function fixture(p1: PlayerFixture, p2: PlayerFixture = {}) {
  return new RiftboundTestEngine(
    { p1: { ...p1, board: [...runeBoard(5), ...(p1.board ?? [])] }, p2 },
    fields,
  );
}
function fund(g: RiftboundTestEngine, id: string, extra = 0) {
  const { cost } = getGameplayCard(id);
  g.playerOne.energy(cost.energy + extra);
  if (cost.power) g.playerOne.power(runes[cost.domains[0] ?? "body"], cost.power);
}
function cast(g: RiftboundTestEngine, id: string, location?: "battlefield:0") {
  fund(g, id);
  g.playerOne.play(g.ids("p1", id, "hand")[0], { location });
  g.settle();
}

describe("Legacy previews, private registry", () => {
  it("keeps all 19 printings and the implied Ionian separate from released deck registration", () => {
    expect(previewCardsById.size).toBe(20);
    for (const [id, card] of previewCardsById) {
      expect(gameplayCardsById.has(id)).toBe(false);
      expect(card.behavior).toBeDefined();
      expect(card.sourceUrl).toContain("https://");
    }
    expect(getGameplayCard(singed).behavior).toBe(getGameplayCard(key("252")).behavior);
    expect(getGameplayCard(scrap).behavior).toBe(getGameplayCard(otherScrap).behavior);
    const deck = garenTestDeck(["ogn-278-298", "ogn-280-298", "ogn-281-298"]);
    const changed = { ...deck, main: [conscript, ...deck.main.slice(1)] };
    expect(deckIssues(changed)).toContain("Preview card: " + conscript);
    expect(() => createTestGame({ players: [changed, deck], seed: 7 })).not.toThrow();
  });
  it("keeps extra legend diagnostics and blocks preview legends and collections in registered decks", () => {
    const deck = garenTestDeck(["ogn-278-298", "ogn-280-298", "ogn-281-298"]);
    expect(deckIssues({ ...deck, additionalLegends: ["missing-legend"] })).toContain(
      "Unknown extra legend: missing-legend",
    );
    for (const format of [undefined, "standard", "2v2"] as const) {
      expect(deckIssues({ ...deck, additionalLegends: [lux] }, true, format)).toContain(
        "Preview card: " + lux,
      );
      expect(deckIssues({ ...deck, collection: [drake] }, true, format)).toContain(
        "Collections are for preview games only",
      );
    }
  });
  it.each(["fury", "calm", "mind", "body", "chaos", "order"] as const)(
    "alternate %s rune supplies the same resources as a basic rune",
    (domain) => {
      const code = "R0" + (Object.keys(runes).indexOf(domain) + 1) + "a",
        id = key(code);
      const g = new RiftboundTestEngine({ p1: { board: [{ cardId: id }] } });
      const rune = g.id("p1", id);
      expect(getGameplayCard(id).behavior).toBe(
        getGameplayCard("rad-" + code.toLowerCase()).behavior,
      );
      g.playerOne.rune(rune, "energy");
      expect(g.playerOne.state.energy).toBe(1);
      g.playerOne.expectFailure({ type: "rune", card: rune, mode: "energy" });
      g.playerOne.rune(rune, "power");
      expect(g.playerOne.state.power[domain]).toBe(1);
      expect(g.card(rune).zone).toBe("runeDeck");
    },
  );
});

describe("Legacy unit entries", () => {
  it.each(["p1", "p2"] as const)("041 may destroy %s gear, never an ordinary unit", (owner) => {
    const g = fixture(
      { hand: [snapper], board: [{ cardId: unit }, ...(owner === "p1" ? [{ cardId: seal }] : [])] },
      { board: owner === "p2" ? [{ cardId: seal }] : [] },
    );
    cast(g, snapper);
    const target = g.id(owner, seal);
    g.playerOne.expectFailure({ type: "chooseTargets", targets: [[g.id("p1", unit, "board")]] });
    g.playerOne.chooseTargets([[target]]);
    g.settle();
    expect(g.card(target).zone).toBe("trash");
  });
  it("041 may decline and resolves when no gear exists", () => {
    const g = fixture({ hand: [snapper], board: [{ cardId: seal }] });
    cast(g, snapper);
    g.playerOne.chooseTargets([], { payCost: false });
    g.settle();
    expect(g.playerOne.card(seal).zone).toBe("board");
    const empty = fixture({ hand: [snapper] });
    cast(empty, snapper);
    expect(empty.state.prompt).toBeUndefined();
    expect(empty.playerOne.might(snapper)).toBe(4);
  });
  it.each(["ogn-219-298", "ogn-167-298"])(
    "056 checks ownership and printed domain for %s",
    (id) => {
      const chaos = "ogn-167-298",
        chosen = id;
      const g = fixture({ hand: [ascetic], trash: [unit, chaos, drake] }, { trash: [unit] });
      cast(g, ascetic);
      for (const bad of [g.id("p1", drake), g.id("p2", unit, "trash")])
        g.playerOne.expectFailure({ type: "chooseTargets", targets: [[bad]] });
      const target = g.id("p1", chosen, "trash");
      g.playerOne.chooseTargets([[target]]);
      g.settle();
      expect(g.card(target).zone).toBe("hand");
    },
  );
  it("171 chooses exactly one mode and does not spend a buff slot", () => {
    const g = fixture({ hand: [conscript] });
    cast(g, conscript);
    g.playerOne.expectFailure({ type: "chooseTargets", targets: [], modes: [0, 1] });
    g.playerOne.chooseTargets([], { modes: [0] });
    g.settle();
    expect(g.playerOne.might(conscript)).toBe(3);
    expect(g.playerOne.card(conscript)).toMatchObject({ mightCounters: 1, buff: 0 });
    expect(g.ids("p1", key("token:ionian"))).toHaveLength(0);
  });
  it("171 creates an Ionian at its battlefield instead of playing it at base", () => {
    const g = fixture({ hand: [conscript], board: [{ cardId: unit, location: field }] });
    cast(g, conscript, field);
    g.playerOne.chooseTargets([], { modes: [1] });
    g.settle();
    const token = g.id("p1", key("token:ionian"));
    expect(g.card(token)).toMatchObject({ zone: "board", location: field });
    expect(g.might(token)).toBe(1);
    expect(g.playerOne.might(conscript)).toBe(2);
    expect(g.state.events.some((e) => e.type === "played" && e.card === token)).toBe(false);
  });
});

describe("Legacy resources and counters", () => {
  it("239 needs generic Power, exhausts once and produces universal Power immediately", () => {
    const g = fixture({ hand: [seal] });
    g.playerOne.energy(1);
    g.playerOne.expectFailure({ type: "play", card: g.id("p1", seal) });
    g.playerOne.power(runes.fury).play(seal);
    g.settle();
    const card = g.id("p1", seal);
    g.playerOne.activate(card, 0);
    expect(g.playerOne.state.power.universal).toBe(1);
    expect(g.state.chain).toHaveLength(0);
    g.playerOne.expectFailure({ type: "activate", card, ability: 0 });
  });
  it.each([scrap, otherScrap])("%s requires itself and grants Energy immediately", (id) => {
    const g = fixture({ board: [{ cardId: id }, { cardId: seal }] });
    const card = g.id("p1", id);
    g.playerOne.expectFailure({ type: "activate", card, ability: 0, costs: [[g.id("p1", seal)]] });
    g.playerOne.activate(card, 0, { costs: [[card]] });
    expect(g.card(card).zone).toBe("removed");
    expect(g.playerOne.state.energy).toBe(1);
    expect(g.playerOne.state.power.universal ?? 0).toBe(0);
    expect(g.state.chain).toHaveLength(0);
  });
  it.each([singed, key("252")])("%s checks a friendly token death once per end step", (legend) => {
    const g = fixture(
      { legend, board: [{ cardId: scrap }, { cardId: otherScrap }, { cardId: unit }] },
      { board: [{ cardId: drake }] },
    );
    for (const id of [scrap, otherScrap])
      g.playerOne.activate(id, 0, { costs: [[g.id("p1", id)]] });
    g.playerOne.endTurn();
    g.settle();
    g.playerOne.expectFailure({ type: "chooseTargets", targets: [[g.id("p2", drake)]] });
    const ally = g.id("p1", unit, "board");
    g.playerOne.chooseTargets([[ally]]);
    g.settle();
    expect(g.might(ally)).toBe(5);
    expect(g.card(ally).buff).toBe(0);
    g.playerTwo.endTurn();
    g.settle();
    expect(g.state.prompt).toBeUndefined();
    expect(g.might(ally)).toBe(5);
  });
  it("095 counts only friendly gear deaths and can enter an unheld battlefield", () => {
    const g = fixture({ hand: [demolisher], board: [{ cardId: scrap }, { cardId: otherScrap }] });
    for (const id of [scrap, otherScrap])
      g.playerOne.activate(id, 0, { costs: [[g.id("p1", id)]] });
    g.playerOne.energy(11).play(demolisher, { location: field });
    g.settle({ showdown: true });
    const card = g.playerOne.card(demolisher);
    expect(hasCardKind(definition(card), "gear")).toBe(true);
    expect(hasCardKind(definition(card), "unit")).toBe(true);
    expect(g.might(card.id)).toBe(17);
    expect(keyword(g.state, card, "deflect")).toBe(3);
    g.playerOne.endTurn();
    g.settle();
    g.playerTwo.endTurn();
    g.settle();
    expect(g.card(card.id).ready).toBe(true);
    g.playerOne.expectFailure({ type: "move", cards: [card.id], destination: "p1:base" });
    expect(g.might(card.id)).toBe(17);
  });
});

describe("Legacy spell resolution", () => {
  it("135 offers only a Mighty unit in the legend's domains from the private collection, and reveals it", () => {
    const g = fixture({
      legend: "ogn-249-298",
      hand: [journey],
      collection: [drake, "ogn-141-298", "ogn-092-298", journey, demolisher],
    });
    expect(JSON.stringify(projectGame(g.state, "p2"))).not.toContain(drake);
    cast(g, journey);
    expect(g.state.prompt).toMatchObject({ type: "choice", options: [{ label: "Dune Drake" }] });
    expect(JSON.stringify(projectGame(g.state, "p2"))).not.toContain(drake);
    g.playerOne.expectFailure({ type: "chooseOption", option: 1 });
    g.playerOne.chooseOption(0);
    g.settle();
    expect(g.playerOne.state.collection).not.toContain(drake);
    expect(g.id("p1", drake, "hand")).toBeTruthy();
    expect(g.state.events).toContainEqual(
      expect.objectContaining({ type: "revealed", cardId: drake, player: "p1" }),
    );
  });
  it("135 has no implicit access to the sideboard, deck or full catalog", () => {
    const g = fixture({
      legend: "ogn-249-298",
      hand: [journey],
      deck: [drake],
      sideboard: [drake],
      collection: ["ogn-141-298"],
    });
    cast(g, journey);
    expect(g.playerOne.state.hand).toEqual([]);
    expect(g.state.prompt).toBeUndefined();
  });
  it("214 makes both Scrap before selection, changes only the chosen gear, and expires", () => {
    const g = fixture(
      { hand: [upgrade], board: [{ cardId: seal }, { cardId: unit }] },
      { board: [{ cardId: seal }] },
    );
    cast(g, upgrade);
    const own = g.id("p1", seal),
      enemy = g.id("p2", seal);
    const tokens = g.ids("p1", scrap, "board");
    expect(tokens).toHaveLength(2);
    for (const id of tokens) expect(g.card(id).ready).toBe(true);
    // Target selection is a separate reflexive trigger after the spell goes to trash.
    expect(g.playerOne.card(upgrade).zone).toBe("trash");
    expect(g.state.prompt).toMatchObject({
      type: "targets",
      candidates: [expect.arrayContaining([own, ...tokens])],
    });
    g.playerOne.expectFailure({ type: "chooseTargets", targets: [[enemy]] });
    g.playerOne.expectFailure({ type: "chooseTargets", targets: [[tokens[0], tokens[0]]] });
    g.playerOne.expectFailure({ type: "chooseTargets", targets: [[g.id("p1", unit, "board")]] });
    g.playerOne.chooseTargets([[own, tokens[0]]]);
    expect(g.state.chain).toHaveLength(1);
    expect(definition(g.card(own)).kind).toBe("gear");
    g.settle();
    for (const id of [own, tokens[0]]) {
      expect(g.might(id)).toBe(3);
      expect(definition(g.card(id)).kinds).toEqual(["unit", "gear"]);
    }
    expect(definition(g.card(tokens[1])).kind).toBe("gear");
    g.playerOne.activate(tokens[0], 0, { costs: [[tokens[0]]] });
    expect(g.card(tokens[0]).zone).toBe("removed");
    expect(g.playerOne.state.energy).toBe(1);
    g.playerOne.endTurn();
    g.settle();
    expect(definition(g.card(own)).kind).toBe("gear");
    expect(g.card(own).unitGearEffects).toHaveLength(0);
  });
  it("214 can select nothing", () => {
    const g = fixture({ hand: [upgrade] });
    cast(g, upgrade);
    g.playerOne.chooseTargets([[]]);
    g.settle();
    expect(g.ids("p1", scrap, "board").map((id) => definition(g.card(id)).kind)).toEqual([
      "gear",
      "gear",
    ]);
  });
});

describe("029 Ganking and damage survival", () => {
  it("moves directly between battlefields with Ganking", () => {
    const g = fixture({
      board: [
        { cardId: wrathful, location: field },
        { cardId: unit, location: field },
      ],
    });
    const champion = g.id("p1", wrathful);
    const ordinary = g.id("p1", unit, "board");
    const destination = "battlefield:1";
    g.playerOne.expectFailure({ type: "move", cards: [ordinary], destination });
    g.playerOne.move([champion], destination);
    expect(g.card(champion)).toMatchObject({ location: destination, ready: false });
    expect(g.card(ordinary).location).toBe(field);
  });
  function ping(g: RiftboundTestEngine, card: string) {
    fund(g, burn);
    g.playerOne.play(g.ids("p1", burn, "hand")[0], { targets: [[card]] });
    g.settle();
  }
  it("counts each instance separately, scores only on the third use and resets next turn", () => {
    const g = fixture({
      hand: Array(5).fill(burn),
      board: [
        { cardId: wrathful, location: field },
        { cardId: wrathful, location: field },
      ],
    });
    const [a, b] = g.ids("p1", wrathful, "board");
    expect(keyword(g.state, g.card(a), "ganking")).toBe(1);
    for (const [i, id] of [a, b, a, a, a].entries()) {
      ping(g, id);
      expect(g.playerOne.state.points).toBe(i < 3 ? 0 : 1);
    }
    expect(g.might(a)).toBe(12);
    expect(g.might(b)).toBe(9);
    expect(g.card(a).buff).toBe(0);
    expect(g.card(a).damage).toBe(4);
    g.playerOne.endTurn();
    g.settle();
    expect(g.state.performedTriggers).toEqual([]);
    expect(g.might(a)).toBe(12);
  });
  it("does not trigger in base or rescue a lethally damaged champion", () => {
    const g = fixture({
      hand: [burn, burn],
      board: [{ cardId: wrathful }, { cardId: wrathful, location: field, damage: 7 }],
    });
    const [a, b] = g.ids("p1", wrathful, "board");
    ping(g, a);
    expect(g.might(a)).toBe(8);
    ping(g, b);
    expect(g.card(b).zone).toBe("trash");
    expect(g.state.performedTriggers ?? []).toHaveLength(0);
    expect(g.state.chain).toHaveLength(0);
  });
});

// Repeat costs and independent executions use the same path as Core Rules 820.
describe("223 United", () => {
  function start(pair: boolean) {
    const g = fixture({
      legend: lux,
      hand: [draw],
      board: [{ cardId: unit }, { cardId: drake }, { cardId: seal }],
    });
    const a = g.id("p1", unit, "board"),
      b = g.id("p1", drake, "board");
    g.playerOne.move(pair ? [a, b] : [a], field);
    expect(g.state.showdown?.location).toBe(field);
    return g;
  }
  it("grants a paid Repeat to spells in a showdown that began with two friendly units", () => {
    const g = start(true);
    fund(g, draw);
    const id = g.id("p1", draw, "hand");
    g.playerOne.expectFailure({ type: "play", card: id, repeat: [0] });
    g.playerOne.energy(2).power(runes.fury);
    g.playerOne.expectFailure({ type: "play", card: id, repeat: [0, 0] });
    g.playerOne.play(id, { repeat: [0] });
    g.settle();
    expect(g.playerOne.state.hand).toHaveLength(6);
    expect(g.playerOne.state.energy).toBe(0);
  });
  it("does not grant Repeat for two units in different locations", () => {
    const g = start(false);
    fund(g, draw, 2);
    g.playerOne.power(runes.fury);
    g.playerOne.expectFailure({ type: "play", card: g.id("p1", draw), repeat: [0] });
  });
  it("can repeat an activated Add ability, paying its exhaust cost only once", () => {
    const g = start(true);
    g.playerOne.energy(2).power(runes.calm);
    g.playerOne.activate(seal, 0, { repeat: [0] });
    expect(g.playerOne.state.power.universal).toBe(2);
    expect(g.playerOne.card(seal).ready).toBe(false);
    expect(g.state.chain).toHaveLength(0);
  });
});

describe("Preview interaction boundaries", () => {
  it("keeps unreleased printings out of Limited pools and external basic runes", () => {
    const main = Array<string>(20).fill("ogn-013-298");
    const deck = {
      main,
      domains: ["fury"] as const,
      runes: Array<string>(12).fill(runes.fury),
      battlefields: [null, null, null],
    };
    const pool = { format: "draft" as const, bestOf: 1 as const, cards: main };
    expect(() => registerLimitedDeck({ ...pool, cards: [...main, wrathful] }, deck)).toThrow(
      "Preview card",
    );
    expect(() =>
      registerLimitedDeck(pool, { ...deck, runes: Array<string>(12).fill(key("R01a")) }),
    ).toThrow("Preview card");
  });
  it("Singed triggers on the opposing turn and ignores an enemy token death", () => {
    const g = fixture(
      { legend: singed, board: [{ cardId: unit }, { cardId: scrap }] },
      { board: [{ cardId: otherScrap }] },
    );
    g.playerOne.endTurn();
    g.settle();
    const enemy = g.id("p2", otherScrap);
    g.playerTwo.activate(enemy, 0, { costs: [[enemy]] });
    g.playerTwo.endTurn();
    g.settle();
    expect(g.state.prompt).toBeUndefined();
    expect(g.playerOne.state.tokensDiedThisTurn ?? 0).toBe(0);
    const second = fixture(
      { legend: singed, board: [{ cardId: unit }, { cardId: otherScrap }] },
      { hand: [snapper], board: runeBoard(3) },
    );
    second.playerOne.endTurn();
    second.settle();
    second.playerTwo.energy(5).power(runes.calm).play(snapper);
    second.settle();
    second.playerTwo.chooseTargets([[second.id("p1", otherScrap)]]);
    second.settle();
    second.playerTwo.endTurn();
    second.settle();
    const friend = second.id("p1", unit, "board");
    second.playerOne.chooseTargets([[friend]]);
    second.settle();
    expect(second.might(friend)).toBe(5);
  });
  it("095 charges three extra Power for an enemy target and gets no counters from enemy gear deaths", () => {
    const g = fixture(
      { hand: [burn, snapper, demolisher] },
      { board: [{ cardId: demolisher }, { cardId: scrap }] },
    );
    cast(g, snapper);
    g.playerOne.chooseTargets([[g.id("p2", scrap)]]);
    g.settle();
    cast(g, demolisher);
    expect(g.playerOne.might(demolisher)).toBe(13);
    const foe = g.id("p2", demolisher);
    fund(g, burn);
    g.playerOne.expectFailure({ type: "play", card: g.id("p1", burn), targets: [[foe]] });
    g.playerOne.power(runes.order, 3).play(burn, { targets: [[foe]] });
    g.settle();
    expect(g.card(foe).damage).toBe(1);
  });
  it("223 grants Repeat to a trigger and counts a repeated trigger as only one play", () => {
    const g = fixture({
      legend: lux,
      hand: [burn],
      board: [{ cardId: wrathful }, { cardId: drake }],
    });
    const card = g.id("p1", wrathful);
    g.playerOne.move([card, drake], field);
    fund(g, burn, 2);
    g.playerOne.power(runes.calm);
    g.playerOne.play(burn, { targets: [[card]] });
    g.settle();
    expect(g.state.prompt).toMatchObject({ type: "targets", trigger: { source: { id: card } } });
    g.playerOne.chooseTargets([], { repeat: [0] });
    g.settle();
    expect(g.might(card)).toBe(10);
    expect(g.state.performedTriggers).toHaveLength(1);
  });
  it("223 keeps the opening count after one participant dies, then expires when the showdown closes", () => {
    const ray = "ogn-009-298";
    const g = fixture({
      legend: lux,
      hand: [upgrade, draw, draw, ray],
      board: [{ cardId: drake }],
    });
    cast(g, upgrade);
    const [token] = g.ids("p1", scrap, "board");
    g.playerOne.chooseTargets([[token]]);
    g.settle();
    g.playerOne.move([token, drake], field);
    g.playerOne.expectFailure(
      { type: "activate", card: token, ability: 0, costs: [[token]] },
      /exhaust/,
    );
    fund(g, ray);
    g.playerOne.play(ray, { targets: [[token]] });
    g.settle();
    if (g.state.priority === "p2") g.pass();
    expect(g.card(token).zone).toBe("removed");
    const first = g.ids("p1", draw, "hand")[0];
    fund(g, draw, 2);
    g.playerOne.power(runes.order);
    g.playerOne.play(first, { repeat: [0] });
    g.settle({ showdown: true });
    expect(g.state.showdown).toBeUndefined();
    expect(g.playerOne.state.hand).toHaveLength(7);
    g.playerOne.expectFailure(
      { type: "play", card: g.id("p1", draw, "hand"), repeat: [0] },
      /Repeat/i,
    );
  });
});
