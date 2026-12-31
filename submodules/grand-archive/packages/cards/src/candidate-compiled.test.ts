import { describe, it, expect } from "vitest";
import {
  GrandArchiveTestEngine,
  restoreGrandArchiveMatchSnapshot,
  serializeGrandArchiveMatchSnapshot,
} from "@tcg/grand-archive-engine/testing";
import {
  listGrandArchiveCardActivationOrigins,
  previewGrandArchiveCardActivation,
} from "@tcg/grand-archive-engine/simulator";
import { advanceToMain, answerDecision, passEffectsStack } from "./testing/decisions.ts";
import { woodlandSquirrels } from "./cards/DOA/allies/woodland-squirrels.ts";
import { spiritOfFire } from "./cards/DOA/champions/spirit-of-fire.ts";
import { powercell } from "./cards/MRC/tokens/powercell.ts";
import { fireball } from "./cards/DOA/actions/fireball.ts";
import { nippingKicker } from "./cards/RDO/actions/nipping-kicker.ts";
import { programs, fillers } from "./testing/programs.ts";
import {
  instantiation,
  protocolVigor,
  protocolUpgrade,
  protocolMemory,
  cpuBot,
  decompileProgram,
  beatriceProgramArchitect,
  beatriceCyberneticCatalyst,
  beatriceMasterDirective,
  servitor,
  hiemalDroid,
  protocolCloud,
  protocolRecursion,
  protocolScale,
  programmaticaPrime,
  neosEssence,
  rocketflareDrone,
  protocolDuplication,
  overrideAccess,
  protocolAggression,
  directorsTerminal,
  machineAssembler,
  singularityDirective,
  morbidCuriosity,
} from "./testing/review-set.ts";

