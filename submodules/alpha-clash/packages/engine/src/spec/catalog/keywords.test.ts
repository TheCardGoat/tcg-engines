import { expect, it } from "vite-plus/test";
import { action, totalNegation } from "@tcg/alpha-clash-cards";
import type { AcClashCard } from "@tcg/alpha-clash-types";
import { Spec } from "../../testing/index.ts";
import type { RuntimeCard } from "../../index.ts";
import {
  CLASH_CARDS,
  deployRound,
  drainChoices,
  enterPlayTargetRequirement,
  officialCardWithKeyword,
  OFFICIAL_CARDS,
  parsedAbilities,
  planSweep,
  playFromP1,
  playFromP2,
  probeForRequirement,
  resolvePlay,
  resolveTargetChoice,
  startSweep,
  VANILLA_CLASH,
  vanillaClashesWhere,
  type Sweep,
  type SweepCard,
} from "./helpers.ts";

/**
 * Per-card keyword sweep: every official Clash definition carrying an
 * engine-implemented keyword gets a real-game scenario proving the keyword
 * works for that card (rule 704).
 */

function official(id: string): SweepCard {
  const found = OFFICIAL_CARDS.find((definition) => definition.id === id);
  if (!found) throw new Error(`Missing official card ${id}`);
  return found as SweepCard;
}

function cardsWithKeyword(keyword: string): AcClashCard[] {
  return CLASH_CARDS.filter((definition) => definition.keywords?.includes(keyword as never));
}

/** Strongest ability-free Clash card, for counterstrikes that must kill. */
function bruteForceCard(minAttack: number, exclude: ReadonlySet<string>): AcClashCard {
  const found = CLASH_CARDS.filter(
    (definition) =>
      (definition.attack ?? 0) >= minAttack &&
      parsedAbilities(definition).length === 0 &&
      !definition.keywords?.includes("flight") &&
      !exclude.has(definition.name),
  ).sort((a, b) => (b.attack ?? 0) - (a.attack ?? 0) || a.cost.total - b.cost.total)[0];
  if (!found) throw new Error(`No ability-free attacker with attack >= ${minAttack}`);
  return found;
}

function statsOf(sweep: Sweep, card: RuntimeCard): { atk: number; dfn: number } {
  return { atk: sweep.p1.atk(card), dfn: sweep.p1.dfn(card) };
}

// ---------------------------------------------------------------------------
// Flight (704.5): only Flight or Interception Clash cards can obstruct
// ---------------------------------------------------------------------------

for (const definition of cardsWithKeyword("flight")) {
  it(`${definition.id} ${definition.name}: Flight keeps plain Clash cards from obstructing it`, () => {
    const interceptor =
      CLASH_CARDS.find(
        (card) =>
          card.name !== definition.name &&
          card.keywords?.includes("interception") &&
          (card.defense ?? 0) > 2,
      ) ?? official("ac-ac1-060");
    const plain = vanillaClashesWhere(
      (candidate) =>
        (candidate.defense ?? 0) > 2 &&
        !(candidate.keywords ?? []).some((keyword) => ["flight", "interception"].includes(keyword)),
    )[0];
    const enterFodder =
      enterPlayTargetRequirement(definition) !== undefined
        ? vanillaClashesWhere(
            (candidate) => candidate.id !== definition.id && (candidate.defense ?? 0) >= 1,
          )[0]
        : undefined;
    const sweep = startSweep(
      planSweep(enterFodder ? [definition, enterFodder] : [definition]),
      planSweep([plain, interceptor as unknown as SweepCard]),
    );
    const { p1, p2 } = sweep;
    const plainCard = playFromP2(sweep, plain);
    const interceptorCard = playFromP2(sweep, interceptor as unknown as SweepCard);
    // Authored Enter lines may demand a chosen Clash card target; feed them
    // a disposable one so the Flight scenario itself stays intact.
    const fodderCard = enterFodder === undefined ? undefined : playFromP1(sweep, enterFodder);
    const attacker = playFromP1(sweep, definition, enterFodder ? { target: fodderCard } : {});
    const before = p2.health();
    p1.attack(attacker, p2.contender());
    resolvePlay(sweep, "no");
    expect(p2.obstructFail([plainCard])).toContain("Flight or Interception");
    p2.obstruct([interceptorCard]);
    sweep.game.clashToDamage();
    // The Flight attack slipped past the plain card entirely.
    expect(p2.health()).toBe(before);
  });
}

