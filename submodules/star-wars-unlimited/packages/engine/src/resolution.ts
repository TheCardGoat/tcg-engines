import type { MatchState, ResolutionStep, TriggerWindow, WaitingAbility } from "./types.ts";

// Keep the continuation as data. A choice can suspend an attack, be saved,
// then resume the inner effects before the next trigger or priority change.
export function enqueue(state: MatchState, ...steps: ResolutionStep[]) {
  const queue = (state.resolution ??= []);
  for (const step of steps) {
    // CR 7.6.8. Finish the current instruction before its damage, defeat
    // or draw triggers. Modified actions keep their own timing windows.
    let index = queue.length;
    if (step.type === "effects" && step.continuation) {
      while (index > 0) {
        const previous = queue[index - 1];
        if (
          previous.type !== "trigger" ||
          ![
            "damaged",
            "defeated",
            "discarded",
            "opponentDrawInAction",
            "baseHealed",
            "created",
            "resourced",
          ].includes(previous.event.type)
        )
          break;
        index--;
      }
    }
    queue.splice(index, 0, step);
  }
}
type TriggerStep = Extract<ResolutionStep, { type: "trigger" }>;
export function drain(
  state: MatchState,
  resolve: (step: ResolutionStep, simultaneous: TriggerStep[]) => void,
) {
  while (!state.pendingChoices.length && state.resolution?.length) {
    const [step, ...outer] = state.resolution;
    state.resolution = [];
    const simultaneous: TriggerStep[] = [];
    if (step.type === "trigger") {
      // Adjacent events at this depth share a window. A nested action,
      // effect continuation, or combat step always forms a boundary.
      while (outer[0]?.type === "trigger") {
        simultaneous.push(outer[0]);
        outer.shift();
      }
    }
    resolve(step, simultaneous);
    if (state.phase === "complete") return;
    enqueue(state, ...outer);
  }
  if (!state.resolution?.length) delete state.resolution;
}

function unused(state: MatchState, ability: WaitingAbility) {
  if (!ability.limit) return true;
  const source = state.cards[ability.sourceId];
  const used = ability.limit.duration === "round" ? source.usedThisRound : source.usedThisPhase;
  return !used?.includes(ability.limit.index);
}

function nextAbility(window: TriggerWindow, index: number): ResolutionStep[] {
  const ability = window.entries[index];
  if (!ability) throw new Error("Missing ability in trigger window");
  const steps: ResolutionStep[] = [{ type: "ability", ability }];
  const entries = window.entries.filter((_, i) => i !== index);
  if (entries.length) steps.push({ type: "order", window: { entries, first: ability.playerId } });
  return steps;
}

// CR 7.6.9–12. The active player picks the first controller. Each
// controller orders only their own abilities, one at a time. Nested
// triggers drain before we return to the remainder of this window.
export function orderTriggers(state: MatchState, window: TriggerWindow) {
  const entries = window.entries.filter((a) => unused(state, a));
  if (!entries.length) return;
  const controllers = [...new Set(entries.map((a) => a.playerId))];
  const first =
    window.first && controllers.includes(window.first)
      ? window.first
      : controllers.length === 1
        ? controllers[0]
        : undefined;
  const available = entries.flatMap((entry, index) =>
    entry.playerId === first ? [{ entry, index }] : [],
  );
  if (first && available.length === 1) {
    enqueue(state, ...nextAbility({ entries, first }, available[0].index));
    return;
  }
  state.pendingChoices.push({
    id: "choice-" + state.nextChoiceNumber++,
    playerId: first ?? state.activePlayer,
    sourceId: available[0]?.entry.sourceId ?? entries[0].sourceId,
    prompt: first ? "Choose the next ability" : "Choose which player resolves abilities first",
    order: { entries, first },
    options: first
      ? available.map(({ entry, index }) => ({
          id: "trigger-" + index,
          label: available.some(
            (other) => other.entry !== entry && other.entry.label === entry.label,
          )
            ? entry.label + " (" + entry.sourceId + ")"
            : entry.label,
        }))
      : controllers.map((id) => ({ id, label: state.players[id].name })),
  });
}

export function selectTrigger(state: MatchState, window: TriggerWindow, option: string) {
  const queue = (state.resolution ??= []);
  if (!window.first) {
    const first = window.entries.find((a) => a.playerId === option)?.playerId;
    if (!first) throw new Error("Missing trigger controller");
    queue.unshift({ type: "order", window: { ...window, first } });
    return;
  }
  const index = window.entries.findIndex(
    (a, i) => a.playerId === window.first && "trigger-" + i === option,
  );
  queue.unshift(...nextAbility(window, index));
}
