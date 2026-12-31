import { compileGrandArchiveAbilities } from "../../../../scripts/compile-card-abilities.ts";
import { expect, it } from "vitest";
import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import { deriveGrandArchiveCharacteristics } from "@tcg/grand-archive-engine/runtime";
import {
  restoreGrandArchiveMatchSnapshot,
  serializeGrandArchiveMatchSnapshot,
} from "@tcg/grand-archive-engine/simulator";
import { spiritOfFire } from "../../DOA/champions/spirit-of-fire.ts";
import { answerDecision, passEffectsStack } from "../../../testing/decisions.ts";
import { raiSpellcrafter } from "../../DOA/champions/rai-spellcrafter.ts";
import { zanderPreparedScout } from "../../DOA/champions/zander-prepared-scout.ts";
import { lorraineSpiritRuler } from "../../DOA/champions/lorraine-spirit-ruler.ts";
import { gateOfAlterity } from "./gate-of-alterity.ts";

/** @covers j9s7xQdpf1-a1 */
for (const actor of ["player-one", "player-two"] as const) {
  for (const chosen of ["ASSASSIN", "MAGE", "WARRIOR"] as const) {
    it(`${actor} grants ${chosen} through Gate's inherited effect after a restored choice`, () => {
      let game = GrandArchiveTestEngine.startFixture({
        definitions: [raiSpellcrafter, zanderPreparedScout, lorraineSpiritRuler],
        firstPlayer: actor === "player-one" ? "playerOne" : "playerTwo",
        playerOne: { champion: spiritOfFire, zones: { field: [gateOfAlterity] } },
        playerTwo: { champion: spiritOfFire, zones: { field: [gateOfAlterity] } },
      });
      const other = actor === "player-one" ? "player-two" : "player-one";
      const source = game.player(actor).card(gateOfAlterity);
      const host = game.player(actor).card(spiritOfFire);
      const opponentHost = game.player(other).card(spiritOfFire);
      const classes = (id: typeof host.objectId) =>
        deriveGrandArchiveCharacteristics(game.state.objects[id]!, {
          program: game.program,
          state: game.state,
          controllerId: game.player(actor).id,
          bindings: {},
        }).classes;
      const original = classes(host.objectId);
      const opponentOriginal = classes(opponentHost.objectId);
      game.player(actor).activateAbility(source, "j9s7xQdpf1-a1");
      expect(game.state.objects[source.objectId]!.states.has("rested")).toBe(true);
      passEffectsStack(game);
      expect(game.state.objects[source.objectId]!.zone).toBe("inner-lineage");
      expect(classes(host.objectId)).toEqual(original);
      expect(game.state.decision?.kind).toBe("resolve-effect-choice");
      const pending = JSON.parse(JSON.stringify(serializeGrandArchiveMatchSnapshot(game.state)));
      const before = game.state;
      expect(() => answerDecision(game, "resolve-effect-choice", ["NOT_A_CLASS"])).toThrow();
      expect(game.state).toEqual(before);
      answerDecision(game, "resolve-effect-choice", [chosen]);
      passEffectsStack(game);
      const resolved = serializeGrandArchiveMatchSnapshot(game.state);
      game = GrandArchiveTestEngine.fromState(
        game.program,
        restoreGrandArchiveMatchSnapshot(game.program, pending),
      );
      answerDecision(game, "resolve-effect-choice", [chosen]);
      passEffectsStack(game);
      expect(serializeGrandArchiveMatchSnapshot(game.state)).toEqual(resolved);
      expect(classes(host.objectId)).toEqual(expect.arrayContaining([...original, chosen]));
      expect(classes(opponentHost.objectId)).toEqual(opponentOriginal);
      expect(() => game.player(actor).activateAbility(source, "j9s7xQdpf1-a1")).toThrow();
    });
  }
}

it("keeps Gate's inherited effect aligned with compiler output", () => {
  if (gateOfAlterity.layout.kind !== "single-faced") throw new Error("Expected single face");
  const face = gateOfAlterity.layout.face;
  const compiled = compileGrandArchiveAbilities({
    canonicalId: gateOfAlterity.canonicalId,
    name: face.name,
    rulesText: face.rulesText,
    types: face.typeLine.types,
  });
  expect(compiled.unparsedParagraphs).toBe(0);
  expect(compiled.abilities).toEqual(face.abilities);
});