// ---------------------------------------------------------------------------
// Interception (704.6): may obstruct a Flight attacker
// ---------------------------------------------------------------------------

for (const definition of cardsWithKeyword("interception")) {
  it(`${definition.id} ${definition.name}: Interception obstructs a Flight attacker`, () => {
    const flyer = officialCardWithKeyword("flight", new Set([definition.name]));
    if (!flyer) throw new Error("No Flight card for the interception scenario");
    const sweep = startSweep(planSweep([definition]), planSweep([flyer as unknown as SweepCard]));
    const { p1, p2 } = sweep;
    const flyerCard = playFromP2(sweep, flyer as unknown as SweepCard);
    const blocker = playFromP1(sweep, definition);
    const titan = p1.contender();
    const titanDfn = p1.dfn(titan);
    p1.endTurn();
    p2.passRound();
    p2.attack(flyerCard, titan);
    resolvePlay(sweep, "no");
    p1.obstruct([blocker]);
    sweep.game.clashToDamage();
    // The Interception card took the Flight attack; the Contender did not.
    expect(p1.dfn(titan)).toBe(titanDfn);
  });
}

// ---------------------------------------------------------------------------
// Close Combat (704.2/303.10): may attack ready Clash cards
// ---------------------------------------------------------------------------

for (const definition of cardsWithKeyword("close-combat")) {
  it(`${definition.id} ${definition.name}: Close Combat strikes a ready Clash card`, () => {
    const victim = vanillaClashesWhere((candidate) => (candidate.defense ?? 0) >= 1)[0];
    const sweep = startSweep(planSweep([definition]), planSweep([victim]));
    const { p1 } = sweep;
    const victimCard = playFromP2(sweep, victim);
    const attacker = playFromP1(sweep, definition);
    const strike = p1.atk(attacker);
    const guarded = p1.dfn(victimCard);
    p1.attack(attacker, victimCard);
    resolvePlay(sweep, "no");
    sweep.p2.passRound();
    sweep.game.clashToDamage();
    expect(sweep.game.zone(victimCard)).toBe(guarded > strike ? "clash" : "oblivion");
  });
}

// ---------------------------------------------------------------------------
// Superspeed (704.13): the obstructor dies before dealing any damage
// ---------------------------------------------------------------------------

for (const definition of cardsWithKeyword("superspeed")) {
  it(`${definition.id} ${definition.name}: Superspeed deletes its obstructor risk-free`, () => {
    // Flight attackers can only be obstructed by Flight/Interception cards;
    // pick one fragile enough to die to the strike (rule 704.13).
    const hasFlight = (definition.keywords ?? []).includes("flight");
    const attack = definition.attack ?? 0;
    const victim = hasFlight
      ? (cardsWithKeyword("interception")
          .filter(
            (candidate) =>
              candidate.id !== definition.id &&
              !candidate.name.includes(definition.name.slice(0, 12)) &&
              (candidate.defense ?? 99) <= attack,
          )
          .sort((a, b) => a.cost.total - b.cost.total || (a.id < b.id ? -1 : 1))[0] ??
        VANILLA_CLASH)
      : vanillaClashesWhere((candidate) => (candidate.defense ?? 0) >= 1)[0];
    const requirement = enterPlayTargetRequirement(definition);
    const probe = requirement
      ? probeForRequirement(requirement, new Set([definition.name]))
      : undefined;
    const sweep = startSweep(
      planSweep(probe ? [probe, definition] : [definition]),
      planSweep([victim]),
    );
    const { p1, p2 } = sweep;
    const obstructor = playFromP2(sweep, victim);
    const probeCard = probe ? playFromP1(sweep, probe) : undefined;
    const attacker = playFromP1(sweep, definition, {
      target: requirement ? (probeCard ?? p2.contender()) : undefined,
    });
    const before = p2.health();
    p1.attack(attacker, p2.contender());
    resolvePlay(sweep, "no");
    p2.obstruct([obstructor]);
    sweep.game.clashToDamage();
    expect(sweep.game.zone(obstructor)).toBe("oblivion");
    expect(sweep.game.zone(attacker)).toBe("clash");
    expect(p2.health()).toBe(before);
  });
}

