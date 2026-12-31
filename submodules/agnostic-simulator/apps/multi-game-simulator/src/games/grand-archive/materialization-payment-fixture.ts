import {
  crystalOfEmpowerment,
  evaporationSynchron,
  nippingKicker,
  spiritOfWind,
  woodlandSquirrels,
  grayWolf,
  giantTortoise,
} from "@tcg/grand-archive-cards";
import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import { GrandArchiveMatchRuntime } from "@tcg/grand-archive-engine/simulator";
import { GrandArchiveServerEngine } from "@tcg/grand-archive-server-adapter";

/** Natural materialization with a declaration above the bot's numeric ceiling. */
export function createMaterializationPaymentFixture() {
  if (crystalOfEmpowerment.layout.kind !== "single-faced") throw new Error("Expected fixture face");
  const card: typeof crystalOfEmpowerment = {
    ...crystalOfEmpowerment,
    canonicalId: "materialization-payment-fixture",
    slug: "materialization-payment-fixture",
    layout: {
      kind: "single-faced",
      face: {
        ...crystalOfEmpowerment.layout.face,
        id: "materialization-payment-fixture:face:default",
        catalogId: "materialization-payment-fixture",
        name: "Materialization payment fixture",
        cost: { kind: "memory", amount: 3 },
        abilities: [
          {
            id: "materializationPaymentFixture-a1",
            kind: "card-resolution",
            text: "Put X counters on target champion.",
            variables: [{ kind: "chosen", symbol: "X", minimum: 30, maximum: 40 }],
            targets: [
              {
                id: "champion",
                kind: "target",
                declared: "announcement",
                chooser: "controller",
                count: { kind: "exactly", amount: 1 },
                candidates: {
                  kind: "object",
                  zones: ["field"],
                  player: "each-opponent",
                  filter: { kind: "type", oneOf: ["CHAMPION"] },
                },
              },
            ],
            effect: {
              kind: "add-counter",
              subject: { kind: "bound", binding: "champion" },
              counter: { named: "materialized" },
              amount: { kind: "variable", symbol: "X" },
            },
          },
        ],
      },
    },
  };
  const game = GrandArchiveTestEngine.startFixture({
    phase: "materialize",
    playerOne: {
      id: "p1",
      name: "You",
      champion: spiritOfWind,
      zones: {
        "material-deck": [card],
        field: [evaporationSynchron],
        graveyard: [nippingKicker],
        memory: [woodlandSquirrels, grayWolf, giantTortoise],
      },
    },
    playerTwo: { id: "p2", name: "Opponent", champion: spiritOfWind },
  });
  const synchronId = game.player("p1").card(evaporationSynchron).objectId;
  const state = {
    ...game.state,
    objects: {
      ...game.state.objects,
      [synchronId]: { ...game.state.objects[synchronId]!, counters: { "named:refinement": 2 } },
    },
  };
  return new GrandArchiveServerEngine(
    game.program,
    new GrandArchiveMatchRuntime(game.program, state),
  );
}
