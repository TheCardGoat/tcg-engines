import { expect, it } from "vitest";
import {
  registerEventLimitedStage,
  createEventLimitedSeries,
  registerLimitedDeck,
  createSealedTable,
  openSealedBooster,
  sealedOpeningPossessions,
  confirmSealedObservation,
  selectLimitedBattlefield,
  startLimitedSeriesGame,
  finishLimitedSeriesGame,
  recordLateArrival,
  postEventRoundPairings,
  postPowerPairedFinalRound,
  postSwissRoundPairings,
  recordPreRoundArrival,
  findEventSeat,
  adjudicateMatch,
  projectMatch,
  createStandardEvent,
  selectStandardEventDeck,
  startStandardEvent,
  createStandardEventMatch,
  dropEventPlayer,
  recordMatchAbsence,
  reportEventAbsence,
  reinstateEventPlayer,
  beginNextEventRound,
  recordEventCut,
  recordPlayoffMatchResult,
  recordFinalPrizeAgreement,
  recordEvenPlayoffPrizeSplit,
  postInitialCutPairings,
  postSeededCutPairings,
  type StandardEvent,
} from "./index.ts";
import { deck, Match } from "./match-test-helpers.ts";

const approve = { authority: "headJudge" as const, missedRequiredConstruction: false };
function setup(
  level: "casual" | "competitive" | "professional" = "competitive",
  playoffPrizePolicy?: StandardEvent["playoffPrizePolicy"],
) {
  let e = createStandardEvent(["A", "B", "C", "D", "E"], level, { playoffPrizePolicy });
  for (const player of ["A", "B", "C", "D", "E"])
    e = selectStandardEventDeck(e, player, deck(), true);
  return e;
}
function pair(event: StandardEvent, a = "A", b = "B") {
  return createStandardEventMatch(event, [a, b], { bestOf: 3, seed: 8, designatedPlayer: "p1" });
}
it("excludes a pre-event withdrawal from participation and deck checks and preserves a later drop's submitted deck", () => {
  const original = setup(),
    registration = dropEventPlayer(original, "E");
  expect(original.entrants).toHaveLength(5);
  const started = startStandardEvent(registration, 1);
  expect(started.entrants.some((e) => e.id === "E")).toBe(false);
  expect(started.deckCheckPlan?.selected).not.toContain("E");
  const posted = pair(started),
    dropped = dropEventPlayer(started, "B");
  expect(posted.eventSeats).toEqual(["A", "B"]);
  expect(() => pair(dropped)).toThrow("eligible entrant");
  expect(dropped.entrants.find((e) => e.id === "B")?.submitted).toBe(true);
  expect(pair(reinstateEventPlayer(dropped, "B", approve)).registered.p2).toEqual(
    posted.registered.p2,
  );
});

it("requires head-judge discretion before the next round and forbids re-entry after missed construction or a cut", () => {
  const dropped = dropEventPlayer(startStandardEvent(setup()), "A");
  for (const decision of [
    { ...approve, authority: "floorJudge" as const },
    { ...approve, missedRequiredConstruction: true },
  ])
    expect(() => reinstateEventPlayer(dropped, "A", decision)).toThrow("Re-entry");
  expect(() => reinstateEventPlayer(beginNextEventRound(dropped, 2), "A", approve)).toThrow(
    "Re-entry",
  );
  expect(() => reinstateEventPlayer(recordEventCut(dropped, ["B", "C"]), "A", approve)).toThrow(
    "Re-entry",
  );
});

it("records an absent player's match loss even if they report and applies the automatic drop only to an unreported absence", () => {
  const event = startStandardEvent(setup()),
    match = pair(event);
  for (const reported of [true, false]) {
    const result = recordMatchAbsence(event, match, "p2", reported);
    expect(result.match).toMatchObject({
      phase: "finished",
      winner: "p1",
      matchConclusion: "absence",
      results: [],
    });
    expect(match.phase).toBe("selectBattlefields");
    if (reported) expect(pair(result.event, "B", "C").eventSeats).toEqual(["B", "C"]);
    else {
      expect(() => pair(result.event, "B", "C")).toThrow("eligible entrant");
      expect(pair(reportEventAbsence(result.event, "B"), "B", "C").eventSeats).toEqual(["B", "C"]);
      expect(() => reportEventAbsence(beginNextEventRound(result.event, 2), "B")).toThrow(
        "following round",
      );
    }
  }
  expect(() => recordMatchAbsence(beginNextEventRound(event, 2), match, "p2", false)).toThrow(
    "current round",
  );
});

it("awards the highest remaining qualifier a pre-pairing drop bye and preserves the posted table for a later no-show", () => {
  const cut = recordEventCut(startStandardEvent(setup()), ["A", "B", "C", "D"]);
  const dropped = dropEventPlayer(cut, "A");
  expect(() => postInitialCutPairings(dropped, [["B", "C"]], ["D"])).toThrow("highest-ranked");
  expect(() =>
    postInitialCutPairings(
      dropped,
      [
        ["B", "C"],
        ["D", "E"],
      ],
      [],
    ),
  ).toThrow("qualifier");
  const upcoming = postInitialCutPairings(dropped, [["C", "D"]], ["B"], 2);
  expect(() => pair(upcoming, "C", "D")).toThrow("Start the posted cut round");
  const posted = beginNextEventRound(upcoming, 2);
  expect(posted.initialCutPairings?.byes).toEqual(["B"]);
  expect(() => pair(posted, "B", "D")).toThrow("posted");
  const late = dropEventPlayer(posted, "C"),
    table = pair(late, "C", "D");
  const result = recordMatchAbsence(late, table, "p1", false);
  expect(result.match.winner).toBe("p2");
  expect(result.event.initialCutPairings).toEqual(posted.initialCutPairings);
  expect(() => reinstateEventPlayer(result.event, "C", approve)).toThrow("Re-entry");
});

