import { expect, it } from "vitest";
import {
  createSeparateTeamRound,
  recordSeparateMatchInformation,
  reportTeammateMatchIssue,
  communicateAcrossMatches,
  showHandAcrossMatches,
  projectSeparateTeamRound,
  playSeparateTeamMatch,
  createStandardEvent,
  startStandardEvent,
  selectStandardEventDeck,
  adjudicateSeparateTeamMatch,
  adjudicateSeparateTeamConduct,
} from "./index.ts";
import { deck } from "./match-test-helpers.ts";
function setupEvent(allowed = true, level: "casual" | "competitive" | "professional" = "casual") {
  const teams = [
    ["A", "B", "C"],
    ["X", "Y", "Z"],
  ];
  let event = createStandardEvent(teams.flat(), level);
  for (const player of teams.flat()) event = selectStandardEventDeck(event, player, deck(), true);
  const pairs = [
    ["A", "X"],
    ["B", "Y"],
  ] as const;
  event = startStandardEvent(event);
  const round = createSeparateTeamRound(
    event,
    teams,
    pairs.map((seats, i) => ({
      seats,
      config: { bestOf: 3, seed: i + 11, designatedPlayer: "p1" },
    })),
    allowed,
  );
  return { event, round };
}
function setup(allowed = true) {
  return setupEvent(allowed).round;
}
it("separate matches permit teammate communication during preparation and play unless the format prohibits it", () => {
  let round = setup();
  round = communicateAcrossMatches(round, "A", "B", "ready");
  for (const player of ["B", "Y"])
    round = playSeparateTeamMatch(round, player, {
      type: "selectBattlefield",
      cardId: deck().battlefields[0],
    });
  round = playSeparateTeamMatch(round, "B", { type: "chooseFirstPlayer", player: "p1" });
  for (const player of ["B", "Y"])
    round = playSeparateTeamMatch(round, player, { type: "confirmPreparation" });
  round = communicateAcrossMatches(round, "B", "A", "started");
  expect(projectSeparateTeamRound(round, "A").match?.phase).toBe("selectBattlefields");
  expect(projectSeparateTeamRound(round, "B").match?.game?.phase).toBe("mulligan");
  expect(projectSeparateTeamRound(round, "A").messages.map((m) => m.text)).toEqual([
    "ready",
    "started",
  ]);
  for (const viewer of ["C", "X", "Y", "Z"])
    expect(projectSeparateTeamRound(round, viewer).messages).toEqual([]);
  expect(() => communicateAcrossMatches(round, "A", "Y", "hello")).toThrow("unavailable");
  expect(() => communicateAcrossMatches(setup(false), "A", "B", "ready")).toThrow("unavailable");
});
it("public and derived information leave contact open while private and secret knowledge restrict only the affected match", () => {
  for (const privacy of ["private", "secret"] as const) {
    let round = setup();
    for (const publicKind of ["public", "derived"] as const)
      round = recordSeparateMatchInformation(round, "A", "Y", publicKind);
    expect(projectSeparateTeamRound(round, "A").availableTeammates).toEqual(["B", "C"]);
    round = recordSeparateMatchInformation(round, "A", "Y", privacy);
    expect(recordSeparateMatchInformation(round, "A", "B", privacy)).toBe(round);
    for (const [from, to] of [
      ["A", "B"],
      ["B", "A"],
    ])
      expect(() => communicateAcrossMatches(round, from, to, "unrelated")).toThrow("unavailable");
    round = communicateAcrossMatches(round, "C", "B", "good luck");
    round = communicateAcrossMatches(round, "A", "C", "ready");
    expect(projectSeparateTeamRound(round, "B").availableTeammates).toEqual(["C"]);
    expect(projectSeparateTeamRound(round, "X").availableTeammates).toContain("Y");
  }
});
it("a knowledge restriction outlasts the observer's match and a game loss but ends with the teammate's match", () => {
  let round = recordSeparateMatchInformation(setup(), "A", "B", "secret");
  round = playSeparateTeamMatch(round, "A", { type: "concedeMatch" });
  round = adjudicateSeparateTeamMatch(round, "B", { type: "gameLoss", loser: "p2" });
  round = JSON.parse(JSON.stringify(round));
  expect(projectSeparateTeamRound(round, "B").match?.wins.p1).toBe(1);
  expect(() => communicateAcrossMatches(round, "A", "B", "hello")).toThrow("unavailable");
  round = adjudicateSeparateTeamMatch(round, "B", { type: "gameLoss", loser: "p2" });
  expect(projectSeparateTeamRound(round, "B").match?.phase).toBe("finished");
  round = communicateAcrossMatches(round, "A", "B", "finished");
  expect(projectSeparateTeamRound(round, "B").messages).toHaveLength(1);
});

