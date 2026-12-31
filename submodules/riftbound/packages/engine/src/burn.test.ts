import { afterEach, describe, expect, it, vi } from "vitest";
import * as definitions from "@tcg/riftbound-cards/gameplay";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import type { CardBehavior, GameplayCard } from "@tcg/riftbound-types";
import { RiftboundTestEngine, applyAction, might, projectGame, suggestedActions } from "./index.ts";
import type { PlayerFixture, PlayerId } from "./index.ts";
const blade = "ven-002-166",
  relic = "ven-108-166",
  temple = "ven-165-166",
  unit = "ogn-219-298",
  spell = "ogn-083-298",
  gear = "sfd-095-221";
const runes = [
  "ogn-007-298",
  "ogn-042-298",
  "ogn-089-298",
  "ogn-126-298",
  "ogn-166-298",
  "ogn-214-298",
];
const other = (p: PlayerId): PlayerId => (p === "p1" ? "p2" : "p1");
function setup(
  p: PlayerId,
  own: PlayerFixture = {},
  enemy: PlayerFixture = {},
  fields = ["ogn-278-298", "ogn-278-298"],
) {
  const resources = () => runes.flatMap((cardId) => Array.from({ length: 10 }, () => ({ cardId })));
  const g = new RiftboundTestEngine(
    {
      [p]: { ...own, board: [...resources(), ...(own.board ?? [])] },
      [other(p)]: { ...enemy, board: [...resources(), ...(enemy.board ?? [])] },
    },
    fields,
  );
  if (p === "p2") {
    g.act("p1", { type: "endTurn" });
    settle(g);
  }
  return g;
}
function settle(g: RiftboundTestEngine) {
  for (let i = 0; i < 100; i++) {
    const s = g.state;
    if (s.prompt?.type === "orderTriggers")
      g.act(s.prompt.player, { type: "orderTriggers", ids: s.prompt.ids });
    else if (s.prompt || !s.chain.length) return;
    else g.pass();
  }
  throw Error("Unsettled");
}
function close(g: RiftboundTestEngine) {
  settle(g);
  for (let i = 0; i < 10 && g.state.showdown && !g.state.showdown.combat; i++) {
    g.pass();
    settle(g);
  }
}
function cast(g: RiftboundTestEngine, p: PlayerId, id: string, targets: string[][] = []) {
  const cost = getGameplayCard(id).cost;
  g.energy(p, cost.energy);
  if (cost.power)
    g.power(
      p,
      runes.find((id) => getGameplayCard(id).domains.includes(cost.domains[0]))!,
      cost.power,
    );
  g.act(p, { type: "play", card: g.id(p, id, "hand"), targets });
}
const originalCard = definitions.getGameplayCard;
const hypotheticalCards = new Map<string, GameplayCard>();
function hypothetical(id: string, behavior: CardBehavior) {
  hypotheticalCards.set(id, { ...originalCard(id), behavior });
  vi.spyOn(definitions, "getGameplayCard").mockImplementation(
    (key) => hypotheticalCards.get(key) ?? originalCard(key),
  );
}
afterEach(() => {
  vi.restoreAllMocks();
  hypotheticalCards.clear();
});
// Core 441: Burn is a distinct limited action; generic top-to-trash is not Burn.
describe("Blade Twirler's first-move Burn", () => {
  for (const player of ["p1", "p2"] as const)
    for (const target of ["p1", "p2"] as const)
      it(`${player}'s first move may choose ${target}, who performs Burn`, () => {
        const g = setup(player, { board: [{ cardId: blade }] });
        const top = g.state.players[target].deck[0],
          actor = g.id(player, blade, "board");
        g.act(player, { type: "move", cards: [actor], destination: "battlefield:0" });
        expect(g.state.prompt).toMatchObject({ type: "targets", player });
        expect(g.state.cards[top].zone).toBe("deck");
        g.act(player, { type: "chooseTargets", targets: [[target]] });
        settle(g);
        expect(g.state.cards[top]).toMatchObject({ zone: "trash", owner: target });
        expect(g.state.events.filter((e) => e.type === "burned")).toEqual([
          expect.objectContaining({ player: target, card: top, source: actor }),
        ]);
        expect(g.state.players[target].burnedThisTurn).toBe(1);
        expect(projectGame(g.state, other(target)).players[target].burnedThisTurn).toBe(1);
        expect(g.state.players[other(target)].burnedThisTurn ?? 0).toBe(0);
        for (const type of ["draw", "discarded", "killed"])
          expect(g.state.events.filter((e) => e.type === type && e.card === top)).toEqual([]);
      });
  for (const player of ["p1", "p2"] as const)
    it(`${player}'s second move does not burn; next turn permits a new trigger`, () => {
      const ready = "ven-012-166",
        g = setup(player, { hand: [ready], board: [{ cardId: blade }] });
      const id = g.id(player, blade, "board");
      g.act(player, { type: "move", cards: [id], destination: "battlefield:0" });
      g.act(player, { type: "chooseTargets", targets: [[player]] });
      close(g);
      cast(g, player, ready, [[id]]);
      settle(g);
      g.act(player, { type: "move", cards: [id], destination: `${player}:base` });
      settle(g);
      expect(g.state.events.filter((e) => e.type === "burned")).toHaveLength(1);
      expect(g.state.prompt).toBeUndefined();
      g.act(player, { type: "endTurn" });
      g.act(other(player), { type: "endTurn" });
      settle(g);
      expect(g.state.players[player].burnedThisTurn ?? 0).toBe(0);
      g.act(player, { type: "move", cards: [id], destination: "battlefield:0" });
      g.act(player, { type: "chooseTargets", targets: [[player]] });
      settle(g);
      expect(g.state.events.filter((e) => e.type === "burned")).toHaveLength(2);
      expect(g.state.players[player].burnedThisTurn).toBe(1);
    });
  it("JSON continuation preserves the chosen player, source and Burn count", () => {
    const g = setup("p1", { board: [{ cardId: blade }] });
    g.act("p1", { type: "move", cards: [g.id("p1", blade)], destination: "battlefield:0" });
    const command = { type: "chooseTargets" as const, targets: [["p2"]] };
    const resumed = applyAction(JSON.parse(JSON.stringify(g.state)), "p1", command);
    g.act("p1", command);
    expect(resumed.ok).toBe(true);
    if (resumed.ok)
      expect(JSON.parse(JSON.stringify(resumed.state))).toEqual(
        JSON.parse(JSON.stringify(g.state)),
      );
    settle(g);
    expect(g.state.players.p2.burnedThisTurn).toBe(1);
  });
});

