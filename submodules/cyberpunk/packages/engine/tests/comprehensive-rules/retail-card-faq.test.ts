import { getStructuredCardBySlug } from "@tcg/cyberpunk-cards";
import type { CardClassification } from "@tcg/cyberpunk-types";
import { describe, expect, it } from "vite-plus/test";
import { getEffectivePower, getEffectiveRules } from "../../src/active-effects/index.ts";
import { resolveTarget } from "../../src/effects/target-resolver.ts";
import {
  CYBERPUNK_SNAPSHOT_SCHEMA_VERSION,
  migrateCyberpunkSnapshotState,
} from "../../src/state/snapshot-migration.ts";
import { CyberpunkTestEngine, P1, P2 } from "../../src/testing/index.ts";

function card(slug: string) {
  const definition = getStructuredCardBySlug(slug);
  if (!definition) throw new Error(`Missing retail card: ${slug}`);
  return definition;
}

const operator = card("field-operator");
const corpo = card("corpo-security");
const floor = card("floor-it");
const v = card("v-corporate-exile");
const cab = card("delamain-cab");

describe("Resolving as much as possible (CR 10.2.1, 10.7)", () => {
  it.each([
    "afterparty-at-lizzie-s",
    "bonnie-and-clyde",
    "industrial-assembly",
    "memory-relapse",
    "peace-offering",
    "trust-no-one",
  ])("%s resolves on an empty board without a target", (slug) => {
    const program = card(slug);
    if (program.cost == null) throw new Error(`Missing printed cost for ${slug}`);
    const e = CyberpunkTestEngine.createWithFixture(
      {
        hand: [program],
        eddies: program.cost,
        gigArea: [],
      },
      { gigArea: [] },
    );
    expect(e.getGigCount(P1) + e.getGigCount(P2)).toBe(0);
    expect(e.getCardsInZone("field", P2)).toHaveLength(0);
    e.playCard(program, { as: P1 });
    e.expectNoPendingChoice();
    expect(e.getEddies(P1)).toBe(0);
    expect(e.getCard(program, "trash", P1)).toBeDefined();
    expect(e.getHandCount(P1)).toBe(0);
  });

  it("Floor It can choose a zero-power rival Unit and still draws", () => {
    const target = card("sketchy-ripper");
    const e = CyberpunkTestEngine.createWithFixture(
      { hand: [floor], eddies: 1, deck: [operator] },
      { field: [target, corpo] },
      { preserveDeckOrder: true },
    );
    const id = e.findCardId(target, "field", P2);
    expect(getEffectivePower(e.getState(), id)).toBe(0);
    e.playCard(floor, { as: P1 });
    e.resolveEffectTarget(target, { as: P1 });
    e.expectNoPendingChoice();
    expect(getEffectivePower(e.getState(), id)).toBe(0);
    expect(e.getCard(operator, "hand", P1)).toBeDefined();
  });

  it("Over the Edge cannot use a d20 still in the Fixer area", () => {
    const program = card("over-the-edge");
    const target = card("sketchy-ripper");
    const e = CyberpunkTestEngine.createWithFixture(
      { hand: [program], eddies: 3, gigArea: [] },
      { field: [target] },
    );
    expect(e.getFixerDice(P1).some((die) => die.dieType === "d20")).toBe(true);
    e.playCard(program, { as: P1 });
    e.expectNoPendingChoice();
    expect(e.getCard(target, "field", P2)).toBeDefined();
  });

  it("Three Mouths requires at least one card even with a min Gig", () => {
    const program = card("three-mouths-one-desire");
    const e = CyberpunkTestEngine.createWithFixture(
      {
        hand: [program],
        deck: [cab, operator, corpo],
        eddies: 2,
        gigArea: [{ dieType: "d4", faceValue: 1 }],
      },
      {},
      { preserveDeckOrder: true },
    );
    e.playCard(program, { as: P1 });
    const choice = e.getPrompt(P1).choice;
    if (choice?.type !== "scry") throw new Error("Expected a search");
    expect(choice.payload.destinations[0]).toMatchObject({ min: 1, max: 2 });
    expect(e.expectFailure(() => e.resolveScryTo("hand", [], { as: P1 })).success).toBe(false);
    e.resolveScryTo("hand", [cab], { as: P1 });
    e.expectNoPendingChoice();
    expect(e.getCard(cab, "hand", P1)).toBeDefined();
  });
});