it("seeing a teammate's real opening hand exposes it only to the chosen observer and immediately closes that channel", () => {
  let round = setup();
  for (const player of ["B", "Y"])
    round = playSeparateTeamMatch(round, player, {
      type: "selectBattlefield",
      cardId: deck().battlefields[0],
    });
  round = playSeparateTeamMatch(round, "B", { type: "chooseFirstPlayer", player: "p1" });
  for (const player of ["B", "Y"])
    round = playSeparateTeamMatch(round, player, { type: "confirmPreparation" });
  const expected = projectSeparateTeamRound(round, "B").match!.game!.players.p1.hand!.map(
    (c) => c.cardId,
  );
  const shared = showHandAcrossMatches(round, "B", "A");
  expect(projectSeparateTeamRound(shared, "A").messages[0].shownHand).toEqual(expected);
  projectSeparateTeamRound(shared, "A").messages[0].shownHand!.pop();
  expect(projectSeparateTeamRound(shared, "B").messages[0].shownHand).toEqual(expected);
  for (const other of ["C", "X", "Y", "Z"])
    expect(projectSeparateTeamRound(shared, other).messages).toEqual([]);
  expect(projectSeparateTeamRound(round, "A").messages).toHaveLength(0);
  expect(() => communicateAcrossMatches(shared, "A", "B", "acknowledged")).toThrow("unavailable");
  expect(projectSeparateTeamRound(shared, "A").availableTeammates).toEqual(["C"]);
});

it("a judge assesses the pace of teammate discussion and repeat slow play costs only the responsible player's game", () => {
  let { event, round } = setupEvent();
  round = communicateAcrossMatches(round, "Y", "X", "Can we discuss the next play?");
  const report = { id: "discussion", authority: "floorJudge" as const };
  const timely = adjudicateSeparateTeamConduct(event, round, "Y", {
    ...report,
    finding: "timelyTeamDiscussion",
  });
  expect(timely.incident).toBeUndefined();
  expect(timely.event).toBe(event);
  expect(timely.round).toBe(round);
  const other = round.tables[0].match;
  for (const id of ["slow-1", "slow-2", "slow-3"]) {
    const ruling = adjudicateSeparateTeamConduct(event, round, "Y", {
      ...report,
      id,
      finding: "slowTeamDiscussion",
    });
    expect(ruling.incident).toMatchObject({
      entrant: "Y",
      category: "slowPlay",
      penalty: id === "slow-3" ? "gameLoss" : "warning",
    });
    ({ event, round } = ruling);
  }
  expect(round.tables[0].match).toBe(other);
  expect(projectSeparateTeamRound(round, "Y").match?.wins).toEqual({ p1: 1, p2: 0 });
  round = communicateAcrossMatches(round, "Y", "X", "Ready.");
  for (const player of ["A", "Y"])
    round = playSeparateTeamMatch(round, player, {
      type: "selectBattlefield",
      cardId: deck().battlefields[0],
    });
  expect(projectSeparateTeamRound(round, "Y").messages).toHaveLength(2);
  expect(projectSeparateTeamRound(round, "B").messages).toEqual([]);
});

it("disrespect toward an attendee is a conduct finding and intentional stalling requires a head judge", () => {
  const { event, round } = setupEvent();
  const report = {
    id: "disrespect",
    authority: "floorJudge" as const,
    finding: "disrespectedAttendee" as const,
  };
  const first = adjudicateSeparateTeamConduct(event, round, "A", report);
  expect(first.incident).toMatchObject({
    entrant: "A",
    finding: "disrespectedAttendee",
    category: "unsportingMinor",
    penalty: "warning",
  });
  const repeat = adjudicateSeparateTeamConduct(first.event, first.round, "A", {
    ...report,
    id: "repeat",
  });
  expect(repeat.round.tables[0].match.wins.p2).toBe(1);
  const stall = { id: "stall", finding: "intentionalStalling" as const };
  expect(() =>
    adjudicateSeparateTeamConduct(repeat.event, repeat.round, "Y", {
      ...stall,
      authority: "floorJudge",
    }),
  ).toThrow("head judge");
  const dq = adjudicateSeparateTeamConduct(repeat.event, repeat.round, "Y", {
    ...stall,
    authority: "headJudge",
  });
  expect(dq.incident).toMatchObject({
    entrant: "Y",
    category: "cheating",
    penalty: "disqualification",
  });
  expect(dq.round.tables[1].match.winner).toBe("p1");
  expect(dq.round.tables[0].match).toBe(repeat.round.tables[0].match);
  expect(dq.event.entrants.some((e) => e.id === "Y")).toBe(false);
  expect(() => communicateAcrossMatches(dq.round, "Y", "X", "continue")).toThrow("unavailable");
  expect(() => communicateAcrossMatches(dq.round, "X", "Y", "continue")).toThrow("unavailable");
  expect(projectSeparateTeamRound(dq.round, "X").availableTeammates).toEqual(["Z"]);
});

