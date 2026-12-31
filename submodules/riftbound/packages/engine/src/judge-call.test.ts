import { expect, it } from "vitest";
import {
  RiftboundTestEngine,
  adjudicateMatch,
  createMatch,
  projectMatch,
  type MatchAdjudication,
} from "./index.ts";
import { config, Match, fields } from "./match-test-helpers.ts";

function official(g: Match, command: MatchAdjudication, error?: string) {
  const before = structuredClone(g.state);
  const result = adjudicateMatch(g.state, command);
  expect(g.state).toEqual(before);
  if (error) {
    expect(result).toMatchObject({
      ok: false,
      error: expect.stringContaining(error),
      state: before,
    });
  } else {
    if (!result.ok) throw new Error(result.error);
    g.state = result.state;
  }
}
function resolve(
  g: Match,
  durationMs: number,
  authority: "floorJudge" | "headJudge" | "appealsJudge" = "floorJudge",
  extensionMs?: number,
) {
  official(g, {
    type: "resolveJudgeCall",
    callId: g.state.judgeCall!.id,
    authority,
    durationMs,
    extensionMs,
  });
}
it("either seat can pause a tournament during preparation or opening hands without advancing the pending decision", () => {
  const g = new Match();
  g.act("p2", { type: "callJudge" });
  expect(projectMatch(g.state, "p1").judgeCall).toEqual({ id: 1, caller: "p2" });
  g.reject("p1", { type: "selectBattlefield", cardId: fields[0] }, "paused");
  g.reject("p1", { type: "callJudge" }, "already open");
  resolve(g, 60000);
  g.start();
  const before = structuredClone(g.state.game);
  g.act("p1", { type: "callJudge" });
  const player = g.state.game!.priority;
  g.reject(player, { type: "gameAction", action: { type: "mulligan", cards: [] } }, "paused");
  g.state = JSON.parse(JSON.stringify(g.state));
  official(
    g,
    { type: "resolveJudgeCall", callId: 1, authority: "floorJudge", durationMs: 1 },
    "No matching",
  );
  resolve(g, 0);
  expect(g.state.game).toEqual(before);
  g.act(player, { type: "gameAction", action: { type: "mulligan", cards: [] } });
});
it("a call lasting exactly one minute earns no default extension and one millisecond more delays the match countdown", () => {
  const g = new Match();
  g.start();
  for (const ms of [60000, 60001]) {
    g.act("p2", { type: "callJudge" });
    official(g, { type: "roundTime", mode: "swiss" }, "paused");
    resolve(g, ms);
  }
  for (const seat of ["p1", "p2"] as const)
    expect(projectMatch(g.state, seat).timeExtensionMs).toBe(60001);
  official(g, { type: "roundTime", mode: "swiss", elapsedAfterRoundMs: 60000 }, "extension");
  official(g, { type: "roundTime", mode: "swiss", elapsedAfterRoundMs: 60001 });
  expect(g.state.game?.roundEnd?.remainingTurns).toBe(4);
});
it("judge-awarded extensions accumulate once per call and reject invalid durations and stale rulings", () => {
  const g = new Match();
  g.act("p2", { type: "callJudge" });
  for (const durationMs of [-1, 0.5, Infinity])
    official(
      g,
      { type: "resolveJudgeCall", callId: 1, authority: "floorJudge", durationMs },
      "duration",
    );
  resolve(g, 90000, "floorJudge", 120000);
  official(
    g,
    { type: "resolveJudgeCall", callId: 1, authority: "floorJudge", durationMs: 90000 },
    "No matching",
  );
  g.act("p1", { type: "callJudge" });
  resolve(g, 70000);
  expect(projectMatch(g.state, "p1").timeExtensionMs).toBe(190000);
});
it("a full floor ruling can be appealed and only the head judge or a designated high-OPL appeals judge can finish it", () => {
  for (const level of ["casual", "professional"] as const) {
    const g = new Match();
    g.state = createMatch({ ...config(), level });
    g.reject("p2", { type: "appealRuling", rulingId: 1 }, "full ruling");
    g.act("p1", { type: "callJudge" });
    resolve(g, 40000);
    g.act("p2", { type: "appealRuling", rulingId: 1 });
    official(
      g,
      { type: "resolveJudgeCall", callId: 2, authority: "floorJudge", durationMs: 35000 },
      "appeal requires",
    );
    if (level === "casual")
      official(
        g,
        { type: "resolveJudgeCall", callId: 2, authority: "appealsJudge", durationMs: 35000 },
        "authorized judge",
      );
    resolve(g, 35000, level === "casual" ? "headJudge" : "appealsJudge");
    expect(projectMatch(g.state, "p2").timeExtensionMs).toBe(75000);
    for (const rulingId of [1, 2]) g.reject("p1", { type: "appealRuling", rulingId }, "final");
  }
});
it("a pending call permits a match concession and never survives the completed match", () => {
  const g = new Match();
  g.act("p1", { type: "callJudge" });
  g.act("p2", { type: "concedeMatch" });
  expect(projectMatch(g.state, "p2")).toMatchObject({
    phase: "finished",
    winner: "p1",
    judgeCall: undefined,
  });
  new Match(3, "core").reject("p1", { type: "callJudge" }, "tournament policy");
});

