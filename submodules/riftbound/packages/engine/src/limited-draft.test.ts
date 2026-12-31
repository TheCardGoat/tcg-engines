import { expect, it } from "vitest";
import { gameplayCards, limitedBlankBattlefieldId } from "@tcg/riftbound-cards/gameplay";
import {
  allowDraftPileReview,
  recordDraftRoundTime,
  setCompetitiveDraftTiming,
  setCasualDraftPermissions,
  recordDraftCommunication,
  createLimitedDraft,
  draftWithdrawalPossessions,
  dropEventPlayer,
  createStandardEvent,
  createLimitedGame,
  applyAction,
  openDraftPackRound,
  reportDraftPackError,
  resolveDraftPackError,
  pickDraftCard,
  projectLimitedDraft,
  registerDraftedDeck,
  submitDraftStartingDeck,
  startDraftPodGame,
  startDraftPodSeries,
  selectLimitedBattlefield,
  startLimitedSeriesGame,
  finishLimitedSeriesGame,
  takePassedDraftPack,
} from "./index.ts";
import type { LimitedDraft, LimitedDeck } from "./index.ts";
const ids = gameplayCards
  .filter((c) => c.kind === "unit" && !c.token && c.domains.length === 1 && c.domains[0] === "fury")
  .slice(0, 24)
  .map((c) => c.id);
