import { removeAllies } from "../../../testing/entry-condition-response.ts";
import { damageScenario } from "../../../testing/damage-scenario.ts";
import { announceTrigger } from "../../../testing/announce-trigger.ts";
import { passEffectsStack } from "../../../testing/decisions.ts";
import { copies } from "../../../testing/card-scenario.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { blitzMage } from "../../DOA/allies/blitz-mage.ts";
import { gloamspireHeadhunter } from "../../P24/allies/gloamspire-headhunter.ts";
import { describe, it, expect } from "vitest";
import { illuminateSecrets } from "../../FTC/actions/illuminate-secrets.ts";
import { proveImbueKeyword } from "../../../testing/imbue-keyword.ts";
import { hanielArchangelOfSpectra } from "./haniel-archangel-of-spectra.ts";

/** @covers suH40WW60W-a1 */
describe("Haniel, Archangel of Spectra — Imbue keyword", () => {
  proveImbueKeyword({
    card: hanielArchangelOfSpectra,
    cost: { kind: "reserve", amount: 3 },
    threshold: 3,
    requirement: "source-elements",
    donor: illuminateSecrets,
  });
});

/** @covers suH40WW60W-a2 */
for (const branch of ["Luxem", "Umbra", "both", "short", "unrevealed", "fizzle"])
  it(`debuffs the opposing ally, buffs Haniel and recovers one only on a legal imbued resolution, ${branch}`, () => {
    const remove = removeAllies("opponent");
    const donors =
      branch === "Luxem"
        ? copies(3, illuminateSecrets)
        : branch === "Umbra"
          ? copies(3, gloamspireHeadhunter)
          : [
              illuminateSecrets,
              gloamspireHeadhunter,
              branch === "short" ? blitzMage : illuminateSecrets,
            ];
    const { p, q, game, object, stat } = damageScenario(hanielArchangelOfSpectra, 3, {
      zones: { field: [giantTortoise], hand: [hanielArchangelOfSpectra, remove, ...donors] },
      opponent: { field: [giantTortoise] },
    });
    const source = p.card(hanielArchangelOfSpectra),
      foe = q.card(giantTortoise),
      hero = p.zone("field")[0]!;
    const reservePayment = p
      .zone("hand")
      .filter((c) => c.objectId !== source.objectId && c.objectId !== p.card(remove).objectId)
      .map((c) => ({ kind: "card" as const, cardId: c.objectId }));
    p.activate(source, { revealForImbue: branch !== "unrevealed", reservePayment });
    passEffectsStack(game);
    announceTrigger(game, [foe], [[source], [p.card(giantTortoise)], [q.zone("field")[0]!]]);
    if (branch === "fizzle") p.activate(remove);
    passEffectsStack(game);
    const active = branch === "Luxem" || branch === "Umbra" || branch === "both";
    expect(object(foe).counters.debuff ?? 0).toBe(Number(active));
    expect(object(source).counters.buff ?? 0).toBe(Number(active));
    expect(stat(source, "power")).toBe(2 + Number(active));
    expect(object(hero).damage).toBe(3 - Number(active));
  });
