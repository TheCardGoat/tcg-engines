import { describe, expect, it } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import { RiftboundTestEngine, applyAction, testRunes } from "../../../../engine/src/index.ts";
const gp = "ven-086-166",
  stupefy = "ogn-095-298",
  back = "unl-042-219",
  retreat = "ven-052-166",
  swap = "sfd-145-221";
const runes = testRunes;
function setup() {
  return new RiftboundTestEngine(
    {
      p1: {
        hand: [...Array(6).fill(stupefy), back, back, retreat, swap, "unl-198-219"],
        board: [
          { cardId: gp, location: "battlefield:0" },
          { cardId: "ogn-210-298", location: "battlefield:0" },
          ...Object.values(runes).flatMap((cardId) =>
            Array.from({ length: 8 }, () => ({ cardId })),
          ),
        ],
      },
    },
    ["ogn-278-298", "ogn-278-298"],
  );
}

function empower(g: RiftboundTestEngine) {
  g.playerOne.power(runes.body, 2);
  g.playerOne.activate(g.id("p1", gp, "board"), 0);
  g.settle();
}
function cast(g: RiftboundTestEngine, id: string, modes?: number[]) {
  const c = getGameplayCard(id).cost;
  g.playerOne.energy(c.energy);
  if (c.power) g.playerOne.power(runes[c.domains[0]], c.power);
  g.playerOne.play(g.id("p1", id, "hand"), { targets: [[g.id("p1", gp, "board")]], modes });
  g.settle();
}
function strength(g: RiftboundTestEngine) {
  return g.might(g.id("p1", gp, "board"));
}
describe("Gangplank, Naval", () => {
  it.each([stupefy, back, retreat])("replaces the chosen harmful instruction from %s", (id) => {
    const g = setup();
    empower(g);
    cast(g, id, id === retreat ? [0] : undefined);
    expect(strength(g)).toBe(9);
    expect(g.card(g.id("p1", gp, "board")).stunned).toBeFalsy();
    g.playerOne.endTurn();
    expect(strength(g)).toBe(6);
  });
  it("does not replace an already-satisfied stun", () => {
    const g = setup();
    cast(g, back);
    empower(g);
    cast(g, back);
    expect(strength(g)).toBe(6);
    expect(g.card(g.id("p1", gp, "board")).stunned).toBe(true);
  });
  it("does not replace Stupefy's zero reduction at one Might", () => {
    const g = setup();
    for (let i = 0; i < 5; i++) cast(g, stupefy);
    expect(strength(g)).toBe(1);
    empower(g);
    cast(g, stupefy);
    expect(strength(g)).toBe(1);
  });
  it("does not replace Blast Cone's separate unchosen stun", () => {
    const cone = "unl-133-219";
    const g = new RiftboundTestEngine(
      {
        p1: {
          board: [{ cardId: gp }, ...Array.from({ length: 4 }, () => ({ cardId: runes.body }))],
        },
        p2: { hand: [cone], board: Array.from({ length: 8 }, () => ({ cardId: runes.chaos })) },
      },
      ["ogn-278-298", "ogn-278-298"],
    );
    empower(g);
    g.playerOne.endTurn();
    g.playerTwo.energy(4);
    g.playerTwo.power(runes.chaos);
    g.playerTwo.play(g.id("p2", cone, "hand"));
    g.settle();
    const id = g.id("p1", gp, "board");
    g.playerTwo.chooseTargets([[id]], { destinations: ["battlefield:0"], payCost: true });
    g.settle();
    g.playerTwo.chooseTargets([], { payCost: true });
    g.settle();
    expect(g.card(id).stunned).toBe(true);
    expect(strength(g)).toBe(6);
  });
  it("replaces Switcheroo's negative half without changing its positive half", () => {
    const g = setup();
    empower(g);
    g.playerOne.energy(2);
    g.playerOne.power(runes.chaos, 2);
    const other = g.id("p1", "ogn-210-298", "board");
    const a = {
      type: "play" as const,
      card: g.id("p1", swap, "hand"),
      targets: [[g.id("p1", gp, "board")], [other]],
    };
    expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p1", a).ok).toBe(true);
    g.act("p1", a);
    g.settle();
    expect(strength(g)).toBe(9);
    expect(g.might(other)).toBe(6);
  });
});
