import { describe, expect, it } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import { RiftboundTestEngine, applyAction, might } from "./index.ts";
import type { PlayerId } from "./index.ts";
const jax = "sfd-119-221",
  blade = "sfd-095-221",
  shot = "sfd-011-221";
const runes = ["ogn-007-298", "ogn-126-298"];
function settle(g: RiftboundTestEngine) {
  for (let n = 0; n < 100 && g.state.chain.length && !g.state.prompt; n++) g.pass();
}
function setup(p: PlayerId) {
  const g = new RiftboundTestEngine(
    {
      [p]: {
        hand: [shot],
        board: [
          ...runes.flatMap((cardId) => Array.from({ length: 12 }, () => ({ cardId }))),
          { cardId: jax },
          { cardId: jax, location: "battlefield:0" },
          { cardId: blade, ready: false },
        ],
      },
    },
    ["ogn-278-298", "ogn-278-298"],
  );
  if (p === "p2") g.act("p1", { type: "endTurn" });
  const [first, second] = g.ids(p, jax, "board"),
    gear = g.id(p, blade, "board");
  const equip = (unit: string) => {
    g.power(p, runes[1]);
    g.act(p, { type: "activate", card: gear, ability: 0, targets: [[unit]] });
    settle(g);
  };
  const decline = () => {
    expect(g.state.prompt).toMatchObject({ type: "targets", player: p });
    g.act(p, { type: "chooseTargets", targets: [], payCost: false });
    settle(g);
  };
  const cast = (unit: string) => {
    g.energy(p, getGameplayCard(shot).cost.energy);
    g.act(p, { type: "play", card: g.id(p, shot, "hand"), targets: [[unit], [gear]] });
    settle(g);
    expect(g.state.prompt).toMatchObject({ type: "choice", player: p });
  };
  equip(first);
  decline();
  return { g, first, second, gear, equip, decline, cast };
}
const links = (g: RiftboundTestEngine) =>
  g.state.events.filter((e) => e.type === "attached" || e.type === "detached");
describe("Core 435.1.f/g/i: attaching again", () => {
  for (const p of ["p1", "p2"] as const) {
    it(`${p}'s attached Equipment cannot use its inactive printed Equip ability`, () => {
      const { g, first, gear } = setup(p);
      g.power(p, runes[1]);
      const before = g.state;
      const result = g.attempt(p, { type: "activate", card: gear, ability: 0, targets: [[first]] });
      expect(result.ok).toBe(false);
      if (!result.ok) expect(result.error).toContain("Ability is unavailable");
      expect(result.state).toEqual(before);
      expect(g.state).toEqual(before);
      expect(might(g.state, g.state.cards[first])).toBe(5);
    });
    it(`${p}'s Angle Shot to the same host keeps its independent draw and creates no attachment events`, () => {
      const { g, first, gear, cast } = setup(p),
        link = g.state.cards[gear].attachedTo,
        events = links(g);
      cast(first);
      const before = g.state.players[p].hand.length;
      g.act(p, { type: "chooseOption", option: 0 });
      settle(g);
      expect(g.state.cards[gear].attachedTo).toEqual(link);
      expect(links(g)).toEqual(events);
      expect(g.state.players[p].hand).toHaveLength(before + 1);
      expect(g.state.prompt).toBeUndefined();
    });
    it(`${p}'s attachment to a new host detaches once, transfers Might and location, and triggers only the new Jax`, () => {
      const { g, first, second, gear, cast, decline } = setup(p),
        from = g.state.cards[gear].location;
      const before = links(g).length,
        moves = g.state.events.filter((e) => e.type === "moved" && e.card === gear);
      const ready = g.state.cards[gear].ready;
      cast(second);
      const action = { type: "chooseOption" as const, option: 0 };
      const restored = applyAction(JSON.parse(JSON.stringify(g.state)), p, action);
      g.act(p, action);
      expect(restored.ok).toBe(true);
      expect(restored.state).toEqual(g.state);
      settle(g);
      expect(g.state.cards[gear].attachedTo?.id).toBe(second);
      expect(g.state.cards[gear]).toMatchObject({ location: "battlefield:0", ready });
      expect(links(g).slice(before)).toEqual([
        expect.objectContaining({ type: "detached", card: gear, source: first, location: from }),
        expect.objectContaining({
          type: "attached",
          card: gear,
          source: second,
          player: p,
          location: "battlefield:0",
        }),
      ]);
      expect(g.state.events.filter((e) => e.type === "moved" && e.card === gear)).toEqual(moves);
      expect(might(g.state, g.state.cards[first])).toBe(3);
      expect(might(g.state, g.state.cards[second])).toBe(5);
      expect(g.state.prompt).toMatchObject({
        type: "targets",
        trigger: { source: { id: second } },
      });
      decline();
      expect(g.state.chain).toHaveLength(0);
    });
  }
});