describe("Burn instructions, burnout and observers", () => {
  for (const size of [0, 1, 2, 3, 4])
    it(`Burn 3 completes from a ${size}-card deck using burnout only when required`, () => {
      hypothetical(spell, { effects: [{ type: "burn", amount: 3 }] });
      const g = setup("p1", { hand: [spell], deck: Array<string>(size).fill(unit), trash: [gear] });
      const original = g.state.players.p1.deck.slice();
      cast(g, "p1", spell);
      settle(g);
      expect(g.state.players.p1.burnedThisTurn).toBe(3);
      expect(g.state.events.filter((e) => e.type === "burned")).toHaveLength(3);
      expect(g.state.players.p2.points).toBe(size < 3 ? (size === 0 ? 3 : 1) : 0);
      expect(g.state.events.filter((e) => e.type === "burnout")).toHaveLength(
        size < 3 ? (size === 0 ? 3 : 1) : 0,
      );
      for (const id of original.slice(0, Math.min(size, 3)))
        expect(g.state.events.some((e) => e.type === "burned" && e.card === id)).toBe(true);
    });
  it("Burn 0 leaves an empty deck and trash untouched without causing burnout", () => {
    hypothetical(spell, { effects: [{ type: "burn", amount: 0 }] });
    const g = setup("p1", { hand: [spell], deck: [] });
    cast(g, "p1", spell);
    settle(g);
    expect(g.state.events.filter((e) => ["burned", "burnout"].includes(e.type))).toEqual([]);
    expect(g.state.players.p2.points).toBe(0);
    expect(g.state.players.p1.burnedThisTurn ?? 0).toBe(0);
  });
  it("repeated Burn from an empty deck and empty trash ends in the opponent's victory", () => {
    hypothetical(spell, { effects: [{ type: "burn", amount: 1 }] });
    const g = setup("p1", { hand: [spell], deck: [] });
    cast(g, "p1", spell);
    settle(g);
    expect(g.state.winner).toBe("p2");
    expect(g.state.players.p2.points).toBe(8);
    expect(g.state.events.filter((e) => e.type === "burned")).toEqual([]);
    expect(g.state.players.p1.burnedThisTurn ?? 0).toBe(0);
    expect(g.state.cards[g.id("p1", spell)].zone).toBe("trash");
  });
  it("a first burnout point can be prevented while Burn still finishes", () => {
    hypothetical(spell, { effects: [{ type: "burn", amount: 1 }] });
    const g = setup("p1", {
      hand: [spell],
      deck: [],
      trash: [unit],
      board: [{ cardId: "sfd-060-221", location: "battlefield:0" }],
    });
    cast(g, "p1", spell);
    settle(g);
    expect(g.state.players.p2.points).toBe(0);
    expect(g.state.players.p1.burnedThisTurn).toBe(1);
    expect(g.state.events.filter((e) => e.type === "burnout")).toHaveLength(1);
  });
  it("ordinary top-to-trash instructions do not count or trigger as Burn", () => {
    hypothetical(spell, { effects: [{ type: "trashTop", amount: 2 }] });
    hypothetical(unit, {
      effects: [],
      triggers: [{ event: "burn", scope: "friendly", effects: [{ type: "buff", to: "self" }] }],
    });
    const g = setup("p1", { hand: [spell], board: [{ cardId: unit }], deck: [unit, gear] });
    cast(g, "p1", spell);
    settle(g);
    expect(g.state.players.p1.burnedThisTurn ?? 0).toBe(0);
    expect(g.state.events.filter((e) => e.type === "burned")).toEqual([]);
    expect(g.state.cards[g.id("p1", unit, "board")].buff).toBe(0);
    expect(g.state.events.filter((e) => e.type === "trashed")).toHaveLength(2);
  });
  it("Burn triggers wait until the complete parent instruction finishes and have their own response window", () => {
    hypothetical(spell, {
      effects: [
        { type: "burn", amount: 2 },
        { type: "draw", amount: 1 },
      ],
    });
    hypothetical(unit, {
      effects: [],
      triggers: [{ event: "burn", scope: "friendly", effects: [{ type: "buff", to: "self" }] }],
    });
    const g = setup("p1", {
      hand: [spell],
      board: [{ cardId: unit }],
      deck: [gear, gear, gear, gear],
    });
    cast(g, "p1", spell);
    g.pass();
    g.pass();
    expect(g.state.players.p1.burnedThisTurn).toBe(2);
    expect(g.state.players.p1.hand).toHaveLength(1);
    expect(g.state.events.filter((e) => e.type === "draw")).toHaveLength(1);
    expect(g.state.chain).toHaveLength(2);
    expect(g.state.cards[g.id("p1", unit, "board")].buff).toBe(0);
    settle(g);
    expect(g.state.cards[g.id("p1", unit, "board")].buff).toBe(1);
  });
  it("a burned card can observe its own completed Burn from the trash", () => {
    hypothetical(spell, { effects: [{ type: "burn", amount: 1 }] });
    hypothetical(unit, {
      effects: [],
      triggers: [{ event: "burn", activeZone: "trash", effects: [{ type: "draw", amount: 1 }] }],
    });
    const g = setup("p1", { hand: [spell], deck: [unit, gear] });
    const id = g.state.players.p1.deck[0];
    cast(g, "p1", spell);
    g.pass();
    g.pass();
    expect(g.state.cards[id].zone).toBe("trash");
    expect(g.state.chain).toHaveLength(1);
    expect(g.state.players.p1.hand).toHaveLength(0);
    settle(g);
    expect(g.state.players.p1.hand).toHaveLength(1);
  });
  it("referencing the Burn count sees completed card events, excluding generic transfers", () => {
    hypothetical(spell, {
      targets: [{ kind: "unit", relation: "friendly" }],
      effects: [
        { type: "burn", amount: 2 },
        { type: "trashTop", amount: 1 },
        { type: "modify", to: { target: 0 }, amount: { burnedThisTurn: true } },
      ],
    });
    const g = setup("p1", { hand: [spell], deck: [gear, gear, gear], board: [{ cardId: unit }] });
    const id = g.id("p1", unit, "board"),
      before = might(g.state, g.state.cards[id]);
    cast(g, "p1", spell, [[id]]);
    settle(g);
    expect(might(g.state, g.state.cards[id])).toBe(before + 2);
    expect(g.state.players.p1.burnedThisTurn).toBe(2);
    expect(g.state.events.filter((e) => e.type === "trashed")).toHaveLength(3);
  });
});