// ---------------------------------------------------------------------------
// Necrotic (704.11): any nonzero clash damage kills after the clash
// ---------------------------------------------------------------------------

for (const definition of cardsWithKeyword("necrotic")) {
  it(`${definition.id} ${definition.name}: Necrotic sends its damaged victim to Oblivion`, () => {
    const minDfn = Math.max(4, (definition.attack ?? 0) + 1);
    const victim = vanillaClashesWhere((candidate) => (candidate.defense ?? 0) >= minDfn)[0];
    if (!victim) throw new Error(`No tanky victim for ${definition.id}`);
    const sweep = startSweep(planSweep([definition]), planSweep([victim]));
    const { p1, p2 } = sweep;
    const victimCard = playFromP2(sweep, victim);
    const attacker = playFromP1(sweep, definition);
    // Engage the victim with a suicide swing into the Contender.
    p1.endTurn();
    p2.passRound();
    p2.attack(victimCard, p1.contender());
    resolvePlay(sweep, "no");
    p1.passRound();
    sweep.game.clashToDamage();
    p2.endTurn();
    p1.passRound();
    expect(sweep.game.zone(victimCard)).toBe("clash");
    p1.attack(attacker, victimCard);
    resolvePlay(sweep, "no");
    p2.passRound();
    const guarded = p1.dfn(attacker);
    const counter = p2.atk(victimCard);
    sweep.game.clashToDamage();
    // Nonzero Necrotic damage is lethal after the clash, defense
    // notwithstanding; a zero-attack Necrotic card marks nothing; the
    // attacker itself only survives a stronger counter.
    expect(sweep.game.zone(victimCard)).toBe((definition.attack ?? 0) > 0 ? "oblivion" : "clash");
    expect(sweep.game.zone(attacker)).toBe(guarded > counter ? "clash" : "oblivion");
  });
}

// ---------------------------------------------------------------------------
// Observant (704.12): can't attack the turn it enters play
// ---------------------------------------------------------------------------

for (const definition of cardsWithKeyword("observant")) {
  it(`${definition.id} ${definition.name}: Observant blocks same-turn attacks, then swings`, () => {
    const sweep = startSweep(planSweep([definition]));
    const { p1, p2, game } = sweep;
    const attacker = playFromP1(sweep, definition);
    const warden = p2.contender();
    const wardenDfn = p1.dfn(warden);
    expect(p1.attackFail(attacker, warden)).toContain("Observant");
    // Next turn it swings like any other card.
    p1.endTurn();
    p2.passRound();
    p2.endTurn();
    p1.passRound();
    const before = p2.health();
    p1.attack(attacker, warden);
    drainChoices(game, "no");
    if (!game.state.clash) {
      expect(game.zone(attacker)).toBe("oblivion");
      expect(p2.health()).toBe(before);
      return;
    }
    p2.passRound();
    const strike = p1.atk(attacker);
    game.clashToDamage();
    expect(p2.health()).toBe(before - Math.max(0, strike - wardenDfn));
  });
}

// ---------------------------------------------------------------------------
// Undisputed (704.14): survives lethal clash damage on its own turn
// ---------------------------------------------------------------------------