it("uses the two- and ten-minute boundaries at each OPL and preserves the judge-issued extension", () => {
  for (const level of ["casual", "competitive", "professional"] as const) {
    let event = createStandardEvent(["A", "B"], level);
    for (const p of ["A", "B"]) event = selectStandardEventDeck(event, p, deck(), true);
    event = startStandardEvent(event);
    for (const elapsedMs of [1, 120000, 120001, 600000, 600001]) {
      const match = pair(event),
        extensionMs = elapsedMs > 600000 ? 0 : 45000;
      const result = recordLateArrival(event, match, "p2", {
        id: "arrival",
        elapsedMs,
        extensionMs,
      });
      const penalty =
        elapsedMs > 600000
          ? "matchLoss"
          : elapsedMs > 120000 && level !== "casual"
            ? "gameLoss"
            : "warning";
      expect(result.incident).toMatchObject({
        entrant: "B",
        initial: penalty === "matchLoss" ? "matchLoss" : "warning",
        penalty,
      });
      expect(projectMatch(result.match, "p1").timeExtensionMs).toBe(extensionMs);
      expect(result.match.wins.p1).toBe(penalty === "gameLoss" ? 1 : 0);
      expect(result.match.phase === "finished").toBe(penalty === "matchLoss");
      if (penalty === "matchLoss") {
        expect(result.match).toMatchObject({ winner: "p1", matchConclusion: "lateArrival" });
        expect(pair(result.event, "B", "A").eventSeats).toEqual(["B", "A"]);
      }
      expect(match.results).toEqual([]);
    }
  }
});

it("counts upgraded lateness warnings across pairings and rejects duplicate reports or missing extensions", () => {
  const event = startStandardEvent(setup()),
    match = pair(event);
  for (const [elapsedMs, extensionMs] of [
    [0, 1],
    [120000, 0],
    [600001, 1],
  ])
    expect(() =>
      recordLateArrival(event, match, "p1", { id: "invalid", elapsedMs, extensionMs }),
    ).toThrow();
  const first = recordLateArrival(event, match, "p1", {
    id: "one",
    elapsedMs: 120001,
    extensionMs: 1000,
  });
  expect(() =>
    recordLateArrival(first.event, first.match, "p1", {
      id: "again",
      elapsedMs: 120001,
      extensionMs: 1000,
    }),
  ).toThrow("one arrival");
  const second = recordLateArrival(first.event, pair(first.event, "C", "A"), "p2", {
    id: "two",
    elapsedMs: 1000,
    extensionMs: 1000,
  });
  const third = recordLateArrival(second.event, pair(second.event, "A", "D"), "p1", {
    id: "three",
    elapsedMs: 1000,
    extensionMs: 1000,
  });
  expect([first, second, third].map((r) => r.incident.penalty)).toEqual([
    "gameLoss",
    "warning",
    "gameLoss",
  ]);
  const early = adjudicateMatch(third.match, {
    type: "roundTime",
    mode: "swiss",
    elapsedAfterRoundMs: 999,
  });
  expect(early.ok).toBe(false);
  expect(
    adjudicateMatch(third.match, { type: "roundTime", mode: "swiss", elapsedAfterRoundMs: 1000 })
      .ok,
  ).toBe(true);
});

it("lets a judge grant up to ten minutes before the clock and excuses only the covered player's arrival", () => {
  const event = startStandardEvent(setup()),
    m = new Match();
  m.state = pair(event);
  m.reject("p2", { type: "callJudge", requestedBreakMs: 600001 }, "ten minutes");
  m.act("p2", { type: "callJudge", requestedBreakMs: 600000 });
  const command = {
    type: "resolveJudgeCall" as const,
    callId: 1,
    authority: "floorJudge" as const,
    durationMs: 0,
  };
  expect(
    adjudicateMatch(m.state, {
      ...command,
      attendanceBreak: { window: "betweenGames", durationMs: 600000 },
    }).ok,
  ).toBe(false);
  const approved = adjudicateMatch(m.state, {
    ...command,
    attendanceBreak: { window: "beforeRoundClock", durationMs: 600000 },
  });
  if (!approved.ok) throw Error(approved.error);
  const excused = recordLateArrival(event, approved.state, "p2", {
    id: "authorized",
    elapsedMs: 600000,
    extensionMs: 0,
  });
  expect(excused.incident.penalty).toBe("none");
  expect(projectMatch(excused.match, "p1").timeExtensionMs).toBe(600000);
  const other = recordLateArrival(excused.event, excused.match, "p1", {
    id: "other",
    elapsedMs: 600000,
    extensionMs: 1000,
  });
  expect(other.incident.penalty).toBe("gameLoss");
  const declined = adjudicateMatch(m.state, command);
  if (!declined.ok) throw Error(declined.error);
  expect(
    recordLateArrival(event, declined.state, "p2", {
      id: "declined",
      elapsedMs: 600000,
      extensionMs: 1000,
    }).incident.penalty,
  ).toBe("gameLoss");
});

it("allows a discretionary between-game break while preserving the result and the next game's preparation", () => {
  const event = startStandardEvent(setup()),
    m = new Match();
  m.state = pair(event);
  m.start();
  m.reject("p1", { type: "callJudge", requestedBreakMs: 10000 }, "between games");
  m.win("p1");
  m.act("p2", { type: "callJudge", requestedBreakMs: 120000 });
  const command = {
    type: "resolveJudgeCall" as const,
    callId: 1,
    authority: "headJudge" as const,
    durationMs: 0,
  };
  expect(
    adjudicateMatch(m.state, {
      ...command,
      attendanceBreak: { window: "betweenGames", durationMs: 120001 },
    }).ok,
  ).toBe(false);
  const granted = adjudicateMatch(m.state, {
    ...command,
    attendanceBreak: { window: "betweenGames", durationMs: 120000 },
  });
  if (!granted.ok) throw Error(granted.error);
  expect(granted.state.results).toEqual(m.state.results);
  expect(projectMatch(granted.state, "p2").timeExtensionMs).toBe(120000);
  m.state = granted.state;
  m.start();
});

