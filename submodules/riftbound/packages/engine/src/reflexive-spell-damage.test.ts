import { afterEach, describe, expect, it, vi } from "vitest";
import * as definitions from "@tcg/riftbound-cards/gameplay";
import { RiftboundTestEngine, applyAction, suggestedActions } from "./index.ts";
import type { Action, PlayerId } from "./index.ts";
const example = "ogn-083-298",
  guard = "ogn-219-298",
  big = "ogn-088-298",
  phoenix = "ogn-037-298",
  annie = "ogs-001-024",
  tome = "ogn-032-298",
  retreat = "ogn-104-298",
  wall = "ogn-064-298",
  counter = "sfd-045-221",
  blind = "ogn-025-298",
  spirit = "ogn-145-298";
const runes = [
  "ogn-007-298",
  "ogn-042-298",
  "ogn-089-298",
  "ogn-126-298",
  "ogn-166-298",
  "ogn-214-298",
];
const other = (p: PlayerId): PlayerId => (p === "p1" ? "p2" : "p1");
const original = definitions.getGameplayCard;
afterEach(() => vi.restoreAllMocks());
function setup(
  p: PlayerId,
  options: {
    bonus?: boolean;
    tome?: boolean;
    small?: boolean;
    ballista?: boolean;
    phoenix?: boolean;
  } = {},
) {
  // Exact hypothetical spell from Core 429.5.d, not the printed Consult the Past.
  vi.spyOn(definitions, "getGameplayCard").mockImplementation((id) =>
    id === example
      ? {
          ...original(id),
          name: "Core 429.5.d example",
          rulesText: "Do this twice: Deal 3 to a unit.",
          behavior: {
            effects: Array.from({ length: 2 }, () => ({
              type: "reflexive" as const,
              ability: {
                targets: [{ kind: "unit" as const }],
                effects: [{ type: "damage" as const, to: { target: 0 }, amount: 3 }],
              },
            })),
          },
        }
      : original(id),
  );
  const q = other(p),
    resources = () => runes.flatMap((cardId) => Array.from({ length: 10 }, () => ({ cardId })));
  const g = new RiftboundTestEngine(
    {
      [p]: {
        hand: [example, retreat, blind],
        trash: options.phoenix ? [phoenix] : [],
        board: [
          ...resources(),
          ...(options.bonus ? [{ cardId: annie }] : []),
          ...(options.tome ? [{ cardId: tome }] : []),
          ...(options.ballista ? [{ cardId: "ogn-017-298" }] : []),
        ],
      },
      [q]: {
        hand: [wall, counter, spirit],
        trash: options.phoenix ? [phoenix] : [],
        deck: [example, ...Array<string>(15).fill(guard)],
        board: [
          ...resources(),
          {
            cardId: options.ballista ? "ogn-052-298" : options.small ? guard : big,
            location: "battlefield:0",
          },
          { cardId: big },
        ],
      },
    },
    ["ogn-278-298", "ogn-278-298"],
  );
  if (p === "p2") g.act("p1", { type: "endTurn" });
  return {
    g,
    q,
    victims: Object.values(g.state.cards)
      .filter(
        (c) =>
          c.controller === q &&
          c.zone === "board" &&
          [guard, big, "ogn-052-298"].includes(c.cardId),
      )
      .map((c) => c.id),
  };
}
function fund(g: RiftboundTestEngine, p: PlayerId, id: string) {
  const c = definitions.getGameplayCard(id).cost;
  g.energy(p, c.energy);
  if (c.power)
    g.power(
      p,
      runes.find((r) => definitions.getGameplayCard(r).domains.includes(c.domains[0]))!,
      c.power,
    );
}
function settle(g: RiftboundTestEngine) {
  for (let n = 0; n < 100 && g.state.chain.length && !g.state.prompt; n++) g.pass();
}
function cast(g: RiftboundTestEngine, p: PlayerId) {
  fund(g, p, example);
  const card = g.id(p, example, "hand");
  g.act(p, { type: "play", card });
  settle(g);
  return card;
}
function choose(g: RiftboundTestEngine, p: PlayerId, targets: string[]) {
  for (const target of targets) {
    expect(g.state.prompt).toMatchObject({ type: "targets", player: p });
    g.act(p, { type: "chooseTargets", targets: [[target]] });
  }
  return g.state.chain.map((c) => c.id);
}
function reject(g: RiftboundTestEngine, p: PlayerId, action: Action) {
  const before = g.state,
    r = g.attempt(p, action);
  expect(r.ok).toBe(false);
  if (!r.ok) expect(r.error).toMatch(/Illegal.*target/);
  expect(g.state).toEqual(before);
  expect(r.state).toEqual(before);
}
describe("Core reflexive spell damage and attribution", () => {
  for (const p of ["p1", "p2"] as const) {
    it(`${p}'s two reflexive abilities deal damage separately and retain both spell and ability kill attribution`, () => {
      const { g, q, victims } = setup(p, { small: true, phoenix: true }),
        spell = cast(g, p),
        target = victims[0],
        ids = choose(g, p, [target, target]);
      expect(g.state.cards[spell].zone).toBe("trash");
      expect(g.state.cards[target].damage).toBe(0);
      expect(g.state.chain).toHaveLength(2);
      g.pass();
      g.pass();
      expect(g.state.cards[target]).toMatchObject({ zone: "board", damage: 3 });
      expect(g.state.chain).toHaveLength(1);
      g.pass();
      g.pass();
      expect(g.state.cards[target].zone).toBe("trash");
      expect(g.state.events.find((e) => e.type === "killed" && e.card === target)).toMatchObject({
        actor: p,
        player: q,
        source: spell,
        spell: true,
        ability: ids[0],
      });
      expect(g.state.prompt).toMatchObject({
        type: "targets",
        player: p,
        trigger: { source: { cardId: phoenix } },
      });
      g.act(p, { type: "chooseTargets", targets: [], payCost: false });
      expect(g.state.cards[g.id(q, phoenix, "trash")].zone).toBe("trash");
      expect(g.state.players[p].played).toBe(1);
    });
  }
  for (const p of ["p1", "p2"] as const) {
    it(`${p}'s Annie bonus applies once to each separate spell-origin reflexive deal`, () => {
      const { g, victims } = setup(p, { bonus: true });
      cast(g, p);
      choose(g, p, victims);
      settle(g);
      expect(victims.map((id) => g.state.cards[id].damage)).toEqual([4, 4]);
      expect(g.state.players[p].played).toBe(1);
    });
    it(`${p}'s next-spell bonus is retained by both children and adds to the live Annie bonus`, () => {
      const { g, victims } = setup(p, { bonus: true, tome: true });
      g.act(p, { type: "activate", card: g.id(p, tome, "board"), ability: 0 });
      settle(g);
      expect(g.state.players[p].nextSpellDamage).toBe(1);
      cast(g, p);
      expect(g.state.players[p].nextSpellDamage).toBe(0);
      choose(g, p, victims);
      settle(g);
      expect(victims.map((id) => g.state.cards[id].damage)).toEqual([5, 5]);
    });
    it(`${p}'s reflexive damage keeps the original spell bonus but stops seeing an Annie that leaves in reaction`, () => {
      const { g, victims } = setup(p, { bonus: true, tome: true });
      g.act(p, { type: "activate", card: g.id(p, tome, "board"), ability: 0 });
      settle(g);
      cast(g, p);
      choose(g, p, victims);
      fund(g, p, retreat);
      g.act(p, {
        type: "play",
        card: g.id(p, retreat, "hand"),
        targets: [[g.id(p, annie, "board")]],
      });
      settle(g);
      expect(g.state.cards[g.id(p, annie, "hand")].zone).toBe("hand");
      expect(victims.map((id) => g.state.cards[id].damage)).toEqual([4, 4]);
    });
    it(`${p}'s spell-origin reflexive ability rejects Wind Wall but Not So Fast can counter just one child`, () => {
      const { g, q, victims } = setup(p),
        spell = cast(g, p),
        ids = choose(g, p, victims);
      g.pass();
      fund(g, q, wall);
      for (const target of [spell, ids[1]])
        reject(g, q, { type: "play", card: g.id(q, wall, "hand"), targets: [[target]] });
      expect(
        [...suggestedActions(g.state, q)].filter(
          (a) => a.type === "play" && a.card === g.id(q, wall, "hand"),
        ),
      ).toEqual([]);
      fund(g, q, counter);
      g.act(q, { type: "play", card: g.id(q, counter, "hand"), targets: [[ids[1]]] });
      settle(g);
      expect(victims.map((id) => g.state.cards[id].damage)).toEqual([3, 0]);
      expect(g.state.cards[spell].zone).toBe("trash");
    });
    it(`${p}'s countered original spell never creates reflexive children`, () => {
      const { g, q, victims } = setup(p);
      fund(g, p, example);
      const spell = g.id(p, example, "hand");
      g.act(p, { type: "play", card: spell });
      g.pass();
      fund(g, q, wall);
      g.act(q, { type: "play", card: g.id(q, wall, "hand"), targets: [[spell]] });
      settle(g);
      expect(g.state.chain).toEqual([]);
      expect(g.state.triggers).toEqual([]);
      expect(g.state.prompt).toBeUndefined();
      expect(victims.map((id) => g.state.cards[id].damage)).toEqual([0, 0]);
      expect(g.state.players[p].played).toBe(0);
    });
    it(`${p}'s reflexive spell damage is prevented as effect damage and produces no Phoenix trigger`, () => {
      const { g, q, victims } = setup(p, { small: true, phoenix: true }),
        spell = cast(g, p);
      choose(g, p, [victims[0], victims[0]]);
      g.pass();
      fund(g, q, spirit);
      g.act(q, { type: "play", card: g.id(q, spirit, "hand") });
      settle(g);
      expect(g.state.cards[victims[0]]).toMatchObject({ zone: "board", damage: 0 });
      expect(g.state.events.filter((e) => e.type === "killed")).toEqual([]);
      expect(g.state.prompt).toBeUndefined();
      expect(g.state.cards[spell].zone).toBe("trash");
    });
    it(`${p}'s borrowed spell credits its caster and reflexive ability, then lets only that caster replay Phoenix`, () => {
      const { g, q, victims } = setup(p, { small: true, phoenix: true }),
        spell = g.state.players[q].deck[0];
      fund(g, p, blind);
      g.act(p, { type: "play", card: g.id(p, blind, "hand") });
      settle(g);
      g.act(p, { type: "play", card: spell });
      settle(g);
      const ids = choose(g, p, [victims[0], victims[0]]);
      settle(g);
      expect(g.state.cards[spell]).toMatchObject({ owner: q, controller: q, zone: "trash" });
      expect(
        g.state.events.find((e) => e.type === "killed" && e.card === victims[0]),
      ).toMatchObject({ actor: p, source: spell, spell: true, ability: ids[0] });
      expect(g.state.prompt).toMatchObject({ type: "targets", player: p });
      g.energy(p, 1);
      g.power(p, runes[0]);
      g.act(p, { type: "chooseTargets", targets: [] });
      settle(g);
      expect(g.state.prompt).toMatchObject({ type: "finalizePlay", player: p });
      g.act(p, { type: "play", card: g.id(p, phoenix, "chain") });
      expect(g.state.cards[g.id(p, phoenix, "board")]).toMatchObject({
        controller: p,
        owner: p,
        ready: false,
      });
      expect(g.state.cards[g.id(q, phoenix, "trash")].zone).toBe("trash");
    });
    it(`${p}'s serialized child finalization retains ability identity, targets and stored spell bonus`, () => {
      const { g, victims } = setup(p, { tome: true });
      g.act(p, { type: "activate", card: g.id(p, tome, "board"), ability: 0 });
      settle(g);
      cast(g, p);
      g.act(p, { type: "chooseTargets", targets: [[victims[0]]] });
      const action = { type: "chooseTargets" as const, targets: [[victims[1]]] },
        json = applyAction(JSON.parse(JSON.stringify(g.state)), p, action);
      g.act(p, action);
      expect(json.ok && json.state).toEqual(g.state);
      expect(g.state.chain.every((item) => item.isAbility && item.bonusDamage === 1)).toBe(true);
      settle(g);
      expect(victims.map((id) => g.state.cards[id].damage)).toEqual([4, 4]);
    });
    it(`${p}'s native Iron Ballista records its activated ability without granting spell-kill attribution`, () => {
      const { g, victims } = setup(p, { small: true, ballista: true, phoenix: true }),
        source = g.id(p, "ogn-017-298", "board");
      g.act(p, { type: "activate", card: source, ability: 0, targets: [[victims[0]]] });
      const ability = g.state.chain[0].id;
      settle(g);
      expect(
        g.state.events.find((e) => e.type === "killed" && e.card === victims[0]),
      ).toMatchObject({ actor: p, source, ability, spell: false });
      expect(g.state.prompt).toBeUndefined();
      expect(g.state.cards[g.id(p, phoenix, "trash")].zone).toBe("trash");
    });
  }
});
