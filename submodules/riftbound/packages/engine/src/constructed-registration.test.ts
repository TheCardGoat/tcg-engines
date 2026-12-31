import { garenTestDeck } from "./test-fixtures.ts";
import { releasedStandardSets } from "./standard-sets.ts";
import { remedyRoundCycleCompleted, tournamentRoundCycle } from "./round-cycle.ts";
import { describe, expect, it } from "vitest";
import { getGameplayCard, implementedCards } from "@tcg/riftbound-cards/gameplay";
import { hasAnyCardKind, riftboundConstructedBan } from "@tcg/riftbound-types";
import {
  adjudicateTeamGame,
  confirmTeamPresentations,
  matchesTeamControllerRelation,
  resolveTeamBattlefieldControl,
  resolveTeamUnitMove,
  standardMoveTeamUnits,
  passTeamShowdownFocus,
  assignTeamCombatDamage,
  chooseTeamCombatRecall,
  chooseTeamTideturnerTarget,
  resolveTeamTideturnerTrigger,
  passTeamChainPriority,
  reactWithTeamFlash,
  playTeamRetreat,
  playTeamChosenChampion,
  activateTeamMoveAbility,
  inviteTeamPlay,
  hideTeamTideturner,
  playTeamHiddenTideturner,
  resolveTeamSyrenFromHand,
  resolveTeamSyrenAbility,
  resolveTeamUnforgivenAbility,
  resolveTeamUnitFromHand,
  beginNextTeamScoringStep,
  chooseTeamBurnoutOpponent,
  resolveTeamPointChange,
  teamPointsForPlayer,
  chooseTeamStartingSeat,
  startTeamRoundClock,
  confirmTeamSideboard,
  concedeTeamGame,
  createTeamMatch,
  mulliganTeamHand,
  showTeamHand,
  communicateInTeamMatch,
  projectTeamMessages,
  projectTeamHands,
  createGame,
  deckIssues,
  registerTeamMatch,
  prepareTeamBattlefields,
} from "./index.ts";
import type {
  OpeningPresentation,
  DeckList,
  TeamSeat,
  TeamMatchState,
  TeamLocation,
} from "./index.ts";
const legend = "ogn-257-298",
  champion = "ogn-151-298";
const copyError =
  "At most three copies of each full card name, including chosen champion and sideboard";
const available = [
  ...new Map(
    implementedCards
      .filter(
        (card) =>
          hasAnyCardKind(card, ["unit", "gear", "spell"]) &&
          !card.token &&
          !card.signature &&
          card.name !== getGameplayCard(champion).name &&
          !card.behavior?.keywords?.unique &&
          card.domains.every((domain) => getGameplayCard(legend).domains.includes(domain)) &&
          !riftboundConstructedBan(card.name, "standard"),
      )
      .map((card) => [card.name, card.id]),
  ).values(),
];
function deck(): DeckList {
  return {
    legend,
    champion,
    main: available.slice(0, 13).flatMap((id) => [id, id, id]),
    runes: [...Array<string>(6).fill("ogn-042-298"), ...Array<string>(6).fill("ogn-126-298")],
    battlefields: ["ogn-278-298", "ogn-280-298", "ogn-297-298"],
  };
}
const banned: readonly [string, string][] = [
  ["ogn-026-298", "Brynhir Thundersong"],
  ["ogn-077-298", "Zhonya's Hourglass"],
  ["ogn-160-298", "Dazzling Aurora"],
  ["ogn-194-298", "Nocturne, Horrifying"],
  ["ogn-195-298", "Rhasa the Sunderer"],
  ["ogn-242-298", "Baited Hook"],
  ["rad-043-167", "Riven, Broken Blade"],
  ["rad-043a-167", "Riven, Broken Blade"],
  ["sfd-048-221", "Stellacorn Herder"],
  ["sfd-207-221", "Emperor's Dais"],
  ["unl-215-219", "Star Spring"],
  ["ogn-110-298", "Ekko, Recurrent"],
  ["ogn-177-298", "Stealthy Pursuer"],
  ["ogn-182-298", "Scrapheap"],
  ["ogn-183-298", "Stacked Deck"],
  ["sfd-020-221", "Draven, Vanquisher"],
  ["sfd-020a-221", "Draven, Vanquisher"],
  ["sfd-122-221", "Called Shot"],
  ["ogn-276-298", "Aspirant's Climb"],
  ["ogn-284-298", "Obelisk of Power"],
  ["ogn-285-298", "Reaver's Row"],
  ["ogn-290-298", "The Arena's Greatest"],
  ["ogn-292-298", "The Dreaming Tree"],
];
// Current Tournament Rules 601 and November 23 Rules Hub ban list.
// https://playriftbound.com/en-us/rules-hub/
describe("official Constructed registration", () => {
  it("separates both players' registered components and permits a single-domain rune deck", () => {
    const lists = [{ ...deck(), runes: Array<string>(12).fill("ogn-042-298") }, deck()] as const;
    const fields: [string, string] = [lists[0].battlefields[1], lists[1].battlefields[2]];
    const state = createGame({ players: [...lists], battlefields: fields, seed: 7 });
    for (const [index, owner] of (["p1", "p2"] as const).entries()) {
      const list = lists[index];
      const player = state.players[owner];
      const owned = Object.values(state.cards).filter((card) => card.owner === owner);
      expect(owned.filter((card) => card.zone === "legend").map((card) => card.cardId)).toEqual([
        list.legend,
      ]);
      expect(state.cards[player.chosenChampion!]).toMatchObject({
        owner,
        cardId: list.champion,
        zone: "champion",
      });
      expect(player.hand).toHaveLength(4);
      expect([...player.deck, ...player.hand].map((id) => state.cards[id].cardId).sort()).toEqual(
        [...list.main].sort(),
      );
      expect(player.runeDeck.map((id) => state.cards[id].cardId).sort()).toEqual(
        [...list.runes].sort(),
      );
      expect(
        state.battlefields.filter((field) => field.owner === owner).map((field) => field.cardId),
      ).toEqual([fields[index]]);
    }
  });
  it("shuffles each seat's main and rune decks separately before the opening hand", () => {
    const list = deck();
    const opening = (seed: number) => createGame({ players: [list, list], seed });
    const first = opening(7);
    expect(opening(7)).toEqual(first);
    const second = opening(19);
    for (const owner of ["p1", "p2"] as const) {
      const orders = [first, second].map((state) => {
        const player = state.players[owner];
        expect(player.trash).toEqual([]);
        expect(
          Object.values(state.cards).filter(
            (card) => card.owner === owner && card.zone === "board",
          ),
        ).toEqual([]);
        const main = [...player.hand, ...player.deck].map((id) => state.cards[id].cardId);
        const runes = player.runeDeck.map((id) => state.cards[id].cardId);
        expect([...main].sort()).toEqual([...list.main].sort());
        expect([...runes].sort()).toEqual([...list.runes].sort());
        return { main, runes };
      });
      expect(orders[0].main).not.toEqual(orders[1].main);
      expect(orders[0].runes).not.toEqual(orders[1].runes);
    }
  });
  it("rejects undersized, oversized, foreign-domain and non-rune registrations at game creation", () => {
    const list = deck();
    const cases: [string[], string][] = [
      [list.runes.slice(1), "Rune deck requires exactly 12 runes"],
      [[...list.runes, list.runes[0]], "Rune deck requires exactly 12 runes"],
      [["ogn-007-298", ...list.runes.slice(1)], "Outside legend domain identity"],
      [[champion, ...list.runes.slice(1)], "Rune deck may contain only runes"],
    ];
    for (const [runes, reason] of cases)
      expect(() => createGame({ players: [list, { ...list, runes }], seed: 7 })).toThrow(reason);
  });
  it("accepts a complete Standard registration and instantiates no sideboard cards", () => {
    const list = { ...deck(), sideboard: available.slice(13, 23) };
    expect(list.main).toHaveLength(39);
    expect(list.sideboard).toHaveLength(10);
    expect(deckIssues(list, true, "standard")).toEqual([]);
    const state = createGame({ players: [list, list], seed: 7, format: "standard" });
    expect(state.phase).toBe("mulligan");
    for (const player of ["p1", "p2"] as const) {
      expect(state.players[player].hand).toHaveLength(4);
      expect(state.players[player].deck).toHaveLength(35);
      for (const id of list.sideboard)
        expect(
          Object.values(state.cards).filter((c) => c.owner === player && c.cardId === id),
        ).toEqual([]);
    }
  });
  for (const amount of [38, 40])
    it(`Standard rejects ${amount + 1} main cards including the Chosen Champion`, () => {
      const base = deck(),
        main = amount === 38 ? base.main.slice(0, 38) : [...base.main, available[13]];
      const list = { ...base, main };
      expect(deckIssues(list, true, "standard")).toContain(
        "Standard main deck including chosen champion requires exactly 40 cards",
      );
      expect(() => createGame({ players: [list, deck()], seed: 1, format: "standard" })).toThrow(
        "exactly 40",
      );
    });
  it("Core Rules casual construction permits an oversized deck while Standard requires forty", () => {
    const list = { ...deck(), main: [...deck().main, available[13]] };
    expect(deckIssues(list)).toEqual([]);
    expect(() => createGame({ players: [list, list], seed: 1 })).not.toThrow();
    expect(deckIssues(list, true, "standard")).toContain(
      "Standard main deck including chosen champion requires exactly 40 cards",
    );
  });
  for (let size = 0; size <= 10; size++)
    it(`accepts a ${size}-card sideboard under current Tournament Rule 601.1.c.1`, () => {
      expect(
        deckIssues({ ...deck(), sideboard: available.slice(13, 13 + size) }, true, "standard"),
      ).toEqual([]);
    });
  it("rejects eleven sideboard cards", () => {
    expect(
      deckIssues({ ...deck(), sideboard: available.slice(13, 24) }, true, "standard"),
    ).toContain("Constructed sideboard permits at most 10 cards");
  });
  it("Loose Cannon may choose either Jinx with three of each full name and three Rockets", () => {
    const rebel = "ogn-202-298";
    const demolitionist = "ogn-030-298";
    const rocket = "ogn-252-298";
    const opening = (chosen: string, other: string): DeckList => ({
      ...deck(),
      legend: "ogn-251-298",
      champion: chosen,
      runes: Array<string>(12).fill("ogn-007-298"),
      main: [
        chosen,
        chosen,
        other,
        other,
        other,
        rocket,
        rocket,
        rocket,
        ...[
          "ogn-001-298",
          "ogn-002-298",
          "ogn-003-298",
          "ogn-004-298",
          "ogn-005-298",
          "ogn-006-298",
          "ogn-008-298",
          "ogn-009-298",
          "ogn-010-298",
          "ogn-011-298",
        ].flatMap((id) => [id, id, id]),
        "ogn-012-298",
      ],
    });
    const state = createGame({
      players: [opening(rebel, demolitionist), opening(demolitionist, rebel)],
      format: "standard",
      seed: 7,
    });
    for (const [owner, chosen, other] of [
      ["p1", rebel, demolitionist],
      ["p2", demolitionist, rebel],
    ] as const) {
      const player = state.players[owner];
      const remaining = [...player.deck, ...player.hand].map((id) => state.cards[id].cardId);
      expect(state.cards[player.chosenChampion!]).toMatchObject({
        cardId: chosen,
        owner,
        zone: "champion",
      });
      expect(remaining.filter((id) => id === chosen)).toHaveLength(2);
      expect(remaining.filter((id) => id === other)).toHaveLength(3);
      expect(remaining.filter((id) => id === rocket)).toHaveLength(3);
    }
  });
  it("counts alternate-art Chosen Champions across the Main Deck and sideboard", () => {
    const base = deck(),
      list = {
        ...base,
        main: [...base.main.slice(2), champion, "ogn-151a-298"],
        sideboard: ["ogn-151a-298"],
      };
    expect(deckIssues(list, true, "standard")).toContain(copyError);
    expect(deckIssues({ ...list, sideboard: [] }, true, "standard")).not.toContain(copyError);
  });
  it("counts an ordinary fourth copy in the sideboard", () => {
    expect(deckIssues({ ...deck(), sideboard: [available[0]] }, true, "standard")).toContain(
      copyError,
    );
  });
  it("counts all signature cards across Main Deck and sideboard", () => {
    const base = deck(),
      signature = "ogn-258-298";
    const list = {
      ...base,
      main: [...base.main.slice(3), signature, signature, signature],
      sideboard: [signature],
    };
    expect(deckIssues(list, true, "standard")).toContain("At most three signature cards in total");
    expect(deckIssues(list, true, "standard")).toContain(copyError);
  });
  it("rejects a foreign champion's signature from the sideboard", () => {
    expect(deckIssues({ ...deck(), sideboard: ["ogs-020-024"] }, true, "standard")).toContain(
      "Signature does not match legend: ogs-020-024",
    );
  });
  for (const [id, name] of banned)
    for (const format of ["standard", "2v2"] as const)
      it(`${format} bans ${id} by its full name (${name})`, () => {
        expect(riftboundConstructedBan(getGameplayCard(id).name, format)).toBe(name);
        if (format === "standard") {
          const base = deck(),
            list =
              getGameplayCard(id).kind === "battlefield"
                ? { ...base, battlefields: [id, ...base.battlefields.slice(1)] }
                : { ...base, main: [id, ...base.main.slice(1)] };
          expect(deckIssues(list, true, "standard")).toContain(`Banned in standard: ${name}`);
          expect(() =>
            createGame({ players: [list, deck()], seed: 1, format: "standard" }),
          ).toThrow(`Banned in standard: ${name}`);
        }
      });
  it("Fight or Flight is banned in Standard and permitted by the 2v2 list", () => {
    const card = getGameplayCard("ogn-168-298");
    expect(riftboundConstructedBan(card.name, "standard")).toBe("Fight or Flight");
    expect(riftboundConstructedBan(card.name, "2v2")).toBeUndefined();
  });
  it("the casual Hourglass deck can start but current Standard rejects it", () => {
    const list = { ...deck(), sideboard: ["ogn-077-298"] };
    expect(() => createGame({ players: [list, list], seed: 7 })).not.toThrow();
    expect(() => createGame({ players: [list, list], seed: 7, format: "standard" })).toThrow(
      "Banned in standard: Zhonya's Hourglass",
    );
  });
  it("also rejects a banned card reserved in the sideboard", () => {
    expect(deckIssues({ ...deck(), sideboard: ["sfd-122-221"] }, true, "standard")).toContain(
      "Banned in standard: Called Shot",
    );
  });
  it("applies Wuju Bladesman's additional ban only to the 2v2 format", () => {
    const card = getGameplayCard("ogs-019-024");
    expect(riftboundConstructedBan(card.name, "standard")).toBeUndefined();
    expect(riftboundConstructedBan(card.name, "2v2")).toBe("Wuju Bladesman");
  });
  it("matches official apostrophes and shortened Hub labels without banning other Ekko printings", () => {
    expect(riftboundConstructedBan("The Arena’s Greatest", "standard")).toBe(
      "The Arena's Greatest",
    );
    expect(riftboundConstructedBan("Dreaming Tree", "standard")).toBe("The Dreaming Tree");
    expect(riftboundConstructedBan("Ekko, Boy Who Shattered Time", "standard")).toBeUndefined();
    expect(riftboundConstructedBan("Ekko, Recurrent Impostor", "standard")).toBeUndefined();
  });
  it("keeps banned-card behavior available for casual games", () => {
    const list = { ...deck(), sideboard: ["ogn-168-298"] };
    const errors = deckIssues(list);
    expect(errors.some((error) => error.startsWith("Banned"))).toBe(false);
    expect(getGameplayCard("ogn-168-298").behavior).toBeDefined();
  });
});

