import { expect, it } from "vitest";
import {
  createStandardEvent,
  selectStandardEventDeck,
  startStandardEvent,
  createStandardEventMatch,
  issueTournamentProxy,
  requestEventWatcherWording,
  answerEventWatcherWording,
  viewEventWatcherWording,
  type DeckList,
  type EventLevel,
  type OfficialProxy,
  type PairingCardInspection,
  type PhysicalCardInspection,
  type StandardEvent,
} from "./index.ts";
import { deck, Match } from "./match-test-helpers.ts";

function setup(level: EventLevel = "professional", list: DeckList = deck()) {
  let event = createStandardEvent(["A", "B"], level);
  for (const p of ["A", "B"]) event = selectStandardEventDeck(event, p, list, true);
  return startStandardEvent(event);
}
const proxy: OfficialProxy = {
  id: "paper-1",
  entrant: "A",
  cardId: deck().main[0],
  reason: { kind: "unusable" },
};
const slot: PhysicalCardInspection = {
  entrant: "A",
  section: "main",
  slot: 0,
  presentation: { kind: "proxy", issuance: proxy.id },
};
function pair(
  event: StandardEvent,
  cards: PhysicalCardInspection[],
  broadcast?: PairingCardInspection["broadcast"],
) {
  return createStandardEventMatch(event, ["A", "B"], {
    bestOf: 3,
    seed: 24,
    designatedPlayer: "p1",
    physicalInspection: { cards, broadcast },
  });
}

it("allows only a head-judge-issued physical proxy at every OPL and deals the original card identity", () => {
  for (const level of ["casual", "competitive", "professional"] as const) {
    const event = setup(level);
    expect(() => pair(event, [slot])).toThrow("distinct official proxy");
    expect(() => issueTournamentProxy(event, "judge", proxy)).toThrow("Only the head judge");
    const issued = issueTournamentProxy(event, "headJudge", proxy);
    expect(event.officialProxies).toBeUndefined();
    const m = new Match();
    m.state = pair(JSON.parse(JSON.stringify(issued)), [slot]);
    m.start();
    const game = m.state.game!,
      p = game.players.p1;
    expect([...p.hand, ...p.deck].map((id) => game.cards[id].cardId).sort()).toEqual(
      [...deck().main].sort(),
    );
  }
});

it("binds each proxy to its event entrant and card and forbids counting one physical copy twice", () => {
  const event = issueTournamentProxy(setup(), "headJudge", proxy);
  expect(() => pair(event, [slot, { ...slot, slot: 1 }])).toThrow("distinct official proxy");
  expect(() => pair(event, [{ ...slot, slot: 3 }])).toThrow("distinct official proxy");
  expect(() => pair(event, [{ ...slot, entrant: "B" }])).toThrow("distinct official proxy");
  expect(() => pair(setup(), [slot])).toThrow("distinct official proxy");
  expect(() => issueTournamentProxy(event, "headJudge", proxy)).toThrow("new physical proxy");
});

it("permits discretionary proxies for unavailable decklist, presentation and marked-card replacements", () => {
  for (const kind of [
    "decklistCorrection",
    "presentationCorrection",
    "markedCardReplacement",
  ] as const) {
    const event = issueTournamentProxy(setup(), "headJudge", {
      ...proxy,
      reason: { kind, replacementUnavailableInTime: true },
    });
    expect(pair(event, [slot]).registered.p1.main).toEqual(deck().main);
    const available = JSON.parse(
      JSON.stringify({ ...proxy, reason: { kind, replacementUnavailableInTime: false } }),
    );
    expect(() => issueTournamentProxy(setup(), "headJudge", available)).toThrow(
      "timely replacement",
    );
  }
});

it("rejects alters that change identifying information, conceal artwork, give substantial advice or contain offensive material", () => {
  const event = setup();
  for (const field of ["name", "might", "mightBonus", "cost"] as const)
    expect(() =>
      pair(event, [{ ...slot, presentation: { kind: "alter", alteredOrObscured: [field] } }]),
    ).toThrow("competition-legal");
  for (const field of ["unrecognizableArt", "substantialAdvice", "offensiveMaterial"] as const)
    expect(() =>
      pair(event, [{ ...slot, presentation: { kind: "alter", [field]: true } }]),
    ).toThrow("competition-legal");
  expect(pair(event, [{ ...slot, presentation: { kind: "alter" } }]).registered.p1.main).toEqual(
    deck().main,
  );
});