it("entrants find their round-one opponent and table before play while a bye has no seat to check into", () => {
  const posted = postEventRoundPairings(
    setup(),
    1,
    [
      ["A", "D"],
      ["B", "C"],
    ],
    ["E"],
  );
  expect(findEventSeat(posted, 1, "C")).toEqual({
    kind: "match",
    round: 1,
    table: 2,
    opponent: "B",
  });
  expect(findEventSeat(posted, 1, "E")).toEqual({ kind: "bye", round: 1 });
  expect(() => recordPreRoundArrival(posted, 1, "E", 1)).toThrow("assigned table");
  expect(() => recordPreRoundArrival(posted, 1, "C", 1)).toThrow("assigned table");
  const seated = recordPreRoundArrival(posted, 1, "C", 2);
  expect(recordPreRoundArrival(seated, 1, "C", 2)).toBe(seated);
  const playing = startStandardEvent(seated, 1);
  expect(playing.seatedBeforeRound).toEqual([{ round: 1, entrant: "C", table: 2 }]);
  expect(() => pair(playing, "C", "D")).toThrow("posted pairing");
  expect(() => recordPreRoundArrival(playing, 1, "B", 2)).toThrow("before the round starts");
  const late = recordLateArrival(playing, pair(playing, "B", "C"), "p1", {
    id: "late",
    elapsedMs: 30000,
    extensionMs: 30000,
  });
  expect(late.incident).toMatchObject({ entrant: "B", penalty: "warning" });
  expect(late.event.seatedBeforeRound).toEqual(playing.seatedBeforeRound);
});

it("a repaired draw moves the entrant to the new table and preserves arrivals at unchanged tables", () => {
  const first = startStandardEvent(setup(), 1);
  const posted = postEventRoundPairings(
    first,
    2,
    [
      ["A", "B"],
      ["C", "D"],
    ],
    ["E"],
  );
  const seated = recordPreRoundArrival(recordPreRoundArrival(posted, 2, "A", 1), 2, "C", 2);
  expect(() =>
    postEventRoundPairings(
      seated,
      2,
      [
        ["A", "B"],
        ["B", "C"],
      ],
      ["E"],
    ),
  ).toThrow("one pairing");
  const repaired = postEventRoundPairings(
    seated,
    2,
    [
      ["C", "B"],
      ["A", "D"],
    ],
    ["E"],
  );
  expect(repaired.seatedBeforeRound).toEqual([]);
  const arrival = recordPreRoundArrival(repaired, 2, "A", 2);
  const revised = postEventRoundPairings(
    arrival,
    2,
    [
      ["C", "E"],
      ["A", "B"],
    ],
    ["D"],
  );
  expect(revised.seatedBeforeRound).toEqual([{ round: 2, entrant: "A", table: 2 }]);
  expect(findEventSeat(revised, 2, "A").opponent).toBe("B");
  const started = beginNextEventRound(JSON.parse(JSON.stringify(revised)), 2);
  expect(pair(started, "B", "A").eventRound).toBe(2);
  expect(() => pair(started, "A", "D")).toThrow("posted pairing");
  expect(() =>
    postEventRoundPairings(
      started,
      2,
      [
        ["A", "D"],
        ["B", "C"],
      ],
      ["E"],
    ),
  ).toThrow("upcoming");
});

it("cut qualifiers can find their assigned seat and arrive before the cut round announcement", () => {
  const cut = recordEventCut(startStandardEvent(setup(), 1), ["D", "B", "C"]);
  const posted = postInitialCutPairings(cut, [["C", "B"]], ["D"], 2, [18]);
  expect(findEventSeat(posted, 2, "B")).toEqual({
    kind: "match",
    round: 2,
    opponent: "C",
    table: 18,
  });
  expect(findEventSeat(posted, 2, "D").kind).toBe("bye");
  expect(() => findEventSeat(posted, 2, "A")).toThrow("no assignment");
  const event = beginNextEventRound(recordPreRoundArrival(posted, 2, "B", 18), 2);
  expect(pair(event, "C", "B").eventSeats).toEqual(["C", "B"]);
  expect(event.seatedBeforeRound).toEqual([{ round: 2, entrant: "B", table: 18 }]);
});

it("power pairs the final Swiss round by current standing and enforces those opponents until the cut", () => {
  const event = startStandardEvent(setup());
  const posted = postPowerPairedFinalRound(event, 2, ["D", "A", "E", "B", "C"], [8, 6]);
  expect(findEventSeat(posted, 2, "A")).toEqual({
    kind: "match",
    round: 2,
    table: 8,
    opponent: "D",
  });
  expect(findEventSeat(posted, 2, "B")).toMatchObject({ table: 6, opponent: "E" });
  expect(findEventSeat(posted, 2, "C")).toEqual({ kind: "bye", round: 2 });
  expect(() => recordEventCut(posted, ["D", "A"])).toThrow("active ranked qualifiers");
  const started = beginNextEventRound(posted, 2);
  expect(pair(started, "A", "D").eventSeats).toEqual(["A", "D"]);
  expect(() => pair(started, "A", "E")).toThrow("posted pairing");
  expect(() => beginNextEventRound(started, 3)).toThrow("playoff cut");
  const cut = recordEventCut(started, ["E", "D"]);
  expect(() => postInitialCutPairings(cut, [["E", "D"]], [], 2)).toThrow("after the final");
  const playoff = beginNextEventRound(postInitialCutPairings(cut, [["E", "D"]], [], 3), 3);
  expect(createStandardEventMatch(playoff, ["D", "E"], { bestOf: 3, seed: 8 }).eventSeats).toEqual([
    "D",
    "E",
  ]);
});