describe("Gear and host (CR 11.9.4–11.9.5)", () => {
  it.each([
    "adrenaline-converter",
    "arasaka-emergency-radioport",
    "deadman-transmitter",
    "dying-night-v-s-pistol",
    "mantis-blades",
    "zetatech-berserk",
  ])("%s keeps its tags separate from both hosts", (slug) => {
    const gear = card(slug);
    const e = CyberpunkTestEngine.createWithFixture({
      field: [{ card: corpo, attachedGears: [gear] }],
      legendArea: [{ card: v, faceDown: false, attachedGears: [gear] }],
    });
    const tags = gear.classifications.filter(
      (tag) => !corpo.classifications.includes(tag) && !v.classifications.includes(tag),
    );
    expect(tags.length).toBeGreaterThan(0);
    const host = e.findCardId(corpo, "field", P1);
    const legend = e.findCardId(v, "legendArea", P1);
    const select = (classifications: CardClassification[]) =>
      resolveTarget(
        {
          selector: "card",
          controller: "friendly",
          zones: ["field", "legendArea"],
          classifications,
        },
        {
          state: e.getState(),
          sourcePlayerId: P1,
          sourceCardId: host,
          abilityIndex: 0,
          boundTargets: {},
          contextTargets: {},
        },
      );
    expect(select(["Corpo"])).toEqual(expect.arrayContaining([host, legend]));
    const tagged = select(tags);
    expect(tagged).toHaveLength(2);
    expect(tagged).not.toContain(host);
    expect(tagged).not.toContain(legend);
  });
});

describe("Attack permissions and snapshots", () => {
  it("Goro retains his resolved bonus when a Legend is turned face-down", () => {
    const goro = card("goro-takemura-losing-his-way");
    const e = CyberpunkTestEngine.createWithFixture(
      {
        field: [{ card: goro, hasLag: false }],
        legendArea: [{ card: v, faceDown: false }],
      },
      { gigArea: [{ dieType: "d6", faceValue: 1 }] },
    );
    const id = e.findCardId(goro, "field", P1);
    e.attackRival(goro, { as: P1 });
    const bonus = getEffectivePower(e.getState(), id);
    expect(bonus).toBe(goro.power! + 5);
    e.judgeSetCardMeta(v, { faceDown: true }, { as: P1 });
    expect(e.getCard(v, "legendArea", P1).meta.faceDown).toBe(true);
    expect(getEffectivePower(e.getState(), id)).toBe(bonus);
  });

  it("Goro gets no bonus with no friendly Legends", () => {
    const goro = card("goro-takemura-losing-his-way");
    const e = CyberpunkTestEngine.createWithFixture(
      { field: [{ card: goro, hasLag: false }], legendArea: [] },
      { gigArea: [{ dieType: "d6", faceValue: 2 }] },
    );
    expect(e.getCardsInZone("legendArea", P1)).toHaveLength(0);
    e.attackRival(goro, { as: P1 });
    expect(getEffectivePower(e.getState(), e.findCardId(goro, "field", P1))).toBe(goro.power);
  });

  it("Jacked-In Voodoo Boy attacks with Adrenaline after a prior Program", () => {
    const boy = card("jacked-in-voodoo-boy");
    const gear = card("adrenaline-converter");
    const e = CyberpunkTestEngine.createWithFixture(
      {
        hand: [floor, boy, gear],
        deck: [corpo],
        eddies: 12,
      },
      {
        gigArea: [
          { dieType: "d4", faceValue: 2 },
          { dieType: "d6", faceValue: 4 },
        ],
      },
    );
    e.playCard(floor, { as: P1 });
    e.playCard(boy, { as: P1 });
    e.attachGear(gear, boy, { as: P1 });
    expect(e.attackRival(boy, { as: P1 }).success).toBe(true);
  });

  it("Nadia can attack after the Rival overtakes her in Gigs", () => {
    const nadia = card("nadia-fighting-through-grief");
    const e = CyberpunkTestEngine.createWithFixture(
      { hand: [nadia], eddies: 6, gigArea: [{ dieType: "d4", faceValue: 1 }] },
      { gigArea: [] },
    );
    e.playCard(nadia, { as: P1 });
    expect(e.expectFailure(() => e.attackRival(nadia, { as: P1 })).errorCode).toBe("LAG");
    e.judgeMoveGigToPlayer(e.findGigIdByType(P1, "d4"), P2, { as: P1 });
    expect(e.attackRival(nadia, { as: P1 }).success).toBe(true);
  });

  it.each(["sandayu-oda-hanako-s-guardian", "yorinobu-arasaka-steel-dragon"])(
    "%s grants no attack on a ready Unit",
    (slug) => {
      const source = card(slug);
      const oda = source.slug.startsWith("sandayu");
      const e = CyberpunkTestEngine.createWithFixture(
        {
          hand: oda ? [source] : [source, cab],
          eddies: 7,
        },
        {
          field: [
            { card: corpo, spent: false },
            { card: operator, spent: true },
          ],
        },
      );
      e.playCard(source, { as: P1 });
      if (!oda) e.resolveEffectTarget(cab, { as: P1 });
      const attacker = oda ? source : cab;
      expect(e.expectFailure(() => e.attackUnit(attacker, corpo, { as: P1 })).errorCode).toBe(
        "TARGET_READY",
      );
      expect(e.attackUnit(attacker, operator, { as: P1 }).success).toBe(true);
    },
  );
});

