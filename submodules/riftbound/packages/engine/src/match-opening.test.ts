import { expect, it } from "vitest";
import { adjudicateMatch, applyMatchAction, createMatch, projectMatch } from "./match";
import { config, Match, fields } from "./match-test-helpers";

it("best of one randomly selects registered fields, chooses order, then sideboards before drawing", () => {
  let state = createMatch({
    ...config(),
    bestOf: 1,
    bestOfOneSideboarding: true,
    openDecklists: true,
  });
  const submitted = structuredClone(state.registered.p1);
  expect(projectMatch(state, "p2").opponentRegisteredDeck).toEqual(submitted);
  expect(state.phase).toBe("prepareGame");
  expect(fields).toContain(state.selected.p1);
  expect(fields).toContain(state.selected.p2);
  expect(state.game).toBeUndefined();
  const apply = (player: "p1" | "p2", action: Parameters<typeof applyMatchAction>[2]) => {
    const result = applyMatchAction(state, player, action);
    if (!result.ok) throw new Error(result.error);
    state = result.state;
  };
  apply("p1", { type: "chooseFirstPlayer", player: "p2" });
  expect(state.phase).toBe("sideboarding");
  const deck = state.decks.p1;
  const incoming = deck.sideboard![0]!;
  apply("p1", {
    type: "sideboard",
    champion: incoming,
    main: deck.main,
    sideboard: [deck.champion, ...deck.sideboard!.slice(1)],
  });
  apply("p1", { type: "confirmPreparation" });
  expect(state.game).toBeUndefined();
  expect(projectMatch(state, "p2").opponentRegisteredDeck).toEqual(submitted);
  expect(projectMatch(state, "p2")).not.toHaveProperty("decks");
  apply("p2", { type: "confirmPreparation" });
  expect(state.game?.phase).toBe("mulligan");
  expect(state.game?.priority).toBe("p2");
  expect(projectMatch(state, "p2")).not.toHaveProperty("opponentRegisteredDeck");
  expect(state.decks.p1.champion).toBe(incoming);
});

it("best of three closes both sideboards before accepting either battlefield", () => {
  const match = new Match();
  match.start();
  match.win("p1");
  expect(match.state.phase).toBe("sideboarding");
  match.reject("p1", { type: "selectBattlefield", cardId: fields[1] }, "closed");
  match.act("p2", { type: "confirmPreparation" });
  expect(match.state.phase).toBe("sideboarding");
  match.act("p1", { type: "confirmPreparation" });
  expect(match.state.phase).toBe("selectBattlefields");
  match.select();
  const deck = match.state.decks.p1;
  match.reject(
    "p1",
    { type: "sideboard", champion: deck.champion, main: deck.main, sideboard: deck.sideboard! },
    "before battlefield",
  );
});

for (const viewer of ["p1", "p2"] as const) {
  it(`${viewer} can consult the opponent's submitted list before and between games of an open-list round`, () => {
    const match = new Match();
    const opponent = viewer === "p1" ? "p2" : "p1";
    const original = config();
    const submitted = original.players[opponent === "p1" ? 0 : 1];
    const alternate = submitted.sideboard![0];
    const exchanged = {
      champion: alternate,
      main: submitted.main,
      sideboard: [submitted.champion, ...submitted.sideboard!.slice(1)],
    };
    match.state = createMatch({
      ...original,
      players:
        viewer === "p1"
          ? [{ ...original.players[0], ...exchanged }, submitted]
          : [submitted, { ...original.players[1], ...exchanged }],
      openDecklists: true,
    });
    const view = () => projectMatch(match.state, viewer);
    const registration = view().opponentRegisteredDeck;
    expect(registration).toEqual(submitted);
    expect(registration).not.toEqual(view().deck);
    registration!.champion = alternate;
    expect(view().opponentRegisteredDeck).toEqual(submitted);
    match.select();
    expect(view().opponentRegisteredDeck).toEqual(submitted);
    match.begin();
    expect(match.state.game?.phase).toBe("mulligan");
    expect(view()).not.toHaveProperty("opponentRegisteredDeck");
    match.win(viewer);
    match.act(opponent, { type: "sideboard", ...exchanged });
    expect(match.state.decks[opponent].champion).toBe(alternate);
    expect(view().opponentRegisteredDeck).toEqual(submitted);
    match.state = JSON.parse(JSON.stringify(match.state));
    match.start();
    expect(view()).not.toHaveProperty("opponentRegisteredDeck");
    match.win(viewer);
    expect(view().phase).toBe("finished");
    expect(view()).not.toHaveProperty("opponentRegisteredDeck");
  });
}
it("private rounds and older match snapshots omit the opposing registration throughout preparation", () => {
  for (const openDecklists of [false, undefined]) {
    const match = new Match();
    match.state = createMatch({ ...config(), openDecklists });
    for (const viewer of ["p1", "p2"] as const)
      expect(projectMatch(match.state, viewer)).not.toHaveProperty("opponentRegisteredDeck");
    match.start();
    match.win("p1");
    for (const viewer of ["p1", "p2"] as const)
      expect(projectMatch(match.state, viewer)).not.toHaveProperty("opponentRegisteredDeck");
  }
  expect(() => createMatch({ ...config(3, "core"), openDecklists: true })).toThrow("tournament");
});