it("either opponent may request a sleeve inspection and resume the same decision after the judge rules", () => {
  const g = new Match();
  g.start();
  const before = structuredClone(g.state.game);
  for (const [caller, subject] of [
    ["p1", "p2"],
    ["p2", "p1"],
  ] as const) {
    g.act(caller, { type: "callJudge", inspectOpponentSleeves: true });
    const call = g.state.judgeCall!;
    expect(projectMatch(g.state, subject).judgeCall).toMatchObject({
      caller,
      sleeveInspectionOf: subject,
    });
    g.reject(
      g.state.game!.priority,
      { type: "gameAction", action: { type: "mulligan", cards: [] } },
      "paused",
    );
    g.state = JSON.parse(JSON.stringify(g.state));
    official(g, {
      type: "resolveJudgeCall",
      callId: call.id,
      authority: "floorJudge",
      durationMs: 0,
      sleeveRuling: "disallowSpecific",
    });
    g.act(subject, { type: "appealRuling", rulingId: call.id });
    expect(g.state.judgeCall?.sleeveInspectionOf).toBe(subject);
    official(g, {
      type: "resolveJudgeCall",
      callId: g.state.judgeCall!.id,
      authority: "headJudge",
      durationMs: 0,
      sleeveRuling: "allowed",
    });
    expect(projectMatch(g.state, caller).judgeRulings?.at(-1)).toMatchObject({
      sleeveInspectionOf: subject,
      sleeveRuling: "allowed",
      appealedRuling: call.id,
    });
    expect(g.state.game).toEqual(before);
  }
  g.act(g.state.game!.priority, { type: "gameAction", action: { type: "mulligan", cards: [] } });
});

it("a judge may disallow sleeves generally on inspection and cannot attach that finding to an unrelated call", () => {
  const g = new Match();
  g.act("p2", { type: "callJudge" });
  official(
    g,
    {
      type: "resolveJudgeCall",
      callId: 1,
      authority: "headJudge",
      durationMs: 0,
      sleeveRuling: "disallowGenerally",
    },
    "open inspection",
  );
  resolve(g, 0);
  g.act("p2", { type: "callJudge", inspectOpponentSleeves: true });
  official(g, {
    type: "resolveJudgeCall",
    callId: 2,
    authority: "headJudge",
    durationMs: 0,
    sleeveRuling: "disallowGenerally",
  });
  expect(g.state.judgeRulings?.at(-1)).toMatchObject({
    sleeveInspectionOf: "p1",
    sleeveRuling: "disallowGenerally",
  });
});