describe("Attack permissions and defeat effects", () => {
  it("Goro's missed Attack bonus does not appear when the last Legend turns face up", () => {
    const goro = card("goro-takemura-losing-his-way");
    const e = CyberpunkTestEngine.createWithFixture(
      {
        field: [{ card: goro, hasLag: false }],
        legendArea: [{ card: v, faceDown: true }],
      },
      { gigArea: [{ dieType: "d6", faceValue: 3 }] },
    );
    const id = e.findCardId(goro, "field", P1);
    e.attackRival(goro, { as: P1 });
    expect(getEffectivePower(e.getState(), id)).toBe(goro.power);
    e.judgeSetCardMeta(v, { faceDown: false }, { as: P1 });
    expect(e.getCard(v, "legendArea", P1).meta.faceDown).toBe(false);
    expect(getEffectivePower(e.getState(), id)).toBe(goro.power);
  });

  it("Johnny's played-turn permission combines with a later ready-Unit permission for a ROCKER", () => {
    const kerry = card("kerry-eurodyne-the-last-rockerboy");
    const johnny = card("johnny-silverhand-rocking-renegade");
    const gunpoint = card("gunpoint-diplomacy");
    const e = CyberpunkTestEngine.createWithFixture(
      {
        hand: [kerry, gunpoint],
        legendArea: [{ card: johnny, faceDown: false }],
        eddies: 10,
      },
      { field: [{ card: corpo, spent: false }] },
    );
    e.playCard(kerry, { as: P1 });
    e.activateAbility(johnny, 0, { as: P1 });
    expect(e.expectFailure(() => e.attackUnit(kerry, corpo, { as: P1 })).errorCode).toBe(
      "TARGET_READY",
    );
    e.playCard(gunpoint, { as: P1 });
    e.resolveEffectTarget(kerry, { as: P1 });
    expect(e.attackUnit(kerry, corpo, { as: P1 }).success).toBe(true);
  });

  it("Misty still cannot attack after Mox Inciters requires her to attack if able", () => {
    const misty = card("misty-olszewski-mender-of-broken-spirits");
    const inciters = card("mox-inciters");
    const e = CyberpunkTestEngine.createWithFixture(
      { hand: [inciters], eddies: 3 },
      { field: [{ card: misty, hasLag: false }] },
    );
    e.playCard(inciters, { as: P1 });
    e.resolveEffectTarget(misty, { as: P1 });
    e.skipToNextPlayerTurn(P1);
    expect(getEffectiveRules(e.getState(), e.findCardId(misty, "field", P2))).toContain(
      "mustAttack",
    );
    expect(e.expectFailure(() => e.attackRival(misty, { as: P2 })).errorCode).toBe("CANT_ATTACK");
    expect(e.getCard(misty, "field", P2).meta.spent).toBe(false);
  });

  it("Muamar protects against losing a fight but not a defeat effect in that fight", () => {
    const muamar = card("muamar-reyes-el-capitan");
    const zealots = card("maelstrom-zealots");
    const e = CyberpunkTestEngine.createWithFixture(
      {
        field: [{ card: operator, hasLag: false }],
        legendArea: [{ card: muamar, faceDown: true }],
        eddies: 1,
      },
      { field: [{ card: zealots, spent: true }] },
    );
    e.callLegend(muamar, { as: P1 });
    e.resolveChooseEffect("protect", { as: P1 });
    e.resolveEffectTarget(operator, { as: P1 });
    e.attackUnit(operator, zealots, { as: P1 });
    e.resolveFullFight({ as: P1 });
    expect(e.getCard(zealots, "trash", P2)).toBeDefined();
    expect(e.getCard(operator, "trash", P1)).toBeDefined();
  });

  it.each(["fight", "steal"])("Cyberpsychosis ignores an earlier %s", (action) => {
    const program = card("cyberpsychosis");
    const nomad = card("riding-nomad");
    const e = CyberpunkTestEngine.createWithFixture(
      {
        field: [{ card: nomad, hasLag: false, attachedGears: [card("mantis-blades")] }],
        hand: [program],
        eddies: 3,
      },
      { field: [{ card: operator, spent: true }], gigArea: [{ dieType: "d6", faceValue: 3 }] },
    );
    if (action === "fight") {
      e.attackUnit(nomad, operator, { as: P1 });
      e.resolveFullFight({ as: P1 });
      expect(e.getCard(operator, "trash", P2)).toBeDefined();
    } else {
      e.attackRival(nomad, { as: P1 });
      e.resolveFullSteal({ as: P1 });
      expect(e.getEvents("gigStolen")).toHaveLength(1);
    }
    const host = e.findCardId(nomad, "field", P1);
    const power = getEffectivePower(e.getState(), host);
    e.playCard(program, { as: P1 });
    e.resolveEffectTarget(nomad, { as: P1 });
    expect(getEffectivePower(e.getState(), host)).toBe(power + 3);
    e.completeTurn({ as: P1 });
    expect(e.getCard(nomad, "field", P1).instanceId).toBe(host);
  });

  it.each(["Modded Kusanagi", "Cyberpsychosis"])(
    "resolves %s first at end of turn and leaves the Unit and Gear in that zone",
    (name) => {
      const bike = card("modded-kusanagi");
      const program = card("cyberpsychosis");
      const gear = card("mantis-blades");
      const e = CyberpunkTestEngine.createWithFixture(
        {
          field: [{ card: bike, hasLag: false, attachedGears: [gear] }],
          hand: [program],
          eddies: 3,
        },
        { field: [{ card: operator, spent: true }] },
      );
      e.playCard(program, { as: P1 });
      e.resolveEffectTarget(bike, { as: P1 });
      e.attackUnit(bike, operator, { as: P1 });
      e.resolveFullFight({ as: P1 });
      e.completeTurn({ as: P1 });
      const choice = e.getState().G.turnMetadata.pendingChoice;
      if (choice?.type !== "chooseTrigger") throw new Error("Expected both end-of-turn triggers");
      expect(choice.payload.options).toHaveLength(2);
      const first = choice.payload.options.find((option) => option.cardName === name);
      if (!first) throw new Error(`Missing ${name} trigger`);
      expect(
        e.executeMove("resolveTrigger", { args: { triggerId: first.triggerId } }, P1).success,
      ).toBe(true);
      e.expectNoPendingChoice();
      const zone = name === bike.displayName ? "hand" : "trash";
      expect(e.getCard(bike, zone, P1)).toBeDefined();
      expect(e.getCard(gear, zone, P1)).toBeDefined();
      expect(e.getActivePlayerId()).toBe(P2);
    },
  );
});

