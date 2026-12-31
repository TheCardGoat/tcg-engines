import { expect, it } from "vite-plus/test";
import { getCard } from "@tcg/alpha-clash-cards";
import type { AcActionCard, AcClashCard, AcContenderCard } from "@tcg/alpha-clash-types";
import { effectiveKeywords } from "../../index.ts";
import { Spec } from "../../testing/index.ts";
const armor = getCard("ac-ac2-019");
const hero: AcContenderCard = {
  id: "bone-hero",
  name: "Death, Hero",
  cardType: "contender",
  colors: [],
  health: 40,
  attack: 0,
  defense: 0,
};
const death: AcClashCard = {
  id: "bone-death",
  name: "Death, Fixture",
  characterName: "Death",
  cardType: "clash",
  colors: [],
  cost: { total: 0 },
  attack: 1,
  defense: 8,
};
const ally: AcClashCard = { ...death, id: "bone-ally", name: "Ally", characterName: "Ally" };
const second: AcClashCard = { ...ally, id: "bone-second", name: "Second" };
const black: AcActionCard = {
  id: "bone-black",
  name: "Black",
  cardType: "action",
  subtype: "basic",
  colors: ["black"],
  cost: { total: 0 },
  effects: [],
};
const bounce: AcActionCard = {
  ...black,
  id: "bone-bounce",
  effects: [
    {
      type: "returnToHand",
      target: {
        type: "card",
        controller: "friendly",
        zones: ["clash"],
        cardTypes: ["clash"],
        chosen: true,
      },
    },
  ],
};
function fixture(
  extra: readonly AcClashCard[] = [ally, second],
  resources = 8,
  host: AcClashCard = death,
  actions: readonly AcActionCard[] = [],
) {
  return Spec.fromFixture({
    definitions: [hero, death, ally, second, black, bounce, host, ...extra, ...actions],
    playerOne: {
      contender: hero,
      clash: [host, ...extra],
      accessory: [armor],
      hand: [bounce, ...actions],
      resource: Array.from({ length: resources }, () => black),
    },
    playerTwo: { contender: hero, clash: [ally], hand: [ally] },
  });
}
function choose(g: Spec, id: string) {
  const c = g.state.pendingChoices[0];
  if (c?.kind !== "target" || !c.triggerTarget) throw new Error("Expected attachment target");
  g.run({ type: "resolveChoice", playerId: c.playerId, choiceId: c.id, optionId: id });
}
function keywords(g: Spec, id: string) {
  return effectiveKeywords(g.state, id);
}
it("matches the printed play and attachment costs and restriction", () => {
  if (armor.cardType !== "accessory" || armor.subtype !== "weapon") throw new Error("Wrong card");
  expect(armor.cost).toEqual({ total: 2, pips: { black: 1 } });
  expect(armor.attachCost).toEqual({ black: 2 });
  expect(armor.attachRestriction?.host).toEqual({
    type: "card",
    cardTypes: ["clash"],
    characterName: "Death",
  });
});
it("sends a chosen friendly other Clash and leaves its host with both keywords", () => {
  const g = fixture();
  const host = g.playerOne.at(death, "clash"),
    victim = g.playerOne.at(second, "clash");
  g.playerOne.attach(armor, host);
  expect(keywords(g, host.instanceId)).toEqual(expect.arrayContaining(["flight", "necrotic"]));
  choose(g, victim.instanceId);
  expect(g.zone(victim)).toBe("oblivion");
  expect(g.playerOne.zone(ally)).toBe("clash");
  expect(g.zone(host)).toBe("clash");
  expect(g.state.sentToOblivionThisTurn["player-one"]).toBe(1);
  expect(g.state.defeatedThisTurn).toHaveLength(0);
  expect(g.playerOne.at(armor, "clash").attachedTo).toBe(host.instanceId);
});
it("the host, opponent cards, Contender, and cards in hand are not sacrifice candidates", () => {
  const g = fixture();
  const host = g.playerOne.at(death, "clash");
  g.playerOne.attach(armor, host);
  const c = g.state.pendingChoices[0];
  if (c.kind !== "target") throw new Error("Expected target");
  const before = structuredClone(g.state);
  for (const id of [
    host.instanceId,
    g.playerTwo.at(ally, "clash").instanceId,
    g.playerOne.contender().instanceId,
    g.playerTwo.at(ally, "hand").instanceId,
  ]) {
    expect(c.candidates).not.toContain(id);
    expect(
      g.fail({ type: "resolveChoice", playerId: c.playerId, choiceId: c.id, optionId: id }),
    ).toBeTruthy();
    expect(g.state).toEqual(before);
  }
});
it("attachment succeeds with no other friendly Clash and removes only the illegal trigger", () => {
  const g = fixture([]);
  g.playerOne.attach(armor, death);
  expect(g.playerOne.zone(death)).toBe("clash");
  expect(g.playerOne.zone(armor)).toBe("clash");
  expect(g.state.pendingChoices).toHaveLength(0);
  expect(g.state.placedTriggerCount).toBe(0);
  expect(keywords(g, g.playerOne.at(death, "clash").instanceId)).toEqual(
    expect.arrayContaining(["flight", "necrotic"]),
  );
});
it.each(["Moxie", "Deathly"])(
  "rejects character %s before paying even if the display name mentions Death",
  (characterName) => {
    const fake: AcClashCard = {
      ...death,
      id: `bone-${characterName}`,
      name: "Death Impostor",
      characterName,
    };
    const g = fixture([ally], 8, fake);
    const before = structuredClone(g.state);
    expect(g.playerOne.attachFail(armor, fake)).toBeTruthy();
    expect(g.state).toEqual(before);
  },
);
it("rejects a Death-named Contender before paying", () => {
  const g = fixture();
  const before = structuredClone(g.state);
  expect(g.playerOne.attachFail(armor, g.playerOne.contender())).toBeTruthy();
  expect(g.state).toEqual(before);
});
it("requires both black attachment resources", () => {
  const g = fixture([ally], 1);
  const before = structuredClone(g.state);
  expect(g.playerOne.attachFail(armor, death)).toBeTruthy();
  expect(g.state).toEqual(before);
});
it("a protected eligible sacrifice remains and the continuous keywords still apply", () => {
  const guarded: AcClashCard = {
    ...ally,
    id: "bone-guarded",
    abilities: [
      {
        kind: "static",
        text: "Cannot be sent",
        moveGuard: { target: { type: "source" }, destinations: ["oblivion"] },
      },
    ],
  };
  const g = fixture([guarded]);
  g.playerOne.attach(armor, death);
  choose(g, g.playerOne.at(guarded, "clash").instanceId);
  expect(g.playerOne.zone(guarded)).toBe("clash");
  expect(g.playerOne.zone(armor)).toBe("clash");
  expect(g.state.sentToOblivionThisTurn["player-one"] ?? 0).toBe(0);
  expect(keywords(g, g.playerOne.at(death, "clash").instanceId)).toContain("flight");
});
it("saved declaration preserves the original host exclusion and rejects a wrong actor", () => {
  const g = fixture();
  const host = g.playerOne.at(death, "clash");
  g.playerOne.attach(armor, host);
  const c = g.state.pendingChoices[0];
  const before = structuredClone(g.state);
  expect(g.state.pendingTriggers[0].context.sourceHostReference).toEqual({
    id: host.instanceId,
    objectVersion: host.objectVersion ?? 0,
  });
  expect(
    g.fail({
      type: "resolveChoice",
      playerId: "player-two",
      choiceId: c.id,
      optionId: g.playerOne.at(ally, "clash").instanceId,
    }),
  ).toBeTruthy();
  expect(g.state).toEqual(before);
  const saved = Spec.fromState(structuredClone(g.state));
  choose(saved, saved.playerOne.at(ally, "clash").instanceId);
  expect(saved.playerOne.zone(ally)).toBe("oblivion");
  expect(g.playerOne.zone(ally)).toBe("clash");
});
it("detaching removes both granted keywords", () => {
  const g = fixture([ally]);
  g.playerOne.attach(armor, death);
  choose(g, g.playerOne.at(ally, "clash").instanceId);
  g.playerOne.detach(armor);
  expect(g.playerOne.zone(armor)).toBe("accessory");
  expect(keywords(g, g.playerOne.at(death, "clash").instanceId)).not.toContain("flight");
  expect(keywords(g, g.playerOne.at(death, "clash").instanceId)).not.toContain("necrotic");
});
it("the host leaving play detaches Bone Armor without defeating or sending it", () => {
  const g = fixture([ally]);
  const host = g.playerOne.at(death, "clash");
  g.playerOne.attach(armor, host);
  choose(g, g.playerOne.at(ally, "clash").instanceId);
  g.playerOne.playAndResolve(bounce, host);
  expect(g.zone(host)).toBe("hand");
  expect(g.playerOne.zone(armor)).toBe("accessory");
  expect(g.playerOne.at(armor, "accessory").attachedTo).toBeUndefined();
});

