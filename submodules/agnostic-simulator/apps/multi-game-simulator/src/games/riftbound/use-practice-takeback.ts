import { useRef } from "react";
import type { BotMatch } from "./bot-match";

/** One local human decision, including its automatic follow-ups. Opponent actions close it. */
export function usePracticeTakeback(
  match: BotMatch,
  disabled: boolean,
  restore: (match: BotMatch) => void,
) {
  const checkpoint = useRef<
    { before: BotMatch; after: BotMatch; extra?: (restored: BotMatch) => void } | undefined
  >(undefined);
  const restored = useRef<BotMatch | undefined>(undefined);
  const available = checkpoint.current?.after === match && !match.session.state.winner;
  return {
    preserveDamageChoice: restored.current === match,
    record(
      before: BotMatch,
      after: BotMatch,
      source: "human" | "bot",
      automatic = false,
      extra?: (restored: BotMatch) => void,
    ) {
      restored.current = undefined;
      if (source === "bot" || after.session.state.winner) checkpoint.current = undefined;
      else if (automatic) {
        if (checkpoint.current?.after === before) checkpoint.current.after = after;
      } else checkpoint.current = { before, after, extra };
    },
    control: {
      disabled: disabled || !available,
      run: () => {
        const value = checkpoint.current;
        if (disabled || !available || !value || value.after !== match) return;
        checkpoint.current = undefined;
        const next = structuredClone(value.before);
        restored.current = next;
        value.extra?.(next);
        restore(next);
      },
    },
  };
}