describe("First qualifying steal of the turn", () => {
  it("Gorilla Arms triggers only once for a simultaneous two-Gig steal", () => {
    const arms = card("gorilla-arms");
    const wrecker = card("animals-wrecker");
    const e = CyberpunkTestEngine.createWithFixture(
      { field: [{ card: wrecker, attachedGears: [arms], hasLag: false }], gigArea: [] },
      {
        gigArea: [
          { dieType: "d4", faceValue: 1 },
          { dieType: "d6", faceValue: 2 },
          { dieType: "d8", faceValue: 3 },
          { dieType: "d10", faceValue: 4 },
        ],
      },
    );
    const [one, two, three] = e.getGigDice(P2);
    e.attackRival(wrecker, { as: P1 });
    e.resolveAttack({ as: P1 });
    e.resolveAttack({ as: P2, pass: true });
    e.resolveAttack({ as: P1, gigIdsToSteal: [one!.id, two!.id] });
    expect(e.getEvents("gigStolen").map((event) => event.dieId)).toEqual([one!.id, two!.id]);
    expect(
      e
        .getEvents("effectTriggered")
        .filter((event) => event.sourceCardId === e.findCardId(arms, "field", P1)),
    ).toHaveLength(1);
    e.resolveEffectTargetIds([three!.id], { as: P1 });
    e.expectNoPendingChoice();
    expect(e.getEvents("gigStolen")).toHaveLength(3);
    expect(e.getGigCount(P1)).toBe(3);
    expect(e.getGigCount(P2)).toBe(1);
  });

  it.each(["late entry", "same copy", "second copy"])(
    "Rogue cannot ready Eddies for a second qualifying steal (%s)",
    (scenario) => {
      const rogue = card("rogue-amendiares-queen-of-the-afterlife");
      const nomad = card("riding-nomad");
      const e = CyberpunkTestEngine.createWithFixture(
        {
          field: [
            { card: operator, hasLag: false },
            { card: nomad, hasLag: false },
            ...(scenario === "late entry" ? [] : [rogue]),
          ],
          hand: [rogue],
          eddies: 5,
          spentEddies: 4,
        },
        {
          gigArea: [
            { dieType: "d4", faceValue: 1 },
            { dieType: "d6", faceValue: 2 },
          ],
        },
      );
      const first = e.findGigIdByType(P2, "d4");
      e.attackRival(operator, { as: P1 });
      e.resolveAttack({ as: P1 });
      e.resolveAttack({ as: P2, pass: true });
      e.resolveAttack({ as: P1, gigIdsToSteal: [first] });
      expect(e.getEddies(P1)).toBe(scenario === "late entry" ? 5 : 7);
      if (scenario !== "same copy") e.playCard(rogue, { as: P1 });
      const before = e.getEddies(P1);
      e.attackRival(nomad, { as: P1 });
      e.resolveFullSteal({ as: P1 });
      e.expectNoPendingChoice();
      expect(e.getEvents("gigStolen")).toHaveLength(2);
      expect(e.getEddies(P1)).toBe(before);
    },
  );
});

