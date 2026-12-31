// Resolve the same type package as Vitest without requiring a package build.
import { registerHooks } from "node:module";

const typesUrl = new URL("../../../types/src/index.ts", import.meta.url).href;
registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === "@tcg/op-types") return { url: typesUrl, shortCircuit: true };
    return nextResolve(specifier, context);
  },
});
