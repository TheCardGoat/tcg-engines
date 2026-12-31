import { describe, expect, it } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import { RiftboundTestEngine, applyAction, might } from "./index.ts";
import type { FixtureCard, PlayerFixture, PlayerId } from "./index.ts";
const wither = "ven-078-166",
  emissary = "ven-128-166",
  poro = "unl-156-219",
  draven = "sfd-148-221",
  karthus = "ogn-236-298";
const guard = "ogn-219-298",
  mech = "ogn-088-298",
  recruit = "ogn-271-298",
  kill = "ogn-229-298",
  wipe = "ogn-105-298",
  retreat = "ogn-104-298",
  sanction = "ven-035-166";
const runes = [
  "ogn-007-298",
  "ogn-042-298",
  "ogn-089-298",
  "ogn-126-298",
  "ogn-166-298",
  "ogn-214-298",
];
function setup(p: PlayerId, own: PlayerFixture, enemy: PlayerFixture = {}) {
  const q = p === "p1" ? "p2" : "p1";
  const g = new RiftboundTestEngine(
    {
      [p]: {
        ...own,
        hand: [kill, wipe, retreat, sanction, "sfd-164-221"],
        runeDeck: Array<string>(8).fill(runes[0]),
        board: [
          ...runes.flatMap((cardId) => Array.from({ length: 15 }, () => ({ cardId }))),
          ...(own.board ?? []),
        ],
      },
      [q]: enemy,
    },
    ["ogn-278-298", "ogn-278-298"],
  );
  if (p === "p2") g.act("p1", { type: "endTurn" });
  return { g, q };
}
function settle(g: RiftboundTestEngine) {
  for (let n = 0; n < 100; n++) {
    const s = g.state;
    if (s.prompt?.type === "orderTriggers")
      g.act(s.prompt.player, { type: "orderTriggers", ids: s.prompt.ids });
    else if (s.prompt || !s.chain.length) return;
    else g.pass();
  }
  throw Error("Unsettled chain");
}
function fund(g: RiftboundTestEngine, p: PlayerId, id: string) {
  const cost = getGameplayCard(id).cost;
  g.energy(p, cost.energy);
  if (cost.power)
    g.power(
      p,
      runes.find((r) => getGameplayCard(r).domains.includes(cost.domains[0]))!,
      cost.power,
    );
}
function cast(
  g: RiftboundTestEngine,
  p: PlayerId,
  id: string,
  targets: string[][],
  modes?: number[],
) {
  fund(g, p, id);
  g.act(p, { type: "play", card: g.id(p, id, "hand"), targets, ...(modes ? { modes } : {}) });
  settle(g);
}
function empower(g: RiftboundTestEngine, p: PlayerId, cardId: string) {
  const source = g.id(p, cardId, "board");
  g.energy(p, 1);
  g.power(p, runes[5], cardId === wither ? 2 : 1);
  g.act(p, { type: "activate", card: source, ability: g.abilityId(source, "empower") });
  settle(g);
  expect(g.state.cards[source].empowermentCount).toBe(1);
}
function drawn(g: RiftboundTestEngine, p: PlayerId) {
  return g.state.events
    .filter((e) => e.type === "draw" && e.player === p)
    .reduce((n, e) => n + (e.amount ?? 0), 0);
}
function reward(g: RiftboundTestEngine, p: PlayerId, cardId: string) {
  return cardId === wither
    ? g.state.events.filter((e) => e.type === "channel" && e.player === p).length
    : g.ids(p, recruit, "board").length;
}
// Native cards exercise current Core 383.2.c's before-death evaluation, including non-Deathknell text.
describe("Vendetta death snapshots", () => {
  for (const p of ["p1", "p2"] as const) {
    for (const cardId of [wither, emissary]) {
      for (const status of ["ordinary", "empowered", "disempowered"] as const)
        it(`${p}'s ${getGameplayCard(cardId).name} checks ${status} immediately before death, not after trash entry`, () => {
          const { g } = setup(p, { board: [{ cardId, location: "battlefield:0" }] }),
            source = g.id(p, cardId, "board");
          if (status !== "ordinary") empower(g, p, cardId);
          if (status === "disempowered") cast(g, p, sanction, [[source]], [1]);
          expect(might(g.state, g.state.cards[source])).toBe(
            getGameplayCard(cardId).might! + (cardId === wither && status === "empowered" ? 2 : 0),
          );
          const before = reward(g, p, cardId);
          fund(g, p, kill);
          g.act(p, { type: "play", card: g.id(p, kill, "hand"), targets: [[source]] });
          g.pass();
          g.pass();
          expect(g.state.cards[source].zone).toBe("trash");
          expect(g.state.cards[source].empowermentCount ?? 0).toBe(0);
          if (status === "empowered") {
            expect(g.state.chain).toHaveLength(1);
            expect(g.state.chain[0]).toMatchObject({
              isAbility: true,
              source: { id: source, cardId },
            });
            const json = applyAction(JSON.parse(JSON.stringify(g.state)), p, { type: "pass" });
            g.pass();
            expect(json.ok).toBe(true);
            expect(json.state).toEqual(g.state);
          }
          settle(g);
          expect(reward(g, p, cardId) - before).toBe(status === "empowered" ? 2 : 0);
          if (status === "empowered") {
            const created =
              cardId === wither
                ? g.state.events
                    .filter((e) => e.type === "channel" && e.player === p)
                    .slice(before)
                    .map((e) => g.state.cards[e.card!])
                : g.ids(p, recruit, "board").map((id) => g.state.cards[id]);
            expect(created).toHaveLength(2);
            expect(created.every((c) => c.ready === false && c.location === `${p}:base`)).toBe(
              true,
            );
          }
        });
      it(`${p}'s ${getGameplayCard(cardId).name} retains its empowered Deathknell when Karthus dies in the same batch`, () => {
        const { g } = setup(p, {
            board: [
              { cardId, location: "battlefield:0" },
              { cardId: karthus, location: "battlefield:0" },
            ],
          }),
          source = g.id(p, cardId, "board"),
          singer = g.id(p, karthus, "board");
        empower(g, p, cardId);
        const before = reward(g, p, cardId);
        cast(g, p, wipe, [[source, singer]]);
        expect(g.state.cards[source].zone).toBe("trash");
        expect(g.state.cards[singer].zone).toBe("trash");
        expect(reward(g, p, cardId) - before).toBe(4);
      });
      it(`${p}'s empowered ${getGameplayCard(cardId).name} does not trigger on Retreat`, () => {
        const { g } = setup(p, { board: [{ cardId, location: "battlefield:0" }] }),
          source = g.id(p, cardId, "board");
        empower(g, p, cardId);
        const before = reward(g, p, cardId);
        cast(g, p, retreat, [[source]]);
        expect(g.state.cards[source].zone).toBe("hand");
        expect(g.state.cards[source].empowermentCount ?? 0).toBe(0);
        expect(reward(g, p, cardId)).toBe(before + (cardId === wither ? 1 : 0)); // Retreat channels one independently.
      });
    }
    const friends: readonly [string, FixtureCard[], number][] = [
      ["alone", [], 0],
      ["with a local friendly unit", [{ cardId: guard, location: "battlefield:0" }], 1],
      ["with only a remote friendly unit", [{ cardId: guard }], 0],
      ["with only local gear", [{ cardId: "ogn-160-298", location: "battlefield:0" }], 0],
      ["with a friendly unit token", [{ cardId: recruit, location: "battlefield:0" }], 1],
      [
        "with a borrowed friendly unit",
        [{ cardId: guard, location: "battlefield:0", owner: p === "p1" ? "p2" : "p1" }],
        1,
      ],
    ];
    for (const [label, allies, expected] of friends)
      it(`${p}'s Loyal Poro dying ${label} uses other units before departure`, () => {
        const { g } = setup(p, { board: [{ cardId: poro, location: "battlefield:0" }, ...allies] }),
          before = drawn(g, p);
        cast(g, p, kill, [[g.id(p, poro, "board")]]);
        expect(drawn(g, p) - before).toBe(expected);
      });
    it(`${p}'s Loyal Poro does not count an enemy unit at its battlefield`, () => {
      const { g } = setup(
          p,
          { board: [{ cardId: poro }] },
          { board: [{ cardId: guard, location: "battlefield:0" }] },
        ),
        source = g.id(p, poro, "board"),
        before = drawn(g, p);
      g.act(p, { type: "move", cards: [source], destination: "battlefield:0" });
      cast(g, p, "sfd-164-221", [[source]]);
      expect(drawn(g, p) - before).toBe(0);
    });
    it(`${p}'s Loyal Poro and Karthus see each other before their simultaneous deaths`, () => {
      const { g } = setup(p, {
          board: [
            { cardId: poro, location: "battlefield:0" },
            { cardId: karthus, location: "battlefield:0" },
          ],
        }),
        before = drawn(g, p);
      cast(g, p, wipe, [[g.id(p, poro, "board"), g.id(p, karthus, "board")]]);
      expect(drawn(g, p) - before).toBe(2);
    });
    it(`${p}'s Loyal Poro stops qualifying when the last other unit Retreats in reaction`, () => {
      const { g } = setup(p, {
          board: [
            { cardId: poro, location: "battlefield:0" },
            { cardId: guard, location: "battlefield:0" },
          ],
        }),
        source = g.id(p, poro, "board"),
        ally = g.id(p, guard, "board"),
        before = drawn(g, p);
      fund(g, p, kill);
      g.act(p, { type: "play", card: g.id(p, kill, "hand"), targets: [[source]] });
      cast(g, p, retreat, [[ally]]);
      expect(g.state.cards[source].zone).toBe("trash");
      expect(drawn(g, p) - before).toBe(0);
    });
    for (const combat of [false, true])
      it(`${p}'s borrowed Draven ${combat ? "in" : "outside"} combat uses its pre-death state without becoming a Deathknell`, () => {
        const q = p === "p1" ? "p2" : "p1";
        const { g } = setup(
            p,
            { board: [{ cardId: draven, owner: q }, { cardId: karthus }] },
            { board: [{ cardId: mech, location: "battlefield:0" }] },
          ),
          source = g.id(p, draven, "board");
        if (combat) g.act(p, { type: "move", cards: [source], destination: "battlefield:0" });
        cast(g, p, combat ? "sfd-164-221" : kill, [[source]]);
        expect(g.state.cards[source]).toMatchObject({ zone: "trash", owner: q, controller: q });
        expect(g.state.players[q].points).toBe(combat ? 1 : 0);
        expect(g.state.players[p].points).toBe(0);
      });
  }
});
