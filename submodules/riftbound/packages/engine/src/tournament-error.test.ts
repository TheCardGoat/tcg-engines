import { expect, it } from "vitest";
import {
  assessGameplayIncident,
  reviewTableSequence,
  assessRecyclePlacement,
  RiftboundTestEngine,
  adjudicateEventMissingChampion,
  adjudicateEventConduct,
  adjudicateCompetingSpectatorAdvice,
  adjudicateMatch,
  reinstateEventPlayer,
  beginNextEventRound,
  recordEventCut,
  postInitialCutPairings,
  projectMatch,
  createStandardEvent,
  selectStandardEventDeck,
  startStandardEvent,
  createStandardEventMatch,
  inspectTournamentDeckBox,
  recordTournamentRuling,
} from "./index.ts";
import type { DeckBoxObservation, EventLevel } from "./index.ts";
import { deck, Match } from "./match-test-helpers.ts";

function setup(level: EventLevel, players = ["A", "B", "C"]) {
  let event = createStandardEvent(players, level);
  for (const id of players) event = selectStandardEventDeck(event, id, deck(), true);
  event = startStandardEvent(event);
  const m = new Match();
  function pair(seats: [string, string]) {
    m.state = createStandardEventMatch(event, seats, {
      seed: 13,
      bestOf: 3,
      designatedPlayer: "p1",
    });
  }
  pair(["A", "B"]);
  return {
    m,
    pair,
    get event() {
      return event;
    },
    save(next: { event: typeof event; match: typeof m.state }) {
      event = next.event;
      m.state = next.match;
    },
  };
}
function box(): DeckBoxObservation {
  const list = deck();
  return {
    id: "box",
    gameNumber: 1,
    discoveredBy: "owner",
    accountedFor: [list.champion, ...list.main, ...(list.sideboard ?? [])],
    items: [{ kind: "card", cardId: list.champion }],
  };
}
it("counts extra physical copies and exempts event giveaways, tokens and originals replaced by official proxies", () => {
  const t = setup("professional");
  const check = box();
  check.items = [
    { kind: "card", cardId: deck().battlefields[0] },
    { kind: "token" },
    { kind: "eventPromo", cardId: deck().champion },
    { kind: "damagedOfficialProxyOriginal", cardId: deck().champion },
  ];
  const clear = inspectTournamentDeckBox(t.event, t.m.state, "p1", check);
  expect(clear.remove).toEqual([]);
  expect(clear.incident.penalty).toBe("none");
  expect(clear.match.results).toEqual([]);
  const extra = inspectTournamentDeckBox(clear.event, clear.match, "p1", {
    ...check,
    id: "duplicate",
    items: [...check.items, ...box().items],
  });
  expect(extra.remove).toEqual([4]);
  expect(extra.match.results[0]).toMatchObject({ winner: "p2", reason: "gameLoss" });
  expect(extra.match.results[0].battlefields).toBeUndefined();
  expect(t.event.tournamentIncidents).toBeUndefined();
});
it("uses the opening draw and the finder to rule on an extra card at Competitive", () => {
  const t = setup("competitive");
  t.m.select();
  const check = box();
  const before = inspectTournamentDeckBox(t.event, t.m.state, "p1", {
    ...check,
    discoveredBy: "official",
  });
  expect(before.incident.penalty).toBe("warning");
  t.save(before);
  t.m.begin();
  const own = inspectTournamentDeckBox(t.event, t.m.state, "p1", { ...check, id: "self" });
  expect(own.incident.penalty).toBe("warning");
  expect(own.match.game?.phase).toBe("mulligan");
  const other = inspectTournamentDeckBox(own.event, own.match, "p1", {
    ...check,
    id: "opponent",
    discoveredBy: "opponent",
  });
  expect(other.incident.initial).toBe("gameLoss");
  expect(other.match.results[0].battlefields).toEqual(t.m.state.selected);
  expect(other.match.wins.p2).toBe(1);
  expect(() =>
    inspectTournamentDeckBox(other.event, other.match, "p1", {
      ...check,
      gameNumber: 2,
      id: "opponent",
    }),
  ).toThrow("new tournament incident");
});
it("carries deck-presentation warnings across seats without counting gameplay warnings", () => {
  const t = setup("casual");
  t.save(
    assessGameplayIncident(t.event, t.m.state, "p1", "gameplay", { category: "generalError" }),
  );
  for (const id of ["one", "two"]) {
    const r = inspectTournamentDeckBox(t.event, t.m.state, "p1", { ...box(), id });
    expect(r.incident.penalty).toBe("warning");
    t.save(r);
  }
  t.pair(["C", "A"]);
  const third = inspectTournamentDeckBox(t.event, t.m.state, "p2", { ...box(), id: "three" });
  expect(third.incident).toMatchObject({ entrant: "A", initial: "warning", penalty: "gameLoss" });
  expect(third.match.results[0].winner).toBe("p1");
});
it("upgrades the fifth Professional and sixth Competitive tournament warning across categories", () => {
  for (const level of ["professional", "competitive"] as const) {
    const t = setup(level),
      threshold = level === "professional" ? 5 : 6;
    const categories = [
      "slowPlay",
      "communicationViolation",
      "markedCards",
      "slowPlay",
      "communicationViolation",
      "markedCards",
    ] as const;
    t.save(
      assessGameplayIncident(t.event, t.m.state, "p1", "unrelated", { category: "generalError" }),
    );
    for (let i = 0; i < threshold; i++) {
      const r = recordTournamentRuling(
        t.event,
        t.m.state,
        "p1",
        String(i),
        categories[i],
        "warning",
      );
      expect(r.incident.penalty).toBe(i === threshold - 1 ? "gameLoss" : "warning");
      t.save(r);
    }
    expect(t.m.state.wins.p2).toBe(1);
  }
});

