/** Module workers must start on the page origin, even when Vite assets use another port. */
export function createModuleWorker(url: string | URL): Worker {
  const script = new URL(url, window.location.href);
  if (script.origin === window.location.origin) return new Worker(script, { type: "module" });

  // The same-origin bootstrap imports the CORS-enabled dev module. Keep the worker
  // URL produced by Vite (?worker&url), including its worker environment query.
  const bootstrap = URL.createObjectURL(
    new Blob([`import ${JSON.stringify(script.href)};`], { type: "text/javascript" }),
  );
  let released = false;
  const release = () => {
    if (released) return;
    released = true;
    URL.revokeObjectURL(bootstrap);
  };
  try {
    const worker = new Worker(bootstrap, { type: "module" });
    const terminate = worker.terminate.bind(worker);
    worker.terminate = () => {
      release();
      terminate();
    };
    worker.addEventListener("error", release, { once: true });
    return worker;
  } catch (error) {
    release();
    throw error;
  }
}