it("starts an ordinary best of one with the registered champion and replays drawn fields without sideboarding", () => {
  const m = new Match();
  m.state = createMatch({ ...config(), bestOf: 1 });
  expect(projectMatch(m.state, "p2").bestOfOneSideboarding).toBe(false);
  const chosen = { ...m.state.selected };
  const deck = m.state.decks.p1;
  const exchange = {
    type: "sideboard" as const,
    champion: deck.sideboard![0],
    main: deck.main,
    sideboard: [deck.champion, ...deck.sideboard!.slice(1)],
  };
  m.act("p1", { type: "chooseFirstPlayer", player: "p2" });
  m.reject("p1", exchange, "sideboarding");
  m.begin();
  expect(m.state.game!.players.p1.chosenChampion).toBeDefined();
  expect(m.state.game!.cards[m.state.game!.players.p1.chosenChampion!].cardId).toBe(deck.champion);
  m.draw();
  m.start(chosen.p1, chosen.p2);
  expect(m.state.firstPlayer).toBe("p2");
  m.win("p2");
  expect(m.state.winner).toBe("p2");
});

it("resumes the elected sideboarding procedure in older best-of-one saves", () => {
  const m = new Match();
  m.state = createMatch({ ...config(), bestOf: 1, bestOfOneSideboarding: true });
  delete m.state.bestOfOneSideboarding;
  expect(projectMatch(m.state, "p2").bestOfOneSideboarding).toBe(true);
  m.state = JSON.parse(JSON.stringify(m.state));
  m.act("p1", { type: "chooseFirstPlayer", player: "p2" });
  expect(m.state.phase).toBe("sideboarding");
  expect(() => createMatch({ ...config(), bestOfOneSideboarding: true })).toThrow("best of one");
});

it("both players may finish opening setup before the round clock while turn one waits for the official start", () => {
  const m = new Match();
  m.state = createMatch({ ...config(), awaitingRoundStart: true });
  m.start(fields[0], fields[1], "p2");
  for (const p of ["p2", "p1"] as const) {
    m.act(p, { type: "gameAction", action: { type: "mulligan", cards: [] } });
    expect(projectMatch(m.state, p).awaitingRoundStart).toBe(true);
  }
  const prepared = m.state.game!;
  expect(prepared.mulligans).toEqual(["p2", "p1"]);
  expect(prepared.turn).toBe(0);
  expect(prepared.players.p2.hand).toHaveLength(4);
  expect(prepared.players.p2.runeDeck).toHaveLength(12);
  for (const p of ["p1", "p2"] as const) {
    m.reject(p, { type: "gameAction", action: { type: "mulligan", cards: [] } }, "round clock");
    m.reject(p, { type: "gameAction", action: { type: "endTurn" } }, "round clock");
  }
  expect(adjudicateMatch(m.state, { type: "roundTime", mode: "swiss" }).ok).toBe(false);
  const started = adjudicateMatch(JSON.parse(JSON.stringify(m.state)), { type: "startRoundClock" });
  if (!started.ok) throw Error(started.error);
  m.state = started.state;
  expect(m.state.game).toMatchObject({ turn: 1, turnPlayer: "p2", phase: "main" });
  expect(m.state.game!.players.p2.hand).toHaveLength(5);
  expect(m.state.game!.players.p2.runeDeck).toHaveLength(10);
  expect(projectMatch(m.state, "p1").awaitingRoundStart).toBe(false);
  expect(adjudicateMatch(m.state, { type: "startRoundClock" }).ok).toBe(false);
});

