import { useEffect, useState } from "react";
import { useReducedMotion } from "@mantine/hooks";
import { motion } from "motion/react";
import type { GameEvent, PlayerId } from "@tcg/riftbound-engine";
import type { RiftboundClientMatchStateV1 as Board } from "@tcg/riftbound-tabletop";
import { useSimulatorSettings } from "../../simulator/settings/SimulatorSettingsProvider";
import { m } from "../../i18n/messages";
import { matchCardName } from "./match-card-text";
import { enteringSpell } from "./public-state-cues";

type Caption = {
  card: string;
  origin?: string;
  detail: string;
  owner?: string;
  verb?: boolean;
  extra: number;
};

// Use the two viewer projections, never the unfiltered action label or a hidden event's cardId.
export function boardCaption(
  events: readonly GameEvent[],
  before: Board,
  after: Board,
): Caption | undefined {
  const face = (id: string) => {
    const next = after.cards[id];
    if (next?.face === "up") return next;
    const old = before.cards[id];
    return old?.face === "up" ? old : undefined;
  };
  const title = (id: string) => {
    const card = face(id);
    if (!card) return;
    const definition = after.cardDefinitions[card.cardId] ?? before.cardDefinitions[card.cardId];
    if (definition) return matchCardName(card.cardId, definition.name);
  };
  const spell = enteringSpell(before, after);
  const hits = new Map<string, number>();
  for (const e of events) {
    if (e.card && (e.type === "damage" || e.type === "combatDamage") && e.amount && e.amount > 0)
      hits.set(e.card, (hits.get(e.card) ?? 0) + e.amount);
  }
  // Prefer departures over secondary effects. Count distinct targets, not a hit and its kill twice.
  const affected = new Set<string>();
  let best: Caption | undefined;
  let rank = 0;
  function show(id: string, priority: number, detail: string, source?: string, verb = false) {
    const card = title(id);
    if (!card) return;
    affected.add(id);
    if (priority <= rank) return;
    rank = priority;
    const origin = source && source !== id ? title(source) : undefined;
    best = {
      card,
      origin,
      detail,
      verb,
      owner: face(origin && source ? source : id)?.controllerId,
      extra: 0,
    };
  }
  if (spell) show(spell.id, 4, m.rb_played(), undefined, true);
  for (const e of events) {
    if (!e.card) continue;
    const id = e.card;
    const amount = hits.get(id);
    const damage = amount && m.rb_damage_value({ value: amount });
    switch (e.type) {
      case "countered":
        show(id, 6, m.rb_countered(), e.source);
        break;
      case "killed":
        show(id, 6, damage ? damage + " · " + m.rb_killed() : m.rb_killed(), e.source);
        break;
      case "returned":
        if (before.cards[id]?.face === "up") show(id, 5, m.rb_returned(), e.source);
        break;
      case "recalled":
        show(id, 5, m.rb_recalled(), e.source);
        break;
      case "banished":
        if (before.cards[id]?.face === "up") show(id, 5, m.banished(), e.source);
        break;
      case "damage":
      case "combatDamage":
        if (damage) show(id, 5, damage, e.source);
        break;
      case "played":
        show(id, 4, m.rb_played(), undefined, true);
        break;
      case "moved":
        show(id, 3, m.rb_moved(), undefined, true);
        break;
      case "token":
        show(id, 2, m.rb_summoned(), undefined, true);
        break;
      case "stunned":
        show(id, 2, m.rb_stunned(), e.source);
        break;
      case "healed":
        if (e.amount) show(id, 2, m.rb_healed() + " " + e.amount, e.source);
        break;
      case "mightChanged":
        if (e.amount)
          show(id, 1, m.rb_might_value({ value: (e.amount > 0 ? "+" : "") + e.amount }), e.source);
        break;
    }
  }
  if (best) best.extra = affected.size - 1;
  return best;
}

export function useBoardCaption(viewer: PlayerId) {
  const [notice, setNotice] = useState<{ caption: Caption; viewer: PlayerId; revision: number }>();
  const reduced = useReducedMotion();
  const { settings } = useSimulatorSettings();
  useEffect(() => {
    if (!notice) return;
    const clear = () => setNotice(undefined);
    const timeout = window.setTimeout(clear, 3400);
    document.addEventListener("visibilitychange", clear);
    return () => {
      window.clearTimeout(timeout);
      document.removeEventListener("visibilitychange", clear);
    };
  }, [notice]);
  const current = notice?.viewer === viewer ? notice.caption : undefined;
  const animate = !reduced && settings.animationSpeed !== "off";
  return {
    clear: () => setNotice(undefined),
    present(events: readonly GameEvent[], before: Board, after: Board, revision: number) {
      const caption = boardCaption(events, before, after);
      if (caption) setNotice({ caption, viewer, revision });
    },
    overlay: current && (
      <div className="riftbound-board-caption" role="status" aria-atomic="true">
        <motion.div
          key={notice?.revision}
          initial={animate ? { opacity: 0, y: 3 } : false}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: animate ? 0.14 : 0 }}
        >
          {current.owner && (
            <b data-rival={current.owner !== viewer}>
              {current.owner === viewer ? m.you() : m.opponent()}
            </b>
          )}
          {current.verb ? " " + current.detail + " " : " · "}
          <strong>
            {current.origin && current.origin + " → "}
            {current.card}
          </strong>
          {!current.verb && <span> · {current.detail}</span>}
          {current.extra > 0 && <span> · {m.rb_more_cards({ count: current.extra })}</span>}
        </motion.div>
      </div>
    ),
  };
}
