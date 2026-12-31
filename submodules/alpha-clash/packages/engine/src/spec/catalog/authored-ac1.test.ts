import { getCard } from "@tcg/alpha-clash-cards";
import { expect, it } from "vite-plus/test";
import type { AcClashCard } from "@tcg/alpha-clash-types";
import { effectiveKeywords, type RuntimeCard } from "../../index.ts";
import {
  drainChoices,
  planSweep,
  playFromP1,
  resolvePlay,
  setDeckTop,
  startSweep,
  VANILLA_ACCESSORY,
  VANILLA_CLASH,
  VANILLA_CLASHGROUND,
  type Sweep,
  type SweepCard,
} from "./helpers.ts";

/**
 * Set AC1 hand-authored behaviors (packages/cards/src/cards): one scenario
 * per authored card proving the printed text now executes through real
 * moves. Written ahead of the authoring (TDD): each test is red while the
 * card's abilities are `unparsed` stubs.
 */

function officialSweep(id: string): SweepCard {
  const found = getCard(id);
  if (!found || found.cardType === "contender") throw new Error(`Missing card ${id}`);
  return found;
}

function official(id: string): AcClashCard {
  const found = officialSweep(id);
  if (found.cardType !== "clash") throw new Error(`Not a Clash card: ${id}`);
  return found;
}

/** Copies of a definition for a player in a given zone (pads may duplicate). */
function copiesIn(
  sweep: Sweep,
  playerId: "player-one" | "player-two",
  definition: SweepCard,
  zone: RuntimeCard["zone"],
): number {
  return sweep.game.instances(definition, playerId).filter((instance) => instance.zone === zone)
    .length;
}

it("ac-ac1-006 Moxie, Alpha Hunting Specialist: Enter reveals three and stages a [Webber]/[Edwards] card engaged", () => {
  const moxie = officialSweep("ac-ac1-006");
  const webber = officialSweep("ac-ac1-007");
  const sweep = startSweep(planSweep([moxie]));
  const { p1 } = sweep;
  // Stage the reveal window: the Webber card plus whatever pads sit on top.
  const fillers = currentDeckTop(sweep, 2);
  setDeckTop(sweep, "player-one", [webber, ...fillers]);
  const before = p1.handCount();
  playFromP1(sweep, moxie, { answer: "yes" });
  // The staged Webber entered the Clash Zone engaged.
  expect(copiesIn(sweep, "player-one", webber, "clash")).toBe(1);
  const webberCard = p1.instances(webber).find((instance) => instance.zone === "clash");
  expect(webberCard?.ready).toBe(false);
  // Playing Moxie cost one card and the reveal drew none.
  expect(p1.handCount()).toBe(before - 1);
  // The two revealed fillers went to Oblivion.
  const fillersLost = fillers.filter(
    (filler) => copiesIn(sweep, "player-one", filler, "oblivion") > 0,
  );
  expect(fillersLost.length).toBe(2);
});

it("ac-ac1-006 Moxie, Alpha Hunting Specialist: declining the reveal moves nothing", () => {
  const moxie = officialSweep("ac-ac1-006");
  const webber = officialSweep("ac-ac1-007");
  const sweep = startSweep(planSweep([moxie]));
  const fillers = currentDeckTop(sweep, 2);
  setDeckTop(sweep, "player-one", [webber, ...fillers]);
  playFromP1(sweep, moxie, { answer: "no" });
  // Declined: the revealed window stayed in the deck, nothing entered play.
  expect(copiesIn(sweep, "player-one", webber, "clash")).toBe(0);
  expect(copiesIn(sweep, "player-one", webber, "oblivion")).toBe(0);
  for (const filler of fillers) {
    expect(copiesIn(sweep, "player-one", filler, "oblivion")).toBe(0);
  }
});

/** Definitions of P1's current top deck cards, top first. */
function currentDeckTop(sweep: Sweep, count: number): SweepCard[] {
  return sweep.game.state.deckOrder["player-one"]
    .slice(0, count)
    .map((cardId) => officialSweep(sweep.game.state.cards[cardId].definitionId));
}

