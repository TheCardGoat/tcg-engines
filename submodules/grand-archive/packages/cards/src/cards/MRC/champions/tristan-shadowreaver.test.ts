import { createClassBonusTestChampion } from "../../../testing/class-bonus-test-champion.ts";
import { reorderGlimpse } from "../../../testing/glimpse-play.ts";
import { threeVisits } from "../../AMB/actions/three-visits.ts";
import { answerDecision, advanceToMain, passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { blitzMage } from "../../DOA/allies/blitz-mage.ts";
import { describe, it, expect } from "vitest";
import { proveChampionLineage, lineageTestChampion } from "../../../testing/champion-lineage.ts";
import { tristanShadowreaver } from "./tristan-shadowreaver.ts";
import { proveSameLevelChampion } from "../../../testing/same-level-champion.ts";

/** @covers 4upufooz13-a1 */
describe("Tristan, Shadowreaver — Lineage restriction", () => {
  proveChampionLineage({
    card: tristanShadowreaver,
    lineageName: "Tristan",
    level: 3,
    memoryCost: 3,
  });
});

/** @covers 4upufooz13-a2 */
describe("Tristan, Shadowreaver — same-base-level permission and draw", () => {
  proveSameLevelChampion(tristanShadowreaver, "Tristan");
});

/** @covers 4upufooz13-a3 */
for (const length of [2, 6])
  it(`plays an opposing card from face-down banishment with its elements waived, deck=${length}`, () => {
    const { game, p, q, object, pay } = cardScenario(tristanShadowreaver, {
      phase: "materialize",
      champion: lineageTestChampion("Tristan", 0),
      lineage: [lineageTestChampion("Tristan", 1), lineageTestChampion("Tristan", 2)],
      reserve: 5,
      zones: {
        memory: copies(3),
        "material-deck": [tristanShadowreaver],
        hand: [blitzMage],
        "main-deck": copies(5),
      },
      opponent: { banishment: [blitzMage], "main-deck": copies(length, blitzMage) },
    });
    const deck = q.zone("main-deck"),
      old = q.card(blitzMage, { zone: "banishment" });
    p.materialize(tristanShadowreaver);
    passEffectsStack(game);
    const choose = (id: typeof p.id) =>
      answerDecision(game, "announce-triggered-ability", { targets: { "target-opponent": [id] } });
    expect(() => choose(p.id)).toThrow();
    choose(q.id);
    passEffectsStack(game);
    expect(q.zone("main-deck")).toEqual(deck.slice(4));
    const hidden = deck.slice(0, 4);
    for (const c of hidden)
      expect(object(c)).toMatchObject({ zone: "banishment", facing: "face-down" });
    const view = (viewer: typeof p) => {
      const zone = game.view(viewer.id).players.find((pl) => pl.id === q.id)!.zones.banishment;
      if (zone.visibility !== "visible") throw new Error("Missing banishment");
      return zone.objects.map((c) => c.id);
    };
    expect(view(p)).toEqual(expect.arrayContaining(hidden.map((c) => c.objectId)));
    expect(view(q)).not.toContain(hidden[0]!.objectId);
    advanceToMain(game, p.id);
    expect(() =>
      p.execute({ move: "activate-card", cardId: old.objectId, reservePayment: pay(3) }),
    ).toThrow();
    expect(() =>
      p.activate(p.card(blitzMage, { zone: "hand" }), { reservePayment: pay(3) }),
    ).toThrow();
    p.execute({ move: "activate-card", cardId: hidden[0]!.objectId, reservePayment: pay(3) });
    passEffectsStack(game);
    expect(object(hidden[0]!)).toMatchObject({ zone: "field", ownerId: q.id, controllerId: p.id });
  });

it("does not expose a concealed Three Visits to its owner through its own activation permission", () => {
  const { game, p, q } = cardScenario(tristanShadowreaver, {
    phase: "materialize",
    champion: lineageTestChampion("Tristan", 0),
    lineage: [lineageTestChampion("Tristan", 1), lineageTestChampion("Tristan", 2)],
    opponentChampion: createClassBonusTestChampion(threeVisits, true, "activation-discount"),
    zones: { memory: copies(3), "material-deck": [tristanShadowreaver], "main-deck": copies(5) },
    opponent: { banishment: [threeVisits], "main-deck": [threeVisits, ...copies(5)] },
  });
  const known = q.card(threeVisits, { zone: "banishment" }),
    unknown = q.zone("main-deck")[0]!;
  p.materialize(tristanShadowreaver);
  passEffectsStack(game);
  answerDecision(game, "announce-triggered-ability", { targets: { "target-opponent": [q.id] } });
  passEffectsStack(game);
  advanceToMain(game, p.id);
  p.pass();
  const possible = q
    .legalCommands()
    .flatMap((c) => (c.command.move === "activate-card" ? [c.command.cardId] : []));
  expect(possible).toContain(known.objectId);
  expect(possible).not.toContain(unknown.objectId);
  const before = game.state;
  expect(() => q.execute({ move: "activate-card", cardId: unknown.objectId })).toThrow();
  expect(game.state).toEqual(before);
  q.execute({ move: "activate-card", cardId: known.objectId });
  passEffectsStack(game);
  reorderGlimpse(game, q.id, 2);
  expect(q.zone("main-deck").at(-1)).toEqual(known);
});
