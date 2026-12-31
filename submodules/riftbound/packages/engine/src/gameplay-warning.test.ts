import { expect, it } from "vitest";
import {
  RiftboundTestEngine,
  projectGame,
  assessGameplayIncident,
  createStandardEvent,
  createStandardEventMatch,
  selectStandardEventDeck,
  startStandardEvent,
} from "./index.ts";
import type { GameplayFinding, PlayerId } from "./index.ts";
import { Match, deck } from "./match-test-helpers.ts";

function tournament(level: "casual" | "competitive" | "professional") {
  let event = createStandardEvent(["A", "B", "C"], level);
  for (const id of ["A", "B", "C"]) event = selectStandardEventDeck(event, id, deck(), true);
  event = startStandardEvent(event);
  const m = new Match();
  function pair(seats: [string, string]) {
    m.state = createStandardEventMatch(event, seats, {
      seed: 3,
      bestOf: 3,
      designatedPlayer: "p1",
    });
    m.start();
  }
  pair(["A", "B"]);
  return {
    m,
    pair,
    get event() {
      return event;
    },
    report(player: PlayerId, finding: GameplayFinding) {
      const result = assessGameplayIncident(
        event,
        m.state,
        player,
        String((event.gameplayIncidents?.length ?? 0) + 1),
        finding,
      );
      m.state = result.match;
      event = result.event;
      return event.gameplayIncidents!.at(-1)!.penalty;
    },
  };
}
it("an opponent can miss a beneficial trigger without a warning but must report missed conquest scoring", () => {
  const t = tournament("competitive");
  expect(t.report("p1", { category: "missedTrigger", mandatory: true, advantage: "none" })).toBe(
    "none",
  );
  for (const [overlooked, calledImmediately, expected] of [
    ["beneficialTrigger", false, "none"],
    ["holdOrConquerScore", true, "none"],
    ["holdOrConquerScore", false, "warning"],
  ] as const)
    expect(t.report("p2", { category: "failureToMaintain", overlooked, calledImmediately })).toBe(
      expected,
    );
  expect(t.m.state.wins).toEqual({ p1: 0, p2: 0 });
});
it("only an obvious advantage upgrades a missed draw or a missed mandatory trigger", () => {
  const t = tournament("casual");
  for (const advantage of ["none", "ambiguous", "obvious"] as const) {
    expect(t.report("p1", { category: "missedDraw", advantage })).toBe(
      advantage === "obvious" ? "warning" : "none",
    );
    expect(t.report("p2", { category: "missedTrigger", mandatory: true, advantage })).toBe(
      advantage === "obvious" ? "warning" : "none",
    );
  }
  expect(
    t.report("p2", { category: "missedTrigger", mandatory: false, advantage: "obvious" }),
  ).toBe("none");
});
it("failure to maintain never contributes to automatic upgrades even across professional pairings", () => {
  const t = tournament("professional");
  const finding = {
    category: "failureToMaintain",
    overlooked: "otherGameplayError",
    calledImmediately: false,
  } as const;
  for (let i = 0; i < 6; i++) expect(t.report("p1", finding)).toBe("warning");
  t.pair(["C", "A"]);
  expect(t.report("p2", { category: "generalError" })).toBe("warning");
  expect(t.report("p2", finding)).toBe("warning");
  expect(t.m.state.results).toEqual([]);
  expect(t.report("p2", { ...finding, headJudgeOrdersGameLoss: true })).toBe("gameLoss");
  expect(t.m.state.wins).toEqual({ p1: 1, p2: 0 });
});
it("the third warning in one category follows the entrant across tables and seats", () => {
  const t = tournament("casual");
  expect(t.report("p1", { category: "generalError" })).toBe("warning");
  expect(t.report("p2", { category: "generalError" })).toBe("warning");
  t.pair(["C", "A"]);
  expect(t.report("p2", { category: "generalError" })).toBe("warning");
  expect(t.report("p2", { category: "generalError" })).toBe("gameLoss");
  expect(t.m.state.results.at(-1)).toMatchObject({ winner: "p1", reason: "gameLoss" });
  expect(() =>
    assessGameplayIncident(t.event, t.m.state, "p2", "4", { category: "generalError" }),
  ).toThrow("new event incident");
});
for (const [level, threshold] of [
  ["competitive", 6],
  ["professional", 5],
] as const)
  it(`the ${level} event awards a game loss on eligible warning ${threshold} across categories`, () => {
    const t = tournament(level);
    const categories = [
      "lookingAtExtraCards",
      "channelingTooManyRunes",
      "mispayment",
      "drawingExtraCards",
      "mulliganProcedureError",
      "generalError",
    ] as const;
    for (let i = 0; i < threshold; i++)
      expect(t.report("p1", { category: categories[i] })).toBe(
        i + 1 === threshold ? "gameLoss" : "warning",
      );
    expect(t.m.state.wins).toEqual({ p1: 0, p2: 1 });
  });