describe("Compiled cards", () => {
  for (const from of ["hand", "memory"] as const) {
    it(`compiles from ${from}, draws to memory, then requires a legal Automaton and removes compiled on activation`, () => {
      const { game, p, q, pay, link, keys, resolve } = programs(
        {
          hand: [instantiation, ...(from === "hand" ? [protocolVigor] : [])],
          memory: from === "memory" ? [protocolVigor] : [],
          field: [cpuBot, woodlandSquirrels],
          banishment: [protocolVigor],
        },
        { enemy: { hand: [protocolMemory] } },
      );
      const cardId = p.card(protocolVigor, { zone: from }).objectId;
      const plain = p.card(protocolVigor, { zone: "banishment" }).objectId;
      const host = p.card(cpuBot).objectId;
      const ally = p.card(woodlandSquirrels, { zone: "field" }).objectId;
      const enemy = q.card(protocolMemory).objectId;
      p.activate(instantiation, { modeIds: ["mode-2"], reservePayment: pay(2) });
      resolve();
      for (const invalid of [plain, ally, enemy, p.zone("hand").at(-1)!.objectId])
        expect(() => answerDecision(game, "resolve-effect-choice", [invalid])).toThrow();
      answerDecision(game, "resolve-effect-choice", [cardId]);
      resolve();
      expect(game.state.objects[cardId]?.zone).toBe("banishment");
      expect(game.state.objects[cardId]?.states.has("compiled")).toBe(true);
      expect(p.zone("memory")).toHaveLength(3);
      expect(p.zone("main-deck")).toHaveLength(23);
      const preview = (id: typeof cardId, target: typeof host) =>
        previewGrandArchiveCardActivation(game.program, game.state, {
          playerId: p.id,
          expectedStateVersion: game.state.stateVersion,
          command: { move: "activate-card", cardId: id, targets: link(target) },
        });
      expect(preview(cardId, host)).toMatchObject({ status: "ready" });
      const origins = listGrandArchiveCardActivationOrigins(game.program, game.state, p.id).map(
        (x) => x.command.cardId,
      );
      expect(origins).toContain(cardId);
      expect(origins).not.toContain(plain);
      expect(
        p
          .legalCommands()
          .some((c) => c.command.move === "activate-card" && c.command.cardId === cardId),
      ).toBe(true);
      const before = structuredClone(game.state);
      for (const [id, target] of [
        [plain, host],
        [cardId, ally],
      ] as const) {
        expect(preview(id, target).status).not.toBe("ready");
        expect(p.tryExecute({ move: "activate-card", cardId: id, targets: link(target) }).ok).toBe(
          false,
        );
        expect(game.state).toEqual(before);
      }
      const snapshot = JSON.parse(JSON.stringify(serializeGrandArchiveMatchSnapshot(game.state)));
      const branch = GrandArchiveTestEngine.fromState(
        game.program,
        restoreGrandArchiveMatchSnapshot(game.program, snapshot),
      );
      for (const g of [game, branch]) {
        g.player(p.id).execute({ move: "activate-card", cardId, targets: link(host) });
        expect(g.state.objects[cardId]?.states.has("compiled")).toBe(false);
        passEffectsStack(g);
        expect(g.state.objects[cardId]).toMatchObject({ zone: "field", hostId: host });
      }
      expect(keys(host)).toContain("vigor");
      expect(serializeGrandArchiveMatchSnapshot(game.state)).toEqual(
        serializeGrandArchiveMatchSnapshot(branch.state),
      );
    });
  }
  it("summons a rested Powercell without selecting a Program in the other mode", () => {
    const { p, pay, game, resolve } = programs({ hand: [instantiation] });
    p.activate(instantiation, { modeIds: ["mode-1"], reservePayment: pay(2) });
    resolve();
    expect(
      game.state.objects[p.card(powercell, { zone: "field" }).objectId]?.states.has("rested"),
    ).toBe(true);
    expect(p.zone("memory")).toHaveLength(2);
  });
  it("offers CPU Bot only the first time and requires compiled payment, including for the simulator", () => {
    const { game, p, pay, resolve } = programs({
      hand: [cpuBot, cpuBot, protocolVigor, protocolUpgrade, decompileProgram],
      banishment: [protocolUpgrade],
    });
    const program = p.card(protocolVigor).objectId;
    const ordinary = p.card(protocolUpgrade, { zone: "banishment" }).objectId;
    p.activate(p.cards(cpuBot, { zone: "hand" })[0]!, { reservePayment: pay(2) });
    resolve();
    answerDecision(game, "resolve-effect-choice", [program]);
    resolve();
    p.activate(cpuBot, { reservePayment: pay(2) });
    resolve();
    expect(game.state.decision).toBeNull();
    const base = {
      move: "activate-card" as const,
      cardId: p.card(decompileProgram).objectId,
      reservePayment: pay(2),
      costPaymentOrders: [{ path: [], order: [0, 1] }],
    };
    const before = structuredClone(game.state);
    for (const costSelections of [[], [[ordinary]], [[ordinary, program]]]) {
      expect(p.tryExecute({ ...base, costSelections }).ok).toBe(false);
      expect(game.state).toEqual(before);
    }
    const command = { ...base, costSelections: [[program]] };
    const result = previewGrandArchiveCardActivation(game.program, game.state, {
      command,
      playerId: p.id,
      expectedStateVersion: game.state.stateVersion,
    });
    expect(result.status, JSON.stringify(result)).toBe("ready");
    p.execute(command);
    expect(game.state.objects[program]?.zone).toBe("graveyard");
    expect(game.state.objects[program]?.states.has("compiled")).toBe(false);
    resolve();
    expect(p.zone("main-deck")).toHaveLength(23);
  });
});