it("a judge checks the Chosen Champion sleeve against the Main Deck before private hand or secret deck entry", () => {
  const g = new Match();
  g.start();
  const mainDeck = { layers: ["inner", "blue"], orientation: "upright" as const };
  for (const destination of ["hand", "deck"] as const) {
    g.act("p2", { type: "callJudge", inspectOpponentSleeves: true });
    const ruling = {
      type: "resolveJudgeCall" as const,
      callId: g.state.judgeCall!.id,
      authority: "floorJudge" as const,
      durationMs: 0,
      sleeveRuling: "allowed" as const,
    };
    for (const champion of [
      null,
      { ...mainDeck, layers: ["inner", "gold"] },
      { ...mainDeck, layers: ["inner", "blue", "outer"] },
    ])
      official(
        g,
        { ...ruling, championSleeveEntry: { destination, mainDeck, champion } },
        "before zone entry",
      );
    official(g, {
      ...ruling,
      championSleeveEntry: { destination, mainDeck, champion: structuredClone(mainDeck) },
    });
    expect(JSON.stringify(projectMatch(g.state, "p2").judgeRulings)).not.toContain("blue");
  }
});

it("a high-OPL token inspection requires a recognizable card object with a clear ready state for both seats", () => {
  for (const level of ["competitive", "professional"] as const) {
    const g = new Match();
    g.state = createMatch({ ...config(), level });
    g.start();
    const board = new RiftboundTestEngine({
      p1: { board: [{ cardId: "token:sand-soldier", ready: false }] },
    });
    g.state.game = board.state;
    const instance = board.id("p1", "token:sand-soldier", "board");
    g.act("p2", { type: "callJudge" });
    const ruling = {
      type: "resolveJudgeCall" as const,
      authority: "floorJudge" as const,
      durationMs: 0,
      callId: 1,
    };
    for (const clearTo of [["p1"], ["p2"], []] as const)
      official(
        g,
        {
          ...ruling,
          boardInspection: [
            { instance, rotation: 90, tokenRepresentation: { cardObject: true, clearTo } },
          ],
        },
        "both players",
      );
    const clearTo = ["p1", "p2"] as const;
    official(
      g,
      {
        ...ruling,
        boardInspection: [
          { instance, rotation: 90, tokenRepresentation: { cardObject: false, clearTo } },
        ],
      },
      "card object",
    );
    const tokenRepresentation = { cardObject: true, clearTo };
    official(
      g,
      { ...ruling, boardInspection: [{ instance, rotation: null, tokenRepresentation }] },
      "exhausted state",
    );
    official(
      g,
      { ...ruling, boardInspection: [{ instance, rotation: 0, tokenRepresentation }] },
      "exhausted state",
    );
    official(g, { ...ruling, boardInspection: [{ instance, rotation: 90, tokenRepresentation }] });
    expect(g.state.game).toEqual(board.state);
  }
});

it("high-OPL board inspection accepts either quarter turn and requires consistent exhaustion for each controller", () => {
  for (const rotation of [90, -90]) {
    const g = new Match();
    g.state = createMatch({ ...config(), level: "competitive" });
    g.start();
    const unit = "ogn-219-298";
    const board = new RiftboundTestEngine({
      p1: {
        board: [
          { cardId: unit, ready: false },
          { cardId: unit, ready: false },
        ],
      },
      p2: { board: [{ cardId: unit, ready: true }] },
    });
    g.state.game = board.state;
    const [a, b] = board.ids("p1", unit, "board");
    const c = board.id("p2", unit, "board");
    g.act("p1", { type: "callJudge" });
    const ruling = {
      type: "resolveJudgeCall" as const,
      authority: "headJudge" as const,
      durationMs: 0,
      callId: 1,
    };
    official(
      g,
      {
        ...ruling,
        boardInspection: [
          { instance: a, rotation },
          { instance: b, rotation: -rotation },
        ],
      },
      "consistently",
    );
    official(g, { ...ruling, boardInspection: [{ instance: c, rotation }] }, "ready or exhausted");
    official(g, {
      ...ruling,
      boardInspection: [
        { instance: a, rotation },
        { instance: b, rotation },
        { instance: c, rotation: 0 },
      ],
    });
    expect(g.state.game).toEqual(board.state);
  }
});

