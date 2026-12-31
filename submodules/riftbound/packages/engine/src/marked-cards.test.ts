import { expect, it } from "vitest";
import {
  requireEventSleeveCorrection,
  confirmEventSleeveCorrection,
  createStandardEvent,
  selectStandardEventDeck,
  startStandardEvent,
  createStandardEventMatch,
  inspectMatchCard,
  confirmMatchCardCorrection,
  projectMatch,
} from "./index.ts";
import { deck, Match } from "./match-test-helpers.ts";
const clean = { sleeved: true, inspectedInSleeve: true, identifiableWithoutSeeingFace: false };
const report = {
  id: "scratch",
  section: "main" as const,
  slot: 0,
  observation: { ...clean, identifiableWithoutSeeingFace: true },
};
const config = { seed: 11, bestOf: 3 as const, designatedPlayer: "p1" as const };
function setup() {
  let event = createStandardEvent(["A", "B", "C", "D"], "competitive");
  for (const entrant of ["A", "B", "C", "D"])
    event = selectStandardEventDeck(event, entrant, deck(), true);
  event = startStandardEvent(event);
  const m = new Match();
  m.state = createStandardEventMatch(event, ["A", "B"], config);
  m.start();
  return { event, m };
}
it("examines sleeved cards in their sleeves and warns only when the face-down card is identifiable", () => {
  const { event, m } = setup();
  expect(() =>
    inspectMatchCard(event, m.state, "p1", {
      ...report,
      observation: { ...report.observation, inspectedInSleeve: false },
    }),
  ).toThrow("current sleeves");
  const hidden = inspectMatchCard(event, m.state, "p1", { ...report, observation: clean });
  expect(hidden.incident.penalty).toBe("none");
  const visible = inspectMatchCard(hidden.event, m.state, "p2", {
    ...report,
    id: "bend",
    observation: { sleeved: false, inspectedInSleeve: false, identifiableWithoutSeeingFace: true },
  });
  expect(visible.incident).toMatchObject({
    entrant: "B",
    category: "markedCards",
    penalty: "warning",
  });
  expect(visible.match.game).toEqual(m.state.game);
});

it("pauses both players for an immediate sleeve replacement and resumes the same game after inspection", () => {
  const { event, m } = setup();
  const ruling = inspectMatchCard(event, m.state, "p1", {
    ...report,
    instruction: { remedy: "replaceSleeve", deadline: "immediate" },
  });
  m.state = ruling.match;
  for (const p of ["p1", "p2"] as const) {
    expect(projectMatch(m.state, p)).toMatchObject({ awaitingPhysicalCardCorrection: true });
    m.reject(
      p,
      { type: "gameAction", action: { type: "mulligan", cards: [] } },
      "physical card correction",
    );
  }
  expect(() =>
    confirmMatchCardCorrection(ruling.event, m.state, report.id, {
      remedy: "replaceSleeve",
      observation: report.observation,
    }),
  ).toThrow("unmarked");
  const fixed = confirmMatchCardCorrection(ruling.event, m.state, report.id, {
    remedy: "replaceSleeve",
    observation: clean,
  });
  expect(fixed.match.game).toEqual(m.state.game);
  m.state = fixed.match;
  m.act("p1", { type: "gameAction", action: { type: "mulligan", cards: [] } });
});

it("allows a deferred marked-card replacement through the current match and enforces it at the entrant's next pairing", () => {
  const { event, m } = setup();
  const ruling = inspectMatchCard(event, m.state, "p2", {
    ...report,
    instruction: { remedy: "replaceCard", deadline: "beforeNextRound" },
  });
  m.state = ruling.match;
  m.act("p1", { type: "gameAction", action: { type: "mulligan", cards: [] } });
  m.act("p2", { type: "concedeMatch" });
  expect(() => createStandardEventMatch(ruling.event, ["C", "B"], config)).toThrow(
    "before the next pairing",
  );
  expect(createStandardEventMatch(ruling.event, ["A", "D"], config).eventSeats).toEqual(["A", "D"]);
  const fixed = confirmMatchCardCorrection(ruling.event, m.state, report.id, {
    remedy: "replaceCard",
    observation: clean,
  });
  expect(createStandardEventMatch(fixed.event, ["C", "B"], config).eventSeats).toEqual(["C", "B"]);
});

it("lets a judge require sleeve removal without a marked-card finding and verifies the sleeves were removed", () => {
  const { event, m } = setup();
  const ruling = inspectMatchCard(event, m.state, "p1", {
    ...report,
    observation: clean,
    instruction: { remedy: "removeSleeves", deadline: "immediate" },
  });
  expect(ruling.incident.penalty).toBe("none");
  expect(() =>
    confirmMatchCardCorrection(ruling.event, ruling.match, report.id, {
      remedy: "removeSleeves",
      observation: clean,
    }),
  ).toThrow("instruction");
  const fixed = confirmMatchCardCorrection(ruling.event, ruling.match, report.id, {
    remedy: "removeSleeves",
    observation: { ...clean, sleeved: false, inspectedInSleeve: false },
  });
  expect(fixed.event.cardCorrections).toEqual([]);
});

it("checks a judged mark in the registered deck before pairing and lets an unmarked replacement start", () => {
  const { event } = setup();
  const card = {
    entrant: "A",
    section: "main" as const,
    slot: 0,
    presentation: { kind: "official" as const },
  };
  const pair = (observation: typeof clean) =>
    createStandardEventMatch(event, ["A", "B"], {
      ...config,
      physicalInspection: { cards: [{ ...card, markInspection: observation }] },
    });
  expect(() => pair(report.observation)).toThrow("unmarked card or sleeve");
  expect(pair(clean).eventSeats).toEqual(["A", "B"]);
});

it("upgrades a third marked-card warning to a game loss for the same entrant", () => {
  const { event, m } = setup();
  const a = inspectMatchCard(event, m.state, "p1", { ...report, id: "first" });
  const b = inspectMatchCard(a.event, a.match, "p1", { ...report, id: "second" });
  const c = inspectMatchCard(b.event, b.match, "p1", { ...report, id: "third" });
  expect([a.incident.penalty, b.incident.penalty, c.incident.penalty]).toEqual([
    "warning",
    "warning",
    "gameLoss",
  ]);
  expect(c.match.results[0]).toMatchObject({ winner: "p2", reason: "gameLoss" });
});

it("carries a judge's pre-round sleeve instruction from registration until the specific physical replacement passes inspection", () => {
  let event = createStandardEvent(["A", "B"], "competitive");
  const order = requireEventSleeveCorrection(event, "B", deck().main[0], "replaceSleeve", clean);
  event = order.event;
  for (const p of ["A", "B"]) event = selectStandardEventDeck(event, p, deck(), true);
  event = startStandardEvent(event);
  expect(() => createStandardEventMatch(event, ["B", "A"], config)).toThrow(
    "before the next pairing",
  );
  expect(() =>
    confirmEventSleeveCorrection(event, order.correction.id, {
      remedy: "replaceSleeve",
      observation: report.observation,
    }),
  ).toThrow("unmarked");
  const fixed = confirmEventSleeveCorrection(event, order.correction.id, {
    remedy: "replaceSleeve",
    observation: clean,
  });
  expect(createStandardEventMatch(fixed, ["B", "A"], config).eventSeats).toEqual(["B", "A"]);
});