it("corrects final Swiss standings before play and rejects duplicate or missing active entrants", () => {
  const event = dropEventPlayer(startStandardEvent(setup()), "E");
  const posted = postPowerPairedFinalRound(event, 2, ["C", "D", "A", "B"]);
  for (const ranks of [
    ["A", "B", "C"],
    ["A", "B", "C", "C"],
    ["A", "B", "C", "E"],
  ])
    expect(() => postPowerPairedFinalRound(posted, 2, ranks)).toThrow("eligible participant");
  expect(() =>
    postEventRoundPairings(posted, 2, [
      ["A", "C"],
      ["D", "B"],
    ]),
  ).toThrow("final Swiss standings");
  const corrected = postPowerPairedFinalRound(posted, 2, ["C", "A", "D", "B"]);
  expect(findEventSeat(corrected, 2, "C")).toMatchObject({ opponent: "A" });
  expect(findEventSeat(posted, 2, "C")).toMatchObject({ opponent: "D" });
});

it("the higher Swiss qualifier chooses first or last in either playoff seat at competitive and professional events", () => {
  for (const level of ["competitive", "professional"] as const) {
    const cut = recordEventCut(startStandardEvent(setup(level)), ["C", "A"], { afterSwiss: true });
    const playoff = beginNextEventRound(postInitialCutPairings(cut, [["A", "C"]], []), 2);
    for (const seats of [
      ["A", "C"],
      ["C", "A"],
    ] as const) {
      const higher = seats[0] === "C" ? "p1" : "p2";
      const lower = higher === "p1" ? "p2" : "p1";
      const config = { bestOf: 3 as const, seed: 8 };
      const g = new Match();
      g.state = createStandardEventMatch(playoff, seats, config);
      g.select();
      g.reject(lower, { type: "chooseFirstPlayer", player: lower }, "designated");
      g.begin(lower);
      expect(g.state.game?.firstPlayer).toBe(lower);
      expect(() =>
        createStandardEventMatch(playoff, seats, { ...config, designatedPlayer: lower }),
      ).toThrow("higher Swiss seed");
      expect(() =>
        createStandardEventMatch(playoff, seats, {
          ...config,
          highOplPlayoffRanks: { p1: higher === "p1" ? 5 : 1, p2: higher === "p2" ? 5 : 1 },
        }),
      ).toThrow("Swiss standings");
    }
  }
  const casual = recordEventCut(startStandardEvent(setup("casual")), ["C", "A"], {
    afterSwiss: true,
  });
  const playoff = beginNextEventRound(postInitialCutPairings(casual, [["A", "C"]], [], 2), 2);
  expect(pair(playoff, "A", "C").chooser).toBe("p1");
});

it("a tied final Swiss match draws at time while a tied playoff match must play a tiebreak game", () => {
  const final = beginNextEventRound(
    postPowerPairedFinalRound(startStandardEvent(setup()), 2, ["A", "B", "C", "D", "E"]),
    2,
  );
  const cut = recordEventCut(final, ["A", "B"]);
  const playoff = beginNextEventRound(postInitialCutPairings(cut, [["A", "B"]], [], 3), 3);
  for (const [event, mode] of [
    [final, "swiss"],
    [playoff, "elimination"],
  ] as const) {
    const match = pair(event);
    const wrong = adjudicateMatch(match, {
      type: "roundTime",
      mode: mode === "swiss" ? "elimination" : "swiss",
    });
    expect(wrong.ok).toBe(false);
    const result = adjudicateMatch(match, { type: "roundTime", mode });
    expect(result.ok).toBe(true);
    if (mode === "swiss") {
      expect(result.state.phase).toBe("finished");
      expect(result.state.winner).toBeUndefined();
    } else expect(result.state.roundEnd?.tiebreakGame).toBe(true);
  }
});

it("playoff semifinal losers are eliminated and only the two recorded winners can play the final", () => {
  const cut = recordEventCut(startStandardEvent(setup()), ["C", "D", "A", "B"]);
  const semi = postInitialCutPairings(
    cut,
    [
      ["C", "B"],
      ["D", "A"],
    ],
    [],
  );
  const first = new Match();
  first.state = pair(semi, "B", "C");
  expect(() => recordPlayoffMatchResult(semi, first.state)).toThrow("decisive result");
  first.act("p1", { type: "concedeMatch" });
  const one = recordPlayoffMatchResult(semi, first.state);
  expect(recordPlayoffMatchResult(one, first.state)).toBe(one);
  expect(() => postEventRoundPairings(one, 2, [["C", "D"]])).toThrow("every playoff table");
  expect(() => beginNextEventRound(one, 2)).toThrow("Post the playoff draw");
  const second = new Match();
  second.state = pair(one, "D", "A");
  second.act("p1", { type: "concedeMatch" });
  const both = recordPlayoffMatchResult(one, second.state);
  expect(() => postEventRoundPairings(both, 2, [["B", "A"]])).toThrow("eligible participant");
  const final = beginNextEventRound(postEventRoundPairings(both, 2, [["A", "C"]]), 2);
  const decider = new Match();
  decider.state = pair(final, "C", "A");
  decider.act("p2", { type: "concedeMatch" });
  const ended = recordPlayoffMatchResult(final, decider.state);
  expect(ended.playoffResults?.at(-1)).toEqual({ round: 2, winner: "C", loser: "A" });
  expect(() => postEventRoundPairings(ended, 3, [], ["C"])).toThrow("requires opponents");
  expect(recordPlayoffMatchResult(ended, first.state)).toBe(ended);
});