it("an accidental missing champion and deck-box warnings use the same event category", () => {
  const t = setup("competitive");
  for (const id of ["first", "second"])
    t.save(inspectTournamentDeckBox(t.event, t.m.state, "p1", { ...box(), id }));
  t.m.start();
  const game = t.m.state.game!,
    p = game.players.p1,
    card = p.chosenChampion!;
  delete p.chosenChampion;
  p.hand.push(card);
  game.cards[card].zone = "hand";
  const result = adjudicateEventMissingChampion(t.event, t.m.state, "champion", {
    type: "missingChosenChampion",
    player: "p1",
    gameNumber: 1,
    knownTop: 0,
    knownBottom: 0,
  });
  expect(result.incident).toMatchObject({ initial: "warning", penalty: "gameLoss" });
  expect(result.match.wins.p2).toBe(1);
  expect(result.match.game!.players.p1.hand).toEqual(p.hand);
  expect(result.match.championSearch).toBeUndefined();
  expect(() => inspectTournamentDeckBox(result.event, result.match, "p1", box())).toThrow(
    "current match game",
  );
});

it("restores the champion and records one tournament warning when no upgrade applies", () => {
  const t = setup("competitive");
  t.m.start();
  const game = t.m.state.game!,
    p = game.players.p1,
    card = p.chosenChampion!;
  delete p.chosenChampion;
  p.deck.push(card);
  game.cards[card].zone = "deck";
  const result = adjudicateEventMissingChampion(t.event, t.m.state, "champion", {
    type: "missingChosenChampion",
    player: "p1",
    gameNumber: 1,
    knownTop: 0,
    knownBottom: 0,
    judgeCard: card,
  });
  expect(result.match.game!.players.p1.chosenChampion).toBe(card);
  expect(result.event.tournamentIncidents).toMatchObject([
    { entrant: "A", category: "deckPresentation", penalty: "warning" },
  ]);
  expect(result.match.results).toEqual([]);
  expect(t.event.tournamentIncidents).toBeUndefined();
});

it("counts alternate rune printings against the registered number of copies", () => {
  const t = setup("casual");
  const result = inspectTournamentDeckBox(t.event, t.m.state, "p1", {
    ...box(),
    accountedFor: Array(5).fill("ogn-042-298"),
    items: [
      { kind: "card", cardId: "rad-r02" },
      { kind: "card", cardId: "ogn-042a-298" },
    ],
  });
  expect(result.remove).toEqual([1]);
  expect(result.incident.penalty).toBe("warning");
});
it("treats the next game's preparation as before opening hands even with a previous duel saved", () => {
  const t = setup("competitive");
  t.m.start();
  t.m.win("p1");
  expect(t.m.state.game).toBeDefined();
  const r = inspectTournamentDeckBox(t.event, t.m.state, "p2", {
    ...box(),
    gameNumber: 2,
    discoveredBy: "official",
  });
  expect(r.incident.penalty).toBe("warning");
  expect(r.match.wins).toEqual({ p1: 1, p2: 0 });
});

