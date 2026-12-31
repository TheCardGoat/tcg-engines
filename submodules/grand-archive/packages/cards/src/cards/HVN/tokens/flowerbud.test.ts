import { describe, expect, it } from "vitest";
import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import { flowerbud } from "./flowerbud.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { proveVanillaTokenPhantasia } from "../../../testing/vanilla-token-phantasia.ts";
import { createClassBonusTestChampion } from "../../../testing/class-bonus-test-champion.ts";

/** @covers-card yn78t73w1p */
describe("Flowerbud — Phantasia token", () => {
  proveVanillaTokenPhantasia(flowerbud);
  it("cannot attack or be attacked as an ally", () => {
    const champion = createClassBonusTestChampion(flowerbud, true, "activation-discount");
    const game = GrandArchiveTestEngine.startFixture({
      playerOne: { champion, zones: { field: [flowerbud, woodlandSquirrels] } },
      playerTwo: { champion, zones: { field: [flowerbud] } },
    });
    const p = game.player("player-one"),
      q = game.player("player-two"),
      before = game.state;
    expect(() => p.declareAttack(p.card(flowerbud), q.card(champion))).toThrow();
    expect(game.state).toEqual(before);
    expect(() => p.declareAttack(p.card(woodlandSquirrels), q.card(flowerbud))).toThrow();
    expect(game.state).toEqual(before);
  });
});