it.each(["rogue-amendiares-preem-solo", "royce-psycho-on-the-edge"])(
  "%s leaves equipped Gear in the trash when defeated",
  (slug) => {
    const legend = card(slug);
    const gear = card("mantis-blades");
    const wrecker = card("animals-wrecker");
    const e = CyberpunkTestEngine.createWithFixture(
      { legendArea: [{ card: legend, faceDown: false }], hand: [gear], eddies: 12 },
      { field: [{ card: wrecker, spent: true, powerModifier: 6 }] },
    );
    const id = e.findCardId(legend, "legendArea", P1);
    expect(e.executeMove("goSolo", { args: { cardId: id } }, P1).success).toBe(true);
    e.attachGear(gear, legend, { as: P1 });
    e.attackUnit(legend, wrecker, { as: P1 });
    e.resolveFullFight({ as: P1 });
    expect(e.getCard(legend, "removedFromGame", P1)).toBeDefined();
    expect(e.getCard(gear, "trash", P1)).toBeDefined();
  },
);

describe("Pending card effects", () => {
  it("Jackie in the field can replace a different Unit's defeat when Adam defeats all other Units", () => {
    const jackie = card("jackie-welles-mama-s-favorite");
    const adam = card("adam-smasher-metal-over-meat");
    const e = CyberpunkTestEngine.createWithFixture(
      { field: [operator, { card: jackie, faceDown: false }], eddies: 1 },
      { hand: [adam], eddies: 9 },
      { activePlayerId: P2 },
    );
    const protectedId = e.findCardId(operator, "field", P1);
    const jackieId = e.findCardId(jackie, "field", P1);
    e.playCard(adam, { as: P2 });
    expect(e.getState().G.turnMetadata.pendingChoice).toMatchObject({
      type: "redirectDefeat",
      chooserId: P1,
      payload: { protectedCardId: protectedId, replacementCardId: jackieId },
    });
    e.applyRedirectDefeat({ as: P1 });
    e.expectNoPendingChoice();
    expect(e.getEddies(P1)).toBe(0);
    expect(e.getCard(operator, "field", P1).instanceId).toBe(protectedId);
    expect(e.getCard(jackie, "removedFromGame", P1).instanceId).toBe(jackieId);
    expect(e.getEvents("cardDefeated").filter((event) => event.cardId === jackieId)).toHaveLength(
      1,
    );
  });

  it("Lizzy finishes and bottom-decks her Program before the other pending Play trigger", () => {
    const lizzy = card("lizzy-wizzy-delicate-weapon");
    const jackie = card("jackie-welles-pour-one-out-for-me");
    const e = CyberpunkTestEngine.createWithFixture(
      {
        legendArea: [{ card: jackie, faceDown: false }],
        hand: [lizzy],
        trash: [floor],
        deck: [operator, cab],
        eddies: 5,
        gigArea: [{ dieType: "d4", faceValue: 3 }],
      },
      { field: [corpo] },
      { preserveDeckOrder: true },
    );
    e.playCard(lizzy, { as: P1 });
    const pending = e.getState().G.turnMetadata.pendingChoice;
    if (pending?.type !== "chooseTrigger") throw new Error("Missing simultaneous Play triggers");
    const first = pending.payload.options.find((option) => option.cardName === lizzy.displayName);
    const other = pending.payload.options.find((option) => option.cardName === jackie.displayName);
    if (!first || !other) throw new Error("Expected Lizzy and Jackie");
    expect(
      e.executeMove("resolveTrigger", { args: { triggerId: first.triggerId } }, P1).success,
    ).toBe(true);
    e.resolveEffectTarget(floor, {
      as: P1,
      zone: "trash",
      allowPendingChoice: true,
      reason: "Floor It must resolve before Jackie",
    });
    expect(e.getCard(floor, "resolving", P1)).toBeDefined();
    expect(
      e.executeMove("resolveTrigger", { args: { triggerId: other.triggerId } }, P1).success,
    ).toBe(false);
    e.resolveEffectTarget(corpo, {
      as: P1,
      allowPendingChoice: true,
      reason: "Jackie can now choose a friendly Gig",
    });
    expect(e.getCard(operator, "hand", P1)).toBeDefined();
    expect(e.getCardsInZone("deck", P1).at(-1)?.definitionId).toBe(floor.id);
    expect(e.getCardsInZone("trash", P1)).toHaveLength(0);
    e.resolveEffectTargetIds([e.findGigIdByType(P1, "d4")], {
      as: P1,
      allowPendingChoice: true,
      reason: "Jackie adjusts this Gig",
    });
    e.resolveAdjustGig(1, { as: P1 });
    e.expectNoPendingChoice();
    expect(e.getCard(cab, "hand", P1)).toBeDefined();
  });

  it("Zetatech Faceplate still adjusts a Gig after Panam moves it off its spent host", () => {
    const panam = card("panam-palmer-nomad-cavalry");
    const gear = card("zetatech-faceplate");
    const e = CyberpunkTestEngine.createWithFixture({
      field: [{ card: operator, spent: true }],
      eddies: 2,
      legendArea: [{ card: panam, faceDown: false, attachedGears: [gear] }],
      gigArea: [{ dieType: "d6", faceValue: 2 }],
    });
    e.activateAbility(panam, 0, { as: P1 });
    e.resolveEffectTarget(gear, {
      as: P1,
      allowPendingChoice: true,
      reason: "Faceplate triggered on Panam's spend",
    });
    expect(e.getCard(operator, "field", P1).meta).toMatchObject({
      spent: false,
      attachedGearIds: [e.findCardId(gear, "field", P1)],
    });
    e.resolveEffectTargetIds([e.findGigIdByType(P1, "d6")], {
      as: P1,
      allowPendingChoice: true,
      reason: "Faceplate still needs the new value",
    });
    e.resolveAdjustGig(3, { as: P1 });
    expect(e.getGigValue(P1)).toBe(3);
    e.expectNoPendingChoice();
  });

  it("La Llorona can block after another Blocker redirects the attack", () => {
    const ghost = card("la-llorona-ghost-of-the-past");
    const nomad = card("riding-nomad");
    const e = CyberpunkTestEngine.createWithFixture(
      { field: [ghost, corpo] },
      { field: [{ card: nomad, hasLag: false }] },
      { activePlayerId: P2 },
    );
    e.attackRival(nomad, { as: P2 });
    e.resolveAttack({ as: P2 });
    e.useBlocker(corpo, { as: P1 });
    expect(e.getAttackState()?.defenderId).toBe(e.findCardId(corpo, "field", P1));
    e.useBlocker(ghost, { as: P1 });
    expect(e.getAttackState()?.defenderId).toBe(e.findCardId(ghost, "field", P1));
    expect(e.getCard(ghost, "field", P1).meta.spent).toBe(true);
  });

  it("Riot Shield does not force the Rival to Go Solo despite enough Eddies", () => {
    const jackie = card("jackie-welles-mama-s-favorite");
    const e = CyberpunkTestEngine.createWithFixture(
      { field: [{ card: operator, attachedGears: [card("riot-shield")] }] },
      { legendArea: [{ card: jackie, faceDown: false }], eddies: 9 },
      { activePlayerId: P2 },
    );
    expect(e.getPrompt(P2).availableMoves.some((move) => move.moveId === "goSolo")).toBe(true);
    expect(e.completeTurn({ as: P2 }).success).toBe(true);
    expect(e.getCard(jackie, "legendArea", P2)).toBeDefined();
    expect(e.getEddies(P2)).toBe(9);
  });
});