it("the Unique limit includes a copy reserved in the sideboard", () => {
  const base = deck(),
    card = "sfd-190-221",
    name = getGameplayCard(card).name;
  const list = { ...base, main: [card, ...base.main.slice(1)] };
  expect(deckIssues(list)).not.toContain(`At most one copy of Unique card: ${name}`);
  expect(deckIssues({ ...list, sideboard: [card] })).toContain(
    `At most one copy of Unique card: ${name}`,
  );
});

describe("Deckbuilding Primer's rules, distinguished from strategic advice", () => {
  it("requires a Legend and a matching Champion Unit", () => {
    expect(deckIssues({ ...deck(), legend: champion })).toContain("Legend must be a legend card");
    for (const other of ["ogs-004-024", "ogn-219-298"])
      expect(deckIssues({ ...deck(), champion: other })).toContain(
        "Chosen champion must match the legend's champion tag",
      );
  });
  for (const chosen of ["ogn-078-298", "ogn-151-298"])
    it(`Blind Monk may choose ${chosen} as the guaranteed starting champion`, () => {
      const base = deck();
      const list = {
        ...base,
        champion: chosen,
        main: base.main.map((id) =>
          getGameplayCard(id).name === getGameplayCard(chosen).name ? available[13] : id,
        ),
      };
      expect(deckIssues(list, true, "standard")).toEqual([]);
      const state = createGame({ players: [list, list], seed: 1, format: "standard" });
      for (const player of ["p1", "p2"] as const) {
        const chosenId = state.players[player].chosenChampion;
        expect(chosenId).toBeDefined();
        expect(state.cards[chosenId!]).toMatchObject({
          cardId: chosen,
          zone: "champion",
          owner: player,
        });
      }
    });
  it("allows other matching-domain champion units in the Main Deck", () => {
    const others = ["ogs-004-024", "ogn-078-298", champion];
    const names = new Set(others.map((id) => getGameplayCard(id).name));
    const pool = available.filter((id) => !names.has(getGameplayCard(id).name));
    const list = {
      ...deck(),
      main: [...pool.slice(0, 12).flatMap((id) => [id, id, id]), ...others],
    };
    expect(deckIssues(list, true, "standard")).toEqual([]);
  });
  it("requires every domain on Main Deck and sideboard cards to belong to the Legend", () => {
    for (const card of ["ogn-219-298", "unl-184-219"]) {
      expect(deckIssues({ ...deck(), main: [card, ...deck().main.slice(1)] })).toContain(
        `Outside legend domain identity: ${card}`,
      );
      expect(deckIssues({ ...deck(), sideboard: [card] })).toContain(
        `Outside legend domain identity: ${card}`,
      );
    }
  });
  for (const calm of [6, 8, 12])
    it(`permits a ${calm}/${12 - calm} Rune Deck split; six/six is advice`, () => {
      const list = {
        ...deck(),
        runes: [
          ...Array<string>(calm).fill("ogn-042-298"),
          ...Array<string>(12 - calm).fill("ogn-126-298"),
        ],
      };
      expect(deckIssues(list, true, "standard")).toEqual([]);
    });
  for (const amount of [11, 13])
    it(`rejects ${amount} runes`, () => {
      expect(deckIssues({ ...deck(), runes: Array<string>(amount).fill("ogn-042-298") })).toContain(
        "Rune deck requires exactly 12 runes",
      );
    });
  it("rejects a rune outside the Legend's identity", () => {
    expect(deckIssues({ ...deck(), runes: ["ogn-007-298", ...deck().runes.slice(1)] })).toContain(
      "Outside legend domain identity: ogn-007-298",
    );
  });
  it("does not permit runes in the Main Deck or sideboard, or units in the Rune Deck", () => {
    expect(deckIssues({ ...deck(), main: ["ogn-042-298", ...deck().main.slice(1)] })).toContain(
      "Invalid main deck card: ogn-042-298",
    );
    expect(deckIssues({ ...deck(), sideboard: ["ogn-042-298"] })).toContain(
      "Invalid sideboard card: ogn-042-298",
    );
    expect(deckIssues({ ...deck(), runes: [champion, ...deck().runes.slice(1)] })).toContain(
      "Rune deck may contain only runes",
    );
  });
  it("requires three differently named battlefields without imposing a domain on colorless fields", () => {
    expect(deckIssues(deck(), true, "standard")).toEqual([]);
    expect(deckIssues({ ...deck(), battlefields: deck().battlefields.slice(0, 2) })).toContain(
      "Duel deck requires three battlefields",
    );
    expect(
      deckIssues({ ...deck(), battlefields: ["ogn-278-298", "ogn-278-298", "ogn-297-298"] }),
    ).toContain("Battlefields must have different names");
  });
  it("does not make suggested unit, interactive-spell, or signature quantities mandatory", () => {
    const spells = available.filter((id) => getGameplayCard(id).kind === "spell");
    expect(spells.length).toBeGreaterThanOrEqual(13);
    const list = { ...deck(), main: spells.slice(0, 13).flatMap((id) => [id, id, id]) };
    expect(deckIssues(list, true, "standard")).toEqual([]);
    expect(() => createGame({ players: [list, list], seed: 1, format: "standard" })).not.toThrow();
  });
});