it("applies the broadcast judge's alter decision before gameplay and accepts the official unaltered replacement", () => {
  const event = issueTournamentProxy(setup(), "headJudge", proxy);
  const alter: PhysicalCardInspection = {
    ...slot,
    presentation: { kind: "alter", outsideRiotIP: true },
  };
  expect(pair(event, [alter]).registered.p1.main).toEqual(deck().main);
  expect(pair(event, [alter], {}).registered.p1.main).toEqual(deck().main);
  expect(() => pair(event, [alter], { disallowOutsideRiotIP: true })).toThrow(
    "before broadcast gameplay",
  );
  expect(
    pair(event, [{ ...slot, presentation: { kind: "alter" } }], { disallowOutsideRiotIP: true })
      .registered.p1.main,
  ).toEqual(deck().main);
  expect(() =>
    pair(event, [{ ...slot, presentation: { kind: "alter" } }], { disallowAlters: true }),
  ).toThrow("before broadcast gameplay");
  expect(() => pair(event, [{ ...slot, officialUnalteredRequired: true }], {})).toThrow(
    "official unaltered",
  );
  expect(
    pair(
      event,
      [{ ...slot, officialUnalteredRequired: true, presentation: { kind: "official" } }],
      { disallowAlters: true },
    ).registered.p1.main,
  ).toEqual(deck().main);
  expect(() => pair(event, [{ ...alter, rejectedByHeadJudge: true }])).toThrow(
    "head judge rejected",
  );
});

it("requires intact Might on Lee Sin and intact Might Bonus on Doran's Shield before pairing", () => {
  const list = { ...deck(), sideboard: ["sfd-033-221"] };
  const event = setup("competitive", list);
  for (const [section, field] of [
    ["champion", "might"],
    ["sideboard", "mightBonus"],
  ] as const) {
    const card = { entrant: "B", section, slot: 0, presentation: { kind: "alter" as const } };
    expect(() =>
      pair(event, [{ ...card, presentation: { kind: "alter", alteredOrObscured: [field] } }]),
    ).toThrow("competition-legal");
    expect(() => pair(event, [{ ...card, rejectedByHeadJudge: true }])).toThrow(
      "head judge rejected",
    );
    expect(pair(event, [card]).registered.p2[section]).toEqual(list[section]);
  }
});

it("inspects Main Deck, Chosen Champion, rune and battlefield sleeves according to the event level", () => {
  for (const level of ["casual", "competitive", "professional"] as const) {
    const event = setup(level);
    for (const section of ["main", "champion", "runes", "battlefields"] as const) {
      const card = { ...slot, section, presentation: { kind: "official" as const }, sleeve: null };
      if (level === "casual") {
        expect(pair(event, [card]).registered.p1[section]).toEqual(deck()[section]);
        expect(() =>
          createStandardEventMatch(event, ["A", "B"], {
            bestOf: 3,
            seed: 24,
            designatedPlayer: "p1",
            physicalInspection: { sleevesRequired: true, cards: [card] },
          }),
        ).toThrow("in a sleeve");
      } else expect(() => pair(event, [card])).toThrow("in a sleeve");
      expect(
        pair(event, [{ ...card, sleeve: { opaqueBack: true } }]).registered.p1[section],
      ).toEqual(deck()[section]);
    }
  }
});

it("opaque backs are required at every level and reflective backs or holographic patterns are barred at high OPL", () => {
  const card = { ...slot, presentation: { kind: "official" as const } };
  for (const level of ["casual", "competitive", "professional"] as const) {
    const event = setup(level);
    expect(() => pair(event, [{ ...card, sleeve: { opaqueBack: false } }])).toThrow(
      "opaque-backed",
    );
    for (const finish of [{ highlyReflectiveBack: true }, { holographicPattern: true }]) {
      const inspected = { ...card, sleeve: { opaqueBack: true, ...finish } };
      if (level === "casual")
        expect(pair(event, [inspected]).registered.p1.main).toEqual(deck().main);
      else expect(() => pair(event, [inspected])).toThrow("high OPL");
    }
  }
});

it("compares sleeve design, ordered layers and orientation separately for each entrant and deck", () => {
  const event = setup();
  const sleeve = {
    opaqueBack: true,
    configuration: { layers: ["clear inner", "blue outer"], orientation: "upright" as const },
  };
  const main = { ...slot, presentation: { kind: "official" as const }, sleeve };
  const unknown = { ...main, slot: 1, sleeve: { opaqueBack: true } };
  for (const configuration of [
    { ...sleeve.configuration, layers: ["blue outer"] },
    { ...sleeve.configuration, layers: ["clear inner", "red outer"] },
    { ...sleeve.configuration, layers: ["blue outer", "clear inner"] },
    { ...sleeve.configuration, orientation: "inverted" as const },
  ]) {
    const different = { ...main, slot: 2, sleeve: { opaqueBack: true, configuration } };
    expect(() => pair(event, [main, unknown, different])).toThrow("within the deck");
    expect(() => pair(event, [different, unknown, main])).toThrow("within the deck");
    expect(() =>
      pair(event, [
        { ...main, section: "runes" },
        { ...different, section: "runes" },
      ]),
    ).toThrow("within the deck");
    expect(
      pair(event, [main, { ...different, section: "runes" }, { ...different, entrant: "B" }])
        .registered.p1.main,
    ).toEqual(deck().main);
  }
  const champion = {
    ...main,
    section: "champion" as const,
    sleeve: {
      ...sleeve,
      configuration: {
        ...sleeve.configuration,
        layers: ["clear inner", "champion outer", "oversleeve"],
      },
    },
  };
  expect(pair(event, [main, { ...main, slot: 1 }, champion]).registered.p1.champion).toBe(
    deck().champion,
  );
});

