export interface ManualMotionEvent {
  readonly id: string;
  readonly kind:
    | "action-feedback"
    | "combat-impact"
    | "game-result"
    | "board-pose"
    | "card-transfer"
    | "card-removal"
    | "card-flip"
    | "pile-shuffle"
    | "rune-transfer"
    | "rune-pose";
  readonly phase: "started" | "settled" | "released";
  readonly at: number;
}
const observers = new Set<(event: ManualMotionEvent) => void>();
export function observeManualMotion(observer: (event: ManualMotionEvent) => void) {
  observers.add(observer);
  return () => {
    observers.delete(observer);
  };
}
/** Observes real render lifecycle callbacks; no synthetic QA animation is started. */
export function reportManualMotion(
  id: string,
  kind: ManualMotionEvent["kind"],
  phase: ManualMotionEvent["phase"],
) {
  if (!observers.size) return;
  const event = { id, kind, phase, at: performance.now() };
  for (const observer of observers) observer(event);
}
