import { advanceToMain, passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { aquatechShell } from "../items/aquatech-shell.ts";
import { oceansBlessing } from "../../FTC/phantasias/oceans-blessing.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { veltechQaTester } from "./veltech-qa-tester.ts";
import { it, expect } from "vitest";

/** @covers 2XWNCcPN6o-a1 */
for (const wait of [true, false])
  it(`discounts only the next VelTech item targeting the Tester this turn, wait=${wait}`, () => {
    const { game, p, object, activateFor } = cardScenario(veltechQaTester, {
      reserve: 15,
      zones: {
        hand: [veltechQaTester, oceansBlessing, ...copies(3, aquatechShell)],
        field: [giantTortoise],
        "main-deck": copies(4),
      },
      opponent: { "main-deck": copies(4) },
    });
    const tester = p.card(veltechQaTester),
      other = p.card(giantTortoise),
      [one, two, three] = p.cards(aquatechShell);
    const attach = (ally: typeof tester) => ({
      targets: { "intrinsic-link-target": [ally.objectId] },
    });
    activateFor(tester, 3);
    passEffectsStack(game);
    activateFor(oceansBlessing, 2, attach(tester));
    passEffectsStack(game);
    activateFor(one!, 3, attach(other));
    passEffectsStack(game);
    if (wait) advanceToMain(game, p.id, game.state.turn.number);
    activateFor(two!, wait ? 3 : 0, attach(tester));
    passEffectsStack(game);
    activateFor(three!, 3, attach(tester));
    passEffectsStack(game);
    expect(object(two!).hostId).toBe(tester.objectId);
    expect(object(three!).hostId).toBe(tester.objectId);
  });
