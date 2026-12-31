import { expect, it } from "vite-plus/test";
import type { AcAccessoryCard, AcClashCard, AcClashgroundCard } from "@tcg/alpha-clash-types";
import {
  officialCardWithKeyword,
  OFFICIAL_CARDS,
  planSweep,
  playFromP1,
  playFromP2,
  resolvePlay,
  startSweep,
  vanillaClashesWhere,
} from "./helpers.ts";

/**
 * Synergy sweep: cross-card combinations the engine must resolve together —
 * stacked Clashground broadcasts, Weapon boosts on top of them, and
 * Contender Weapons carried into the Contender's own strike.
 */

type AnyCard = AcClashCard | AcClashgroundCard | AcAccessoryCard;

function official(id: string): AnyCard {
  const found = OFFICIAL_CARDS.find((definition) => definition.id === id);
  if (!found) throw new Error(`Missing official card ${id}`);
  return found as AnyCard;
}

it("playing a second Clashground sweeps the first and its broadcast with it", () => {
  const hunter = vanillaClashesWhere(
    (definition) => definition.affiliation === "alpha-hunter" && (definition.defense ?? 0) >= 1,
  )[0];
  if (!hunter) throw new Error("No Alpha Hunter probe card");
  const groundOne = official("ac-ac1-001") as AcClashgroundCard; // Denver +1/+0
  const groundTwo = official("ac-ac1-002") as AcClashgroundCard; // UNH +2/+0
  const sweep = startSweep(planSweep([hunter, groundOne, groundTwo]));
  const { game } = sweep;
  const hunterCard = playFromP1(sweep, hunter);
  const base = { atk: sweep.p1.atk(hunterCard), dfn: sweep.p1.dfn(hunterCard) };
  const groundOneCard = playFromP1(sweep, groundOne);
  expect(sweep.p1.atk(hunterCard)).toBe(base.atk + 1);
  expect(sweep.p1.dfn(hunterCard)).toBe(base.dfn);
  // Rule 405.2 - a newly played Clashground sweeps every active one, and the
  // old broadcast dies with its source.
  playFromP1(sweep, groundTwo);
  expect(game.zone(groundOneCard)).toBe("oblivion");
  expect(sweep.p1.atk(hunterCard)).toBe(base.atk + 2);
  expect(sweep.p1.dfn(hunterCard)).toBe(base.dfn);
});

it("Moxie's Sidearm and Detroit stack on the same Rogue Clash card", () => {
  const rogue = vanillaClashesWhere(
    (definition) => definition.affiliation === "rogue" && (definition.defense ?? 0) >= 1,
  )[0];
  if (!rogue) throw new Error("No Rogue probe card");
  const sidearm = official("ac-ac1-015") as AcAccessoryCard; // Weapon, attach +1/+1
  const detroit = official("ac-ac1-048") as AcClashgroundCard; // Rogue +0/+1
  const sweep = startSweep(planSweep([rogue, sidearm, detroit], { attachPips: { black: 2 } }));
  const { p1 } = sweep;
  const rogueCard = playFromP1(sweep, rogue);
  const base = { atk: sweep.p1.atk(rogueCard), dfn: sweep.p1.dfn(rogueCard) };
  const weapon = playFromP1(sweep, sidearm);
  playFromP1(sweep, detroit);
  p1.attach(weapon, rogueCard);
  expect(p1.atk(rogueCard)).toBe(base.atk + 1);
  expect(p1.dfn(rogueCard)).toBe(base.dfn + 2);
  // Detaching restores the broadcast-only boost.
  p1.detach(weapon);
  expect(p1.atk(rogueCard)).toBe(base.atk);
  expect(p1.dfn(rogueCard)).toBe(base.dfn + 1);
});

it("Rallying War Club carries into the Contender's own strike", () => {
  const club = official("ac-ac3-022") as AcAccessoryCard; // Contender Weapon +1/+0
  const sweep = startSweep(planSweep([club], { attachPips: { black: 2 } }));
  const { p1, p2 } = sweep;
  const titan = p1.contender();
  // The preview Contender must satisfy Rallying War Club's named host restriction.
  const hostDefinition = sweep.game.state.definitions[titan.definitionId];
  sweep.game.state.definitions[titan.definitionId] = {
    ...hostDefinition,
    name: "Krung, Test Host",
  };
  const weapon = playFromP1(sweep, club);
  p1.attach(weapon, titan);
  const boosted = p1.atk(titan);
  expect(boosted).toBe(4);
  const before = p2.health();
  const wardenDfn = p1.dfn(p2.contender());
  p1.attack(titan, p2.contender());
  resolvePlay(sweep, "no");
  p2.passRound();
  sweep.game.clashToDamage();
  expect(p2.health()).toBe(before - Math.max(0, boosted - wardenDfn));
});

it("removing the broadcast Clashground removes its boost", () => {
  const hunter = vanillaClashesWhere(
    (definition) => definition.affiliation === "alpha-hunter" && (definition.defense ?? 0) >= 1,
  )[0];
  if (!hunter) throw new Error("No Alpha Hunter probe card");
  const unh = official("ac-ac1-002") as AcClashgroundCard;
  const morac = official("ac-ac1-022") as AcClashCard; // Enter: may send a Clashground away
  const sweep = startSweep(planSweep([hunter, unh, morac]));
  const hunterCard = playFromP1(sweep, hunter);
  const base = { atk: sweep.p1.atk(hunterCard), dfn: sweep.p1.dfn(hunterCard) };
  const groundCard = playFromP1(sweep, unh);
  expect(sweep.p1.atk(hunterCard)).toBe(base.atk + 2);
  playFromP1(sweep, morac, { target: groundCard, answer: "yes" });
  expect(sweep.game.zone(groundCard)).toBe("oblivion");
  expect(sweep.p1.atk(hunterCard)).toBe(base.atk);
  expect(sweep.p1.dfn(hunterCard)).toBe(base.dfn);
});

it("an Interception blocker absorbs a Flight attacker's whole strike", () => {
  const flyer = officialCardWithKeyword("flight", new Set());
  const blocker = officialCardWithKeyword("interception", new Set());
  if (!flyer || !blocker) throw new Error("Missing flight/interception cards");
  const sweep = startSweep(
    planSweep([flyer]),
    planSweep([blocker as unknown as Parameters<typeof planSweep>[0][number]]),
  );
  const { p1, p2 } = sweep;
  const blockerCard = playFromP2(
    sweep,
    blocker as unknown as Parameters<typeof planSweep>[0][number],
  );
  const attacker = playFromP1(sweep, flyer);
  const before = p2.health();
  p1.attack(attacker, p2.contender());
  resolvePlay(sweep, "no");
  p2.obstruct([blockerCard]);
  sweep.game.clashToDamage();
  expect(p2.health()).toBe(before);
});
