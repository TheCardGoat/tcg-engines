import { tokens } from "./nexus-helpers.ts";
import { isMoveGuarded } from "../effects.ts";
import { expect, it } from "vite-plus/test";
import { getCard, hawk } from "@tcg/alpha-clash-cards";
import { stagedCardData } from "@tcg/alpha-clash-cards/review";
import { Spec } from "../testing/index.ts";
import { abilitiesForActivation, effectiveKeywords, keywordValue } from "../state.ts";
import {
  gallery,
  red,
  blue,
  green,
  black,
  white,
  roundTrip,
  select,
  settle,
  resolve,
  triggers,
} from "./nexus-helpers.ts";

// CR 8.0, Appendix B. Exercise on the host to catch a grant accidentally
// put on the attachment or an attachment mistaken for its host.
function granted(g: Spec) {
  const id = g.playerOne.contender().instanceId;
  return abilitiesForActivation(g.state, id).length - 1;
}
it("AC4-026 freezes the bonus on a chosen Clash at resolution, and sends only the Gem", () => {
  const card = getCard("ac-ac4-026"),
    hero = getCard("ac-ac4-001");
  const g = Spec.fromFixture({
    playerOne: {
      contender: hero,
      accessory: [card],
      resource: [black, black, green],
      hand: [green, red],
      clash: [blue],
    },
  });
  const one = g.playerOne,
    target = one.at(blue, "clash"),
    before = one.atk(target);
  const old = granted(g);
  one.attach(card, one.contender());
  expect(granted(g)).toBe(old + 1);
  const gem = one.at(card, "accessory");
  expect(one.atk(target)).toBe(before);
  one.activate(one.contender(), granted(g), target);
  settle(g);
  expect(one.ready(one.contender())).toBe(false);
  expect(g.zone(gem)).toBe("oblivion");
  expect(granted(g)).toBe(old);
  expect(one.atk(target)).toBe(before + 2);
  one.play(green);
  settle(g);
  expect(one.handCount()).toBe(1);
  expect(one.atk(target)).toBe(before + 2);
  one.endTurn();
  triggers(g);
  expect(one.atk(target)).toBe(before);
});
it.each(["ac-ac5-112", "ac-ac5-154"])(
  "%s takes only a qualifying card from hand, with no deck search",
  (id) => {
    const card = getCard(id),
      hero = gallery("ac5-090"),
      donor = getCard("ac-ac2-009"),
      costly = getCard("ac-ac1-032"),
      eligible = getCard("ac-ac1-058");
    const g = Spec.fromFixture({
      definitions: [hero],
      playerOne: {
        contender: hero,
        accessory: [card],
        resource: [blue],
        hand: [eligible, costly],
        clash: [donor],
        deck: [green, red],
      },
      playerTwo: { clash: [blue] },
    });
    const one = g.playerOne,
      deck = [...g.state.deckOrder["player-one"]];
    one.attach(card, one.contender());
    const index = granted(g),
      weapon = one.at(card, "accessory");
    expect(one.activateFail(one.contender(), index, g.playerTwo.at(blue, "clash"))).toMatch(
      /target/,
    );
    expect(one.ready(weapon)).toBe(true);
    one.activate(one.contender(), index, donor);
    settle(g);
    expect(one.ready(weapon)).toBe(false);
    expect(one.ready(one.contender())).toBe(true);
    expect(one.ready(one.at(donor, "resource"))).toBe(false);
    expect(JSON.stringify(g.state.pendingChoices[0])).not.toContain(costly.name);
    roundTrip(g);
    select(g, eligible.name);
    const fresh = one.at(eligible, "clash");
    expect(effectiveKeywords(g.state, fresh.instanceId)).toContain("observant");
    expect(g.state.deckOrder["player-one"]).toEqual(deck);
    expect(one.hand(costly)).toBeDefined();
    one.endTurn();
    triggers(g);
    expect(effectiveKeywords(g.state, fresh.instanceId)).not.toContain("observant");
  },
);