it("a playoff bye advances alongside the winner of an absence ruling in that event", () => {
  function bracket() {
    const cut = recordEventCut(startStandardEvent(setup()), ["A", "B", "C"]);
    return postInitialCutPairings(cut, [["B", "C"]], ["A"]);
  }
  const event = bracket();
  const absence = recordMatchAbsence(event, pair(event, "C", "B"), "p2", false);
  expect(() => recordPlayoffMatchResult(bracket(), absence.match)).toThrow("this event");
  const reported = recordPlayoffMatchResult(absence.event, absence.match);
  const final = beginNextEventRound(postEventRoundPairings(reported, 2, [["C", "A"]]), 2);
  expect(pair(final, "A", "C").eventSeats).toEqual(["A", "C"]);
});

it("a seeded playoff draw pairs high against low using the announced cut order", () => {
  const cut = recordEventCut(startStandardEvent(setup()), ["D", "C", "A", "B"], {
    afterSwiss: true,
  });
  const posted = postSeededCutPairings(cut, undefined, [12, 7]);
  expect(findEventSeat(posted, 2, "D")).toEqual({
    kind: "match",
    round: 2,
    opponent: "B",
    table: 12,
  });
  expect(findEventSeat(posted, 2, "A")).toMatchObject({ opponent: "C", table: 7 });
  const playoff = beginNextEventRound(posted, 2);
  expect(createStandardEventMatch(playoff, ["B", "D"], { bestOf: 3, seed: 8 }).chooser).toBe("p2");
  expect(() => pair(playoff, "A", "B")).toThrow("posted pairing");
});

it("a withdrawal before the seeded draw awards the highest remaining qualifier a bye without promoting an alternate", () => {
  const cut = recordEventCut(startStandardEvent(setup()), ["B", "D", "A", "C"]);
  const posted = postSeededCutPairings(dropEventPlayer(cut, "B"));
  expect(findEventSeat(posted, 1, "D")).toEqual({ kind: "bye", round: 1 });
  expect(findEventSeat(posted, 1, "C")).toMatchObject({ opponent: "A" });
  for (const unpaired of ["B", "E"])
    expect(() => findEventSeat(posted, 1, unpaired)).toThrow("no assignment");
  expect(() => postSeededCutPairings(posted)).toThrow("once after the cut");
  const later = dropEventPlayer(posted, "C");
  expect(findEventSeat(later, 1, "A")).toMatchObject({ opponent: "C" });
});

it("Swiss matching finds a complete draw when the first available opponent would force a rematch elsewhere", () => {
  const event = dropEventPlayer(startStandardEvent(setup()), "E");
  const records = [
    { player: "A", opponents: ["C", "E"] },
    { player: "B", opponents: ["D", "E"] },
    { player: "C", opponents: ["A", "D"] },
    { player: "D", opponents: ["B", "C"] },
  ].map((row) => ({ ...row, matchWins: 0, matchDraws: 2, matchesPlayed: 2 }));
  const posted = postSwissRoundPairings(event, 2, records, [11, 7]);
  expect(findEventSeat(posted, 2, "A")).toMatchObject({ opponent: "D", table: 11 });
  expect(findEventSeat(posted, 2, "B")).toMatchObject({ opponent: "C", table: 7 });
  expect(() =>
    postEventRoundPairings(posted, 2, [
      ["A", "B"],
      ["C", "D"],
    ]),
  ).toThrow("scorekeeper records");
  const started = beginNextEventRound(posted, 2);
  expect(pair(started, "D", "A").eventRoundMode).toBe("swiss");
  expect(() => pair(started, "A", "B")).toThrow("posted pairing");
  const exhausted = records.map((row) => ({
    ...row,
    opponents: records.filter((r) => r.player !== row.player).map((r) => r.player),
    matchesPlayed: 3,
  }));
  expect(() => postSwissRoundPairings(event, 2, exhausted)).toThrow("without repeat opponents");
});

it("Swiss pairing maximizes equal match records including draws and leaves the odd entrant a bye", () => {
  const event = startStandardEvent(setup());
  const records = ["A", "B", "C", "D", "E"].map((player, i) => ({
    player,
    matchesPlayed: 1,
    matchWins: i === 0 || i === 3 ? 1 : 0,
    matchDraws: i === 1 || i === 4 ? 1 : 0,
    opponents: [],
  }));
  const draw = postSwissRoundPairings(event, 2, records);
  expect(findEventSeat(draw, 2, "A")).toMatchObject({ opponent: "D" });
  expect(findEventSeat(draw, 2, "B")).toMatchObject({ opponent: "E" });
  expect(findEventSeat(draw, 2, "C")).toEqual({ kind: "bye", round: 2 });
  expect(() => postSwissRoundPairings(event, 2, records.slice(1))).toThrow("Missing Swiss record");
});

function limitedEntry(entrant: string, format: "sealed" | "draft") {
  const main = Array<string>(format === "draft" ? 20 : 25).fill("ogn-013-298");
  const registration = registerLimitedDeck(
    { format, bestOf: 3, cards: main },
    { domains: ["fury"], main, runes: Array<string>(12).fill("ogn-007-298"), battlefields: [] },
  );
  return { entrant, registration };
}