it("high-OPL zone inspection permits mirrored layouts and distinguishes Rune Deck placement advice from a required correction", () => {
  const g = new Match();
  g.state = createMatch({ ...config(), level: "professional" });
  g.start();
  for (const side of ["left", "right"] as const) {
    const other = side === "left" ? "right" : "left";
    const layout = {
      player: "p2" as const,
      farthestRuneDepth: 2,
      nearestNonruneDepth: 3,
      mainDeckSide: side,
      trashSide: side,
      mainDeckBesideTrash: true,
      runeDeckSide: side,
      legendSide: side,
      championSide: side,
      legendBetweenNonrunesAndChampion: true,
    };
    g.act("p1", { type: "callJudge" });
    const ruling = {
      type: "resolveJudgeCall" as const,
      authority: "floorJudge" as const,
      durationMs: 0,
      callId: g.state.judgeCall!.id,
    };
    for (const depth of [1, 2])
      official(g, { ...ruling, zoneLayout: { ...layout, nearestNonruneDepth: depth } }, "closer");
    official(g, { ...ruling, zoneLayout: { ...layout, trashSide: other } }, "trash together");
    official(
      g,
      { ...ruling, zoneLayout: { ...layout, mainDeckBesideTrash: false } },
      "trash together",
    );
    official(g, { ...ruling, zoneLayout: { ...layout, legendSide: other } }, "legend between");
    official(
      g,
      { ...ruling, zoneLayout: { ...layout, legendBetweenNonrunesAndChampion: false } },
      "legend between",
    );
    official(g, { ...ruling, zoneLayout: layout });
    expect(g.state.judgeRulings?.at(-1)?.oppositeRuneDeckSideRecommendedFor).toBe("p2");
    g.act("p2", { type: "callJudge" });
    official(g, {
      ...ruling,
      callId: g.state.judgeCall!.id,
      zoneLayout: { ...layout, runeDeckSide: other, farthestRuneDepth: null },
    });
    expect(g.state.judgeRulings?.at(-1)?.oppositeRuneDeckSideRecommendedFor).toBeUndefined();
  }
});

it("a physical equipment card must identify its actual host and a buff marker must show the unit's actual buffs", () => {
  const g = new Match();
  g.state = createMatch({ ...config(), level: "competitive" });
  g.start();
  const unit = "ogn-219-298",
    shield = "sfd-033-221",
    rune = "ogn-042-298";
  const board = new RiftboundTestEngine({
    p1: {
      board: [{ cardId: unit, buff: 1 }, { cardId: unit }, { cardId: shield }, { cardId: rune }],
    },
  });
  const [host, other] = board.ids("p1", unit, "board"),
    gear = board.id("p1", shield);
  board.playerOne.power(rune, 1);
  board.playerOne.activate(gear, 0, { targets: [[host]] });
  board.settle({ triggerOrder: "listed" });
  expect(board.state.cards[gear].attachedTo?.id).toBe(host);
  g.state.game = board.state;
  g.act("p2", { type: "callJudge" });
  const ruling = {
    type: "resolveJudgeCall" as const,
    authority: "floorJudge" as const,
    durationMs: 0,
    callId: 1,
  };
  for (const attachedTo of [null, other])
    official(
      g,
      { ...ruling, boardInspection: [{ instance: gear, rotation: 0, attachedTo }] },
      "host",
    );
  for (const buffsShown of [0, 2, null])
    official(
      g,
      { ...ruling, boardInspection: [{ instance: host, rotation: 0, buffsShown }] },
      "buffs",
    );
  official(g, {
    ...ruling,
    boardInspection: [
      { instance: gear, rotation: 0, attachedTo: host },
      { instance: host, rotation: 0, buffsShown: 1 },
    ],
  });
  expect(g.state.game).toEqual(board.state);
});

