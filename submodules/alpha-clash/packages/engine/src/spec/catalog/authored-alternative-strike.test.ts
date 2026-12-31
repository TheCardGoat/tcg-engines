import { expect, it } from "vite-plus/test";
import { getCard } from "@tcg/alpha-clash-cards";
import type {
  AcActionCard,
  AcAccessoryCard,
  AcClashCard,
  AcContenderCard,
} from "@tcg/alpha-clash-types";
import { Spec } from "../../testing/index.ts";
const strike = getCard("ac-ac2-115"),
  trap = getCard("ac-ac1-112");
const hero: AcContenderCard = {
  id: "strike-hero",
  name: "Hero",
  cardType: "contender",
  colors: [],
  health: 30,
  attack: 0,
  defense: 0,
};
const body: AcClashCard = {
  id: "strike-body",
  name: "Body",
  cardType: "clash",
  colors: [],
  cost: { total: 0 },
  attack: 2,
  defense: 6,
};
const relic: AcAccessoryCard = {
  id: "strike-relic",
  name: "Relic",
  cardType: "accessory",
  subtype: "relic",
  colors: [],
  cost: { total: 0 },
};
const weapon: AcAccessoryCard = {
  ...relic,
  id: "strike-weapon",
  name: "Weapon",
  subtype: "weapon",
  attachCost: {},
};
const resource: AcActionCard = {
  id: "strike-resource",
  name: "Resource",
  cardType: "action",
  subtype: "basic",
  colors: ["red"],
  cost: { total: 0 },
  effects: [],
};
const bounce: AcActionCard = {
  ...resource,
  id: "strike-bounce",
  name: "Bounce Target",
  subtype: "quick",
  counterTags: ["counter-play"],
  effects: [
    { type: "returnToHand", target: { type: "card", zones: ["clash", "accessory"], chosen: true } },
  ],
};
const negate: AcActionCard = {
  ...bounce,
  id: "strike-negate",
  name: "Negate",
  effects: [{ type: "negate" }],
};
const quick: AcActionCard = {
  ...bounce,
  id: "strike-modal-quick",
  name: "Modal Quick",
  effects: [],
  modes: [
    { label: "Heal", effects: [{ type: "gainHealth", controller: "friendly", amount: 1 }] },
    {
      label: "Damage",
      effects: [
        {
          type: "dealDamage",
          target: { type: "contender", controller: "opponent" },
          amount: 1,
          damageType: "non-clash",
        },
      ],
    },
  ],
};
const buff: AcActionCard = {
  ...resource,
  id: "strike-modal-buff",
  name: "Modal Buff",
  subtype: "clash-buff",
  effects: [],
  modes: [
    {
      label: "Buff",
      effects: [
        {
          type: "modifyStats",
          target: { type: "contenderOrClash", controller: "friendly", chosen: true },
          attack: 1,
          defense: 1,
          duration: "endOfClash",
        },
      ],
    },
  ],
};
function setup(open = false, attached = false, resources = 5) {
  const g = Spec.fromFixture({
    activePlayer: attached ? "player-two" : "player-one",
    portalOpen: open,
    definitions: [hero, body, relic, weapon, resource, bounce, negate, quick, buff],
    playerOne: {
      contender: hero,
      clash: [body],
      hand: [strike, resource, buff],
      accessory: [relic],
      resource: Array.from({ length: resources }, () => resource),
    },
    playerTwo: {
      contender: hero,
      health: 20,
      clash: [body],
      hand: [bounce, negate, quick],
      accessory: [relic, weapon, { card: trap, faceDown: true, setOnTurn: 1 }],
    },
  });
  if (attached) {
    g.playerTwo.attach(weapon, g.playerTwo.at(body, "clash"));
    g.playerTwo.endTurn();
    g.playerOne.passRound();
  }
  return g;
}
function settle(g: Spec) {
  while (g.state.responseWindow && !g.state.pendingChoices.length)
    g.asPlayer(g.state.responseWindow.openFor).passRound();
}
function cast(g: Spec, mode: number, first: string, second?: string) {
  g.playerOne.play(
    strike,
    g.state.cards[first],
    undefined,
    second ? [g.state.cards[second]] : undefined,
    undefined,
    mode,
  );
  settle(g);
}
it.each(["friendly", "opponent"] as const)(
  "Alternative Strike's damage mode can target a %s Contender",
  (side) => {
    const g = setup();
    const player = side === "friendly" ? g.playerOne : g.playerTwo;
    const before = player.health();
    cast(g, 0, player.contender().instanceId);
    expect(player.health()).toBe(before - 2);
    expect(g.playerTwo.at(relic, "accessory")).toBeDefined();
  },
);
it("Alternative Strike's damage mode can target a Clash", () => {
  const g = setup();
  const target = g.playerTwo.at(body, "clash");
  cast(g, 0, target.instanceId);
  expect(g.dfn(target)).toBe(4);
});
it.each(["friendly", "opponent"] as const)(
  "Alternative Strike's send mode can send a %s non-Trap Accessory",
  (side) => {
    const g = setup();
    const player = side === "friendly" ? g.playerOne : g.playerTwo;
    const target = player.at(relic, "accessory");
    cast(g, 1, target.instanceId);
    expect(g.zone(target)).toBe("oblivion");
    expect(g.playerTwo.health()).toBe(20);
  },
);
it("Alternative Strike sends an attached normal Weapon from the Clash Zone", () => {
  const g = setup(false, true);
  const target = g.playerTwo.at(weapon, "clash");
  cast(g, 1, target.instanceId);
  expect(g.zone(target)).toBe("oblivion");
  expect(target.attachedTo).toBeUndefined();
  expect(g.playerTwo.at(body, "clash")).toBeDefined();
});
it("Alternative Strike chooses both with an open Portal and pays its cost once", () => {
  const g = setup(true);
  const target = g.playerTwo.at(relic, "accessory");
  cast(g, 2, g.playerTwo.contender().instanceId, target.instanceId);
  expect(g.playerTwo.health()).toBe(18);
  expect(g.zone(target)).toBe("oblivion");
  expect(
    Object.values(g.state.cards).filter(
      (card) => card.controller === "player-one" && card.zone === "resource" && card.ready,
    ),
  ).toHaveLength(2);
});
it("Alternative Strike rejects both with a closed Portal before payment", () => {
  const g = setup();
  const before = structuredClone(g.state);
  expect(
    g.playerOne.playFail(
      strike,
      g.playerTwo.contender(),
      undefined,
      [g.playerTwo.at(relic, "accessory")],
      undefined,
      2,
    ),
  ).toContain("condition");
  expect(g.state).toEqual(before);
});
it.each([undefined, -1, 3, 0.5])(
  "Alternative Strike rejects missing or invalid mode %s",
  (mode) => {
    const g = setup();
    const before = structuredClone(g.state);
    expect(
      g.playerOne.playFail(strike, g.playerTwo.contender(), undefined, undefined, undefined, mode),
    ).toContain("mode");
    expect(g.state).toEqual(before);
  },
);
it.each(["Trap", "Clash", "reversed", "missing-second", "extra"] as const)(
  "Alternative Strike rejects invalid %s targets before payment",
  (mode) => {
    const g = setup(true);
    const before = structuredClone(g.state);
    const first =
      mode === "Trap"
        ? g.playerTwo.at(trap, "accessory")
        : mode === "Clash"
          ? g.playerTwo.at(body, "clash")
          : mode === "reversed"
            ? g.playerTwo.at(relic, "accessory")
            : g.playerTwo.contender();
    const extra = mode === "reversed" || mode === "extra" ? [g.playerTwo.contender()] : undefined;
    const selectedMode =
      mode === "Trap" || mode === "Clash"
        ? 1
        : mode === "reversed" || mode === "missing-second"
          ? 2
          : 0;
    expect(
      g.playerOne.playFail(strike, first, undefined, extra, undefined, selectedMode),
    ).toBeTruthy();
    expect(g.state).toEqual(before);
  },
);
it.each(["damage", "send"] as const)(
  "Alternative Strike's both mode preserves the other instruction when its %s target leaves",
  (mode) => {
    const g = setup(true);
    const victim = g.playerTwo.at(body, "clash"),
      accessory = g.playerTwo.at(relic, "accessory");
    g.playerOne.play(strike, victim, undefined, [accessory], undefined, 2);
    g.playerTwo.respond(bounce, mode === "damage" ? victim : accessory);
    settle(g);
    expect(g.zone(mode === "damage" ? victim : accessory)).toBe("hand");
    if (mode === "damage") expect(g.zone(accessory)).toBe("oblivion");
    else expect(g.dfn(victim)).toBe(4);
  },
);
it("Negating Alternative Strike prevents both declared instructions", () => {
  const g = setup(true);
  const accessory = g.playerTwo.at(relic, "accessory");
  g.playerOne.play(strike, g.playerTwo.contender(), undefined, [accessory], undefined, 2);
  g.playerTwo.respond(negate);
  settle(g);
  expect(g.playerTwo.health()).toBe(20);
  expect(g.zone(accessory)).toBe("accessory");
});
it("Alternative Strike's mode and two targets survive a saved-state copy", () => {
  const g = setup(true);
  const accessory = g.playerTwo.at(relic, "accessory");
  g.playerOne.play(strike, g.playerTwo.contender(), undefined, [accessory], undefined, 2);
  expect(g.state.standby.at(-1)).toMatchObject({
    modeIndex: 2,
    declaredTargetIds: [g.playerTwo.contender().instanceId, accessory.instanceId],
  });
  const copy = Spec.fromState(structuredClone(g.state));
  settle(copy);
  expect(copy.playerTwo.health()).toBe(18);
  expect(copy.zone(accessory)).toBe("oblivion");
  expect(g.playerTwo.health()).toBe(20);
});
it("Declared Action modes also resolve correctly for Quick responses", () => {
  const g = setup();
  g.playerOne.play(resource);
  g.playerTwo.respond(quick, undefined, undefined, 1);
  settle(g);
  expect(g.playerOne.health()).toBe(29);
  expect(g.playerTwo.health()).toBe(20);
});
it("Declared Action modes also resolve correctly for Clash Buff plays", () => {
  const g = setup();
  const attacker = g.playerOne.at(body, "clash");
  g.playerOne.attack(attacker, g.playerTwo.contender());
  g.playerTwo.passRound();
  g.playerTwo.passRound();
  g.playerOne.play(buff, attacker, undefined, undefined, undefined, 0);
  settle(g);
  expect(g.atk(attacker)).toBe(3);
  expect(g.dfn(attacker)).toBe(7);
});