it("ac-ac1-018 Moxie's Heavy Power Armor: Alpha Hunter-only host, one self-damage on attach, conditional discount", () => {
  const armor = officialSweep("ac-ac1-018");
  const riggings = officialSweep("ac-ac1-003");
  const secondHunter = officialSweep("ac-ac1-004");
  const thirdHunter = officialSweep("ac-ac3-017");
  const outsider = official("ac-ac1-024"); // Alpha affiliation: not a legal host.
  const sweep = startSweep(
    planSweep([armor, riggings, secondHunter, thirdHunter, outsider], {
      attachPips: { black: 2 },
    }),
  );
  const { p1, game } = sweep;
  const armorCard = playFromP1(sweep, armor);
  // Trigger - Enter: the armor costs its controller's Contender one damage.
  expect(p1.contender().phaseDamage).toBe(1);
  const riggingsCard = playFromP1(sweep, riggings);
  const outsiderCard = playFromP1(sweep, outsider, { count: 0 });
  playFromP1(sweep, secondHunter);
  playFromP1(sweep, thirdHunter);
  // The host restriction rejects non-(Alpha Hunter symbol) Clash cards.
  expect(p1.attachFail(armorCard, outsiderCard)).toContain("host");
  // Three (Alpha Hunter symbol) Clash cards are in play and exactly two
  // black pips are still ready: BBB - B under the discount is the only way
  // this attaches.
  p1.attach(armorCard, riggingsCard);
  expect(game.state.cards[armorCard.instanceId].attachedTo).toBe(riggingsCard.instanceId);
});

it("ac-ac1-023 Rizlac, the Depraved: three Alpha defeats waive the BBB pips", () => {
  const rizlac = official("ac-ac1-023");
  const blast = officialSweep("ac-ac3-134"); // 5 damage to any Clash card
  const alphaA = official("ac-ac1-028");
  const alphaB = official("ac-ac3-039");
  const alphaC = official("ac-ac2-030");
  const sweep = startSweep(
    planSweep([alphaA, alphaB, alphaC, blast, blast, blast], {
      extraHand: [rizlac],
      attachPips: { black: 2, white: 5 },
    }),
  );
  const { p1 } = sweep;
  const cardA = playFromP1(sweep, alphaA);
  const cardB = playFromP1(sweep, alphaB);
  const cardC = playFromP1(sweep, alphaC);
  // Two black pips are ready but Rizlac wants BBB: unpayable without defeats.
  expect(p1.playFail(rizlac)).toContain("resources");
  // Sweep P1's own (Alpha symbol) Clash cards: three defeats this turn.
  playFromP1(sweep, blast, { target: cardA });
  playFromP1(sweep, blast, { target: cardB });
  playFromP1(sweep, blast, { target: cardC });
  expect(cardA.zone).toBe("oblivion");
  expect(cardB.zone).toBe("oblivion");
  expect(cardC.zone).toBe("oblivion");
  // The discount is live: the pips are waived and the reserved resources pay.
  const rizlacCard = playFromP1(sweep, rizlac);
  expect(rizlacCard.zone).toBe("clash");
  // Necrotic rides on the definition.
  expect(effectiveKeywords(sweep.game.state, rizlacCard.instanceId)).toContain("necrotic");
});

it("ac-ac1-024 Kilimanjaro, Ascendant Champion: any-number discard scales the -0/-2", () => {
  const kilimanjaro = official("ac-ac1-024");
  const victim = official("ac-ac1-032"); // 4/4 probe
  const secondVictim = official("ac-ac1-078"); // 5/4 probe
  const sweep = startSweep(
    planSweep([kilimanjaro, kilimanjaro, victim, secondVictim], {
      // Two spare copies: whichever Enter discards randomly, at least one
      // copy survives in hand for the second play.
      extraHand: [kilimanjaro, kilimanjaro, VANILLA_CLASH, VANILLA_CLASH],
    }),
  );
  const { p1 } = sweep;
  const victimCard = playFromP1(sweep, victim);
  const secondCard = playFromP1(sweep, secondVictim);
  const before = p1.handCount();
  // Two discards: -0/-4 strips the 4/4 to nothing and it dies.
  playFromP1(sweep, kilimanjaro, { target: victimCard, count: 2 });
  expect(victimCard.zone).toBe("oblivion");
  // One discard is -0/-2: the second target survives at half defense.
  playFromP1(sweep, kilimanjaro, { target: secondCard, count: 1 });
  expect(p1.dfn(secondCard)).toBe(2); // 4 - 2
  expect(p1.handCount()).toBe(before - 5); // two Enters, three discards
  // The debuff expires with the turn.
  p1.endTurn();
  sweep.p2.passRound();
  sweep.p2.endTurn();
  p1.passRound();
  expect(p1.dfn(secondCard)).toBe(4);
});

