import { expect, it } from "vitest";
import {
  adjudicateMatch,
  createMatch,
  createStandardEvent,
  createStandardEventMatch,
  inspectMatchCoverage,
  projectMatch,
  selectStandardEventDeck,
  startStandardEvent,
} from "./index.ts";
import { Match, config, deck } from "./match-test-helpers.ts";

it("lets a Professional head judge independently consult video during a player's judge call without deciding it", () => {
  const m = new Match();
  m.state = createMatch({ ...config(), level: "professional" });
  m.start();
  m.act("p2", { type: "callJudge" });
  const before = structuredClone(m.state);
  const review = adjudicateMatch(m.state, {
    type: "consultVideo",
    authority: "headJudge",
    requestedBy: "judge",
  });
  if (!review.ok) throw Error(review.error);
  expect(m.state).toEqual(before);
  expect(review.state.videoConsultations).toEqual([{ gameNumber: 1, callId: 1 }]);
  expect(review.state.judgeCall).toEqual(before.judgeCall);
  expect(review.state.game).toEqual(before.game);
  const resolved = adjudicateMatch(review.state, {
    type: "resolveJudgeCall",
    authority: "headJudge",
    callId: 1,
    durationMs: 70000,
  });
  if (!resolved.ok) throw Error(resolved.error);
  m.state = resolved.state;
  expect(projectMatch(m.state, "p2").timeExtensionMs).toBe(70000);
  m.act("p1", { type: "gameAction", action: { type: "mulligan", cards: [] } });
});

it("declines player-requested video and restricts discretionary consultation to the Professional head judge", () => {
  for (const level of ["professional", "competitive", "casual"] as const) {
    const state = createMatch({ ...config(), level });
    for (const authority of ["headJudge", "floorJudge", "appealsJudge"] as const) {
      for (const requestedBy of ["p1", "p2", "judge"] as const) {
        const result = adjudicateMatch(state, { type: "consultVideo", authority, requestedBy });
        if (level === "professional" && authority === "headJudge" && requestedBy === "judge") {
          expect(result.ok).toBe(true);
          expect(result.state.videoConsultations).toEqual([{ gameNumber: 1 }]);
        } else {
          expect(result.ok).toBe(false);
          expect(result.state).toEqual(state);
        }
      }
    }
  }
});

it("enforces player appearance for the designated pairing and checks on-camera conduct for both seats", () => {
  let event = createStandardEvent(["A", "B"], "competitive");
  for (const id of ["A", "B"]) event = selectStandardEventDeck(event, id, deck(), true);
  event = startStandardEvent(event);
  const options = { seed: 4, bestOf: 3 as const, designatedPlayer: "p1" as const };
  const on = createStandardEventMatch(event, ["A", "B"], {
    ...options,
    coverage: { playerAppearanceRequired: true },
  });
  const off = createStandardEventMatch(event, ["B", "A"], options);
  for (const p of ["p1", "p2"] as const) {
    expect(projectMatch(on, p).coverage?.playerAppearanceRequired).toBe(true);
    const observation = { participant: p, onCamera: false, respectful: true };
    expect(inspectMatchCoverage(on, observation)).toEqual(["appearanceRequired"]);
    expect(inspectMatchCoverage(off, observation)).toEqual([]);
    expect(inspectMatchCoverage(on, { ...observation, onCamera: true, respectful: false })).toEqual(
      ["onCameraConduct"],
    );
  }
});

it("permits noninterfering spectator capture and distinguishes interference from on-camera conduct", () => {
  const state = createMatch(config());
  const observer = {
    participant: "spectator" as const,
    onCamera: false,
    respectful: true,
    recording: true,
    interferingWithMatch: false,
  };
  expect(inspectMatchCoverage(state, observer)).toEqual([]);
  expect(inspectMatchCoverage(state, { ...observer, interferingWithMatch: true })).toEqual([
    "recordingInterference",
  ]);
  expect(
    inspectMatchCoverage(state, {
      ...observer,
      onCamera: true,
      respectful: false,
      recording: false,
    }),
  ).toEqual(["onCameraConduct"]);
});

it("preserves a player's video request through an appeal while allowing the judges to rule without footage", () => {
  const m = new Match();
  m.state = createMatch({ ...config(), level: "professional" });
  m.act("p2", { type: "callJudge", requestVideo: true });
  for (const authority of ["floorJudge", "headJudge"] as const) {
    const denied = adjudicateMatch(m.state, {
      type: "consultVideo",
      requestedBy: "judge",
      authority: "headJudge",
    });
    expect(denied).toMatchObject({ ok: false, state: m.state });
    const resolved = adjudicateMatch(m.state, {
      type: "resolveJudgeCall",
      callId: m.state.judgeCall!.id,
      authority,
      durationMs: 30000,
    });
    if (!resolved.ok) throw Error(resolved.error);
    m.state = resolved.state;
    if (authority === "floorJudge") m.act("p2", { type: "appealRuling", rulingId: 1 });
  }
  expect(m.state.videoConsultations).toBeUndefined();
  expect(m.state.judgeRulings?.map((r) => r.videoRequestedBy)).toEqual(["p2", "p2"]);
  m.act("p1", { type: "callJudge" });
  const floor = adjudicateMatch(m.state, {
    type: "resolveJudgeCall",
    callId: 3,
    authority: "floorJudge",
    durationMs: 0,
  });
  if (!floor.ok) throw Error(floor.error);
  m.state = floor.state;
  m.act("p2", { type: "appealRuling", rulingId: 3, requestVideo: true });
  expect(
    adjudicateMatch(m.state, { type: "consultVideo", authority: "headJudge", requestedBy: "judge" })
      .ok,
  ).toBe(false);
});