function pod(count = 8) {
  return Array.from({ length: count }, (_, i) => ({
    player: `seat-${i}`,
    packs: Array.from({ length: 3 }, (_, round) => Array<string>(13).fill(ids[i * 3 + round])),
  }));
}
const config = (main: readonly string[]): LimitedDeck => ({
  main,
  domains: ["fury"],
  runes: Array<string>(12).fill("ogn-007-298"),
  battlefields: [null, null, null],
});
it("an eight-player draft passes left, right, left and builds from exactly each player's 39 immutable picks", () => {
  const entrants = pod();
  let state = createLimitedDraft(entrants, 812, "competitive");
  const order = state.seats.map((s) => s.player);
  expect(order).toEqual(
    createLimitedDraft(entrants, 812, "competitive").seats.map((s) => s.player),
  );
  expect(order).not.toEqual(entrants.map((e) => e.player));
  const picks = order.map(() => [] as string[]);
  for (let round = 0; round < 3; round++) {
    state = openDraftPackRound(state);
    for (let step = 0; step < 13; step++) {
      for (const [index, player] of order.entries()) {
        if (step) state = takePassedDraftPack(state, player);
        const source = (index + (round === 1 ? step : -step) + order.length * 2) % order.length;
        const expected = entrants.find((e) => e.player === order[source])!.packs[round][0];
        const shown = projectLimitedDraft(state, player);
        expect(shown.pack).toEqual(Array<string>(13 - step).fill(expected));
        expect(shown.pile).toBeUndefined();
        picks[index].unshift(expected);
        state = pickDraftCard(state, player, step % (13 - step));
        expect(() => pickDraftCard(state, player, 0)).toThrow("held pack");
      }
    }
    expect(state.phase).toBe(round === 2 ? "finished" : "betweenPacks");
    state = JSON.parse(JSON.stringify(state));
  }
  for (const [i, player] of order.entries()) {
    const shown = projectLimitedDraft(state, player);
    expect(shown.pile).toEqual(picks[i]);
    const reg = registerDraftedDeck(state, player, config(picks[i].slice(0, 20)), 1);
    expect(reg.sideboard).toHaveLength(19);
    expect(reg.pool.cards).toHaveLength(39);
    expect([...reg.sideboard, ...reg.deck.main].sort()).toEqual([...picks[i]].sort());
    expect(() =>
      registerDraftedDeck(state, player, config(Array<string>(20).fill(picks[i][0])), 1),
    ).toThrow("pool copy");
  }
  const decks = [0, 1].map((i) =>
    registerDraftedDeck(state, order[i], config(picks[i].slice(0, 20)), 1),
  );
  let game = createLimitedGame([decks[0], decks[1]], 123, "p1");
  for (const player of ["p1", "p2"] as const) {
    const next = applyAction(game, player, { type: "mulligan", cards: [] });
    if (!next.ok) throw new Error(next.error);
    game = next.state;
  }
  expect(game.phase).toBe("main");
  expect(game.players.p1.hand).toHaveLength(6);
  expect(game.players.p2.hand).toHaveLength(4);
  expect(projectLimitedDraft(state).pile).toBeUndefined();
});
for (const level of ["casual", "competitive", "professional"] as const) {
  it(`${level} draft restricts pile review by held pack and judge-designated interval`, () => {
    let state = openDraftPackRound(createLimitedDraft(pod(3), 12, level));
    const [a, b, c] = state.seats.map((s) => s.player);
    const old = projectLimitedDraft(state, a).pack!;
    old.pop();
    expect(projectLimitedDraft(state, a).pack).toHaveLength(13);
    expect(projectLimitedDraft(state)).not.toHaveProperty("pack");
    expect(() => allowDraftPileReview(state)).toThrow("between packs");
    expect(() => pickDraftCard(state, a, -1)).toThrow("held pack");
    expect(() => pickDraftCard(state, a, 13)).toThrow("held pack");
    state = pickDraftCard(state, a, 0);
    expect(projectLimitedDraft(state, a).pile).toEqual(level === "casual" ? [old[0]] : undefined);
    expect(projectLimitedDraft(state, b).pile).toBeUndefined();
    expect(() => takePassedDraftPack(state, b)).toThrow("picked up");
    state = pickDraftCard(state, b, 0);
    state = takePassedDraftPack(state, b);
    expect(projectLimitedDraft(state, b).pack).toEqual(old);
    expect(projectLimitedDraft(state, b).pile).toBeUndefined();
    state = pickDraftCard(state, b, 0);
    state = pickDraftCard(state, c, 0);
    while (state.phase === "drafting") {
      const seat = state.seats.find((s) => s.queue.length)!;
      state = pickDraftCard(takePassedDraftPack(state, seat.player), seat.player, 0);
    }
    expect(projectLimitedDraft(state, a).pile?.length).toBe(level === "casual" ? 13 : undefined);
    state = allowDraftPileReview(state);
    expect(projectLimitedDraft(state, a).pile).toHaveLength(13);
    expect(projectLimitedDraft(state).pile).toBeUndefined();
    state = openDraftPackRound(state);
    expect(projectLimitedDraft(state, a).pile).toBeUndefined();
  });
}
it("draft setup rejects malformed verified packs, duplicate seats and nondraftable inserts", () => {
  const entrants = pod(3);
  expect(() => createLimitedDraft([entrants[0], entrants[0]], 1, "casual")).toThrow("distinct");
  for (const [keptInserts, error] of [
    [[null], "each pack"],
    [[null, ids[0], null], "rune or token"],
  ] as const) {
    expect(() =>
      createLimitedDraft([{ ...entrants[0], keptInserts }, ...entrants.slice(1)], 1, "casual"),
    ).toThrow(error);
  }
  for (const insert of [limitedBlankBattlefieldId, "token:sand-soldier", "unknown-printing"]) {
    const bad = structuredClone(entrants);
    bad[0].packs[0][0] = insert;
    expect(() => createLimitedDraft(bad, 1, "casual")).toThrow();
  }
  entrants[0].packs[0].pop();
  expect(() => createLimitedDraft(entrants, 1, "casual")).toThrow("thirteen");
  const state: LimitedDraft = createLimitedDraft(pod(3), 1, "casual");
  expect(() => registerDraftedDeck(state, "seat-0", config([]), 1)).toThrow("Finish the draft");
});

