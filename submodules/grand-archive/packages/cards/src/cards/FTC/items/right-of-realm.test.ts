import { resolveEntryTop } from "../../../testing/imbued-entry.ts";
import { answerDecision, advanceToPhase, passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { trainingSword } from "../../AMB/weapons/training-sword.ts";
import { varuckSmolderingSpire } from "../../DOA/domains/varuck-smoldering-spire.ts";
import { rightOfRealm } from "./right-of-realm.ts";
import { it, expect } from "vitest";

/** @covers ptrz1bqry4-a1 */
for (const accept of [true, false])
  it(`removes upkeep as the chosen domain enters, sacrifice=${accept}`, () => {
    const { game, p, object, pay } = cardScenario(rightOfRealm, {
      reserve: 3,
      zones: {
        field: [rightOfRealm],
        hand: [varuckSmolderingSpire],
        "material-deck": [trainingSword],
        "main-deck": copies(6),
      },
      opponent: { "main-deck": copies(5) },
    });
    const source = p.card(rightOfRealm),
      domain = p.card(varuckSmolderingSpire);
    p.activate(domain, { reservePayment: pay(3) });
    passEffectsStack(game);
    answerDecision(game, "resolve-optional-effect", accept);
    expect(object(source).zone).toBe(accept ? "graveyard" : "field");
    resolveEntryTop(game);
    expect(object(domain).zone).toBe("field");
    expect(game.state.stack).toHaveLength(0);
    advanceToPhase(game, p.id, "materialize");
    p.materialize(trainingSword);
    passEffectsStack(game);
    expect(object(domain).zone).toBe(accept ? "field" : "graveyard");
  });