it("ac-ac1-034 Magnate, Unwavering Might: four [Magnate] Clash cards play it free, once per turn", () => {
  const might = official("ac-ac1-034");
  const magnates = [
    officialSweep("ac-ac1-028"),
    officialSweep("ac-ac3-039"),
    officialSweep("ac-ac2-030"),
    officialSweep("ac-ac1-031"),
  ];
  const sweep = startSweep(planSweep([...magnates, might], { extraHand: [might] }));
  const { p1 } = sweep;
  for (const magnate of magnates) playFromP1(sweep, magnate);
  // Four [Magnate] Clash cards under control: Might is free (optional Enter
  // draw declined).
  playFromP1(sweep, might, { answer: "no" });
  expect(copiesIn(sweep, "player-one", might, "clash")).toBe(1);
  // "You may only play one [Magnate, Unwavering Might] per turn."
  expect(p1.playFail(might)).toContain("play limit");
});

it("ac-ac1-076 T-Bone, the Vindictive: Counter - Play bounces a Clashground and self-sends", () => {
  const tBone = official("ac-ac1-076");
  const ground = VANILLA_CLASHGROUND;
  const sweep = startSweep(planSweep([tBone]), planSweep([ground]));
  const { p1, p2, game } = sweep;
  const tBoneCard = p1.hand(tBone);
  // P2 plays the Clashground; the counter-play window opens for P1.
  p1.endTurn();
  p2.passRound();
  p2.play(ground);
  p1.activate(tBoneCard, 0);
  p2.passRound();
  resolvePlay(sweep, "yes");
  // T-Bone spent itself; the Clashground never entered play.
  expect(tBoneCard.zone).toBe("oblivion");
  expect(p2.inst(ground).zone).toBe("hand");
  void game;
  p2.endTurn();
  p1.passRound();
});

it("ac-ac1-076 T-Bone, the Vindictive: the counter gate rejects non-Clashground plays", () => {
  const tBone = official("ac-ac1-076");
  const other = VANILLA_CLASH;
  const sweep = startSweep(planSweep([tBone]), planSweep([other]));
  const { p1, p2 } = sweep;
  const tBoneCard = p1.hand(tBone);
  p1.endTurn();
  p2.passRound();
  p2.play(other);
  expect(p1.activateFail(tBoneCard, 0)).toContain("condition");
  p1.passRound();
  resolvePlay(sweep, "no");
  p2.endTurn();
  p1.passRound();
});

it("ac-ac1-076 T-Bone (official errata): accepting sends T-Bone to Oblivion and the Clashground never enters play", () => {
  // Errata (alphaclashtcg.com/banerrata, retrieved 2026-09-20): "return the
  // Clashground being played to its owner's hand. It does not enter play" —
  // so the Clashground's Enter triggers never fire.
  const tBone = officialSweep("ac-ac1-076");
  const denver = officialSweep("ac-ac1-001"); // Trigger - Enter: optional draw two.
  if (!tBone || !denver) throw new Error("Missing cards");
  const sweep = startSweep(planSweep([tBone]), planSweep([denver]));
  const { p1, p2, game } = sweep;
  const tBoneCard = p1.hand(tBone);
  p1.endTurn();
  p2.passRound();
  const denverCard = p2.play(denver);
  const handBeforeResolution = p2.handCount();
  // Accept the optional send: T-Bone to Oblivion, Denver back to P2's hand.
  p1.activate(tBoneCard, 0);
  p2.passRound();
  resolvePlay(sweep, "yes");
  expect(game.zone(tBoneCard)).toBe("oblivion");
  expect(game.zone(denverCard)).toBe("hand");
  // The Enter draw never prompted: Denver was never in play.
  expect(game.state.pendingChoices.length).toBe(0);
  expect(p2.handCount()).toBe(handBeforeResolution + 1);
  p2.endTurn();
  p1.passRound();
});

