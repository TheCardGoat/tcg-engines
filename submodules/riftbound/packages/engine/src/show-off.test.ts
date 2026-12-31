import { describe, expect, it, vi } from "vitest";
import * as definitions from "@tcg/riftbound-cards/gameplay";
import type { CardBehavior } from "@tcg/riftbound-types";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import { RiftboundTestEngine, applyAction, might, projectGame, suggestedActions } from "./index.ts";
import type { PlayerFixture, PlayerId } from "./index.ts";
const construct = "rad-011-167",
  prep = "rad-032-167",
  empyrean = "rad-060-167",
  roar = "rad-082-167",
  guardian = "rad-103-167",
  display = "rad-127-167";
const unit = "ogn-219-298",
  big = "ogn-088-298",
  gear = "sfd-095-221",
  mech = "rad-055-167",
  hidden = "ogn-083-298",
  yi = "unl-059-219";
const runes = [
  "ogn-007-298",
  "ogn-042-298",
  "ogn-089-298",
  "ogn-126-298",
  "ogn-166-298",
  "ogn-214-298",
];
function setup(
  player: PlayerId,
  own: PlayerFixture = {},
  enemy: PlayerFixture = {},
  fields = ["ogn-278-298", "ogn-278-298"],
) {
  const opponent = player === "p1" ? "p2" : "p1";
  const resources = () => runes.flatMap((cardId) => Array.from({ length: 8 }, () => ({ cardId })));
  const g = new RiftboundTestEngine(
    {
      [player]: { ...own, board: [...resources(), ...(own.board ?? [])] },
      [opponent]: { ...enemy, board: [...resources(), ...(enemy.board ?? [])] },
    },
    fields,
  );
  if (player === "p2") g.act("p1", { type: "endTurn" });
  return g;
}
function fund(g: RiftboundTestEngine, player: PlayerId, cardId: string) {
  const cost = getGameplayCard(cardId).cost;
  g.energy(player, cost.energy);
  if (cost.power)
    g.power(
      player,
      runes.find((id) => getGameplayCard(id).domains.includes(cost.domains[0]))!,
      cost.power,
    );
}
function settle(g: RiftboundTestEngine) {
  for (let i = 0; i < 100; i++) {
    const s = g.state;
    if (s.prompt?.type === "orderTriggers")
      g.act(s.prompt.player, { type: "orderTriggers", ids: s.prompt.ids });
    else if (s.prompt || !s.chain.length) return;
    else g.pass();
  }
  throw new Error("Unsettled");
}
function play(
  g: RiftboundTestEngine,
  p: PlayerId,
  id: string,
  showOff?: string[][],
  targets?: string[][],
) {
  fund(g, p, id);
  g.act(p, { type: "play", card: g.id(p, id, "hand"), showOff, targets });
}
const revealEvents = (g: RiftboundTestEngine, id: string) =>
  g.state.events.filter((e) => e.type === "revealed" && e.card === id);