it("timely manual loops remain playable and repeated slow manual loops use the event warning history", () => {
  const t = setup("competitive");
  const clear = adjudicateEventConduct(t.event, t.m.state, "p1", {
    id: "observed",
    finding: "timelyManualLoop",
    authority: "floorJudge",
  });
  expect(clear.incident).toBeUndefined();
  expect(clear.event).toEqual(t.event);
  for (let i = 0; i < 3; i++) {
    if (i === 2) t.pair(["C", "A"]);
    const next = adjudicateEventConduct(t.event, t.m.state, i === 2 ? "p2" : "p1", {
      id: String(i),
      finding: "slowManualLoop",
      authority: "floorJudge",
    });
    expect(next.incident).toMatchObject({
      category: "slowPlay",
      entrant: "A",
      penalty: i === 2 ? "gameLoss" : "warning",
    });
    t.save(next);
  }
  expect(t.m.state.wins.p1).toBe(1);
  t.pair(["A", "B"]);
});
for (const finding of [
  "declinedShortcutToUseTime",
  "incorrectShortcutToUseTime",
  "unchangedLoopWithOtherActions",
  "intentionalStalling",
  "knowinglyAttemptedImproperWinner",
  "goadedImproperWinner",
] as const) {
  it(`a head judge finding of ${finding} disqualifies the entrant and opens an investigation`, () => {
    const t = setup("casual");
    t.m.start();
    t.m.win("p2");
    expect(() =>
      adjudicateEventConduct(t.event, t.m.state, "p2", {
        id: "ruling",
        finding,
        authority: "floorJudge",
      }),
    ).toThrow("head judge");
    const result = adjudicateEventConduct(t.event, t.m.state, "p2", {
      id: "ruling",
      finding,
      authority: "headJudge",
    });
    expect(result.incident).toMatchObject({
      entrant: "B",
      finding,
      category: "cheating",
      penalty: "disqualification",
      investigation: "opened",
    });
    expect(result.match).toMatchObject({
      phase: "finished",
      winner: "p1",
      wins: { p2: 1 },
      matchConclusion: "disqualification",
    });
    t.save(result);
    expect(t.event.entrants.map((e) => e.id)).toEqual(["A", "C"]);
    expect(() => t.pair(["B", "A"])).toThrow();
    expect(() =>
      reinstateEventPlayer(t.event, "B", {
        authority: "headJudge",
        missedRequiredConstruction: false,
      }),
    ).toThrow();
    t.pair(["C", "A"]);
  });
}

for (const level of ["casual", "competitive", "professional"] as const) {
  for (const finding of ["offeredImproperWinner", "acceptedImproperWinner"] as const) {
    it(`${level} applies its announced penalty to the player who ${finding}`, () => {
      const t = setup(level);
      expect(t.event.openingNotices?.some((n) => n.includes("disqualification")) ?? false).toBe(
        level === "professional",
      );
      for (const seat of ["p1", "p2"] as const)
        expect(projectMatch(t.m.state, seat).eventOpeningNotices).toEqual(t.event.openingNotices);
      const result = adjudicateEventConduct(t.event, t.m.state, "p1", {
        id: "winner",
        finding,
        authority: "headJudge",
      });
      expect(result.match).toMatchObject({ phase: "finished", winner: "p2" });
      expect(result.incident).toMatchObject({
        category: "improperWinner",
        entrant: "A",
        penalty: level === "professional" ? "disqualification" : "matchLoss",
      });
      t.save(result);
      if (level === "professional") expect(() => t.pair(["C", "A"])).toThrow();
      else t.pair(["C", "A"]);
    });
  }
}

it("a posted cut pairing cannot re-admit a disqualified entrant or accept a ruling from the previous round", () => {
  const t = setup("professional");
  const posted = postInitialCutPairings(recordEventCut(t.event, ["A", "B"]), [["A", "B"]], [], 2);
  const cut = beginNextEventRound(posted, 2);
  const report = { id: "stall", finding: "intentionalStalling", authority: "headJudge" } as const;
  expect(() => adjudicateEventConduct(cut, t.m.state, "p1", report)).toThrow(
    "current event pairing",
  );
  t.m.state = createStandardEventMatch(cut, ["A", "B"], { bestOf: 3, seed: 13 });
  const result = adjudicateEventConduct(cut, t.m.state, "p1", report);
  t.save(result);
  expect(() => t.pair(["A", "B"])).toThrow("Unknown event entrant");
  expect(() => adjudicateEventConduct(t.event, t.m.state, "p1", report)).toThrow();
  expect(t.event.conductIncidents).toHaveLength(1);
});

