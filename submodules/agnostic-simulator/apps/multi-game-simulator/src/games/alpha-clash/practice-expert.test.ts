import { afterEach, beforeEach, expect, it, vi } from "vite-plus/test";
import { Spec } from "@tcg/alpha-clash-engine/testing";
import { PracticeExpert, type ExpertReply, type ExpertRequest } from "./practice-expert";

class WorkerDouble {
  static instances: WorkerDouble[] = [];
  onmessage: ((event: MessageEvent<ExpertReply>) => void) | null = null;
  onerror: (() => void) | null = null;
  onmessageerror: (() => void) | null = null;
  postMessage = vi.fn<(request: ExpertRequest) => void>();
  terminate = vi.fn();
  constructor() {
    WorkerDouble.instances.push(this);
  }
  reply(reply: ExpertReply) {
    this.onmessage?.(new MessageEvent("message", { data: reply }));
  }
}
beforeEach(() => {
  WorkerDouble.instances = [];
  vi.stubGlobal("Worker", WorkerDouble);
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});
const state = () => Spec.fromFixture({ phase: { name: "primary" } }).state;

it("searches asynchronously and reuses the worker for subsequent decisions", async () => {
  const expert = new PracticeExpert();
  const signal = new AbortController().signal;
  const pending = expert.decide(state(), "player-one", signal);
  const worker = WorkerDouble.instances[0];
  const request = worker.postMessage.mock.calls[0][0];
  const command = { type: "endTurn", playerId: "player-one" } as const;
  worker.reply({ id: request.id, command });
  await expect(pending).resolves.toEqual(command);
  const next = expert.decide(state(), "player-one", signal);
  let settled = false;
  void next.then(() => {
    settled = true;
  });
  worker.reply({ id: request.id, command });
  await Promise.resolve();
  expect(settled).toBe(false);
  worker.reply({ id: worker.postMessage.mock.calls[1][0].id, command: null });
  await expect(next).resolves.toBeNull();
  expect(WorkerDouble.instances).toHaveLength(1);
  expert.dispose();
  expect(worker.terminate).toHaveBeenCalledTimes(1);
});

it("terminates cancelled searches and creates a fresh worker on resume", async () => {
  const expert = new PracticeExpert();
  const controller = new AbortController();
  const pending = expert.decide(state(), "player-one", controller.signal);
  const rejected = expect(pending).rejects.toMatchObject({ name: "AbortError" });
  controller.abort();
  await rejected;
  expect(WorkerDouble.instances[0].terminate).toHaveBeenCalledTimes(1);
  const resumed = expert.decide(state(), "player-one", new AbortController().signal);
  expect(WorkerDouble.instances).toHaveLength(2);
  const rejectedResume = expect(resumed).rejects.toMatchObject({ name: "AbortError" });
  expert.dispose();
  await rejectedResume;
});

it("rejects overlapping requests instead of replacing the first response handler", async () => {
  const expert = new PracticeExpert();
  const signal = new AbortController().signal;
  const pending = expert.decide(state(), "player-one", signal);
  await expect(expert.decide(state(), "player-one", signal)).rejects.toThrow("already thinking");
  const rejected = expect(pending).rejects.toMatchObject({ name: "AbortError" });
  expert.dispose();
  await rejected;
});

it.each(["runtime", "message", "policy"])(
  "reports %s errors and releases the worker",
  async (failure) => {
    const expert = new PracticeExpert();
    const pending = expert.decide(state(), "player-one", new AbortController().signal);
    const rejected = expect(pending).rejects.toThrow();
    const worker = WorkerDouble.instances[0];
    if (failure === "runtime") worker.onerror?.();
    else if (failure === "message") worker.onmessageerror?.();
    else worker.reply({ id: worker.postMessage.mock.calls[0][0].id, error: "Search failed" });
    await rejected;
    expect(worker.terminate).toHaveBeenCalledTimes(1);
    expect(vi.getTimerCount()).toBe(0);
  },
);

it("terminates an unresponsive worker at its deadline", async () => {
  const expert = new PracticeExpert();
  const pending = expert.decide(state(), "player-one", new AbortController().signal);
  const rejected = expect(pending).rejects.toThrow("took too long");
  await vi.advanceTimersByTimeAsync(30_000);
  await rejected;
  expect(WorkerDouble.instances[0].terminate).toHaveBeenCalledTimes(1);
});

it("does not start a worker for an already cancelled search", async () => {
  const controller = new AbortController();
  controller.abort();
  await expect(
    new PracticeExpert().decide(state(), "player-one", controller.signal),
  ).rejects.toMatchObject({ name: "AbortError" });
  expect(WorkerDouble.instances).toHaveLength(0);
});
