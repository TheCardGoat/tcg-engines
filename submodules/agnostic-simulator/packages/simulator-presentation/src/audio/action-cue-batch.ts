import type { SimulatorAudioCueId } from "@tcg/protocol";

export interface ActionCueContact {
  readonly id: string;
  readonly cue: SimulatorAudioCueId;
  /** Public presentation anchor, not an authoritative hidden card identity. */
  readonly target?: string;
}

/** One accepted batch owns its sounds; renderers report actual arrivals.
 * No timers or second sound service. Unknown/nonmoving anchors settle immediately. */
export class ActionCueBatch {
  private played = new Set<string>();
  private active = true;
  constructor(
    private readonly entries: readonly ActionCueContact[],
    private readonly play: (cue: SimulatorAudioCueId) => void,
  ) {}
  ready(movingTargets: readonly string[]) {
    const moving = new Set(movingTargets);
    for (const entry of this.entries)
      if (!entry.target || !moving.has(entry.target)) this.emit(entry);
  }
  landed(target: string, cue?: SimulatorAudioCueId) {
    for (const entry of this.entries)
      if (entry.target === target && (!cue || entry.cue === cue)) this.emit(entry);
  }
  cancel() {
    this.active = false;
  }
  private emit(entry: ActionCueContact) {
    if (!this.active || this.played.has(entry.id)) return;
    this.played.add(entry.id);
    this.play(entry.cue);
  }
}
