import { describe, expect, it } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import {
  RiftboundTestEngine,
  applyAction,
  might,
  suggestedActions,
} from "../../../../engine/src/index.ts";
const heimer = "rad-132-167",
  display = "rad-127-167",
  burst = "ogn-094-298",
  unit = "ogn-219-298",
  mech = "token:mech",
  recruit = "ogn-271-298",
  order = "ogn-214-298";
const runes = ["ogn-007-298", "ogn-042-298", "ogn-089-298", "ogn-126-298", "ogn-166-298", order];
const resources = () => runes.flatMap((cardId) => Array.from({ length: 8 }, () => ({ cardId })));

function cast(g: RiftboundTestEngine, cardId: string) {
  const cost = getGameplayCard(cardId).cost;
  g.playerOne.energy(cost.energy);
  if (cost.power)
    g.playerOne.power(
      cost.domains[0]
        ? runes.find((id) => getGameplayCard(id).domains[0] === cost.domains[0])!
        : order,
      cost.power,
    );
  g.playerOne.play(g.id("p1", cardId, "hand"));
  g.settle();
}
function choose(g: RiftboundTestEngine, source?: string) {
  expect(g.state.prompt).toMatchObject({
    type: "cards",
    reason: "tokenReplacement",
    player: "p1",
    min: 0,
    max: 1,
  });
  const action = { type: "chooseCards" as const, cards: source ? [source] : [] };
  expect([...suggestedActions(g.state, "p1")]).toContainEqual(action);
  expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p1", action).ok).toBe(true);
  g.act("p1", action);
  g.settle();
}
describe("Heimerdinger, Academy Instructor", () => {
  it("independently replaces or keeps each token without duplicating the interrupted spell", () => {
    const g = new RiftboundTestEngine(
        {
          p1: {
            hand: [display],
            board: [...resources(), { cardId: heimer, location: "battlefield:0" }],
          },
        },
        ["ogn-278-298", "ogn-278-298"],
      ),
      source = g.id("p1", heimer, "board");
    cast(g, display);
    choose(g, source);
    choose(g);
    expect(g.ids("p1", mech, "board")).toHaveLength(1);
    expect(g.ids("p1", recruit, "board")).toHaveLength(1);
    for (const id of [...g.ids("p1", mech, "board"), ...g.ids("p1", recruit, "board")])
      expect(g.card(id)).toMatchObject({ location: "p1:base", ready: false });
    expect(g.might(g.id("p1", mech, "board"))).toBe(3);
    expect(g.playerOne.state.energy).toBe(0);
    expect(g.playerOne.state.played).toBe(1);
    expect(g.state.suspendedAction).toBeUndefined();
  });
  it.each(["p1:base", "battlefield:0"] as const)(
    "preserves chosen locations and ready entry: %s",
    (location) => {
      const g = new RiftboundTestEngine(
        {
          p1: {
            hand: [burst],
            board: [...resources(), { cardId: heimer, location: "battlefield:0" }],
          },
        },
        ["ogn-278-298", "ogn-278-298"],
      );
      cast(g, burst);
      expect(g.state.prompt?.type).toBe("token");
      g.playerOne.chooseLocation(location);
      choose(g, g.id("p1", heimer, "board"));
      expect(g.card(g.id("p1", mech, "board"))).toMatchObject({ location, ready: true });
    },
  );
  it.each(["base", "opponent"] as const)(
    "does not replace tokens without a friendly active battlefield source: %s",
    (kind) => {
      const g = new RiftboundTestEngine(
        {
          p1: {
            hand: [display],
            board: [...resources(), ...(kind === "base" ? [{ cardId: heimer }] : [])],
          },
          p2: { board: kind === "opponent" ? [{ cardId: heimer, location: "battlefield:1" }] : [] },
        },
        ["ogn-278-298", "ogn-278-298"],
      );
      cast(g, display);
      expect(g.state.prompt).toBeUndefined();
      expect(g.ids("p1", recruit, "board")).toHaveLength(2);
      expect(g.ids("p1", mech, "board")).toHaveLength(0);
    },
  );
  it("does not replace Gold gear or offer a no-change Mech replacement", () => {
    const g = new RiftboundTestEngine(
      {
        p1: {
          hand: ["rad-100-167", "rad-049-167"],
          board: [...resources(), { cardId: heimer, location: "battlefield:0" }],
        },
      },
      ["ogn-278-298", "ogn-278-298"],
    );
    cast(g, "rad-100-167");
    expect(g.ids("p1", "unl-t05", "board")).toHaveLength(1);
    expect(g.state.prompt).toBeUndefined();
    cast(g, "rad-049-167");
    expect(g.ids("p1", mech, "board")).toHaveLength(1);
    expect(g.state.prompt).toBeUndefined();
  });
  it("uses the replacement definition before optional Accelerate finalization", () => {
    const g = new RiftboundTestEngine(
      {
        p1: {
          hand: [display],
          board: [
            ...resources(),
            { cardId: heimer, location: "battlefield:0" },
            { cardId: "sfd-029-221" },
          ],
        },
      },
      ["ogn-278-298", "ogn-278-298"],
    );
    cast(g, display);
    choose(g, g.id("p1", heimer, "board"));
    choose(g);
    const prompt = g.state.prompt;
    if (prompt?.type !== "finalizePlay") throw new Error("Expected pending token");
    const first = prompt.pending.card;
    expect(g.card(first).cardId).toBe(mech);
    g.playerOne.expectFailure({ type: "play", card: first, accelerate: true });
    g.playerOne.energy(1);
    g.playerOne.power(order, 1);
    g.playerOne.play(first, { location: "p1:base", accelerate: true });
    g.settle();
    expect(g.card(first)).toMatchObject({ cardId: mech, zone: "board", ready: true });
    const next = g.state.prompt;
    if (next?.type !== "finalizePlay") throw new Error("Expected second token");
    g.playerOne.play(next.pending.card);
    g.settle();
    expect(g.ids("p1", mech, "board")).toHaveLength(1);
    expect(g.ids("p1", recruit, "board")).toHaveLength(1);
  });
  it("keeps the Hidden spell's original battlefield", () => {
    const g = new RiftboundTestEngine(
      {
        p1: {
          hand: [burst],
          board: [...resources(), { cardId: heimer, location: "battlefield:0" }],
        },
      },
      ["ogn-278-298", "ogn-278-298"],
    );
    const card = g.id("p1", burst, "hand");
    g.playerOne.power(order, 1);
    g.playerOne.hide(card, "battlefield:0");
    g.playerOne.endTurn();
    g.playerTwo.endTurn();
    g.settle();
    g.playerOne.play(card);
    g.settle();
    choose(g, g.id("p1", heimer, "board"));
    expect(g.card(g.id("p1", mech, "board"))).toMatchObject({
      location: "battlefield:0",
      ready: true,
    });
  });
  it("does not apply after Heimerdinger returns to hand in response", () => {
    const g = new RiftboundTestEngine(
      {
        p1: {
          hand: [display, "ogn-104-298"],
          board: [...resources(), { cardId: heimer, location: "battlefield:0" }],
        },
      },
      ["ogn-278-298", "ogn-278-298"],
    );
    const source = g.id("p1", heimer, "board");
    g.playerOne.energy(6);
    g.playerOne.play(g.id("p1", display, "hand"));
    if (g.state.priority !== "p1") g.pass();
    g.playerOne.play(g.id("p1", "ogn-104-298", "hand"), { targets: [[source]] });
    g.settle();
    expect(g.state.prompt).toBeUndefined();
    expect(g.ids("p1", recruit, "board")).toHaveLength(2);
    expect(g.ids("p1", mech, "board")).toHaveLength(0);
  });
  it("offers multiple friendly sources once per token without recursive replacement", () => {
    const g = new RiftboundTestEngine(
      {
        p1: {
          hand: [display],
          board: [
            ...resources(),
            { cardId: heimer, location: "battlefield:0" },
            { cardId: heimer, location: "battlefield:0" },
          ],
        },
      },
      ["ogn-278-298", "ogn-278-298"],
    );
    const sources = g.ids("p1", heimer, "board");
    cast(g, display);
    expect(g.state.prompt).toMatchObject({ options: sources });
    choose(g, sources[1]);
    choose(g, sources[0]);
    expect(g.ids("p1", mech, "board")).toHaveLength(2);
    expect(g.state.prompt).toBeUndefined();
    expect(g.state.events.filter((e) => e.type === "tokenReplaced")).toHaveLength(2);
  });
});
