import { answerDecision, passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { incendiaryShot } from "../../P24/items/incendiary-shot.ts";
import { seekersRifle } from "../../ALC/weapons/seekers-rifle.ts";
import { describe, it, expect } from "vitest";
import { loadedThoughts } from "./loaded-thoughts.ts";
import { proveGunMustBeLoaded } from "../../../testing/gun-loaded.ts";

/** @covers hh88rx6p3p-a1 */
describe("Loaded Thoughts — Gun", () => {
  proveGunMustBeLoaded(loadedThoughts);
});

/** @covers hh88rx6p3p-a2 */
for (const matching of [true, false])
  for (const mode of ["other", "accept", "decline"])
    it(`offers to mill one only when this Gun becomes loaded with a matching champion, match=${matching}, ${mode}`, () => {
      const { p, game, object } = cardScenario(loadedThoughts, {
        matching,
        zones: { field: [loadedThoughts, seekersRifle, incendiaryShot], "main-deck": copies(3) },
      });
      const gun = p.card(mode === "other" ? seekersRifle : loadedThoughts),
        bullet = p.card(incendiaryShot),
        deck = p.zone("main-deck");
      p.activateAbility(bullet, "3qu7d6sopo-a1", { targets: { "target-weapon": [gun.objectId] } });
      passEffectsStack(game);
      expect(object(bullet).hostId).toBe(gun.objectId);
      expect(p.zone("main-deck")).toEqual(deck);
      if (matching && mode !== "other") {
        answerDecision(game, "resolve-optional-effect", mode === "accept");
        passEffectsStack(game);
      }
      expect(game.state.decision).toBeNull();
      expect(p.zone("main-deck")).toEqual(deck.slice(matching && mode === "accept" ? 1 : 0));
      expect(object(deck[0]!).zone).toBe(matching && mode === "accept" ? "graveyard" : "main-deck");
    });
