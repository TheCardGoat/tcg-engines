import { announceTrigger } from "../../../testing/announce-trigger.ts";
import { advanceToMain, advanceToPhase, passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { fulguriteCoordinator } from "../allies/fulgurite-coordinator.ts";
import { chargerXUltra } from "./charger-x-ultra.ts";
import { it, expect } from "vitest";

/** @covers AxUVNNipII-a1 */
it("can charge objects on either side at the start of each recollection, only if already charged", () => {
  const { p, q, game, pay, object } = cardScenario(chargerXUltra, {
    reserve: 1,
    zones: { field: [chargerXUltra], hand: [fulguriteCoordinator], "main-deck": copies(3) },
    opponent: { hand: [fulguriteCoordinator, ...copies(1)], "main-deck": copies(3) },
  });
  const own = p.card(fulguriteCoordinator),
    other = q.card(fulguriteCoordinator),
    device = p.card(chargerXUltra);
  p.activate(own, { reservePayment: pay(1) });
  passEffectsStack(game);
  advanceToPhase(game, q.id, "recollection");
  expect(object(own).counters.static).toBe(1);
  announceTrigger(game, [own], [[device], [other]]);
  passEffectsStack(game);
  expect(object(own).counters.static).toBe(2);
  advanceToMain(game, q.id);
  q.activate(other, {
    reservePayment: [
      { kind: "card", cardId: q.cards(woodlandSquirrels, { zone: "hand" })[0]!.objectId },
    ],
  });
  passEffectsStack(game);
  advanceToPhase(game, p.id, "recollection");
  expect(object(other).counters.static).toBe(1);
  announceTrigger(game, [other], [[device], [own, other]]);
  passEffectsStack(game);
  expect(object(own).counters.static).toBe(2);
  expect(object(other).counters.static).toBe(2);
});
