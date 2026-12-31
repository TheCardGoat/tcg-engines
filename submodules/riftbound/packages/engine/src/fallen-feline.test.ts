import * as definitions from "@tcg/riftbound-cards/gameplay";
import { afterEach, describe, expect, it, vi } from "vitest";
import { getGameplayCard, gameplayCards } from "@tcg/riftbound-cards/gameplay";
import {
  createGame,
  identifyCardName,
  applyCardIdentification,
  releasedStandardSets,
  RiftboundTestEngine,
  applyAction,
  projectGame,
  might,
  suggestedActions,
} from "./index.ts";
import type { Action, PlayerFixture, PlayerId, Location } from "./index.ts";
afterEach(() => vi.restoreAllMocks());
function nameChoice(game: RiftboundTestEngine, cardId: string): Action {
  const card = gameplayCards.find((card) => card.id === cardId && card.kind === "spell");
  const prompt = game.state.prompt;
  return {
    type: "chooseOption",
    option:
      prompt?.type === "choice" && card
        ? prompt.options.findIndex((option) => option.label === card.name)
        : -1,
  };
}
const feline = "ven-132-166",
  discipline = "ogn-058-298",
  guard = "ogn-219-298",
  retreat = "ogn-104-298",
  help = "sfd-111-221",
  fizz = "sfd-140-221",
  wall = "ogn-064-298";