describe("Shadow Temple and Forgotten Relic", () => {
  for (const player of ["p1", "p2"] as const)
    it(`${player} burns three after holding Shadow Temple, not after conquering it`, () => {
      const g = setup(player, { board: [{ cardId: unit }] }, {}, [temple, "ogn-278-298"]);
      const id = g.id(player, unit, "board");
      g.act(player, { type: "move", cards: [id], destination: "battlefield:0" });
      close(g);
      expect(g.state.players[player].burnedThisTurn ?? 0).toBe(0);
      g.act(player, { type: "endTurn" });
      g.act(other(player), { type: "endTurn" });
      settle(g);
      expect(g.state.players[player].burnedThisTurn).toBe(3);
      expect(g.state.events.filter((e) => e.type === "burned")).toHaveLength(3);
      expect(g.state.players[player].points).toBe(2);
    });
  for (const player of ["p1", "p2"] as const)
    for (const top of [unit, gear, spell])
      it(`${player}'s Relic burns ${top} and creates a Might reflexive only for a unit`, () => {
        const g = setup(player, {
          hand: [relic],
          deck: player === "p1" ? [top, gear, unit] : [gear, top, gear, unit],
          board: [{ cardId: unit }],
        });
        const topId = g.state.players[player].deck[0],
          expected = getGameplayCard(g.state.cards[topId].cardId).kind === "unit";
        cast(g, player, relic);
        settle(g);
        expect(g.state.cards[topId].zone).toBe("trash");
        expect(g.state.players[player].burnedThisTurn).toBe(1);
        if (expected) {
          expect(g.state.prompt).toMatchObject({ type: "targets", player });
          const id = g.id(player, unit, "board"),
            before = might(g.state, g.state.cards[id]);
          g.act(player, { type: "chooseTargets", targets: [[id]] });
          settle(g);
          expect(might(g.state, g.state.cards[id])).toBe(
            before + getGameplayCard(g.state.cards[topId].cardId).might!,
          );
        } else expect(g.state.prompt).toBeUndefined();
      });
  it("the Relic's linked Might survives recycling the burned unit and the source leaving in reaction", () => {
    // Hypothetical Core 388/359 response isolates the two linked-reference boundaries.
    const reaction = "ogn-095-298";
    hypothetical(reaction, {
      timing: "reaction",
      targets: [
        { kind: "card", zone: "trash" },
        { kind: "gear", relation: "friendly" },
      ],
      effects: [
        { type: "recycleCards", to: { target: 0 } },
        { type: "return", to: { target: 1 } },
      ],
    });
    const g = setup("p1", {
      hand: [relic, reaction],
      deck: [unit, gear],
      board: [{ cardId: unit }],
    });
    const burned = g.state.players.p1.deck[0],
      id = g.id("p1", unit, "board");
    cast(g, "p1", relic);
    settle(g);
    g.act("p1", { type: "chooseTargets", targets: [[id]] });
    cast(g, "p1", reaction, [[burned], [g.id("p1", relic, "board")]]);
    settle(g);
    expect(g.state.cards[burned].zone).toBe("deck");
    expect(g.state.cards[g.id("p1", relic)].zone).toBe("hand");
    expect(might(g.state, g.state.cards[id])).toBe(8);
  });
});