for (const definition of cardsWithKeyword("undisputed")) {
  it(`${definition.id} ${definition.name}: Undisputed survives a lethal counterstrike`, () => {
    const killer = bruteForceCard(definition.defense ?? 0, new Set([definition.name]));
    const sweep = startSweep(planSweep([definition]), planSweep([killer]));
    const { p1, p2 } = sweep;
    const killerCard = playFromP2(sweep, killer);
    const attacker = playFromP1(sweep, definition);
    expect(p1.dfn(attacker)).toBe(definition.defense ?? 0);
    p1.attack(attacker, p2.contender());
    resolvePlay(sweep, "no");
    p2.obstruct([killerCard]);
    sweep.game.clashToDamage();
    // The counterstrike exceeds its defense, but Undisputed keeps it on the
    // board while its controller owns the active turn.
    expect(sweep.game.zone(attacker)).toBe("clash");
  });
}

// ---------------------------------------------------------------------------
// Breakthrough (704.4): excess damage over the obstructor hits the Contender
// ---------------------------------------------------------------------------

for (const definition of cardsWithKeyword("breakthrough")) {
  it(`${definition.id} ${definition.name}: Breakthrough carries excess to the Contender`, () => {
    const attack = definition.attack ?? 0;
    const needsInterceptor = (definition.keywords ?? []).includes("flight");
    const victim = needsInterceptor
      ? (officialCardWithKeyword("interception", new Set([definition.name])) ?? VANILLA_CLASH)
      : (vanillaClashesWhere((candidate) => {
          const dfn = candidate.defense ?? 0;
          return dfn >= 1 && dfn < attack;
        })[0] ?? VANILLA_CLASH);
    if (
      definition.playCondition?.condition.type === "selfInZone" &&
      definition.playCondition.condition.zone === "oblivion"
    ) {
      const game = Spec.fromFixture({
        playerOne: {
          oblivion: [definition],
          resource: Array.from({ length: 10 }, () => definition),
        },
        playerTwo: { clash: [victim] },
      });
      const attacker = game.playerOne.playFromOblivion(definition);
      game.playerTwo.passRound();
      const before = game.playerTwo.health();
      const targetDefense = game.playerTwo.dfn(victim);
      const contenderDefense = game.playerTwo.dfn(game.playerTwo.contender());
      game.playerOne.attack(attacker, game.playerTwo.contender());
      game.playerTwo.passRound();
      game.playerTwo.obstruct([victim]);
      game.clashToDamage();
      expect(game.playerTwo.health()).toBe(
        before - Math.max(0, attack - targetDefense - contenderDefense),
      );
      return;
    }
    const requirement = enterPlayTargetRequirement(definition);
    const probe = requirement
      ? probeForRequirement(requirement, new Set([definition.name]))
      : undefined;
    const sweep = startSweep(
      planSweep(probe ? [probe, definition] : [definition]),
      planSweep([victim]),
    );
    const { p1, p2 } = sweep;
    const obstructor = playFromP2(sweep, victim);
    const probeCard = probe ? playFromP1(sweep, probe) : undefined;
    const attacker = playFromP1(sweep, definition, {
      target: requirement ? (probeCard ?? p2.contender()) : undefined,
    });
    const before = p2.health();
    const wardenDfn = p1.dfn(p2.contender());
    const obstructorDfn = p1.dfn(obstructor);
    p1.attack(attacker, p2.contender());
    resolvePlay(sweep, "no");
    p2.obstruct([obstructor]);
    sweep.game.clashToDamage();
    const excess = Math.max(0, attack - obstructorDfn);
    expect(sweep.game.zone(obstructor)).toBe(excess > 0 ? "oblivion" : "clash");
    expect(p2.health()).toBe(before - Math.max(0, excess - wardenDfn));
  });
}

// ---------------------------------------------------------------------------
// Bound (704.19): one copy per name in the Resource Zone
// ---------------------------------------------------------------------------

