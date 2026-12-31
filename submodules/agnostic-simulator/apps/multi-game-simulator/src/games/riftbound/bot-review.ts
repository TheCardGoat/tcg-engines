import type { SimulatorAudioDebugEvent } from "@tcg/simulator-presentation/audio/debug";
import type { ManualMotionEvent } from "./manual-motion-diagnostics";

import type { ReviewDecision } from "./review-decision";

export interface BotStepEvidence {
  decision?: ReviewDecision["decision"];
  /** Native worker computation; no search metadata is implied. */
  decisionDurationMs?: number;
  revision: number;
  fromRevision?: number;
  startedAt: number;
  settledAt?: number;
  expectedCues: string[];
  motion: ManualMotionEvent[];
  audio: SimulatorAudioDebugEvent[];
  issue?: string;
  interruptedByDecision?: boolean;
  note: string;
  reviewed: boolean;
}

/** Passive lifecycle ledger. A quiet window allows delayed DOM/RAF flights to launch. */
export class BotReviewRecorder {
  readonly steps: BotStepEvidence[] = [];
  private active = new Set<string>();
  private pendingAudio = new Set<string>();
  private quietTimer?: ReturnType<typeof setTimeout>;
  private deadline?: ReturnType<typeof setTimeout>;
  private current?: BotStepEvidence;
  private settling = false;
  private visible = true;
  private remainingMs = 8000;
  private visibleSince?: number;
  private deferred?: { cues: readonly string[]; start: () => void };
  constructor(
    private changed: () => void,
    private now = () => performance.now(),
  ) {}
  get busy() {
    return this.settling;
  }
  begin(
    revision: number,
    expectedCues: readonly string[] = [],
    decision?: ReviewDecision["decision"],
    deferred?: { cues: readonly string[]; start: () => void },
    fromRevision?: number,
    decisionDurationMs?: number,
  ) {
    if (this.settling) throw new Error("Wait for the current presentation to finish.");
    this.current = {
      revision,
      ...(fromRevision !== undefined ? { fromRevision } : {}),
      decision,
      ...(decisionDurationMs !== undefined ? { decisionDurationMs } : {}),
      startedAt: this.now(),
      expectedCues: [...expectedCues],
      motion: [],
      audio: [],
      note: "",
      reviewed: false,
    };
    this.steps.push(this.current);
    this.active.clear();
    this.pendingAudio = new Set(expectedCues);
    this.deferred = deferred;
    this.settling = true;
    this.remainingMs = 8000;
    this.armDeadline();
    this.schedule();
    this.changed();
  }
  motion(event: ManualMotionEvent) {
    if (!this.current || !this.settling) return;
    this.current.motion.push(event);
    const key = `${event.kind}:${event.id}`;
    if (event.phase === "started") this.active.add(key);
    else this.active.delete(key);
    this.schedule();
    this.changed();
  }
  audio(event: SimulatorAudioDebugEvent) {
    if (!this.current) return;
    this.current.audio.push(event);
    if (
      ["started", "suppressed", "unavailable"].includes(event.label) &&
      event.payload &&
      typeof event.payload === "object"
    ) {
      const cue = Reflect.get(event.payload, "cue");
      if (typeof cue === "string") this.pendingAudio.delete(cue);
    }
    if (this.settling) this.schedule();
    this.changed();
  }
  private schedule() {
    clearTimeout(this.quietTimer);
    if (!this.visible) return;
    const waitingAudio = [...this.pendingAudio].some((cue) => !this.deferred?.cues.includes(cue));
    if (!this.active.size && !waitingAudio)
      this.quietTimer = setTimeout(() => {
        if (this.deferred) {
          const { start } = this.deferred;
          this.deferred = undefined;
          start();
          this.schedule();
        } else this.finish();
      }, 250);
  }
  /** Background time cannot complete a RAF transition. Retain the remaining
   * visible-time budget, so repeated hiding never resets a stuck animation. */
  setVisible(visible: boolean) {
    if (this.visible === visible) return;
    this.visible = visible;
    clearTimeout(this.quietTimer);
    clearTimeout(this.deadline);
    if (this.visibleSince !== undefined)
      this.remainingMs = Math.max(0, this.remainingMs - (this.now() - this.visibleSince));
    this.visibleSince = undefined;
    if (this.settling && visible) {
      this.armDeadline();
      this.schedule();
    }
  }
  private armDeadline() {
    if (!this.visible) return;
    this.visibleSince = this.now();
    this.deadline = setTimeout(
      () => this.finish("Presentation did not settle within 8 seconds."),
      this.remainingMs,
    );
  }
  private finish(issue?: string) {
    clearTimeout(this.quietTimer);
    clearTimeout(this.deadline);
    this.visibleSince = undefined;
    if (this.current) {
      this.current.settledAt = this.now();
      this.current.issue = issue;
    }
    this.settling = false;
    this.deferred = undefined;
    this.changed();
  }
  fail(message: string) {
    this.finish(message);
  }
  interruptForDecision() {
    if (this.current && this.settling) {
      this.current.interruptedByDecision = true;
      this.current.settledAt = this.now();
    }
    this.settling = false;
    this.suspend();
    this.changed();
  }
  suspend() {
    clearTimeout(this.quietTimer);
    clearTimeout(this.deadline);
    this.visibleSince = undefined;
    if (this.settling && this.current)
      this.current.issue = "Presentation interrupted by navigation or reset.";
    this.settling = false;
    this.current = undefined;
    this.deferred = undefined;
    this.active.clear();
    this.pendingAudio.clear();
  }
  reset() {
    this.suspend();
    this.steps.length = 0;
    this.changed();
  }
  annotate(revision: number, note: string, reviewed: boolean) {
    const entry = this.steps.find((step) => step.revision === revision);
    if (entry) {
      entry.note = note;
      entry.reviewed = reviewed;
      this.changed();
    }
  }
}