describe("Burn as a finalization cost", () => {
  for (const player of ["p1", "p2"] as const) {
    it(`${player} may decline Shadow Order Disciple without burning or gaining Might`, () => {
      const disciple = "ven-095-166",
        g = setup(player, { board: [{ cardId: disciple }] });
      const id = g.id(player, disciple),
        before = might(g.state, g.state.cards[id]);
      g.act(player, { type: "move", cards: [id], destination: "battlefield:0" });
      g.act(player, { type: "chooseTargets", targets: [], payCost: false });
      close(g);
      expect(g.state.players[player].burnedThisTurn ?? 0).toBe(0);
      expect(might(g.state, g.state.cards[id])).toBe(before);
    });
    it(`${player} burns during Disciple's finalization, before the bonus can be reacted to`, () => {
      const disciple = "ven-095-166",
        g = setup(player, { board: [{ cardId: disciple }] });
      const id = g.id(player, disciple),
        top = g.state.players[player].deck[0],
        before = might(g.state, g.state.cards[id]);
      g.act(player, { type: "move", cards: [id], destination: "battlefield:0" });
      expect([...suggestedActions(g.state, player)]).toContainEqual(
        expect.objectContaining({ type: "chooseTargets", targets: [], costs: [[]] }),
      );
      const action = { type: "chooseTargets" as const, targets: [], payCost: true, costs: [[]] };
      const resumed = applyAction(JSON.parse(JSON.stringify(g.state)), player, action);
      g.act(player, action);
      expect(resumed.ok).toBe(true);
      if (resumed.ok)
        expect(JSON.parse(JSON.stringify(resumed.state))).toEqual(
          JSON.parse(JSON.stringify(g.state)),
        );
      expect(g.state.cards[top].zone).toBe("trash");
      expect(g.state.players[player].burnedThisTurn).toBe(1);
      expect(might(g.state, g.state.cards[id])).toBe(before);
      expect(g.state.chain).toHaveLength(1);
      close(g);
      expect(might(g.state, g.state.cards[id])).toBe(before + 1);
    });
    it(`${player}'s Burn cost rejects selecting a private deck card instead of taking its actual top card`, () => {
      const disciple = "ven-095-166",
        g = setup(player, { board: [{ cardId: disciple }] });
      g.act(player, {
        type: "move",
        cards: [g.id(player, disciple)],
        destination: "battlefield:0",
      });
      const before = g.state;
      expect(
        g.attempt(player, {
          type: "chooseTargets",
          targets: [],
          costs: [[g.state.players[player].deck[1]]],
        }).ok,
      ).toBe(false);
      expect(g.state).toEqual(before);
    });
  }
  it("a cost-created Burn trigger finalizes after its parent, before the parent resolves", () => {
    hypothetical(unit, {
      effects: [],
      triggers: [{ event: "burn", scope: "friendly", effects: [{ type: "buff", to: "self" }] }],
    });
    const disciple = "ven-095-166",
      g = setup("p1", { board: [{ cardId: disciple }, { cardId: unit }] });
    const id = g.id("p1", disciple);
    g.act("p1", { type: "move", cards: [id], destination: "battlefield:0" });
    g.act("p1", { type: "chooseTargets", targets: [], payCost: true });
    expect(g.state.chain).toHaveLength(2);
    expect(g.state.chain.map((i) => i.source.cardId)).toEqual([disciple, unit]);
    expect(g.state.players.p1.burnedThisTurn).toBe(1);
    close(g);
    expect(g.state.cards[g.id("p1", unit, "board")].buff).toBe(1);
  });
});

