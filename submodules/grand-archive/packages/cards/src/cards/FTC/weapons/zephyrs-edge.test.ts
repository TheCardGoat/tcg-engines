import { entryConditionResponse } from "../../../testing/entry-condition-response.ts";
import { advanceToMain, passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { trainingSword } from "../../AMB/weapons/training-sword.ts";
import { zephyrsEdge } from "./zephyrs-edge.ts";
import { it, expect } from "vitest";

/** @covers i6eifnz0fg-a1 */
for (const phase of ["own", "opposing", "main", "other class"])
  it(`checks the controller as well as the phase for its entry power, ${phase}`, () => {
    const deploy = entryConditionResponse("put-weapon", {
      kind: "move",
      subject: { kind: "each", collection: { zones: ["material-deck"], player: "controller" } },
      from: "material-deck",
      destination: { zone: "field" },
    });
    const { p, q, game, object, stat } = cardScenario(zephyrsEdge, {
      firstPlayer: phase === "opposing" ? "playerTwo" : "playerOne",
      matching: phase !== "other class",
      phase: phase === "main" || phase === "other class" ? "main" : "materialize",
      zones: { "material-deck": [zephyrsEdge], hand: [deploy], "main-deck": copies(3) },
      opponent: { "material-deck": [trainingSword], "main-deck": copies(4) },
    });
    const weapon = p.card(zephyrsEdge);
    if (phase === "own") p.materialize(weapon);
    else {
      if (phase === "opposing") {
        q.materialize(trainingSword);
        q.pass();
      }
      p.activate(deploy);
    }
    passEffectsStack(game);
    expect(object(weapon).zone).toBe("field");
    expect(stat(weapon, "power")).toBe(phase === "opposing" || phase === "main" ? 2 : 1);
    advanceToMain(game, phase === "opposing" ? p.id : q.id);
    expect(stat(weapon, "power")).toBe(1);
  });
