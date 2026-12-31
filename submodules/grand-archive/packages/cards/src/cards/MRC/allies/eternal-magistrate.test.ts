import { entryConditionResponse } from "../../../testing/entry-condition-response.ts";
import { playImbueEntry } from "../../../testing/imbued-entry.ts";
import { advanceToPhase, passEffectsStack } from "../../../testing/decisions.ts";
import { copies } from "../../../testing/card-scenario.ts";
import { protoKeyCrest } from "../../P25/items/proto-key-crest.ts";
import { trainingSword } from "../../AMB/weapons/training-sword.ts";
import { whirlwindThreads } from "../../HVN/actions/whirlwind-threads.ts";
import { describe, it, expect } from "vitest";
import { proveImbueKeyword } from "../../../testing/imbue-keyword.ts";
import { eternalMagistrate } from "./eternal-magistrate.ts";

/** @covers taug52u81v-a1 */
describe("Eternal Magistrate — Imbue keyword", () => {
  proveImbueKeyword({
    card: eternalMagistrate,
    cost: { kind: "reserve", amount: 2 },
    threshold: 2,
    requirement: "source-elements",
  });
});

/** @covers taug52u81v-a2 */
for (const imbue of [true, false])
  it(`protects only opposing material decks and permits a normal materialization, imbued=${imbue}`, () => {
    const banish = entryConditionResponse("banish-material", {
      kind: "banish-object",
      subject: {
        kind: "each",
        collection: { zones: ["material-deck"], filter: { kind: "type", oneOf: ["WEAPON"] } },
      },
    });
    const { p, q, game, object } = playImbueEntry(
      eternalMagistrate,
      whirlwindThreads,
      2,
      2,
      imbue,
      {
        zones: { hand: [banish], "material-deck": [trainingSword], "main-deck": copies(3) },
        opponent: { "material-deck": [trainingSword, protoKeyCrest], "main-deck": copies(3) },
      },
    );
    const own = p.card(trainingSword),
      other = q.card(trainingSword);
    p.activate(banish);
    passEffectsStack(game);
    expect(object(own).zone).toBe("banishment");
    expect(object(other).zone).toBe(imbue ? "material-deck" : "banishment");
    advanceToPhase(game, q.id, "materialize");
    const source = imbue ? other : q.card(protoKeyCrest);
    q.materialize(source);
    passEffectsStack(game);
    expect(object(source).zone).toBe("field");
  });
