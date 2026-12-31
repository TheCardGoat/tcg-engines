import { expect, it } from "vitest";
import {
  adjudicateMatch,
  createMatch,
  createStandardEvent,
  selectStandardEventDeck,
  startStandardEvent,
  createStandardEventMatch,
  projectMatch,
  inspectTournamentNoteSheet,
  mayUseTournamentDevice,
} from "./index.ts";
import { Match, config, deck } from "./match-test-helpers.ts";
const paper = { type: "writeMatchNote", medium: "paper", text: "saving Smite" } as const;
it("both seats and the judge see blank opening sheets, then only the writer and judge see written entries", () => {
  const g = new Match();
  for (const p of ["p1", "p2"] as const) {
    expect(projectMatch(g.state, p)).toMatchObject({
      noteSheet: { entries: [] },
      opponentNoteSheet: [],
    });
    expect(inspectTournamentNoteSheet(g.state, p).entries).toEqual([]);
  }
  g.act("p2", paper);
  expect(JSON.stringify(projectMatch(g.state, "p1"))).not.toContain(paper.text);
  expect(projectMatch(g.state, "p1").opponentNoteSheet).toBeUndefined();
  const sheet = inspectTournamentNoteSheet(g.state, "p2");
  sheet.entries.pop();
  expect(projectMatch(g.state, "p2").noteSheet?.entries).toEqual([paper.text]);
});
it("same-match notes survive games while outside notes disappear when opening hands are drawn", () => {
  const g = new Match();
  g.state = createMatch({
    ...config(),
    outsideNotes: { p1: ["sideboard plan"], p2: ["opponent plan"] },
  });
  expect(projectMatch(g.state, "p1").outsideNotes).toBeUndefined();
  g.select();
  expect(projectMatch(g.state, "p1").outsideNotes).toEqual(["sideboard plan"]);
  g.begin();
  g.act("p1", paper);
  expect(projectMatch(g.state, "p1").outsideNotes).toBeUndefined();
  expect(projectMatch(g.state, "p1").noteSheet?.entries).toEqual([paper.text]);
  g.win("p2");
  expect(projectMatch(g.state, "p1").outsideNotes).toEqual(["sideboard plan"]);
  g.state = JSON.parse(JSON.stringify(g.state));
  g.start();
  expect(projectMatch(g.state, "p1").noteSheet?.entries).toEqual([paper.text]);
  expect(projectMatch(g.state, "p1").outsideNotes).toBeUndefined();
  expect(projectMatch(new Match().state, "p1").noteSheet?.entries).toEqual([]);
});
it("only the requested player can explain their sheet to a judge and the explanation stays private", () => {
  const g = new Match();
  g.act("p2", paper);
  const explain = { type: "explainMatchNotes", text: "my planned response" } as const;
  g.reject("p2", explain, "No judge");
  const r = adjudicateMatch(g.state, { type: "requestNoteExplanation", player: "p2" });
  expect(r.ok).toBe(true);
  g.state = r.state;
  expect(projectMatch(g.state, "p2").noteSheet?.inquiry).toEqual({});
  g.reject("p1", explain, "No judge");
  g.act("p2", explain);
  g.reject("p2", explain, "No judge");
  expect(inspectTournamentNoteSheet(g.state, "p2").inquiry).toEqual({ explanation: explain.text });
  expect(JSON.stringify(projectMatch(g.state, "p1"))).not.toContain(explain.text);
});
it("electronic match sheets follow the event level and the head judge's specific device ruling", () => {
  const electronic = { ...paper, medium: "electronic" } as const;
  for (const level of ["casual", "competitive", "professional"] as const) {
    const g = new Match();
    g.state = createMatch({ ...config(), level });
    if (level === "casual") g.act("p1", electronic);
    else g.reject("p1", electronic, "Electronic notes");
    g.state = createMatch({ ...config(), level, deviceRulings: { noteSheet: level !== "casual" } });
    if (level === "casual") g.reject("p1", electronic, "Electronic notes");
    else g.act("p1", electronic);
    g.act("p2", paper);
  }
});
it("general device permission between matches respects narrower match, draft and deckbuilding restrictions", () => {
  expect(mayUseTournamentDevice("betweenMatches", "competitive", "other")).toBe(true);
  expect(mayUseTournamentDevice("betweenMatches", "competitive", "other", { other: false })).toBe(
    false,
  );
  expect(mayUseTournamentDevice("match", "casual", "score")).toBe(true);
  expect(mayUseTournamentDevice("match", "casual", "other")).toBe(false);
  expect(mayUseTournamentDevice("match", "competitive", "other", { other: true })).toBe(true);
  for (const activity of ["limitedDeckbuilding", "draft"] as const)
    for (const use of ["strategy", "noteSheet"] as const) {
      expect(mayUseTournamentDevice(activity, "professional", use, { [use]: true })).toBe(false);
      expect(mayUseTournamentDevice(activity, "casual", use)).toBe(false);
      expect(mayUseTournamentDevice(activity, "casual", use, { [use]: true })).toBe(true);
    }
});

it("a casual event carries device policy into the pairing and a judge can withdraw a restriction mid-match", () => {
  let event = createStandardEvent(["A", "B"], "casual");
  for (const seat of ["A", "B"]) event = selectStandardEventDeck(event, seat, deck());
  const g = new Match();
  g.state = createStandardEventMatch(startStandardEvent(event), ["A", "B"], { bestOf: 3, seed: 7 });
  const electronic = { ...paper, medium: "electronic" } as const;
  g.act("p1", electronic);
  for (const allowed of [false, null] as const) {
    const r = adjudicateMatch(g.state, { type: "setDeviceRuling", use: "noteSheet", allowed });
    expect(r.ok).toBe(true);
    g.state = r.state;
    if (allowed === false) g.reject("p2", electronic, "Electronic notes");
    else g.act("p2", electronic);
  }
  expect(projectMatch(g.state, "p2").noteSheet?.entries).toEqual([paper.text]);
});
