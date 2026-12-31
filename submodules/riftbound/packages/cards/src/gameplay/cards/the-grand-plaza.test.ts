import { describe, expect, it } from "vitest";
import { RiftboundTestEngine } from "../../../../engine/src/index.ts";
import { hold } from "../testing/field-trigger.ts";
describe("The Grand Plaza", () => {
  it.each([6, 7])("wins on hold only with seven local units: %i", (count) => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          board: Array.from({ length: count }, () => ({
            cardId: "ogn-219-298",
            location: "battlefield:0" as const,
          })),
        },
      },
      ["ogn-293-298", "ogn-278-298"],
    );
    hold(game);
    expect(game.state.winner).toBe(count === 7 ? "p1" : undefined);
  });
});