it("a Standard Swiss competition uses its Sealed pools for the playoff and advances the Limited winner", () => {
  const swiss = startStandardEvent(setup());
  expect(pair(swiss).format).toBe("standard");
  const cut = recordEventCut(swiss, ["C", "A"], { afterSwiss: true });
  const entries = ["C", "A"].map((id) => limitedEntry(id, "sealed"));
  const staged = registerEventLimitedStage(cut, 2, 2, entries);
  const final = beginNextEventRound(postSeededCutPairings(staged), 2);
  expect(() => pair(final, "A", "C")).toThrow("Limited registrations");
  let series = createEventLimitedSeries(final, ["A", "C"]);
  expect(series.seats.p1.current.deck.main).toHaveLength(25);
  expect(series.chooser).toBe("p2");
  for (let game = 0; game < 2; game++) {
    series = selectLimitedBattlefield(selectLimitedBattlefield(series, "p1", null), "p2", null);
    expect(() =>
      startLimitedSeriesGame(series, {
        seed: 8,
        firstPlayer: "p1",
        decidedBy: game === 0 ? "p1" : "p2",
      }),
    ).toThrow("designated");
    series = startLimitedSeriesGame(series, {
      seed: 8,
      firstPlayer: "p1",
      decidedBy: game === 0 ? "p2" : "p1",
    });
    expect(series.game?.firstPlayer).toBe("p1");
    series = finishLimitedSeriesGame(series, { type: "win", winner: "p2" });
  }
  expect(recordPlayoffMatchResult(final, series).playoffResults).toEqual([
    { round: 2, winner: "C", loser: "A" },
  ]);
});

it("a Draft stage returns to the registered Standard decks and rejects missing pools and overlapping stages", () => {
  const swiss = startStandardEvent(setup());
  const entries = swiss.entrants.map((e) => limitedEntry(e.id, "draft"));
  expect(() => registerEventLimitedStage(swiss, 2, 2, entries.slice(1))).toThrow(
    "per eligible entrant",
  );
  const staged = registerEventLimitedStage(swiss, 2, 2, entries);
  expect(() => registerEventLimitedStage(staged, 2, 3, entries)).toThrow("non-overlapping");
  const draft = beginNextEventRound(staged, 2);
  expect(createEventLimitedSeries(draft, ["A", "B"]).seats.p1.current.deck.main).toHaveLength(20);
  const constructed = beginNextEventRound(draft, 3);
  expect(() => createEventLimitedSeries(constructed, ["A", "B"])).toThrow("No Limited stage");
  expect(pair(constructed).registered).toEqual(pair(swiss).registered);
});

const finalTerms = {
  organizerApproved: true,
  agreedBy: ["A", "B"],
  droppingEntrant: "A",
  firstPrize: "Two boxes",
  secondPrize: "One box",
};
it("an approved finals agreement records the agreed winner, voluntary drop and prizes by standing", () => {
  const event = postInitialCutPairings(
    recordEventCut(startStandardEvent(setup()), ["A", "B"]),
    [["A", "B"]],
    [],
  );
  for (const seats of [
    ["A", "B"],
    ["B", "A"],
  ] as const) {
    const match = pair(event, ...seats);
    const result = recordFinalPrizeAgreement(event, match, finalTerms);
    expect(result.match).toMatchObject({
      phase: "finished",
      winner: seats[0] === "A" ? "p2" : "p1",
    });
    expect(result.event.playoffResults).toEqual([{ round: 1, winner: "B", loser: "A" }]);
    expect(result.event.entrants.find((e) => e.id === "A")?.drop).toEqual({
      round: 1,
      reason: "voluntary",
    });
    expect(result.event.finalPrizeAgreement).toEqual({
      winner: "B",
      runnerUp: "A",
      firstPrize: "Two boxes",
      secondPrize: "One box",
    });
    expect(() => recordFinalPrizeAgreement(result.event, match, finalTerms)).toThrow("final");
  }
});
it("finalists cannot settle without permission, mutual assent, an agreed drop and prize terms", () => {
  const event = postInitialCutPairings(
    recordEventCut(startStandardEvent(setup()), ["A", "B"]),
    [["A", "B"]],
    [],
  );
  const match = pair(event);
  for (const changes of [
    { organizerApproved: false },
    { agreedBy: ["A", "A"] },
    { droppingEntrant: "C" },
    { secondPrize: "" },
  ]) {
    expect(() => recordFinalPrizeAgreement(event, match, { ...finalTerms, ...changes })).toThrow(
      "approval",
    );
  }
  expect(event.playoffResults).toBeUndefined();
  expect(match.winner).toBeUndefined();
});
it("a Swiss pairing or a playoff table alongside a bye cannot agree on the tournament winner", () => {
  const swiss = startStandardEvent(setup());
  const semi = postInitialCutPairings(recordEventCut(swiss, ["C", "A", "B"]), [["A", "B"]], ["C"]);
  for (const event of [swiss, semi])
    expect(() => recordFinalPrizeAgreement(event, pair(event), finalTerms)).toThrow(
      "single-elimination final",
    );
});

it("settling a Sealed final closes the ongoing game and keeps the played game record intact", () => {
  const cut = recordEventCut(startStandardEvent(setup()), ["A", "B"], { afterSwiss: true });
  const staged = registerEventLimitedStage(
    cut,
    2,
    2,
    ["A", "B"].map((id) => limitedEntry(id, "sealed")),
  );
  const final = beginNextEventRound(postSeededCutPairings(staged), 2);
  const selected = selectLimitedBattlefield(
    selectLimitedBattlefield(createEventLimitedSeries(final, ["A", "B"]), "p1", null),
    "p2",
    null,
  );
  const playing = startLimitedSeriesGame(selected, { seed: 8, firstPlayer: "p1", decidedBy: "p1" });
  const result = recordFinalPrizeAgreement(final, playing, finalTerms);
  expect(result.match).toMatchObject({
    phase: "finished",
    winner: "p2",
    games: 0,
    wins: { p1: 0, p2: 0 },
    maySideboard: false,
  });
  expect(result.match.game).toBeUndefined();
  expect(playing.game).toBeDefined();
  expect(result.event.playoffResults).toEqual([{ round: 2, winner: "B", loser: "A" }]);
});

