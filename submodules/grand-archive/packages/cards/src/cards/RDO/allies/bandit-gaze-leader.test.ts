import { passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario } from "../../../testing/card-scenario.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { portlyRaccoon } from "./portly-raccoon.ts";
import { describe, it, expect } from "vitest";
import { banditGazeLeader } from "./bandit-gaze-leader.ts";
import { proveEntryRaccoonScavenge } from "../../../testing/entry-raccoon-scavenge.ts";

/** @covers Yuj8xCUejq-a1 */
describe("Bandit — Raccoon scavenge", () => proveEntryRaccoonScavenge(banditGazeLeader, false));

/** @covers Yuj8xCUejq-a2 */
for (const self of [true, false])
  for (const opponent of [true, false])
    it(`grants graveyard removal to the leader and other Raccoons, self=${self}, opponent=${opponent}`, () => {
      const { game, p, q, object } = cardScenario(banditGazeLeader, {
        zones: {
          field: [banditGazeLeader, portlyRaccoon, woodlandSquirrels],
          graveyard: [giantTortoise],
        },
        opponent: { field: [portlyRaccoon], graveyard: [giantTortoise] },
      });
      const leader = p.card(banditGazeLeader),
        recipient = p.card(portlyRaccoon),
        source = self ? leader : recipient,
        target = (opponent ? q : p).card(giantTortoise);
      const id = "granted-qxrgpa-a1",
        targets = { "target-card": [target.objectId] },
        before = game.state;
      expect(() => p.activateAbility(p.card(woodlandSquirrels), id, { targets })).toThrow();
      expect(() =>
        p.activateAbility(source, id, {
          targets: { "target-card": [q.card(portlyRaccoon).objectId] },
        }),
      ).toThrow();
      expect(game.state).toEqual(before);
      p.activateAbility(source, id, { targets });
      expect(object(source).states.has("rested")).toBe(true);
      expect(object(self ? recipient : leader).states.has("rested")).toBe(false);
      passEffectsStack(game);
      expect(object(target).zone).toBe("banishment");
      expect(object((opponent ? p : q).card(giantTortoise)).zone).toBe("graveyard");
      expect(() =>
        p.activateAbility(source, id, {
          targets: { "target-card": [(opponent ? p : q).card(giantTortoise).objectId] },
        }),
      ).toThrow();
    });
