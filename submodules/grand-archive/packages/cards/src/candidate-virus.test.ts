import { describe, expect, it } from "vitest";
import {
  GrandArchiveTestEngine,
  restoreGrandArchiveMatchSnapshot,
  serializeGrandArchiveMatchSnapshot,
} from "@tcg/grand-archive-engine/testing";
import { programs, fillers } from "./testing/programs.ts";
import { answerDecision, passEffectsStack } from "./testing/decisions.ts";
import {
  cpuBot,
  protocolVirus,
  protocolVigor,
  protocolMemory,
  instantiation,
  virgilianPrime,
} from "./testing/review-set.ts";

function fixture(primed = false) {
  const scenario = programs({
    hand: [
      protocolVirus,
      protocolVigor,
      protocolMemory,
      instantiation,
      instantiation,
      ...fillers(5),
    ],
    field: [cpuBot, ...(primed ? [virgilianPrime] : [])],
    "main-deck": [...fillers(8), virgilianPrime, ...fillers(4)],
  });
  const { p, game, resolve, pay, link } = scenario;
  const host = p.card(cpuBot).objectId;
  const virus = p.card(protocolVirus).objectId;
  p.activate(protocolVirus, { targets: link(host), reservePayment: pay(2) });
  resolve();
  const offer = (program: typeof protocolVigor | typeof protocolMemory, n: number) => {
    const cardId = p.card(program, { zone: "hand" }).objectId;
    p.execute({
      move: "activate-card",
      cardId: p.cards(instantiation, { zone: "hand" })[0]!.objectId,
      modeIds: ["mode-2"],
      reservePayment: pay(2),
    });
    resolve();
    answerDecision(game, "resolve-effect-choice", [cardId]);
    resolve();
    p.execute({ move: "activate-card", cardId, targets: link(host), reservePayment: pay(n) });
    return cardId;
  };
  return { ...scenario, virus, host, offer };
}

describe("Protocol/VIRUS", () => {
  for (const apply of [true, false]) {
    it(`offers a copy for a compiled Program before entry and preserves its Link (apply=${apply})`, () => {
      const { game, p, stat, keys, host, offer } = fixture();
      const life = stat(host, "life");
      if (life === undefined) throw new Error("The linked CPU Bot must have life.");
      const cardId = offer(protocolVigor, 0);
      expect(game.state.objects[cardId]?.states.has("compiled")).toBe(false);
      const snapshot = JSON.parse(JSON.stringify(serializeGrandArchiveMatchSnapshot(game.state)));
      const restored = GrandArchiveTestEngine.fromState(
        game.program,
        restoreGrandArchiveMatchSnapshot(game.program, snapshot),
      );
      for (const g of [game, restored]) {
        passEffectsStack(g);
        expect(g.state.decision).toMatchObject({
          kind: "choose-replacement",
          mode: "optional",
          playerId: p.id,
        });
        expect(g.state.objects[cardId]?.zone).toBe("effects-stack");
        answerDecision(g, "choose-replacement", apply);
        passEffectsStack(g);
        expect(g.state.decision).toBeNull();
        expect(g.state.objects[cardId]).toMatchObject({
          zone: "field",
          hostId: host,
          definitionId: protocolVigor.canonicalId,
        });
        expect(g.state.objects[cardId]?.activeDefinitionId).toBe(
          apply ? protocolVirus.canonicalId : undefined,
        );
      }
      expect(serializeGrandArchiveMatchSnapshot(game.state)).toEqual(
        serializeGrandArchiveMatchSnapshot(restored.state),
      );
      expect(stat(host, "life")).toBe(life + Number(apply));
      expect(keys(host).includes("vigor")).toBe(!apply);
    });
  }
  it("does not offer to copy a Program from hand", () => {
    const { p, game, host, link, keys, resolve } = fixture();
    p.activate(protocolVigor, { targets: link(host) });
    resolve();
    expect(game.state.decision).toBeNull();
    expect(keys(host)).toContain("vigor");
  });
  for (const primed of [true, false]) {
    it(`requires two other copies, three reserve and no Prime ally (already present=${primed})`, () => {
      const { game, p, host, virus, resolve, offer, pay } = fixture(primed);
      const first = offer(protocolVigor, 0);
      resolve();
      answerDecision(game, "choose-replacement", true);
      resolve();
      const second = offer(protocolMemory, 2);
      resolve();
      for (
        let steps = 0;
        steps < 3 && game.state.decision?.kind === "choose-replacement";
        steps++
      ) {
        const d = game.state.decision;
        answerDecision(game, "choose-replacement", d.mode === "order" ? d.candidateIds[0] : true);
        resolve();
      }
      expect(game.state.decision).toBeNull();
      expect(game.state.objects[second]?.activeDefinitionId).toBe(protocolVirus.canonicalId);
      const search = p.card(virgilianPrime, { zone: "main-deck" }).objectId;
      const use = (ids: (typeof first)[], amount = 3) =>
        p.tryExecute({
          move: "activate-ability",
          sourceId: virus,
          abilityId: `${protocolVirus.canonicalId}-a4`,
          costSelections: [ids],
          reservePayment: pay(amount),
        });
      const before = structuredClone(game.state);
      expect(use([first]).ok).toBe(false);
      expect(use([first, first]).ok).toBe(false);
      expect(use([first, virus]).ok).toBe(false);
      expect(use([first, host]).ok).toBe(false);
      expect(use([first, second], 2).ok).toBe(false);
      expect(game.state).toEqual(before);
      const result = use([first, second]);
      if (primed) {
        expect(result.ok).toBe(false);
        expect(game.state).toEqual(before);
        return;
      }
      expect(result.ok).toBe(true);
      for (const id of [virus, first, second]) {
        expect(game.state.objects[id]?.zone).toBe("graveyard");
        expect(game.state.objects[id]?.activeDefinitionId).toBeUndefined();
      }
      resolve();
      expect(() =>
        answerDecision(game, "resolve-effect-choice", [p.zone("main-deck")[0]!.objectId]),
      ).toThrow();
      answerDecision(game, "resolve-effect-choice", [search]);
      resolve();
      expect(game.state.objects[search]?.zone).toBe("field");
      expect(p.zone("main-deck")).toHaveLength(10);
      expect(game.state.eventHistory).toContainEqual(
        expect.objectContaining({
          type: "zone-reordered",
          zone: "main-deck",
          cause: { kind: "rule", rule: "shuffle-effect" },
        }),
      );
    });
  }
});
