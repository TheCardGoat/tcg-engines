import { grandArchiveObjectActiveKeywords } from "@tcg/grand-archive-engine/testing";
import { blueSlime } from "../../DOA/allies/blue-slime.ts";
import { advanceToPhase, passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { nascentBlast } from "../../P24/actions/nascent-blast.ts";
import { describe, it, expect } from "vitest";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { potionOfHealing } from "../../ALC/items/potion-of-healing.ts";
import { proveIntrinsicLink } from "../../../testing/intrinsic-link.ts";
import { avatarOfGaia } from "./avatar-of-gaia.ts";

/** @covers fqsuo6gb0o-a1 */
describe("Avatar of Gaia — Link", () => {
  proveIntrinsicLink({
    card: avatarOfGaia,
    host: woodlandSquirrels,
    invalidHost: potionOfHealing,
  });
});

/** @covers fqsuo6gb0o-a2 */
for (const matching of [true, false])
  it(`preserves the destroyed linked ally only with class, matching=${matching}`, () => {
    const { p, game, object, pay } = cardScenario(avatarOfGaia, {
      matching,
      reserve: 4,
      zones: { field: [giantTortoise], hand: [avatarOfGaia, nascentBlast], "main-deck": copies(6) },
      opponent: { "main-deck": copies(6) },
    });
    const host = p.card(giantTortoise),
      ally = p.card(avatarOfGaia);
    p.activate(ally, {
      reservePayment: pay(1),
      targets: { "intrinsic-link-target": [host.objectId] },
    });
    passEffectsStack(game);
    expect(object(ally).hostId).toBe(host.objectId);
    p.activate(nascentBlast, { reservePayment: pay(3), targets: { "target-1": [ally.objectId] } });
    passEffectsStack(game);
    expect(object(host).zone).toBe("field");
    expect(object(ally).zone).toBe(matching ? "material-deck" : "graveyard");
    expect(object(ally).states.has("preserved")).toBe(matching);
    if (matching) expect(object(ally).facing).toBe("face-up");
    advanceToPhase(game, p.id, "materialize", game.state.turn.number);
    const take = () => p.execute({ move: "return-preserved-card", cardId: ally.objectId });
    if (matching) {
      take();
      expect(object(ally).zone).toBe("hand");
      expect(object(ally).states.has("preserved")).toBe(false);
    }
    expect(take).toThrow();
  });

/** @covers fqsuo6gb0o-a3 */
it("lets the chosen ally attack below its Pride threshold and grants it Taunt", () => {
  const { game, p, q, pay, object } = cardScenario(avatarOfGaia, {
    reserve: 1,
    zones: { hand: [avatarOfGaia], field: [blueSlime, blueSlime] },
  });
  const [host, other] = p.cards(blueSlime),
    foe = q.zone("field")[0]!;
  const keywords = (c: typeof foe) =>
    grandArchiveObjectActiveKeywords(game.program, game.state, object(c)).map((k) => k.name);
  expect(() => p.declareAttack(host!, foe)).toThrow();
  p.activate(avatarOfGaia, {
    reservePayment: pay(1),
    targets: { "intrinsic-link-target": [host!.objectId] },
  });
  passEffectsStack(game);
  expect(keywords(host!)).toContain("taunt");
  expect(keywords(host!)).not.toContain("pride");
  expect(keywords(other!)).toContain("pride");
  expect(keywords(other!)).not.toContain("taunt");
  expect(() => p.declareAttack(other!, foe)).toThrow();
  p.declareAttack(host!, foe);
  game.resolveCombatWithoutRetaliation();
  expect(object(foe).damage).toBeGreaterThan(0);
});
