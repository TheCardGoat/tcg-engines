import { expect, it } from "vite-plus/test";
import { getCard } from "@tcg/alpha-clash-cards";
import type {
  AcAccessoryCard,
  AcActionCard,
  AcClashCard,
  AcContenderCard,
} from "@tcg/alpha-clash-types";
import { effectiveKeywords } from "../../state.ts";
import { Spec } from "../../testing/index.ts";
const depot = getCard("ac-ac4-005");
const hero: AcContenderCard = {
  id: "depot-hero",
  name: "Hero",
  cardType: "contender",
  colors: ["black", "white", "red"],
  attack: 0,
  defense: 0,
  health: 30,
};
const body: AcClashCard = {
  id: "depot-body",
  name: "Hunter",
  cardType: "clash",
  colors: [],
  affiliation: "alpha-hunter",
  cost: { total: 0 },
  attack: 1,
  defense: 10,
};
const rogue: AcClashCard = { ...body, id: "depot-rogue", name: "Rogue", affiliation: "rogue" };
const black: AcActionCard = {
  id: "depot-black",
  name: "Black",
  cardType: "action",
  subtype: "basic",
  colors: ["black"],
  cost: { total: 0 },
  effects: [],
};
const white: AcActionCard = { ...black, id: "depot-white", name: "White", colors: ["white"] };
const red: AcActionCard = { ...black, id: "depot-red", name: "Red", colors: ["red"] };
const multi: AcActionCard = {
  ...black,
  id: "depot-multi",
  name: "Multicolor",
  colors: ["white", "red"],
};
const weapon: AcAccessoryCard = {
  id: "depot-weapon",
  name: "Weapon",
  cardType: "accessory",
  subtype: "weapon",
  colors: [],
  cost: { total: 0 },
  attachCost: { white: 1, red: 1 },
};
const contenderWeapon: AcAccessoryCard = {
  ...weapon,
  id: "depot-contender-weapon",
  name: "Contender Weapon",
  subtype: "contender-weapon",
};
const relic: AcAccessoryCard = {
  id: "depot-relic",
  name: "Relic",
  cardType: "accessory",
  subtype: "relic",
  colors: [],
  cost: { total: 0 },
};
const send: AcActionCard = {
  ...black,
  id: "depot-send",
  name: "Send",
  effects: [
    {
      type: "sendToOblivion",
      target: { type: "card", controller: "any", cardTypes: ["clashground"], chosen: true },
    },
  ],
};
const all = [hero, body, rogue, black, white, red, multi, weapon, contenderWeapon, relic, send];
function answer(game: Spec, optionId: string) {
  const c = game.state.pendingChoices[0];
  if (!c) throw new Error("Missing choice");
  game.run({ type: "resolveChoice", playerId: c.playerId, choiceId: c.id, optionId });
}
function fixture(
  resources: readonly AcActionCard[] = [black, black],
  present = true,
  open = false,
) {
  return Spec.fromFixture({
    portalOpen: open,
    definitions: all,
    playerOne: {
      contender: hero,
      clashground: present ? [depot] : [],
      clash: [body, rogue],
      accessory: [weapon, contenderWeapon],
      resource: resources,
      hand: [send],
    },
    playerTwo: {
      contender: hero,
      clash: [body, rogue],
      accessory: [weapon],
      resource: [black, black],
    },
  });
}
it.each(["weapon", "contender-weapon"] as const)(
  "Depot Enter returns one %s ready and unattached",
  (subtype) => {
    const selected = subtype === "weapon" ? weapon : contenderWeapon;
    const game = Spec.fromFixture({
      definitions: all,
      playerOne: {
        contender: hero,
        hand: [depot],
        resource: [black, black, black],
        oblivion: [{ card: weapon, ready: false }, { card: contenderWeapon, ready: false }, relic],
      },
      playerTwo: { oblivion: [weapon] },
    });
    game.playerOne.playAndResolve(depot);
    answer(game, "yes");
    const c = game.state.pendingChoices[0];
    if (c.kind !== "target") throw new Error("Expected return");
    expect(c.candidates).toHaveLength(2);
    expect(c.candidates).not.toContain(game.playerOne.at(relic, "oblivion").instanceId);
    expect(c.candidates).not.toContain(game.playerTwo.at(weapon, "oblivion").instanceId);
    const returned = game.playerOne.at(selected, "oblivion");
    answer(game, returned.instanceId);
    expect(game.zone(returned)).toBe("accessory");
    expect(returned.ready).toBe(true);
    expect(returned.attachedTo).toBeUndefined();
  },
);
it("Depot may return no Weapon", () => {
  const game = Spec.fromFixture({
    definitions: all,
    playerOne: {
      contender: hero,
      hand: [depot],
      resource: [black, black, black],
      oblivion: [weapon],
    },
  });
  game.playerOne.playAndResolve(depot);
  answer(game, "no");
  expect(game.playerOne.zone(weapon)).toBe("oblivion");
});
it.each([false, true])(
  "Depot grants both players' Alpha Hunters Interception with Portal open=%s",
  (open) => {
    const game = fixture(undefined, true, open);
    for (const p of [game.playerOne, game.playerTwo]) {
      expect(
        effectiveKeywords(game.state, p.at(body, "clash").instanceId).includes("interception"),
      ).toBe(!open);
      expect(effectiveKeywords(game.state, p.at(rogue, "clash").instanceId)).not.toContain(
        "interception",
      );
    }
  },
);
it("Opening the Portal removes Depot's Interception", () => {
  const game = fixture([black, black]);
  game.playerOne.activatePortal();
  expect(effectiveKeywords(game.state, game.playerTwo.at(body, "clash").instanceId)).not.toContain(
    "interception",
  );
});
it.each(["weapon", "contender-weapon"] as const)(
  "Depot permits black-only payment for %s",
  (subtype) => {
    const game = fixture();
    const card = subtype === "weapon" ? weapon : contenderWeapon;
    game.playerOne.attach(
      card,
      subtype === "weapon" ? game.playerOne.at(body, "clash") : game.playerOne.contender(),
    );
    expect(
      game.playerOne.instances(black).filter((c) => c.zone === "resource" && c.ready),
    ).toHaveLength(0);
  },
);
it.each(
  [
    [white, black],
    [black, red],
    [white, red],
    [multi, black],
  ].map((resources) => ({ resources })),
)("Depot accepts a full mixed or printed attach payment $resources", ({ resources }) => {
  const game = fixture(resources);
  game.playerOne.attach(weapon, game.playerOne.at(body, "clash"));
  expect(
    Object.values(game.state.cards).filter(
      (c) => c.controller === "player-one" && c.zone === "resource" && c.ready,
    ),
  ).toHaveLength(0);
});
it("Depot does not permit opponent's black substitute payments", () => {
  const game = fixture();
  game.playerOne.endTurn();
  game.playerTwo.passRound();
  expect(game.playerTwo.attachFail(weapon, game.playerTwo.at(body, "clash"))).toContain(
    "resources",
  );
  expect(game.playerTwo.at(weapon, "accessory").attachedTo).toBeUndefined();
});
it("An insufficient substitute payment consumes no resources", () => {
  const game = fixture([black]);
  expect(game.playerOne.attachFail(weapon, game.playerOne.at(body, "clash"))).toContain(
    "resources",
  );
  expect(game.playerOne.at(black, "resource").ready).toBe(true);
  expect(game.playerOne.at(weapon, "accessory").attachedTo).toBeUndefined();
});
it("Without Depot black cannot replace colored attach pips", () => {
  const game = fixture(undefined, false);
  expect(game.playerOne.attachFail(weapon, game.playerOne.at(body, "clash"))).toContain(
    "resources",
  );
});
it("Depot permits its controller to pay a detach cost with black", () => {
  const game = fixture([black, black, black, black]);
  game.playerOne.attach(weapon, game.playerOne.at(body, "clash"));
  game.playerOne.detach(weapon);
  expect(game.playerOne.at(weapon, "accessory").attachedTo).toBeUndefined();
  expect(
    game.playerOne.instances(black).filter((c) => c.ready && c.zone === "resource"),
  ).toHaveLength(0);
});
it("Depot leaving play removes its keyword and payment permission", () => {
  const game = fixture();
  game.playerOne.playAndResolve(send, depot);
  expect(effectiveKeywords(game.state, game.playerOne.at(body, "clash").instanceId)).not.toContain(
    "interception",
  );
  expect(game.playerOne.attachFail(weapon, game.playerOne.at(body, "clash"))).toContain(
    "resources",
  );
});
it("Copied Depot return retains the selected Weapon and ready status", () => {
  const game = Spec.fromFixture({
    definitions: all,
    playerOne: {
      contender: hero,
      hand: [depot],
      resource: [black, black, black],
      oblivion: [{ card: weapon, ready: false }],
    },
  });
  game.playerOne.playAndResolve(depot);
  answer(game, "yes");
  const copy = Spec.fromState(structuredClone(game.state));
  const id = game.playerOne.at(weapon, "oblivion").instanceId;
  answer(game, id);
  answer(copy, id);
  expect(copy.state).toEqual(game.state);
});
