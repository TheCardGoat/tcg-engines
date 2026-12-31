import { useCallback, useEffect, useRef } from "react";
import { createDecisionClient, type DecisionWorker } from "./decision-worker";

/** A snapshot decision overlaps pacing; only the current board may commit it. */
export function useBackgroundBot<Input, Output, Context>(options: {
  identity: object | null;
  getIdentity: () => object | null;
  workerKey: object;
  scope: string;
  enabled: boolean;
  auto: boolean;
  delayMs: number;
  createWorker: () => DecisionWorker<Input, Output, Context>;
  context: () => Context;
  input: () => Input;
  decide: (input: Input, context: Context) => Output;
  commit: (output: Output) => void;
  onError: (message: string) => void;
}) {
  const latest = useRef(options);
  latest.current = options;
  const client = useRef<ReturnType<typeof createDecisionClient<Input, Output, Context>> | null>(
    null,
  );
  const prepared = useRef<{
    identity: object;
    workerKey: object;
    scope: string;
    output: Promise<Output | null>;
  } | null>(null);
  const pending = useRef<{ cancelDelay: () => void } | null>(null);
  const cancel = useCallback((retainDecision = false) => {
    pending.current?.cancelDelay();
    pending.current = null;
    if (!retainDecision) {
      prepared.current = null;
      client.current?.cancel();
    }
  }, []);
  const run = useCallback(
    (delayMs: number) => {
      const captured = latest.current;
      if (!captured.enabled || pending.current || !captured.identity) return;
      const isCurrent = () =>
        latest.current.enabled &&
        latest.current.identity === captured.identity &&
        latest.current.getIdentity() === captured.identity &&
        latest.current.workerKey === captured.workerKey &&
        latest.current.scope === captured.scope &&
        latest.current.auto === captured.auto;
      let cancelDelay = () => {};
      const delay = new Promise<void>((resolve) => {
        const timer = setTimeout(resolve, delayMs);
        cancelDelay = () => {
          clearTimeout(timer);
          resolve();
        };
      });
      const work = { cancelDelay };
      pending.current = work;
      try {
        client.current ??= createDecisionClient({
          createWorker: captured.createWorker,
          context: () => latest.current.context(),
          fallback: (input, context) => latest.current.decide(input, context),
        });
        if (
          prepared.current?.identity !== captured.identity ||
          prepared.current.workerKey !== captured.workerKey ||
          prepared.current.scope !== captured.scope
        ) {
          client.current.cancel();
          prepared.current = {
            identity: captured.identity,
            workerKey: captured.workerKey,
            scope: captured.scope,
            output: client.current.request(captured.input()),
          };
        }
        void Promise.all([prepared.current.output, delay])
          .then(([output]) => {
            if (pending.current !== work || !isCurrent() || output === null) return;
            pending.current = null;
            prepared.current = null;
            try {
              latest.current.commit(output);
            } catch (error) {
              captured.onError(error instanceof Error ? error.message : String(error));
            }
          })
          .catch((error: unknown) => {
            if (pending.current === work && isCurrent())
              latest.current.onError(error instanceof Error ? error.message : String(error));
          })
          .finally(() => {
            work.cancelDelay();
            if (pending.current === work) pending.current = null;
          });
      } catch (error) {
        cancel();
        captured.onError(error instanceof Error ? error.message : String(error));
      }
    },
    [cancel],
  );
  useEffect(
    () => () => {
      cancel();
      client.current?.dispose();
      client.current = null;
    },
    [options.workerKey, options.createWorker, cancel],
  );
  useEffect(() => {
    if (options.auto && options.enabled) run(options.delayMs);
    return () => {
      // Pause and pace changes cancel the scheduled commit, not the decision.
      // A stateful policy may already have advanced its payment continuation.
      // Reuse that exact output if the same authoritative position resumes.
      const next = latest.current;
      const samePosition =
        options.identity === next.identity &&
        next.getIdentity() === options.identity &&
        options.workerKey === next.workerKey &&
        options.scope === next.scope &&
        options.enabled === next.enabled;
      cancel(samePosition);
    };
  }, [
    options.identity,
    options.workerKey,
    options.scope,
    options.auto,
    options.enabled,
    options.delayMs,
    run,
    cancel,
  ]);
  return useCallback(() => run(0), [run]);
}
