import { replayGame, type Action } from "@tcg/riftbound-engine";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import { describe, expect, it } from "vitest";
import {
  parseRiftboundClientSnapshotV1,
  reduceRiftboundClientMatchStateV1,
} from "@tcg/riftbound-tabletop";
import {
  advanceAutomatedPayment,
  advanceAutomatedSession,
  createAutomatedSession,
} from "./automated-session";
import { projectRiftboundPractice } from "./practice-projection";

describe("automated practice boundary", () => {
  it("lets only the human control p1 and only the bot control p2", () => {
    const first = createAutomatedSession("human-vs-bot", 17);
    expect(() => advanceAutomatedSession(first, "bot", { type: "mulligan", cards: [] }, 0)).toThrow(
      "seat",
    );
    const next = advanceAutomatedSession(first, "human", { type: "mulligan", cards: [] }, 0);
    expect(next.state.priority).toBe("p2");
    expect(() =>
      advanceAutomatedSession(next, "human", { type: "mulligan", cards: [] }, 1),
    ).toThrow("seat");
    expect(advanceAutomatedSession(next, "bot", { type: "mulligan", cards: [] }, 1).revision).toBe(
      2,
    );
    expect(first.revision).toBe(0);
  });
  it("rejects late decisions and human commands in bot-versus-bot sessions", () => {
    const session = createAutomatedSession("bot-vs-bot", 17);
    expect(() => advanceAutomatedSession(session, "human", { type: "concede" }, 0)).toThrow("seat");
    const next = advanceAutomatedSession(session, "bot", { type: "mulligan", cards: [] }, 0);
    expect(() => advanceAutomatedSession(next, "bot", { type: "mulligan", cards: [] }, 0)).toThrow(
      "changed",
    );
  });
  it("cannot restore an automated board as a human table or apply manual edits", () => {
    const board = projectRiftboundPractice(createAutomatedSession("human-vs-bot", 17).state);
    expect(parseRiftboundClientSnapshotV1(board)).toBeNull();
    expect(() =>
      reduceRiftboundClientMatchStateV1(board, {
        type: "draw",
        actorId: "p1",
        ownerId: "p1",
        count: 1,
        actionId: "forged",
        at: 1,
      }),
    ).toThrow("tabletop commands");
  });
});

describe("confirmed automated payment plans", () => {
  function opening() {
    let session = createAutomatedSession("human-vs-bot", 17);
    session = advanceAutomatedSession(session, "human", { type: "mulligan", cards: [] }, 0);
    session = advanceAutomatedSession(session, "bot", { type: "mulligan", cards: [] }, 1);
    const runes = Object.values(session.state.cards).filter(
      (card) =>
        card.controller === "p1" &&
        card.zone === "board" &&
        getGameplayCard(card.cardId).kind === "rune",
    );
    const rookie = session.state.players.p1.hand.find(
      (id) => getGameplayCard(session.state.cards[id].cardId).name === "Pit Rookie",
    );
    if (!rookie || runes.length !== 2) throw new Error("Expected the legal seed-17 opening");
    const actions: Action[] = [
      ...runes.map((rune): Action => ({ type: "rune", card: rune.id, mode: "energy" })),
      { type: "play", card: rookie, location: "p1:base" },
    ];
    return { session, actions, rookie };
  }

  it("commits funding and play together while retaining every replay action", () => {
    const { session, actions, rookie } = opening();
    const before = structuredClone(session);
    const paid = advanceAutomatedPayment(session, "human", actions, session.revision);
    expect(session).toEqual(before);
    expect(paid.revision).toBe(session.revision + actions.length);
    expect(paid.actions.slice(session.revision).map((entry) => entry.action)).toEqual(actions);
    expect(paid.state.players.p1.energy).toBe(0);
    expect(paid.state.cards[rookie].zone).toBe("board");
    expect(replayGame(paid.config, [...paid.actions])).toEqual(paid.state);
  });

  it("rolls back invalid funding and invalid final actions without spending resources", () => {
    const { session, actions } = opening();
    const before = structuredClone(session);
    const badFunding = [actions[0], actions[0], actions[2]];
    const badPlay: Action[] = [
      ...actions.slice(0, -1),
      { type: "play", card: "missing", location: "p1:base" },
    ];
    for (const plan of [badFunding, badPlay]) {
      expect(() => advanceAutomatedPayment(session, "human", plan, session.revision)).toThrow();
      expect(session).toEqual(before);
    }
  });

  it("rejects stale plans, wrong sources and non-payment commands", () => {
    const { session, actions } = opening();
    const before = structuredClone(session);
    expect(() => advanceAutomatedPayment(session, "human", actions, 0)).toThrow("changed");
    expect(() => advanceAutomatedPayment(session, "bot", actions, session.revision)).toThrow(
      "seat",
    );
    const invalidPlans: Action[][] = [
      [],
      [{ type: "endTurn" }],
      [{ type: "concede" }],
      [{ type: "pass" }, actions[2]],
    ];
    for (const plan of invalidPlans)
      expect(() => advanceAutomatedPayment(session, "human", plan, session.revision)).toThrow(
        "payment plan",
      );
    expect(session).toEqual(before);
  });
});

it("keeps random Duel setup by default and records practice battlefield selections", () => {
  const random = createAutomatedSession("human-vs-bot", 17);
  expect(random.config.battlefields).toBeUndefined();
  const fields: [string, string] = [
    random.config.players[0].battlefields[0]!,
    random.config.players[1].battlefields[0]!,
  ];
  const chosen = createAutomatedSession("human-vs-bot", 17, random.config.players, fields);
  expect(chosen.state.battlefields.map((field) => field.cardId)).toEqual(fields);
  expect(chosen.config.battlefields).toEqual(fields);
  expect(() =>
    createAutomatedSession("human-vs-bot", 17, random.config.players, ["not-in-deck", fields[1]]),
  ).toThrow();
});

it("requires explicit correction mode, pauses bot actions, and preserves replay after exit", () => {
  let session = createAutomatedSession("human-vs-bot", 17);
  session = advanceAutomatedSession(session, "human", { type: "mulligan", cards: [] }, 0);
  session = advanceAutomatedSession(session, "bot", { type: "mulligan", cards: [] }, 1);
  const correction: Action = {
    type: "manualCorrection",
    command: { kind: "score", player: "p2", value: 3 },
  };
  expect(() => advanceAutomatedSession(session, "human", correction, session.revision)).toThrow(
    "Enable board correction",
  );
  session = { ...session, correctionMode: true };
  expect(() =>
    advanceAutomatedSession(session, "human", { type: "endTurn" }, session.revision),
  ).toThrow("Exit board correction");
  expect(() => advanceAutomatedSession(session, "bot", correction, session.revision)).toThrow(
    "Enable board correction",
  );
  const next = advanceAutomatedSession(session, "human", correction, session.revision);
  expect(next.state.players.p2.points).toBe(3);
  expect(replayGame(next.config, next.actions)).toEqual(next.state);
  expect(
    advanceAutomatedSession(
      { ...next, correctionMode: false },
      "human",
      { type: "endTurn" },
      next.revision,
    ).revision,
  ).toBeGreaterThan(next.revision);
});
