import { advanceToMain, passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { hiddenEnclave } from "../../MRC/domains/hidden-enclave.ts";
import { madTeaParty } from "../../SP4/domains/mad-tea-party.ts";
import { edgeOfTomorrow } from "./edge-of-tomorrow.ts";
import { it, expect } from "vitest";

/** @covers E0FPuC9bXq-a1 */
for (const caseName of ["match", "miss", "other", "later"])
  it(`tracks the scavenged Domain by name for this turn only, ${caseName}`, () => {
    const hit = caseName !== "miss";
    const { p, game, object, pay } = cardScenario(edgeOfTomorrow, {
      reserve: 6,
      zones: {
        hand: [edgeOfTomorrow, madTeaParty, hiddenEnclave],
        "main-deck": [...copies(hit ? 7 : 8), madTeaParty, ...copies(5)],
      },
      opponent: { "main-deck": copies(6) },
    });
    const domain = p.card(madTeaParty, { zone: "hand" }),
      found = p.zone("main-deck")[hit ? 7 : 8]!;
    p.activate(edgeOfTomorrow, { reservePayment: pay(2) });
    passEffectsStack(game);
    expect(object(found).zone).toBe(hit ? "hand" : "main-deck");
    if (caseName === "later") advanceToMain(game, p.id, game.state.turn.number);
    const top = p.zone("main-deck")[0]!;
    if (caseName === "other") p.activate(hiddenEnclave, { reservePayment: pay(2) });
    else p.activate(domain, { reservePayment: pay(3) });
    passEffectsStack(game);
    expect(object(top).zone).toBe(caseName === "match" ? "memory" : "main-deck");
  });
