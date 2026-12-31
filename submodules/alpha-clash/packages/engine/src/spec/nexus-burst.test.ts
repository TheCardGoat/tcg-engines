import { expect, it } from "vite-plus/test";
import { getCard, hawk, clashCard } from "@tcg/alpha-clash-cards";
import { stagedCardData } from "@tcg/alpha-clash-cards/review";
import { Spec } from "../testing/index.ts";
import { projectState } from "../projection.ts";
import { staged, red, roundTrip, resolve, triggers, spent } from "./nexus-helpers.ts";
const burst = staged(172),
  city = staged(146);
const guard = clashCard({
  id: "guard",
  name: "Guard",
  cost: { total: 1 },
  colors: [],
  affiliation: "alpha",
  attack: 1,
  defense: 10,
  abilities: [
    {
      kind: "static",
      text: "Prevent damage",
      preventDamage: { target: { type: "self" }, damageType: "any" },
    },
  ],
});
const definitions = [...stagedCardData, guard];
function fixture(conquer = true, count = 3) {
  return Spec.fromFixture({
    definitions,
    playerOne: {
      hand: [burst],
      resource: Array.from({ length: count }, () => red),
      clashground: conquer ? [city] : [],
      clash: [hawk],
    },
    playerTwo: { clash: [{ card: guard, ready: false }] },
  });
}
it.each([
  [true, true],
  [false, true],
  [true, false],
  [false, false],
])(
  "172 private reveal, payment, delayed attachment and detachment on actual damage (prevented: %s, Temper: %s)",
  (prevented, temper) => {
    let g = fixture();
    const a = g.playerOne,
      weapon = a.hand(burst).instanceId,
      attacker = a.at(hawk, "clash").instanceId,
      atk = a.atk(hawk);
    a.attack(hawk, prevented ? guard : g.playerTwo.contender());
    triggers(g);
    expect(g.state.pendingChoices[0]).toMatchObject({
      kind: "option",
      playerId: "player-one",
      sourceId: weapon,
    });
    expect(JSON.stringify(projectState(g.state, "player-two"))).not.toContain("Explosive Burst");
    expect(projectState(g.state, "player-two").pendingChoices).toHaveLength(0);
    g = roundTrip(g);
    const offer = g.state.pendingChoices[0];
    g.run({ type: "resolveChoice", playerId: "player-one", choiceId: offer.id, optionId: weapon });
    expect(g.state.cards[weapon].zone).toBe("standby");
    expect(
      projectState(g.state, "player-two").cards.find((c) => c.instanceId === weapon)?.name,
    ).toBe("Explosive Burst");
    expect(g.state.cards[weapon].attachedTo).toBeUndefined();
    expect(spent(g)).toHaveLength(3);
    g = roundTrip(g);
    triggers(g);
    expect(g.state.pendingChoices[0]?.prompt).toContain("Temper");
    g = roundTrip(g);
    resolve(g, temper ? "yes" : "no");
    triggers(g);
    expect(g.state.cards[weapon].counters.temper ?? 0).toBe(Number(temper));
    expect(g.state.cards[weapon]).toMatchObject({
      zone: "clash",
      attachedTo: attacker,
    });
    expect(g.playerOne.atk(hawk)).toBe(atk + 4 + Number(temper));
    g.clashToDamage();
    triggers(g);
    expect(g.state.cards[weapon].zone).toBe(prevented ? "clash" : "accessory");
    expect(g.state.cards[weapon].attachedTo).toBe(prevented ? attacker : undefined);
    expect(g.playerOne.atk(hawk)).toBe(prevented ? atk + 4 + Number(temper) : atk);
  },
);
it("172 an illegal play spends nothing and declining keeps the hand private", () => {
  const g = fixture(true, 2);
  g.playerOne.attack(hawk, g.playerTwo.contender());
  triggers(g);
  const p = g.state.pendingChoices[0],
    id = g.playerOne.hand(burst).instanceId;
  expect(
    g.fail({ type: "resolveChoice", playerId: "player-one", choiceId: p.id, optionId: id }),
  ).toMatch(/cost|pay|resource/i);
  expect(spent(g)).toHaveLength(0);
  resolve(g, "decline");
  expect(g.playerOne.zone(burst)).toBe("hand");
  expect(JSON.stringify(projectState(g.state, "player-two"))).not.toContain("Explosive Burst");
  expect(g.state.playPermissions).toHaveLength(0);
});
it.each([true, false])("172 no offer for a Contender attack or absent Conquer (%s)", (conquer) => {
  const g = fixture(conquer);
  g.playerOne.attack(conquer ? g.playerOne.contender() : hawk, g.playerTwo.contender());
  triggers(g);
  expect(g.state.pendingChoices).toHaveLength(0);
  expect(g.playerOne.zone(burst)).toBe("hand");
});
it("172 playing normally exhausts the named limit and does not attach or Temper", () => {
  const g = Spec.fromFixture({
    definitions,
    playerOne: {
      hand: [burst, burst],
      resource: [red, red, red, red, red, red],
      clashground: [city],
      clash: [hawk],
    },
  });
  const a = g.playerOne;
  a.play(a.instances(burst)[0]);
  triggers(g);
  expect(a.at(burst, "accessory")).toMatchObject({ counters: {} });
  expect(a.playFail(a.at(burst, "hand"))).toMatch(/limit/);
  a.attack(hawk, g.playerTwo.contender());
  triggers(g);
  expect(g.state.pendingChoices).toHaveLength(0);
  expect(spent(g)).toHaveLength(3);
});
it("172 Barrage damage by the equipped host during the Clash also detaches the Weapon", () => {
  const machina = getCard("ac-ac1-108");
  const g = Spec.fromFixture({
    definitions,
    playerOne: { accessory: [burst], clash: [machina], resource: [red, red] },
    playerTwo: { clash: [hawk] },
  });
  const a = g.playerOne;
  a.attach(burst, machina);
  triggers(g);
  expect(a.at(burst, "clash").attachedTo).toBe(a.at(machina, "clash").instanceId);
  a.attack(machina, g.playerTwo.contender(), { [g.playerTwo.at(hawk, "clash").instanceId]: 6 });
  triggers(g);
  expect(a.zone(burst)).toBe("accessory");
  expect(g.playerTwo.zone(hawk)).toBe("oblivion");
});