const runes = {
  fury: "ogn-007-298",
  calm: "ogn-042-298",
  mind: "ogn-089-298",
  body: "ogn-126-298",
  chaos: "ogn-166-298",
  order: "ogn-214-298",
};
function setup(p1: PlayerFixture = {}, p2: PlayerFixture = {}) {
  const resources = () =>
    Object.values(runes).flatMap((cardId) => Array.from({ length: 12 }, () => ({ cardId })));
  return new RiftboundTestEngine(
    {
      p1: {
        ...p1,
        board: [...resources(), { cardId: guard, location: "battlefield:0" }, ...(p1.board ?? [])],
      },
      p2: { ...p2, board: [...resources(), ...(p2.board ?? [])] },
    },
    ["ogn-297-298", "ogn-297-298"],
  );
}
function settle(game: RiftboundTestEngine) {
  for (let i = 0; i < 100; i++) {
    const s = game.state;
    if (s.prompt?.type === "orderTriggers")
      game.act(s.prompt.player, { type: "orderTriggers", ids: s.prompt.ids });
    else if (s.prompt || (!s.chain.length && !s.showdown)) return;
    else game.pass();
  }
  throw new Error("Unsettled chain");
}
function fund(game: RiftboundTestEngine, player: PlayerId, id: string) {
  const cost = getGameplayCard(id).cost;
  game.energy(player, cost.energy);
  if (cost.power) game.power(player, runes[cost.domains[0]], cost.power);
}
function start(
  game: RiftboundTestEngine,
  player: PlayerId,
  id: string,
  targets: string[][] = [],
  location?: Location,
) {
  if (game.state.priority !== player) game.pass();
  fund(game, player, id);
  const card = game.id(player, id, "hand");
  game.act(player, { type: "play", card, targets, location });
  return card;
}
function top(game: RiftboundTestEngine) {
  game.pass();
  game.pass();
}
function name(game: RiftboundTestEngine, cardId = discipline, player: PlayerId = "p1") {
  expect(game.state.prompt?.type).toBe("choice");
  game.act(player, nameChoice(game, cardId));
  settle(game);
}
function playFeline(
  game: RiftboundTestEngine,
  named = discipline,
  location: Location = "battlefield:0",
) {
  const card = start(game, "p1", feline, [], location);
  settle(game);
  name(game, named);
  return card;
}
function end(game: RiftboundTestEngine) {
  game.act(game.state.turnPlayer, { type: "endTurn" });
  settle(game);
}
function blocked(game: RiftboundTestEngine, id = discipline, player: PlayerId = "p2") {
  fund(game, player, id);
  const action: Action = {
    type: "play",
    card: game.id(player, id, "hand"),
    targets: [[game.id("p1", guard, "board")]],
  };
  const before = game.state;
  expect(game.attempt(player, action)).toMatchObject({
    ok: false,
    error: "This spell name is forbidden",
    state: before,
  });
}
// Vendetta FAQ #14; current Core 759–762. Naming happens during resolution.
// https://playriftbound.com/en-us/news/rules-and-releases/vendetta-rules-faq-and-clarifications/
describe("Fallen Feline naming and spell-play restrictions", () => {
  it("allows a reaction before naming, then blocks new spells with the chosen name", () => {
    const game = setup({ hand: [feline] }, { hand: [discipline, discipline] });
    const cat = start(game, "p1", feline, [], "battlefield:0"),
      target = game.id("p1", guard, "board");
    expect(game.state.prompt).toBeUndefined();
    expect(game.state.cards[cat].namedSpells).toBeUndefined();
    start(game, "p2", discipline, [[target]]);
    top(game);
    expect(might(game.state, game.state.cards[target])).toBe(6);
    top(game);
    expect(game.state.prompt?.type).toBe("choice");
    name(game);
    expect(game.state.cards[cat].namedSpells).toEqual({ native: "Discipline" });
    end(game);
    blocked(game);
  });
  it("does not offer a response window after the name becomes known", () => {
    const game = setup({ hand: [feline] }, { hand: [discipline] });
    start(game, "p1", feline, [], "battlefield:0");
    settle(game);
    expect(game.attempt("p2", { type: "pass" }).ok).toBe(false);
    expect(game.attempt("p2", nameChoice(game, wall)).ok).toBe(false);
    name(game);
    end(game);
    blocked(game);
  });
  it("permits its controller's named spell and other opposing spell names", () => {
    const game = setup({ hand: [feline, discipline] }, { hand: [discipline, "ogn-133-298"] });
    playFeline(game);
    start(game, "p1", discipline, [[game.id("p1", guard, "board")]]);
    settle(game);
    end(game);
    blocked(game);
    const other = start(game, "p2", "ogn-133-298");
    settle(game);
    expect(game.state.cards[other].zone).toBe("trash");
  });
  it("names while at base and activates that choice only after entering a battlefield", () => {
    const game = setup({ hand: [feline] }, { hand: [discipline, discipline] });
    const cat = playFeline(game, discipline, "p1:base");
    end(game);
    start(game, "p2", discipline, [[game.id("p1", guard, "board")]]);
    settle(game);
    end(game);
    game.act("p1", { type: "move", cards: [cat], destination: "battlefield:0" });
    settle(game);
    end(game);
    blocked(game);
  });
  it("recalling Feline to base suspends the restriction without erasing its chosen name", () => {
    const game = setup({ hand: [feline] }, { hand: [discipline] });
    const cat = playFeline(game);
    end(game);
    end(game);
    game.act("p1", { type: "move", cards: [cat], destination: "p1:base" });
    settle(game);
    expect(game.state.cards[cat].namedSpells).toEqual({ native: "Discipline" });
    end(game);
    start(game, "p2", discipline, [[game.id("p1", guard, "board")]]);
    settle(game);
  });
  it("rejects invented names, ambiguous text, non-spell cards, tokens and board IDs without advancing", () => {
    const game = setup({ hand: [feline] });
    start(game, "p1", feline, [], "battlefield:0");
    settle(game);
    const before = game.state;
    for (const cardId of [
      "Lingering Tentacles",
      "Kai'Sa",
      "Discipline",
      guard,
      runes.calm,
      "ogn-271-298",
      game.id("p1", feline, "board"),
    ])
      expect(game.attempt("p1", nameChoice(game, cardId))).toMatchObject({
        ok: false,
        state: before,
      });
    name(game);
  });
  it("can name a real spell absent from both decks even when its behavior is not implemented", () => {
    const unimplemented = gameplayCards.find(
      (card) => card.kind === "spell" && ![discipline, wall].includes(card.id),
    )!;
    const original = definitions.getGameplayCard;
    vi.spyOn(definitions, "getGameplayCard").mockImplementation((id) =>
      id === unimplemented.id ? { ...original(id), behavior: undefined } : original(id),
    );
    const game = setup({ hand: [feline] });
    const cat = start(game, "p1", feline, [], "battlefield:0");
    settle(game);
    expect(game.state.prompt).toMatchObject({
      type: "choice",
      options: expect.arrayContaining([expect.objectContaining({ label: unimplemented.name })]),
    });
    name(game, unimplemented.id);
    expect(game.state.cards[cat].namedSpells).toEqual({ native: unimplemented.name });
  });
  it("blocks every physical copy of the named spell, not just one instance", () => {
    const game = setup({ hand: [feline] }, { hand: [discipline, discipline] });
    playFeline(game);
    end(game);
    fund(game, "p2", discipline);
    const copies = game.state.players.p2.hand.filter(
      (id) => game.state.cards[id].cardId === discipline,
    );
    expect(copies).toHaveLength(2);
    for (const card of copies)
      expect(
        game.attempt("p2", { type: "play", card, targets: [[game.id("p1", guard, "board")]] }),
      ).toMatchObject({ ok: false, error: "This spell name is forbidden" });
    expect(
      [...suggestedActions(game.state, "p2")].some(
        (action) => action.type === "play" && copies.includes(action.card),
      ),
    ).toBe(false);
  });
  it("clears names on return and asks for a new name when replayed", () => {
    const game = setup({ hand: [feline, retreat] });
    const cat = playFeline(game);
    start(game, "p1", retreat, [[cat]]);
    settle(game);
    expect(game.state.cards[cat].namedSpells).toBeUndefined();
    const replay = playFeline(game, wall);
    expect(replay).toBe(cat);
    expect(game.state.cards[cat].namedSpells).toEqual({ native: "Wind Wall" });
  });
  it("a departed source's old trigger cannot assign a name to its later incarnation", () => {
    const game = setup({ hand: [feline, retreat] });
    const cat = start(game, "p1", feline, [], "battlefield:0");
    start(game, "p1", retreat, [[cat]]);
    settle(game);
    expect(game.state.prompt?.type).toBe("choice");
    name(game);
    expect(game.state.cards[cat].namedSpells).toBeUndefined();
    playFeline(game, wall);
    expect(game.state.cards[cat].namedSpells).toEqual({ native: "Wind Wall" });
  });
  it("resumes the naming decision from JSON and publishes the selected name", () => {
    const game = setup({ hand: [feline] }, { hand: [discipline] });
    const cat = start(game, "p1", feline, [], "battlefield:0");
    settle(game);
    expect(
      [...suggestedActions(game.state, "p1")].some(
        (action) =>
          action.type === "chooseOption" &&
          JSON.stringify(action) === JSON.stringify(nameChoice(game, discipline)),
      ),
    ).toBe(true);
    const before = game.state,
      action: Action = nameChoice(game, discipline);
    const restored = applyAction(JSON.parse(JSON.stringify(before)), "p1", action);
    game.act("p1", action);
    expect(JSON.parse(JSON.stringify(restored))).toEqual(
      JSON.parse(JSON.stringify({ ok: true, state: game.state })),
    );
    expect(
      projectGame(game.state, "p2").cards.find((card) => card.id === cat)?.namedSpells,
    ).toEqual({ native: "Discipline" });
    end(game);
    blocked(game);
  });
  it("does not prevent an opposing Fizz from choosing the spell but prevents queueing its instructed play", () => {
    const game = setup({ hand: [feline] }, { hand: [fizz], trash: [discipline] });
    playFeline(game);
    end(game);
    start(game, "p2", fizz);
    settle(game);
    expect(game.state.prompt?.type).toBe("targets");
    const spell = game.id("p2", discipline, "trash");
    game.act("p2", { type: "chooseTargets", targets: [[spell]] });
    settle(game);
    expect(game.state.pendingPlays ?? []).toEqual([]);
    expect(game.state.cards[spell].zone).toBe("trash");
    expect(
      game.state.events.filter((event) => event.type === "playPending" && event.card === spell),
    ).toEqual([]);
  });
  it("spells already on the chain still resolve after Feline names them", () => {
    const game = setup({ hand: [help, feline, discipline] }, { hand: [discipline, discipline] });
    const hidden = game.id("p1", help, "hand");
    game.power("p1", runes.calm);
    game.act("p1", { type: "hide", card: hidden, location: "battlefield:0" });
    end(game);
    end(game);
    const target = game.id("p1", guard, "board");
    start(game, "p1", discipline, [[target]]);
    const earlier = start(game, "p2", discipline, [[target]]);
    game.pass();
    game.act("p1", { type: "play", card: hidden });
    settle(game);
    const cat = game.id("p1", feline, "hand");
    game.act("p1", { type: "chooseCards", cards: [cat] });
    expect(game.state.prompt?.type).toBe("finalizePlay");
    game.power("p1", runes.order);
    game.act("p1", { type: "play", card: cat, location: "battlefield:0" });
    settle(game);
    expect(game.state.prompt?.type).toBe("choice");
    expect(game.state.cards[earlier].zone).toBe("chain");
    game.act("p1", nameChoice(game, discipline));
    if (game.state.priority !== "p2") game.pass();
    blocked(game);
    settle(game);
    expect(game.state.cards[earlier].zone).toBe("trash");
    expect(might(game.state, game.state.cards[target])).toBe(8);
  });
  it("multiple Felines maintain independent names and removing one lifts only its restriction", () => {
    const trap = "unl-013-219";
    const game = setup({ hand: [feline, feline, retreat] }, { hand: [discipline, trap] });
    const first = playFeline(game),
      second = playFeline(game, trap);
    start(game, "p1", retreat, [[first]]);
    settle(game);
    expect(game.state.cards[second].namedSpells).toEqual({ native: "Lotus Trap" });
    end(game);
    start(game, "p2", discipline, [[game.id("p1", guard, "board")]]);
    settle(game);
    blocked(game, trap);
  });
  it("permits hiding a named spell but forbids playing it from facedown", () => {
    const trap = "unl-013-219";
    const game = setup(
      { hand: [feline] },
      { hand: [trap], board: [{ cardId: guard, location: "battlefield:1" }] },
    );
    playFeline(game, trap);
    end(game);
    const card = game.id("p2", trap, "hand");
    game.power("p2", runes.calm);
    game.act("p2", { type: "hide", card, location: "battlefield:1" });
    expect(game.state.cards[card].zone).toBe("hidden");
    end(game);
    end(game);
    expect(
      game.attempt("p2", { type: "play", card, targets: [[game.id("p2", guard, "board")]] }),
    ).toMatchObject({ ok: false, error: "This spell name is forbidden" });
    expect(game.state.cards[card].zone).toBe("hidden");
  });
  it("changing control preserves the name and changes which player it restricts", () => {
    const possession = "ogn-203-298";
    const game = setup({ hand: [feline, discipline] }, { hand: [possession, discipline] });
    const cat = playFeline(game);
    end(game);
    start(game, "p2", possession, [[cat]]);
    settle(game);
    expect(game.state.cards[cat]).toMatchObject({
      controller: "p2",
      location: "p2:base",
      namedSpells: { native: "Discipline" },
    });
    end(game);
    end(game);
    game.act("p2", { type: "move", cards: [cat], destination: "battlefield:1" });
    settle(game);
    start(game, "p2", discipline, [[cat]]);
    settle(game);
    end(game);
    blocked(game, discipline, "p1");
  });
  it("copying a named Feline does not copy its previous naming choice", () => {
    const glasses = "ven-137-166";
    const game = setup({ hand: [feline], board: [{ cardId: glasses }] }, { hand: [discipline] });
    const cat = playFeline(game, discipline, "p1:base"),
      host = game.id("p1", guard, "board"),
      gear = game.id("p1", glasses, "board");
    game.energy("p1", 1);
    game.power("p1", runes.order);
    game.act("p1", { type: "activate", card: gear, ability: 0, targets: [[host]] });
    settle(game);
    game.act("p1", { type: "chooseCards", cards: [cat] });
    settle(game);
    expect(game.state.cards[host].namedSpells).toBeUndefined();
    expect(game.state.cards[host].copyLayers).toHaveLength(1);
    end(game);
    start(game, "p2", discipline, [[host]]);
    settle(game);
    expect(might(game.state, game.state.cards[host])).toBe(5);
  });
  it("a fresh Feline copy cannot reuse its host's old choice, but detaching restores the original link", () => {
    const glasses = "ven-137-166",
      recall = "sfd-135-221";
    const game = setup(
      { hand: [feline, feline, recall], board: [{ cardId: glasses }] },
      { hand: [discipline, discipline] },
    );
    const host = playFeline(game),
      donor = playFeline(game, wall, "p1:base"),
      gear = game.id("p1", glasses, "board");
    game.energy("p1", 1);
    game.power("p1", runes.order);
    game.act("p1", { type: "activate", card: gear, ability: 0, targets: [[host]] });
    settle(game);
    game.act("p1", { type: "chooseCards", cards: [donor] });
    settle(game);
    expect(game.state.cards[host].namedSpells).toEqual({ native: "Discipline" });
    end(game);
    start(game, "p2", discipline, [[host]]);
    settle(game);
    end(game);
    start(game, "p1", recall, [[gear]]);
    settle(game);
    expect(game.state.cards[host].copyLayers ?? []).toEqual([]);
    end(game);
    blocked(game);
  });
});