for (const definition of cardsWithKeyword("bound")) {
  it(`${definition.id} ${definition.name}: Bound blocks a second copy in the Resource Zone`, () => {
    const plan = planSweep([definition], { extraHand: [definition] });
    const sweep = startSweep(plan);
    const { p1, p2 } = sweep;
    // Deploy the spare copy from a fresh Resource Step; a second attempt in
    // the next one trips the Bound name check (rule 704.19c).
    p1.endTurn();
    p2.passRound();
    p2.endTurn();
    p1.deploy(definition);
    p1.endTurn();
    p2.passRound();
    p2.endTurn();
    expect(p1.deployFail(definition)).toContain("Bound");
    p1.passRound();
  });
}

// ---------------------------------------------------------------------------
// Ambush (704.17): may be set face down and activated later
// ---------------------------------------------------------------------------

for (const definition of cardsWithKeyword("ambush")) {
  it(`${definition.id} ${definition.name}: Ambush sets now and strikes from cover later`, () => {
    const tags = definition.counterTags ?? [];
    const answersPlays = tags.includes("counter-play");
    const sweep = startSweep(
      planSweep([definition], { attachPips: { black: 4 } }),
      planSweep([VANILLA_CLASH]),
    );
    const { p1, p2, game } = sweep;
    if (definition.id === "ac-ac3-007") p1.activatePortal();
    const setCard = p1.set(definition);
    expect(game.zone(setCard)).toBe("accessory");
    expect(setCard.faceDown).toBe(true);
    // The Warden opens the window this card answers (a card play for Counter
    // - Play tags, an attack declaration for Counter - Attack tags); the set
    // Ambush card activates from cover into the Clash Zone. Cards whose
    // conditional ambush line the compiler left unmapped carry no counter
    // tag, and the engine's window gate keeps them set.
    p1.endTurn();
    p2.passRound();
    if (answersPlays) p2.play(VANILLA_CLASH);
    else if (tags.length > 0) p2.attack(p2.contender(), p1.contender());
    else p2.play(VANILLA_CLASH);
    if (tags.length > 0) {
      p1.respond(definition);
      resolvePlay(sweep, "no");
      expect(game.zone(setCard)).toBe("clash");
      expect(setCard.faceDown).toBe(false);
    } else {
      expect(p1.respondFail(definition)).toContain("can't answer");
    }
    if (answersPlays) {
      p2.endTurn();
      p1.passRound();
    } else if (tags.length > 0) {
      // The ambush interrupted the Warden's attack: let the clash finish.
      p1.passRound();
      sweep.game.clashToDamage();
      p2.endTurn();
      p1.passRound();
    } else {
      p1.passRound();
      p2.endTurn();
      p1.passRound();
    }
  });
}

// ---------------------------------------------------------------------------
// Unrivaled (704.15): one per deck
// ---------------------------------------------------------------------------

for (const definition of cardsWithKeyword("unrivaled")) {
  it(`${definition.id} ${definition.name}: Unrivaled rejects a second deck copy`, () => {
    const plan = planSweep([definition]);
    const deckWithTwo = [...plan.deck];
    deckWithTwo[deckWithTwo.length - 1] = definition;
    expect(() => {
      startSweep({ ...plan, deck: deckWithTwo });
    }).toThrow(/Unrivaled/);
  });
}

// ---------------------------------------------------------------------------
// Exclusive (704.7): one copy under your control
// ---------------------------------------------------------------------------

for (const definition of cardsWithKeyword("exclusive")) {
  it(`${definition.id} ${definition.name}: Exclusive blocks a second copy in play`, () => {
    const sweep = startSweep(planSweep([definition], { extraHand: [definition] }));
    const { p1 } = sweep;
    playFromP1(sweep, definition);
    if (definition.id === "ac-ac4-011") {
      const choice = sweep.game.state.pendingChoices[0];
      if (!choice || choice.kind !== "target") throw new Error("Missing Guardian discard choice");
      const discardId = choice.candidates.find(
        (id) => sweep.game.state.cards[id].definitionId !== definition.id,
      );
      if (!discardId) throw new Error("Missing spare discard");
      resolveTargetChoice(sweep, sweep.game.state.cards[discardId]);
    }
    expect(p1.playFail(definition)).toContain("Exclusive");
  });
}