it("a casual deck may be entirely unsleeved but cannot mix bare and sleeved cards", () => {
  const event = setup("casual");
  const bare = { ...slot, presentation: { kind: "official" as const }, sleeve: null };
  const second = { ...bare, slot: 1 };
  expect(pair(event, [bare, second]).registered.p1.main).toEqual(deck().main);
  const sleeved = { ...second, sleeve: { opaqueBack: true } };
  expect(() => pair(event, [bare, sleeved])).toThrow("every card");
  expect(() => pair(event, [sleeved, bare])).toThrow("every card");
  expect(pair(event, [bare, { ...sleeved, section: "runes" }]).registered.p1.runes).toEqual(
    deck().runes,
  );
});

it("official cards in different printed languages register and play as the same card", () => {
  const spider = "ven-097-166",
    rune = "ogn-166-298";
  const list = {
    legend: "ogn-251-298",
    champion: "ogn-030-298",
    main: Array<string>(39).fill(spider),
    runes: Array<string>(12).fill(rune),
    battlefields: deck().battlefields,
  };
  const event = setup("professional", list);
  const start = (languages: string[]) => {
    const match = new Match();
    match.state = pair(
      event,
      list.main.map((_, i) => ({
        entrant: "A",
        section: "main",
        slot: i,
        presentation: { kind: "official", printedLanguage: languages[i % languages.length] },
      })),
    );
    match.start();
    for (const p of ["p1", "p2"] as const)
      match.act(p, { type: "gameAction", action: { type: "mulligan", cards: [] } });
    function resolveBeginning() {
      while (match.state.game!.chain.length)
        match.act(match.state.game!.priority, { type: "gameAction", action: { type: "pass" } });
    }
    for (const p of ["p1", "p2"] as const) {
      resolveBeginning();
      match.act(p, { type: "gameAction", action: { type: "endTurn" } });
    }
    resolveBeginning();
    const pool = Object.values(match.state.game!.cards).filter(
      (c) => c.controller === "p1" && c.zone === "board" && c.ready && c.cardId === rune,
    );
    for (const c of pool.slice(0, 3))
      match.act("p1", { type: "gameAction", action: { type: "rune", card: c.id, mode: "energy" } });
    const card = match.state.game!.players.p1.hand[0];
    match.act("p1", { type: "gameAction", action: { type: "play", card } });
    expect(match.state.game!.cards[card]).toMatchObject({
      cardId: spider,
      zone: "board",
      location: "p1:base",
    });
    return match.state.game;
  };
  expect(start(["简体中文", "English", "Français"])).toEqual(
    start(["English", "English", "English"]),
  );
  expect(() =>
    pair(event, [
      { ...slot, presentation: { kind: "official", printedLanguage: "简体中文" }, sleeve: null },
    ]),
  ).toThrow("sleeve");
});

it("a deckbuilder can receive Watcher wording without a pairing and ask again between rounds", () => {
  let event = createStandardEvent(["A", "B"], "competitive");
  for (const stage of ["registration", "started"] as const) {
    expect(event.phase).toBe(stage);
    const request = { cardName: "Vanguard Sergeant", language: "Português" };
    event = requestEventWatcherWording(event, "A", request);
    const latest = viewEventWatcherWording(event, "A").at(-1)!;
    expect(latest.text).toBeUndefined();
    expect(viewEventWatcherWording(event, "B")).toEqual([]);
    expect(() =>
      answerEventWatcherWording(event, latest.number, { language: "English", text: "" }),
    ).toThrow("preferred language");
    event = answerEventWatcherWording(JSON.parse(JSON.stringify(event)), latest.number, {
      language: request.language,
      text: "",
    });
    expect(viewEventWatcherWording(event, "A").at(-1)?.text).toBe("");
    if (stage === "registration") {
      for (const entrant of ["A", "B"])
        event = selectStandardEventDeck(event, entrant, deck(), true);
      event = startStandardEvent(event);
    }
  }
});
