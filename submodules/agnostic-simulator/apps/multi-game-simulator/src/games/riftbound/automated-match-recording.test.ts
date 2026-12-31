import {
  applyAction,
  planRunePayment,
  paymentActionDrafts,
  RiftboundTestEngine,
} from "@tcg/riftbound-engine";
import { expect, it } from "vitest";
import {
  createRecordedAutomatedMatch,
  advanceRecordedAutomatedMatch,
  advanceRecordedAutomatedPayment,
  exportBotMatch,
} from "./bot-match";
import { decideRiftboundBot, riftboundDecider } from "./practice";

it("records a complete mixed-seat match with exact native frames and truthful mode", () => {
  let match = createRecordedAutomatedMatch("human-vs-bot", 17);
  const opening = match.frames[0]!.state;
  while (!match.session.state.winner && match.cursor < 2000) {
    const actor = riftboundDecider(match.session.state);
    match = advanceRecordedAutomatedMatch(
      match,
      actor === "p1" ? "human" : "bot",
      decideRiftboundBot(match.session.state),
      match.cursor,
    );
  }
  expect(match.session.state.winner).toBeDefined();
  let state = opening;
  for (const [i, entry] of match.session.actions.entries()) {
    const result = applyAction(state, entry.player, entry.action);
    if (!result.ok) throw new Error(result.error);
    state = result.state;
    expect(match.frames[i + 1]!.state).toEqual(state);
    expect(match.frames[i + 1]!.actor).toBe(entry.player);
  }
  expect(JSON.parse(exportBotMatch(match)).mode).toBe("human-vs-bot");
  expect(match.frames).toHaveLength(match.cursor + 1);
});

it("records every human funding action while exposing one presentation group", () => {
  let match = createRecordedAutomatedMatch("human-vs-bot", 17);
  for (const source of ["human", "bot"] as const)
    match = advanceRecordedAutomatedMatch(
      match,
      source,
      { type: "mulligan", cards: [] },
      match.cursor,
    );
  const before = match;
  const action = [...paymentActionDrafts(match.session.state, "p1")].find(
    (a) => a.type === "play" && match.session.state.cards[a.card]?.cardId === "ogn-136-298",
  );
  if (!action || action.type !== "play") throw new Error("Missing Pit Rookie");
  const plan = planRunePayment(match.session.state, "p1", action);
  if (plan.status !== "ready") throw new Error(plan.reason);
  match = advanceRecordedAutomatedPayment(match, "human", plan.actions, match.cursor);
  expect(match.presentationFrom).toBe(2);
  expect(match.cursor).toBe(5);
  expect(match.frames).toHaveLength(6);
  expect(match.session.state).toEqual(plan.state);
  expect(before.cursor).toBe(2);
  expect(() => advanceRecordedAutomatedPayment(before, "bot", plan.actions, 2)).toThrow(
    "other participant",
  );
  expect(() => advanceRecordedAutomatedPayment(before, "human", plan.actions, 1)).toThrow(
    "changed",
  );
  expect(() =>
    advanceRecordedAutomatedPayment(
      before,
      "human",
      [...plan.actions.slice(0, -1), { type: "play", card: "missing" }],
      2,
    ),
  ).toThrow();
  expect(before.session.actions).toHaveLength(2);
});

it("records a human concession on the bot turn as the human action", () => {
  let match = createRecordedAutomatedMatch("human-vs-bot", 17);
  match = advanceRecordedAutomatedMatch(match, "human", { type: "mulligan", cards: [] }, 0);
  expect(riftboundDecider(match.session.state)).toBe("p2");
  match = advanceRecordedAutomatedMatch(match, "human", { type: "concede" }, 1);
  expect(match.frames.at(-1)?.actor).toBe("p1");
  expect(match.session.actions.at(-1)?.player).toBe("p1");
  expect(match.session.state.winner).toBe("p2");
});

it("records Sett's rune and death replacement together and keeps both replay frames", () => {
  const game = new RiftboundTestEngine({
    p1: {
      legend: "ogn-269-298",
      hand: ["ogn-229-298"],
      board: [
        ...Array.from({ length: 5 }, () => ({ cardId: "ogn-214-298" })),
        { cardId: "ogn-126-298" },
        { cardId: "ogn-219-298", location: "battlefield:0", buff: 1 },
      ],
    },
  });
  const unit = game.id("p1", "ogn-219-298", "board");
  game.playerOne.energy(4);
  game.playerOne.power("ogn-214-298", 2);
  game.playerOne.play(game.id("p1", "ogn-229-298", "hand"), { targets: [[unit]] });
  game.resolveChain();
  expect(game.state.prompt?.type).toBe("replacementPayment");
  const recording = createRecordedAutomatedMatch("human-vs-bot", 17);
  const before = {
    ...recording,
    session: { ...recording.session, state: game.state },
    frames: [{ state: game.state, events: [], label: "Sett replacement" }],
  };
  const rune = {
    type: "rune",
    card: game.id("p1", "ogn-126-298", "board"),
    mode: "power",
  } as const;
  const pay = { type: "payDeathReplacement", pay: true } as const;
  const grouped = advanceRecordedAutomatedPayment(before, "human", [rune, pay], 0);
  const funded = advanceRecordedAutomatedMatch(before, "human", rune, 0);
  const separate = advanceRecordedAutomatedMatch(funded, "human", pay, funded.cursor);
  expect(grouped.session).toEqual(separate.session);
  expect(grouped.frames).toEqual(separate.frames);
  expect(grouped.presentationFrom).toBe(0);
  expect(grouped.session.state.cards[unit]).toMatchObject({ location: "p1:base", buff: 0 });
  expect(() =>
    advanceRecordedAutomatedPayment(before, "human", [rune, { ...pay, pay: false }], 0),
  ).toThrow("grouped payment");
  expect(before.session.actions).toHaveLength(0);
});