describe("Show Off during finalization", () => {
  for (const player of ["p1", "p2"] as const) {
    for (const mode of ["hand", "board", "token", "decline"] as const)
      it(`${player}'s Construct enters ready only after showing off ${mode}`, () => {
        const selected = mode === "token" ? "token:mech" : mech;
        const g = setup(player, {
          hand: [construct, ...(mode === "hand" ? [selected] : [])],
          board: mode === "board" || mode === "token" ? [{ cardId: selected }] : [],
        });
        const shown =
          mode === "decline"
            ? undefined
            : g.id(player, selected, mode === "hand" ? "hand" : "board");
        play(g, player, construct, shown ? [[shown]] : undefined);
        expect(g.state.cards[g.id(player, construct, "board")].ready).toBe(mode !== "decline");
        if (shown) {
          expect(g.state.cards[shown].zone).toBe(mode === "hand" ? "hand" : "board");
          expect(revealEvents(g, shown)).toHaveLength(mode === "hand" ? 1 : 0);
          expect(
            g.state.events.filter((e) => e.type === "targeted" && e.card === shown),
          ).toHaveLength(0);
        }
      });
    for (const mode of ["hand", "board", "decline"] as const)
      it(`${player}'s Roar snapshots the ${mode} choice and targets only its damage victim`, () => {
        const g = setup(
          player,
          {
            hand: [roar, ...(mode === "hand" ? [unit] : [])],
            board: mode === "board" ? [{ cardId: unit, buff: 2 }] : [],
          },
          { board: [{ cardId: big }] },
        );
        const enemy = player === "p1" ? "p2" : "p1",
          victim = g.id(enemy, big, "board"),
          shown =
            mode === "decline" ? undefined : g.id(player, unit, mode === "hand" ? "hand" : "board");
        const action = {
          type: "play" as const,
          card: g.id(player, roar, "hand"),
          showOff: shown ? [[shown]] : [[]],
          targets: shown ? [[victim]] : [[]],
        };
        fund(g, player, roar);
        expect([...suggestedActions(g.state, player)]).toContainEqual(
          expect.objectContaining(action),
        );
        const saved = applyAction(JSON.parse(JSON.stringify(g.state)), player, action);
        g.act(player, action);
        expect(saved.ok).toBe(true);
        if (saved.ok)
          expect(JSON.parse(JSON.stringify(saved.state))).toEqual(
            JSON.parse(JSON.stringify(g.state)),
          );
        if (shown) {
          expect(
            g.state.events.filter((e) => e.type === "targeted" && e.card === shown),
          ).toHaveLength(0);
          expect(revealEvents(g, shown)).toHaveLength(mode === "hand" ? 1 : 0);
        }
        settle(g);
        expect(g.state.cards[victim]).toMatchObject({
          zone: "board",
          damage: mode === "decline" ? 0 : mode === "hand" ? 4 : 6,
        });
      });
    for (const mode of ["hand", "board", "decline"] as const)
      it(`${player}'s Gutter Guardian gains Power for ${mode} Show Off`, () => {
        const g = setup(player, {
          hand: [guardian, ...(mode === "hand" ? [hidden] : [])],
          board: mode === "board" ? [{ cardId: guardian }] : [],
        });
        const shown =
          mode === "decline"
            ? undefined
            : g.id(player, mode === "hand" ? hidden : guardian, mode === "hand" ? "hand" : "board");
        play(g, player, guardian, shown ? [[shown]] : undefined);
        // Core 430.2: triggered Add abilities resolve as soon as they finalize.
        expect(g.state.players[player].power.universal ?? 0).toBe(mode === "decline" ? 0 : 1);
        settle(g);
        expect(g.state.players[player].power.universal ?? 0).toBe(mode === "decline" ? 0 : 1);
      });
    for (const shown of [false, true])
      it(`${player}'s Rousing Display plays ${shown ? 4 : 2} tokens`, () => {
        const g = setup(player, { hand: [display, big] });
        const id = g.id(player, big, "hand");
        play(g, player, display, shown ? [[id]] : undefined);
        settle(g);
        expect(g.ids(player, "ogn-271-298", "board")).toHaveLength(shown ? 4 : 2);
        for (const token of g.ids(player, "ogn-271-298", "board"))
          expect(g.state.cards[token]).toMatchObject({ location: `${player}:base`, ready: false });
        expect(g.state.cards[id].zone).toBe("hand");
      });
  }
});