it("scouting before a draw and leaving a seat before a concession share the event's unsporting minor warning count", () => {
  const t = setup("competitive");
  t.m.act("p2", { type: "offerDraw", scope: "match" });
  const offer = t.m.state.drawOffer!;
  const first = adjudicateEventConduct(t.event, t.m.state, "p1", {
    id: "scout",
    authority: "floorJudge",
    finding: "scoutedResultsBeforeDraw",
  });
  expect(first.incident).toMatchObject({
    category: "unsportingMinor",
    penalty: "warning",
    entrant: "A",
  });
  t.save(first);
  expect(t.m.state.drawOffer).toEqual(offer);
  t.m.act("p1", { type: "acceptDraw", offerId: offer.id });
  expect(t.m.state.matchConclusion).toBe("agreedDraw");
  t.pair(["C", "A"]);
  const repeat = adjudicateEventConduct(t.event, t.m.state, "p2", {
    id: "left-seat",
    authority: "floorJudge",
    finding: "leftSeatWithoutPermission",
  });
  expect(repeat.incident).toMatchObject({
    category: "unsportingMinor",
    penalty: "gameLoss",
    entrant: "A",
  });
  t.save(repeat);
  expect(t.m.state.wins.p1).toBe(1);
  t.m.act("p2", { type: "concedeMatch" });
  expect(t.m.state.winner).toBe("p1");
});

it("scouting a result before conceding is separate from angle shooting, device warnings and another entrant's penalties", () => {
  const t = setup("professional");
  for (const [id, finding] of [
    ["angle", "angleShooting"],
    ["scout", "scoutedResultsBeforeConcession"],
  ] as const) {
    const r = adjudicateEventConduct(t.event, t.m.state, "p1", {
      id,
      authority: "floorJudge",
      finding,
    });
    expect(r.incident?.penalty).toBe("warning");
    t.save(r);
  }
  const device = adjudicateEventConduct(t.event, t.m.state, "p1", {
    id: "phone",
    authority: "floorJudge",
    finding: "usedElectronicDevice",
    use: "strategy",
  });
  expect(device.incident).toMatchObject({ category: "outsideAssistance", penalty: "warning" });
  t.save(device);
  const other = adjudicateEventConduct(t.event, t.m.state, "p2", {
    id: "other",
    authority: "floorJudge",
    finding: "scoutedResultsBeforeDraw",
  });
  expect(other.incident?.penalty).toBe("warning");
  expect(other.match.wins).toEqual({ p1: 0, p2: 0 });
});

for (const level of ["casual", "competitive", "professional"] as const) {
  it(`${level} uses the device permission in effect at the table to assess outside assistance`, () => {
    const t = setup(level);
    const use = (id: string) =>
      adjudicateEventConduct(t.event, t.m.state, "p2", {
        id,
        finding: "usedElectronicDevice",
        use: "noteSheet",
        authority: "floorJudge",
      });
    const normal = use("default");
    if (level === "casual") expect(normal.incident).toBeUndefined();
    else
      expect(normal.incident).toMatchObject({ category: "outsideAssistance", penalty: "warning" });
    t.save(normal);
    for (const allowed of [true, false]) {
      const changed = adjudicateMatch(t.m.state, {
        type: "setDeviceRuling",
        use: "noteSheet",
        allowed,
      });
      if (!changed.ok) throw Error(changed.error);
      t.m.state = changed.state;
      const r = use(String(allowed));
      if (allowed) expect(r.incident).toBeUndefined();
      else expect(r.incident).toMatchObject({ category: "outsideAssistance", penalty: "warning" });
      t.save(r);
    }
    expect(t.m.state.results).toEqual([]);
  });
}
it("only the head judge can increase the unsporting minor penalty to a match loss", () => {
  const t = setup("casual");
  const report = {
    id: "scout",
    finding: "scoutedResultsBeforeConcession",
    escalateTo: "matchLoss",
  } as const;
  expect(() =>
    adjudicateEventConduct(t.event, t.m.state, "p1", { ...report, authority: "floorJudge" }),
  ).toThrow("head judge");
  const r = adjudicateEventConduct(t.event, t.m.state, "p1", { ...report, authority: "headJudge" });
  expect(r.incident?.penalty).toBe("matchLoss");
  expect(r.match).toMatchObject({
    phase: "finished",
    winner: "p2",
    matchConclusion: "unsportingConduct",
  });
  expect(r.event.entrants).toEqual(t.event.entrants);
});