for (const [level, required] of [
  ["casual", false],
  ["casual", true],
  ["competitive", true],
  ["professional", true],
] as const) {
  it(`${level} Draft registration required=${required} applies the starting deck policy across matches`, () => {
    let state = createLimitedDraft(pod(2), 21, level, level === "casual" && required);
    const [first, second] = state.seats.map((s) => s.player);
    expect(() => submitDraftStartingDeck(state, first, config([]), 1)).toThrow("Finish the draft");
    while (state.phase !== "finished") {
      state = openDraftPackRound(state);
      for (let pick = 0; pick < 13; pick++)
        for (const player of [first, second]) {
          if (pick) state = takePassedDraftPack(state, player);
          state = pickDraftCard(state, player, 0);
        }
    }
    for (const player of [first, second]) {
      const pile = projectLimitedDraft(state, player).pile!;
      state = submitDraftStartingDeck(state, player, config(pile.slice(0, 20)), 1);
    }
    expect(() => startDraftPodGame(state, first, first, 13)).toThrow("different");
    const stored = JSON.parse(JSON.stringify(state)) as LimitedDraft;
    const next = config(projectLimitedDraft(stored, first).pile!.slice(0, 21));
    expect(projectLimitedDraft(stored).registration).toBeUndefined();
    if (required) expect(() => submitDraftStartingDeck(stored, first, next, 1)).toThrow("locked");
    else {
      expect(() =>
        submitDraftStartingDeck(stored, first, config(Array(40).fill(ids[0])), 1),
      ).toThrow("pool copy");
      state = submitDraftStartingDeck(stored, first, next, 1);
    }
    const one = projectLimitedDraft(state, first).registration!;
    const two = projectLimitedDraft(state, second).registration!;
    expect(one.deck.main).toHaveLength(required ? 20 : 21);
    expect(one.sideboard).toHaveLength(required ? 19 : 18);
    expect(two.deck.main).toHaveLength(20);
    const game = startDraftPodGame(state, first, second, 13, "p1");
    expect(game.players.p1.hand).toHaveLength(4);
    expect(game.players.p1.deck.length + game.players.p1.hand.length).toBe(required ? 20 : 21);
  });
}

it("a new Draft pairing restores the registered deck and sideboard after a best-of-three match", () => {
  let podState = createLimitedDraft(pod(4), 21, "competitive");
  const players = podState.seats.map((seat) => seat.player);
  const [first, second, third] = players;
  expect(() => startDraftPodSeries(podState, first, second)).toThrow("starting deck");
  while (podState.phase !== "finished") {
    podState = openDraftPackRound(podState);
    for (let pick = 0; pick < 13; pick++)
      for (const player of players) {
        if (pick) podState = takePassedDraftPack(podState, player);
        podState = pickDraftCard(podState, player, 0);
      }
  }
  for (const player of players) {
    const pile = projectLimitedDraft(podState, player).pile!;
    podState = submitDraftStartingDeck(podState, player, config(pile.slice(0, 20)), 3);
  }
  const original = structuredClone(projectLimitedDraft(podState, first).registration!);
  const expanded = config(projectLimitedDraft(podState, first).pile!.slice(0, 24));
  let series = startDraftPodSeries(podState, first, second);
  const play = (match: typeof series) =>
    startLimitedSeriesGame(selectLimitedBattlefield(match, "p2", null), {
      seed: 13,
      firstPlayer: "p1",
    });
  series = play(selectLimitedBattlefield(series, "p1", null));
  series = finishLimitedSeriesGame(series, { type: "win", winner: "p1" });
  series = play(selectLimitedBattlefield(series, "p1", null, expanded));
  expect(series.game!.players.p1.hand.length + series.game!.players.p1.deck.length).toBe(24);
  series = finishLimitedSeriesGame(series, { type: "win", winner: "p1" });
  expect(series.phase).toBe("finished");

  const next = startDraftPodSeries(JSON.parse(JSON.stringify(podState)), third, first);
  expect(next.seats.p2.current).toEqual(original);
  expect(next.seats.p1.current).toEqual(projectLimitedDraft(podState, third).registration);
  expect(() => selectLimitedBattlefield(next, "p2", null, expanded)).toThrow(
    "Sideboarding is closed",
  );
  const game = play(selectLimitedBattlefield(next, "p1", null)).game!;
  expect(game.players.p2.hand.length + game.players.p2.deck.length).toBe(20);
});