it("AC6-096 is a Weapon with a white attach price and a host-specific Barrage 2 grant", () => {
  const z = getCard("ac-ac6-096"),
    wind = getCard("ac-ac6-084"),
    avenger = getCard("ac-ac1-030");
  expect(z).toMatchObject({ cardType: "accessory", subtype: "weapon", attachCost: { white: 1 } });
  for (const host of [wind, avenger]) {
    const g = Spec.fromFixture({
      playerOne: { clash: [blue, host], accessory: [z], resource: [white] },
    });
    const one = g.playerOne,
      id = one.at(host, "clash").instanceId;
    expect(one.attachFail(z, blue)).toMatch(/host/);
    expect(keywordValue(g.state, id, "barrage")).toBe(0);
    one.attach(z, host);
    settle(g);
    expect(one.ready(one.at(white, "resource"))).toBe(false);
    expect(keywordValue(g.state, id, "barrage")).toBe(2);
  }
});
it("ST3-009 must be attached to a ready Warcry to answer a play", () => {
  const guard = getCard("ac-st3-009"),
    host = getCard("ac-ac1-058");
  const g = Spec.fromFixture({
    playerOne: { clash: [blue, host], accessory: [guard], resource: [white] },
    playerTwo: { hand: [green], clash: [red], resource: [green] },
  });
  const a = g.playerOne,
    b = g.playerTwo,
    foe = b.at(red, "clash"),
    before = a.dfn(host);
  expect(a.attachFail(guard, blue)).toMatch(/host/);
  a.attach(guard, host);
  settle(g);
  expect(a.dfn(host)).toBe(before + 1);
  a.endTurn();
  triggers(g);
  b.pass();
  b.play(green);
  a.activate(guard, 1, foe);
  settle(g);
  expect(a.at(host, "clash").exhausted).toBe(true);
  expect(b.attackFail(foe, a.contender())).toMatch(/attack/);
});
it.each([true, false])(
  "ST3-007 needs both engage and exhaust; prevention and the penalty have different end points (%s)",
  (ready) => {
    const guard = getCard("ac-st3-007"),
      attacker = getCard("ac-ac6-087");
    const g = Spec.fromFixture({
      playerOne: { clash: [attacker] },
      playerTwo: { contender: getCard("ac-ac7-072"), clash: [{ card: guard, ready }] },
    });
    const one = g.playerOne,
      two = g.playerTwo;
    const before = one.dfn(attacker);
    one.attack(attacker, two.contender());
    if (!ready) {
      expect(two.activateFail(guard, 1, attacker)).toMatch(/exhaust/);
      expect(two.at(guard, "clash").exhausted).toBeFalsy();
      return;
    }
    expect(two.activateFail(guard, 1, guard)).toMatch(/target/);
    two.activate(guard, 1, attacker);
    settle(g);
    expect(two.at(guard, "clash").exhausted).toBe(true);
    const active = one.at(attacker, "clash");
    expect(one.dfn(active)).toBe(before - 3);
    expect(active.temporaryMods.some((m) => m.preventDealtClashDamage)).toBe(true);
    g.clashToDamage();
    triggers(g);
    one.endTurn();
    triggers(g);
    two.pass();
    expect(g.zone(active)).toBe("clash");
    expect(one.dfn(active)).toBe(before - 3);
    expect(active.temporaryMods.some((m) => m.preventDealtClashDamage)).toBe(false);
    expect(two.ready(guard)).toBe(false);
    two.endTurn();
    triggers(g);
    expect(one.dfn(active)).toBe(before);
  },
);
it.each([true, false])(
  "AC4-131 the second optional blast requires a defeat by the first one (%s)",
  (lethal) => {
    const card = getCard("ac-ac4-131"),
      other = getCard(lethal ? "ac-ac1-058" : "ac-ac6-087");
    const g = Spec.fromFixture({ playerOne: { clash: [card, other] } });
    const a = g.playerOne,
      b = g.playerTwo;
    const source = a.at(card, "clash"),
      id = a.at(other, "clash").instanceId;
    a.attack(card, b.contender());
    g.clashToDamage();
    settle(g);
    const choice = g.state.pendingChoices[0];
    if (choice?.kind !== "target")
      throw Error("Expected declared target " + JSON.stringify(choice));
    expect(choice.candidates).toEqual([id]);
    expect(choice.candidates).not.toContain(source.instanceId);
    resolve(g, id);
    const before = b.health();
    resolve(g, "yes");
    if (!lethal) {
      expect(g.state.pendingChoices).toHaveLength(0);
      expect(b.health()).toBe(before);
      return;
    }
    expect(g.state.cards[id].zone).toBe("oblivion");
    const next = g.state.pendingChoices[0];
    if (next?.kind !== "target") throw Error("Expected delayed target " + JSON.stringify(next));
    resolve(g, b.contender().instanceId);
    resolve(g, "yes");
    triggers(g);
    // 301.9b. The attack used up the Contender’s defense for this phase.
    expect(b.health()).toBe(before - 2);
  },
);

const khagan = gallery("ac4-033"),
  helm = getCard("ac-ac4-156"),
  mace = getCard("ac-ac4-054"),
  shield = getCard("ac-ac4-055"),
  armor = getCard("ac-ac4-053");