it("Fallen Feline names only spells legal in the registered Standard game after a save", () => {
  const deck = {
    legend: "ogs-023-024",
    champion: "ogs-007-024",
    main: [
      feline,
      "ogn-215-298",
      guard,
      "ogn-216-298",
      "ogn-211-298",
      "ogn-229-298",
      "ogn-136-298",
      "ogn-137-298",
      "ogn-142-298",
      "ogn-134-298",
      "ogn-138-298",
      "ogn-154-298",
      "ogn-233-298",
    ].flatMap((card) => [card, card, card]),
    runes: Array<string>(12).fill(runes.order),
    battlefields: ["ogn-294-298", "ogn-295-298", "ogn-297-298"],
  };
  for (const date of ["2026-10-22", "2026-10-23"]) {
    let state = createGame({
      players: [deck, deck],
      seed: 11,
      firstPlayer: "p1",
      format: "standard",
      standardSets: releasedStandardSets(date),
      banList: "2026-09-18",
    });
    function act(player: PlayerId, action: Action) {
      const result = applyAction(state, player, action);
      if (!result.ok) throw Error(result.error);
      state = result.state;
    }
    act("p1", { type: "mulligan", cards: [] });
    act("p2", { type: "mulligan", cards: [] });
    const cat = state.players.p1.hand.find((id) => state.cards[id].cardId === feline);
    expect(cat).toBeDefined();
    const ready = Object.values(state.cards).filter(
      (card) => card.zone === "board" && card.cardId === runes.order && card.controller === "p1",
    );
    for (const rune of ready.slice(0, 2))
      act("p1", { type: "rune", card: rune.id, mode: "energy" });
    act("p1", { type: "rune", card: ready[0].id, mode: "power" });
    act("p1", { type: "play", card: cat!, location: "p1:base" });
    state = JSON.parse(JSON.stringify(state));
    for (let i = 0; i < 12 && !state.prompt; i++) act(state.priority, { type: "pass" });
    const prompt = state.prompt;
    if (prompt?.type !== "choice") throw Error("Expected spell naming choice");
    const labels = prompt.options.map((option) => option.label);
    expect(labels).not.toContain("Called Shot");
    expect(labels.includes("Brawl")).toBe(date === "2026-10-23");
    const name = date === "2026-10-23" ? "Brawl" : "Discipline";
    expect(applyCardIdentification(state, "p1", { name: "Called Shot" }).ok).toBe(false);
    if (date === "2026-10-22")
      expect(applyCardIdentification(state, "p1", { name: "Brawl" }).ok).toBe(false);
    act("p1", { type: "chooseOption", option: labels.indexOf(name) });
    expect(projectGame(state, "p2").moveLog.at(-1)?.public.text).toBe(`Chose ${name}`);
    expect(state.cards[cat!].namedSpells).toEqual({ native: name });
  }
});