it("issues a warning for channeling too few runes only when the judge finds an obvious advantage", () => {
  const t = tournament("competitive");
  expect(t.report("p1", { category: "tooFewRunes", advantage: "none" })).toBe("none");
  expect(t.report("p1", { category: "tooFewRunes", advantage: "ambiguous" })).toBe("none");
  expect(t.report("p1", { category: "tooFewRunes", advantage: "obvious" })).toBe("warning");
  expect(t.m.state.results).toHaveLength(0);
});

for (const zone of ["hand", "deck"] as const) {
  it(`restores the identified card from the ${zone} to its original hidden slot without hiding it again`, () => {
    const t = tournament("competitive");
    const fixture = new RiftboundTestEngine({
      p1: {
        [zone]: ["ogn-083-298"],
        board: [{ cardId: "ogn-049-298", location: "battlefield:0" }],
      },
    });
    const game = fixture.state;
    game.turn = 3;
    t.m.state.game = game;
    const id = game.players.p1[zone][0];
    const recovered = {
      card: { id, version: game.cards[id].version },
      location: "battlefield:0",
      hiddenTurn: 2,
    } as const;
    const removal = { gameNumber: 1, incidentTurn: 3, recovered };
    expect(t.report("p1", { category: "facedownCardError", removal })).toBe("warning");
    const corrected = t.m.state.game!;
    expect(corrected.cards[id]).toMatchObject({
      zone: "hidden",
      location: "battlefield:0",
      hiddenTurn: 2,
    });
    expect(corrected.players.p1[zone]).not.toContain(id);
    expect(game.players.p1[zone]).toContain(id);
    expect(corrected.events).toEqual(game.events);
    expect(projectGame(corrected, "p2").hidden[0]).not.toHaveProperty("cardId");
    expect(() => t.report("p1", { category: "facedownCardError", removal })).toThrow(
      "Identify the recovered card",
    );
    expect(t.event.gameplayIncidents).toHaveLength(1);
  });
}
it("awards the game to the opponent for an unrecoverable removal or a removal caught on a later turn", () => {
  for (const incidentTurn of [2, 3]) {
    const t = tournament("casual");
    const game = t.m.state.game!;
    game.turn = 3;
    const id = game.players.p1.hand[0];
    const recovered =
      incidentTurn === 3
        ? null
        : {
            card: { id, version: game.cards[id].version },
            location: "battlefield:0" as const,
            hiddenTurn: 1,
          };
    expect(
      t.report("p1", {
        category: "facedownCardError",
        removal: { gameNumber: 1, incidentTurn, recovered },
      }),
    ).toBe("gameLoss");
    expect(t.m.state.results).toMatchObject([{ winner: "p2", reason: "gameLoss" }]);
  }
});

function illegalHide(hand: string[], seed = 42) {
  const t = tournament("competitive");
  const fixture = new RiftboundTestEngine({
    p1: {
      hand: ["ogn-049-298", ...hand],
      board: [{ cardId: "ogn-049-298", location: "battlefield:0" }],
    },
  });
  const game = fixture.state;
  // The judge is reconstructing a physical play that the normal hide action rejects.
  const [id] = game.players.p1.hand.splice(0, 1);
  const card = game.cards[id];
  Object.assign(card, { zone: "hidden", location: "battlefield:0", hiddenTurn: 1 });
  game.rng = seed;
  t.m.state.game = game;
  return {
    t,
    game,
    id,
    addition: { gameNumber: 1, originalZone: "hand" as const, card: { id, version: card.version } },
  };
}