describe("Show Off information and illegal choices", () => {
  it("rejects Gutter Guardian showing a facedown card without revealing it or spending resources", () => {
    const g = setup("p1", {
      hand: [guardian, hidden],
      board: [{ cardId: unit, location: "battlefield:0" }],
    });
    g.power("p1", runes[0]);
    const facedown = g.id("p1", hidden, "hand");
    g.act("p1", { type: "hide", card: facedown, location: "battlefield:0" });
    fund(g, "p1", guardian);
    const before = g.state;
    expect(
      g.attempt("p1", { type: "play", card: g.id("p1", guardian, "hand"), showOff: [[facedown]] })
        .ok,
    ).toBe(false);
    expect(g.state).toEqual(before);
    expect(revealEvents(g, facedown)).toHaveLength(0);
    expect(JSON.stringify(projectGame(g.state, "p2"))).not.toContain(hidden);
  });
  it("a failed payment rolls back a hand reveal and its Show Off record", () => {
    const g = setup("p1", { hand: [construct, mech] });
    const before = g.state;
    expect(
      g.attempt("p1", {
        type: "play",
        card: g.id("p1", construct, "hand"),
        showOff: [[g.id("p1", mech, "hand")]],
      }).ok,
    ).toBe(false);
    expect(g.state).toEqual(before);
  });
  it("rejects self, enemy, wrong-kind, wrong-zone, duplicate, and unavailable instance selections atomically", () => {
    const g = setup(
      "p1",
      { hand: [roar, unit, gear], trash: [unit], board: [{ cardId: unit }] },
      { hand: [unit], board: [{ cardId: unit }] },
    );
    fund(g, "p1", roar);
    const source = g.id("p1", roar, "hand"),
      victim = g.id("p2", unit, "board"),
      valid = g.id("p1", unit, "board"),
      before = g.state;
    for (const showOff of [
      [[source]],
      [[victim]],
      [[g.id("p2", unit, "hand")]],
      [[g.id("p1", gear, "hand")]],
      [[g.id("p1", unit, "trash")]],
      [[valid, valid]],
      [[], [valid]],
    ])
      expect(g.attempt("p1", { type: "play", card: source, showOff, targets: [[victim]] }).ok).toBe(
        false,
      );
    expect(g.state).toEqual(before);
  });
  it("only reveals the chosen hand card and keeps the rest of the hand private", () => {
    const g = setup("p1", { hand: [roar, unit, hidden] }, { board: [{ cardId: big }] });
    const shown = g.id("p1", unit, "hand"),
      secret = g.id("p1", hidden, "hand");
    play(g, "p1", roar, [[shown]], [[g.id("p2", big, "board")]]);
    expect(revealEvents(g, shown)).toHaveLength(1);
    expect(revealEvents(g, secret)).toHaveLength(0);
    expect(JSON.stringify(projectGame(g.state, "p2"))).not.toContain(JSON.stringify(secret));
  });
  it("Show Off uses current control rather than ownership for a board pick", () => {
    const g = setup(
      "p1",
      { hand: [roar], board: [{ cardId: unit, owner: "p2" }] },
      { board: [{ cardId: big }, { cardId: unit, owner: "p1" }] },
    );
    const shown = g.id("p1", unit, "board");
    play(g, "p1", roar, [[shown]], [[g.id("p2", big, "board")]]);
    settle(g);
    expect(g.state.cards[g.id("p2", big, "board")].damage).toBe(4);
  });
  it("picking Irelia does not target her or trigger her Might bonus", () => {
    const irelia = "sfd-057-221",
      g = setup("p1", { hand: [roar], board: [{ cardId: irelia }] }, { board: [{ cardId: big }] });
    const id = g.id("p1", irelia, "board"),
      before = might(g.state, g.state.cards[id]);
    play(g, "p1", roar, [[id]], [[g.id("p2", big, "board")]]);
    settle(g);
    expect(might(g.state, g.state.cards[id])).toBe(before);
    expect(g.state.cards[g.id("p2", big, "board")].damage).toBe(before);
  });
  it("a card without Show Off rejects an extra selection", () => {
    const g = setup("p1", { hand: [unit], board: [{ cardId: mech }] });
    fund(g, "p1", unit);
    const before = g.state;
    expect(
      g.attempt("p1", {
        type: "play",
        card: g.id("p1", unit, "hand"),
        showOff: [[g.id("p1", mech, "board")]],
      }).ok,
    ).toBe(false);
    expect(g.state).toEqual(before);
  });
});