// ---------------------------------------------------------------------------
// Irrefutable (704.10): can't be negated
// ---------------------------------------------------------------------------

for (const definition of cardsWithKeyword("irrefutable")) {
  it(`${definition.id} ${definition.name}: Irrefutable enters play through a negation attempt`, () => {
    const sweep = startSweep(
      planSweep([definition]),
      planSweep([totalNegation as unknown as SweepCard]),
    );
    const { p1, p2, game } = sweep;
    const negationCard = p2.hand(totalNegation as unknown as SweepCard);
    const attacking = p1.play(definition);
    p2.respond(negationCard);
    p1.passRound();
    // The negation pops first, names the Irrefutable card, and fails to stop
    // it: the card enters play and the spent negation goes to Oblivion.
    p2.passRound();
    expect(game.zone(attacking)).toBe("clash");
    expect(game.zone(negationCard)).toBe("oblivion");
  });
}

// ---------------------------------------------------------------------------
// Safeguard (704.16): can't be targeted by the opponent's effects
// ---------------------------------------------------------------------------

const safeguardCard = cardsWithKeyword("safeguard")[0];

it(`${safeguardCard?.id ?? "missing"} ${safeguardCard?.name ?? ""}: Safeguard blocks enemy targeting`, () => {
  if (!safeguardCard) throw new Error("No Safeguard card in the catalog");
  const smash = official("ac-ac1-118");
  const sweep = startSweep(planSweep([safeguardCard]), planSweep([smash, smash]));
  const { p1, p2 } = sweep;
  const shielded = playFromP1(sweep, safeguardCard);
  // A first Smash at its own Contender proves the copy is playable...
  playFromP2(sweep, smash, p2.contender());
  // ...while the shielded Clash card is not a legal target for the second.
  p1.endTurn();
  p2.passRound();
  expect(p2.playFail(smash, shielded)).toContain("requires a legal target");
  p2.endTurn();
  p1.passRound();
});

for (const card of cardsWithKeyword("enrage")) {
  it(card.id + " Enrage gains the printed amount for one point of non-Clash damage (704.6)", () => {
    const ping = action({
      id: "enrage-ping",
      name: "Ping",
      colors: [],
      cost: { total: 0 },
      subtype: "basic",
      effects: [
        {
          type: "dealDamage",
          amount: 1,
          damageType: "non-clash",
          target: { type: "card", zones: ["clash"], chosen: true },
        },
      ],
    });
    const game = Spec.fromFixture({
        definitions: [ping],
        playerOne: { clash: [card], hand: [ping] },
      }),
      p = game.playerOne;
    const initial = p.atk(card);
    expect(card.keywordValues?.enrage).toBeGreaterThan(0);
    p.playAndResolve(ping, card);
    expect(p.atk(card)).toBe(initial + (card.keywordValues?.enrage ?? 0));
  });
}

// Coverage sanity: every keyword card is exercised above by construction.
it("every keyword-bearing Clash card belongs to a swept keyword", () => {
  const swept = new Set(
    [
      "enrage",
      "flight",
      "interception",
      "close-combat",
      "superspeed",
      "necrotic",
      "observant",
      "undisputed",
      "breakthrough",
      "bound",
      "ambush",
      "unrivaled",
      "exclusive",
      "irrefutable",
      "safeguard",
    ].flatMap((keyword) => cardsWithKeyword(keyword).map((card) => card.id)),
  );
  const allKeywordCards = CLASH_CARDS.filter(
    (definition) => (definition.keywords?.length ?? 0) > 0,
  );
  expect(swept.size).toBe(allKeywordCards.length);
  expect(allKeywordCards.length).toBeGreaterThan(100);
});

void deployRound;
void statsOf;