it("Saul's attacking bonus counts for Rogue even after the attacker and the Gig change", () => {
  const saul = card("saul-bright-stormrider");
  const rogue = card("rogue-amendiares-queen-of-the-afterlife");
  const nomad = card("riding-nomad");
  const e = CyberpunkTestEngine.createWithFixture(
    {
      field: [saul, { card: operator, hasLag: false }, { card: nomad, hasLag: false }],
      hand: [rogue],
      eddies: 5,
    },
    {
      gigArea: [
        { dieType: "d6", faceValue: 3 },
        { dieType: "d4", faceValue: 2 },
      ],
    },
  );
  const first = e.findGigIdByType(P2, "d6");
  const id = e.findCardId(operator, "field", P1);
  e.attackRival(operator, { as: P1 });
  e.resolveAttack({ as: P1 });
  e.resolveAttack({ as: P2, pass: true });
  expect(e.getAttackState()?.step).toBe("steal");
  expect(getEffectivePower(e.getState(), id)).toBe(4);
  e.resolveAttack({ as: P1, gigIdsToSteal: [first] });
  expect(getEffectivePower(e.getState(), id)).toBe(2);
  e.judgeSetGigValue(first, 6, { as: P1 });
  const restored = CyberpunkTestEngine.fromState(
    migrateCyberpunkSnapshotState(e.getState(), CYBERPUNK_SNAPSHOT_SCHEMA_VERSION),
  );
  for (const game of [e, restored]) {
    expect(game.playCard(rogue, { as: P1 }).success).toBe(true);
    expect(game.attackRival(nomad, { as: P1 }).success).toBe(true);
    game.resolveFullSteal({ as: P1 });
    expect(game.getEddies(P1)).toBe(0);
  }
  expect(e.getEvents("gigStolen")).toHaveLength(2);
  expect(restored.getEvents("gigStolen")).toHaveLength(1);
});