describe("Show Off snapshots survive later changes", () => {
  for (const player of ["p1", "p2"] as const)
    for (const response of ["sfd-066-221", "ogn-104-298"] as const)
      it(`${player}'s Roar keeps its Might snapshot after ${response}`, () => {
        const enemy = player === "p1" ? "p2" : "p1",
          g = setup(
            player,
            {
              hand: [roar, ...(response === "ogn-104-298" ? [response] : [])],
              board: [{ cardId: unit }],
            },
            { hand: response === "ogn-104-298" ? [] : [response], board: [{ cardId: big }] },
          );
        const shown = g.id(player, unit, "board"),
          victim = g.id(enemy, big, "board");
        play(g, player, roar, [[shown]], [[victim]]);
        const responder = response === "ogn-104-298" ? player : enemy;
        if (responder === enemy) g.pass();
        fund(g, responder, response);
        g.act(responder, {
          type: "play",
          card: g.id(responder, response, "hand"),
          targets: [[shown]],
        });
        settle(g);
        expect(g.state.cards[victim]).toMatchObject({ zone: "board", damage: 4 });
        expect(
          response === "ogn-104-298"
            ? g.state.cards[shown].zone
            : might(g.state, g.state.cards[shown]),
        ).toBe(response === "ogn-104-298" ? "hand" : 2);
      });
  it("a countered Roar leaves the revealed hand card in hand and deals no damage", () => {
    const counter = "ogn-064-298",
      g = setup("p1", { hand: [roar, unit] }, { hand: [counter], board: [{ cardId: big }] });
    const shown = g.id("p1", unit, "hand"),
      spell = g.id("p1", roar, "hand"),
      victim = g.id("p2", big, "board");
    play(g, "p1", roar, [[shown]], [[victim]]);
    g.pass();
    fund(g, "p2", counter);
    g.act("p2", { type: "play", card: g.id("p2", counter, "hand"), targets: [[spell]] });
    settle(g);
    expect(g.state.cards[spell].zone).toBe("trash");
    expect(g.state.cards[shown].zone).toBe("hand");
    expect(g.state.cards[victim].damage).toBe(0);
    expect(revealEvents(g, shown)).toHaveLength(1);
  });
});

