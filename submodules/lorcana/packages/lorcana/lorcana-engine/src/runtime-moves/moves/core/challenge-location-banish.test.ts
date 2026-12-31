import { describe, expect, it } from "bun:test";
import {
  LorcanaMultiplayerTestEngine,
  PLAYER_ONE,
  PLAYER_TWO,
  createMockCharacter,
  createMockLocation,
} from "../../../testing";

// CR 4.6.6.2–4.6.6.3, 6.2.1–6.2.3: simultaneous banishment does
// not erase where a character was when it banished its combat opponent.
const location = createMockLocation({
  id: "challenge-banish-location",
  name: "Challenge Banish Location",
  cost: 2,
  abilities: [
    {
      id: "challenge-banish-location-trigger",
      name: "Location reward",
      text: "Whenever a character banishes another character in a challenge while here, gain 2 lore.",
      type: "triggered",
      trigger: { event: "banish-in-challenge", on: "CHARACTERS_HERE", timing: "whenever" },
      effect: { type: "gain-lore", amount: 2 },
    },
  ],
});
const elsewhere = createMockLocation({ id: "challenge-elsewhere", name: "Elsewhere", cost: 2 });

describe("banish-in-challenge location snapshots", () => {
  for (const role of ["attacker", "defender"] as const) {
    for (const mutual of [false, true]) {
      for (const here of [false, true]) {
        it(`${role} ${mutual ? "also banished" : "survives"}, ${here ? "at trigger location" : "elsewhere"}`, () => {
          const banisher = createMockCharacter({
            id: "location-banisher",
            name: "Location Banisher",
            cost: 3,
            strength: 4,
            willpower: mutual ? 3 : 5,
          });
          const victim = createMockCharacter({
            id: "location-victim",
            name: "Location Victim",
            cost: 3,
            strength: 3,
            willpower: 3,
          });
          const banisherEntry = {
            card: banisher,
            isDrying: false,
            exerted: role === "defender",
            atLocation: here ? location : elsewhere,
          };
          const ownerState = { play: [location, elsewhere, banisherEntry], deck: 5 };
          const otherState = {
            play: [{ card: victim, isDrying: false, exerted: role === "attacker" }],
            deck: 5,
          };
          const game = LorcanaMultiplayerTestEngine.createWithFixture(
            role === "attacker" ? ownerState : otherState,
            role === "attacker" ? otherState : ownerState,
          );
          try {
            expect(
              game
                .asPlayerOne()
                .challenge(
                  role === "attacker" ? banisher : victim,
                  role === "attacker" ? victim : banisher,
                ),
            ).toBeSuccessfulCommand();
            expect(game.asServer().getCardZone(victim)).toBe("discard");
            expect(game.asServer().getCardZone(banisher)).toBe(mutual ? "discard" : "play");
            if (role === "defender" && here) {
              expect(game.asPlayerTwo().resolvePendingByCard(location)).toBeSuccessfulCommand();
            }
            expect(game.getLore(role === "attacker" ? PLAYER_ONE : PLAYER_TWO)).toBe(here ? 2 : 0);
          } finally {
            game.dispose();
          }
        });
      }
    }
  }
});