it("a withdrawing drafter keeps picked cards, received product and opened inserts without exposing unopened boosters", () => {
  const entrants = pod(3).map((entry) => ({
    ...entry,
    keptInserts: ["ogn-007-298", "token:sand-soldier", null],
  }));
  let draft = createLimitedDraft(entrants, 12, "professional");
  const [a, b] = draft.seats.map((s) => s.player);
  const originalA = entrants.find((e) => e.player === a)!.packs[0];
  const originalB = entrants.find((e) => e.player === b)!.packs[0];
  expect(draftWithdrawalPossessions(draft, b)).toEqual({ cards: [], unopenedBoosters: 3 });
  draft = openDraftPackRound(draft);
  draft = pickDraftCard(draft, a, 0);
  expect(() => draftWithdrawalPossessions(draft, b)).toThrow("physically");
  expect(draftWithdrawalPossessions(draft, b, 0).cards).toEqual([...originalB, "ogn-007-298"]);
  expect(() => draftWithdrawalPossessions(draft, b, 2)).toThrow("valid number");
  const confirmed = draftWithdrawalPossessions(draft, b, 1);
  expect(confirmed.cards).toEqual([...originalB, ...originalA.slice(1), "ogn-007-298"]);
  draft = takePassedDraftPack(pickDraftCard(draft, b, 0), b);
  const held = draftWithdrawalPossessions(JSON.parse(JSON.stringify(draft)), b);
  expect(held).toEqual({
    cards: [originalB[0], ...originalA.slice(1), "ogn-007-298"],
    unopenedBoosters: 2,
  });
  const event = dropEventPlayer(createStandardEvent([a, b], "casual"), b, held);
  expect(event.limitedWithdrawals).toEqual([{ entrant: b, round: 1, ...held }]);
  expect(projectLimitedDraft(draft).pack).toBeUndefined();
});
it("a second-round kept insert joins the drafter’s possessions only when its booster opens", () => {
  let draft = createLimitedDraft(
    pod(2).map((e) => ({ ...e, keptInserts: [null, "token:sand-soldier", "ogn-007-298"] })),
    1,
    "competitive",
  );
  const player = draft.seats[0].player;
  draft = openDraftPackRound(draft);
  while (draft.phase === "drafting") {
    const seat = draft.seats.find((s) => s.held || s.queue.length)!;
    if (!seat.held) draft = takePassedDraftPack(draft, seat.player);
    draft = pickDraftCard(draft, seat.player, 0);
  }
  const first = draftWithdrawalPossessions(draft, player);
  expect(first.cards).toHaveLength(13);
  expect(first.unopenedBoosters).toBe(2);
  const next = draftWithdrawalPossessions(openDraftPackRound(draft), player);
  expect(next.cards).toHaveLength(27);
  expect(next.cards.at(-1)).toBe("token:sand-soldier");
  expect(next.cards).not.toContain("ogn-007-298");
  expect(next.unopenedBoosters).toBe(1);
});