describe("Battle Preparations and Empyrean", () => {
  for (const shown of [false, true])
    it(`Battle Preparations ${shown ? "readies" : "does not choose"} runes after showing off=${shown}`, () => {
      const g = setup("p1", { hand: [prep, gear], board: [{ cardId: unit }] });
      const host = g.id("p1", unit, "board"),
        runeIds = g.ids("p1", runes[0], "board").slice(0, 2);
      for (const card of runeIds) g.act("p1", { type: "rune", card, mode: "energy" });
      const before = g.state;
      play(g, "p1", prep, shown ? [[g.id("p1", gear, "hand")]] : undefined, [
        [host],
        shown ? runeIds : [],
      ]);
      settle(g);
      expect(might(g.state, g.state.cards[host])).toBe(6);
      for (const id of runeIds) expect(g.state.cards[id].ready).toBe(shown);
      expect(before.cards[host].damage).toBe(0);
    });
  for (const mode of ["hand", "board", "decline"] as const)
    it(`Empyrean uses the shown ${mode} card's Power cost before drawing`, () => {
      const g = setup("p1", {
        hand: [empyrean, ...(mode === "hand" ? [yi] : [])],
        board: mode === "board" ? [{ cardId: yi }] : [],
        deck: [unit, gear, hidden, big, unit],
      });
      const before = g.state.players.p1.deck,
        shown = mode === "decline" ? undefined : g.id("p1", yi, mode === "hand" ? "hand" : "board");
      play(g, "p1", empyrean, shown ? [[shown]] : undefined);
      settle(g);
      if (!shown) {
        expect(g.state.players.p1.deck).toEqual(before);
        return;
      }
      expect(g.state.prompt).toMatchObject({
        type: "inspectDeck",
        cards: before.slice(0, 3),
        max: 3,
        orderRemainder: true,
      });
      expect(JSON.stringify(projectGame(g.state, "p2"))).not.toContain(JSON.stringify(before[0]));
      g.act("p1", { type: "chooseCards", cards: [before[1]], order: [before[2], before[0]] });
      settle(g);
      expect(g.state.players.p1.hand).toEqual(expect.arrayContaining([before[2], before[0]]));
      expect(g.state.players.p1.deck[0]).toBe(before[3]);
      expect(g.state.cards[before[1]].zone).toBe("deck");
    });
  it("Empyrean showing a zero-Power card still draws two without an inspection", () => {
    const g = setup("p1", { hand: [empyrean, unit] });
    const before = g.state.players.p1.deck.length;
    play(g, "p1", empyrean, [[g.id("p1", unit, "hand")]]);
    settle(g);
    expect(g.state.prompt).toBeUndefined();
    expect(g.state.players.p1.deck).toHaveLength(before - 2);
  });
  it("Empyrean's linked snapshot survives the shown unit and Empyrean both returning to hand", () => {
    const retreat = "ogn-104-298",
      g = setup("p1", {
        hand: [empyrean, retreat, retreat],
        board: [{ cardId: yi }],
        deck: [unit, gear, hidden, big],
      });
    const shown = g.id("p1", yi, "board");
    play(g, "p1", empyrean, [[shown]]);
    const source = g.id("p1", empyrean, "board");
    for (const target of [shown, source]) {
      fund(g, "p1", retreat);
      g.act("p1", { type: "play", card: g.id("p1", retreat, "hand"), targets: [[target]] });
    }
    settle(g);
    expect(g.state.cards[source].zone).toBe("hand");
    expect(g.state.cards[shown].zone).toBe("hand");
    expect(g.state.prompt).toMatchObject({ type: "inspectDeck", max: 3 });
  });
});