it("a head judge can disqualify a teammate after their table finishes while the other match continues", () => {
  const { event, round } = setupEvent();
  const finished = playSeparateTeamMatch(round, "B", { type: "concedeMatch" });
  const connected = communicateAcrossMatches(finished, "B", "A", "Good luck");
  const ruling = adjudicateSeparateTeamConduct(event, connected, "B", {
    id: "post-match",
    authority: "headJudge",
    finding: "disrespectedAttendee",
    escalateTo: "disqualification",
  });
  expect(ruling.round.tables[1].match).toBe(finished.tables[1].match);
  expect(ruling.round.tables[0].match).toBe(round.tables[0].match);
  expect(ruling.event.entrants.some((e) => e.id === "B")).toBe(false);
  expect(projectSeparateTeamRound(ruling.round, "A").availableTeammates).toEqual(["C"]);
});

it("a teammate who knows a private card can report a violation to the judge while direct contact stays closed", () => {
  const initial = setupEvent(false, "professional").round;
  const round = recordSeparateMatchInformation(initial, "A", "B", "private");
  expect(() => communicateAcrossMatches(round, "A", "B", "Check your hand")).toThrow("unavailable");
  expect(() => reportTeammateMatchIssue(round, "A", "B", "extra card", true)).toThrow(
    "Professional OPL",
  );
  const reported = reportTeammateMatchIssue(round, "A", "B", "extra card");
  expect(reported.tables[1].match.spectatorAlerts).toEqual([
    { reporter: "A", issue: "extra card", requestedPause: false, gameNumber: 1 },
  ]);
  expect(reported.tables[0]).toBe(round.tables[0]);
  for (const viewer of ["A", "B", "X", "Y"]) {
    const view = projectSeparateTeamRound(reported, viewer);
    expect(view.messages).toEqual([]);
    expect(view.match).not.toHaveProperty("spectatorAlerts");
    expect(view.match?.spectatorPauseRequested).toBeUndefined();
  }
  const resumed = playSeparateTeamMatch(reported, "B", {
    type: "selectBattlefield",
    cardId: deck().battlefields[0],
  });
  expect(resumed.tables[1].match.selected.p1).toBe(deck().battlefields[0]);
  expect(() => communicateAcrossMatches(resumed, "B", "A", "Thanks")).toThrow("unavailable");
});

it("a player whose own table has finished may ask a teammate's table to pause for a judge at Competitive OPL", () => {
  const started = setupEvent(true, "competitive").round;
  const finished = playSeparateTeamMatch(started, "A", { type: "concedeMatch" });
  expect(() => reportTeammateMatchIssue(finished, "A", "X", "issue")).toThrow("another table");
  const reported = reportTeammateMatchIssue(finished, "A", "B", "incorrect score", true);
  expect(projectSeparateTeamRound(reported, "Y").match?.spectatorPauseRequested).toBe(true);
  expect(reported.tables[0].match).toBe(finished.tables[0].match);
  const paused = playSeparateTeamMatch(reported, "Y", { type: "callJudge" });
  expect(paused.tables[1].match.judgeCall?.caller).toBe("p2");
  expect(() =>
    playSeparateTeamMatch(paused, "B", {
      type: "selectBattlefield",
      cardId: deck().battlefields[0],
    }),
  ).toThrow("paused");
});

it("a head judge’s finding of intentionally ignoring a teammate’s error disqualifies only the observer", () => {
  const { event, round } = setupEvent(false, "professional");
  const informed = recordSeparateMatchInformation(round, "A", "B", "private");
  expect(informed.disqualified).toBeUndefined();
  const finding = {
    id: "omission",
    finding: "intentionallyIgnoredTeammateError",
    teammate: "B",
  } as const;
  expect(() =>
    adjudicateSeparateTeamConduct(event, informed, "A", { ...finding, authority: "floorJudge" }),
  ).toThrow("head judge");
  const result = adjudicateSeparateTeamConduct(event, informed, "A", {
    ...finding,
    authority: "headJudge",
  });
  expect(result.incident).toMatchObject({
    entrant: "A",
    teammate: "B",
    category: "cheating",
    penalty: "disqualification",
    investigation: "opened",
  });
  expect(result.round.tables[0].match).toMatchObject({
    phase: "finished",
    winner: "p2",
    matchConclusion: "disqualification",
  });
  expect(result.round.tables[1]).toBe(informed.tables[1]);
  expect(result.event.entrants.map((e) => e.id)).toContain("B");
  expect(result.round.disqualified).toEqual(["A"]);
});
it("a teammate-error finding requires an actual teammate at another table", () => {
  const { event, round } = setupEvent();
  for (const teammate of ["A", "X", "Y", "C"]) {
    expect(() =>
      adjudicateSeparateTeamConduct(event, round, "A", {
        id: "omission",
        authority: "headJudge",
        finding: "intentionallyIgnoredTeammateError",
        teammate,
      }),
    ).toThrow();
  }
  expect(event.conductIncidents).toBeUndefined();
  expect(round.tables.map((t) => t.match.phase)).toEqual([
    "selectBattlefields",
    "selectBattlefields",
  ]);
});