it("Casual permission to discuss a draft does not expose card faces or permit notes and outside advice", () => {
  let draft = openDraftPackRound(createLimitedDraft(pod(3), 12, "casual"));
  const [a, b] = draft.seats.map((s) => s.player);
  expect(() =>
    recordDraftCommunication(draft, a, { kind: "discussion", text: "I am drafting Fury" }),
  ).toThrow("permitted");
  draft = setCasualDraftPermissions(draft, ["discussion"]);
  draft = recordDraftCommunication(draft, a, { kind: "discussion", text: "I am drafting Fury" });
  for (const kind of ["outsideAdvice", "electronicNotes"] as const)
    expect(() => recordDraftCommunication(draft, b, { kind, text: "Keep the unit" })).toThrow(
      "permitted",
    );
  expect(() =>
    recordDraftCommunication(draft, b, { kind: "reveal", from: "pack", slot: 0 }),
  ).toThrow("permitted");
  draft = setCasualDraftPermissions(draft, ["outsideAdvice", "electronicNotes"]);
  for (const kind of ["outsideAdvice", "electronicNotes"] as const)
    draft = recordDraftCommunication(draft, b, { kind, text: "Keep the unit" });
  expect(projectLimitedDraft(draft, b).communications?.map((m) => m.kind)).toEqual([
    "discussion",
    "outsideAdvice",
    "electronicNotes",
  ]);
  expect(projectLimitedDraft(draft, a).communications).toEqual(
    projectLimitedDraft(draft).communications,
  );
  expect(projectLimitedDraft(draft).communications).toHaveLength(1);
});
it("a permitted Draft reveal snapshots only the selected face and cannot bypass the held-pack pile restriction", () => {
  let draft = setCasualDraftPermissions(
    openDraftPackRound(createLimitedDraft(pod(3), 12, "casual")),
    ["reveal"],
  );
  const [a, b] = draft.seats.map((s) => s.player);
  const face = projectLimitedDraft(draft, b).pack![0];
  draft = recordDraftCommunication(draft, b, { kind: "reveal", from: "pack", slot: 0 });
  draft = pickDraftCard(draft, b, 0);
  draft = recordDraftCommunication(draft, b, { kind: "reveal", from: "pile", slot: 0 });
  draft = takePassedDraftPack(pickDraftCard(draft, a, 0), b);
  expect(() =>
    recordDraftCommunication(draft, b, { kind: "reveal", from: "pile", slot: 0 }),
  ).toThrow("inspection");
  const observer = projectLimitedDraft(JSON.parse(JSON.stringify(draft)));
  expect(observer.communications).toEqual(
    Array(2).fill({ player: b, kind: "reveal", cardId: face }),
  );
  expect(observer.pack).toBeUndefined();
  expect(observer.pile).toBeUndefined();
});
it("Competitive and Professional draft procedures reject Casual communication exceptions", () => {
  for (const level of ["competitive", "professional"] as const) {
    const draft = openDraftPackRound(createLimitedDraft(pod(3), 12, level));
    const seat = draft.seats[0].player;
    expect(() =>
      setCasualDraftPermissions(draft, [
        "reveal",
        "outsideAdvice",
        "discussion",
        "electronicNotes",
      ]),
    ).toThrow("Casual");
    for (const kind of ["discussion", "outsideAdvice", "electronicNotes"] as const)
      expect(() => recordDraftCommunication(draft, seat, { kind, text: "Pick the unit" })).toThrow(
        "permitted",
      );
    expect(() =>
      recordDraftCommunication(draft, seat, { kind: "reveal", from: "pack", slot: 0 }),
    ).toThrow("permitted");
    expect(projectLimitedDraft(draft).seats.every((s) => s.picks === 0)).toBe(true);
  }
});

it("a short Draft pack stays with its opener until the judge replaces it and the corrected cards pass left", () => {
  let draft = openDraftPackRound(createLimitedDraft(pod(3), 12, "competitive"));
  const [a, b] = draft.seats.map((s) => s.player);
  const actual = projectLimitedDraft(draft, a).pack!.slice(1);
  draft = reportDraftPackError(draft, a, "quantity", actual);
  expect(projectLimitedDraft(draft, a).packError).toBe("quantity");
  expect(projectLimitedDraft(draft).packError).toBeUndefined();
  expect(() => pickDraftCard(draft, a, 0)).toThrow("held pack");
  expect(() => draftWithdrawalPossessions(draft, a)).toThrow("inspection");
  draft = pickDraftCard(draft, b, 0);
  const replacement = Array<string>(13).fill(ids[23]);
  expect(() => resolveDraftPackError(draft, a, { cards: actual, keptInsert: null })).toThrow(
    "thirteen",
  );
  draft = resolveDraftPackError(JSON.parse(JSON.stringify(draft)), a, {
    cards: replacement,
    keptInsert: "ogn-007-298",
  });
  replacement.pop();
  draft = pickDraftCard(draft, a, 0);
  expect(draftWithdrawalPossessions(draft, a).cards).toEqual([ids[23], "ogn-007-298"]);
  draft = takePassedDraftPack(draft, b);
  expect(projectLimitedDraft(draft, b).pack).toEqual(Array(12).fill(ids[23]));
  expect(() => reportDraftPackError(draft, b, "rarity")).toThrow("newly opened");
});
it("the judge may retain an atypical Draft booster and its original insert before the first pick", () => {
  let draft = openDraftPackRound(
    createLimitedDraft(
      pod(2).map((e) => ({ ...e, keptInserts: ["token:sand-soldier", null, null] })),
      7,
      "professional",
    ),
  );
  const a = draft.seats[0].player;
  const original = projectLimitedDraft(draft, a).pack!;
  draft = reportDraftPackError(draft, a, "rarity");
  draft = resolveDraftPackError(draft, a);
  expect(projectLimitedDraft(draft, a).pack).toEqual(original);
  expect(draftWithdrawalPossessions(draft, a).cards.at(-1)).toBe("token:sand-soldier");
  draft = pickDraftCard(draft, a, 1);
  expect(() => resolveDraftPackError(draft, a)).toThrow("No draft booster");
  expect(draft.seats[0].pile).toEqual([original[1]]);
});