for (const player of ["p1", "p2"] as const) {
  it(`${player}'s Kharox makes the targeted opponent perform three actual Burns`, () => {
    const kharox = "ven-114-166",
      g = setup(player, { board: [{ cardId: kharox }] });
    const id = g.id(player, kharox);
    g.energy(player, 6);
    g.power(player, runes[4], 2);
    g.act(player, { type: "activate", card: id, ability: g.abilityId(id, "empower") });
    settle(g);
    expect(g.state.prompt).toMatchObject({ type: "targets", player });
    const target = other(player),
      top = g.state.players[target].deck.slice(0, 3);
    g.act(player, { type: "chooseTargets", targets: [[target]] });
    settle(g);
    expect(g.state.players[target].burnedThisTurn).toBe(3);
    expect(g.state.players[player].burnedThisTurn ?? 0).toBe(0);
    expect(g.state.events.filter((e) => e.type === "burned").map((e) => e.card)).toEqual(top);
    expect(
      g.state.events
        .filter((e) => e.type === "burned")
        .every((e) => e.player === target && e.source === id),
    ).toBe(true);
    expect(g.state.prompt).toMatchObject({ type: "targets", player });
    g.act(player, { type: "chooseTargets", targets: [], payCost: false });
    settle(g);
  });
  it(`${player}'s Relic burns again in its Beginning Phase and its prior Might bonus has expired`, () => {
    const g = setup(player, { hand: [relic], board: [{ cardId: unit }] });
    const id = g.id(player, unit, "board"),
      before = might(g.state, g.state.cards[id]);
    cast(g, player, relic);
    settle(g);
    g.act(player, { type: "chooseTargets", targets: [[id]] });
    settle(g);
    g.act(player, { type: "endTurn" });
    g.act(other(player), { type: "endTurn" });
    settle(g);
    expect(g.state.players[player].burnedThisTurn).toBe(1);
    expect(g.state.prompt).toMatchObject({ type: "targets", player });
    g.act(player, { type: "chooseTargets", targets: [[id]] });
    settle(g);
    expect(might(g.state, g.state.cards[id])).toBe(before + 4);
    g.act(player, { type: "endTurn" });
    g.act(other(player), { type: "endTurn" });
    settle(g);
    expect(might(g.state, g.state.cards[id])).toBe(before);
    expect(g.state.players[player].burnedThisTurn).toBe(1);
    expect(g.state.events.filter((e) => e.type === "burned")).toHaveLength(3);
  });
}

