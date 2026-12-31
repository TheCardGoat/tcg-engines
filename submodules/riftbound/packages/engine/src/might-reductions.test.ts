import { describe, expect, it } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import { RiftboundTestEngine, might, applyAction } from "./index.ts";
import type { PlayerFixture, PlayerId } from "./index.ts";
const ahri = "rad-038-167",
  leona = "ogn-079-298",
  unit = "ogn-219-298",
  recruit = "ogn-271-298",
  discipline = "ogn-058-298",
  prison = "ogn-050-298",
  frigid = "sfd-066-221";
const runes = [
  "ogn-007-298",
  "ogn-042-298",
  "ogn-089-298",
  "ogn-126-298",
  "ogn-166-298",
  "ogn-214-298",
];
function setup(p1: PlayerFixture = {}, p2: PlayerFixture = {}) {
  const resources = () => runes.flatMap((cardId) => Array.from({ length: 8 }, () => ({ cardId })));
  return new RiftboundTestEngine(
    {
      p1: { ...p1, board: [...resources(), ...(p1.board ?? [])] },
      p2: { ...p2, board: [...resources(), ...(p2.board ?? [])] },
    },
    ["ogn-278-298", "ogn-278-298"],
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
function cast(g: RiftboundTestEngine, p: PlayerId, cardId: string, targets: string[][]) {
  if (g.state.priority !== p) g.pass();
  const cost = getGameplayCard(cardId).cost;
  g.energy(p, cost.energy);
  if (cost.power)
    g.power(
      p,
      runes.find((id) => getGameplayCard(id).domains.includes(cost.domains[0]))!,
      cost.power,
    );
  g.act(p, { type: "play", card: g.id(p, cardId, "hand"), targets });
}
function strength(g: RiftboundTestEngine, id: string) {
  return might(g.state, g.state.cards[id]);
}

describe("Radiance FAQ: Ahri sees Might reductions rather than final Might changes", () => {
  for (const printing of [ahri, "rad-sp1-005"])
    for (const owner of ["p1", "p2"] as const) {
      it(`${owner}'s ${printing} triggers for Leona after Discipline leaves a stunned one-Might unit at one`, () => {
        const enemy: PlayerId = owner === "p1" ? "p2" : "p1";
        const own = {
          board: [
            { cardId: printing, location: "battlefield:0" as const },
            { cardId: leona, location: "battlefield:0" as const },
          ],
        };
        const opp = { hand: [prison, discipline], board: [{ cardId: recruit }] };
        const g = owner === "p1" ? setup(own, opp) : setup(opp, own);
        if (enemy === "p2") g.act("p1", { type: "endTurn" });
        const source = g.id(owner, printing, "board"),
          victim = g.id(enemy, recruit, "board");
        g.act(enemy, { type: "move", cards: [victim], destination: "battlefield:0" });
        cast(g, enemy, prison, [[victim]]);
        settle(g);
        expect(strength(g, victim)).toBe(1);
        expect(strength(g, source)).toBe(4);
        cast(g, enemy, discipline, [[victim]]);
        settle(g);
        expect(strength(g, victim)).toBe(1);
        expect(strength(g, source)).toBe(5);
        expect(
          g.state.events.filter((e) => e.type === "mightReduced" && e.card === victim),
        ).toEqual([
          expect.objectContaining({
            player: owner,
            source: g.id(owner, leona, "board"),
            amount: 2,
          }),
        ]);
      });
    }
});

function encounter(owner: PlayerId, own: PlayerFixture, enemyFixture: PlayerFixture) {
  const enemy: PlayerId = owner === "p1" ? "p2" : "p1";
  const g = owner === "p1" ? setup(own, enemyFixture) : setup(enemyFixture, own);
  if (enemy === "p2") g.act("p1", { type: "endTurn" });
  const victim = Object.values(g.state.cards).find(
    (card) =>
      card.controller === enemy &&
      card.zone === "board" &&
      getGameplayCard(card.cardId).kind === "unit",
  )!;
  g.act(enemy, { type: "move", cards: [victim.id], destination: "battlefield:0" });
  return { g, enemy, victim: victim.id, source: g.id(owner, ahri, "board") };
}
const observations = (g: RiftboundTestEngine) =>
  g.state.events.filter((e) => e.type === "mightReduced");

describe("passive reduction components", () => {
  for (const owner of ["p1", "p2"] as const) {
    it(`${owner}'s Leona does not generate another reduction when its full minus-eight component stays unchanged`, () => {
      const { g, enemy, source, victim } = encounter(
        owner,
        {
          board: [
            { cardId: ahri, location: "battlefield:0" },
            { cardId: leona, location: "battlefield:0" },
          ],
        },
        { hand: [prison, discipline], board: [{ cardId: unit, buff: 7 }] },
      );
      cast(g, enemy, prison, [[victim]]);
      settle(g);
      expect(strength(g, victim)).toBe(3);
      expect(strength(g, source)).toBe(5);
      expect(observations(g)).toHaveLength(1);
      cast(g, enemy, discipline, [[victim]]);
      settle(g);
      expect(strength(g, victim)).toBe(5);
      expect(strength(g, source)).toBe(5);
      expect(observations(g)).toHaveLength(1);
    });
    it(`${owner}'s Leona applying a reduction when a three-Might unit becomes stunned triggers Ahri`, () => {
      const { g, enemy, source, victim } = encounter(
        owner,
        {
          board: [
            { cardId: ahri, location: "battlefield:0" },
            { cardId: "ogn-079a-298", location: "battlefield:0" },
          ],
        },
        { hand: [prison], board: [{ cardId: "ogn-175-298" }] },
      );
      expect(strength(g, victim)).toBe(3);
      cast(g, enemy, prison, [[victim]]);
      settle(g);
      expect(strength(g, victim)).toBe(1);
      expect(strength(g, source)).toBe(5);
      expect(observations(g)).toEqual([
        expect.objectContaining({ player: owner, amount: 2, card: victim }),
      ]);
    });
    it(`${owner}'s existing Leona effect is not retriggered by an unrelated action or JSON continuation`, () => {
      const { g, enemy, source, victim } = encounter(
        owner,
        {
          hand: [discipline],
          board: [
            { cardId: ahri, location: "battlefield:0" },
            { cardId: leona, location: "battlefield:0" },
          ],
        },
        { hand: [prison], board: [{ cardId: unit }] },
      );
      cast(g, enemy, prison, [[victim]]);
      settle(g);
      const before = observations(g).length;
      if (g.state.priority !== owner) g.pass();
      const cost = getGameplayCard(discipline).cost;
      g.energy(owner, cost.energy);
      const action = {
        type: "play" as const,
        card: g.id(owner, discipline, "hand"),
        targets: [[source]],
      };
      const result = applyAction(JSON.parse(JSON.stringify(g.state)), owner, action);
      g.act(owner, action);
      expect(result.ok).toBe(true);
      if (result.ok)
        expect(JSON.parse(JSON.stringify(result.state))).toEqual(
          JSON.parse(JSON.stringify(g.state)),
        );
      settle(g);
      expect(observations(g)).toHaveLength(before);
      expect(strength(g, source)).toBe(7);
    });
  }
});

describe("non-passive Might reduction attribution and boundaries", () => {
  for (const owner of ["p1", "p2"] as const) {
    it(`${owner}'s spell applies a nonzero reduction and Ahri's bonus resolves separately`, () => {
      const { g, source, victim } = encounter(
        owner,
        { hand: [frigid], board: [{ cardId: ahri, location: "battlefield:0" }] },
        { board: [{ cardId: unit }] },
      );
      cast(g, owner, frigid, [[victim]]);
      g.pass();
      g.pass();
      expect(strength(g, victim)).toBe(2);
      expect(strength(g, source)).toBe(4);
      expect(g.state.chain).toHaveLength(1);
      settle(g);
      expect(strength(g, source)).toBe(5);
      expect(observations(g)).toEqual([
        expect.objectContaining({ player: owner, amount: 2, card: victim }),
      ]);
    });
    it(`${owner}'s Ahri ignores a reduction performed by the opponent even on an enemy unit here`, () => {
      const { g, enemy, source, victim } = encounter(
        owner,
        { board: [{ cardId: ahri, location: "battlefield:0" }] },
        { hand: [frigid], board: [{ cardId: unit }] },
      );
      cast(g, enemy, frigid, [[victim]]);
      settle(g);
      expect(strength(g, victim)).toBe(2);
      expect(strength(g, source)).toBe(4);
      expect(observations(g)[0]).toMatchObject({ player: enemy });
    });
    it(`${owner}'s Ahri ignores reducing a friendly unit, including herself`, () => {
      const { g, source } = encounter(
        owner,
        { hand: [frigid], board: [{ cardId: ahri, location: "battlefield:0" }] },
        { board: [{ cardId: unit }] },
      );
      cast(g, owner, frigid, [[source]]);
      settle(g);
      expect(strength(g, source)).toBe(2);
      expect(observations(g)).toHaveLength(1);
    });
    it(`${owner}'s repeated reduction still triggers twice when the second does not change public Might`, () => {
      const { g, source, victim } = encounter(
        owner,
        { hand: [frigid], board: [{ cardId: ahri, location: "battlefield:0" }] },
        { board: [{ cardId: recruit }] },
      );
      if (g.state.priority !== owner) g.pass();
      g.energy(owner, 4);
      g.act(owner, {
        type: "play",
        card: g.id(owner, frigid, "hand"),
        repeat: [0],
        targets: [[victim], [victim]],
      });
      settle(g);
      expect(strength(g, victim)).toBe(0);
      expect(strength(g, source)).toBe(6);
      expect(observations(g).map((e) => e.amount)).toEqual([2, 2]);
    });
    it(`${owner}'s zero snapshotted reduction at a minimum of one does not trigger`, () => {
      const stupefy = "ogn-093-298",
        { g, source, victim } = encounter(
          owner,
          { hand: [stupefy], board: [{ cardId: ahri, location: "battlefield:0" }] },
          { board: [{ cardId: recruit }] },
        );
      cast(g, owner, stupefy, [[victim]]);
      settle(g);
      expect(strength(g, victim)).toBe(1);
      expect(strength(g, source)).toBe(4);
      expect(observations(g)).toHaveLength(0);
    });
  }
  for (const location of ["battlefield:1", "p2:base"] as const)
    it(`Ahri ignores an enemy reduction at ${location}`, () => {
      const g = setup(
        { hand: [frigid], board: [{ cardId: ahri, location: "battlefield:0" }] },
        { board: [{ cardId: unit, location }] },
      );
      const source = g.id("p1", ahri, "board"),
        victim = g.id("p2", unit, "board");
      cast(g, "p1", frigid, [[victim]]);
      settle(g);
      expect(strength(g, victim)).toBe(2);
      expect(strength(g, source)).toBe(4);
      expect(observations(g)).toHaveLength(1);
    });
  it("a positive modifier with no Leona does not become a reduction event", () => {
    const { g, enemy, source, victim } = encounter(
      "p1",
      { board: [{ cardId: ahri, location: "battlefield:0" }] },
      { hand: [discipline], board: [{ cardId: unit }] },
    );
    cast(g, enemy, discipline, [[victim]]);
    settle(g);
    expect(strength(g, victim)).toBe(6);
    expect(strength(g, source)).toBe(4);
    expect(observations(g)).toHaveLength(0);
  });
});

describe("Disarm, copied observers, and replaced reductions", () => {
  for (const printing of [ahri, "rad-sp1-005"])
    it(`${printing}'s Disarm creates a reduction event that its own separate ability observes`, () => {
      const g = setup(
        { board: [{ cardId: printing }] },
        { board: [{ cardId: unit, location: "battlefield:0" }] },
      );
      const source = g.id("p1", printing, "board"),
        victim = g.id("p2", unit, "board");
      g.act("p1", { type: "move", cards: [source], destination: "battlefield:0" });
      expect(g.state.prompt?.type).toBe("targets");
      g.act("p1", { type: "chooseTargets", targets: [[victim]] });
      g.pass();
      g.pass();
      expect(strength(g, victim)).toBe(3);
      expect(strength(g, source)).toBe(4);
      settle(g);
      expect(strength(g, source)).toBe(5);
      expect(observations(g)).toEqual([
        expect.objectContaining({ source, player: "p1", amount: 1 }),
      ]);
    });
  it("two Ahris each observe one reduction without counting the other's bonus as another reduction", () => {
    const { g, source, victim } = encounter(
      "p1",
      {
        hand: [frigid],
        board: [
          { cardId: ahri, location: "battlefield:0" },
          { cardId: "rad-sp1-005", location: "battlefield:0" },
        ],
      },
      { board: [{ cardId: unit }] },
    );
    cast(g, "p1", frigid, [[victim]]);
    settle(g);
    expect(strength(g, source)).toBe(5);
    expect(strength(g, g.id("p1", "rad-sp1-005", "board"))).toBe(5);
    expect(observations(g)).toHaveLength(1);
  });
  it("Gangplank replacing the negative modifier with positive Might does not trigger Ahri", () => {
    const gp = "ven-086-166",
      g = setup(
        { hand: [frigid], board: [{ cardId: ahri, location: "battlefield:0" }] },
        { board: [{ cardId: gp }] },
      );
    const source = g.id("p1", ahri, "board"),
      victim = g.id("p2", gp, "board");
    g.act("p1", { type: "endTurn" });
    g.power("p2", runes[3], 2);
    g.act("p2", { type: "activate", card: victim, ability: g.abilityId(victim, "empower") });
    settle(g);
    g.act("p2", { type: "move", cards: [victim], destination: "battlefield:0" });
    cast(g, "p1", frigid, [[victim]]);
    settle(g);
    expect(strength(g, victim)).toBe(9);
    expect(strength(g, source)).toBe(4);
    expect(observations(g)).toHaveLength(0);
  });
  it("a countered reduction produces no reduction event or Ahri bonus", () => {
    const counter = "ogn-064-298",
      { g, enemy, source, victim } = encounter(
        "p1",
        { hand: [frigid], board: [{ cardId: ahri, location: "battlefield:0" }] },
        { hand: [counter], board: [{ cardId: unit }] },
      );
    cast(g, "p1", frigid, [[victim]]);
    const spell = g.id("p1", frigid, "chain");
    cast(g, enemy, counter, [[spell]]);
    settle(g);
    expect(strength(g, victim)).toBe(4);
    expect(strength(g, source)).toBe(4);
    expect(observations(g)).toHaveLength(0);
  });
  it("a missing reduction target produces no reduction event or Ahri bonus", () => {
    const retreat = "ogn-104-298",
      { g, enemy, source, victim } = encounter(
        "p1",
        { hand: [frigid], board: [{ cardId: ahri, location: "battlefield:0" }] },
        { hand: [retreat], board: [{ cardId: unit }] },
      );
    cast(g, "p1", frigid, [[victim]]);
    cast(g, enemy, retreat, [[victim]]);
    settle(g);
    expect(g.state.cards[victim].zone).toBe("hand");
    expect(strength(g, source)).toBe(4);
    expect(observations(g)).toHaveLength(0);
  });
  it("returning Ahri before her finalized bonus resolves prevents it from modifying another incarnation", () => {
    const retreat = "ogn-104-298",
      { g, source, victim } = encounter(
        "p1",
        { hand: [frigid, retreat], board: [{ cardId: ahri, location: "battlefield:0" }] },
        { board: [{ cardId: unit }] },
      );
    cast(g, "p1", frigid, [[victim]]);
    g.pass();
    g.pass();
    expect(g.state.chain).toHaveLength(1);
    cast(g, "p1", retreat, [[source]]);
    settle(g);
    expect(g.state.cards[source].zone).toBe("hand");
    expect(strength(g, source)).toBe(4);
  });
});

it("passive reductions use their entry timestamps rather than the cards' creation order", () => {
  const g = setup(
    {
      hand: [leona],
      board: [
        { cardId: ahri, location: "battlefield:0" },
        { cardId: leona, location: "battlefield:0" },
      ],
    },
    { hand: [prison], board: [{ cardId: unit, buff: 6 }] },
  );
  const earlier = g.id("p1", leona, "board"),
    later = g.id("p1", leona, "hand");
  const cost = getGameplayCard(leona).cost;
  g.energy("p1", cost.energy);
  g.power("p1", runes[1], cost.power);
  g.act("p1", { type: "play", card: later, location: "battlefield:0" });
  settle(g);
  g.act("p1", { type: "endTurn" });
  const victim = g.id("p2", unit, "board");
  g.act("p2", { type: "move", cards: [victim], destination: "battlefield:0" });
  cast(g, "p2", prison, [[victim]]);
  settle(g);
  expect(strength(g, victim)).toBe(1);
  expect(observations(g).map((e) => ({ source: e.source, amount: e.amount }))).toEqual([
    { source: earlier, amount: 8 },
    { source: later, amount: 1 },
  ]);
  expect(strength(g, g.id("p1", ahri, "board"))).toBe(6);
});

it("Svellsongur copies Ahri's observer as a second independent triggered ability", () => {
  const svell = "sfd-059-221",
    g = setup(
      { hand: [frigid], board: [{ cardId: ahri, location: "battlefield:0" }, { cardId: svell }] },
      { board: [{ cardId: unit }] },
    );
  const source = g.id("p1", ahri, "board");
  g.energy("p1", 1);
  g.power("p1", runes[1]);
  g.act("p1", {
    type: "activate",
    card: g.id("p1", svell, "board"),
    ability: 0,
    targets: [[source]],
  });
  settle(g);
  const before = strength(g, source);
  g.act("p1", { type: "endTurn" });
  const victim = g.id("p2", unit, "board");
  g.act("p2", { type: "move", cards: [victim], destination: "battlefield:0" });
  cast(g, "p1", frigid, [[victim]]);
  settle(g);
  expect(strength(g, source)).toBe(before + 2);
  expect(observations(g)).toHaveLength(1);
});

it("increasing Leona's existing negative component does not generate another reduction", () => {
  const { g, enemy, source, victim } = encounter(
    "p1",
    {
      board: [
        { cardId: ahri, location: "battlefield:0" },
        { cardId: leona, location: "battlefield:0" },
      ],
    },
    { hand: [prison, discipline, discipline], board: [{ cardId: recruit }] },
  );
  cast(g, enemy, prison, [[victim]]);
  settle(g);
  for (let i = 0; i < 2; i++) {
    cast(g, enemy, discipline, [[victim]]);
    settle(g);
  }
  expect(strength(g, victim)).toBe(1);
  expect(strength(g, source)).toBe(5);
  expect(observations(g).map((e) => e.amount)).toEqual([2]);
});

it("Leona leaving removes her reduction without generating a reduction or a ghost observer", () => {
  const retreat = "ogn-104-298",
    { g, enemy, source, victim } = encounter(
      "p1",
      {
        hand: [retreat],
        board: [
          { cardId: ahri, location: "battlefield:0" },
          { cardId: leona, location: "battlefield:0" },
        ],
      },
      { hand: [prison, discipline], board: [{ cardId: unit }] },
    );
  cast(g, enemy, prison, [[victim]]);
  settle(g);
  const reductions = observations(g).length;
  cast(g, "p1", retreat, [[g.id("p1", leona, "board")]]);
  settle(g);
  cast(g, enemy, discipline, [[victim]]);
  settle(g);
  expect(strength(g, victim)).toBe(6);
  expect(strength(g, source)).toBe(5);
  expect(observations(g)).toHaveLength(reductions);
});

it("an activated ability records the acting player and source for its applied reduction", () => {
  const sourceCard = "ogn-090-298",
    g = setup(
      { board: [{ cardId: ahri, location: "battlefield:0" }, { cardId: sourceCard }] },
      { board: [{ cardId: unit }] },
    );
  const source = g.id("p1", sourceCard, "board"),
    victim = g.id("p2", unit, "board");
  g.act("p1", { type: "activate", card: source, ability: 0, targets: [[victim]] });
  settle(g);
  expect(strength(g, victim)).toBe(3);
  expect(observations(g)).toEqual([
    expect.objectContaining({ source, player: "p1", amount: 1, card: victim }),
  ]);
  expect(strength(g, g.id("p1", ahri, "board"))).toBe(4);
});

it("independent positive and negative instructions generate only the negative reduction event", () => {
  const siphon = "sfd-196-221",
    { g, source, victim } = encounter(
      "p1",
      { hand: [siphon], board: [{ cardId: ahri, location: "battlefield:0" }] },
      { board: [{ cardId: unit }] },
    );
  cast(g, "p1", siphon, [[source], [victim]]);
  settle(g);
  expect(strength(g, source)).toBe(7);
  expect(strength(g, victim)).toBe(2);
  expect(observations(g)).toHaveLength(1);
  expect(observations(g)[0]).toMatchObject({ card: victim, player: "p1", amount: 2 });
});

it("swapping Might emits a reduction for the decrease and Ahri observes it once", () => {
  const swap = "sfd-145-221",
    { g, source, victim } = encounter(
      "p1",
      { hand: [swap], board: [{ cardId: ahri, location: "battlefield:0" }] },
      { board: [{ cardId: "ogn-088-298" }] },
    );
  cast(g, "p1", swap, [[source], [victim]]);
  settle(g);
  expect(strength(g, source)).toBe(9);
  expect(strength(g, victim)).toBe(4);
  expect(observations(g)).toHaveLength(1);
  expect(observations(g)[0]).toMatchObject({ card: victim, player: "p1", amount: 4 });
});