describe("Show Off across other play procedures", () => {
  it("offers Show Off while finalizing an effect-driven pending play", () => {
    const rush = "sfd-188-221",
      g = setup("p1", { hand: [rush], deck: [construct, unit], board: [{ cardId: mech }] });
    const source = g.state.players.p1.deck[0],
      shown = g.id("p1", mech, "board");
    play(g, "p1", rush);
    settle(g);
    g.act("p1", { type: "chooseCards", cards: [source] });
    expect(g.state.prompt?.type).toBe("finalizePlay");
    fund(g, "p1", construct);
    const action = {
      type: "play" as const,
      card: source,
      showOff: [[shown]],
      location: "p1:base" as const,
    };
    expect([...suggestedActions(g.state, "p1")]).toContainEqual(expect.objectContaining(action));
    g.act("p1", action);
    settle(g);
    expect(g.state.cards[source]).toMatchObject({ zone: "board", ready: true });
  });
  it("a Hidden Guardian can pick another face-up Hidden card outside its battlefield", () => {
    const g = setup("p1", {
      hand: [guardian],
      board: [{ cardId: guardian }, { cardId: unit, location: "battlefield:0" }],
    });
    const source = g.id("p1", guardian, "hand"),
      shown = g.id("p1", guardian, "board");
    g.power("p1", runes[0]);
    g.act("p1", { type: "hide", card: source, location: "battlefield:0" });
    g.act("p1", { type: "endTurn" });
    g.act("p2", { type: "endTurn" });
    settle(g);
    g.act("p1", { type: "play", card: source, showOff: [[shown]], location: "battlefield:0" });
    settle(g);
    expect(g.state.cards[source]).toMatchObject({ zone: "board", location: "battlefield:0" });
    expect(g.state.players.p1.power.universal).toBe(1);
    expect(revealEvents(g, shown)).toHaveLength(0);
  });
  for (const remake of [false, true])
    it(`a stolen Roar preserves its as-you-play Show Off snapshot with remake=${remake}`, () => {
      const rebuttal = "ven-152-166",
        g = setup(
          "p1",
          { hand: [roar, unit], board: [{ cardId: big }] },
          { hand: [rebuttal, yi], board: [{ cardId: big }] },
        );
      const shown = g.id("p1", unit, "hand"),
        spell = g.id("p1", roar, "hand"),
        original = g.id("p2", big, "board"),
        own = g.id("p1", big, "board");
      play(g, "p1", roar, [[shown]], [[original]]);
      g.pass();
      play(g, "p2", rebuttal, undefined, [[spell]]);
      settle(g);
      expect(g.state.prompt?.type).toBe("effectPayment");
      g.power("p2", runes[5]);
      g.act("p2", { type: "payEffect", pay: true });
      settle(g);
      expect(g.state.prompt?.type).toBe("spellChoices");
      if (remake) g.act("p2", { type: "remakeChoices", targets: [[own]] });
      else g.act("p2", { type: "keepChoices" });
      settle(g);
      expect(g.state.cards[original].damage).toBe(remake ? 0 : 4);
      expect(g.state.cards[own].damage).toBe(remake ? 4 : 0);
      expect(revealEvents(g, shown)).toHaveLength(1);
      expect(revealEvents(g, g.id("p2", yi, "hand"))).toHaveLength(0);
      expect(g.state.events.filter((e) => e.type === "shownOff")).toHaveLength(1);
    });
  it("Repeat reuses one Show Off snapshot while choosing two damage targets", () => {
    const g = setup(
      "p1",
      { hand: [roar, unit], board: [{ cardId: unit, location: "battlefield:0" }] },
      { board: [{ cardId: big }, { cardId: big }] },
      ["unl-216-219", "ogn-278-298"],
    );
    g.act("p1", { type: "endTurn" });
    g.act("p2", { type: "endTurn" });
    settle(g);
    expect(g.state.players.p1.nextSpellRepeat).toBe(1);
    const shown = g.id("p1", unit, "hand"),
      victims = g.ids("p2", big, "board");
    g.energy("p1", 8);
    g.power("p1", runes[3], 4);
    g.act("p1", {
      type: "play",
      card: g.id("p1", roar, "hand"),
      showOff: [[shown]],
      repeat: [0],
      targets: [[victims[0]], [victims[1]]],
    });
    settle(g);
    for (const id of victims) expect(g.state.cards[id].damage).toBe(4);
    expect(revealEvents(g, shown)).toHaveLength(1);
    expect(g.state.events.filter((e) => e.type === "shownOff")).toHaveLength(1);
  });
  for (const selected of ["ogn-002-298", big])
    it(`Rousing Display checks the printed Energy threshold for a board ${selected}`, () => {
      const g = setup("p1", { hand: [display], board: [{ cardId: selected }] });
      const source = g.id("p1", display, "hand"),
        shown = g.id("p1", selected, "board");
      fund(g, "p1", display);
      if (selected === "ogn-002-298") {
        const before = g.state;
        expect(g.attempt("p1", { type: "play", card: source, showOff: [[shown]] }).ok).toBe(false);
        expect(g.state).toEqual(before);
      } else {
        g.act("p1", { type: "play", card: source, showOff: [[shown]] });
        settle(g);
        expect(g.ids("p1", "ogn-271-298", "board")).toHaveLength(4);
      }
    });
  for (const recycleAll of [false, true])
    it(`Empyrean can recycle ${recycleAll ? "all" : "none"} and order every retained card`, () => {
      const g = setup("p1", { hand: [empyrean, yi], deck: [unit, gear, hidden, big, mech] });
      const deck = g.state.players.p1.deck;
      play(g, "p1", empyrean, [[g.id("p1", yi, "hand")]]);
      settle(g);
      g.act("p1", {
        type: "chooseCards",
        cards: recycleAll ? deck.slice(0, 3) : [],
        order: recycleAll ? [] : [deck[2], deck[1], deck[0]],
      });
      settle(g);
      expect(g.state.players.p1.hand).toEqual(
        expect.arrayContaining(recycleAll ? deck.slice(3, 5) : [deck[2], deck[1]]),
      );
      expect(g.state.players.p1.deck).toHaveLength(3);
    });
});

