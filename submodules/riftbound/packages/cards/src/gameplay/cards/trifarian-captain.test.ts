import { describe, expect, it } from "vitest";
import { RiftboundTestEngine, applyAction } from "../../../../engine/src/index.ts";
import {
  captain,
  illuminators,
  unit,
  resources,
  settle,
} from "../testing/radiance-captain-armorer-illuminators.ts";

describe("Trifarian Captain", () => {
  it.each(["unit", "gear", "decline"] as const)(
    "privately inspects four, revealing/drawing only its valid selection: %s",
    (choice) => {
      const valid = choice === "gear" ? "rad-123-167" : illuminators,
        g = new RiftboundTestEngine({
          p1: {
            hand: [captain],
            deck: [valid, "rad-128-167", "ogn-150-298", "rad-121-167", unit],
            board: resources(),
          },
        }),
        top = g.state.players.p1.deck.slice(0, 4),
        fifth = g.state.players.p1.deck[4];
      g.energy("p1", 2);
      g.playerOne.play(g.id("p1", captain, "hand"));
      settle(g);
      expect(g.state.prompt).toMatchObject({ type: "inspectDeck", cards: top });
      for (const card of [...top.slice(1), fifth])
        g.playerOne.expectFailure({ type: "chooseCards", cards: [card] });
      const action = { type: "chooseCards" as const, cards: choice === "decline" ? [] : [top[0]] };
      expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p1", action).ok).toBe(true);
      g.act("p1", action);
      settle(g);
      expect(g.state.players.p1.hand).toEqual(action.cards);
      expect(g.state.players.p1.deck[0]).toBe(fifth);
      for (const id of top)
        expect(g.state.events.some((e) => e.type === "revealed" && e.card === id)).toBe(
          choice !== "decline" && id === top[0],
        );
    },
  );
});
