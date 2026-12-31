// @vitest-environment jsdom
import { expect, test, vi } from "vite-plus/test";
import { AnimationScope } from "../src/animation-scope";
import { playActionFeedback } from "../src/action-feedback-motion";

function animatedElement() {
  const element = document.createElement("div");
  const pending: { resolve: () => void; reject: (error: unknown) => void }[] = [];
  const animate = vi.fn(() => {
    let resolve = () => {},
      reject = (_error: unknown) => {};
    const finished = new Promise<void>((done, fail) => {
      resolve = done;
      reject = fail;
    });
    pending.push({ resolve, reject });
    return { finished, cancel: () => reject(new DOMException("Cancelled", "AbortError")) };
  });
  Object.defineProperty(element, "animate", { value: animate });
  return { element, animate, pending };
}

test("sounds at the emphasis beat and waits for the fade to settle", async () => {
  const { element, animate, pending } = animatedElement();
  const scope = new AnimationScope();
  const cue = vi.fn();
  const done = scope.run(() =>
    playActionFeedback(scope, element, "buff", { speed: "normal", reduced: false }, cue),
  );
  expect(cue).not.toHaveBeenCalled();
  pending[0]!.resolve();
  await Promise.resolve();
  expect(cue).toHaveBeenCalledOnce();
  expect(animate).toHaveBeenCalledTimes(2);
  pending[1]!.resolve();
  expect(await done).toBe(true);
  scope.cancel();
});

test("cancellation before impact stays silent", async () => {
  const { element } = animatedElement();
  const scope = new AnimationScope();
  const cue = vi.fn();
  const done = scope.run(() =>
    playActionFeedback(scope, element, "debuff", { speed: "normal", reduced: false }, cue),
  );
  scope.cancel();
  expect(await done).toBe(false);
  expect(cue).not.toHaveBeenCalled();
});

test("instant mode remains audible without starting motion", async () => {
  const { element, animate } = animatedElement();
  const scope = new AnimationScope();
  const cue = vi.fn();
  await playActionFeedback(scope, element, "shuffle", { speed: "off", reduced: false }, cue);
  expect(cue).toHaveBeenCalledOnce();
  expect(animate).not.toHaveBeenCalled();
  scope.cancel();
});

test("reduced motion removes translation and scales its cue beat with speed", async () => {
  const { element, animate, pending } = animatedElement();
  const scope = new AnimationScope();
  const cue = vi.fn();
  const done = scope.run(() =>
    playActionFeedback(scope, element, "shuffle", { speed: "fast", reduced: true }, cue),
  );
  expect(animate).toHaveBeenCalledWith(
    [{ opacity: 0 }, { opacity: 0.9 }],
    expect.objectContaining({ duration: 28 }),
  );
  pending[0]!.resolve();
  await Promise.resolve();
  expect(cue).toHaveBeenCalledOnce();
  pending[1]!.resolve();
  await done;
  scope.cancel();
});

test("counter closes before its single cutoff beat and clears within the pending-card exit", async () => {
  const { element, animate, pending } = animatedElement();
  const scope = new AnimationScope();
  const cue = vi.fn();
  const done = scope.run(() =>
    playActionFeedback(scope, element, "counter", { speed: "normal", reduced: false }, cue),
  );
  expect(cue).not.toHaveBeenCalled();
  expect(animate).toHaveBeenCalledWith(
    [
      { opacity: 0, transform: "scale(1.06)" },
      { opacity: 1, transform: "scaleX(.12) scaleY(.96)" },
    ],
    expect.objectContaining({ duration: 84 }),
  );
  pending[0]!.resolve();
  await Promise.resolve();
  expect(cue).toHaveBeenCalledOnce();
  expect(animate.mock.calls[1]).toEqual([
    [{ opacity: 1 }, { opacity: 0 }],
    expect.objectContaining({ duration: 84 }),
  ]);
  pending[1]!.resolve();
  expect(await done).toBe(true);
  scope.cancel();
});