describe("constructed Magma Chamber opening", () => {
  function seats(): Record<TeamSeat, DeckList> {
    const lee = { ...deck(), battlefields: ["ogn-278-298", "ogn-280-298", "rad-164-167"] };
    const jinx = {
      legend: "ogn-251-298",
      champion: "ogn-030-298",
      main: Array<string>(39).fill("ven-097-166"),
      runes: Array<string>(12).fill("ogn-166-298"),
      battlefields: ["ogn-281-298", "ogn-282-298", "ogn-283-298"],
    };
    return {
      team1A: lee,
      team2A: structuredClone(lee),
      team1B: jinx,
      team2B: structuredClone(jinx),
    };
  }

  function keepAll(state: TeamMatchState): TeamMatchState {
    while (state.phase === "mulligan") state = mulliganTeamHand(state, state.mulliganSeat, []);
    return state;
  }

  function presentation(owner: TeamSeat, opponent: TeamSeat): OpeningPresentation<TeamSeat> {
    const pile = {
      presentedTo: opponent,
      ownerShuffle: "randomized",
      knownPositionAtPresentation: false,
      finalShuffle: "opponent",
      cardsAndSleevesUndamagedAndUnmarked: true,
    } as const;
    return { player: owner, main: pile, runes: pile, sideboardPresentedTo: opponent };
  }

  it("Professional team shuffles pair four opponents before dealing and repeat after a drawn game", () => {
    const registered = createTeamMatch(seats(), 1, 3, undefined, undefined, "professional");
    const pending = chooseTeamStartingSeat(registered, "team1A", "team2B");
    expect(projectTeamHands(pending, "team2B")).toEqual([]);
    const reports = [
      presentation("team1A", "team2B"),
      presentation("team2A", "team1B"),
      presentation("team1B", "team2A"),
      presentation("team2B", "team1A"),
    ];
    expect(() => confirmTeamPresentations(pending, reports.slice(1))).toThrow("four");
    expect(() =>
      confirmTeamPresentations(pending, [presentation("team1A", "team1B"), ...reports.slice(1)]),
    ).toThrow("opposing");
    expect(() =>
      confirmTeamPresentations(pending, [presentation("team1A", "team2A"), ...reports.slice(1)]),
    ).toThrow("only one opponent");
    const first = reports[0];
    expect(() =>
      confirmTeamPresentations(pending, [
        { ...first, runes: { ...first.runes, finalShuffle: "declined" } },
        ...reports.slice(1),
      ]),
    ).toThrow("approved judge");
    expect(() =>
      confirmTeamPresentations(pending, [
        { ...first, runes: { ...first.runes, finalShuffle: "judge" } },
        ...reports.slice(1),
      ]),
    ).toThrow("granted");
    reports[0] = {
      ...first,
      runes: { ...first.runes, finalShuffle: "judge", judgeSubstitutionApproved: true },
    };
    const dealt = confirmTeamPresentations(JSON.parse(JSON.stringify(pending)), reports);
    expect(projectTeamHands(dealt).map((seat) => seat.count)).toEqual([4, 4, 4, 4]);
    expect(() => confirmTeamPresentations(dealt, reports)).toThrow("No team opening");
    const rematch = adjudicateTeamGame(keepAll(dealt), { type: "draw" });
    expect(rematch.phase).toBe("presentDecks");
    const replay = confirmTeamPresentations(rematch, reports);
    expect(replay).toMatchObject({ phase: "mulligan", firstPlayer: "team2B" });
  });

  it("Competitive team opponents may decline their shuffle while each owner must randomize and present", () => {
    const decks = seats();
    decks.team1A = { ...decks.team1A, sideboard: [available[13]] };
    const registered = createTeamMatch(decks, 1, 1, undefined, undefined, "competitive");
    const pending = chooseTeamStartingSeat(registered, "team1A", "team1A");
    const reports = [
      presentation("team1A", "team2A"),
      presentation("team1B", "team2B"),
      presentation("team2A", "team1A"),
      presentation("team2B", "team1B"),
    ].map((report) => ({
      ...report,
      main: { ...report.main, finalShuffle: "declined" as const },
      runes: { ...report.runes, finalShuffle: "declined" as const },
    }));
    const first = reports[0];
    expect(() =>
      confirmTeamPresentations(pending, [
        { ...first, sideboardPresentedTo: undefined },
        ...reports.slice(1),
      ]),
    ).toThrow("sideboard");
    expect(() =>
      confirmTeamPresentations(pending, [
        { ...first, main: { ...first.main, ownerShuffle: "pileCountOnly" } },
        ...reports.slice(1),
      ]),
    ).toThrow("counting alone");
    expect(confirmTeamPresentations(pending, reports).phase).toBe("mulligan");
  });

  it("a team game-loss penalty before reveal uses no battlefield and leaves the loser the next starting choice", () => {
    const registered = createTeamMatch(seats(), 1, 3);
    const penalized = adjudicateTeamGame(registered, { type: "gameLoss", player: "team2B" });
    expect(penalized.games).toEqual([
      { result: { type: "gameLoss", player: "team2B", winner: "team1", revealed: [] } },
    ]);
    const next = chooseTeamStartingSeat(penalized, "team2A", "team2A");
    const control = chooseTeamStartingSeat(registered, "team1A", "team2A");
    if (next.phase !== "mulligan" || control.phase !== "mulligan")
      throw Error("Expected opening hands");
    expect(next.battlefields).toEqual(control.battlefields);
    expect(next.scoring.cards).toEqual(control.scoring.cards);
  });

  it("revealed team fields are barred per owner through later draws and ordinary results until the match ends", () => {
    let sameNameOnAnotherSeat = false;
    for (const seed of [1, 2, 3, 4, 5, 6, 7, 8]) {
      const registered = createTeamMatch(seats(), seed, 5, undefined, undefined, "professional");
      if (registered.phase !== "chooseFirst") throw Error("Expected starting choice");
      const opening = chooseTeamStartingSeat(registered, `${registered.choosingTeam}A`, "team1A");
      if (opening.phase !== "presentDecks") throw Error("Expected revealed fields");
      const revealed = opening.opening.battlefields;
      const penalty = adjudicateTeamGame(opening, { type: "gameLoss", player: "team1B" });
      const next = chooseTeamStartingSeat(JSON.parse(JSON.stringify(penalty)), "team1A", "team2A");
      if (next.phase !== "presentDecks") throw Error("Expected new presentation");
      const reports = [
        presentation("team1A", "team2A"),
        presentation("team2A", "team1A"),
        presentation("team1B", "team2B"),
        presentation("team2B", "team1B"),
      ];
      const drawn = adjudicateTeamGame(confirmTeamPresentations(next, reports), { type: "draw" });
      const decisive = concedeTeamGame(confirmTeamPresentations(drawn, reports), "team2A");
      const later = chooseTeamStartingSeat(decisive, "team2B", "team1B");
      if (later.phase !== "presentDecks" || drawn.phase !== "presentDecks")
        throw Error("Expected repeat presentation");
      expect(drawn.opening.battlefields).toEqual(next.opening.battlefields);
      for (const field of [...next.opening.battlefields, ...later.opening.battlefields]) {
        expect(revealed).not.toContainEqual(field);
        if (revealed.some((old) => old.owner !== field.owner && old.cardId === field.cardId))
          sameNameOnAnotherSeat = true;
      }
    }
    expect(sameNameOnAnotherSeat).toBe(true);
  });

  it("three alternating team game-loss penalties exhaust the revealed owners' registered fields without reusing one", () => {
    let state = createTeamMatch(seats(), 1, 5);
    for (const loser of ["team1A", "team2A", "team1A"] as const) {
      if (state.phase !== "chooseFirst") throw Error("Expected starting choice");
      state = chooseTeamStartingSeat(state, `${state.choosingTeam}B`, "team1A");
      state = adjudicateTeamGame(state, { type: "gameLoss", player: loser });
    }
    const saved = structuredClone(state);
    expect(() => chooseTeamStartingSeat(state, "team1A", "team1A")).toThrow(
      "No eligible battlefield",
    );
    expect(state).toEqual(saved);
  });

  it("four team mulligans can finish before the round clock with no channel, draw or scoring turn", () => {
    const registration = createTeamMatch(seats(), 1, 3, undefined, undefined, {
      awaitingRoundStart: true,
      physicalOpeningLevel: "professional",
    });
    const pending = chooseTeamStartingSeat(registration, "team1A", "team2B");
    const reports = [
      presentation("team1A", "team2A"),
      presentation("team2A", "team1A"),
      presentation("team1B", "team2B"),
      presentation("team2B", "team1B"),
    ];
    const prepared = keepAll(confirmTeamPresentations(pending, reports));
    if (prepared.phase !== "waitForRound") throw Error("Expected prepared hands");
    for (const seat of prepared.turnOrder) {
      expect(prepared.scoring.turns[seat]).toBe(0);
      expect(prepared.scoring.runes[seat].ready).toHaveLength(0);
      expect(
        projectTeamHands(prepared, seat).find((view) => view.owner === seat)?.hand,
      ).toHaveLength(4);
      expect(() => mulliganTeamHand(prepared, seat, [])).toThrow("mulligan");
    }
    expect(() => beginNextTeamScoringStep(prepared)).toThrow();
    const started = playing(startTeamRoundClock(JSON.parse(JSON.stringify(prepared))));
    expect(started.scoring.turns.team2B).toBe(1);
    expect(started.scoring.runes.team2B.ready).toHaveLength(2);
    expect(started.scoring.cards.team2B.hand).toHaveLength(4);
    expect(() => startTeamRoundClock(started)).toThrow("No pending");
    const rematch = adjudicateTeamGame(started, { type: "draw" });
    expect(keepAll(confirmTeamPresentations(rematch, reports)).phase).toBe("playing");
  });

  it("starting the team round between mulligans preserves pending choices and reaches the same first turn", () => {
    const reg = createTeamMatch(seats(), 1, 1, undefined, undefined, { awaitingRoundStart: true });
    const opening = chooseTeamStartingSeat(reg, "team1A", "team2B");
    const first = mulliganTeamHand(opening, "team2B", [0]);
    const next = startTeamRoundClock(first);
    expect(next).toMatchObject({ phase: "mulligan", mulliganSeat: "team1A" });
    const early = keepAll(mulliganTeamHand(next, "team1A", [1]));
    const late = startTeamRoundClock(keepAll(mulliganTeamHand(first, "team1A", [1])));
    expect(early).toEqual(late);
  });

  it("all four seats commit their own post-game deck before the losing team chooses the next starter", () => {
    const decks = seats();
    decks.team1A = { ...decks.team1A, sideboard: [available[13], "ogn-078-298"] };
    const registered = createTeamMatch(decks, 1, 3);
    const first = chooseTeamStartingSeat(registered, "team1A", "team2A");
    const waiting = concedeTeamGame(first, "team1B");
    const own = decks.team1A;
    expect(() =>
      confirmTeamSideboard(waiting, "team1A", { ...own, main: own.main.slice(1) }),
    ).toThrow("one for one");
    expect(() =>
      confirmTeamSideboard(waiting, "team1A", { ...own, champion: decks.team1B.champion }),
    ).toThrow("registered");
    expect(() =>
      confirmTeamSideboard(waiting, "team1A", {
        ...own,
        champion: available[13],
        sideboard: [own.champion, "ogn-078-298"],
      }),
    ).toThrow("champion");
    const exchanged = confirmTeamSideboard(waiting, "team1A", {
      champion: "ogn-078-298",
      main: [available[13], ...own.main.slice(1)],
      sideboard: [own.champion, own.main[0]],
    });
    expect(() => confirmTeamSideboard(exchanged, "team1A")).toThrow("pending sideboard");
    expect(() => chooseTeamStartingSeat(exchanged, "team1A", "team1A")).toThrow("starting seat");
    let ready = confirmTeamSideboard(JSON.parse(JSON.stringify(exchanged)), "team2B");
    ready = confirmTeamSideboard(confirmTeamSideboard(ready, "team2A"), "team1B");
    const next = chooseTeamStartingSeat(ready, "team1B", "team1A");
    if (next.phase !== "mulligan") throw Error("Expected dealt team hands");
    const pile = next.scoring.cards.team1A;
    expect([...pile.hand, ...pile.deck].sort()).toEqual(
      [available[13], ...own.main.slice(1)].sort(),
    );
    expect(next.preparation?.decks.team1A.champion).toBe("ogn-078-298");
    expect(next.preparation?.decks.team2A).toEqual(decks.team2A);
    const drawn = adjudicateTeamGame(next, { type: "draw" });
    expect(drawn.phase).toBe("mulligan");
    expect(() => confirmTeamSideboard(drawn, "team1A")).toThrow("pending sideboard");
    expect(drawn.preparation?.decks.team1A).toEqual(next.preparation?.decks.team1A);
    expect(createTeamMatch(decks, 1, 3).preparation?.decks.team1A).toEqual(own);
  });

  it("a completely skipped first team game cannot unlock a sideboard exchange before or after field reveal", () => {
    const decks = seats();
    decks.team1A = { ...decks.team1A, sideboard: [available[13]] };
    const registered = createTeamMatch(decks, 1, 3, undefined, undefined, "professional");
    for (const state of [registered, chooseTeamStartingSeat(registered, "team1A", "team2A")]) {
      const penalty = adjudicateTeamGame(state, { type: "gameLoss", player: "team1B" });
      expect(penalty.phase).toBe("chooseFirst");
      expect(() => confirmTeamSideboard(penalty, "team1A")).toThrow("pending sideboard");
    }
  });

  function opening(bestOf: 1 | 3 | 5 = 1) {
    const registration = createTeamMatch(seats(), 1, bestOf);
    return keepAll(chooseTeamStartingSeat(registration, "team1B", "team2B"));
  }

  function playing(state: TeamMatchState) {
    if (state.phase !== "playing") throw new Error("Expected an active team game");
    return state;
  }

  it("Awaken readies borrowed units only on their controller's turn at base and battlefield", () => {
    let board = playing(opening());
    const [first, second, third, fourth] = board.turnOrder;
    board = resolveTeamUnitFromHand(board, first, 0, second, false);
    const fieldUnit = board.scoring.units?.at(-1);
    if (!fieldUnit) throw new Error("Expected borrowed unit");
    board = resolveTeamUnitMove(board, fieldUnit.id, `field:${board.battlefields[0].owner}`);
    for (const controller of [second, third, fourth]) {
      board = resolveTeamUnitFromHand(board, first, 0, controller, false);
    }
    for (const expected of [
      [true, true, false, false],
      [true, true, true, false],
      [true, true, true, true],
    ]) {
      board = playing(beginNextTeamScoringStep(board));
      expect(board.scoring.units?.map((unit) => unit.ready)).toEqual(expected);
    }
  });

  it.each([
    ["Maduli", "unl-144-219", true],
    ["Firebrand Raider", "rad-019-167", false],
  ] as const)(
    "%s retains its ready restriction during a team Awaken Phase",
    (_, cardId, ordinaryReadies) => {
      const decks = seats();
      decks.team2B.main = [cardId, cardId, cardId, ...decks.team2B.main.slice(3)];
      const registration = createTeamMatch(decks, 1);
      let board = playing(keepAll(chooseTeamStartingSeat(registration, "team1B", "team2B")));
      const maxTurns = board.turnOrder.length * board.scoring.cards.team2B.deck.length;
      for (
        let turn = 0;
        turn < maxTurns && !board.scoring.cards.team2B.hand.includes(cardId);
        turn++
      ) {
        board = playing(beginNextTeamScoringStep(board));
      }
      const next = board.turnOrder[(board.turnOrder.indexOf(board.scoring.turnPlayer) + 1) % 4];
      const slot = board.scoring.cards.team2B.hand.indexOf(cardId);
      if (slot < 0)
        throw new Error("Expected the registered unit in hand after drawing through the deck");
      const teammate = board.turnOrder[(board.turnOrder.indexOf(next) + 2) % 4];
      board = resolveTeamUnitFromHand(board, "team1B", 0, next, false);
      board = resolveTeamUnitFromHand(
        board,
        "team2B",
        slot,
        ordinaryReadies ? next : teammate,
        !ordinaryReadies,
      );
      board = playing(beginNextTeamScoringStep(board));
      expect(board.scoring.turnPlayer).toBe(next);
      expect(board.scoring.units?.map((unit) => unit.ready)).toEqual([
        ordinaryReadies,
        !ordinaryReadies,
      ]);
      expect(board.scoring.runes[next].ready.length).toBeGreaterThan(0);
    },
  );

  it("team standard movement rejects allied occupancy and exhausts a legal group together", () => {
    let board = playing(opening());
    const [actor, , ally] = board.turnOrder;
    const [blocked, free] = board.battlefields;
    for (const controller of [actor, actor, ally])
      board = resolveTeamUnitFromHand(board, actor, 0, controller, true);
    const [one, two, teammate] = board.scoring.units!;
    board = resolveTeamUnitMove(board, teammate.id, `field:${blocked.owner}`);
    const invited = inviteTeamPlay(board, actor, ally);
    const dest = `field:${free.owner}` as const;
    expect(() => standardMoveTeamUnits(invited, ally, [teammate.id], dest)).toThrow("neutral open");
    expect(() => standardMoveTeamUnits(board, actor, [one.id, teammate.id], dest)).toThrow(
      "you control",
    );
    expect(() => standardMoveTeamUnits(board, actor, [one.id, one.id], dest)).toThrow("distinct");
    expect(() =>
      standardMoveTeamUnits(board, actor, [one.id, two.id], `field:${blocked.owner}`),
    ).toThrow("destination");
    expect(board.scoring.units?.every((u) => u.ready)).toBe(true);
    board = standardMoveTeamUnits(invited, actor, [one.id, two.id], dest);
    expect(board.scoring.invited).toBeUndefined();
    expect(board.scoring.units?.map((u) => [u.location, u.ready])).toEqual([
      [dest, false],
      [dest, false],
      [`field:${blocked.owner}`, true],
    ]);
    expect(board.scoring.control[free.owner]).toBeUndefined();
    expect(() => beginNextTeamScoringStep(board)).toThrow("showdown");
    expect(() => standardMoveTeamUnits(board, actor, [one.id], `base:${actor}`)).toThrow(
      "neutral open",
    );
    for (const seat of board.turnOrder) board = playing(passTeamShowdownFocus(board, seat));
    expect(board.scoring.control[free.owner]).toBe(actor);
    expect(board.scoring.showdown).toBeUndefined();
    expect(() => standardMoveTeamUnits(board, actor, [one.id], `base:${actor}`)).toThrow("ready");
  });

  it("a third seat cannot declare a standard move into a battlefield already occupied by two opponents of each other", () => {
    let board = playing(opening());
    const [actor, opponent, partner] = board.turnOrder;
    const destination = `field:${board.battlefields[0].owner}` as const;
    for (const controller of [opponent, partner, actor])
      board = resolveTeamUnitFromHand(board, actor, 0, controller, true);
    const [first, second, outsider] = board.scoring.units!;
    board = resolveTeamUnitMove(board, first.id, destination);
    board = resolveTeamUnitMove(board, second.id, destination);
    expect(() => standardMoveTeamUnits(board, actor, [outsider.id], destination)).toThrow(
      "destination",
    );
    expect(board.scoring.units?.at(-1)).toEqual(outsider);
    expect(
      board.scoring.units?.filter((u) => u.location === destination).map((u) => u.controller),
    ).toEqual([opponent, partner]);
  });

  it("standard movement gathers personally controlled units from separate battlefields into one base", () => {
    let board = playing(opening());
    const actor = board.scoring.turnPlayer;
    const [a, b] = board.battlefields;
    board = resolveTeamUnitFromHand(board, actor, 0, actor, true);
    board = resolveTeamUnitFromHand(board, actor, 0, actor, true);
    const [one, two] = board.scoring.units!;
    board = resolveTeamUnitMove(board, one.id, `field:${a.owner}`);
    board = resolveTeamUnitMove(board, two.id, `field:${b.owner}`);
    board = playing(resolveTeamBattlefieldControl(board, a.owner, actor));
    board = playing(resolveTeamBattlefieldControl(board, b.owner, actor));
    board = standardMoveTeamUnits(board, actor, [one.id, two.id], `base:${actor}`);
    expect(board.scoring.units?.map((u) => [u.location, u.ready])).toEqual([
      [`base:${actor}`, false],
      [`base:${actor}`, false],
    ]);
    expect(board.scoring.control).toEqual({});
    expect(board.scoring.showdown).toBeUndefined();
  });

  it("Mageseeker Investigator taxes a team group move before either attacker exhausts", () => {
    const lists = seats();
    const investigator = "unl-163-219";
    lists.team1B = {
      ...lists.team1B,
      legend: "ven-155-166",
      champion: "ven-113-166",
      main: [investigator, investigator, investigator, ...lists.team1B.main.slice(3)],
    };
    let board = playing(
      keepAll(chooseTeamStartingSeat(createTeamMatch(lists, 1), "team1B", "team2B")),
    );
    const limit = board.turnOrder.length * (lists.team1B.main.length + 1);
    for (
      let n = 0;
      n < limit &&
      (!board.scoring.cards.team1B.hand.includes(investigator) ||
        board.scoring.turnPlayer !== "team2B");
      n++
    )
      board = playing(beginNextTeamScoringStep(board));
    const slot = board.scoring.cards.team1B.hand.indexOf(investigator);
    board = resolveTeamUnitFromHand(board, "team1B", slot, "team1B", false);
    const guard = board.scoring.units!.at(-1)!;
    const dest = `field:${board.battlefields[0].owner}` as const;
    board = resolveTeamUnitMove(board, guard.id, dest);
    for (let n = 0; n < 2; n++) board = resolveTeamUnitFromHand(board, "team2B", 0, "team2B", true);
    const ids = board.scoring.units!.slice(1).map((u) => u.id);
    expect(() => standardMoveTeamUnits(board, "team2B", ids, dest)).toThrow("Recycle");
    expect(board.scoring.units?.slice(1).every((unit) => unit.ready)).toBe(true);
    const pool = board.scoring.runes.team2B;
    board = standardMoveTeamUnits(board, "team2B", ids, dest, [{ zone: "ready", slot: 0 }]);
    expect(board.scoring.runes.team2B.deck).toEqual([...pool.deck, pool.ready[0]]);
    expect(board.scoring.units?.slice(1).every((u) => !u.ready && u.location === dest)).toBe(true);
  });

  it("the team Altar of Blood choices belong to each unit's controller before control is awarded", () => {
    const selected = playing(opening()).battlefields[0];
    const lists = seats();
    lists[selected.owner].battlefields = lists[selected.owner].battlefields.map((f) =>
      f === selected.cardId ? "unl-206-219" : f,
    );
    let board = playing(
      keepAll(chooseTeamStartingSeat(createTeamMatch(lists, 1), "team1B", "team2B")),
    );
    for (let i = 0; i < 8; i++) board = playing(beginNextTeamScoringStep(board));
    const [attacker, defender, ally] = board.turnOrder;
    board = resolveTeamUnitFromHand(board, attacker, 0, defender, true);
    board = resolveTeamUnitFromHand(board, attacker, 0, attacker, true);
    const [guard, lead] = board.scoring.units!;
    const dest = `field:${selected.owner}` as const;
    board = resolveTeamUnitMove(board, guard.id, dest);
    board = playing(resolveTeamBattlefieldControl(board, selected.owner, defender));
    board = standardMoveTeamUnits(board, attacker, [lead.id], dest);
    for (const seat of board.turnOrder) board = playing(passTeamShowdownFocus(board, seat));
    board = playing(assignTeamCombatDamage(board, attacker, [guard.id]));
    board = playing(assignTeamCombatDamage(board, defender, [lead.id]));
    expect(() => chooseTeamCombatRecall(board, ally, lead.id)).toThrow("turn order");
    expect(() => chooseTeamCombatRecall(board, defender, guard.id)).toThrow("turn order");
    const payment = [0, 1, 2].map((slot) => ({ zone: "ready" as const, slot }));
    const before = board.scoring.runes[attacker];
    board = playing(chooseTeamCombatRecall(board, attacker, lead.id, payment));
    expect(board.scoring.runes[attacker].deck).toEqual([
      ...before.deck,
      ...before.ready.slice(0, 3),
    ]);
    board = playing(chooseTeamCombatRecall(JSON.parse(JSON.stringify(board)), defender, guard.id));
    expect(board.scoring.units).toEqual([{ ...lead, location: `base:${attacker}`, ready: false }]);
    expect(board.scoring.cards[attacker].trash).toEqual([guard.cardId]);
    expect(board.scoring.control[selected.owner]).toBeUndefined();
  });

  it("Flash played with open team showdown focus gives every seat a reaction and resets consecutive passes", () => {
    let board = teamTideOpening(true);
    while (board.scoring.turnPlayer !== "team1B") board = playing(beginNextTeamScoringStep(board));
    while (board.scoring.turnPlayer !== "team1A") board = playing(beginNextTeamScoringStep(board));
    const field = board.battlefields.find((f) => f.cardId !== "ogn-295-298")!.owner;
    board = resolveTeamUnitFromHand(board, "team2B", 0, "team1A", true);
    const unit = board.scoring.units!.at(-1)!;
    board = standardMoveTeamUnits(board, "team1A", [unit.id], `field:${field}`);
    board = playing(passTeamShowdownFocus(board, "team1A"));
    board = playing(passTeamShowdownFocus(board, "team2A"));
    const flash = board.scoring.cards.team1B.hand.indexOf("ogs-011-024");
    board = reactWithTeamFlash(board, "team1B", flash, [unit.id], [0, 1]);
    expect(() => passTeamShowdownFocus(board, "team1B")).toThrow("focus");
    board = passTeamRound(board, "team1B");
    expect(board.scoring.showdown).toMatchObject({ focus: "team2B", passes: 0 });
    expect(board.scoring.units?.[0]).toMatchObject({ location: "base:team1A", ready: false });
    for (const seat of ["team2B", "team1A", "team2A", "team1B"] as const)
      board = playing(passTeamShowdownFocus(board, seat));
    expect(board.scoring.showdown).toBeUndefined();
    expect(board.scoring.control[field]).toBeUndefined();
    expect(board.scoring.points.team1).toBe(0);
  });

  it("all four seats pass team showdown focus but only the two opposing combatants assign damage", () => {
    let board = playing(opening());
    const [actor, defender, ally] = board.turnOrder;
    const field = board.battlefields[0].owner;
    const dest = `field:${field}` as const;
    for (const controller of [defender, actor, actor])
      board = resolveTeamUnitFromHand(board, actor, 0, controller, true);
    const [guard, lead, second] = board.scoring.units!;
    board = resolveTeamUnitMove(board, guard.id, dest);
    board = playing(resolveTeamBattlefieldControl(board, field, defender));
    board = standardMoveTeamUnits(board, actor, [lead.id, second.id], dest);
    expect(() => passTeamShowdownFocus(board, ally)).toThrow("focus");
    for (const seat of board.turnOrder) board = playing(passTeamShowdownFocus(board, seat));
    expect(board.scoring.control[field]).toBe(defender);
    expect(() => assignTeamCombatDamage(board, ally, [guard.id])).toThrow("assignment");
    board = playing(assignTeamCombatDamage(board, actor, [guard.id]));
    expect(board.scoring.units).toHaveLength(3);
    board = playing(
      assignTeamCombatDamage(JSON.parse(JSON.stringify(board)), defender, [lead.id, second.id]),
    );
    expect(board.scoring.units?.map((u) => u.id)).toEqual([lead.id, second.id]);
    expect(board.scoring.units?.[0]).toMatchObject({ location: dest, ready: false });
    expect(board.scoring.cards[actor].trash).toEqual([guard.cardId]);
    expect(board.scoring.control[field]).toBe(actor);
    expect(board.scoring.combatDamage).toBeUndefined();
  });

  it("Garen uses his own champion zone and runes in teams and returns to that zone for a new game", () => {
    const decks = seats();
    decks.team1A = garenTestDeck([...decks.team1A.battlefields]);
    const registered = createTeamMatch(decks, 1, 3);
    let board = playing(keepAll(chooseTeamStartingSeat(registered, "team1B", "team1A")));
    function playGaren(game: typeof board) {
      while (game.scoring.turnPlayer !== "team1A" || game.scoring.runes.team1A.ready.length < 6)
        game = playing(beginNextTeamScoringStep(game));
      const field = game.battlefields[0].owner;
      const allyField = playing(resolveTeamBattlefieldControl(game, field, "team1B"));
      const energy = [0, 1, 2, 3, 4, 5];
      const power = [
        {
          zone: "exhausted" as const,
          slot: game.scoring.runes.team1A.ready.indexOf("ogn-126-298"),
        },
      ];
      expect(() => playTeamChosenChampion(allyField, "team1A", energy, power, field)).toThrow(
        "control",
      );
      const own = playing(resolveTeamBattlefieldControl(allyField, field, "team1A"));
      const result = playTeamChosenChampion(own, "team1A", energy, power, field);
      expect(result.scoring.units!.at(-1)).toMatchObject({
        cardId: "ogs-007-024",
        ready: false,
        controller: "team1A",
        location: `field:${field}`,
      });
      expect(result.scoring.cards).toEqual(own.scoring.cards);
      expect(result.scoring.runes.team1A.deck.at(-1)).toBe("ogn-126-298");
      expect(result.scoring.runes.team1B).toEqual(own.scoring.runes.team1B);
      expect(() =>
        playTeamChosenChampion(JSON.parse(JSON.stringify(result)), "team1A", [], []),
      ).toThrow("empty");
      return result;
    }
    board = playGaren(board);
    const next = playing(keepAll(adjudicateTeamGame(board, { type: "draw" })));
    expect(next.scoring.units ?? []).toHaveLength(0);
    playGaren(next);
  });

  it("winning team combat at ten points draws or wins according to the other fields scored this turn", () => {
    for (const allFields of [false, true]) {
      let board = playing(opening());
      const [actor, defender] = board.turnOrder;
      const [field, ...others] = board.battlefields;
      if (allFields)
        for (const other of others)
          board = playing(resolveTeamBattlefieldControl(board, other.owner, actor));
      board = playing(resolveTeamPointChange(board, actor, 10 - teamPointsForPlayer(board, actor)));
      for (const controller of [defender, actor, actor])
        board = resolveTeamUnitFromHand(board, actor, 0, controller, true);
      const [guard, lead, second] = board.scoring.units!;
      const destination = `field:${field.owner}` as const;
      board = resolveTeamUnitMove(board, guard.id, destination);
      board = playing(resolveTeamBattlefieldControl(board, field.owner, defender));
      board = standardMoveTeamUnits(board, actor, [lead.id, second.id], destination);
      for (const seat of board.turnOrder) board = playing(passTeamShowdownFocus(board, seat));
      board = playing(assignTeamCombatDamage(board, actor, [guard.id]));
      expect(board.scoring.control[field.owner]).toBe(defender);
      expect(teamPointsForPlayer(board, actor)).toBe(10);
      const result = assignTeamCombatDamage(board, defender, [lead.id, second.id]);
      if (allFields) {
        expect(result).toMatchObject({
          phase: "finished",
          winner: "team2",
          games: [{ result: { type: "win", player: actor, winner: "team2" } }],
        });
      } else {
        const after = playing(result);
        expect(after.scoring.control[field.owner]).toBe(actor);
        expect(teamPointsForPlayer(after, actor)).toBe(10);
        expect(after.scoring.cards[actor].hand).toEqual([
          ...board.scoring.cards[actor].hand,
          board.scoring.cards[actor].deck[0],
        ]);
        expect(after.scoring.scores.at(-1)).toMatchObject({
          player: actor,
          method: "conquer",
          award: "draw",
        });
      }
    }
  });

  it("a borrowed friendly unit moved home by The Syren returns to its controller's separate base", () => {
    const initial = playing(opening());
    const field = initial.battlefields[0].owner;
    const unit = resolveTeamUnitFromHand(initial, "team2B", 0, "team1B", false);
    const board = resolveTeamUnitMove(unit, 1, `field:${field}`);
    expect(resolveTeamSyrenAbility(board, "team2A", 1)).toBe(board);
    expect(resolveTeamSyrenAbility(unit, "team1A", 1)).toBe(unit);
    const controlled = playing(resolveTeamBattlefieldControl(board, field, "team1B"));
    const home = resolveTeamSyrenAbility(JSON.parse(JSON.stringify(controlled)), "team1A", 1);
    expect(home.scoring.units?.[0]).toMatchObject({
      owner: "team2B",
      controller: "team1B",
      location: "base:team1B",
      ready: false,
    });
    expect(home.scoring.lastMovement?.type).toBe("moved");
    expect(home.scoring.control[field]).toBeUndefined();
    expect(home.scoring.points).toEqual(controlled.scoring.points);
    expect(home.scoring.cards.team2B.hand).toHaveLength(
      initial.scoring.cards.team2B.hand.length - 1,
    );
    expect(resolveTeamUnitMove(controlled, 1, "base:team1A").scoring.units).toEqual(
      home.scoring.units,
    );
  });

  it("Unforgiven moves an allied borrowed unit both ways through its controller's base", () => {
    const base = resolveTeamUnitFromHand(opening(), "team2B", 0, "team1B", true);
    const [first, second] = base.battlefields;
    const out = resolveTeamUnforgivenAbility(base, "team1A", 1, `field:${first.owner}`);
    expect(out.scoring.lastMovement?.from).toBe("base:team1B");
    expect(() => resolveTeamUnforgivenAbility(out, "team1A", 1, `field:${second.owner}`)).toThrow(
      "own base",
    );
    expect(() => resolveTeamUnforgivenAbility(out, "team1A", 1, "base:team1A")).toThrow("own base");
    expect(resolveTeamUnforgivenAbility(out, "team2B", 1, "base:team1B")).toBe(out);
    const back = resolveTeamUnforgivenAbility(out, "team1A", 1, "base:team1B");
    expect(back.scoring.units).toEqual(base.scoring.units);
    expect(back.scoring.lastMovement).toMatchObject({
      type: "moved",
      from: `field:${first.owner}`,
      to: "base:team1B",
    });
  });

  it("forced movement into a partner's occupied battlefield recalls the unit to its own controller", () => {
    let board = resolveTeamUnitFromHand(opening(), "team2B", 0, "team1A", true);
    board = resolveTeamUnitFromHand(board, "team2B", 0, "team1B", false);
    const [one, two] = board.battlefields;
    board = resolveTeamUnitMove(board, 1, `field:${one.owner}`);
    board = resolveTeamUnitMove(board, 2, `field:${two.owner}`);
    const after = resolveTeamUnitMove(board, 2, `field:${one.owner}`);
    expect(after.scoring.lastMovement?.type).toBe("recalled");
    expect(after.scoring.units?.map((u) => [u.controller, u.location, u.ready])).toEqual([
      ["team1A", `field:${one.owner}`, true],
      ["team1B", "base:team1B", false],
    ]);
  });

  function teamTideOpening(withUnforgiven = false) {
    const decks = seats();
    const tide = "ogn-199-298",
      lair = "ogn-295-298";
    decks.team1B = {
      ...decks.team1B,
      main: [
        tide,
        tide,
        tide,
        ...Array<string>(3).fill("ogs-011-024"),
        ...decks.team1B.main.slice(6),
      ],
    };
    decks.team1A = { ...decks.team1A, battlefields: [lair, ...decks.team1A.battlefields.slice(1)] };
    if (withUnforgiven)
      decks.team1A = {
        ...decks.team2B,
        legend: "ogn-259-298",
        champion: "ogn-076-298",
        battlefields: decks.team1A.battlefields,
      };
    const registration = createTeamMatch(decks, 4);
    if (registration.phase !== "chooseFirst") throw new Error("Expected seat selection");
    return playing(
      keepAll(chooseTeamStartingSeat(registration, `${registration.choosingTeam}A`, "team2B")),
    );
  }
  function playTeamTide(board: ReturnType<typeof playing>) {
    return resolveTeamUnitFromHand(
      board,
      "team1B",
      board.scoring.cards.team1B.hand.indexOf("ogn-199-298"),
      "team1B",
      false,
    );
  }

  function passTeamRound(state: ReturnType<typeof playing>, first: TeamSeat) {
    const start = state.turnOrder.indexOf(first);
    for (let i = 0; i < 4; i++)
      state = passTeamChainPriority(state, state.turnOrder[(start + i) % 4]);
    return state;
  }

  const allSeats = ["team1A", "team2A", "team1B", "team2B"] as const;
  for (const [index, actor] of allSeats.entries()) {
    it(`${actor} plays Flash and Retreat using friendly control and returns a borrowed unit to its owner`, () => {
      const first = allSeats[(index + 1) % 4],
        ally = allSeats[(index + 2) % 4],
        opponent = allSeats[(index + 3) % 4];
      const decks = seats();
      const jinx = decks.team2B;
      for (const seat of allSeats) {
        const teemo = seat === actor || seat === first;
        decks[seat] = {
          ...jinx,
          battlefields: decks[seat].battlefields,
          ...(teemo ? { legend: "ogn-263-298", champion: "ogn-197-298" } : {}),
          main:
            seat === actor
              ? [
                  ...Array<string>(3).fill("ogn-104-298"),
                  ...Array<string>(3).fill("ogs-011-024"),
                  ...jinx.main.slice(6),
                ]
              : jinx.main,
        };
      }
      const match = createTeamMatch(decks, 4413);
      if (match.phase !== "chooseFirst") throw Error("Expected a starting seat choice");
      let board = playing(keepAll(chooseTeamStartingSeat(match, `${match.choosingTeam}A`, first)));
      while (board.scoring.turnPlayer !== actor) board = playing(beginNextTeamScoringStep(board));
      const ownField = board.battlefields[0].owner,
        allyField = board.battlefields[1].owner;
      // Both friendly units belong to an opponent. Both opposing units belong to the caster's team.
      for (const controller of [first, opponent])
        board = resolveTeamUnitFromHand(board, ally, 0, controller, true);
      board = resolveTeamUnitFromHand(board, first, 0, actor, true);
      board = resolveTeamUnitFromHand(board, first, 0, ally, true);
      board = resolveTeamUnitMove(board, 3, `field:${ownField}`);
      board = resolveTeamUnitMove(board, 4, `field:${allyField}`);
      const hand = board.scoring.cards[actor].hand;
      const retreat = hand.indexOf("ogn-104-298"),
        flash = hand.indexOf("ogs-011-024");
      expect(retreat).toBeGreaterThanOrEqual(0);
      expect(flash).toBeGreaterThanOrEqual(0);
      for (const enemy of [1, 2])
        expect(() => playTeamRetreat(board, actor, retreat, enemy, [0])).toThrow("friendly unit");
      expect(() => playTeamRetreat(board, ally, retreat, 3, [0])).toThrow("priority");
      const own = passTeamRound(playTeamRetreat(board, actor, retreat, 3, [0]), actor);
      expect(own.scoring.units?.map((u) => u.id)).toEqual([1, 2, 4]);
      board = reactWithTeamFlash(board, actor, flash, [3, 4], [0, 1]);
      board = playTeamRetreat(
        board,
        actor,
        board.scoring.cards[actor].hand.indexOf("ogn-104-298"),
        4,
        [0],
      );
      expect(board.scoring.response?.items.map((item) => item.controller)).toEqual([actor, actor]);
      const before = board.scoring;
      board = passTeamRound(JSON.parse(JSON.stringify(board)), actor);
      expect(board.scoring.cards[first].hand).toEqual([...before.cards[first].hand, "ven-097-166"]);
      expect(board.scoring.runes[first].deck).toEqual(before.runes[first].deck.slice(1));
      expect(board.scoring.runes[first].exhausted).toEqual([
        ...(before.runes[first].exhausted ?? []),
        before.runes[first].deck[0],
      ]);
      expect(board.scoring.cards[ally]).toEqual(before.cards[ally]);
      expect(board.scoring.runes[ally]).toEqual(before.runes[ally]);
      expect(board.scoring.cards[actor].trash).toEqual([
        ...before.cards[actor].trash,
        "ogn-104-298",
      ]);
      board = passTeamRound(board, actor);
      expect(board.scoring.units?.find((u) => u.id === 3)?.location).toBe(`base:${actor}`);
      expect(board.scoring.units?.some((u) => u.id === 4)).toBe(false);
      // A returned card starts a fresh board incarnation when it enters again.
      board = resolveTeamUnitFromHand(
        board,
        first,
        board.scoring.cards[first].hand.length - 1,
        ally,
        true,
      );
      expect(board.scoring.units?.at(-1)).toMatchObject({
        id: 5,
        owner: first,
        controller: ally,
        location: `base:${ally}`,
      });
      expect(board.scoring.cards[actor].trash).toEqual([
        ...before.cards[actor].trash,
        "ogn-104-298",
        "ogs-011-024",
      ]);
    });
  }

  it("an invited Unforgiven pays from its controller's runes and sends a borrowed ally to its controller's base", () => {
    let board = teamTideOpening(true);
    while (board.scoring.turnPlayer !== "team1B") board = playing(beginNextTeamScoringStep(board));
    const field = board.battlefields.find((f) => f.cardId !== "ogn-295-298")!.owner;
    board = resolveTeamUnitFromHand(board, "team2B", 0, "team1B", true);
    board = resolveTeamUnitMove(board, 1, `field:${field}`);
    const activate = (b: typeof board, destination: TeamLocation) =>
      activateTeamMoveAbility(b, "team1A", { type: "unforgiven", destination }, 1, [0, 1]);
    expect(() => activate(board, "base:team1B")).toThrow("open turn");
    expect(() => inviteTeamPlay(board, "team1A", "team1B")).toThrow("turn player");
    expect(() => inviteTeamPlay(board, "team1B", "team2A")).toThrow("teammate");
    board = inviteTeamPlay(board, "team1B", "team1A");
    const before = structuredClone(board);
    for (const wrong of ["base:team1A", "base:team2B", "base:team2A"] as const) {
      expect(() => activate(board, wrong)).toThrow("own base");
      const forced = resolveTeamUnitMove(board, 1, wrong);
      expect(forced.scoring.units?.[0]).toMatchObject({
        owner: "team2B",
        controller: "team1B",
        location: "base:team1B",
      });
      expect(forced.scoring.lastMovement?.type).toBe("recalled");
    }
    expect(board).toEqual(before);
    const activated = activate(JSON.parse(JSON.stringify(board)), "base:team1B");
    expect(activated.scoring.runes.team1B).toEqual(before.scoring.runes.team1B);
    expect(activated.scoring.runes.team1A.ready.length).toBe(
      before.scoring.runes.team1A.ready.length - 2,
    );
    expect(activated.scoring.exhaustedLegends?.team1A).toBe(true);
    expect(activated.scoring.response?.priority).toBe("team1A");
    expect(activated.scoring.units?.[0].location).toBe(`field:${field}`);
    const resolved = passTeamRound(activated, "team1A");
    expect(resolved.scoring.units?.[0]).toMatchObject({
      owner: "team2B",
      controller: "team1B",
      location: "base:team1B",
      ready: true,
    });
    expect(resolved.scoring.lastMovement?.type).toBe("moved");
    expect(resolved.scoring.invited).toBeUndefined();
  });

  it("a team invitation lets Flash respond before normal seat order and expires when the turn player passes", () => {
    let board = teamTideOpening(true);
    while (board.scoring.turnPlayer !== "team1B") board = playing(beginNextTeamScoringStep(board));
    do {
      board = playing(beginNextTeamScoringStep(board));
    } while (board.scoring.turnPlayer !== "team1A");
    const field = board.battlefields.find((f) => f.cardId !== "ogn-295-298")!.owner;
    board = resolveTeamUnitFromHand(board, "team2B", 0, "team1B", true);
    board = resolveTeamUnitMove(board, 1, `field:${field}`);
    board = activateTeamMoveAbility(
      board,
      "team1A",
      { type: "unforgiven", destination: "base:team1B" },
      1,
      [0, 1],
    );
    const flashSlot = board.scoring.cards.team1B.hand.indexOf("ogs-011-024");
    const flash = (state: typeof board) =>
      reactWithTeamFlash(state, "team1B", flashSlot, [1], [0, 1]);
    expect(() => flash(board)).toThrow("priority");
    const invited = inviteTeamPlay(board, "team1A", "team1B");
    const passed = passTeamChainPriority(invited, "team1A");
    expect(() => flash(passed)).toThrow("priority");
    expect(() => inviteTeamPlay(passed, "team1A", "team1B")).toThrow("priority");
    board = flash(invited);
    expect(board.scoring.response?.items.map((item) => item.controller)).toEqual([
      "team1A",
      "team1B",
    ]);
    expect(board.scoring.invited).toBeUndefined();
    board = passTeamRound(board, "team1B");
    expect(board.scoring.units?.[0].location).toBe("base:team1B");
    board = passTeamRound(board, "team1A");
    expect(board.scoring.cards.team1B.trash).toContain("ogs-011-024");
    expect(board.scoring.response).toBeUndefined();
  });

  it("Flash can clear teammate occupancy before Unforgiven resolves into the battlefield", () => {
    let board = teamTideOpening(true);
    while (board.scoring.turnPlayer !== "team1B") board = playing(beginNextTeamScoringStep(board));
    const field = board.battlefields.find((f) => f.cardId !== "ogn-295-298")!.owner;
    const destination = `field:${field}` as const;
    board = resolveTeamUnitFromHand(board, "team2B", 0, "team1B", false);
    const occupant = board.scoring.units!.at(-1)!.id;
    board = resolveTeamUnitMove(board, occupant, destination);
    board = playing(resolveTeamBattlefieldControl(board, field, "team1B"));
    board = resolveTeamUnitFromHand(board, "team2B", 0, "team1A", true);
    const incoming = board.scoring.units!.at(-1)!.id;
    const declared = activateTeamMoveAbility(
      inviteTeamPlay(board, "team1B", "team1A"),
      "team1A",
      { type: "unforgiven", destination },
      incoming,
      [0, 1],
    );

    const occupied = passTeamRound(declared, "team1A");
    expect(occupied.scoring.lastMovement).toEqual({
      type: "recalled",
      unit: incoming,
      from: "base:team1A",
      to: "base:team1A",
    });
    expect(occupied.scoring.control[field]).toBe("team1B");

    board = passTeamChainPriority(declared, "team1A");
    board = passTeamChainPriority(board, "team2A");
    const slot = board.scoring.cards.team1B.hand.indexOf("ogs-011-024");
    board = reactWithTeamFlash(board, "team1B", slot, [occupant], [0, 1]);
    board = passTeamRound(board, "team1B");
    expect(board.scoring.units?.map((unit) => unit.location)).toEqual([
      "base:team1B",
      "base:team1A",
    ]);
    expect(board.scoring.control[field]).toBe("team1B");
    expect(board.scoring.response?.priority).toBe("team1A");

    board = passTeamRound(JSON.parse(JSON.stringify(board)), "team1A");
    expect(board.scoring.lastMovement).toEqual({
      type: "moved",
      unit: incoming,
      from: "base:team1A",
      to: destination,
    });
    expect(board.scoring.units?.map((unit) => [unit.location, unit.ready])).toEqual([
      ["base:team1B", false],
      [destination, true],
    ]);
    expect(board.scoring.control[field]).toBeUndefined();
    expect(board.scoring.response).toBeUndefined();
  });

  function hiddenTideOpening() {
    let board = teamTideOpening(true);
    while (board.scoring.turnPlayer !== "team1B") board = playing(beginNextTeamScoringStep(board));
    const field = board.battlefields.find((f) => f.cardId !== "ogn-295-298")!.owner;
    board = resolveTeamUnitFromHand(board, "team2B", 0, "team1B", true);
    board = resolveTeamUnitMove(board, 1, `field:${field}`);
    board = playing(resolveTeamBattlefieldControl(board, field, "team1B"));
    const slot = board.scoring.cards.team1B.hand.indexOf("ogn-199-298");
    const payment = { zone: "ready", slot: 0 } as const;
    const other = board.battlefields.find((f) => f.owner !== field)!.owner;
    expect(() =>
      hideTeamTideturner(
        playing(resolveTeamBattlefieldControl(board, other, "team1A")),
        "team1B",
        slot,
        other,
        payment,
      ),
    ).toThrow("control");
    expect(() =>
      hideTeamTideturner(board, "team1B", slot, field, { zone: "exhausted", slot: 0 }),
    ).toThrow("Power");
    const before = board;
    board = hideTeamTideturner(board, "team1B", slot, field, payment);
    expect(board.scoring.runes.team1B.deck).toEqual([
      ...before.scoring.runes.team1B.deck,
      before.scoring.runes.team1B.ready[0],
    ]);
    expect(board.scoring.cards.team1B.hand).toHaveLength(
      before.scoring.cards.team1B.hand.length - 1,
    );
    expect(board.scoring.pendingTideturners).toBeUndefined();
    expect(() => playTeamHiddenTideturner(board, "team1B", field)).toThrow("later turn");
    return { board, field, other };
  }

  it("Hidden Tideturner reacts on a teammate's turn and swaps a personally controlled unit before Unforgiven resolves", () => {
    const opening = hiddenTideOpening();
    let board = opening.board;
    while (board.scoring.turnPlayer !== "team1A") board = playing(beginNextTeamScoringStep(board));
    board = resolveTeamUnitFromHand(board, "team2B", 0, "team1B", true);
    board = resolveTeamUnitFromHand(board, "team2B", 0, "team1A", true);
    board = activateTeamMoveAbility(
      board,
      "team1A",
      { type: "unforgiven", destination: `field:${opening.other}` },
      2,
      [0, 1],
    );
    expect(() => playTeamHiddenTideturner(board, "team1B", opening.field)).toThrow("priority");
    board = passTeamChainPriority(board, "team1A");
    board = passTeamChainPriority(board, "team2A");
    const runes = structuredClone(board.scoring.runes);
    board = playTeamHiddenTideturner(JSON.parse(JSON.stringify(board)), "team1B", opening.field);
    expect(board.scoring.units?.at(-1)).toMatchObject({
      cardId: "ogn-199-298",
      ready: false,
      location: `field:${opening.field}`,
    });
    expect(() => chooseTeamTideturnerTarget(board, "team1B", 4, 3)).toThrow("you control");
    expect(() => chooseTeamTideturnerTarget(board, "team1B", 4, 1)).toThrow("another location");
    board = chooseTeamTideturnerTarget(board, "team1B", 4, 2);
    board = passTeamRound(board, "team1B");
    expect(board.scoring.units?.[1].location).toBe(`field:${opening.field}`);
    expect(board.scoring.units?.[3].location).toBe("base:team1B");
    board = passTeamRound(board, "team1A");
    expect(board.scoring.units?.[1].location).toBe(`field:${opening.field}`);
    expect(board.scoring.response).toBeUndefined();
    expect(board.scoring.hidden).toEqual([]);
    expect(board.scoring.runes).toEqual(runes);
  });

  it("Hidden Tideturner can restore teammate occupancy before a pending move resolves", () => {
    let { board, field } = hiddenTideOpening();
    while (board.scoring.turnPlayer !== "team1A") board = playing(beginNextTeamScoringStep(board));
    board = resolveTeamUnitFromHand(board, "team2B", 0, "team1A", true);
    const incoming = board.scoring.units!.at(-1)!.id;
    const occupant = board.scoring.units!.find((unit) => unit.location === `field:${field}`)!.id;
    board = activateTeamMoveAbility(
      board,
      "team1A",
      { type: "unforgiven", destination: `field:${field}` },
      incoming,
      [0, 1],
    );
    board = passTeamChainPriority(board, "team1A");
    board = passTeamChainPriority(board, "team2A");
    const slot = board.scoring.cards.team1B.hand.indexOf("ogs-011-024");
    board = reactWithTeamFlash(board, "team1B", slot, [occupant], [0, 1]);
    board = passTeamRound(board, "team1B");
    expect(board.scoring.units?.some((unit) => unit.location === `field:${field}`)).toBe(false);
    board = passTeamChainPriority(board, "team1A");
    board = passTeamChainPriority(board, "team2A");
    board = playTeamHiddenTideturner(board, "team1B", field);
    const tide = board.scoring.units!.at(-1)!;
    board = chooseTeamTideturnerTarget(board, "team1B", tide.id);
    board = passTeamRound(board, board.scoring.response!.priority);
    expect(board.scoring.lastMovement).toEqual({
      unit: incoming,
      type: "recalled",
      from: "base:team1A",
      to: "base:team1A",
    });
    expect(board.scoring.units?.filter((unit) => unit.location === `field:${field}`)).toEqual([
      tide,
    ]);
    expect(board.scoring.control[field]).toBe("team1B");
    expect(board.scoring.response).toBeUndefined();
  });

  it("facedown Tideturner can enter its vacated battlefield before the team chain closes", () => {
    let { board, field } = hiddenTideOpening();
    while (board.scoring.turnPlayer !== "team1A") board = playing(beginNextTeamScoringStep(board));
    board = activateTeamMoveAbility(
      board,
      "team1A",
      { type: "unforgiven", destination: "base:team1B" },
      1,
      [0, 1],
    );
    board = passTeamChainPriority(board, "team1A");
    board = passTeamChainPriority(board, "team2A");
    const flash = board.scoring.cards.team1B.hand.indexOf("ogs-011-024");
    board = reactWithTeamFlash(board, "team1B", flash, [1], [0, 1]);
    board = passTeamRound(board, "team1B");
    expect(board.scoring.units?.[0].location).toBe("base:team1B");
    expect(board.scoring.control[field]).toBe("team1B");
    const abandoned = passTeamRound(board, "team1A");
    expect(abandoned.scoring.control[field]).toBeUndefined();
    expect(abandoned.scoring.cards.team1B.trash).toContain("ogn-199-298");
    board = passTeamChainPriority(board, "team1A");
    board = passTeamChainPriority(board, "team2A");
    board = playTeamHiddenTideturner(board, "team1B", field);
    board = chooseTeamTideturnerTarget(board, "team1B", 2);
    board = passTeamRound(board, board.scoring.response!.priority);
    expect(board.scoring.units?.[1].location).toBe(`field:${field}`);
    expect(board.scoring.control[field]).toBe("team1B");
    expect(board.scoring.cards.team1B.trash).not.toContain("ogn-199-298");
  });

  it("losing personal control trashes hidden Tideturner even when the teammate takes over", () => {
    const { board, field } = hiddenTideOpening();
    for (const lost of [
      playing(resolveTeamBattlefieldControl(board, field, "team1A")),
      resolveTeamUnitMove(board, 1, "base:team1B"),
    ]) {
      expect(lost.scoring.hidden).toEqual([]);
      expect(lost.scoring.cards.team1B.trash).toContain("ogn-199-298");
      expect(lost.scoring.pendingTideturners).toBeUndefined();
    }
  });

  for (const name of ["The Syren", "Unforgiven"] as const) {
    it(`${name} pays its team activation cost before all four seats pass on moving an allied unit`, () => {
      const decks = seats();
      decks.team1B = {
        ...decks.team1B,
        legend: "ogn-305-298",
        champion: "ogn-076-298",
        main: [...Array<string>(3).fill("ogn-184-298"), ...decks.team1B.main.slice(3)],
      };
      decks.team1A = {
        ...decks.team2B,
        battlefields: decks.team1A.battlefields,
        main: [...Array<string>(3).fill("ogs-011-024"), ...decks.team2B.main.slice(3)],
      };
      const registration = createTeamMatch(decks, 4);
      if (registration.phase !== "chooseFirst") throw new Error("Expected seat selection");
      let board = playing(
        keepAll(chooseTeamStartingSeat(registration, `${registration.choosingTeam}A`, "team2B")),
      );
      while (board.scoring.turnPlayer !== "team1B")
        board = playing(beginNextTeamScoringStep(board));
      for (let i = 0; !board.scoring.cards.team1A.hand.includes("ogs-011-024") && i < 40; i++)
        for (let turn = 0; turn < 4; turn++) board = playing(beginNextTeamScoringStep(board));
      const flash = board.scoring.cards.team1A.hand.indexOf("ogs-011-024");
      expect(flash).toBeGreaterThanOrEqual(0);
      board = resolveTeamUnitFromHand(board, "team2B", 0, "team1A", false);
      const field = `field:${board.battlefields[0].owner}` as const;
      const syren = name === "The Syren";
      if (syren) {
        board = resolveTeamSyrenFromHand(
          board,
          "team1B",
          board.scoring.cards.team1B.hand.indexOf("ogn-184-298"),
        );
        board = resolveTeamUnitMove(board, 1, field);
      }
      const source = syren
        ? ({ type: "syren", gearSlot: 0 } as const)
        : ({ type: "unforgiven", destination: field } as const);
      const slots = syren ? [0] : [0, 1];
      expect(() => activateTeamMoveAbility(board, "team2B", source, 1, slots)).toThrow("open turn");
      expect(() => activateTeamMoveAbility(board, "team1B", source, 1, [])).toThrow("Energy cost");
      const initial = structuredClone(board);
      const activated = activateTeamMoveAbility(board, "team1B", source, 1, slots);
      expect(board).toEqual(initial);
      board = activated;
      expect(board.scoring.runes.team1B.ready.length).toBe(
        initial.scoring.runes.team1B.ready.length - slots.length,
      );
      expect(
        syren ? board.scoring.gear?.[0].ready === false : board.scoring.exhaustedLegends?.team1B,
      ).toBe(true);
      const unopposed = passTeamRound(board, "team1B");
      expect(unopposed.scoring.units?.[0].location).toBe(syren ? "base:team1A" : field);
      expect(unopposed.scoring.lastMovement?.type).toBe("moved");
      board = passTeamChainPriority(board, "team1B");
      board = passTeamChainPriority(board, "team2B");
      board = reactWithTeamFlash(board, "team1A", flash, syren ? [1] : [], [0, 1]);
      expect(board.scoring.response?.items).toHaveLength(2);
      board = passTeamRound(board, "team1A");
      expect(board.scoring.cards.team1A.trash).toContain("ogs-011-024");
      expect(board.scoring.response?.priority).toBe("team1B");
      for (const actor of ["team1B", "team2B", "team1A"] as const)
        board = passTeamChainPriority(board, actor);
      expect(board.scoring.units?.[0].location).toBe("base:team1A");
      board = passTeamChainPriority(JSON.parse(JSON.stringify(board)), "team2A");
      expect(board.scoring.units?.[0].location).toBe(syren ? "base:team1A" : field);
      expect(board.scoring.response).toBeUndefined();
      expect(() => activateTeamMoveAbility(board, "team1B", source, 1, slots)).toThrow(
        "ready ability source",
      );
      for (let i = 0; i < 4; i++) board = playing(beginNextTeamScoringStep(board));
      expect(syren ? board.scoring.gear?.[0].ready : !board.scoring.exhaustedLegends?.team1B).toBe(
        true,
      );
    });
  }
  it("four seats pass again after Flash responds to Tideturner and the stale swap resolves last", () => {
    let board = teamTideOpening();
    while (board.scoring.turnPlayer !== "team1B") board = playing(beginNextTeamScoringStep(board));
    const field = board.battlefields.find((f) => f.cardId !== "ogn-295-298")!.owner;
    board = resolveTeamUnitFromHand(board, "team2B", 0, "team1A", true);
    board = resolveTeamUnitMove(board, 1, `field:${field}`);
    board = resolveTeamUnitFromHand(
      board,
      "team1B",
      board.scoring.cards.team1B.hand.indexOf("ogn-199-298"),
      "team1A",
      false,
    );
    board = chooseTeamTideturnerTarget(board, "team1A", 2, 1);
    expect(() => beginNextTeamScoringStep(board)).toThrow("team chain");
    expect(() => resolveTeamTideturnerTrigger(board, 2)).toThrow("All seats");
    expect(() => passTeamChainPriority(board, "team2B")).toThrow("priority");
    const slot = board.scoring.cards.team1B.hand.indexOf("ogs-011-024");
    expect(() => reactWithTeamFlash(board, "team1B", slot, [1], [0, 1])).toThrow("priority");
    board = passTeamChainPriority(board, "team1A");
    board = passTeamChainPriority(board, "team2A");
    expect(() => reactWithTeamFlash(board, "team1B", slot, [1, 1], [0, 1])).toThrow("distinct");
    expect(() => reactWithTeamFlash(board, "team1B", slot, [1], [1, 1])).toThrow("ready runes");
    const ready = board.scoring.runes.team1B.ready.length;
    board = reactWithTeamFlash(board, "team1B", slot, [1], [0, 1]);
    expect(board.scoring.runes.team1B.ready).toHaveLength(ready - 2);
    expect(board.scoring.cards.team1B.trash).not.toContain("ogs-011-024");
    for (const actor of ["team1B", "team2B", "team1A"] as const)
      board = passTeamChainPriority(board, actor);
    expect(board.scoring.units?.[0].location).toBe(`field:${field}`);
    board = passTeamChainPriority(JSON.parse(JSON.stringify(board)), "team2A");
    expect(board.scoring.units?.[0].location).toBe("base:team1A");
    expect(board.scoring.cards.team1B.trash).toContain("ogs-011-024");
    expect(board.scoring.response?.priority).toBe("team1A");
    board = passTeamRound(board, "team1A");
    expect(board.scoring.response).toBeUndefined();
    expect(board.scoring.units?.map((unit) => unit.location)).toEqual([
      "base:team1A",
      "base:team1A",
    ]);
    for (let i = 0; i < 4; i++) board = playing(beginNextTeamScoringStep(board));
    expect(board.scoring.runes.team1B.ready).toHaveLength(ready + 2);
  });
  it("an older finalized team trigger resumes with its controller and requires all four passes", () => {
    let board = teamTideOpening();
    const field = board.battlefields.find((f) => f.cardId !== "ogn-295-298")!.owner;
    board = resolveTeamUnitFromHand(board, "team2B", 0, "team1B", true);
    board = resolveTeamUnitMove(board, 1, `field:${field}`);
    board = playTeamTide(board);
    board = chooseTeamTideturnerTarget(board, "team1B", 2, 1);
    const { response, ...legacy } = board.scoring;
    const resumed = { ...board, scoring: legacy };
    expect(() => passTeamChainPriority(resumed, "team1A")).toThrow("priority");
    const completed = passTeamRound(resumed, "team1B");
    expect(completed.scoring.units?.map((unit) => unit.location)).toEqual([
      "base:team1B",
      `field:${field}`,
    ]);
    expect(completed.scoring.pendingTideturners).toEqual([]);
    expect(completed.scoring.response).toBeUndefined();
  });
  it("Tideturner exchanges a borrowed unit but rejects a teammate's unit and preserves battlefield control", () => {
    let board = teamTideOpening();
    const field = board.battlefields.find((f) => f.cardId !== "ogn-295-298")!.owner;
    board = resolveTeamUnitFromHand(board, "team2B", 0, "team1B", true);
    board = resolveTeamUnitMove(board, 1, `field:${field}`);
    board = playing(resolveTeamBattlefieldControl(board, field, "team1B"));
    board = resolveTeamUnitFromHand(board, "team2B", 0, "team1A", true);
    board = playTeamTide(board);
    expect(() => chooseTeamTideturnerTarget(board, "team1B", 3, 3)).toThrow("another location");
    expect(() => chooseTeamTideturnerTarget(board, "team1A", 3, 1)).toThrow("this player");
    expect(() => chooseTeamTideturnerTarget(board, "team1B", 3, 2)).toThrow("you control");
    const declined = chooseTeamTideturnerTarget(board, "team1B", 3);
    expect(declined.scoring.units).toEqual(board.scoring.units);
    expect(() => resolveTeamTideturnerTrigger(declined, 3)).toThrow("No finalized");
    const chosen = chooseTeamTideturnerTarget(board, "team1B", 3, 1);
    expect(chosen.scoring.units).toEqual(board.scoring.units);
    const after = passTeamRound(JSON.parse(JSON.stringify(chosen)), "team1B");
    expect(after.scoring.units?.filter((u) => u.id !== 2)).toMatchObject([
      { location: "base:team1B", owner: "team2B", ready: true },
      { location: `field:${field}`, ready: false },
    ]);
    expect(after.scoring.control).toEqual(board.scoring.control);
    expect(after.scoring.points).toEqual(board.scoring.points);
    expect(() => resolveTeamTideturnerTrigger(after, 3)).toThrow("No finalized");
    const changed = resolveTeamUnitMove(chosen, 1, "base:team1B");
    expect(passTeamRound(changed, "team1B").scoring.units).toEqual(changed.scoring.units);
  });

  it("Tideturner enters Vilemaw's Lair even when the other unit cannot move to base", () => {
    let board = teamTideOpening();
    const field = board.battlefields.find((f) => f.cardId === "ogn-295-298")!.owner;
    board = resolveTeamUnitFromHand(board, "team2B", 0, "team1B", true);
    board = resolveTeamUnitMove(board, 1, `field:${field}`);
    board = playTeamTide(board);
    const after = passTeamRound(chooseTeamTideturnerTarget(board, "team1B", 2, 1), "team1B");
    expect(after.scoring.units?.map((unit) => unit.location)).toEqual([
      `field:${field}`,
      `field:${field}`,
    ]);
    expect(after.scoring.lastMovement).toMatchObject({ unit: 2, type: "moved" });
  });

  it("a team round cycle counts all four seats independently of team and starting position", () => {
    const pending = chooseTeamStartingSeat(createTeamMatch(seats(), 1), "team1A", "team2B");
    expect(tournamentRoundCycle(pending)).toBe(0);
    let state = playing(keepAll(pending));
    for (let i = 0; i < 8; i++) {
      expect(state.scoring.turnPlayer).toBe(state.turnOrder[i % 4]);
      expect(tournamentRoundCycle(state)).toBe(1 + Math.floor(i / 4));
      expect(remedyRoundCycleCompleted(state, 1)).toBe(i >= 4);
      state = playing(beginNextTeamScoringStep(state));
    }
  });
  it("a team player can show selected hand cards to their partner and one opponent without showing the fourth seat", () => {
    const board = teamTideOpening();
    const owner = "team1B",
      original = board.scoring.cards[owner].hand;
    const slots = [original.indexOf("ogn-199-298")];
    for (const invalid of [[-1], [original.length], [slots[0], slots[0]]])
      expect(() => showTeamHand(board, owner, ["team1A"], invalid)).toThrow("slots");
    expect(() => showTeamHand(board, owner, [owner])).toThrow("other players");
    const shown = showTeamHand(board, owner, ["team1A", "team2A"], slots);
    for (const viewer of [undefined, ...board.turnOrder]) {
      const row = projectTeamHands(shown, viewer).find((r) => r.owner === owner)!;
      expect(row.count).toBe(original.length);
      expect(row.hand).toEqual(viewer === owner ? original : undefined);
      expect(row.lastShown).toEqual(
        viewer === "team1A" || viewer === "team2A" ? ["ogn-199-298"] : undefined,
      );
      row.hand?.pop();
      row.lastShown?.pop();
    }
    expect(original).toEqual(board.scoring.cards[owner].hand);
    expect(projectTeamHands(shown, "team1A").find((r) => r.owner === owner)?.lastShown).toEqual([
      "ogn-199-298",
    ]);
    expect(
      projectTeamHands(board, "team1A").find((r) => r.owner === owner)?.lastShown,
    ).toBeUndefined();
  });
  it("showing an opening team hand shares a snapshot without exposing the mulligan replacement or the next game's hand", () => {
    const board = chooseTeamStartingSeat(createTeamMatch(seats(), 1, 3), "team1A", "team1A");
    if (board.phase !== "mulligan") throw new Error("Expected opening hands");
    const original = [...board.scoring.cards.team1A.hand];
    const shown = showTeamHand(board, "team1A", ["team1B"]);
    const after = mulliganTeamHand(JSON.parse(JSON.stringify(shown)), "team1A", [0]);
    if (after.phase !== "mulligan") throw new Error("Expected remaining mulligans");
    expect(after.scoring.cards.team1A.hand).not.toEqual(original);
    expect(projectTeamHands(after, "team1B").find((r) => r.owner === "team1A")).toEqual({
      owner: "team1A",
      count: 4,
      lastShown: original,
    });
    const next = adjudicateTeamGame(keepAll(after), { type: "draw" });
    expect(projectTeamHands(next, "team1B").find((r) => r.owner === "team1A")).toEqual({
      owner: "team1A",
      count: 4,
    });
  });
  it("a teammate can advise on a pending Tideturner without taking its controller’s priority", () => {
    let board = teamTideOpening();
    const field = board.battlefields.find((f) => f.cardId !== "ogn-295-298")!.owner;
    board = resolveTeamUnitFromHand(board, "team2B", 0, "team1B", true);
    board = resolveTeamUnitMove(board, 1, `field:${field}`);
    board = chooseTeamTideturnerTarget(playTeamTide(board), "team1B", 2, 1);
    const text = "Let Tideturner resolve.";
    const advised = playing(communicateInTeamMatch(board, "team1A", "team1B", text));
    expect(advised.scoring).toEqual(board.scoring);
    expect(() => passTeamChainPriority(advised, "team1A")).toThrow("priority");
    const resumed = passTeamRound(playing(JSON.parse(JSON.stringify(advised))), "team1B");
    expect(resumed.scoring).toEqual(passTeamRound(board, "team1B").scoring);
    for (const viewer of ["team1A", "team1B"] as const)
      expect(projectTeamMessages(resumed, viewer)).toEqual([
        { sender: "team1A", recipient: "team1B", text },
      ]);
    for (const viewer of ["team2A", "team2B", undefined] as const)
      expect(projectTeamMessages(resumed, viewer)).toEqual([]);
  });
  it("opening strategy advice stays with the two teammates through the mulligan and match result", () => {
    const pending = createTeamMatch(seats(), 1);
    expect(() =>
      communicateInTeamMatch(pending, "team1A", "team2A", "Discuss the opening"),
    ).toThrow("teammate");
    expect(() =>
      communicateInTeamMatch(pending, "team1A", "team1A", "Discuss the opening"),
    ).toThrow("teammate");
    const advised = communicateInTeamMatch(
      pending,
      "team1A",
      "team1B",
      "Consider keeping a Reaction.",
    );
    const dealt = chooseTeamStartingSeat(advised, "team1A", "team2A");
    expect(dealt).toMatchObject({ phase: "mulligan", mulliganSeat: "team2A" });
    const finished = concedeTeamGame(dealt, "team2A");
    expect(finished).toMatchObject({ phase: "finished", winner: "team1" });
    const shown = projectTeamMessages(finished, "team1B");
    expect(shown).toHaveLength(1);
    shown[0].text = "changed";
    expect(projectTeamMessages(finished, "team1B")[0].text).toBe("Consider keeping a Reaction.");
    expect(() => communicateInTeamMatch(finished, "team1A", "team1B", "another play")).toThrow(
      "finished",
    );
  });
  it("sharing a hand during a Tideturner chain leaves its target, priority and resolution unchanged", () => {
    let board = teamTideOpening();
    const field = board.battlefields.find((f) => f.cardId !== "ogn-295-298")!.owner;
    board = resolveTeamUnitFromHand(board, "team2B", 0, "team1B", true);
    board = resolveTeamUnitMove(board, 1, `field:${field}`);
    board = chooseTeamTideturnerTarget(playTeamTide(board), "team1B", 2, 1);
    const shown = playing(showTeamHand(board, "team2A", ["team2B"]));
    expect(shown.scoring.response).toEqual(board.scoring.response);
    const result = passTeamRound(shown, "team1B"),
      baseline = passTeamRound(board, "team1B");
    const { shownHands, ...remaining } = result.scoring;
    expect(shownHands?.team2B?.team2A).toEqual(board.scoring.cards.team2A.hand);
    expect(remaining).toEqual(baseline.scoring);
  });
  it("all four mulligans follow the chosen opening order and gameplay waits for the last seat", () => {
    let state = chooseTeamStartingSeat(createTeamMatch(seats(), 1), "team1A", "team2A");
    for (const player of ["team2A", "team1B", "team2B", "team1A"] as const) {
      if (state.phase !== "mulligan") throw new Error("Expected opening decisions");
      expect(state.mulliganSeat).toBe(player);
      expect(state.scoring.runes.team2A.ready).toEqual([]);
      expect(() => beginNextTeamScoringStep(state)).toThrow("No team game");
      const other = player === "team1A" ? "team2B" : "team1A";
      expect(() => mulliganTeamHand(state, other, [])).toThrow("Not this seat");
      state = mulliganTeamHand(state, player, []);
    }
    expect(state.phase).toBe("playing");
    expect(() => mulliganTeamHand(state, "team1A", [])).toThrow("Not this seat");
  });

  it("mulligans draw before recycling the chosen physical copies to the bottom", () => {
    const state = chooseTeamStartingSeat(createTeamMatch(seats(), 1), "team1A", "team1A");
    if (state.phase !== "mulligan") throw new Error("Expected opening");
    const before = state.scoring.cards.team1A;
    for (const invalid of [[0, 0], [0, 1, 2], [-1], [4], [0.5]])
      expect(() => mulliganTeamHand(state, "team1A", invalid)).toThrow("two distinct");
    const after = mulliganTeamHand(state, "team1A", [0, 3]);
    if (after.phase !== "mulligan") throw new Error("Expected next decision");
    expect(after.scoring.cards.team1A.hand).toEqual([
      before.hand[1],
      before.hand[2],
      ...before.deck.slice(0, 2),
    ]);
    expect(after.scoring.cards.team1A.deck.slice(0, -2)).toEqual(before.deck.slice(2));
    expect(after.scoring.cards.team1A.deck.slice(-2).sort()).toEqual(
      [before.hand[0], before.hand[3]].sort(),
    );
    const next = mulliganTeamHand(after, "team2A", [1]);
    expect(mulliganTeamHand(JSON.parse(JSON.stringify(after)), "team2A", [1])).toEqual(next);
  });

  it.each(["team1A", "team2A", "team1B", "team2B"] as const)(
    "with %s starting only the first seat skips its first draw and only the last channels three",
    (first) => {
      const pending = chooseTeamStartingSeat(createTeamMatch(seats(), 1), "team1A", first);
      let state = playing(keepAll(pending));
      const order = state.turnOrder;
      for (let i = 0; i < 8; i++) {
        const seat = order[i % 4];
        const { cards, runes } = state.scoring;
        expect(state.scoring.turnPlayer).toBe(seat);
        const secondRound = i >= 4 ? 1 : 0;
        expect(cards[seat].hand.length).toBe(4 + (seat === first ? 0 : 1) + secondRound);
        expect(runes[seat].ready.length).toBe((seat === order[3] ? 3 : 2) + 2 * secondRound);
        expect([...runes[seat].ready, ...runes[seat].deck].sort()).toEqual(
          [...seats()[seat].runes].sort(),
        );
        state = playing(beginNextTeamScoringStep(state));
      }
    },
  );

  it("a nearly empty rune deck channels the available rune and stays empty on later turns", () => {
    let state = playing(opening());
    // Seven visits to every seat exhaust a twelve-rune registration, including the odd last-seat channel.
    for (let n = 0; n < 28; n++) state = playing(beginNextTeamScoringStep(state));
    for (const seat of state.turnOrder) {
      expect(state.scoring.runes[seat].ready).toHaveLength(12);
      expect(state.scoring.runes[seat].deck).toEqual([]);
    }
  });
  it("burnout during an ordinary turn draw resumes that draw without channeling the seat's runes twice", () => {
    const first = playing(opening());
    const seat = first.turnOrder[1];
    const zones = first.scoring.cards[seat];
    const depleted = {
      ...first,
      scoring: {
        ...first.scoring,
        cards: { ...first.scoring.cards, [seat]: { ...zones, deck: [], trash: zones.deck } },
      },
    };
    const pending = playing(beginNextTeamScoringStep(depleted));
    expect(pending.scoring.burnout).toEqual({ player: seat, consecutive: 1 });
    expect(pending.scoring.runes[seat].ready).toHaveLength(2);
    const resumed = playing(chooseTeamBurnoutOpponent(pending, seat, first.firstPlayer));
    expect(resumed.scoring.cards[seat].hand).toHaveLength(5);
    expect(resumed.scoring.runes[seat]).toEqual(pending.scoring.runes[seat]);
    expect(resumed.scoring.turnPlayer).toBe(seat);
    expect(teamPointsForPlayer(resumed, first.firstPlayer)).toBe(1);
  });

  it("after a draw each seat gets a fresh mulligan before the retained starting seat channels again", () => {
    const first = playing(opening(3));
    const draw = adjudicateTeamGame(first, { type: "draw" });
    if (draw.phase !== "mulligan") throw new Error("Expected fresh mulligans");
    expect(draw.mulliganSeat).toBe(first.firstPlayer);
    for (const seat of draw.turnOrder) {
      expect(draw.scoring.cards[seat].hand).toHaveLength(4);
      expect(draw.scoring.runes[seat].deck).toHaveLength(12);
      expect(draw.scoring.runes[seat].ready).toEqual([]);
    }
    const resumed = playing(keepAll(draw));
    expect(resumed.scoring.runes[first.firstPlayer].ready).toHaveLength(2);
    expect(resumed.scoring.cards[first.firstPlayer].hand).toHaveLength(4);
  });

  it("eleven points from successive conquests and holds win the game for both teammates", () => {
    let state = opening();
    for (const field of playing(state).battlefields)
      state = resolveTeamBattlefieldControl(state, field.owner, "team1A");
    expect(playing(state).scoring.points).toEqual({ team1: 3, team2: 0 });
    // The partner's turns do not hold these three fields. Only their controller holds.
    for (let i = 0; i < 8; i++) state = beginNextTeamScoringStep(state);
    expect(playing(state).scoring.points.team1).toBe(9);
    const finished = beginNextTeamScoringStep(state);
    expect(finished).toMatchObject({
      phase: "finished",
      winner: "team1",
      games: [{ result: { type: "win", player: "team1A", winner: "team1" } }],
    });
  });

  it("a team cannot score the same field twice even when the other partner takes control", () => {
    const a = resolveTeamBattlefieldControl(opening(), "team1A", "team2A");
    const b = resolveTeamBattlefieldControl(a, "team1A", "team1B");
    const c = playing(resolveTeamBattlefieldControl(b, "team1A", "team2B"));
    expect(c.scoring.control.team1A).toBe("team2B");
    expect(c.scoring.points).toEqual({ team1: 1, team2: 1 });
    expect(c.scoring.scores.map((event) => event.player)).toEqual(["team2A", "team1B"]);
  });

  it("both seats read the same points after gains and losses, and an effect can win at eleven", () => {
    const gain = resolveTeamPointChange(opening(), "team2B", 8);
    const loss = resolveTeamPointChange(gain, "team2A", -3);
    expect(teamPointsForPlayer(loss, "team2B")).toBe(5);
    expect(teamPointsForPlayer(loss, "team2A")).toBe(5);
    expect(teamPointsForPlayer(loss, "team1A")).toBe(0);
    expect(teamPointsForPlayer(resolveTeamPointChange(loss, "team2B", -8), "team2A")).toBe(0);
    expect(resolveTeamPointChange(loss, "team2A", 6)).toMatchObject({
      phase: "finished",
      winner: "team2",
    });
  });

  it("a conquest on a teammate's turn exempts fields held by the scorer's ally at the scoring step", () => {
    const control = resolveTeamBattlefieldControl(opening(), "team1A", "team1A");
    const turn = beginNextTeamScoringStep(control); // team1A holds its field; team1B is the scoring partner.
    const threshold = resolveTeamPointChange(turn, "team1B", 8);
    const draw = playing(resolveTeamBattlefieldControl(threshold, "team2A", "team1B"));
    expect(draw.scoring.cards.team1B.hand).toHaveLength(5);
    expect(resolveTeamBattlefieldControl(draw, "team1B", "team1B")).toMatchObject({
      phase: "finished",
      winner: "team1",
    });
  });

  function nearVictory() {
    // team2B is first. team1B controls one field as its partner team1A starts the next turn.
    const next = playing(
      beginNextTeamScoringStep(resolveTeamBattlefieldControl(opening(), "team2A", "team1B")),
    );
    expect(next.scoring.startingControl).toEqual({ team2A: "team1B" });
    return playing(resolveTeamPointChange(resolveTeamPointChange(next, "team1B", 9), "team2A", 10));
  }

  it("the starting partner field stays ineligible after release and counts toward the active side's final point", () => {
    const initial = nearVictory();
    const lost = resolveTeamBattlefieldControl(initial, "team2A", null);
    const reclaim = playing(resolveTeamBattlefieldControl(lost, "team2A", "team1A"));
    expect(reclaim.scoring.scores).toEqual([]);
    expect(reclaim.scoring.cards.team1A.hand).toEqual(initial.scoring.cards.team1A.hand);
    const draw = playing(resolveTeamBattlefieldControl(reclaim, "team1A", "team1A"));
    expect(draw.scoring.points.team1).toBe(10);
    expect(draw.scoring.cards.team1A.hand).toEqual([
      ...initial.scoring.cards.team1A.hand,
      initial.scoring.cards.team1A.deck[0],
    ]);
    expect(draw.scoring.cards.team1A.deck).toEqual(initial.scoring.cards.team1A.deck.slice(1));
    expect(draw.scoring.cards.team1B).toEqual(initial.scoring.cards.team1B);
    expect(
      resolveTeamBattlefieldControl(JSON.parse(JSON.stringify(draw)), "team1B", "team1A"),
    ).toMatchObject({ phase: "finished", winner: "team1" });
  });

  it("a teammate's field is eligible to opponents and does not excuse their third conquest", () => {
    const initial = nearVictory();
    const one = resolveTeamBattlefieldControl(initial, "team1A", "team2B");
    const two = playing(resolveTeamBattlefieldControl(one, "team1B", "team2B"));
    expect(two.scoring.points.team2).toBe(10);
    expect(two.scoring.cards.team2B.hand).toHaveLength(6);
    expect(resolveTeamBattlefieldControl(two, "team2A", "team2B")).toMatchObject({
      phase: "finished",
      winner: "team2",
    });
  });

  it("an incomplete final conquest still scores and cannot draw again when its partner reconquers", () => {
    const before = nearVictory();
    const once = resolveTeamBattlefieldControl(before, "team1A", "team1B");
    const enemy = resolveTeamBattlefieldControl(once, "team1A", "team2B");
    const again = playing(resolveTeamBattlefieldControl(enemy, "team1A", "team1A"));
    expect(again.scoring.points).toEqual(before.scoring.points);
    expect(again.scoring.cards.team1B.hand).toHaveLength(5);
    expect(again.scoring.cards.team1A.hand).toEqual(before.scoring.cards.team1A.hand);
    expect(again.scoring.scores.map((score) => score.award)).toEqual(["draw", "draw"]);
  });

  it("a second empty burnout immediately closes the game for the selected opposing team", () => {
    const before = nearVictory();
    const noCards = {
      ...before,
      scoring: {
        ...before.scoring,
        cards: {
          ...before.scoring.cards,
          team1A: { deck: [], hand: before.scoring.cards.team1A.hand, trash: [] },
        },
      },
    };
    const waiting = resolveTeamBattlefieldControl(noCards, "team1A", "team1A");
    const retry = playing(chooseTeamBurnoutOpponent(waiting, "team1A", "team2A"));
    expect(retry.scoring.points.team2).toBe(11);
    expect(retry.scoring.burnout).toEqual({ player: "team1A", consecutive: 2 });
    expect(chooseTeamBurnoutOpponent(retry, "team1A", "team2B")).toMatchObject({
      phase: "finished",
      winner: "team2",
    });
  });

  it("a new game resets both teams' points and deals every seat four cards from its own registered main deck", () => {
    const state = playing(opening(3));
    const scored = resolveTeamBattlefieldControl(state, "team1A", "team1A");
    const next = playing(keepAll(adjudicateTeamGame(scored, { type: "draw" })));
    expect(next.scoring.points).toEqual({ team1: 0, team2: 0 });
    expect(next.scoring.scores).toEqual([]);
    expect(next.scoring.control).toEqual({});
    for (const seat of next.turnOrder) {
      const zones = next.scoring.cards[seat];
      expect(zones.hand).toHaveLength(4);
      expect(zones.deck).toHaveLength(35);
      expect([...zones.hand, ...zones.deck].sort()).toEqual([...seats()[seat].main].sort());
    }
  });

  it("a substituted final-point draw recycles trash and only the drawing seat chooses an opponent for burnout", () => {
    const before = nearVictory();
    const zones = before.scoring.cards.team1A;
    const low = {
      ...before,
      scoring: {
        ...before.scoring,
        points: { team1: 10, team2: 0 },
        cards: {
          ...before.scoring.cards,
          team1A: { hand: zones.hand, deck: [], trash: zones.deck },
        },
      },
    };
    const waiting = playing(resolveTeamBattlefieldControl(low, "team1A", "team1A"));
    expect(waiting.scoring.burnout).toEqual({ player: "team1A", consecutive: 1 });
    expect(() => beginNextTeamScoringStep(waiting)).toThrow("pending burnout");
    expect(() => chooseTeamBurnoutOpponent(waiting, "team1B", "team2A")).toThrow(
      "No burnout choice",
    );
    expect(() => chooseTeamBurnoutOpponent(waiting, "team1A", "team1B")).toThrow(
      "Choose an opponent",
    );
    const result = playing(chooseTeamBurnoutOpponent(waiting, "team1A", "team2B"));
    expect(result.scoring.points).toEqual({ team1: 10, team2: 1 });
    expect(result.scoring.cards.team1A.hand).toHaveLength(zones.hand.length + 1);
    expect(result.scoring.cards.team1A.trash).toEqual([]);
    expect(result.scoring.burnout).toBeUndefined();
  });

  it.each(["team1A", "team1B", "team2A", "team2B"] as const)(
    "a concession by %s loses the game for both partners and ends the default match",
    (player) => {
      const state = opening();
      const winner = player.startsWith("team1") ? "team2" : "team1";
      const finished = concedeTeamGame(state, player);
      expect(finished).toMatchObject({
        phase: "finished",
        winner,
        games: [{ firstPlayer: "team2B", result: { type: "concede", player, winner } }],
      });
      expect(state.games).toEqual([]);
      expect(() => concedeTeamGame(finished, player)).toThrow("No team game");
      expect(() => chooseTeamStartingSeat(finished, player, player)).toThrow("No starting seat");
    },
  );

  it.each(["team1A", "team1B", "team2A", "team2B"] as const)(
    "a win or loss for %s is awarded to the appropriate team",
    (player) => {
      const state = opening();
      const [team, opponent] = player.startsWith("team1") ? ["team1", "team2"] : ["team2", "team1"];
      expect(adjudicateTeamGame(state, { type: "win", player })).toMatchObject({
        phase: "finished",
        winner: team,
      });
      expect(adjudicateTeamGame(state, { type: "loss", player })).toMatchObject({
        phase: "finished",
        winner: opponent,
      });
    },
  );

  it("the losing team chooses any starting seat next game and either partner can earn its second win", () => {
    const game = opening(3);
    const waiting = concedeTeamGame(game, "team2A");
    expect(waiting).toMatchObject({ phase: "chooseFirst", choosingTeam: "team2" });
    expect(() => chooseTeamStartingSeat(waiting, "team1B", "team1A")).toThrow(
      "Only the selected team",
    );
    expect(() => concedeTeamGame(waiting, "team2B")).toThrow("No team game");
    const next = keepAll(chooseTeamStartingSeat(waiting, "team2B", "team1B"));
    expect(next).toMatchObject({
      phase: "playing",
      turnOrder: ["team1B", "team2B", "team1A", "team2A"],
    });
    const tied = adjudicateTeamGame(next, { type: "win", player: "team2A" });
    expect(tied).toMatchObject({ phase: "chooseFirst", choosingTeam: "team1" });
    const last = chooseTeamStartingSeat(tied, "team1A", "team2A");
    expect(adjudicateTeamGame(last, { type: "win", player: "team2B" })).toMatchObject({
      phase: "finished",
      winner: "team2",
    });
  });

  it("consecutive drawn team games retain the last chosen order and award neither team a win", () => {
    const waiting = concedeTeamGame(opening(3), "team1A");
    const previous = keepAll(chooseTeamStartingSeat(waiting, "team1B", "team1A"));
    if (previous.phase !== "playing") throw new Error("Expected a team game");
    const next = adjudicateTeamGame(previous, { type: "draw" });
    const resumed = keepAll(adjudicateTeamGame(JSON.parse(JSON.stringify(next)), { type: "draw" }));
    expect(resumed).toEqual(keepAll(adjudicateTeamGame(next, { type: "draw" })));
    expect(resumed).toMatchObject({
      phase: "playing",
      turnOrder: previous.turnOrder,
      battlefields: previous.battlefields,
      games: [
        { result: { winner: "team2" } },
        { result: { type: "draw" } },
        { result: { type: "draw" } },
      ],
    });
    expect(() => chooseTeamStartingSeat(resumed, "team2A", "team2A")).toThrow("No starting seat");
    const tied = concedeTeamGame(resumed, "team2A");
    expect(tied).toMatchObject({ phase: "chooseFirst", choosingTeam: "team2" });
  });

  it("the November Rules Hub admits all released sets in a four-seat Constructed match", () => {
    const decks = seats();
    const mixed = ["ogs-005-024", "sfd-033-221", "unl-033-219", "ven-024-166", "rad-026-167"];
    decks.team2A.main = [...mixed, ...decks.team2A.main.slice(mixed.length)];
    const sets = releasedStandardSets("2026-11-23");
    const match = createTeamMatch(decks, 1, 3, "2026-11-23", sets);
    expect(match.mainDecks.team2A).toEqual(decks.team2A.main);
    decks.team2A.sideboard = ["sfd-048-221"];
    expect(() => createTeamMatch(decks, 1, 3, "2026-11-23", sets)).toThrow(
      "team2A: Banned in 2v2: Stellacorn Herder",
    );
  });

  it("a team cannot register Packed Amphitheater until its regional Standard release", () => {
    expect(() =>
      registerTeamMatch(seats(), 1, undefined, releasedStandardSets("2026-10-22")),
    ).toThrow("No legal Standard printing for Packed Amphitheater");
    expect(
      registerTeamMatch(seats(), 1, undefined, releasedStandardSets("2026-10-23")).fields.team1A,
    ).toContain("rad-164-167");
  });
  it("allows opposing teams to register identical decks and keeps all six allied battlefield names distinct", () => {
    const decks = seats();
    const registered = registerTeamMatch(decks, 1);
    expect(registered.fields.team1A).toEqual(registered.fields.team2A);
    expect(registered.fields.team1B).toEqual(registered.fields.team2B);
    expect(new Set([...registered.fields.team1A, ...registered.fields.team1B]).size).toBe(6);
  });

  it.each(["team1B", "team2B"] as const)(
    "rejects an allied battlefield reprint in %s before opening selection",
    (seat) => {
      const decks = seats();
      decks[seat].battlefields = [...decks[seat].battlefields.slice(0, 2), "rad-184-167"];
      expect(() => registerTeamMatch(decks, 1)).toThrow(
        "both teammates registered Packed Amphitheater",
      );
    },
  );

  it("rejects the same allied Champion Legend under different printing IDs", () => {
    const decks = seats();
    decks.team1B = {
      ...decks.team1B,
      legend: "ogn-304-298",
      champion: decks.team1A.champion,
      main: decks.team1A.main,
      runes: decks.team1A.runes,
    };
    expect(() => registerTeamMatch(decks, 2)).toThrow(
      "team1: teammates must use different Champion Legends",
    );
  });

  it("checks every seat against the constructed 2v2 ban list and deck size", () => {
    const decks = seats();
    decks.team2B.sideboard = ["ogn-168-298"];
    expect(() => registerTeamMatch(decks, 1)).not.toThrow(); // Fight or Flight is permitted in 2v2.
    decks.team2B.sideboard = ["ogn-077-298"];
    expect(() => registerTeamMatch(decks, 1)).toThrow("team2B: Banned in 2v2: Zhonya's Hourglass");
    decks.team2B.sideboard = [];
    decks.team2B.main = [...decks.team2B.main, "ven-097-166"];
    expect(() => registerTeamMatch(decks, 1)).toThrow(
      "2v2 main deck including chosen champion requires exactly 40 cards",
    );
  });

  it.each(["team1A", "team2A", "team1B", "team2B"] as const)(
    "rotates AB seat order from %s and selects battlefields only from the other three owners",
    (first) => {
      const decks = seats();
      const registered = registerTeamMatch(decks, 71232);
      const opening = prepareTeamBattlefields(registered, registered.choosingTeam, first);
      const order = ["team1A", "team2A", "team1B", "team2B"];
      const index = order.indexOf(first);
      expect(opening.turnOrder).toEqual([...order.slice(index), ...order.slice(0, index)]);
      expect(opening.battlefields.map((field) => field.owner)).toEqual(opening.turnOrder.slice(1));
      for (const field of opening.battlefields)
        expect(decks[field.owner].battlefields).toContain(field.cardId);
      expect(
        prepareTeamBattlefields(
          JSON.parse(JSON.stringify(registered)),
          registered.choosingTeam,
          first,
        ),
      ).toEqual(opening);
    },
  );

  it("each nonstarting seat can contribute any of its three registered battlefields", () => {
    const decks = seats();
    const seen = {
      team2A: new Set<string>(),
      team1B: new Set<string>(),
      team2B: new Set<string>(),
    };
    for (let seed = 1; seed <= 32; seed++) {
      const registration = registerTeamMatch(decks, seed * 7919);
      const opening = prepareTeamBattlefields(registration, registration.choosingTeam, "team1A");
      for (const field of opening.battlefields) {
        if (field.owner === "team1A") throw new Error("Starting seat contributed a battlefield");
        seen[field.owner].add(field.cardId);
      }
    }
    for (const owner of ["team2A", "team1B", "team2B"] as const)
      expect(seen[owner]).toEqual(new Set(decks[owner].battlefields));
  });

  it("either team can earn the opening decision and the other team cannot take it", () => {
    const decks = seats();
    const draws = [1, 8192].map((seed) => registerTeamMatch(decks, seed));
    expect(draws.map((draw) => draw.choosingTeam)).toEqual(["team1", "team2"]);
    for (const draw of draws) {
      const opponent = draw.choosingTeam === "team1" ? "team2" : "team1";
      expect(() => prepareTeamBattlefields(draw, opponent, "team1B")).toThrow(
        "Only the selected team",
      );
      expect(prepareTeamBattlefields(draw, draw.choosingTeam, "team2B").turnOrder[0]).toBe(
        "team2B",
      );
    }
  });
});

describe("Magma Chamber card target controllers", () => {
  it.each([
    ["team1A", "team1B", "team2A", "team2B"],
    ["team1B", "team1A", "team2B", "team2A"],
    ["team2A", "team2B", "team1A", "team1B"],
    ["team2B", "team2A", "team1B", "team1A"],
  ] as const)(
    "%s distinguishes friendly movement from Tideturner's personal control requirement",
    (actor, partner, opponent, otherOpponent) => {
      const tide = getGameplayCard("ogn-199-298").behavior!.triggers![0].targets![0];
      const controllers = [actor, partner, opponent, otherOpponent];
      const eligible = (relation: typeof tide.relation) =>
        controllers.filter((seat) => matchesTeamControllerRelation(actor, seat, relation));
      expect(eligible(tide.relation)).toEqual([actor]);
      for (const id of ["ogn-184-298", "ogn-259-298", "ogn-305-298", "ogn-305-star-298"]) {
        const movement = getGameplayCard(id).behavior!.activated![0].targets![0];
        expect(eligible(movement.relation)).toEqual([actor, partner]);
      }
      expect(eligible("enemy")).toEqual([opponent, otherOpponent]);
      expect(eligible(undefined)).toEqual(controllers);
    },
  );
});
