import { afterEach, describe, expect, it, vi } from "vitest";
import { createModuleWorker } from "./module-worker";

afterEach(() => vi.unstubAllGlobals());

function setup() {
  const terminate = vi.fn();
  const addEventListener = vi.fn(
    (_event: string, _callback: () => void, _options: AddEventListenerOptions) => {},
  );
  const port = { terminate, addEventListener };
  const Worker = vi.fn(function () {
    return port;
  });
  const createObjectURL = vi.fn((_blob: Blob) => "blob:http://localhost:8080/bootstrap");
  const revokeObjectURL = vi.fn();
  vi.stubGlobal("window", {
    location: new URL("http://localhost:8080/riftbound/simulator/practice"),
  });
  vi.stubGlobal("Worker", Worker);
  class ObjectURL extends URL {
    static createObjectURL = createObjectURL;
    static revokeObjectURL = revokeObjectURL;
  }
  vi.stubGlobal("URL", ObjectURL);
  return { Worker, terminate, addEventListener, createObjectURL, revokeObjectURL };
}

describe("module worker loading", () => {
  it("loads bundled same-origin workers directly", () => {
    const env = setup();
    const worker = createModuleWorker("/assets/bot-worker.js");
    expect(env.Worker).toHaveBeenCalledWith(new URL("http://localhost:8080/assets/bot-worker.js"), {
      type: "module",
    });
    expect(env.createObjectURL).not.toHaveBeenCalled();
    worker.terminate();
    expect(env.terminate).toHaveBeenCalledOnce();
  });

  it("bootstraps cross-origin dev workers and releases the URL on termination", async () => {
    const env = setup();
    const script = "http://localhost:5182/src/bot.worker.ts?worker_file&type=module";
    const worker = createModuleWorker(script);
    expect(env.Worker).toHaveBeenCalledWith("blob:http://localhost:8080/bootstrap", {
      type: "module",
    });
    const blob = env.createObjectURL.mock.calls[0]![0];
    expect(blob).toBeInstanceOf(Blob);
    // FileReader works in jsdom and verifies the query survives inside the module import.
    const source = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () => reject(reader.error);
      reader.readAsText(blob);
    });
    expect(source).toBe(`import ${JSON.stringify(script)};`);
    expect(env.revokeObjectURL).not.toHaveBeenCalled();
    worker.terminate();
    expect(env.revokeObjectURL).toHaveBeenCalledWith("blob:http://localhost:8080/bootstrap");
    expect(env.terminate).toHaveBeenCalledOnce();
  });

  it("releases the bootstrap if worker construction fails", () => {
    const env = setup();
    env.Worker.mockImplementation(() => {
      throw new Error("blocked");
    });
    expect(() => createModuleWorker("http://localhost:5182/bot.worker.ts")).toThrow("blocked");
    expect(env.revokeObjectURL).toHaveBeenCalledOnce();
  });

  it("releases failed worker bootstraps only once", () => {
    const env = setup();
    const worker = createModuleWorker("http://localhost:5182/bot.worker.ts");
    const error = env.addEventListener.mock.calls[0]?.[1];
    expect(error).toBeTypeOf("function");
    error?.();
    worker.terminate();
    expect(env.revokeObjectURL).toHaveBeenCalledOnce();
    expect(env.terminate).toHaveBeenCalledOnce();
  });
});
