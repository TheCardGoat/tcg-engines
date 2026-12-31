import { expect, it } from "vitest";
import { createBotMatch, advanceBotMatch, exportBotMatch } from "./bot-match";
import { decideRiftboundBot } from "./practice";
import { botPresentationBoard } from "./bot-presentation";
import { manualFeedback } from "./manual-feedback";
import { runeFeedback } from "./rune-feedback";

it("projects native opening transitions into draw, turn and rune feedback", () => {
  let match = createBotMatch(17);
  const opening = botPresentationBoard(match, 0, "p1");
  match = advanceBotMatch(match, decideRiftboundBot(match.session.state), 0);
  const first = botPresentationBoard(match, 1, "p1");
  expect(manualFeedback(opening, first)).toEqual([]);
  match = advanceBotMatch(match, decideRiftboundBot(match.session.state), 1);
  const after = botPresentationBoard(match, 2, "p1");
  expect(manualFeedback(first, after)).toEqual(
    expect.arrayContaining(["card.draw", "turn.change", "card.reveal"]),
  );
  expect(runeFeedback(first, after, "p1").channeled).toHaveLength(2);
  expect(manualFeedback(after, after)).toEqual([]);
  expect(after.runtimeProfile).toBe("automated-practice");
});
it("exports the selected policy and exact native states alongside review evidence", () => {
  const match = createBotMatch(17, undefined, "expert-full-information-v1");
  const trace = JSON.parse(exportBotMatch(match));
  expect(trace.bot).toBe("expert-full-information-v1");
  expect(trace.frames[0].state).toEqual(match.session.state);
  expect(trace.review).toEqual([]);
});

it("retains mulligan draw feedback when the hand count is unchanged", async () => {
  const { botPresentationCues, botFlightHints } = await import("./bot-presentation");
  let match = createBotMatch(17);
  const returned = match.session.state.players.p1.hand[0]!;
  match = advanceBotMatch(match, { type: "mulligan", cards: [returned] }, 0);
  expect(botPresentationCues(match, 1, "p1")).toEqual(
    expect.arrayContaining(["card.draw", "card.move"]),
  );
  const own = botFlightHints(match, "p1")!;
  expect(own.departures).toEqual([{ id: returned, owner: "p1", zone: "deck" }]);
  expect(own.arrivals).toHaveLength(1);
  expect(own.arrivals).not.toContain(returned);
  const concealed = botFlightHints(match, "p2")!;
  expect(concealed.departures[0]!.id).not.toBe(returned);
  expect(concealed.arrivals).toEqual([concealed.departures[0]!.id]);
});

it("retains lethal combat damage and victory feedback after atomic cleanup", async () => {
  const { botPresentationCues, botUnownedActionCues } = await import("./bot-presentation");
  let match = createBotMatch(17);
  let sawLethalCombat = false;
  let sawScore = false;
  while (!match.session.state.winner) {
    const previous = match.session.state;
    match = advanceBotMatch(match, decideRiftboundBot(match.session.state), match.session.revision);
    if (
      (["p1", "p2"] as const).some(
        (seat) => previous.players[seat].points !== match.session.state.players[seat].points,
      )
    ) {
      sawScore = true;
      expect(botUnownedActionCues(match, "p1", new Set())).toContain("counter.land");
    }
    const events = match.frames[match.cursor]!.events;
    if (
      events.some((event) => event.type === "combatDamage" && (event.amount ?? 0) > 0) &&
      events.some((event) => event.type === "killed")
    ) {
      sawLethalCombat = true;
      expect(botPresentationCues(match, match.cursor, "p1")).toContain("combat.hit");
      expect(botPresentationCues(match, match.cursor, "p1")).toContain("card.destroy");
    }
    if (match.cursor > 200) throw new Error("Expected the native starter match to finish");
  }
  expect(sawLethalCombat).toBe(true);
  expect(sawScore).toBe(true);
  for (const viewer of ["p1", "p2"] as const) {
    expect(
      botPresentationCues(match, match.cursor, viewer).filter((id) => id.startsWith("game.")),
    ).toEqual([match.session.state.winner === viewer ? "game.win" : "game.loss"]);
  }
});