it("effect attachment cannot bypass the printed Death restriction", () => {
  const force: AcActionCard = {
    ...black,
    id: "bone-force-invalid",
    colors: [],
    effects: [
      {
        type: "attach",
        weapon: {
          type: "card",
          controller: "friendly",
          zones: ["accessory"],
          nameIncludes: "Bone Armor",
        },
        host: { type: "card", controller: "friendly", zones: ["clash"], names: ["Ally"] },
      },
    ],
  };
  const g = fixture([ally], 8, death, [force]);
  g.playerOne.playAndResolve(force);
  expect(g.playerOne.zone(armor)).toBe("accessory");
  expect(g.playerOne.at(armor, "accessory").attachedTo).toBeUndefined();
  expect(g.state.pendingChoices).toHaveLength(0);
});
it("the queued attachment excludes its original host after the Weapon moves to another host", () => {
  const other: AcClashCard = { ...death, id: "bone-other-death", name: "Death, Other" };
  const weapon = { type: "card", controller: "friendly", nameIncludes: "Bone Armor" } as const;
  const switchHosts: AcActionCard = {
    ...black,
    id: "bone-switch-hosts",
    colors: [],
    effects: [
      {
        type: "attach",
        weapon,
        host: { type: "card", controller: "friendly", zones: ["clash"], names: [death.name] },
      },
      { type: "detach", target: weapon },
      {
        type: "attach",
        weapon,
        host: { type: "card", controller: "friendly", zones: ["clash"], names: [other.name] },
      },
    ],
  };
  const g = fixture([other], 8, death, [switchHosts]);
  const original = g.playerOne.at(death, "clash"),
    current = g.playerOne.at(other, "clash");
  g.playerOne.playAndResolve(switchHosts);
  const c = g.state.pendingChoices[0];
  if (c?.kind !== "target") throw new Error("Expected queued attach target");
  expect(c.candidates).not.toContain(original.instanceId);
  expect(c.candidates).toContain(current.instanceId);
  expect(g.playerOne.at(armor, "clash").attachedTo).toBe(current.instanceId);
  choose(g, current.instanceId);
  expect(g.zone(current)).toBe("oblivion");
  expect(g.zone(original)).toBe("clash");
  expect(g.playerOne.zone(armor)).toBe("accessory");
  expect(g.state.pendingTriggers).toHaveLength(0);
});