function prizePlayoff(
  majorStreamed: boolean,
  prizeKinds: NonNullable<StandardEvent["playoffPrizePolicy"]>["prizeKinds"] = [
    "cash",
    "storeCredit",
    "unopenedProduct",
  ],
) {
  const started = startStandardEvent(setup("competitive", { majorStreamed, prizeKinds }));
  return postSeededCutPairings(recordEventCut(started, ["A", "B", "C"]));
}
const splitTerms = {
  organizerApproved: true,
  agreedBy: ["A", "B", "C"],
  disposition: "continue",
} as const;

it("an even split needs organizer approval and every remaining player including the bye", () => {
  const event = prizePlayoff(false);
  expect(event.initialCutPairings?.byes).toEqual(["A"]);
  for (const changes of [
    { organizerApproved: false },
    { agreedBy: ["B", "C"] },
    { agreedBy: ["B", "C", "C"] },
    { agreedBy: ["B", "C", "D"] },
  ])
    expect(() => recordEvenPlayoffPrizeSplit(event, { ...splitTerms, ...changes })).toThrow(
      "every remaining",
    );
  for (const kinds of [[], ["cash", "other"]] as const)
    expect(() => recordEvenPlayoffPrizeSplit(prizePlayoff(false, kinds), splitTerms)).toThrow(
      "eligible prizes",
    );
  expect(() => recordEvenPlayoffPrizeSplit(startStandardEvent(setup()), splitTerms)).toThrow(
    "ongoing playoff",
  );
});
it("a unanimous playoff split may end participation without manufacturing a match winner", () => {
  const event = prizePlayoff(false);
  const stale = new Match();
  stale.state = pair(event, "B", "C");
  const ended = recordEvenPlayoffPrizeSplit(event, { ...splitTerms, disposition: "end" });
  expect(ended).toMatchObject({
    phase: "finished",
    evenPrizeSplit: { recipients: ["A", "B", "C"], disposition: "end" },
  });
  expect(ended.playoffResults).toBeUndefined();
  expect(() => pair(ended, "B", "C")).toThrow();
  stale.act("p2", { type: "concedeMatch" });
  expect(() => recordPlayoffMatchResult(ended, stale.state)).toThrow();
  expect(() => beginNextEventRound(ended, 2)).toThrow();
});
it("a major streamed playoff retains equal prize shares while matches determine final rankings", () => {
  const event = prizePlayoff(true);
  expect(() => recordEvenPlayoffPrizeSplit(event, { ...splitTerms, disposition: "end" })).toThrow(
    "final rankings",
  );
  const split = recordEvenPlayoffPrizeSplit(event, splitTerms);
  const semi = new Match();
  semi.state = pair(split, "B", "C");
  semi.act("p2", { type: "concedeMatch" });
  const next = postEventRoundPairings(recordPlayoffMatchResult(split, semi.state), 2, [["A", "B"]]);
  const final = beginNextEventRound(next, 2);
  const decider = new Match();
  decider.state = pair(final, "A", "B");
  expect(() => recordFinalPrizeAgreement(final, decider.state, finalTerms)).toThrow();
  decider.act("p1", { type: "concedeMatch" });
  const ended = recordPlayoffMatchResult(final, decider.state);
  expect(ended.playoffResults?.at(-1)).toEqual({ round: 2, winner: "B", loser: "A" });
  expect(ended.evenPrizeSplit?.recipients).toEqual(["A", "B", "C"]);
});
it("a split after a semifinal excludes the eliminated player and preserves the posted result", () => {
  const event = prizePlayoff(false);
  const semi = new Match();
  semi.state = pair(event, "B", "C");
  semi.act("p1", { type: "concedeMatch" });
  const scored = recordPlayoffMatchResult(event, semi.state);
  expect(() => recordEvenPlayoffPrizeSplit(scored, splitTerms)).toThrow("remaining player");
  const split = recordEvenPlayoffPrizeSplit(scored, {
    ...splitTerms,
    agreedBy: ["C", "A"],
    disposition: "end",
  });
  expect(split.evenPrizeSplit?.recipients).toEqual(["A", "C"]);
  expect(recordPlayoffMatchResult(split, semi.state)).toBe(split);
});

it("a Limited withdrawal preserves main and sideboard pool copies without awarding supplied basic runes", () => {
  const swiss = startStandardEvent(setup());
  const entries = swiss.entrants.map((e) => limitedEntry(e.id, "sealed"));
  const first = entries[0].registration;
  entries[0].registration = registerLimitedDeck(
    { ...first.pool, cards: [...first.pool.cards, "unl-220-219"] },
    first.deck,
  );
  const stage = beginNextEventRound(registerEventLimitedStage(swiss, 2, 2, entries), 2);
  const dropped = dropEventPlayer(stage, "A");
  expect(dropped.limitedWithdrawals).toEqual([
    { entrant: "A", round: 2, cards: [...first.pool.cards, "unl-220-219"], unopenedBoosters: 0 },
  ]);
  expect(dropEventPlayer(dropped, "A")).toBe(dropped);
  expect(() => createEventLimitedSeries(dropped, ["A", "B"])).toThrow("eligible entrant");
  expect(createEventLimitedSeries(dropped, ["B", "C"]).phase).toBe("select");
});
it("a withdrawal during construction records verified cards and unopened boosters without revealing pack contents", () => {
  const event = startStandardEvent(setup());
  let table = createSealedTable(
    Array.from({ length: 6 }, () => ["ogn-013-298"]),
    Array.from({ length: 6 }, () => ["unl-220-219"]),
    "competitive",
  );
  table = openSealedBooster(openSealedBooster(table, "p1"), "p1");
  const product = sealedOpeningPossessions(table, "p1");
  const dropped = dropEventPlayer(event, "B", product);
  const cards = product.cards;
  cards.length = 0;
  expect(sealedOpeningPossessions(table, "p2")).toEqual({ cards: [], unopenedBoosters: 6 });
  for (let i = 2; i < 6; i++) table = openSealedBooster(table, "p1");
  const exchanged = confirmSealedObservation(table, "p2");
  const receiver = dropEventPlayer(event, "C", sealedOpeningPossessions(exchanged, "p2"));
  expect(receiver.limitedWithdrawals).toEqual([
    { entrant: "C", round: 1, cards: Array(6).fill("ogn-013-298"), unopenedBoosters: 6 },
  ]);
  expect(dropped.limitedWithdrawals).toEqual([
    { entrant: "B", round: 1, cards: ["ogn-013-298", "ogn-013-298"], unopenedBoosters: 4 },
  ]);
  expect(event.limitedWithdrawals).toBeUndefined();
  for (const unopenedBoosters of [-1, 1.5])
    expect(() => dropEventPlayer(event, "B", { cards, unopenedBoosters })).toThrow("whole number");
});
it("a pre-event withdrawal retains issued sealed product and excludes the player from participation", () => {
  const before = dropEventPlayer(setup(), "A", { cards: [], unopenedBoosters: 6 });
  const started = startStandardEvent(before);
  expect(started.entrants.map((e) => e.id)).not.toContain("A");
  expect(started.limitedWithdrawals).toEqual([
    { entrant: "A", round: 1, cards: [], unopenedBoosters: 6 },
  ]);
});