it("a casual Duel can resume without applying high-OPL zone placement requirements", () => {
  const g = new Match();
  g.state = createMatch({ ...config(), level: "casual" });
  g.start();
  const before = structuredClone(g.state.game);
  g.act("p2", { type: "callJudge" });
  official(g, {
    type: "resolveJudgeCall",
    callId: 1,
    authority: "floorJudge",
    durationMs: 0,
    zoneLayout: {
      player: "p1",
      farthestRuneDepth: 4,
      nearestNonruneDepth: 2,
      mainDeckSide: "right",
      trashSide: "left",
      mainDeckBesideTrash: false,
      runeDeckSide: "right",
      legendSide: "left",
      championSide: "right",
      legendBetweenNonrunesAndChampion: false,
    },
  });
  expect(g.state.judgeRulings?.at(-1)?.oppositeRuneDeckSideRecommendedFor).toBeUndefined();
  expect(g.state.game).toEqual(before);
});

it("Professional Duel preparation requires independent main and rune shuffles by the opponent or an approved judge", () => {
  const g = new Match();
  g.state = createMatch({ ...config(), level: "professional" });
  g.select();
  g.act("p2", { type: "callJudge" });
  const pile = {
    presentedTo: "p2",
    ownerShuffle: "randomized",
    knownPositionAtPresentation: false,
    finalShuffle: "opponent",
    cardsAndSleevesUndamagedAndUnmarked: true,
  } as const;
  const presentation = {
    player: "p1",
    main: pile,
    runes: pile,
    sideboardPresentedTo: "p2",
  } as const;
  const ruling = {
    type: "resolveJudgeCall",
    callId: g.state.judgeCall!.id,
    authority: "floorJudge",
    durationMs: 0,
  } as const;
  for (const section of ["main", "runes"] as const) {
    official(
      g,
      {
        ...ruling,
        openingPresentation: { ...presentation, [section]: { ...pile, finalShuffle: "declined" } },
      },
      "approved judge",
    );
    official(
      g,
      {
        ...ruling,
        openingPresentation: { ...presentation, [section]: { ...pile, finalShuffle: "judge" } },
      },
      "granted",
    );
  }
  official(
    g,
    { ...ruling, openingPresentation: { ...presentation, sideboardPresentedTo: "p1" } },
    "sideboard",
  );
  official(g, {
    ...ruling,
    openingPresentation: {
      ...presentation,
      runes: { ...pile, finalShuffle: "judge", judgeSubstitutionApproved: true },
    },
  });
  expect(g.state.judgeRulings?.at(-1)?.openingPresentation).toEqual({
    gameNumber: 1,
    player: "p1",
  });
  g.begin();
  expect(g.state.game?.phase).toBe("mulligan");
});

it("Competitive Duel permits declining the additional shuffle only after randomizing and presenting both decks", () => {
  const g = new Match();
  g.state = createMatch({ ...config(), level: "competitive" });
  g.select();
  g.act("p1", { type: "callJudge" });
  const pile = {
    presentedTo: "p1",
    ownerShuffle: "randomized",
    knownPositionAtPresentation: false,
    finalShuffle: "declined",
    cardsAndSleevesUndamagedAndUnmarked: true,
  } as const;
  const presentation = {
    player: "p2",
    main: pile,
    runes: pile,
    sideboardPresentedTo: "p1",
  } as const;
  const ruling = {
    type: "resolveJudgeCall",
    callId: g.state.judgeCall!.id,
    authority: "floorJudge",
    durationMs: 0,
  } as const;
  official(
    g,
    {
      ...ruling,
      openingPresentation: {
        ...presentation,
        main: { ...pile, ownerShuffle: "pileCountOnly", finalShuffle: "opponent" },
      },
    },
    "counting alone",
  );
  official(
    g,
    {
      ...ruling,
      openingPresentation: {
        ...presentation,
        runes: { ...pile, knownPositionAtPresentation: true },
      },
    },
    "Randomize",
  );
  official(
    g,
    { ...ruling, openingPresentation: { ...presentation, main: { ...pile, presentedTo: "p2" } } },
    "opponent",
  );
  official(
    g,
    {
      ...ruling,
      openingPresentation: {
        ...presentation,
        runes: { ...pile, cardsAndSleevesUndamagedAndUnmarked: false },
      },
    },
    "damage or marks",
  );
  official(g, { ...ruling, openingPresentation: presentation });
  g.begin();
  g.act("p2", { type: "callJudge" });
  official(
    g,
    { ...ruling, callId: g.state.judgeCall!.id, openingPresentation: presentation },
    "before drawing",
  );
});