function turnOpeningForSequencing() {
  const t = setup("competitive");
  t.m.start();
  t.m.state.game = new RiftboundTestEngine({
    p2: { runeDeck: ["ogn-089-298", "ogn-042-298", "ogn-126-298"] },
  }).state;
  t.m.act("p1", { type: "gameAction", action: { type: "endTurn" } });
  const game = t.m.state.game!;
  const channel = game.events.filter((e) => e.type === "channel" && e.player === "p2");
  const draw = game.events.find((e) => e.type === "draw" && e.player === "p2")!;
  expect(channel.length).toBeGreaterThan(0);
  expect(draw.sequence).toBeGreaterThan(channel.at(-1)!.sequence);
  const runes = channel.map((e) => e.sequence);
  const report = {
    gameNumber: 1,
    understood: true,
    sameOutcome: true,
    steps: [...runes, draw.sequence].map((sequence) => ({ sequence })),
    tableOrder: [draw.sequence, ...runes],
  };
  return { t, report, runes, draw };
}
it("drawing before channeling can describe the same turn opening while the opponent can request correct order", () => {
  const { t, report, runes, draw } = turnOpeningForSequencing();
  const before = structuredClone(t.m.state);
  expect(reviewTableSequence(t.m.state, report)).toEqual({
    decision: "accepted",
    steps: [draw.sequence, ...runes],
  });
  expect(
    reviewTableSequence(t.m.state, { ...report, requestedInOrder: [draw.sequence, ...runes] }),
  ).toEqual({
    decision: "useRulesOrder",
    steps: [...runes, draw.sequence],
  });
  expect(reviewTableSequence(t.m.state, { ...report, requestedInOrder: [draw.sequence] })).toEqual({
    decision: "useRulesOrder",
    steps: [draw.sequence],
  });
  for (const change of [{ understood: false }, { sameOutcome: false }])
    expect(reviewTableSequence(t.m.state, { ...report, ...change }).decision).toBe("useRulesOrder");
  expect(() => reviewTableSequence(t.m.state, { ...report, tableOrder: runes })).toThrow("omits");
  expect(t.m.state).toEqual(before);
});

it("Zaun Warrens cannot reveal the drawn card before its controller chooses a discard", () => {
  const t = setup("competitive");
  t.m.start();
  const fixture = new RiftboundTestEngine(
    { p1: { hand: ["ogn-049-298", "ogn-057-298"], board: [{ cardId: "ogn-219-298" }] } },
    ["ogn-298-298", "ogn-278-298"],
  );
  const top = fixture.playerOne.state.deck[0];
  fixture.playerOne.move([fixture.id("p1", "ogn-219-298", "board")], "battlefield:0");
  fixture.pass();
  fixture.pass();
  fixture.resolveChain();
  expect(fixture.playerOne.state.deck[0]).toBe(top);
  fixture.playerOne.chooseCards([fixture.id("p1", "ogn-049-298", "hand")]);
  fixture.resolveChain();
  t.m.state.game = fixture.state;
  const events = t.m.state.game.events;
  const discard = events.find((e) => e.type === "discarded")!.sequence;
  const draw = events.find((e) => e.type === "draw")!.sequence;
  expect(fixture.playerOne.state.hand).toContain(top);
  const report = {
    gameNumber: 1,
    understood: true,
    sameOutcome: true,
    tableOrder: [draw, discard],
  };
  const steps = [{ sequence: discard }, { sequence: draw, mayInform: [discard] }];
  const legal = steps.map((s) => s.sequence);
  expect(reviewTableSequence(t.m.state, { ...report, steps })).toEqual({
    decision: "prematureInformation",
    steps: legal,
  });
  expect(reviewTableSequence(t.m.state, { ...report, steps, tableOrder: legal }).decision).toBe(
    "accepted",
  );
});