// The Core Rules also specify hypothetical Show Off text not printed in this set.
// Replace only that fixture's authored text; all behavior still uses public actions.
function withRulesText(cardId: string, behavior: CardBehavior, run: () => void) {
  const original = definitions.getGameplayCard;
  const card = original(cardId);
  const replacement = { ...card, behavior };
  const spy = vi
    .spyOn(definitions, "getGameplayCard")
    .mockImplementation((id) => (id === cardId ? replacement : original(id)));
  try {
    run();
  } finally {
    spy.mockRestore();
  }
}
describe("Core 832 Show Off sets and multiple instances", () => {
  it("composes five differently named units from hand and board without targeting the board picks", () => {
    const members = [unit, "ogn-044-298", big, "ogn-159-298", mech];
    const g = setup("p1", {
      hand: [construct, ...members.slice(0, 2), unit],
      board: members.slice(2).map((cardId) => ({ cardId })),
    });
    withRulesText(
      construct,
      {
        effects: [],
        showOff: [{ kind: "unit", amount: 5, differentNames: true }],
        entersReadyIf: { showedOff: 0 },
      },
      () => {
        const ids = members.map((cardId, i) => g.id("p1", cardId, i < 2 ? "hand" : "board")),
          duplicates = g.ids("p1", unit, "hand");
        fund(g, "p1", construct);
        const before = g.state,
          source = g.id("p1", construct, "hand");
        for (const selected of [
          ids.slice(0, 4),
          [...ids.slice(0, 4), ids[0]],
          [duplicates[0], duplicates[1], ...ids.slice(2)],
        ])
          expect(g.attempt("p1", { type: "play", card: source, showOff: [selected] }).ok).toBe(
            false,
          );
        expect(g.state).toEqual(before);
        const action = { type: "play" as const, card: source, showOff: [ids] };
        expect([...suggestedActions(g.state, "p1")]).toContainEqual(
          expect.objectContaining(action),
        );
        g.act("p1", action);
        expect(g.state.cards[source].ready).toBe(true);
        for (let i = 0; i < ids.length; i++) {
          expect(revealEvents(g, ids[i])).toHaveLength(i < 2 ? 1 : 0);
          expect(
            g.state.events.filter((e) => e.type === "targeted" && e.card === ids[i]),
          ).toHaveLength(0);
        }
      },
    );
  });
  it("a shown hand card can be discarded as the same spell's additional cost", () => {
    const g = setup("p1", { hand: [roar, unit] }, { board: [{ cardId: big }] });
    withRulesText(
      roar,
      { ...getGameplayCard(roar).behavior!, cardCosts: [{ type: "discard", amount: 1 }] },
      () => {
        const shown = g.id("p1", unit, "hand"),
          victim = g.id("p2", big, "board");
        fund(g, "p1", roar);
        g.act("p1", {
          type: "play",
          card: g.id("p1", roar, "hand"),
          showOff: [[shown]],
          costs: [[shown]],
          targets: [[victim]],
        });
        expect(g.state.cards[shown].zone).toBe("trash");
        expect(revealEvents(g, shown)).toHaveLength(1);
        settle(g);
        expect(g.state.cards[victim].damage).toBe(4);
      },
    );
  });
  for (const choices of [
    [false, false],
    [true, false],
    [false, true],
    [true, true],
  ])
    it(`each Show Off instance is independently optional: ${choices.join(",")}`, () => {
      const g = setup("p1", { hand: [roar, unit] }, { board: [{ cardId: big }] });
      const original = getGameplayCard(roar).behavior!;
      withRulesText(
        roar,
        {
          ...original,
          showOff: [{ kind: "unit" }, { kind: "unit" }],
          effects: [
            ...original.effects,
            { type: "ifShowedOff", instance: 1, effects: [{ type: "draw", amount: 1 }] },
          ],
        },
        () => {
          const shown = g.id("p1", unit, "hand"),
            victim = g.id("p2", big, "board"),
            deck = g.state.players.p1.deck.length;
          play(
            g,
            "p1",
            roar,
            choices.map((chosen) => (chosen ? [shown] : [])),
            [choices[0] ? [victim] : []],
          );
          settle(g);
          expect(g.state.cards[victim].damage).toBe(choices[0] ? 4 : 0);
          expect(g.state.players.p1.deck).toHaveLength(deck - (choices[1] ? 1 : 0));
          expect(revealEvents(g, shown)).toHaveLength(choices.filter(Boolean).length);
        },
      );
    });
});