for (const requester of ["p1", "p2"] as const) {
  it(`${requester} can request preferred-language Watcher wording for a card outside the match and retain the pending decision`, () => {
    const g = new Match();
    const other = requester === "p1" ? "p2" : "p1";
    if (requester === "p2") g.start();
    const before = structuredClone(g.state.game);
    const request = { cardName: "Gust", language: "Français" };
    g.act(requester, { type: "callJudge", watcherWording: request });
    const callId = g.state.judgeCall!.id;
    const reply = {
      type: "resolveJudgeCall",
      callId,
      authority: "floorJudge",
      durationMs: 70000,
    } as const;
    expect(projectMatch(g.state, requester).judgeCall?.watcherWording).toMatchObject(request);
    expect(projectMatch(g.state, other).judgeCall?.watcherWording).toBeUndefined();
    official(g, reply, "requested language");
    official(
      g,
      { ...reply, watcherAnswer: { language: "English", text: "Different language" } },
      "requested language",
    );
    g.state = JSON.parse(JSON.stringify(g.state));
    // The judge supplies the wording, independently of the installed display locales.
    const text =
      "[Réaction] Renvoyez dans la main de son propriétaire une unité sur un champ de bataille ayant une Force de 3 ou moins.";
    official(g, { ...reply, watcherAnswer: { language: request.language, text } });
    expect(g.state.game).toEqual(before);
    expect(projectMatch(g.state, requester).judgeRulings?.at(-1)?.watcherWording).toEqual({
      ...request,
      requester,
      text,
    });
    expect(projectMatch(g.state, other).judgeRulings?.at(-1)?.watcherWording).toBeUndefined();
    g.act(requester, { type: "appealRuling", rulingId: callId });
    expect(projectMatch(g.state, requester).judgeCall?.watcherWording).toEqual({
      ...request,
      requester,
    });
    official(g, {
      ...reply,
      callId: g.state.judgeCall!.id,
      authority: "headJudge",
      watcherAnswer: { language: request.language, text },
    });
    expect(g.state.judgeCall).toBeUndefined();
    expect(g.state.game).toEqual(before);
  });
}