it("keeping a recycled rune facedown to track Energy earns a communication warning and identifies the correct deck", () => {
  const t = setup("competitive");
  t.m.start();
  t.m.state.game = new RiftboundTestEngine({
    p1: { board: [{ cardId: "ogn-089-298" }], runeDeck: ["ogn-089-298"] },
  }).state;
  const card = Object.values(t.m.state.game.cards).find((c) => c.zone === "board")!;
  t.m.act("p1", { type: "gameAction", action: { type: "rune", card: card.id, mode: "power" } });
  const game = t.m.state.game!;
  const sequence = game.events.find((e) => e.type === "recycled" && e.card === card.id)!.sequence;
  const report = { id: "rune-placement", gameNumber: 1, sequence };
  expect(game.players.p1.runeDeck.at(-1)).toBe(card.id);
  expect(
    assessRecyclePlacement(t.event, t.m.state, "p1", {
      ...report,
      placement: "bottomOfCorrectDeck",
    }).event,
  ).toBe(t.event);
  const result = assessRecyclePlacement(t.event, t.m.state, "p1", {
    ...report,
    placement: "leftOnTable",
  });
  expect(result.correction).toEqual({ owner: "p1", deck: "runeDeck" });
  expect(result.event.tournamentIncidents).toMatchObject([
    { entrant: "A", category: "communicationViolation", penalty: "warning" },
  ]);
  expect(result.match.game).toEqual(game);
  expect(() =>
    assessRecyclePlacement(result.event, result.match, "p1", { ...report, placement: "wrongPile" }),
  ).toThrow("new tournament incident");
});

it("a recycled Main Deck card goes to its owner's deck bottom and a wrong-pile correction needs no card identity", () => {
  const t = setup("competitive");
  t.m.start();
  const smith = "sfd-041-221";
  const game = new RiftboundTestEngine({
    p1: { board: [{ cardId: smith }], deck: ["ogn-219-298", "sfd-095-221"] },
  });
  const [first, second] = game.playerOne.state.deck;
  game.playerOne.move([game.id("p1", smith, "board")], "battlefield:0");
  game.settle({ triggerOrder: "listed" });
  expect(game.playerOne.state.deck).toEqual([second, first]);
  t.m.state.game = game.state;
  const recycle = game.state.events.find((e) => e.type === "recycled")!;
  expect(recycle.card).toBeUndefined();
  const ruling = assessRecyclePlacement(t.event, t.m.state, "p1", {
    id: "wrong-pile",
    gameNumber: 1,
    sequence: recycle.sequence,
    placement: "wrongPile",
  });
  expect(ruling.correction).toEqual({ owner: "p1", deck: "deck" });
  expect(ruling.event.tournamentIncidents?.at(-1)?.penalty).toBe("warning");
});

it("reporting a bribe to concede preserves the recipient’s draw offer and penalizes the offeror", () => {
  const t = setup("professional");
  t.m.act("p2", { type: "offerDraw", scope: "match" });
  const report = { authority: "floorJudge", id: "at-table" } as const;
  const recipient = adjudicateEventConduct(t.event, t.m.state, "p2", {
    ...report,
    finding: "reportedUnsolicitedBribe",
  });
  expect(recipient).toEqual({ event: t.event, match: t.m.state });
  const ruling = adjudicateEventConduct(recipient.event, recipient.match, "p1", {
    ...report,
    finding: "offeredBribe",
  });
  expect(ruling.incident).toMatchObject({
    entrant: "A",
    category: "bribery",
    penalty: "matchLoss",
  });
  expect(ruling.match).toMatchObject({ phase: "finished", winner: "p2" });
  t.save(ruling);
  t.pair(["A", "C"]);
});

it("entertaining or accepting an inducement costs the recipient the match", () => {
  for (const finding of ["entertainedBribe", "acceptedBribe"] as const) {
    const t = setup("competitive");
    const ruling = adjudicateEventConduct(t.event, t.m.state, "p2", {
      authority: "floorJudge",
      id: "incentive",
      finding,
    });
    expect(ruling.incident).toMatchObject({ entrant: "B", finding, penalty: "matchLoss" });
    expect(ruling.match.winner).toBe("p1");
  }
});

it("an independent agreement to share unawarded prizes leaves a subsequent mutual draw available", () => {
  const t = setup("competitive");
  const ruling = adjudicateEventConduct(t.event, t.m.state, "p1", {
    id: "split",
    authority: "floorJudge",
    finding: "sharedUnawardedPrizesUnconditionally",
  });
  expect(ruling.incident).toBeUndefined();
  t.save(ruling);
  t.m.act("p1", { type: "offerDraw", scope: "match" });
  t.m.act("p2", { type: "acceptDraw", offerId: t.m.state.drawOffer!.id });
  expect(t.m.state.matchConclusion).toBe("agreedDraw");
});