describe("Radiance FAQ's named Show Off snapshot examples", () => {
  for (const player of ["p1", "p2"] as const) {
    it(`${player}'s Primordial Roar still deals damage after Star-Crossed returns its shown unit`, () => {
      const cross = "unl-128-219",
        opponent = player === "p1" ? "p2" : "p1";
      const g = setup(
        player,
        { hand: [roar], board: [{ cardId: unit }] },
        { hand: [cross], board: [{ cardId: unit }, { cardId: big }] },
      );
      const shown = g.id(player, unit, "board"),
        victim = g.id(opponent, big, "board"),
        other = g.id(opponent, unit, "board");
      play(g, player, roar, [[shown]], [[victim]]);
      g.pass();
      play(g, opponent, cross, undefined, [[other], [shown]]);
      settle(g);
      expect(g.state.cards[shown].zone).toBe("hand");
      expect(g.state.cards[other].zone).toBe("hand");
      expect(g.state.cards[victim]).toMatchObject({ zone: "board", damage: 4 });
    });
    it(`${player}'s Primordial Roar still deals damage after Lunar Boon discards its revealed unit`, () => {
      const boon = "unl-125-219",
        opponent = player === "p1" ? "p2" : "p1";
      const g = setup(player, { hand: [roar, boon, unit] }, { board: [{ cardId: big }] });
      const shown = g.id(player, unit, "hand"),
        victim = g.id(opponent, big, "board");
      play(g, player, roar, [[shown]], [[victim]]);
      play(g, player, boon);
      settle(g);
      expect(g.state.prompt).toMatchObject({ type: "cards", reason: "discard" });
      g.act(player, { type: "chooseCards", cards: [shown] });
      settle(g);
      expect(g.state.cards[shown].zone).toBe("trash");
      expect(g.state.cards[victim]).toMatchObject({ zone: "board", damage: 4 });
      expect(revealEvents(g, shown)).toHaveLength(1);
    });
  }
});

it("Lunar Boon as the last hand card still draws two when there is nothing to discard", () => {
  const boon = "unl-125-219",
    g = setup("p1", { hand: [boon] });
  const deck = g.state.players.p1.deck.length;
  play(g, "p1", boon);
  expect(g.state.players.p1.hand).toHaveLength(0);
  expect(g.state.players.p1.deck).toHaveLength(deck);
  settle(g);
  expect(g.state.players.p1.hand).toHaveLength(2);
  expect(g.state.players.p1.deck).toHaveLength(deck - 2);
  expect(g.state.prompt).toBeUndefined();
});