function completedQuarterfinals() {
  const seeds = ["H", "G", "F", "E", "D", "C", "B", "A"];
  let event = createStandardEvent(seeds, "competitive");
  for (const player of seeds) event = selectStandardEventDeck(event, player, deck(), true);
  event = postSeededCutPairings(recordEventCut(startStandardEvent(event), seeds));
  for (const [high, low] of event.initialCutPairings!.tables) {
    const m = new Match();
    m.state = pair(event, low, high);
    m.act("p1", { type: "concedeMatch" });
    event = recordPlayoffMatchResult(event, m.state);
  }
  return event;
}
it("a quarterfinal winner dropping before semifinal pairings gives the highest remaining seed the bye", () => {
  const quarter = completedQuarterfinals();
  const cut = dropEventPlayer(quarter, "H");
  expect(() => postEventRoundPairings(cut, 2, [["G", "E"]], ["F"])).toThrow("highest-ranked");
  expect(() => postEventRoundPairings(cut, 2, [["F", "A"]], ["G"])).toThrow("eligible participant");
  expect(() => postEventRoundPairings(cut, 2, [], ["G", "F", "E"])).toThrow("highest-ranked");
  const semi = beginNextEventRound(postEventRoundPairings(cut, 2, [["F", "E"]], ["G"]), 2);
  expect(findEventSeat(semi, 2, "G").kind).toBe("bye");
  const played = new Match();
  played.state = pair(semi, "E", "F");
  played.act("p1", { type: "concedeMatch" });
  const final = beginNextEventRound(
    postEventRoundPairings(recordPlayoffMatchResult(semi, played.state), 3, [["G", "F"]]),
    3,
  );
  expect(pair(final, "F", "G").eventSeats).toEqual(["F", "G"]);
});
it("a finalist who drops before pairings leaves a sole bye while a drop after posting preserves the match", () => {
  const semi = beginNextEventRound(
    postEventRoundPairings(completedQuarterfinals(), 2, [
      ["H", "E"],
      ["G", "F"],
    ]),
    2,
  );
  let scored = semi;
  for (const [a, b] of [
    ["H", "E"],
    ["G", "F"],
  ]) {
    const m = new Match();
    m.state = pair(scored, a, b);
    m.act("p2", { type: "concedeMatch" });
    scored = recordPlayoffMatchResult(scored, m.state);
  }
  const early = dropEventPlayer(scored, "H");
  const bye = beginNextEventRound(postEventRoundPairings(early, 3, [], ["G"]), 3);
  expect(findEventSeat(bye, 3, "G").kind).toBe("bye");
  expect(() => postEventRoundPairings(bye, 4, [], ["G"])).toThrow("requires opponents");
  const late = dropEventPlayer(postEventRoundPairings(scored, 3, [["H", "G"]]), "H");
  expect(() => postEventRoundPairings(late, 3, [], ["G"])).toThrow("posted playoff pairing");
  const final = beginNextEventRound(late, 3);
  const absent = recordMatchAbsence(final, pair(final, "H", "G"), "p1", false);
  expect(recordPlayoffMatchResult(absent.event, absent.match).playoffResults?.at(-1)).toEqual({
    round: 3,
    winner: "G",
    loser: "H",
  });
});

it("a Limited no-show loses the match and retains the registered pool, with a timely report preserving entry", () => {
  const started = startStandardEvent(setup());
  const stage = beginNextEventRound(
    registerEventLimitedStage(
      started,
      2,
      2,
      started.entrants.map((e) => limitedEntry(e.id, "draft")),
    ),
    2,
  );
  const series = createEventLimitedSeries(stage, ["B", "A"]);
  for (const reported of [false, true]) {
    const result = recordMatchAbsence(stage, series, "p2", reported);
    expect(result.match).toMatchObject({
      phase: "finished",
      winner: "p1",
      matchConclusion: "absence",
      games: 0,
      wins: { p1: 0, p2: 0 },
    });
    if (reported) expect(result.event).toBe(stage);
    else {
      expect(result.event.limitedWithdrawals?.[0].cards).toEqual(
        series.seats.p2.current.pool.cards,
      );
      expect(() => createEventLimitedSeries(result.event, ["A", "C"])).toThrow("eligible");
      expect(
        createEventLimitedSeries(reportEventAbsence(result.event, "A"), ["A", "C"]).phase,
      ).toBe("select");
    }
    expect(() => recordMatchAbsence(result.event, result.match, "p2", reported)).toThrow(
      "before the match",
    );
  }
});