it("a wager on play disqualifies the entrant even when it did not determine the match winner", () => {
  const t = setup("casual");
  t.m.act("p2", { type: "concedeMatch" });
  const ruling = adjudicateEventConduct(t.event, t.m.state, "p1", {
    id: "wager",
    authority: "headJudge",
    finding: "wageredOnPlay",
  });
  expect(ruling.match).toEqual(t.m.state);
  expect(ruling.match.winner).toBe("p1");
  expect(ruling.incident).toMatchObject({
    entrant: "A",
    category: "wagering",
    penalty: "disqualification",
  });
  t.save(ruling);
  expect(() => t.pair(["A", "C"])).toThrow();
  t.pair(["B", "C"]);
});

it("attempted theft carries the same immediate disqualification as completed theft", () => {
  for (const finding of ["attemptedTheft", "stoleProperty"] as const) {
    const t = setup("competitive");
    const report = { id: "property", finding };
    expect(() =>
      adjudicateEventConduct(t.event, t.m.state, "p2", { ...report, authority: "floorJudge" }),
    ).toThrow("head judge");
    const ruling = adjudicateEventConduct(t.event, t.m.state, "p2", {
      ...report,
      authority: "headJudge",
    });
    expect(ruling.match).toMatchObject({ winner: "p1", matchConclusion: "disqualification" });
    expect(ruling.incident).toMatchObject({
      category: "theft",
      finding,
      entrant: "B",
      penalty: "disqualification",
    });
    t.save(ruling);
    expect(() => t.pair(["C", "B"])).toThrow();
  }
});

it("major unsporting conduct ends the match and records venue ejection only when ordered", () => {
  for (const ejectFromVenue of [false, true]) {
    const t = setup("professional");
    const ruling = adjudicateEventConduct(t.event, t.m.state, "p1", {
      id: "major",
      authority: "headJudge",
      finding: "unsportingMajor",
      ejectFromVenue,
    });
    expect(ruling.match.winner).toBe("p2");
    expect(ruling.event.conductIncidents?.[0]).toMatchObject({
      category: "unsportingMajor",
      penalty: "disqualification",
    });
    expect(ruling.event.conductIncidents?.[0].ejectedFromVenue).toBe(ejectFromVenue || undefined);
  }
});

it("lying to an official and deliberately creating an error for its remedy are cheating findings", () => {
  for (const finding of ["liedToOfficial", "engineeredErrorForRemedy"] as const) {
    const t = setup("competitive");
    const ruling = adjudicateEventConduct(t.event, t.m.state, "p1", {
      id: "finding",
      authority: "headJudge",
      finding,
    });
    expect(ruling.match.matchConclusion).toBe("disqualification");
    expect(ruling.incident).toMatchObject({
      category: "cheating",
      finding,
      investigation: "opened",
    });
    expect(ruling.event.gameplayIncidents).toBeUndefined();
  }
});

