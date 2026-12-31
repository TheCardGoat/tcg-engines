import type { AcCommand, MatchState, PlayerId } from "@tcg/alpha-clash-engine";

export interface ExpertRequest {
  id: number;
  state: MatchState;
  seat: PlayerId;
}

export type ExpertReply = { id: number } & ({ command: AcCommand | null } | { error: string });

/** One worker per practice session preserves the expert's turn history. */
export class PracticeExpert {
  private worker: Worker | undefined;
  private sequence = 0;
  private cancel: (() => void) | undefined;

  decide(state: MatchState, seat: PlayerId, signal: AbortSignal): Promise<AcCommand | null> {
    if (signal.aborted) return Promise.reject(new DOMException("Cancelled", "AbortError"));
    if (this.cancel) return Promise.reject(new Error("The expert opponent is already thinking."));
    return new Promise((resolve, reject) => {
      const worker = (this.worker ??= new Worker(
        new URL("./practice-expert.worker.ts", import.meta.url),
        {
          type: "module",
        },
      ));
      const id = ++this.sequence;
      let settled = false;
      const finish = (error?: Error, command: AcCommand | null = null) => {
        if (settled) return;
        settled = true;
        this.cancel = undefined;
        clearTimeout(timer);
        signal.removeEventListener("abort", abort);
        worker.onmessage = null;
        worker.onerror = null;
        worker.onmessageerror = null;
        if (error) {
          worker.terminate();
          if (this.worker === worker) this.worker = undefined;
          reject(error);
        } else resolve(command);
      };
      const abort = () => finish(new DOMException("Cancelled", "AbortError"));
      this.cancel = abort;
      const timer = setTimeout(
        () => finish(new Error("The expert opponent took too long. Try again.")),
        30_000,
      );
      signal.addEventListener("abort", abort, { once: true });
      worker.onmessage = (event: MessageEvent<ExpertReply>) => {
        if (event.data.id !== id) return;
        if ("error" in event.data) finish(new Error(event.data.error));
        else finish(undefined, event.data.command);
      };
      worker.onerror = () => finish(new Error("The expert opponent could not start. Try again."));
      worker.onmessageerror = () =>
        finish(new Error("The expert opponent returned an unreadable move."));
      try {
        worker.postMessage({ id, state, seat } satisfies ExpertRequest);
      } catch (error) {
        finish(error instanceof Error ? error : new Error(String(error)));
      }
    });
  }

  dispose() {
    this.cancel?.();
    this.worker?.terminate();
    this.worker = undefined;
  }
}