it("ac-ac1-076 T-Bone (official errata): declining lets the Clashground enter and its Enter trigger prompt", () => {
  const tBone = officialSweep("ac-ac1-076");
  const denver = officialSweep("ac-ac1-001");
  if (!tBone || !denver) throw new Error("Missing cards");
  const sweep = startSweep(planSweep([tBone]), planSweep([denver]));
  const { p1, p2, game } = sweep;
  const tBoneCard = p1.hand(tBone);
  p1.endTurn();
  p2.passRound();
  const denverCard = p2.play(denver);
  const handBeforeResolution = p2.handCount();
  // Decline the optional send: the window closes and Denver resolves.
  p1.activate(tBoneCard, 0);
  p2.passRound();
  resolvePlay(sweep, "no");
  expect(game.zone(tBoneCard)).toBe("hand");
  expect(game.zone(denverCard)).toBe("clashground");
  // Denver's optional Enter draw was prompted and declined by resolvePlay.
  expect(p2.handCount()).toBe(handBeforeResolution);
  p2.endTurn();
  p1.passRound();
});

it("ac-ac1-102 Torque, Redirecting Damage: Defeat draws, and obstructor power boosts this clash", () => {
  const torque = official("ac-ac1-102");
  const webber = official("ac-ac1-005"); // 2/2 alpha-hunter
  const sweep = startSweep(planSweep([torque]), planSweep([webber]));
  const { p1, p2, game } = sweep;
  const torqueCard = playFromP1(sweep, torque);
  const baseAtk = p1.atk(torqueCard);
  const handBeforeClash = p1.handCount();
  p1.endTurn();
  p2.passRound(); // leave the Resource Step
  const webberCard = p2.play(webber);
  resolvePlay(sweep, "no");
  p2.endTurn();
  p1.passRound();
  // Torque swings at the Contender; P2 obstructs with the ready Webber.
  p1.attack(torqueCard, p2.contender());
  resolvePlay(sweep, "no");
  p2.obstruct([webberCard]);
  // "an amount equal to the total attack power of all cards obstructing it".
  expect(p1.atk(torqueCard)).toBe(baseAtk + 2);
  game.clashToDamage();
  drainChoices(game, "no");
  // Torque defeated (1 defense vs 2): its Defeat trigger drew one card on
  // top of the turn-start draw.
  expect(torqueCard.zone).toBe("oblivion");
  expect(p1.handCount()).toBe(handBeforeClash + 2);
});

it("ac-ac1-105 Torque, Energy Overflowing: Attack damages its Contender; obstructors burn", () => {
  const torque = official("ac-ac1-105");
  const webber = official("ac-ac1-005");
  const sweep = startSweep(planSweep([torque]), planSweep([webber]));
  const { p1, p2, game } = sweep;
  const torqueCard = playFromP1(sweep, torque);
  expect(p1.contender().phaseDamage).toBe(0);
  p1.endTurn();
  p2.passRound(); // leave the Resource Step
  const webberCard = p2.play(webber);
  resolvePlay(sweep, "no");
  p2.endTurn();
  p1.passRound();
  // Trigger - Attack: "Deal one damage to your Contender."
  const contenderDamageBefore = p1.contender().phaseDamage;
  p1.attack(torqueCard, p2.contender());
  resolvePlay(sweep, "no");
  expect(p1.contender().phaseDamage).toBe(contenderDamageBefore + 1);
  const obstructorDfn = p2.dfn(webberCard);
  p2.obstruct([webberCard]);
  // Each obstructing Clash card takes one damage as the trigger resolves.
  expect(p2.dfn(webberCard)).toBe(obstructorDfn - 1);
  game.clashToDamage();
  drainChoices(game, "no");
});