it("requires viewer-relative sound evidence for a concession without a won event", async () => {
  const { createRecordedAutomatedMatch, advanceRecordedAutomatedMatch } =
    await import("./bot-match");
  const { botPresentationCues } = await import("./bot-presentation");
  const before = createRecordedAutomatedMatch("human-vs-bot", 17);
  const match = advanceRecordedAutomatedMatch(before, "human", { type: "concede" }, 0);
  expect(match.session.state.winner).toBe("p2");
  for (const viewer of ["p1", "p2"] as const) {
    expect(
      botPresentationCues(match, match.cursor, viewer).filter((id) => id.startsWith("game.")),
    ).toEqual([match.session.state.winner === viewer ? "game.win" : "game.loss"]);
  }
});

it("ties replacement draw sounds to projected arrivals for either viewer", async () => {
  const { botTransferContacts, botFlightHints } = await import("./bot-presentation");
  let match = createBotMatch(17);
  const returned = match.session.state.players.p1.hand.slice(0, 2);
  match = advanceBotMatch(match, { type: "mulligan", cards: returned }, 0);
  for (const viewer of ["p1", "p2"] as const) {
    const contacts = botTransferContacts(match, viewer).filter(
      (entry) => entry.cue === "card.draw",
    );
    expect(contacts).toHaveLength(2);
    expect(new Set(contacts.map((entry) => entry.id)).size).toBe(2);
    expect(contacts.map((entry) => entry.target)).toEqual(botFlightHints(match, viewer)!.arrivals);
    if (viewer === "p2") for (const entry of contacts) expect(returned).not.toContain(entry.target);
  }
});

it("routes channel sounds to each public rune renderer", async () => {
  const { botTransferContacts } = await import("./bot-presentation");
  let match = createBotMatch(17);
  match = advanceBotMatch(match, { type: "mulligan", cards: [] }, 0);
  match = advanceBotMatch(match, { type: "mulligan", cards: [] }, 1);
  const contacts = botTransferContacts(match, "p1");
  const channels = contacts.filter((entry) => entry.cue === "resource.gain");
  expect(channels).toHaveLength(2);
  const board = botPresentationBoard(match, match.cursor, "p1");
  for (const entry of channels) {
    expect(entry.target).toBeDefined();
    const card = board.cards[entry.target!];
    expect(card?.zone).toBe("runes");
    expect(entry.renderer).toBe(`runes:${card!.ownerId}`);
  }
});

it("excludes owned event IDs while retaining other repeated sounds", async () => {
  const { botUnownedActionCues } = await import("./bot-presentation");
  let match = createBotMatch(17);
  match = advanceBotMatch(match, { type: "mulligan", cards: [] }, 0);
  const frame = match.frames[match.cursor]!;
  const events = [
    { sequence: 101, type: "buffed", card: "a", amount: 1 },
    { sequence: 102, type: "buffed", card: "b", amount: 1 },
    { sequence: 103, type: "buffed", card: "c", amount: 1 },
  ];
  const sample = { ...match, frames: [...match.frames.slice(0, -1), { ...frame, events }] };
  const cues = botUnownedActionCues(sample, "p1", new Set([`${sample.cursor}:101`]));
  expect(cues.filter((cue) => cue === "stat.increase")).toHaveLength(2);
});

it("routes ready/exhaust cues through pose contacts with distinct event identities", async () => {
  const { projectedTransferContacts } = await import("./bot-presentation");
  const before = botPresentationBoard(createBotMatch(17), 0, "p1");
  const id = before.zoneOrder["p1:hand"]![0]!;
  before.cards[id]!.zone = "base";
  const after = structuredClone(before);
  after.cards[id]!.rotation = 90;
  const contacts = projectedTransferContacts(
    [
      { sequence: 101, type: "exhausted", card: id },
      { sequence: 102, type: "readied", card: id },
    ],
    before,
    after,
    4,
  );
  expect(contacts).toEqual([
    { id: "4:101", cue: "card.exhaust", renderer: "board", target: id },
    { id: "4:102", cue: "card.ready", renderer: "board", target: id },
  ]);
});