it("a round starting between mulligans preserves the second player's setup choice", () => {
  const m = new Match();
  m.state = createMatch({ ...config(), awaitingRoundStart: true });
  m.start();
  m.act("p1", { type: "gameAction", action: { type: "mulligan", cards: [] } });
  const started = adjudicateMatch(m.state, { type: "startRoundClock" });
  if (!started.ok) throw Error(started.error);
  m.state = started.state;
  expect(m.state.game?.turn).toBe(0);
  const returned = m.state.game!.players.p2.hand[0];
  m.act("p2", { type: "gameAction", action: { type: "mulligan", cards: [returned] } });
  expect(m.state.game?.turn).toBe(1);
  expect(m.state.game?.players.p2.hand).not.toContain(returned);
  expect(() => createMatch({ ...config(3, "core"), awaitingRoundStart: true })).toThrow(
    "tournament",
  );
});

it("the altered opening reveals both Legends with the battlefields and keeps exchanged Champions private until both seats finish", () => {
  const m = new Match();
  const options = config();
  const jinx = {
    ...options.players[1],
    legend: "ogn-251-298",
    champion: "ogn-030-298",
    main: Array<string>(39).fill("ven-097-166"),
    runes: Array<string>(12).fill("ogn-166-298"),
    sideboard: [],
  };
  m.state = createMatch({
    ...options,
    players: [options.players[0], jinx],
    seed: 1,
    designatedPlayer: undefined,
    bestOf: 1,
    bestOfOneSideboarding: true,
  });
  // For seed 1 the first two samples select slot zero; the third selects player two.
  expect(m.state.selected).toEqual({ p1: fields[0], p2: fields[0] });
  expect(m.state.chooser).toBe("p2");
  const own = m.state.decks.p1;
  const replacement = own.sideboard![0];
  for (const viewer of ["p1", "p2"] as const) {
    const view = projectMatch(m.state, viewer);
    expect(view.legendZones).toEqual({
      p1: m.state.registered.p1.legend,
      p2: m.state.registered.p2.legend,
    });
    expect(view.game).toBeUndefined();
  }
  m.act("p2", { type: "chooseFirstPlayer", player: "p1" });
  m.act("p1", {
    type: "sideboard",
    champion: replacement,
    main: own.main,
    sideboard: [own.champion, ...own.sideboard!.slice(1)],
  });
  m.act("p1", { type: "confirmPreparation" });
  const waiting = projectMatch(m.state, "p2");
  expect(waiting.legendZones?.p1).toBe(own.legend);
  expect(JSON.stringify(waiting)).not.toContain(replacement);
  expect(waiting.game).toBeUndefined();
  m.state = JSON.parse(JSON.stringify(m.state));
  m.act("p2", { type: "confirmPreparation" });
  for (const viewer of ["p1", "p2"] as const) {
    const view = projectMatch(m.state, viewer);
    expect(view.legendZones).toBeUndefined();
    expect(
      view.game?.cards
        .filter((c) => c.zone === "legend")
        .map((c) => c.owner)
        .sort(),
    ).toEqual(["p1", "p2"]);
    expect(view.game?.cards.find((c) => c.owner === "p1" && c.zone === "champion")?.cardId).toBe(
      replacement,
    );
    expect(view.game?.cards.find((c) => c.owner === "p2" && c.zone === "champion")?.cardId).toBe(
      m.state.registered.p2.champion,
    );
  }
});
