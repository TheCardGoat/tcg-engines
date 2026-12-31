import { expect, it } from "vite-plus/test";
import type {
  AcAccessoryCard,
  AcActionCard,
  AcCardDefinition,
  AcClashCard,
} from "@tcg/alpha-clash-types";
import { Spec } from "../../testing/index.ts";

const plain: AcClashCard = {
  id: "bound-deploy-plain",
  name: "Shared name",
  cardType: "clash",
  colors: ["blue"],
  cost: { total: 0 },
  attack: 1,
  defense: 1,
  keywords: [],
};
const bound: AcClashCard = { ...plain, id: "bound-deploy-bound", keywords: ["bound"] };
const relic: AcAccessoryCard = {
  id: "bound-deploy-relic",
  name: "Shared name",
  cardType: "accessory",
  subtype: "relic",
  colors: ["blue"],
  cost: { total: 0 },
  keywords: ["bound"],
  abilities: [],
};
const action: AcActionCard = {
  id: "bound-deploy-action",
  name: "Other resource",
  cardType: "action",
  subtype: "basic",
  colors: ["blue"],
  cost: { total: 0 },
  effects: [],
};
function fixture(
  incoming: AcCardDefinition,
  existing: AcCardDefinition,
  player: "player-one" | "player-two" = "player-one",
  opposing = false,
) {
  return Spec.fromFixture({
    turnNumber: 3,
    activePlayer: player,
    phase: { name: "expansion", step: "resource" },
    definitions: [plain, bound, relic, action, incoming, existing],
    playerOne: {
      hand: player === "player-one" ? [incoming] : [],
      resource: (player === "player-one") !== opposing ? [existing] : [],
    },
    playerTwo: {
      hand: player === "player-two" ? [incoming] : [],
      resource: (player === "player-two") !== opposing ? [existing] : [],
    },
  });
}
it.each([
  { label: "incoming Bound Clash", incoming: bound, existing: plain },
  { label: "existing Bound Clash", incoming: plain, existing: bound },
  { label: "both Bound", incoming: bound, existing: bound },
  { label: "incoming Bound Accessory", incoming: relic, existing: plain },
  { label: "existing Bound Accessory", incoming: plain, existing: relic },
])("rejects a duplicate when either object has Bound: $label", ({ incoming, existing }) => {
  const g = fixture(incoming, existing);
  const before = structuredClone(g.state);
  expect(g.playerOne.deployFail(incoming)).toContain("Bound");
  expect(g.state).toEqual(before);
});
it("applies the same restriction during the second player's Resource Step", () => {
  const g = fixture(plain, bound, "player-two");
  const before = structuredClone(g.state);
  expect(g.playerTwo.deployFail(plain)).toContain("Bound");
  expect(g.state).toEqual(before);
});
it.each([bound, relic])("allows $cardType Bound without a same-name resource", (incoming) => {
  const g = fixture(incoming, action);
  g.playerOne.deploy(incoming);
  expect(g.playerOne.at(incoming, "resource").ready).toBe(true);
  expect(g.state.phase.name).toBe("primary");
});
it("allows two same-name resources when neither has Bound", () => {
  const g = fixture(plain, plain);
  g.playerOne.deploy(plain);
  expect(g.playerOne.instances(plain).filter((card) => card.zone === "resource")).toHaveLength(2);
});
it.each(["player-one", "player-two"] as const)(
  "does not count an opponent's Bound resource for %s",
  (player) => {
    const g = fixture(bound, bound, player, true);
    g.asPlayer(player).deploy(bound);
    expect(g.asPlayer(player).at(bound, "resource").ready).toBe(true);
  },
);
it("does not count a same-name Bound card in the Clash Zone", () => {
  const g = Spec.fromFixture({
    turnNumber: 3,
    phase: { name: "expansion", step: "resource" },
    definitions: [plain, bound],
    playerOne: { hand: [plain], clash: [bound] },
  });
  g.playerOne.deploy(plain);
  expect(g.playerOne.at(plain, "resource").ready).toBe(true);
  expect(g.playerOne.at(bound, "clash")).toBeDefined();
});
it("retains the restriction after restoring a Resource Step", () => {
  const g = fixture(plain, bound);
  const copy = Spec.fromState(structuredClone(g.state));
  const before = structuredClone(copy.state);
  expect(copy.playerOne.deployFail(plain)).toContain("Bound");
  expect(copy.state).toEqual(before);
});
