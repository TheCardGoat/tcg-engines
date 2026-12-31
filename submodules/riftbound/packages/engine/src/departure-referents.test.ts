import { afterEach, describe, expect, it, vi } from "vitest";
import * as definitions from "@tcg/riftbound-cards/gameplay";
import { RiftboundTestEngine, applyAction, might } from "./index.ts";
const sourceCard = "ogn-219-298",
  blade = "sfd-095-221",
  targetCard = "ogn-088-298",
  drag = "sfd-164-221",
  retreat = "ogn-104-298";
const runes = ["ogn-126-298", "ogn-214-298", "ogn-042-298"],
  original = definitions.getGameplayCard;
afterEach(() => vi.restoreAllMocks());
const cases = [
  { event: "death", deathknell: false, replay: false },
  { event: "death", deathknell: true, replay: false },
  { event: "leaveBoard", deathknell: false, replay: false },
  { event: "leaveBoard", deathknell: false, replay: true },
] as const;
describe("Core 383.2.c.3.b isolated departure-referent probes", () => {
  for (const p of ["p1", "p2"] as const) {
    for (const { event, deathknell, replay } of cases) {
      it(`${p}'s hypothetical ${deathknell ? "Deathknell" : event} remembers pre-departure Might, keywords, cost and location (replayed=${replay})`, () => {
        // Isolated hypothetical; this is not OGN-219's printed text. Costs/equipment use native cards.
        vi.spyOn(definitions, "getGameplayCard").mockImplementation((id) =>
          id === sourceCard
            ? {
                ...original(id),
                name: "Core departure referent probe",
                rulesText:
                  "[Reaction]. When I die or leave the board, use my former Might, Assault, cost and location. The test chooses one departure event per definition.",
                behavior: {
                  effects: [],
                  timing: "reaction",
                  keywords: { assault: 1 },
                  triggers: [
                    {
                      event,
                      deathknell,
                      targets: [{ kind: "unit", relation: "enemy", here: true }],
                      effects: [
                        { type: "damage", amount: { might: "self" }, to: { target: 0 } },
                        {
                          type: "damage",
                          amount: { keyword: "assault", of: "self" },
                          to: { target: 0 },
                        },
                        { type: "damage", amount: { energy: "self" }, to: { target: 0 } },
                        {
                          type: "damage",
                          amount: { count: { kind: "unit", relation: "enemy" }, at: "self" },
                          to: { target: 0 },
                        },
                        { type: "buff", to: "self" }, // Information is available; affecting a departed self is impossible.
                      ],
                    },
                  ],
                },
              }
            : original(id),
        );
        const q = p === "p1" ? "p2" : "p1",
          resources = () =>
            runes.flatMap((cardId) => Array.from({ length: 10 }, () => ({ cardId })));
        const g = new RiftboundTestEngine(
          {
            [p]: {
              hand: [drag, retreat],
              board: [...resources(), { cardId: sourceCard, buff: 1, owner: q }, { cardId: blade }],
            },
            [q]: {
              board: [
                ...resources(),
                { cardId: targetCard, buff: 12, location: "battlefield:0" },
                { cardId: targetCard },
              ],
            },
          },
          ["ogn-278-298", "ogn-278-298"],
        );
        if (p === "p2") g.act("p1", { type: "endTurn" });
        const source = g.id(p, sourceCard, "board"),
          gear = g.id(p, blade, "board"),
          [target, remote] = g.ids(q, targetCard, "board");
        g.power(p, runes[0]);
        g.act(p, { type: "activate", card: gear, ability: 0, targets: [[source]] });
        g.resolveChain();
        g.act(p, { type: "move", cards: [source], destination: "battlefield:0" });
        expect(might(g.state, g.state.cards[source])).toBe(8);
        const spell = event === "death" ? drag : retreat,
          cost = original(spell).cost;
        g.energy(p, cost.energy);
        if (cost.power)
          g.power(p, runes.find((r) => original(r).domains.includes(cost.domains[0]))!, cost.power);
        g.act(p, { type: "play", card: g.id(p, spell, "hand"), targets: [[source]] });
        g.pass();
        g.pass();
        expect(g.state.cards[source]).toMatchObject({
          zone: event === "death" ? "trash" : "hand",
          controller: q,
          owner: q,
          buff: 0,
        });
        expect(g.state.cards[gear].attachedTo).toBeUndefined();
        expect(g.attempt(p, { type: "chooseTargets", targets: [[remote]] }).ok).toBe(false);
        g.act(p, { type: "chooseTargets", targets: [[target]] });
        const action = { type: "pass" as const },
          json = applyAction(JSON.parse(JSON.stringify(g.state)), p, action);
        g.pass();
        expect(json.ok).toBe(true);
        expect(json.state).toEqual(g.state);
        if (replay) {
          const oldVersion = g.state.chain[0].source.version;
          g.energy(q, original(sourceCard).cost.energy);
          if (original(sourceCard).cost.power)
            g.power(q, runes[1], original(sourceCard).cost.power);
          g.act(q, { type: "play", card: source });
          expect(g.state.cards[source].version).toBeGreaterThan(oldVersion);
          expect(might(g.state, g.state.cards[source])).toBe(4);
        }
        g.resolveChain();
        const printedEnergy = original(sourceCard).cost.energy;
        expect(g.state.cards[target].damage).toBe(10 + printedEnergy);
        expect(
          g.state.events
            .filter((e) => e.type === "damage" && e.card === target)
            .map((e) => e.amount),
        ).toEqual([8, 1, printedEnergy, 1]);
        expect(g.state.cards[source].buff).toBe(0);
      });
    }
    it(`${p}'s hypothetical ordinary activated ability gains no departure snapshot when its source Retreats`, () => {
      vi.spyOn(definitions, "getGameplayCard").mockImplementation((id) =>
        id === sourceCard
          ? {
              ...original(id),
              name: "Core ordinary source probe",
              rulesText: "Exhaust: Deal my Might to a unit at a battlefield.",
              behavior: {
                effects: [],
                activated: [
                  {
                    exhaust: true,
                    targets: [{ kind: "unit", battlefield: true }],
                    effects: [{ type: "damage", amount: { might: "self" }, to: { target: 0 } }],
                  },
                ],
              },
            }
          : original(id),
      );
      const q = p === "p1" ? "p2" : "p1",
        g = new RiftboundTestEngine(
          {
            [p]: {
              hand: [retreat],
              board: [
                { cardId: sourceCard },
                ...Array.from({ length: 6 }, () => ({ cardId: runes[2] })),
              ],
            },
            [q]: { board: [{ cardId: targetCard, location: "battlefield:0" }] },
          },
          ["ogn-278-298", "ogn-278-298"],
        );
      if (p === "p2") g.act("p1", { type: "endTurn" });
      const source = g.id(p, sourceCard, "board"),
        target = g.id(q, targetCard, "board");
      g.act(p, { type: "activate", card: source, ability: 0, targets: [[target]] });
      expect(g.state.chain[0].source.lastKnown).toBeUndefined();
      g.energy(p, original(retreat).cost.energy);
      g.act(p, { type: "play", card: g.id(p, retreat, "hand"), targets: [[source]] });
      g.resolveChain();
      expect(g.state.cards[source].zone).toBe("hand");
      expect(g.state.cards[target].damage).toBe(0);
    });
  }
});