it("Rogue Preem Solo triggers on the Gig she steals herself", () => {
  const rogue = card("rogue-amendiares-preem-solo");
  const e = CyberpunkTestEngine.createWithFixture(
    { legendArea: [{ card: rogue, faceDown: false }], deck: [operator], eddies: 7 },
    { gigArea: [{ dieType: "d6", faceValue: 4 }] },
    { preserveDeckOrder: true },
  );
  const id = e.findCardId(rogue, "legendArea", P1);
  expect(e.executeMove("goSolo", { args: { cardId: id } }, P1).success).toBe(true);
  e.attackRival(rogue, { as: P1 });
  e.resolveFullSteal({ as: P1 });
  expect(e.getLastEvent("gigStolen")).toMatchObject({ sourceCardId: id });
  expect(e.getHandCount(P1)).toBe(1);
  expect(e.getCard(operator, "hand", P1)).toBeDefined();
});

it("Wakako can choose a min Gig and leave its value at one", () => {
  const wakako = card("wakako-okada-peace-and-harmony");
  const e = CyberpunkTestEngine.createWithFixture({
    legendArea: [{ card: wakako, faceDown: false }],
    gigArea: [{ dieType: "d4", faceValue: 1 }],
  });
  e.activateAbility(wakako, 1, { as: P1 });
  e.resolveEffectTargetIds([e.findGigIdByType(P1, "d4")], {
    as: P1,
    allowPendingChoice: true,
    reason: "Wakako needs the new value",
  });
  e.resolveAdjustGig(1, { as: P1 });
  e.expectNoPendingChoice();
  expect(e.getGigValue(P1)).toBe(1);
  expect(e.getCard(wakako, "legendArea", P1).meta.spent).toBe(true);
});
