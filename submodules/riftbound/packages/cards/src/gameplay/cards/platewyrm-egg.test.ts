import { describe, expect, it } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import {
  RiftboundTestEngine,
  applyAction,
  suggestedActions,
} from "../../../../engine/src/index.ts";
import type { PlayerFixture, PlayerId } from "../../../../engine/src/index.ts";
const egg = "ven-075-166",
  formula = "ven-062-166",
  rune = "ogn-126-298",
  calm = "ogn-042-298",
  chaos = "ogn-166-298",
  spell = "sfd-034-221",
  bargain = "sfd-136-221",
  unit = "ogn-219-298";
function setup(p1: PlayerFixture = {}, p2: PlayerFixture = {}) {
  const resources = () =>
    [rune, calm, chaos].flatMap((cardId) => Array.from({ length: 8 }, () => ({ cardId })));
  return new RiftboundTestEngine(
    {
      p1: {
        ...p1,
        board: [
          ...resources(),
          ...(p1.board ?? [{ cardId: egg }, { cardId: formula }, { cardId: unit }]),
        ],
      },
      p2: { ...p2, board: [...resources(), ...(p2.board ?? [])] },
    },
    ["ogn-278-298", "ogn-297-298"],
  );
}

function empower(g: RiftboundTestEngine) {
  g.playerOne.activate(g.id("p1", formula, "board"), 0, { targets: [[g.id("p1", egg, "board")]] });
  g.settle({ triggerOrder: "listed" });
}
function fund(g: RiftboundTestEngine, id: string, player: PlayerId) {
  const c = getGameplayCard(id);
  g.asPlayer(player).energy(c.cost.energy);
  if (c.cost.power)
    g.asPlayer(player).power(
      { body: rune, calm, chaos, fury: "ogn-007-298", mind: "ogn-089-298", order: "ogn-214-298" }[
        c.cost.domains[0]
      ],
      c.cost.power,
    );
}
describe("Platewyrm Egg", () => {
  it("enters exhausted and cannot immediately activate either ability", () => {
    const g = setup({ hand: [egg], board: [] });
    g.playerOne.energy(3);
    g.playerOne.play(g.id("p1", egg, "hand"));
    const id = g.id("p1", egg, "board");
    expect(g.card(id).ready).toBe(false);
    g.playerOne.energy(1);
    for (const ability of [0, 1])
      g.playerOne.expectFailure({ type: "activate", card: id, ability });
  });
  it("pays Energy and exhaustion to Empower through an ordinary chain", () => {
    const g = setup();
    g.playerOne.energy(1);
    const id = g.id("p1", egg, "board");
    g.playerOne.activate(id, 0);
    expect(g.card(id).empowered).toBeFalsy();
    expect(g.card(id).ready).toBe(false);
    expect(g.state.chain).toHaveLength(1);
    g.settle({ triggerOrder: "listed" });
    expect(g.card(id).empowered).toBe(true);
    expect(g.playerOne.state.energy).toBe(0);
    g.playerOne.expectFailure({ type: "activate", card: id, ability: 1 });
  });
  it.each([false, true])("immediately adds the correct amount, Empowered=%s", (active) => {
    const g = setup();
    if (active) empower(g);
    const action = { type: "activate" as const, card: g.id("p1", egg, "board"), ability: 1 },
      priority = g.state.priority;
    expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p1", action).ok).toBe(true);
    g.act("p1", action);
    expect(g.playerOne.state.energy).toBe(active ? 2 : 1);
    expect(g.state.chain).toHaveLength(0);
    expect(g.state.priority).toBe(priority);
    g.playerOne.expectFailure(action);
  });
  it.each([false, true])(
    "supplies a pending payment and resumes its parent, Empowered=%s",
    (active) => {
      const g = setup({ hand: [spell] }, { hand: [bargain] });
      if (active) empower(g);
      fund(g, spell, "p1");
      const original = g.id("p1", spell, "hand");
      g.playerOne.play(original, { targets: [[g.id("p1", unit, "board")]] });
      g.pass();
      fund(g, bargain, "p2");
      g.playerTwo.play(g.id("p2", bargain, "hand"), { targets: [[original]] });
      g.settle({ triggerOrder: "listed" });
      expect(g.state.prompt?.type).toBe("effectPayment");
      const parent = g.state.resolution!.item.id,
        action = { type: "activate" as const, card: g.id("p1", egg, "board"), ability: 1 };
      expect([...suggestedActions(g.state, "p1")]).toEqual(
        expect.arrayContaining([expect.objectContaining(action)]),
      );
      g.act("p1", action);
      expect(g.state.prompt?.type).toBe("effectPayment");
      expect(g.state.resolution!.item.id).toBe(parent);
      expect(g.playerOne.state.energy).toBe(active ? 2 : 1);
      if (!active) g.playerOne.energy(1);
      g.playerOne.payEffect(true);
      g.settle({ triggerOrder: "listed" });
      expect(g.card(original).zone).toBe("trash");
      expect(g.playerOne.state.played).toBe(1);
      expect(g.playerOne.state.energy).toBe(0);
    },
  );
});