it("a floor judge may stop play after a scoring error, correct it and leave the ruling open to appeal", () => {
  const g = new Match();
  g.start();
  g.state.game = new RiftboundTestEngine().state;
  const intervention = {
    type: "interveneAsJudge",
    authority: "floorJudge",
    issue: "gameError",
  } as const;
  official(g, { ...intervention, timing: "anticipated" }, "Intervene after");
  official(g, { ...intervention, timing: "occurred" });
  expect(projectMatch(g.state, "p2").judgeCall).toMatchObject({
    caller: "floorJudge",
    observedIssue: "gameError",
  });
  g.reject("p1", { type: "gameAction", action: { type: "endTurn" } }, "paused");
  official(g, {
    type: "correctMissedScore",
    player: "p2",
    incidentId: "missed-hold",
    gameNumber: 1,
    incidentTurn: 1,
    method: "hold",
    confirmedTotal: 1,
  });
  resolve(g, 90000);
  expect(g.state.game!.players.p2.points).toBe(1);
  g.act("p1", { type: "appealRuling", rulingId: 1 });
  resolve(g, 1000, "headJudge");
  g.act("p1", { type: "gameAction", action: { type: "endTurn" } });
  expect(g.state.game!.turnPlayer).toBe("p2");
});
it("a judge observing a missed trigger cannot initiate a pause but can respond to a player calling for help", () => {
  const g = new Match();
  for (const timing of ["anticipated", "occurred"] as const)
    official(
      g,
      { type: "interveneAsJudge", authority: "floorJudge", issue: "missedTrigger", timing },
      "missed trigger",
    );
  g.act("p2", { type: "callJudge" });
  expect(g.state.judgeCall?.caller).toBe("p2");
  resolve(g, 0);
});
it("a floor judge can intervene proactively for unsporting conduct before a player commits an error", () => {
  const g = new Match();
  const before = structuredClone(g.state.selected);
  official(g, {
    type: "interveneAsJudge",
    authority: "floorJudge",
    issue: "unsportingConduct",
    timing: "anticipated",
  });
  g.reject("p2", { type: "selectBattlefield", cardId: fields[1] }, "paused");
  resolve(g, 0);
  expect(g.state.selected).toEqual(before);
  g.select();
});
for (const level of ["casual", "competitive", "professional"] as const) {
  it(`a spectator at ${level} can notify a judge privately and only request a pause where permitted`, () => {
    const g = new Match();
    g.state = createMatch({ ...config(), level });
    g.start();
    const before = structuredClone(g.state.game);
    const report = {
      type: "recordSpectatorAlert",
      issue: "Possible extra card drawn",
      requestPause: false,
    } as const;
    official(g, report);
    expect(g.state.spectatorAlerts?.at(-1)?.issue).toBe(report.issue);
    for (const seat of ["p1", "p2"] as const) {
      expect(JSON.stringify(projectMatch(g.state, seat))).not.toContain(report.issue);
      expect(projectMatch(g.state, seat).spectatorPauseRequested).toBeUndefined();
    }
    if (level === "professional") {
      official(g, { ...report, requestPause: true }, "only alert");
      expect(g.state.spectatorAlerts).toHaveLength(1);
      official(g, {
        type: "interveneAsJudge",
        authority: "floorJudge",
        issue: "policyViolation",
        timing: "occurred",
      });
    } else {
      official(g, { ...report, requestPause: true });
      expect(projectMatch(g.state, "p1").spectatorPauseRequested).toBe(true);
      expect(g.state.judgeCall).toBeUndefined();
      g.act("p2", { type: "callJudge" });
    }
    expect(g.state.spectatorPauseRequested).toBeUndefined();
    expect(g.state.game).toEqual(before);
    const seat = g.state.game!.priority;
    g.reject(seat, { type: "gameAction", action: { type: "mulligan", cards: [] } }, "paused");
    resolve(g, 0);
    g.act(seat, { type: "gameAction", action: { type: "mulligan", cards: [] } });
  });
}

it("a private hand bluff to the opponent still requires a complete truthful hand when the judge asks", () => {
  const g = new Match();
  g.start();
  g.state.game = new RiftboundTestEngine(
    { p1: { hand: ["unl-007-219", "unl-007-219", "ogn-077-298"] } },
    fields.slice(0, 2),
  ).state;
  const hand = g.state.game.players.p1.hand;
  g.act("p1", {
    type: "answerGameQuestion",
    statement: { subject: "ownHandContains", cardName: "Smite", answer: false },
  });
  g.act("p2", { type: "callJudge" });
  official(g, { type: "requestHandDisclosure", callId: 1, player: "p1" });
  const answer = { type: "answerJudgeHandInquiry" as const, callId: 1, cards: hand };
  g.reject("p2", answer, "No unanswered");
  g.reject("p1", { ...answer, callId: 2 }, "No unanswered");
  for (const cards of [
    hand.slice(1),
    [hand[0], hand[0], hand[2]],
    [...hand.slice(0, 2), "unknown"],
  ])
    g.reject("p1", { ...answer, cards }, "complete current hand");
  const publicCall = projectMatch(g.state, "p2").judgeCall;
  expect(publicCall).not.toHaveProperty("handInquiries");
  g.act("p1", { ...answer, cards: [...hand].reverse() });
  expect(g.state.judgeCall?.handInquiries?.p1?.cards).toEqual([
    "unl-007-219",
    "unl-007-219",
    "ogn-077-298",
  ]);
  expect(projectMatch(g.state, "p2").judgeCall).toEqual(publicCall);
  g.state = JSON.parse(JSON.stringify(g.state));
  resolve(g, 0);
  expect(projectMatch(g.state, "p2").judgeRulings?.[0]).not.toHaveProperty("handInquiries");
  expect(projectMatch(g.state, "p2").opponentLastShown).toBeUndefined();
  expect(projectMatch(g.state, "p1").judgeRulings?.[0].handInquiries?.p1?.cards).toHaveLength(3);
});

