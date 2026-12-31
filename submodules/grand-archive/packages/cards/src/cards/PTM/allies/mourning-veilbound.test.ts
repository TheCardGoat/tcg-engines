import { expect, it } from "vitest";
import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import { castFireball, fireballFixture } from "../../../testing/activated-prevention.ts";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { createClassBonusTestChampion } from "../../../testing/class-bonus-test-champion.ts";
import { advanceToMain, passEffectsStack } from "../../../testing/decisions.ts";
import { restoreImbuedEntry } from "../../../testing/imbued-entry.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { nascentBlast } from "../../P24/actions/nascent-blast.ts";
import { liminalGuide } from "../../SP4/allies/liminal-guide.ts";
import { oneiricKey } from "../items/oneiric-key.ts";
import { mistyWhispertail } from "./misty-whispertail.ts";
import { mourningVeilbound } from "./mourning-veilbound.ts";

/** @covers zyEMI5XNHt-a2 */
for (const side of ["friendly", "opposing", "none"] as const)
  it(`sacrifices to grant spellshroud to at most one Specter ally for the turn, ${side}`, () => {
    const { game, p, q, object, pay } = cardScenario(mourningVeilbound, {
      reserve: 3,
      zones: {
        field: [mourningVeilbound, mistyWhispertail, giantTortoise, oneiricKey],
        hand: [nascentBlast],
        "main-deck": copies(3),
      },
      opponent: { field: [mistyWhispertail], "main-deck": copies(3) },
    });
    const source = p.card(mourningVeilbound),
      own = p.card(mistyWhispertail),
      other = q.card(mistyWhispertail);
    const grant = (chosen: (typeof own)[]) =>
      p.activateAbility(source, "zyEMI5XNHt-a2", {
        targets: { "target-1": chosen.map((c) => c.objectId) },
      });
    for (const invalid of [[p.card(giantTortoise)], [p.card(oneiricKey)], [own, other]]) {
      expect(() => grant(invalid)).toThrow();
      expect(object(source).zone).toBe("field");
    }
    const target = side === "friendly" ? own : other;
    grant(side === "none" ? [] : [target]);
    expect(object(source).zone).toBe("graveyard");
    passEffectsStack(game);
    const blast = () =>
      p.activate(nascentBlast, {
        targets: { "target-1": [target.objectId] },
        reservePayment: pay(3),
      });
    if (side !== "none") {
      expect(blast).toThrow();
      advanceToMain(game, p.id, game.state.turn.number);
    }
    blast();
    passEffectsStack(game);
    expect(object(target).zone).toBe("graveyard");
  });

for (const selected of ["self", "opponent", "neither"]) {
  it(`protects only the chosen Specter from Spells until end of turn (${selected})`, () => {
    const champion = createClassBonusTestChampion(mourningVeilbound, false, "activation-discount");
    const mage = fireballFixture(1, 2);
    let game = GrandArchiveTestEngine.startFixture({
      playerOne: { champion, zones: { field: [mourningVeilbound, liminalGuide, giantTortoise] } },
      playerTwo: { ...mage, zones: { ...mage.zones, field: [liminalGuide] } },
    });
    const p = game.player("player-one"),
      q = game.player("player-two");
    const source = p.card(mourningVeilbound),
      own = p.card(liminalGuide),
      opposing = q.card(liminalGuide);
    for (const invalid of [[p.card(giantTortoise).objectId], [own.objectId, opposing.objectId]]) {
      const before = game.state;
      expect(() =>
        p.activateAbility(source, "zyEMI5XNHt-a2", { targets: { "target-1": invalid } }),
      ).toThrow();
      expect(game.state).toEqual(before);
    }
    const protectedCard = selected === "self" ? own : opposing,
      other = selected === "self" ? opposing : own;
    p.activateAbility(source, "zyEMI5XNHt-a2", {
      targets: { "target-1": selected === "neither" ? [] : [protectedCard.objectId] },
    });
    expect(p.zone("graveyard")).toEqual([source]);
    game = restoreImbuedEntry(game);
    passEffectsStack(game);
    game.player(p.id).pass();
    if (selected !== "neither") {
      const before = game.state;
      expect(() => castFireball(game, q.id, protectedCard.objectId)).toThrow();
      expect(game.state).toEqual(before);
    }
    castFireball(game, q.id, other.objectId);
    expect(game.markedDamage(other.objectId)).toBe(1);
    if (selected !== "neither") advanceToMain(game, q.id);
    castFireball(game, q.id, protectedCard.objectId);
    expect(game.markedDamage(protectedCard.objectId)).toBe(1);
  });
}
