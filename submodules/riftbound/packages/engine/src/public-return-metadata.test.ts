import { expect, it } from "vitest";
import { RiftboundTestEngine } from "./index";
import { returnCards } from "./runtime";
it.each(["champion", "legend"] as const)(
  "marks a return from public %s as public departure",
  (zone) => {
    const game = new RiftboundTestEngine({ p1: { [zone]: "ogn-219-298" } });
    const state = game.state;
    const card = Object.values(state.cards).find((card) => card.zone === zone)!;
    expect(card).toBeDefined();
    returnCards(state, [card]);
    expect(
      state.events.find((event) => event.type === "returned" && event.card === card.id)
        ?.publicDeparture,
    ).toBe(true);
  },
);