describe("Beatrice and Programs", () => {
  for (const amount of [0, 1, 2]) {
    it(`materializes Program Architect and compiles ${amount} cards, drawing exactly that many`, () => {
      const { game, p, resolve } = programs(
        {
          "material-deck": [beatriceProgramArchitect],
          hand: [protocolVigor, protocolMemory, protocolCloud],
          memory: fillers(1),
        },
        { champion: spiritOfFire, phase: "materialize" },
      );
      p.materialize(beatriceProgramArchitect);
      resolve();
      const selected = [protocolVigor, protocolMemory]
        .slice(0, amount)
        .map((c) => p.card(c).objectId);
      expect(() =>
        answerDecision(
          game,
          "resolve-effect-choice",
          [...p.cards(protocolVigor), ...p.cards(protocolMemory), ...p.cards(protocolCloud)].map(
            (c) => c.objectId,
          ),
        ),
      ).toThrow();
      answerDecision(game, "resolve-effect-choice", selected);
      resolve();
      expect(p.zone("memory")).toHaveLength(amount);
      expect(p.zone("main-deck")).toHaveLength(24 - amount);
      for (const id of selected) {
        expect(game.state.objects[id]?.zone).toBe("banishment");
        expect(game.state.objects[id]?.states.has("compiled")).toBe(true);
      }
      expect(p.zone("banishment")).toHaveLength(1 + amount);
      const paid = p.card(woodlandSquirrels, { zone: "banishment" }).objectId;
      expect(game.state.objects[paid]?.states.has("compiled")).toBe(false);
    });
  }
  for (const fast of [true, false]) {
    it(`only the owner can use a compiled Program on another turn with inherited fast activation (Catalyst=${fast})`, () => {
      const { game, p, q, link, pay, resolve } = programs(
        { field: [cpuBot], hand: [instantiation, protocolMemory, protocolAggression] },
        {
          enemy: { hand: fillers(3) },
          champion: spiritOfFire,
          lineage: [beatriceProgramArchitect, ...(fast ? [beatriceCyberneticCatalyst] : [])],
        },
      );
      p.activate(instantiation, { modeIds: ["mode-2"], reservePayment: pay(2) });
      resolve();
      const cardId = p.card(protocolMemory).objectId;
      answerDecision(game, "resolve-effect-choice", [cardId]);
      resolve();
      const targets = link(p.card(cpuBot).objectId);
      advanceToMain(game, q.id);
      const otherCommand = {
        move: "activate-card" as const,
        targets,
        cardId,
        reservePayment: q
          .zone("hand")
          .slice(0, 2)
          .map((c) => ({ kind: "card" as const, cardId: c.objectId })),
      };
      expect(q.tryExecute(otherCommand).ok).toBe(false);
      expect(
        listGrandArchiveCardActivationOrigins(game.program, game.state, q.id).map(
          (x) => x.command.cardId,
        ),
      ).not.toContain(cardId);
      q.pass();
      expect(
        p.tryExecute({
          move: "activate-card",
          cardId: p.card(protocolAggression).objectId,
          targets,
          reservePayment: pay(1),
        }).ok,
      ).toBe(false);
      const command = { move: "activate-card" as const, cardId, targets, reservePayment: pay(2) };
      expect(
        listGrandArchiveCardActivationOrigins(game.program, game.state, p.id).some(
          (x) => x.command.cardId === cardId,
        ),
      ).toBe(fast);
      if (fast) {
        p.execute(command);
        resolve();
        expect(p.card(protocolMemory, { zone: "field" })).toBeDefined();
      } else expect(p.tryExecute(command).ok).toBe(false);
    });
  }
  for (const count of [4, 5]) {
    it(`Master Directive evaluates its seven-Automaton threshold after summoning two (initial=${count})`, () => {
      const { game, p, pay, link, stat, resolve } = programs(
        {
          field: Array.from({ length: count }, () => rocketflareDrone),
          hand: [instantiation, protocolMemory, protocolAggression, protocolVigor],
        },
        {
          champion: spiritOfFire,
          lineage: [beatriceProgramArchitect, beatriceCyberneticCatalyst, beatriceMasterDirective],
        },
      );
      const cardId = p.card(protocolMemory).objectId;
      p.activate(instantiation, { modeIds: ["mode-2"], reservePayment: pay(2) });
      resolve();
      answerDecision(game, "resolve-effect-choice", [cardId]);
      resolve();
      const sourceId = p.card(spiritOfFire).objectId;
      const command = {
        move: "activate-ability" as const,
        sourceId,
        abilityId: `${beatriceMasterDirective.canonicalId}-a2`,
        reservePayment: pay(2),
        costSelections: [[cardId]],
        costPaymentOrders: [{ path: [], order: [2, 1, 0] }],
      };
      p.execute(command);
      resolve();
      expect(game.state.objects[sourceId]?.states.has("rested")).toBe(true);
      expect(game.state.objects[cardId]?.zone).toBe("graveyard");
      const tokens = p.cards(servitor, { zone: "field" });
      expect(tokens).toHaveLength(2);
      const extra = count === 5 ? 1 : 0;
      for (const ref of [...tokens, ...p.cards(rocketflareDrone)])
        expect(game.state.objects[ref.objectId]?.counters.buff ?? 0).toBe(extra);
      const token = tokens[0]!.objectId;
      expect(stat(token, "life")).toBe(1 + extra);
      p.activate(protocolAggression, { targets: link(token), reservePayment: pay(1) });
      resolve();
      expect(stat(token, "life")).toBe(2 + extra);
      expect(stat(token, "power")).toBe(3 + extra);
    });
  }
  for (const [toBanish, compiled, draw] of [
    [protocolCloud, true, true],
    [protocolVigor, true, false],
    [nippingKicker, false, true],
  ] as const) {
    it(`Hiemal Droid keeps compilation and floating memory independent for ${toBanish.slug}`, () => {
      const { game, p, pay, resolve } = programs({
        hand: [hiemalDroid],
        graveyard: [protocolCloud, protocolVigor, nippingKicker, woodlandSquirrels],
      });
      p.activate(hiemalDroid, { reservePayment: pay(3) });
      resolve();
      const id = p.card(toBanish).objectId;
      expect(() =>
        answerDecision(game, "resolve-effect-choice", [
          p.card(woodlandSquirrels, { zone: "graveyard" }).objectId,
        ]),
      ).toThrow();
      answerDecision(game, "resolve-effect-choice", [id]);
      resolve();
      expect(game.state.objects[id]?.zone).toBe("banishment");
      expect(game.state.objects[id]?.states.has("compiled")).toBe(compiled);
      expect(p.zone("main-deck")).toHaveLength(draw ? 23 : 24);
    });
  }
  it("can compile a Program just put into memory by a reserve payment", () => {
    const { game, p, link, stat, resolve } = programs({
      field: [cpuBot],
      hand: [protocolRecursion, protocolMemory, protocolUpgrade],
    });
    const host = p.card(cpuBot).objectId;
    const payment = p.card(protocolUpgrade).objectId;
    p.activate(protocolRecursion, {
      targets: link(host),
      reservePayment: [{ kind: "card", cardId: payment }],
    });
    resolve();
    answerDecision(game, "resolve-effect-choice", [payment]);
    resolve();
    expect(p.card(protocolUpgrade, { zone: "banishment" })).toBeDefined();
    expect(game.state.objects[payment]?.states.has("compiled")).toBe(true);
    expect(p.zone("memory")).toHaveLength(1);
    expect(stat(host, "life")).toBe(4);
  });
});

