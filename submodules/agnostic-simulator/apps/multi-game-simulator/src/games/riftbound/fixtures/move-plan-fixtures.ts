import { RiftboundTestEngine, runeBoard, type GameState } from "@tcg/riftbound-engine";

export const movePlanFixtures = [
  { value: "formation", label: "Plan · two movers into empty fields" },
  { value: "single", label: "Fast path · last mover commits on drop" },
  { value: "controlled", label: "Fast path · field already yours" },
  { value: "combat", label: "Plan · pauses on a combat showdown" },
] as const;

/**
 * Real main-phase states reached through public actions only. Every scene has
 * ready units at the base so unit moves are the advertised board actions.
 * The engine instance is returned so harnesses can drive follow-up actions.
 */
export function createMovePlanGame(scene: string): RiftboundTestEngine {
  const game = new RiftboundTestEngine(
    {
      p1: {
        board: [
          ...runeBoard(3, ["mind", "calm", "order"]),
          { cardId: "ogn-219-298" },
          ...(scene === "single" ? [] : [{ cardId: "ogn-087-298" }]),
        ],
      },
      p2: {
        board: [
          ...runeBoard(3, ["mind", "calm", "order"]),
          ...(scene === "combat"
            ? [{ cardId: "ogn-136-298", location: "battlefield:0" as const }]
            : []),
        ],
      },
    },
    ["ogn-294-298", "ogn-297-298"],
  );
  if (scene === "controlled") {
    // Claim the first battlefield through its unavoidable control showdown so
    // moving a second unit there afterwards contests nothing.
    game.playerOne.move([game.id("p1", "ogn-219-298")], "battlefield:0");
    game.playerOne.pass();
    game.playerTwo.pass();
    if (game.state.battlefields[0]?.controller !== "p1")
      throw new Error("Expected p1 to control battlefield:0");
  }
  return game;
}

export function createMovePlanFixture(scene: string): GameState {
  return createMovePlanGame(scene).state;
}