it("the Relic's inherited Might snapshot resumes from JSON after the burned unit has left trash", () => {
  const reaction = "ogn-095-298";
  hypothetical(reaction, {
    timing: "reaction",
    targets: [{ kind: "card", zone: "trash" }],
    effects: [{ type: "recycleCards", to: { target: 0 } }],
  });
  const g = setup("p1", { hand: [relic, reaction], deck: [unit, gear], board: [{ cardId: unit }] });
  const burned = g.state.players.p1.deck[0],
    id = g.id("p1", unit, "board");
  cast(g, "p1", relic);
  settle(g);
  g.act("p1", { type: "chooseTargets", targets: [[id]] });
  cast(g, "p1", reaction, [[burned]]);
  g.pass();
  g.pass();
  expect(g.state.cards[burned].zone).toBe("deck");
  const action = { type: "pass" as const },
    p = g.state.priority,
    resumed = applyAction(JSON.parse(JSON.stringify(g.state)), p, action);
  g.act(p, action);
  expect(resumed.ok).toBe(true);
  if (resumed.ok)
    expect(JSON.parse(JSON.stringify(resumed.state))).toEqual(JSON.parse(JSON.stringify(g.state)));
  settle(g);
  expect(might(g.state, g.state.cards[id])).toBe(8);
});