describe("Activation permissions and compilers", () => {
  it("activates Programmatica Prime from the material deck with Neos Essence, then banishes its find compiled", () => {
    const { game, p, resolve } = programs({
      "material-deck": [programmaticaPrime],
      field: [neosEssence, cpuBot],
      "main-deck": [woodlandSquirrels, protocolVigor, ...fillers(5)],
    });
    const cardId = p.card(programmaticaPrime).objectId;
    const essence = p.card(neosEssence).objectId;
    const program = p.card(protocolVigor, { zone: "main-deck" }).objectId;
    const base = { move: "activate-card" as const, cardId };
    expect(p.tryExecute(base).ok).toBe(false);
    expect(p.tryExecute({ ...base, costSelections: [[p.card(cpuBot).objectId]] }).ok).toBe(false);
    p.execute({ ...base, costSelections: [[essence]] });
    resolve();
    expect(p.cards(neosEssence, { zone: "field" })).toHaveLength(0);
    expect(p.card(programmaticaPrime, { zone: "field" })).toBeDefined();
    p.activateAbility(programmaticaPrime, `${programmaticaPrime.canonicalId}-a2`);
    resolve();
    expect(game.state.objects[program]?.zone).toBe("banishment");
    expect(game.state.objects[program]?.states.has("compiled")).toBe(true);
    expect(p.zone("main-deck")).toHaveLength(6);
  });
  for (const alternate of [true, false]) {
    it(`Protocol/SCALE chooses reserve or a Neos Essence without charging both (alternate=${alternate})`, () => {
      const { p, resolve, link, pay, stat } = programs({
        hand: [protocolScale],
        field: [neosEssence, cpuBot],
      });
      const host = p.card(cpuBot).objectId;
      const targets = link(host);
      expect(() =>
        p.activate(protocolScale, { targets, costOptionIndex: 1, costSelections: [[host]] }),
      ).toThrow();
      p.activate(protocolScale, {
        targets,
        ...(alternate
          ? { costOptionIndex: 1, costSelections: [[p.card(neosEssence).objectId]] }
          : { costOptionIndex: 0, reservePayment: pay(4) }),
      });
      resolve();
      expect(p.zone("memory")).toHaveLength(alternate ? 0 : 4);
      expect(p.cards(neosEssence, { zone: "field" })).toHaveLength(alternate ? 0 : 1);
      expect(stat(host, "life")).toBe(6);
      expect(stat(host, "power")).toBe(4);
    });
  }
  it("scavenges an Automaton through Machine Assembler with a one-card discount", () => {
    const { game, p, pay, resolve } = programs({
      field: [machineAssembler],
      hand: [instantiation, protocolMemory, protocolCloud],
      banishment: [protocolUpgrade],
      "main-deck": [woodlandSquirrels, protocolVigor, cpuBot, ...fillers(9)],
    });
    p.activate(instantiation, { modeIds: ["mode-2"], reservePayment: pay(2) });
    resolve();
    answerDecision(game, "resolve-effect-choice", [p.card(protocolMemory).objectId]);
    resolve();
    const use = (n: number) =>
      p.activateAbility(machineAssembler, `${machineAssembler.canonicalId}-a1`, {
        reservePayment: pay(n),
        costPaymentOrders: [{ path: [], order: [0, 1] }],
      });
    expect(() => use(3)).toThrow();
    use(4);
    resolve();
    expect(p.card(cpuBot, { zone: "hand" })).toBeDefined();
    expect(p.card(protocolVigor, { zone: "main-deck" })).toBeDefined();
    expect(p.card(machineAssembler, { zone: "banishment" })).toBeDefined();
  });
  it("counts compiled cards only when returning memory through Director's Terminal", () => {
    const { game, p, pay, resolve } = programs(
      {
        field: [directorsTerminal],
        hand: [instantiation, protocolMemory, protocolCloud],
        banishment: [protocolUpgrade],
      },
      { champion: spiritOfFire, lineage: [beatriceProgramArchitect, beatriceCyberneticCatalyst] },
    );
    p.activate(instantiation, { modeIds: ["mode-2"], reservePayment: pay(2) });
    resolve();
    answerDecision(game, "resolve-effect-choice", [p.card(protocolMemory).objectId]);
    resolve();
    const cards = p.zone("memory").map((c) => c.objectId);
    p.activateAbility(directorsTerminal, `${directorsTerminal.canonicalId}-a2`, {
      costPaymentOrders: [{ path: [], order: [0, 1] }],
    });
    resolve();
    expect(() => answerDecision(game, "resolve-effect-choice", cards.slice(0, 2))).toThrow();
    answerDecision(game, "resolve-effect-choice", cards.slice(0, 1));
    resolve();
    expect(p.zone("memory")).toHaveLength(2);
    expect(game.state.objects[cards[0]!]!.zone).toBe("hand");
  });
  it("discounts Program activations under Singularity Directive, boosts the linked object and draws to hand", () => {
    const { game, p, pay, resolve, link, stat } = programs({
      field: [cpuBot],
      hand: [singularityDirective, protocolMemory, protocolCloud, protocolVigor],
    });
    const host = p.card(cpuBot).objectId;
    expect(() => p.activate(singularityDirective, { reservePayment: pay(8) })).toThrow();
    p.activate(singularityDirective, { reservePayment: pay(10) });
    resolve();
    p.activateAbility(singularityDirective, `${singularityDirective.canonicalId}-a3`);
    resolve();
    const program = p.card(protocolMemory).objectId;
    answerDecision(game, "resolve-effect-choice", [program]);
    resolve();
    expect(game.state.objects[program]?.states.has("compiled")).toBe(true);
    expect(p.zone("memory")).toHaveLength(10);
    expect(p.zone("main-deck")).toHaveLength(23);
    p.execute({ move: "activate-card", cardId: program, targets: link(host) });
    resolve();
    expect(stat(host, "power")).toBe(3);
    p.activate(protocolVigor, { targets: link(host) });
    resolve();
    expect(stat(host, "power")).toBe(5);
  });
  for (const index of [7, 8]) {
    it(`Morbid Curiosity examines eight cards, including a non-Program Automaton at index ${index}`, () => {
      const { p, pay, resolve } = programs({
        hand: [morbidCuriosity],
        "main-deck": [...fillers(index), cpuBot, protocolVigor, woodlandSquirrels],
      });
      p.activate(morbidCuriosity, { reservePayment: pay(1) });
      resolve();
      expect(p.cards(cpuBot, { zone: "hand" })).toHaveLength(index === 7 ? 1 : 0);
      expect(p.card(protocolVigor, { zone: "main-deck" })).toBeDefined();
    });
  }
  it("Override Access negates an action only when it targets a controlled Automaton ally", () => {
    const { game, p, q, pay, resolve } = programs(
      {
        field: [cpuBot, woodlandSquirrels],
        hand: [instantiation, protocolMemory, protocolAggression, overrideAccess],
      },
      { enemy: { hand: [fireball, fireball, ...fillers(8)] } },
    );
    const program = p.card(protocolMemory).objectId;
    p.activate(instantiation, { modeIds: ["mode-2"], reservePayment: pay(2) });
    resolve();
    answerDecision(game, "resolve-effect-choice", [program]);
    resolve();
    const host = p.card(cpuBot).objectId,
      other = p.card(woodlandSquirrels, { zone: "field" }).objectId;
    p.pass();
    for (const target of [host, other]) {
      q.activate(q.cards(fireball, { zone: "hand" })[0]!, {
        targets: { "target-1": [target] },
        reservePayment: q
          .cards(woodlandSquirrels, { zone: "hand" })
          .slice(0, 4)
          .map((c) => ({ kind: "card", cardId: c.objectId })),
      });
    }
    q.pass();
    const ids = game.state.stack.map((c) => c.id);
    const base = {
      modeIds: ["mode-1"],
      costPaymentOrders: [{ path: [], order: [1, 0] }],
      costSelections: [[program]],
      reservePayment: pay(2),
    };
    const use = (idx: number) =>
      p.activate(overrideAccess, { ...base, targets: { "target-activation": [ids[idx]!] } });
    expect(() => use(1)).toThrow();
    use(0);
    resolve();
    expect(game.state.objects[program]?.zone).toBe("graveyard");
    expect(game.state.objects[host]?.temporaryDamage).toBe(0);
    expect(game.state.objects[other]?.zone).toBe("graveyard");
  });
});