it("returns an immediately self-reported illegal hide without using a legal replacement", () => {
  const { t, game, id, addition } = illegalHide(["ogn-083-298"]);
  expect(
    t.report("p1", {
      category: "facedownCardError",
      addition: { ...addition, discovery: "immediateSelfReport" },
    }),
  ).toBe("warning");
  const after = t.m.state.game!;
  expect(after.players.p1.hand).toEqual([...game.players.p1.hand, id]);
  expect(after.cards[id].zone).toBe("hand");
  expect(after.rng).toBe(game.rng);
  expect(projectGame(after, "p2").hidden).toHaveLength(0);
  expect(game.cards[id].zone).toBe("hidden");
});

it("after further actions replaces the illegal hide at random using only legal cards from its original hand", () => {
  const outcomes: string[] = [];
  for (const seed of [42, 12345, 42]) {
    const { t, game, id, addition } = illegalHide(
      ["ogn-049-298", "ogn-083-298", "ogn-057-298"],
      seed,
    );
    game.turn = 2;
    expect(
      t.report("p1", {
        category: "facedownCardError",
        addition: { ...addition, discovery: "afterFurtherActions" },
      }),
    ).toBe("warning");
    const after = t.m.state.game!;
    const hidden = Object.values(after.cards).filter((c) => c.zone === "hidden");
    expect(hidden).toHaveLength(1);
    const replacement = hidden[0];
    expect(game.players.p1.hand).toContain(replacement.id);
    expect(["ogn-083-298", "ogn-057-298"]).toContain(replacement.cardId);
    expect(replacement).toMatchObject({ hiddenTurn: 1, location: "battlefield:0" });
    expect(after.players.p1.hand).toContain(id);
    expect(after.players.p1.hand).not.toContain(replacement.id);
    expect(projectGame(after, "p2").hidden[0]).not.toHaveProperty("cardId");
    expect(after.events.filter((e) => e.type === "revealed").map((e) => e.card)).toEqual([id]);
    outcomes.push(replacement.cardId);
  }
  expect(outcomes[2]).toBe(outcomes[0]);
  expect(outcomes[1]).not.toBe(outcomes[0]);
});

it("awards a game loss when the original hand gained an unknown card or contains no legal substitute", () => {
  for (const discovery of ["unknownCardAdded", "afterFurtherActions"] as const) {
    const { t, addition } = illegalHide(
      discovery === "unknownCardAdded" ? ["ogn-083-298"] : ["ogn-049-298"],
    );
    expect(
      t.report("p1", { category: "facedownCardError", addition: { ...addition, discovery } }),
    ).toBe("gameLoss");
    expect(t.m.state.results).toMatchObject([{ winner: "p2", reason: "gameLoss" }]);
  }
});

it("returns a self-reported chosen champion to the champion zone without taking a replacement from hand", () => {
  const t = tournament("casual");
  const game = t.m.state.game!;
  const id = game.players.p1.chosenChampion!;
  const card = game.cards[id];
  Object.assign(card, { zone: "hidden", location: "battlefield:0", hiddenTurn: 1 });
  const addition = {
    gameNumber: 1,
    card: { id, version: card.version },
    originalZone: "champion",
    discovery: "immediateSelfReport",
  } as const;
  expect(t.report("p1", { category: "facedownCardError", addition })).toBe("warning");
  const corrected = t.m.state.game!;
  expect(corrected.players.p1.chosenChampion).toBe(id);
  expect(corrected.cards[id].zone).toBe("champion");
  expect(corrected.players.p1.hand).toEqual(game.players.p1.hand);
  expect(corrected.cards[id].location).toBeUndefined();
});