it("accepts an exact spell name or an unambiguous combination of printed traits", () => {
  for (const traits of [{ name: "Wind Wall" }, { name: "wind", domain: "calm" as const }]) {
    const g = setup({ hand: [feline] });
    const cat = start(g, "p1", feline, [], "battlefield:0");
    settle(g);
    for (const invalid of [
      { name: "wind" },
      { name: "Wind Wall", domain: "chaos" as const },
      { name: "Patched Porobot" },
    ]) {
      expect(applyCardIdentification(g.state, "p1", invalid).ok).toBe(false);
    }
    const result = applyCardIdentification(g.state, "p1", traits);
    if (!result.ok) throw Error(result.error);
    expect(result.state.cards[cat].namedSpells).toEqual({ native: "Wind Wall" });
    expect(projectGame(result.state, "p2").moveLog.at(-1)?.public.text).toBe("Chose Wind Wall");
  }
});

it("identifies Kato and the six-Energy Kai’Sa from the Core Rules examples", () => {
  expect(identifyCardName({ name: "Kato", kind: "unit" })).toBe("Kato the Arm");
  expect(identifyCardName({ name: "Kai’Sa", energy: 6 })).toBe("Kai'Sa, Evolutionary");
  expect(identifyCardName({ name: "Kai’Sa", domain: "mind" })).toBeUndefined();
});
