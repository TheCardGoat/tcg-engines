import { expect } from "vitest";
import { getGameplayCard, implementedCards } from "@tcg/riftbound-cards/gameplay";
import { hasAnyCardKind, riftboundConstructedBan } from "@tcg/riftbound-types";
import {
  createMatch,
  applyMatchAction,
  declareMatchGameDraw,
  availableMatchBattlefields,
} from "./index.ts";
import type { MatchState, MatchConfig, MatchAction, PlayerId, DeckList } from "./index.ts";
export const legend = "ogn-257-298",
  champion = "ogn-151-298",
  alternateChampion = "ogn-078-298";
export const fields = ["ogn-278-298", "ogn-280-298", "ogn-297-298"];
export const pool = [
  ...new Map(
    implementedCards
      .filter(
        (c) =>
          !c.champion &&
          !c.token &&
          !c.signature &&
          !c.behavior?.keywords?.unique &&
          hasAnyCardKind(c, ["unit", "gear", "spell"]) &&
          c.domains.every((d) => getGameplayCard(legend).domains.includes(d)) &&
          !riftboundConstructedBan(c.name, "standard"),
      )
      .map((c) => [c.name, c.id]),
  ).values(),
];
export function deck(): DeckList {
  return {
    legend,
    champion,
    main: pool.slice(0, 13).flatMap((id) => [id, id, id]),
    sideboard: [alternateChampion, "ogs-004-024", pool[13]],
    runes: [...Array<string>(6).fill("ogn-042-298"), ...Array<string>(6).fill("ogn-126-298")],
    battlefields: fields,
  };
}
export function config(
  bestOf: 3 | 5 = 3,
  policy: "core" | "tournament" = "tournament",
): MatchConfig {
  return {
    players: [deck(), deck()],
    seed: 7,
    bestOf,
    policy,
    format: policy === "tournament" ? "standard" : undefined,
    ...(policy === "tournament" ? { designatedPlayer: "p1" as const } : {}),
  };
}
export class Match {
  state: MatchState;
  constructor(bestOf: 3 | 5 = 3, policy: "core" | "tournament" = "tournament") {
    this.state = createMatch(config(bestOf, policy));
  }
  act(p: PlayerId, action: MatchAction) {
    const before = structuredClone(this.state);
    const result = applyMatchAction(this.state, p, action);
    expect(this.state).toEqual(before);
    if (!result.ok) throw Error(result.error);
    this.state = result.state;
  }
  reject(p: PlayerId, action: MatchAction, message: string) {
    const before = structuredClone(this.state),
      r = applyMatchAction(this.state, p, action);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error).toContain(message);
    expect(r.state).toEqual(before);
    expect(this.state).toEqual(before);
  }
  finishSideboarding() {
    if (this.state.phase !== "sideboarding") return;
    for (const p of ["p1", "p2"] as const)
      if (!this.state.ready[p]) this.act(p, { type: "confirmPreparation" });
  }
  select(
    a = availableMatchBattlefields(this.state, "p1")[0],
    b = availableMatchBattlefields(this.state, "p2")[0],
  ) {
    this.finishSideboarding();
    this.act("p1", { type: "selectBattlefield", cardId: a });
    this.act("p2", { type: "selectBattlefield", cardId: b });
  }
  start(a?: string, b?: string, first: PlayerId = "p1") {
    this.select(a, b);
    this.begin(first);
  }
  begin(first: PlayerId = "p1") {
    if (this.state.phase === "sideboarding") this.select();
    if (!this.state.firstPlayer) {
      const chooser = this.state.chooser;
      if (!chooser) throw Error("No chooser");
      this.act(chooser, { type: "chooseFirstPlayer", player: first });
    }
    this.act("p1", { type: "confirmPreparation" });
    this.act("p2", { type: "confirmPreparation" });
    expect(this.state.phase).toBe("playing");
  }
  win(p: PlayerId) {
    this.act(p === "p1" ? "p2" : "p1", { type: "gameAction", action: { type: "concede" } });
  }
  draw() {
    const r = declareMatchGameDraw(this.state);
    if (!r.ok) throw Error(r.error);
    this.state = r.state;
  }
}