it.each([true, false])(
  "AC4-033 and AC4-156 pay two costs and check for the four distinct pieces on resolution (%s)",
  (all) => {
    const pieces = [helm, mace, shield, ...(all ? [armor] : [])],
      body = getCard("ac-ac1-036");
    const g = Spec.fromFixture({
      definitions: stagedCardData,
      playerOne: {
        contender: khagan,
        accessory: [...pieces, mace],
        resource: Array.from({ length: 12 }, () => green),
        clash: [body],
        deck: [red, blue, black],
      },
    });
    const one = g.playerOne,
      host = one.contender(),
      gear = one.at(helm, "accessory");
    const unit = one.at(body, "clash");
    expect(isMoveGuarded(g.state, unit.instanceId, "player-two", "oblivion")).toBe(true);
    expect(isMoveGuarded(g.state, unit.instanceId, "player-one", "oblivion")).toBe(false);
    expect(isMoveGuarded(g.state, unit.instanceId, "player-two", "hand")).toBe(false);
    expect(effectiveKeywords(g.state, host.instanceId)).not.toContain("safeguard");
    for (const piece of pieces) {
      const id = one.instances(piece).find((c) => c.zone === "accessory" && !c.attachedTo);
      if (!id) throw Error("Missing " + piece.name);
      one.attach(id, host);
      triggers(g);
      if (piece === helm) resolve(g, "yes");
      if (piece === mace) {
        const second = one.instances(mace).find((c) => c.zone === "accessory" && !c.attachedTo);
        if (!second) throw Error("Missing second Mace");
        expect(one.attachFail(second, host)).toBeTruthy();
      }
    }
    expect(one.handCount()).toBe(1);
    expect(effectiveKeywords(g.state, host.instanceId)).toContain("safeguard");
    one.activate(host, granted(g));
    settle(g);
    expect(one.ready(host)).toBe(false);
    expect(g.state.cards[gear.instanceId].exhausted).toBe(true);
    expect(tokens(g, "Eternal Dragon")).toHaveLength(Number(all));
    if (all) {
      const id = tokens(g, "Eternal Dragon")[0].instanceId;
      expect(effectiveKeywords(g.state, id)).toEqual(
        expect.arrayContaining(["exclusive", "flight", "breakthrough"]),
      );
      expect(one.atk(g.state.cards[id])).toBe(10);
    }
  },
);
it("Khagan can play the chosen Weapon for free only below his threshold", () => {
  for (const health of [15, 16]) {
    const g = Spec.fromFixture({
      definitions: stagedCardData,
      playerOne: { contender: khagan, health, oblivion: [mace, helm], deck: [green, red] },
    });
    const a = g.playerOne;
    if (health === 16) {
      expect(a.activateFail(a.contender(), 3, a.at(helm, "oblivion"))).toMatch(/condition/);
      continue;
    }
    a.activate(a.contender(), 3, a.at(helm, "oblivion"));
    settle(g);
    const id = a.at(helm, "oblivion").instanceId;
    const play = { type: "playCard", playerId: "player-one", cardId: id } as const;
    expect(g.fail({ ...play, cardId: a.at(mace, "oblivion").instanceId })).toBeTruthy();
    g.run(play);
    triggers(g);
    resolve(g, "yes");
    expect(g.zone(g.state.cards[id])).toBe("accessory");
    expect(a.handCount()).toBe(1);
  }
});
it("Zhao Li and Machina distinguish a non-Trap payment, an Earth buff and a sent Accessory", () => {
  const agent = gallery("ac5-079"),
    machina = gallery("ac4-116");
  const g = Spec.fromFixture({
    definitions: stagedCardData,
    playerOne: {
      contender: machina,
      health: 15,
      hand: [helm],
      resource: [green, green],
      clash: [agent],
      deck: [blue, red, green],
    },
  });
  const a = g.playerOne,
    b = g.playerTwo,
    before = a.atk(agent),
    health = b.health();
  a.play(helm);
  triggers(g);
  expect(a.atk(agent)).toBe(before + 1);
  expect(a.activateFail(a.contender(), 0, b.contender())).toBeTruthy();
  a.activate(a.contender(), 0, b.contender(), undefined, undefined, [helm]);
  triggers(g);
  expect(a.atk(agent)).toBe(before + 2);
  expect(a.at(helm, "oblivion")).toBeDefined();
  expect(a.handCount()).toBe(1);
  expect(b.health()).toBe(health - 1);
});

it.each(["ac-ac6-162", "ac-sotv-043"])(
  "%s takes its two red pips from the verified printing",
  (key) => {
    const card = getCard(key);
    expect(card).toMatchObject({ attachCost: { red: 2 } });
    expect(card.cardType === "accessory" && card.conditionalAttachCost?.pips).toBeUndefined();
  },
);