it("refusing strategic advice by calling a judge incurs a warning and preserves the pending draw", () => {
  const t = setup("competitive");
  t.m.act("p1", { type: "offerDraw", scope: "match" });
  const result = adjudicateEventConduct(t.event, t.m.state, "p2", {
    id: "advice",
    authority: "floorJudge",
    finding: "receivedOutsideAdvice",
    response: "refusedByCallingJudge",
  });
  expect(result.incident).toMatchObject({
    entrant: "B",
    category: "outsideAssistance",
    initial: "warning",
    penalty: "warning",
  });
  t.save(result);
  t.m.act("p2", { type: "acceptDraw", offerId: t.m.state.drawOffer!.id });
  expect(t.m.state.matchConclusion).toBe("agreedDraw");
});
it("unrefused outside advice ends the active match and leaves the entrant eligible for the next pairing", () => {
  const t = setup("professional");
  t.m.start();
  const result = adjudicateEventConduct(t.event, t.m.state, "p1", {
    id: "advice",
    authority: "floorJudge",
    finding: "receivedOutsideAdvice",
    response: "didNotRefuse",
  });
  expect(result.incident).toMatchObject({
    entrant: "A",
    initial: "matchLoss",
    penalty: "matchLoss",
  });
  expect(result.match).toMatchObject({
    phase: "finished",
    winner: "p2",
    matchConclusion: "outsideAssistance",
  });
  t.save(result);
  t.pair(["C", "A"]);
});
it("a head judge can exempt the recipient of malicious advice and a judge can permit physical help", () => {
  const t = setup("competitive");
  const malicious = {
    id: "malicious",
    finding: "receivedOutsideAdvice",
    response: "didNotRefuse",
    maliciousDelivery: true,
  } as const;
  expect(() =>
    adjudicateEventConduct(t.event, t.m.state, "p1", { ...malicious, authority: "floorJudge" }),
  ).toThrow("head judge");
  for (const report of [
    { ...malicious, authority: "headJudge" },
    { id: "shuffle", finding: "authorizedPhysicalAssistance", authority: "floorJudge" },
  ] as const)
    expect(adjudicateEventConduct(t.event, t.m.state, "p1", report)).toEqual({
      event: t.event,
      match: t.m.state,
    });
});
it("soliciting outside strategy is a cheating ruling requiring the head judge", () => {
  const t = setup("casual");
  const report = { id: "request", finding: "solicitedOutsideAdvice" } as const;
  expect(() =>
    adjudicateEventConduct(t.event, t.m.state, "p2", { ...report, authority: "floorJudge" }),
  ).toThrow("head judge");
  const result = adjudicateEventConduct(t.event, t.m.state, "p2", {
    ...report,
    authority: "headJudge",
  });
  expect(result.incident).toMatchObject({
    entrant: "B",
    category: "cheating",
    penalty: "disqualification",
  });
  t.save(result);
  expect(() => t.pair(["A", "B"])).toThrow();
});

function adviceTables() {
  const t = setup("competitive", ["A", "B", "C", "D"]);
  const recipient = { match: t.m.state, player: "p1" } as const;
  t.pair(["C", "D"]);
  return { event: t.event, recipient, spectator: { match: t.m.state, player: "p2" } as const };
}
const adviceReport = { id: "advice", authority: "floorJudge", response: "didNotRefuse" } as const;
it("an entrant advising another table receives the match loss in their own pairing", () => {
  const { event, recipient, spectator } = adviceTables();
  const result = adjudicateCompetingSpectatorAdvice(event, recipient, spectator, adviceReport);
  expect(result.recipientMatch).toMatchObject({
    winner: "p2",
    matchConclusion: "outsideAssistance",
  });
  expect(result.spectatorMatch).toMatchObject({
    winner: "p1",
    matchConclusion: "outsideAssistance",
  });
  expect(result.event.tournamentIncidents?.map((i) => [i.entrant, i.penalty])).toEqual([
    ["A", "matchLoss"],
    ["D", "matchLoss"],
  ]);
  expect(() =>
    adjudicateCompetingSpectatorAdvice(result.event, recipient, spectator, adviceReport),
  ).toThrow("new tournament incident");
  expect(result.event.entrants).toHaveLength(4);
});
it("a refused advice warning is recorded for both entrants and upgrades only against the repeat offender", () => {
  const { event, recipient, spectator } = adviceTables();
  let prior = event;
  for (const id of ["earlier", "later"])
    prior = recordTournamentRuling(
      prior,
      spectator.match,
      spectator.player,
      id,
      "outsideAssistance",
      "warning",
    ).event;
  const result = adjudicateCompetingSpectatorAdvice(prior, recipient, spectator, {
    ...adviceReport,
    response: "refusedByCallingJudge",
  });
  expect(
    result.event.tournamentIncidents?.slice(-2).map((i) => [i.entrant, i.initial, i.penalty]),
  ).toEqual([
    ["A", "warning", "warning"],
    ["D", "warning", "gameLoss"],
  ]);
  expect(result.recipientMatch.wins).toEqual({ p1: 0, p2: 0 });
  expect(result.spectatorMatch.wins).toEqual({ p1: 1, p2: 0 });
});
it("invalid provider pairings cannot partially apply a two-table advice ruling", () => {
  const { event, recipient, spectator } = adviceTables();
  const ended = new Match();
  ended.state = spectator.match;
  ended.act("p1", { type: "concedeMatch" });
  for (const match of [recipient.match, adviceTables().spectator.match, ended.state]) {
    expect(() =>
      adjudicateCompetingSpectatorAdvice(event, recipient, { ...spectator, match }, adviceReport),
    ).toThrow();
    expect(event.tournamentIncidents).toBeUndefined();
    expect(recipient.match.winner).toBeUndefined();
  }
});