it("cannot substitute a Hidden card from hand at a battlefield without a legal hidden slot", () => {
  const { t, game, addition } = illegalHide(["ogn-083-298"]);
  game.battlefields[0].controller = "p2";
  expect(
    t.report("p1", {
      category: "facedownCardError",
      addition: { ...addition, discovery: "afterFurtherActions" },
    }),
  ).toBe("gameLoss");
  expect(t.m.state.results).toMatchObject([{ winner: "p2", reason: "gameLoss" }]);
});

type TriggerReport = Extract<GameplayFinding, { category: "missedTrigger" }>;
type TriggerRecord = NonNullable<TriggerReport["acknowledgement"]>;
function missed(
  observations: TriggerRecord["observations"],
  timing: TriggerRecord["timing"] = "ordinary",
): TriggerReport {
  return {
    category: "missedTrigger",
    mandatory: true,
    advantage: "obvious",
    acknowledgement: { timing, observations },
  };
}
const nextAction = { type: "nextGameAction" } as const;
const acknowledged = { type: "acknowledged", player: "p1" } as const;

it("a single legal choice opens the acknowledgement window and the next game action closes it", () => {
  const t = tournament("competitive");
  const choose = { type: "requiredChoice", legalChoices: 1 } as const;
  for (const trace of [
    [nextAction, choose],
    [choose, acknowledged, nextAction],
    [{ type: "requiredChoice", legalChoices: 0 } as const, nextAction],
  ])
    expect(() => t.report("p1", missed(trace))).toThrow("do not establish a missed trigger");
  expect(t.event.gameplayIncidents ?? []).toEqual([]);
  expect(
    t.report(
      "p1",
      missed([choose, { type: "acknowledged", player: "p2" }, nextAction, acknowledged]),
    ),
  ).toBe("warning");
  expect(t.event.gameplayIncidents).toMatchObject([{ entrant: "A", penalty: "warning" }]);
});

it("Jhin's movement resource gain has an acknowledgement deadline even before the resources are spent", () => {
  const game = new RiftboundTestEngine({ p1: { board: [{ cardId: "unl-022-219" }] } });
  const before = game.playerOne.state;
  game.playerOne.move([game.id("p1", "unl-022-219")], "battlefield:0");
  const after = game.playerOne.state;
  for (const [resource, initial, final] of [
    ["energy", before.energy, after.energy],
    ["power", before.power.universal ?? 0, after.power.universal ?? 0],
  ] as const) {
    expect(final).toBe(initial + 1);
    const t = tournament("competitive");
    const gain = { type: "resource", resource, before: initial, after: final } as const;
    expect(() => t.report("p1", missed([gain, acknowledged, nextAction]))).toThrow(
      "do not establish",
    );
    expect(t.report("p1", { ...missed([gain, nextAction]), advantage: "none" })).toBe("none");
    expect(t.event.gameplayIncidents).toHaveLength(1);
  }
});

it("nonlethal damage leaves the window open until a zone change or a different observable effect", () => {
  const t = tournament("competitive");
  const stayed = { type: "zone", before: "board", after: "board" } as const;
  const lethal = { type: "zone", before: "board", after: "trash" } as const;
  expect(() => t.report("p1", missed([stayed, nextAction, nextAction]))).toThrow(
    "do not establish",
  );
  expect(() =>
    t.report("p1", missed([stayed, nextAction, lethal, acknowledged, nextAction])),
  ).toThrow("do not establish");
  expect(t.report("p1", missed([stayed, nextAction, lethal, nextAction]))).toBe("warning");
});

it("a first Beginning Phase trigger can still be acknowledged after another action until that turn ends", () => {
  const t = tournament("competitive");
  const timing = "startOfEachPlayersFirstBeginningPhase";
  const gain = { type: "resource", resource: "xp", before: 0, after: 1 } as const;
  const end = { type: "turnEnded" } as const;
  expect(() => t.report("p1", missed([gain, nextAction, acknowledged, end], timing))).toThrow(
    "do not establish",
  );
  expect(t.report("p1", missed([gain, nextAction, end, acknowledged], timing))).toBe("warning");
});