it("Repeat gives each linked Burn reflexive its own frozen remembered key", () => {
  hypothetical(spell, {
    repeat: [{ cost: { energy: 0, power: 0, domains: [] } }],
    effects: [
      { type: "burn", amount: 1, remember: "burned" },
      {
        type: "ifRemembered",
        key: "burned",
        kind: "unit",
        effects: [
          {
            type: "reflexive",
            inheritMemory: { from: "burned", to: "snapshot" },
            ability: {
              targets: [{ kind: "unit", relation: "friendly" }],
              effects: [
                {
                  type: "modify",
                  to: { target: 0 },
                  amount: { remembered: "snapshot", stat: "might" },
                },
              ],
            },
          },
        ],
      },
    ],
  });
  const otherUnit = "ogn-013-298",
    g = setup("p1", { hand: [spell], deck: [unit, otherUnit, gear], board: [{ cardId: unit }] });
  const cost = getGameplayCard(spell).cost;
  g.energy("p1", cost.energy);
  if (cost.power)
    g.power(
      "p1",
      runes.find((id) => getGameplayCard(id).domains.includes(cost.domains[0]))!,
      cost.power,
    );
  const id = g.id("p1", unit, "board");
  g.act("p1", { type: "play", card: g.id("p1", spell, "hand"), repeat: [0] });
  settle(g);
  for (let i = 0; i < 2; i++) {
    expect(g.state.prompt?.type).toBe("targets");
    g.act("p1", { type: "chooseTargets", targets: [[id]] });
  }
  settle(g);
  expect(g.state.players.p1.burnedThisTurn).toBe(2);
  expect(might(g.state, g.state.cards[id])).toBe(4 + 4 + getGameplayCard(otherUnit).might!);
});

it("countering a cost-paid Disciple ability does not undo the completed Burn", () => {
  const counter = "ogn-045-298";
  hypothetical(counter, {
    timing: "reaction",
    targets: [{ kind: "chain" }],
    effects: [{ type: "counter", to: { target: 0 } }],
  });
  const disciple = "ven-095-166",
    g = setup("p1", { board: [{ cardId: disciple }] }, { hand: [counter] });
  const id = g.id("p1", disciple),
    before = might(g.state, g.state.cards[id]);
  g.act("p1", { type: "move", cards: [id], destination: "battlefield:0" });
  g.act("p1", { type: "chooseTargets", targets: [], payCost: true });
  const ability = g.state.chain[0].id;
  g.pass();
  cast(g, "p2", counter, [[ability]]);
  close(g);
  expect(g.state.players.p1.burnedThisTurn).toBe(1);
  expect(g.state.events.filter((e) => e.type === "burned")).toHaveLength(1);
  expect(might(g.state, g.state.cards[id])).toBe(before);
});

for (const player of ["p1", "p2"] as const)
  it(`${player} may play a Flow spell just burned into their trash at its normal timing`, () => {
    const dredge = "ven-049-166",
      g = setup(player, {
        board: [{ cardId: blade }],
        deck: player === "p1" ? [dredge, unit, unit] : [unit, dredge, unit, unit],
      });
    const top = g.state.players[player].deck[0];
    expect(g.state.cards[top].cardId).toBe(dredge);
    g.act(player, { type: "move", cards: [g.id(player, blade)], destination: "battlefield:0" });
    g.act(player, { type: "chooseTargets", targets: [[player]] });
    close(g);
    expect(g.state.cards[top].zone).toBe("trash");
    g.energy(player, 2);
    g.act(player, { type: "play", card: top });
    settle(g);
    expect(g.state.cards[top].zone).toBe("banished");
    expect(g.state.players[player].burnedThisTurn).toBe(1);
    expect(g.state.events.filter((e) => e.type === "draw" && e.player === player)).toHaveLength(
      player === "p1" ? 1 : 2,
    );
  });