function alphaAsterScenario(id: string): void {
  const aster = official(id);
  const probe = official("ac-ac1-027"); // dies in the mass sweep
  const shadowlight = official("ac-ac1-052"); // P1's searched card (static guard)
  const warcry = official("ac-ac1-058"); // P2's searched card
  const p1Plan = planSweep([probe, aster]);
  const p1Deck = [...p1Plan.deck];
  const shadowlightSlot = p1Deck.findIndex((entry) => entry.id === shadowlight.id);
  if (shadowlightSlot >= 0) p1Deck[shadowlightSlot] = shadowlight;
  else p1Deck[p1Deck.length - 1] = shadowlight;
  const p2Plan = planSweep([VANILLA_CLASH]);
  const p2Deck = [...p2Plan.deck];
  p2Deck[p2Deck.length - 1] = warcry;
  const sweep = startSweep({ ...p1Plan, deck: p1Deck }, { ...p2Plan, deck: p2Deck });
  const { p1, p2, game } = sweep;
  const probeCard = playFromP1(sweep, probe);
  // P2 keeps a Clash card to lose in the sweep as well.
  p1.endTurn();
  p2.passRound();
  const p2Card = p2.play(VANILLA_CLASH);
  resolvePlay(sweep, "no");
  p2.endTurn();
  p1.passRound();
  setDeckTop(sweep, "player-one", [shadowlight]);
  setDeckTop(sweep, "player-two", [warcry]);
  playFromP1(sweep, aster);
  // Every other Clash card went to Oblivion, both sides.
  expect(probeCard.zone).toBe("oblivion");
  expect(p2Card.zone).toBe("oblivion");
  // Each player searched an (Alpha symbol) Clash card into play.
  expect(copiesIn(sweep, "player-one", shadowlight, "clash")).toBe(1);
  const shadowlightCard = p1.instances(shadowlight).find((instance) => instance.zone === "clash");
  expect(shadowlightCard?.ready).toBe(true);
  expect(copiesIn(sweep, "player-two", warcry, "clash")).toBe(1);
  const warcryCard = p2.instances(warcry).find((instance) => instance.zone === "clash");
  if (!shadowlightCard || !warcryCard) throw new Error("Search entries missing");
  // "Cards that enter play this way lose all effects and abilities":
  // Shadowlight's "can't be obstructed by (Alpha symbol) Clash cards" is
  // gone — the Alpha Warcry obstructs legally.
  p1.attack(shadowlightCard, p2.contender());
  resolvePlay(sweep, "no");
  p2.obstruct([warcryCard]);
  game.clashToDamage();
  drainChoices(game, "no");
  // Keywords ride on the definition.
  const asterCard = p1.inst(aster);
  const asterKeywords = effectiveKeywords(game.state, asterCard.instanceId);
  expect(asterKeywords).toContain("irrefutable");
  expect(asterKeywords).toContain("observant");
  expect(asterKeywords).toContain("unrivaled");
}

it("ac-ac1-122 Alpha Aster, Giver of All: board sweep, double search, suppressed entries", () => {
  alphaAsterScenario("ac-ac1-122");
});

it("ac-ac1-123 Alpha Aster, Giver of All (Alpha Rare): same mass-entry behavior", () => {
  alphaAsterScenario("ac-ac1-123");
});

it("ac-ac1-p01 Magnate, the Tyrant: Exclusive and Flight print, Enter strips an Accessory and arms Alpha allies", () => {
  const tyrant = official("ac-ac1-p01");
  const ally = official("ac-ac1-028"); // Alpha affiliation, benefits from the arm
  const sweep = startSweep(planSweep([ally, tyrant, VANILLA_ACCESSORY]));
  const { p1, game } = sweep;
  expect(tyrant.keywords ?? []).toContain("exclusive");
  expect(tyrant.keywords ?? []).toContain("flight");
  const allyCard = playFromP1(sweep, ally);
  const baseAtk = p1.atk(allyCard);
  const baseDfn = p1.dfn(allyCard);
  const accessoryCard = playFromP1(sweep, VANILLA_ACCESSORY);
  playFromP1(sweep, tyrant, { target: accessoryCard, answer: "yes" });
  // The targeted Accessory went to Oblivion; the other (Alpha symbol) Clash
  // card is armed +1/+0 until end of turn. The Tyrant itself is excluded.
  expect(accessoryCard.zone).toBe("oblivion");
  expect(p1.atk(allyCard)).toBe(baseAtk + 1);
  expect(p1.dfn(allyCard)).toBe(baseDfn);
  const tyrantCard = p1.inst(tyrant);
  expect(game.state.cards[tyrantCard.instanceId].zone).toBe("clash");
  expect(p1.atk(tyrantCard)).toBe(tyrant.attack ?? 0);
  p1.endTurn();
  sweep.p2.passRound();
  sweep.p2.endTurn();
  p1.passRound();
  expect(p1.atk(allyCard)).toBe(baseAtk);
  expect(p1.dfn(allyCard)).toBe(baseDfn);
});
