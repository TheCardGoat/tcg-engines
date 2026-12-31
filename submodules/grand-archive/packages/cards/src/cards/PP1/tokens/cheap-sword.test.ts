import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import { describe, expect, it } from "vitest";
import { createClassBonusTestChampion } from "../../../testing/class-bonus-test-champion.ts";
import { cheapSword } from "./cheap-sword.ts";

/** @covers-card a40EMvoqYX */
describe("Cheap Sword — token weapon", () => {
  it("adds one attack power, spends one durability, and then ceases to exist", () => {
    const champion = createClassBonusTestChampion(cheapSword, true, "activation-discount");
    const game = GrandArchiveTestEngine.startFixture({
      playerOne: { champion, zones: { field: [cheapSword] } },
      playerTwo: { champion },
    });
    const p = game.player("player-one"),
      q = game.player("player-two");
    const weapon = p.card(cheapSword),
      target = q.card(champion);
    expect(game.state.objects[weapon.objectId]?.isToken).toBe(true);
    expect(game.state.objects[weapon.objectId]?.counters.durability).toBe(1);
    p.declareAttack(p.card(champion), target, { weaponIds: [weapon.objectId] });
    expect(game.state.objects[weapon.objectId]?.states.has("wielded")).toBe(true);
    game.resolveCombatWithoutRetaliation();
    expect(game.state.objects[target.objectId]?.damage).toBe(1);
    expect(game.state.objects[weapon.objectId]).toBeUndefined();
    expect(p.zone("graveyard")).toHaveLength(0);
  });

  it("does not allow a player to wield an opponent's sword", () => {
    const champion = createClassBonusTestChampion(cheapSword, true, "activation-discount");
    const game = GrandArchiveTestEngine.startFixture({
      playerOne: { champion },
      playerTwo: { champion, zones: { field: [cheapSword] } },
    });
    const p = game.player("player-one"),
      q = game.player("player-two"),
      before = game.state;
    expect(() =>
      p.declareAttack(p.card(champion), q.card(champion), {
        weaponIds: [q.card(cheapSword).objectId],
      }),
    ).toThrow();
    expect(game.state).toEqual(before);
  });
});
