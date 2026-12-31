/** A contact barrier for one visual stage. Renderers may report arrivals before readiness. */
export class TransferSettlement {
  private readonly waiting: Map<string, Set<string>>;
  private readonly readyRenderers = new Set<string>();
  private readonly landedTargets = new Map<string, Set<string>>();
  private active = true;
  constructor(
    entries: readonly { renderer: string; target?: string }[],
    private readonly done: () => void,
  ) {
    this.waiting = new Map();
    for (const entry of entries) {
      const targets = this.waiting.get(entry.renderer) ?? new Set<string>();
      if (entry.target) targets.add(entry.target);
      this.waiting.set(entry.renderer, targets);
    }
  }
  ready(renderer: string, moving: readonly string[]) {
    const targets = this.waiting.get(renderer);
    if (!targets || this.readyRenderers.has(renderer)) return;
    this.readyRenderers.add(renderer);
    const actual = new Set(moving);
    for (const target of targets)
      if (!actual.has(target) || this.landedTargets.get(renderer)?.has(target))
        targets.delete(target);
    this.finish();
  }
  landed(renderer: string, target: string) {
    const landed = this.landedTargets.get(renderer) ?? new Set<string>();
    landed.add(target);
    this.landedTargets.set(renderer, landed);
    this.waiting.get(renderer)?.delete(target);
    this.finish();
  }
  cancel() {
    this.active = false;
  }
  private finish() {
    if (
      !this.active ||
      this.readyRenderers.size !== this.waiting.size ||
      [...this.waiting.values()].some((targets) => targets.size)
    )
      return;
    this.active = false;
    this.done();
  }
}