it("a player with an empty hand can answer the judge privately and only once", () => {
  const g = new Match();
  g.start();
  g.state.game = new RiftboundTestEngine(
    { p1: { hand: [] }, p2: { hand: [] } },
    fields.slice(0, 2),
  ).state;
  g.act("p1", { type: "callJudge" });
  for (const player of ["p1", "p2"] as const)
    official(g, { type: "requestHandDisclosure", callId: 1, player });
  for (const player of ["p1", "p2"] as const) {
    const answer = { type: "answerJudgeHandInquiry" as const, callId: 1, cards: [] };
    g.act(player, answer);
    g.reject(player, answer, "No unanswered");
    expect(projectMatch(g.state, player).judgeCall?.handInquiries).toEqual({
      [player]: { cards: [] },
    });
  }
});

it("a judge can privately follow up an incomplete account of play and preserve both answers in the ruling", () => {
  const g = new Match();
  g.start();
  const before = structuredClone(g.state.game);
  g.act("p1", { type: "callJudge" });
  const ask = {
    type: "askJudgeQuestion" as const,
    callId: 1,
    player: "p2" as const,
    question: "What did you see when the card was revealed?",
  };
  official(g, ask);
  const reply = {
    type: "answerJudgeQuestion" as const,
    callId: 1,
    questionNumber: 1,
    answer: "I saw a card.",
  };
  const assess = {
    type: "assessJudgeAnswer" as const,
    callId: 1,
    player: "p2" as const,
    questionNumber: 1,
    assessment: "incomplete" as const,
  };
  official(g, assess, "awaiting review");
  g.reject("p1", reply, "unanswered question");
  g.act("p2", reply);
  official(g, assess);
  g.reject("p2", { ...reply, answer: "Rewritten account" }, "unanswered question");
  official(g, { ...ask, question: "Which card did you see?" });
  g.act("p2", { ...reply, questionNumber: 2, answer: "Smite." });
  official(g, { ...assess, questionNumber: 2, assessment: "complete" });
  expect(projectMatch(g.state, "p1").judgeCall).not.toHaveProperty("questions");
  g.state = JSON.parse(JSON.stringify(g.state));
  resolve(g, 0);
  expect(g.state.judgeRulings?.[0].questions?.p2?.map((q) => [q.answer, q.assessment])).toEqual([
    ["I saw a card.", "incomplete"],
    ["Smite.", "complete"],
  ]);
  expect(projectMatch(g.state, "p1").judgeRulings?.[0]).not.toHaveProperty("questions");
  expect(g.state.game).toEqual(before);
});

it("judge interviews keep the two players' accounts independent and reject replies from a previous call", () => {
  const g = new Match();
  g.act("p1", { type: "callJudge" });
  for (const player of ["p1", "p2"] as const) {
    official(g, { type: "askJudgeQuestion", callId: 1, player, question: "Who cut the deck?" });
    g.act(player, { type: "answerJudgeQuestion", callId: 1, questionNumber: 1, answer: player });
    expect(Object.keys(projectMatch(g.state, player).judgeCall?.questions ?? {})).toEqual([player]);
  }
  official(g, {
    type: "assessJudgeAnswer",
    callId: 1,
    player: "p2",
    questionNumber: 1,
    assessment: "dishonest",
  });
  resolve(g, 0);
  g.act("p2", { type: "appealRuling", rulingId: 1 });
  official(g, {
    type: "askJudgeQuestion",
    callId: 2,
    player: "p2",
    question: "What happened before the cut?",
  });
  g.reject(
    "p2",
    { type: "answerJudgeQuestion", callId: 1, questionNumber: 1, answer: "Earlier reply" },
    "unanswered question",
  );
  g.act("p2", {
    type: "answerJudgeQuestion",
    callId: 2,
    questionNumber: 1,
    answer: "The deck was shuffled.",
  });
  resolve(g, 0, "headJudge");
  expect(projectMatch(g.state, "p1").judgeRulings?.[1]).not.toHaveProperty("questions");
});