it("an empty booster retained after inspection lets the drafter pick from the next passed pack", () => {
  let draft = openDraftPackRound(createLimitedDraft(pod(2), 7, "casual"));
  const [a, b] = draft.seats.map((s) => s.player);
  draft = reportDraftPackError(draft, a, "quantity", []);
  draft = pickDraftCard(draft, b, 2);
  draft = resolveDraftPackError(draft, a);
  expect(projectLimitedDraft(draft, a).canTakePack).toBe(true);
  draft = takePassedDraftPack(draft, a);
  expect(projectLimitedDraft(draft, a).pack).toHaveLength(12);
  draft = pickDraftCard(draft, a, 0);
  expect(draft.seats.find((s) => s.player === a)?.pile).toHaveLength(1);
});

it("Professional draft keeps a timed record for each pack round through the final pick", () => {
  let draft = createLimitedDraft(pod(2), 9, "professional");
  expect(() => setCompetitiveDraftTiming(draft, false)).toThrow();
  for (let round = 1; round <= 3; round++) {
    draft = openDraftPackRound(draft);
    expect(projectLimitedDraft(draft).roundTimesMs?.at(-1)).toBe(0);
    for (let pick = 1; pick <= 13; pick++) {
      draft = recordDraftRoundTime(draft, round, round * pick * 1000);
      expect(recordDraftRoundTime(draft, round, round * pick * 1000)).toBe(draft);
      for (const { player } of draft.seats) {
        if (pick > 1) draft = takePassedDraftPack(draft, player);
        draft = pickDraftCard(draft, player, 0);
      }
    }
    draft = JSON.parse(JSON.stringify(draft));
  }
  expect(draft.phase).toBe("finished");
  expect(projectLimitedDraft(draft).roundTimesMs).toEqual([13000, 26000, 39000]);
  expect(() => recordDraftRoundTime(draft, 3, 40000)).toThrow();
});

it("Competitive head judge can elect timing while Casual drafts stay untimed", () => {
  const competitive = createLimitedDraft(pod(2), 10, "competitive");
  const timed = setCompetitiveDraftTiming(competitive, true);
  const casual = createLimitedDraft(pod(2), 10, "casual");
  expect(() => setCompetitiveDraftTiming(casual, true)).toThrow();
  for (const pod of [competitive, casual, setCompetitiveDraftTiming(timed, false)]) {
    const draft = openDraftPackRound(pod);
    expect(projectLimitedDraft(draft).roundTimesMs).toBeUndefined();
    expect(() => recordDraftRoundTime(draft, 1, 1000)).toThrow();
    expect(pickDraftCard(draft, draft.seats[0].player, 0).seats[0].pile).toHaveLength(1);
  }
  const measured = recordDraftRoundTime(openDraftPackRound(timed), 1, 90000);
  expect(() => setCompetitiveDraftTiming(measured, false)).toThrow();
  for (const invalid of [-1, 89999, NaN, Infinity, 90000.5])
    expect(() => recordDraftRoundTime(measured, 1, invalid)).toThrow();
  expect(() => recordDraftRoundTime(measured, 2, 95000)).toThrow();
  expect(projectLimitedDraft(measured).seats.every((s) => s.picks === 0)).toBe(true);
  expect(projectLimitedDraft(measured, measured.seats[0].player).roundTimesMs).toEqual([90000]);
});

it("resuming a Professional draft preserves unknown historical timing", () => {
  const draft = openDraftPackRound(createLimitedDraft(pod(2), 11, "professional"));
  delete draft.roundTimesMs;
  expect(projectLimitedDraft(draft).roundTimesMs).toEqual([null]);
  expect(projectLimitedDraft(recordDraftRoundTime(draft, 1, 2500)).roundTimesMs).toEqual([2500]);
});
